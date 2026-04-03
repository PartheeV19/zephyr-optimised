use std::collections::{HashMap, HashSet};
use std::path::{Path, PathBuf};
use tokio::fs;
use log::{info, warn};
use crate::config::{self, AppConfig};
use crate::library::models::*;

/// Read a sidecar .json file next to the video
async fn read_video_meta(video_path: &Path, fallback_actor: &str) -> (Vec<String>, Option<f64>) {
    let sidecar = video_path.with_extension("json");
    if let Ok(raw) = fs::read_to_string(&sidecar).await {
        // Strip BOM if present
        let clean = raw.trim_start_matches('\u{feff}');
        if let Ok(meta) = serde_json::from_str::<SidecarMeta>(clean) {
            let actors = if meta.actors.is_empty() {
                vec![fallback_actor.to_string()]
            } else {
                meta.actors
                    .into_iter()
                    .map(|a| a.trim().to_string())
                    .filter(|a| !a.is_empty())
                    .collect()
            };
            let duration = meta.duration.filter(|&d| d > 0.0);
            return (actors, duration);
        }
    }
    (vec![fallback_actor.to_string()], None)
}

/// Build a video entry from a file path
async fn build_video(
    file_path: &Path,
    filename: &str,
    studio_name: &str,
    actor_name: &str,
) -> Option<Video> {
    let meta = fs::metadata(file_path).await.ok()?;
    let modified = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs_f64() * 1000.0)
        .unwrap_or(0.0);

    let (actors, duration) = read_video_meta(file_path, actor_name).await;

    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    let title = Path::new(filename)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or(filename)
        .to_string();

    Some(Video {
        filename: filename.to_string(),
        title,
        studio: studio_name.to_string(),
        actor: actor_name.to_string(),
        actors,
        size: meta.len(),
        modified,
        extension: format!(".{}", ext),
        duration,
    })
}

/// Scan the entire video library
pub async fn scan_library(config: &AppConfig) -> Library {
    let video_exts = config::video_extensions();
    let mut studios: Vec<Studio> = Vec::new();
    let mut actors_map: HashMap<String, (HashSet<String>, Vec<Video>)> = HashMap::new();

    let studio_dirs = match fs::read_dir(&config.video_root).await {
        Ok(mut rd) => {
            let mut dirs = Vec::new();
            while let Ok(Some(entry)) = rd.next_entry().await {
                if let Ok(ft) = entry.file_type().await {
                    if ft.is_dir() {
                        dirs.push(entry);
                    }
                }
            }
            dirs
        }
        Err(e) => {
            warn!("VIDEO_ROOT does not exist: {:?} — {}", config.video_root, e);
            return Library {
                studios: vec![],
                actors: vec![],
            };
        }
    };

    for studio_entry in &studio_dirs {
        let studio_name = studio_entry.file_name().to_string_lossy().to_string();
        let studio_path = studio_entry.path();

        let mut studio_data = Studio {
            name: studio_name.clone(),
            actors: Vec::new(),
            video_count: 0,
        };

        let entries = match fs::read_dir(&studio_path).await {
            Ok(mut rd) => {
                let mut ents = Vec::new();
                while let Ok(Some(e)) = rd.next_entry().await {
                    ents.push(e);
                }
                ents
            }
            Err(_) => continue,
        };

        // Separate files and directories
        let mut direct_videos = Vec::new();
        let mut actor_dirs = Vec::new();

        for entry in &entries {
            if let Ok(ft) = entry.file_type().await {
                if ft.is_file() {
                    let fname = entry.file_name().to_string_lossy().to_string();
                    let ext = Path::new(&fname)
                        .extension()
                        .and_then(|e| e.to_str())
                        .unwrap_or("")
                        .to_lowercase();
                    if video_exts.contains(ext.as_str()) {
                        direct_videos.push((fname, entry.path()));
                    }
                } else if ft.is_dir() {
                    actor_dirs.push(entry);
                }
            }
        }

        // Handle direct videos (no actor subfolder)
        if !direct_videos.is_empty() {
            let mut videos = Vec::new();
            for (fname, fpath) in &direct_videos {
                if let Some(v) = build_video(fpath, fname, &studio_name, "_direct").await {
                    videos.push(v);
                }
            }
            if !videos.is_empty() {
                studio_data.video_count += videos.len();
                studio_data.actors.push(ActorFolder {
                    name: "_direct".to_string(),
                    video_count: videos.len(),
                    videos,
                });
            }
        }

        // Handle actor subdirectories
        for actor_entry in &actor_dirs {
            let actor_name = actor_entry.file_name().to_string_lossy().to_string();
            let actor_path = actor_entry.path();

            let video_files: Vec<(String, PathBuf)> = match fs::read_dir(&actor_path).await {
                Ok(mut rd) => {
                    let mut files = Vec::new();
                    while let Ok(Some(e)) = rd.next_entry().await {
                        if let Ok(ft) = e.file_type().await {
                            if ft.is_file() {
                                let fname = e.file_name().to_string_lossy().to_string();
                                let ext = Path::new(&fname)
                                    .extension()
                                    .and_then(|ex| ex.to_str())
                                    .unwrap_or("")
                                    .to_lowercase();
                                if video_exts.contains(ext.as_str()) {
                                    files.push((fname, e.path()));
                                }
                            }
                        }
                    }
                    files
                }
                Err(_) => continue,
            };

            let mut videos = Vec::new();
            for (fname, fpath) in &video_files {
                if let Some(v) = build_video(fpath, fname, &studio_name, &actor_name).await {
                    videos.push(v);
                }
            }

            if !videos.is_empty() {
                studio_data.video_count += videos.len();

                // Cross-reference actors
                for video in &videos {
                    for actor in &video.actors {
                        let entry = actors_map
                            .entry(actor.clone())
                            .or_insert_with(|| (HashSet::new(), Vec::new()));
                        entry.0.insert(studio_name.clone());
                        // Avoid duplicates
                        if !entry.1.iter().any(|v| {
                            v.filename == video.filename && v.studio == video.studio
                        }) {
                            entry.1.push(video.clone());
                        }
                    }
                }

                studio_data.actors.push(ActorFolder {
                    name: actor_name,
                    video_count: videos.len(),
                    videos,
                });
            }
        }

        if studio_data.video_count > 0 {
            studios.push(studio_data);
        }
    }

    let actors: Vec<Actor> = actors_map
        .into_iter()
        .map(|(name, (studio_set, videos))| Actor {
            name,
            studio_count: studio_set.len(),
            video_count: videos.len(),
            studios: studio_set.into_iter().collect(),
            videos,
        })
        .collect();

    info!(
        "  📚 Scanned {} studios, {} actors",
        studios.len(),
        actors.len()
    );

    Library { studios, actors }
}
