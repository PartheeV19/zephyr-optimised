mod config;
mod library;
mod routes;

// High-performance allocator
#[global_allocator]
static GLOBAL: mimalloc::MiMalloc = mimalloc::MiMalloc;

use std::path::PathBuf;
use std::sync::Arc;

use actix_cors::Cors;
use actix_files::{Files, NamedFile};
use actix_web::dev::{fn_service, ServiceRequest, ServiceResponse};
use actix_web::{http::Method, middleware, web, App, HttpResponse, HttpServer};
use log::info;

use crate::config::AppConfig;
use crate::library::cache::AppState;
use crate::library::watcher;

async fn health_check() -> HttpResponse {
    HttpResponse::Ok().json(serde_json::json!({"status": "ok"}))
}

#[actix_web::main]
async fn main() -> std::io::Result<()> {
    dotenvy::dotenv().ok();
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info")).init();

    let config = AppConfig::from_env();
    let port = config.port;
    let frontend_dist = PathBuf::from("frontend").join("dist");
    let frontend_index = frontend_dist.join("index.html");
    let serve_frontend = frontend_index.exists();

    info!("");
    info!("  Zephyr API Server (Rust/Actix-web)");
    info!("  Videos:     {:?}", config.video_root);
    info!("  Thumbnails: {:?}", config.thumb_root);
    info!("  Sprites:    {:?}", config.sprite_root);
    info!("  Avatars:    {:?}", config.avatar_dir);
    info!("  Cache:      {:?}", config.cache_file);

    let state = Arc::new(AppState::new(config));

    state.load_disk_cache().await;
    state.build_thumbnail_index().await;

    let _watcher = watcher::start_watcher(state.clone());

    if serve_frontend {
        info!("  Frontend:   {:?}", frontend_dist);
    }

    info!("  Starting server on http://0.0.0.0:{}", port);
    info!("");

    let state_data = web::Data::new(state);

    HttpServer::new(move || {
        let cors = Cors::permissive();
        let mut app = App::new()
            .wrap(cors)
            .wrap(middleware::Compress::default())
            .app_data(state_data.clone())
            .app_data(web::JsonConfig::default().limit(10 * 1024 * 1024))
            .route("/api/library", web::get().to(routes::library::get_library))
            .route("/api/library/refresh", web::post().to(routes::library::refresh_library))
            .route("/api/carousel", web::get().to(routes::library::get_carousel))
            .route("/api/studios", web::get().to(routes::studios::list_studios))
            .route("/api/studios/{name}", web::get().to(routes::studios::get_studio))
            .route("/api/studios/{name}/logo", web::get().to(routes::studios::get_studio_logo))
            .route("/api/studios/{name}/banner", web::get().to(routes::studios::get_studio_banner))
            .route("/api/actors", web::get().to(routes::actors::list_actors))
            .route("/api/actors/{name}", web::get().to(routes::actors::get_actor))
            .route("/api/actors/{name}/avatar", web::get().to(routes::actors::get_actor_avatar))
            .route("/api/actors/{name}/banner", web::get().to(routes::actors::get_actor_banner))
            .route("/api/videos", web::get().to(routes::videos::list_videos))
            .route("/api/search", web::get().to(routes::videos::search))
            .route(
                "/api/stream/{studio}/{actor}/{filename}",
                web::get().to(routes::stream::stream_video),
            )
            .route(
                "/api/thumbnail/{studio}/{actor}/{filename}",
                web::get().to(routes::media::get_thumbnail),
            )
            .route(
                "/api/sprite/{studio}/{actor}/{filename}",
                web::get().to(routes::media::get_sprite),
            )
            .route(
                "/api/sprite-vtt/{studio}/{actor}/{filename}",
                web::get().to(routes::media::get_sprite_vtt),
            )
            .route(
                "/api/stars/background",
                web::get().to(routes::media::get_stars_background),
            )
            .route("/api/history", web::get().to(routes::history::get_history))
            .route("/api/history", web::post().to(routes::history::save_history))
            .route("/api/favorites", web::get().to(routes::favorites::get_favorites))
            .route("/api/favorites", web::post().to(routes::favorites::save_favorites))
            .route("/api/health", web::get().to(health_check))
            .service(web::resource("/api/{tail:.*}").to(|| async {
                HttpResponse::NotFound().json(serde_json::json!({"error": "API route not found"}))
            }));

        if serve_frontend {
            let spa_index = frontend_index.clone();

            app = app.service(
                Files::new("/", frontend_dist.clone())
                    .index_file("index.html")
                    .use_etag(true)
                    .use_last_modified(true)
                    .default_handler(fn_service(move |req: ServiceRequest| {
                        let spa_index = spa_index.clone();

                        async move {
                            let (req, _) = req.into_parts();
                            let is_document_request =
                                matches!(*req.method(), Method::GET | Method::HEAD)
                                    && !req.path().starts_with("/api/")
                                    && std::path::Path::new(req.path()).extension().is_none();

                            if !is_document_request {
                                return Ok(ServiceResponse::new(
                                    req,
                                    HttpResponse::NotFound().finish(),
                                ));
                            }

                            let file = NamedFile::open_async(spa_index)
                                .await?
                                .use_etag(true)
                                .use_last_modified(true);
                            let res = file.into_response(&req);

                            Ok(ServiceResponse::new(req, res))
                        }
                    })),
            );
        }

        app
    })
    .bind(("0.0.0.0", port))?
    .keep_alive(std::time::Duration::from_secs(75))
    .workers(num_cpus::get() * 2)  // 2x for filesystem I/O workloads
    .run()
    .await
}
#[cfg(test)]
mod tests {
    use super::*;
    use actix_web::{test, App};

    #[actix_web::test]
    async fn health_check_endpoint_returns_ok() {
        let app = test::init_service(App::new().route("/api/health", web::get().to(health_check))).await;
        let req = test::TestRequest::get().uri("/api/health").to_request();
        let resp = test::call_service(&app, req).await;

        assert!(resp.status().is_success());

        let bytes = test::read_body(resp).await;
        let body: serde_json::Value = serde_json::from_slice(&bytes).unwrap();
        assert_eq!(body, serde_json::json!({"status": "ok"}));
    }
}