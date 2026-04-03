use std::sync::Arc;
use std::path::Path;
use notify::{RecommendedWatcher, RecursiveMode, Watcher, Config};
use log::{info, warn};
use crate::config;
use crate::library::cache::AppState;

/// Start watching VIDEO_ROOT for changes; invalidate cache on add/remove
pub fn start_watcher(state: Arc<AppState>) -> Option<RecommendedWatcher> {
    let video_root = state.config.video_root.clone();
    let video_exts = config::video_extensions();

    let state_clone = state.clone();
    let mut watcher = match RecommendedWatcher::new(
        move |res: Result<notify::Event, notify::Error>| {
            if let Ok(event) = res {
                let dominated_by_video = event.paths.iter().any(|p| {
                    p.extension()
                        .and_then(|e| e.to_str())
                        .map(|e| video_exts.contains(e.to_lowercase().as_str()))
                        .unwrap_or(false)
                });
                if dominated_by_video {
                    match event.kind {
                        notify::EventKind::Create(_) | notify::EventKind::Remove(_) => {
                            let basename = event
                                .paths
                                .first()
                                .and_then(|p| p.file_name())
                                .and_then(|n| n.to_str())
                                .unwrap_or("unknown");
                            info!("  📂 File change detected: {}", basename);
                            let st = state_clone.clone();
                            tokio::spawn(async move {
                                st.invalidate().await;
                            });
                        }
                        _ => {}
                    }
                }
            }
        },
        Config::default(),
    ) {
        Ok(w) => w,
        Err(e) => {
            warn!("  ⚠️  Could not start file watcher: {}", e);
            return None;
        }
    };

    if let Err(e) = watcher.watch(Path::new(&video_root), RecursiveMode::Recursive) {
        warn!("  ⚠️  Could not watch {:?}: {}", video_root, e);
        return None;
    }

    info!("  👁️  Watching {:?} for changes", video_root);
    Some(watcher)
}
