mod config;
mod library;
mod routes;

use std::sync::Arc;
use actix_web::{web, App, HttpServer, middleware};
use actix_cors::Cors;
use log::info;

use crate::config::AppConfig;
use crate::library::cache::AppState;
use crate::library::watcher;

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    // Load .env and init logger
    dotenvy::dotenv().ok();
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info")).init();

    let config = AppConfig::from_env();
    let port = config.port;

    info!("");
    info!("  🎬 Zephyr API Server (Rust/Actix-web)");
    info!("  📁 Videos:     {:?}", config.video_root);
    info!("  🖼️  Thumbnails: {:?}", config.thumb_root);
    info!("  🎞️  Sprites:    {:?}", config.sprite_root);
    info!("  👤 Avatars:    {:?}", config.avatar_dir);
    info!("  💾 Cache:      {:?}", config.cache_file);

    let state = Arc::new(AppState::new(config));

    // Load disk cache on startup
    state.load_disk_cache().await;

    // Build thumbnail index
    state.build_thumbnail_index().await;

    // Start file watcher (keep handle alive)
    let _watcher = watcher::start_watcher(state.clone());

    info!("  🚀 Starting server on http://0.0.0.0:{}", port);
    info!("");

    let state_data = web::Data::new(state);

    HttpServer::new(move || {
        let cors = Cors::permissive();

        App::new()
            .wrap(cors)
            .wrap(middleware::Compress::default())
            .app_data(state_data.clone())
            .app_data(web::JsonConfig::default().limit(10 * 1024 * 1024)) // 10MB JSON limit
            // Library
            .route("/api/library", web::get().to(routes::library::get_library))
            .route("/api/library/refresh", web::post().to(routes::library::refresh_library))
            .route("/api/carousel", web::get().to(routes::library::get_carousel))
            // Studios
            .route("/api/studios", web::get().to(routes::studios::list_studios))
            .route("/api/studios/{name}", web::get().to(routes::studios::get_studio))
            .route("/api/studios/{name}/logo", web::get().to(routes::studios::get_studio_logo))
            .route("/api/studios/{name}/banner", web::get().to(routes::studios::get_studio_banner))
            // Actors
            .route("/api/actors", web::get().to(routes::actors::list_actors))
            .route("/api/actors/{name}", web::get().to(routes::actors::get_actor))
            .route("/api/actors/{name}/avatar", web::get().to(routes::actors::get_actor_avatar))
            .route("/api/actors/{name}/banner", web::get().to(routes::actors::get_actor_banner))
            // Videos & Search
            .route("/api/videos", web::get().to(routes::videos::list_videos))
            .route("/api/search", web::get().to(routes::videos::search))
            // Streaming
            .route("/api/stream/{studio}/{actor}/{filename}", web::get().to(routes::stream::stream_video))
            // Media (thumbnails, sprites, VTT)
            .route("/api/thumbnail/{studio}/{actor}/{filename}", web::get().to(routes::media::get_thumbnail))
            .route("/api/sprite/{studio}/{actor}/{filename}", web::get().to(routes::media::get_sprite))
            .route("/api/sprite-vtt/{studio}/{actor}/{filename}", web::get().to(routes::media::get_sprite_vtt))
            .route("/api/stars/background", web::get().to(routes::media::get_stars_background))
            // History & Favorites
            .route("/api/history", web::get().to(routes::history::get_history))
            .route("/api/history", web::post().to(routes::history::save_history))
            .route("/api/favorites", web::get().to(routes::favorites::get_favorites))
            .route("/api/favorites", web::post().to(routes::favorites::save_favorites))
    })
    .bind(("0.0.0.0", port))?
    .keep_alive(std::time::Duration::from_secs(100))
    .workers(num_cpus::get())
    .run()
    .await
}
