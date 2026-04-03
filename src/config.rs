use std::path::PathBuf;
use std::collections::HashSet;

/// All directory paths derived from ZEPHYR_ROOT
#[derive(Clone, Debug)]
pub struct AppConfig {
    pub zephyr_root: PathBuf,
    pub video_root: PathBuf,
    pub thumb_root: PathBuf,
    pub sprite_root: PathBuf,
    pub avatar_dir: PathBuf,
    pub studio_logo_dir: PathBuf,
    pub actor_banners_dir: PathBuf,
    pub studio_banners_dir: PathBuf,
    pub stars_bg_dir: PathBuf,
    pub cache_file: PathBuf,
    pub history_file: PathBuf,
    pub favorites_file: PathBuf,
    pub port: u16,
}

impl AppConfig {
    pub fn from_env() -> Self {
        let zephyr_root = PathBuf::from(
            std::env::var("ZEPHYR_ROOT").unwrap_or_else(|_| "X:/Zephyr".to_string()),
        );
        let port: u16 = std::env::var("PORT")
            .unwrap_or_else(|_| "3001".to_string())
            .parse()
            .unwrap_or(3001);

        Self {
            video_root: zephyr_root.join("Videos"),
            thumb_root: zephyr_root.join("VideoThumbnails"),
            sprite_root: zephyr_root.join("VideoSprites"),
            avatar_dir: zephyr_root.join("avatars"),
            studio_logo_dir: zephyr_root.join("Studios"),
            actor_banners_dir: zephyr_root.join("ActorBanners"),
            studio_banners_dir: zephyr_root.join("StudioBanners"),
            stars_bg_dir: zephyr_root.join("StarsBackground"),
            cache_file: zephyr_root.join("zephyr-cache.json"),
            history_file: zephyr_root.join("zephyr-history.json"),
            favorites_file: zephyr_root.join("zephyr-favorites.json"),
            zephyr_root,
            port,
        }
    }
}

/// Video file extensions we recognize
pub fn video_extensions() -> HashSet<&'static str> {
    [
        "mp4", "mkv", "avi", "mov", "wmv", "flv", "webm", "m4v", "mpg", "mpeg", "ts",
    ]
    .into_iter()
    .collect()
}

/// Image extensions for thumbnails
pub fn image_extensions() -> &'static [&'static str] {
    &["jpg", "jpeg", "png", "webp", "avif"]
}

/// MIME type from file extension
pub fn mime_for_video(ext: &str) -> &'static str {
    match ext {
        "mp4" | "m4v" => "video/mp4",
        "mkv" => "video/x-matroska",
        "avi" => "video/x-msvideo",
        "mov" => "video/quicktime",
        "wmv" => "video/x-ms-wmv",
        "flv" => "video/x-flv",
        "webm" => "video/webm",
        "mpg" | "mpeg" => "video/mpeg",
        "ts" => "video/mp2t",
        _ => "video/mp4",
    }
}

pub fn mime_for_image(ext: &str) -> &'static str {
    match ext {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "gif" => "image/gif",
        _ => "image/jpeg",
    }
}
