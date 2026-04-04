use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::sync::RwLock;
use tokio::fs;
use log::{info, warn};
use crate::config::AppConfig;
use crate::library::models::*;
use crate::library::scanner;

const CACHE_TTL_MS: f64 = 30_000.0; // 30 seconds

fn now_ms() -> f64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_secs_f64()
        * 1000.0
}

/// Cached directory listing (path → Vec<entries>)
#[derive(Clone, Debug)]
pub struct CachedDir {
    pub entries: Vec<String>,
    pub cached_at: f64,
}

/// Shared application state
pub struct AppState {
    pub config: AppConfig,
    pub library: RwLock<Option<Library>>,
    pub last_scan_time: RwLock<f64>,
    pub last_fingerprint: RwLock<String>,
    pub carousel_cache: RwLock<Option<Vec<Video>>>,
    pub thumbnail_index: RwLock<HashMap<String, PathBuf>>,
    // In-memory directory cache — invalidated on file events
    pub file_cache: RwLock<HashMap<String, CachedDir>>,
}

impl AppState {
    pub fn new(config: AppConfig) -> Self {
        Self {
            config,
            library: RwLock::new(None),
            last_scan_time: RwLock::new(0.0),
            last_fingerprint: RwLock::new(String::new()),
            carousel_cache: RwLock::new(None),
            thumbnail_index: RwLock::new(HashMap::new()),
            file_cache: RwLock::new(HashMap::new()),
        }
    }

    /// Get or refresh the library (with TTL + fingerprint check)
    pub async fn get_library(self: &Arc<Self>) -> Library {
        let now = now_ms();

        // Fast path: cache is fresh
        {
            let lib = self.library.read().await;
            let last_scan = *self.last_scan_time.read().await;
            if lib.is_some() && (now - last_scan) < CACHE_TTL_MS {
                return lib.as_ref().unwrap().clone();
            }
        }

        // Check fingerprint
        let fp = compute_fingerprint(&self.config).await;
        {
            let lib = self.library.read().await;
            let last_fp = self.last_fingerprint.read().await;
            if lib.is_some() && *last_fp == fp {
                // Nothing changed, reset TTL
                *self.last_scan_time.write().await = now;
                return lib.as_ref().unwrap().clone();
            }
        }

        // Full rescan
        info!("  🔍 Scanning library…");
        let library = scanner::scan_library(&self.config).await;

        // Update cache
        {
            *self.library.write().await = Some(library.clone());
            *self.last_scan_time.write().await = now;
            *self.last_fingerprint.write().await = fp.clone();
        }

        // Rebuild thumbnail index
        self.build_thumbnail_index().await;

        // Save to disk
        self.save_disk_cache(&library, &fp, now).await;

        library
    }

    /// Invalidate the cache (for file watcher + manual refresh)
    pub async fn invalidate(self: &Arc<Self>) {
        *self.library.write().await = None;
        *self.last_fingerprint.write().await = String::new();
        *self.carousel_cache.write().await = None;
        // Clear file cache on invalidation (file events detected)
        self.file_cache.write().await.clear();
    }

    /// Load disk cache on startup
    pub async fn load_disk_cache(self: &Arc<Self>) {
        let path = &self.config.cache_file;
        if let Ok(raw) = fs::read_to_string(path).await {
            if let Ok(cached) = serde_json::from_str::<DiskCache>(&raw) {
                *self.library.write().await = Some(cached.data);
                *self.last_fingerprint.write().await = cached.fingerprint;
                *self.last_scan_time.write().await = cached.saved_at;
                info!("  💾 Cache loaded from disk");
            }
        }
    }

    async fn save_disk_cache(&self, library: &Library, fingerprint: &str, saved_at: f64) {
        let cache = DiskCache {
            data: library.clone(),
            fingerprint: fingerprint.to_string(),
            saved_at,
        };
        match serde_json::to_string(&cache) {
            Ok(json) => {
                if let Err(e) = fs::write(&self.config.cache_file, json).await {
                    warn!("  ⚠️  Could not write disk cache: {}", e);
                }
            }
            Err(e) => warn!("  ⚠️  Could not serialize disk cache: {}", e),
        }
    }

    /// Build thumbnail index: studio|actor|basename → file path
    pub async fn build_thumbnail_index(self: &Arc<Self>) {
        let mut index = HashMap::new();
        let thumb_root = &self.config.thumb_root;
        let img_exts = crate::config::image_extensions();

        if let Ok(mut studio_dirs) = fs::read_dir(thumb_root).await {
            while let Ok(Some(studio_entry)) = studio_dirs.next_entry().await {
                if !studio_entry.file_type().await.map(|f| f.is_dir()).unwrap_or(false) {
                    continue;
                }
                let studio_name = studio_entry.file_name().to_string_lossy().to_string();
                let studio_path = studio_entry.path();

                if let Ok(mut entries) = fs::read_dir(&studio_path).await {
                    while let Ok(Some(entry)) = entries.next_entry().await {
                        let ft = entry.file_type().await.unwrap_or_else(|_| {
                            // fallback — shouldn't happen
                            std::fs::metadata(entry.path())
                                .unwrap()
                                .file_type()
                        });

                        if ft.is_file() {
                            let fname = entry.file_name().to_string_lossy().to_string();
                            let ext = std::path::Path::new(&fname)
                                .extension()
                                .and_then(|e| e.to_str())
                                .unwrap_or("")
                                .to_lowercase();
                            if img_exts.contains(&ext.as_str()) {
                                let base = std::path::Path::new(&fname)
                                    .file_stem()
                                    .and_then(|s| s.to_str())
                                    .unwrap_or("")
                                    .to_string();
                                let key = format!("{}|_direct|{}", studio_name, base);
                                index.entry(key).or_insert_with(|| entry.path());
                            }
                        } else if ft.is_dir() {
                            let actor_name = entry.file_name().to_string_lossy().to_string();
                            let actor_path = entry.path();
                            if let Ok(mut actor_entries) = fs::read_dir(&actor_path).await {
                                while let Ok(Some(file_entry)) = actor_entries.next_entry().await {
                                    if !file_entry
                                        .file_type()
                                        .await
                                        .map(|f| f.is_file())
                                        .unwrap_or(false)
                                    {
                                        continue;
                                    }
                                    let fname =
                                        file_entry.file_name().to_string_lossy().to_string();
                                    let ext = std::path::Path::new(&fname)
                                        .extension()
                                        .and_then(|e| e.to_str())
                                        .unwrap_or("")
                                        .to_lowercase();
                                    if img_exts.contains(&ext.as_str()) {
                                        let base = std::path::Path::new(&fname)
                                            .file_stem()
                                            .and_then(|s| s.to_str())
                                            .unwrap_or("")
                                            .to_string();
                                        let key =
                                            format!("{}|{}|{}", studio_name, actor_name, base);
                                        index.entry(key).or_insert_with(|| file_entry.path());
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        info!("  🖼️  Thumbnail index: {} entries", index.len());
        *self.thumbnail_index.write().await = index;
    }

    /// Get cached directory listing or read from disk if not cached
    pub async fn get_cached_dir(self: &Arc<Self>, path: &PathBuf) -> Option<Vec<String>> {
        let path_str = path.to_string_lossy().to_string();
        let now = now_ms();

        // Try to get from cache
        {
            let cache = self.file_cache.read().await;
            if let Some(cached) = cache.get(&path_str) {
                // Cache is fresh (5 minute TTL for directory listings)
                if (now - cached.cached_at) < 300_000.0 {
                    return Some(cached.entries.clone());
                }
            }
        }

        // Cache miss or expired, read directory
        let mut entries = Vec::new();
        if let Ok(mut rd) = fs::read_dir(path).await {
            while let Ok(Some(entry)) = rd.next_entry().await {
                if let Ok(name) = entry.file_name().into_string() {
                    entries.push(name);
                }
            }
        } else {
            return None;
        }

        // Store in cache
        {
            let mut cache = self.file_cache.write().await;
            cache.insert(
                path_str,
                CachedDir {
                    entries: entries.clone(),
                    cached_at: now,
                },
            );
        }

        Some(entries)
    }
}

/// Compute a fingerprint for VIDEO_ROOT based on each studio dir's mtime
async fn compute_fingerprint(config: &AppConfig) -> String {
    let mut parts: Vec<String> = Vec::new();
    if let Ok(mut rd) = fs::read_dir(&config.video_root).await {
        let mut dirs: Vec<(String, f64)> = Vec::new();
        while let Ok(Some(entry)) = rd.next_entry().await {
            if entry.file_type().await.map(|f| f.is_dir()).unwrap_or(false) {
                let name = entry.file_name().to_string_lossy().to_string();
                let mtime = entry
                    .metadata()
                    .await
                    .ok()
                    .and_then(|m| m.modified().ok())
                    .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
                    .map(|d| d.as_secs_f64() * 1000.0)
                    .unwrap_or(0.0);
                dirs.push((name, mtime));
            }
        }
        dirs.sort_by(|a, b| a.0.cmp(&b.0));
        for (name, mtime) in dirs {
            parts.push(format!("{}:{}", name, mtime));
        }
    }
    parts.join("|")
}
