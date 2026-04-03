use actix_web::{web, HttpResponse};
use std::sync::Arc;
use tokio::fs;
use crate::config;
use crate::library::cache::AppState;
use crate::library::models::{ActorSummary, FirstVideoRef};

/// GET /api/actors — all actors (summary)
pub async fn list_actors(state: web::Data<Arc<AppState>>) -> HttpResponse {
    let lib = state.get_library().await;
    let summaries: Vec<ActorSummary> = lib
        .actors
        .iter()
        .map(|a| {
            let first_video = a.videos.first().map(|v| FirstVideoRef {
                studio: v.studio.clone(),
                actor: if v.actor.is_empty() {
                    "_direct".to_string()
                } else {
                    v.actor.clone()
                },
                filename: v.filename.clone(),
            });
            ActorSummary {
                name: a.name.clone(),
                studio_count: a.studio_count,
                video_count: a.video_count,
                studios: a.studios.clone(),
                first_video,
            }
        })
        .collect();

    HttpResponse::Ok()
        .insert_header(("Cache-Control", "public, max-age=300, stale-while-revalidate=30"))
        .json(summaries)
}

/// GET /api/actors/{name} — single actor detail
pub async fn get_actor(
    state: web::Data<Arc<AppState>>,
    name: web::Path<String>,
) -> HttpResponse {
    let lib = state.get_library().await;
    let name_lower = name.to_lowercase();
    match lib.actors.iter().find(|a| a.name.to_lowercase() == name_lower) {
        Some(actor) => HttpResponse::Ok()
            .insert_header(("Cache-Control", "public, max-age=300, stale-while-revalidate=30"))
            .json(actor),
        None => HttpResponse::NotFound().json(serde_json::json!({"error": "Actor not found"})),
    }
}

/// GET /api/actors/{name}/avatar — actor avatar image
pub async fn get_actor_avatar(
    state: web::Data<Arc<AppState>>,
    name: web::Path<String>,
) -> HttpResponse {
    let decoded = urlencoding::decode(&name).map(|cow| cow.into_owned()).unwrap_or_else(|_| name.clone());
    let slug = decoded
        .to_lowercase()
        .split_whitespace()
        .collect::<Vec<_>>()
        .join("-")
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || *c == '-')
        .collect::<String>();

    let avatar_dir = &state.config.avatar_dir;
    let exts = ["webp", "jpg", "jpeg", "png"];

    for ext in &exts {
        let file_path = avatar_dir.join(format!("{}.{}", slug, ext));
        if let Ok(data) = fs::read(&file_path).await {
            return HttpResponse::Ok()
                .insert_header(("Content-Type", config::mime_for_image(ext)))
                .insert_header(("Cache-Control", "public, max-age=604800"))
                .body(data);
        }
    }

    HttpResponse::NoContent().finish()
}

/// GET /api/actors/{name}/banner — actor banner image
pub async fn get_actor_banner(
    state: web::Data<Arc<AppState>>,
    name: web::Path<String>,
) -> HttpResponse {
    let decoded = urlencoding::decode(&name).map(|cow| cow.into_owned()).unwrap_or_else(|_| name.clone());
    let banner_dir = &state.config.actor_banners_dir;
    let exts = ["jpg", "jpeg", "png", "webp"];

    for ext in &exts {
        let test_path = banner_dir.join(format!("{}.{}", decoded, ext));
        if let Ok(data) = fs::read(&test_path).await {
            return HttpResponse::Ok()
                .insert_header(("Content-Type", config::mime_for_image(ext)))
                .insert_header(("Cache-Control", "public, max-age=86400"))
                .body(data);
        }
    }

    HttpResponse::NotFound().json(serde_json::json!({"error": "Banner not found"}))
}
