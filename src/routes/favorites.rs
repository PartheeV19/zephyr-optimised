use actix_web::{web, HttpResponse};
use std::sync::Arc;
use tokio::fs;
use crate::library::cache::AppState;

/// GET /api/favorites
pub async fn get_favorites(state: web::Data<Arc<AppState>>) -> HttpResponse {
    match fs::read_to_string(&state.config.favorites_file).await {
        Ok(raw) => match serde_json::from_str::<serde_json::Value>(&raw) {
            Ok(val) => HttpResponse::Ok()
                .insert_header(("Cache-Control", "public, max-age=300, stale-while-revalidate=30"))
                .json(val),
            Err(_) => HttpResponse::Ok().json(serde_json::json!([])),
        },
        Err(_) => HttpResponse::Ok().json(serde_json::json!([])),
    }
}

/// POST /api/favorites
pub async fn save_favorites(
    state: web::Data<Arc<AppState>>,
    body: web::Json<serde_json::Value>,
) -> HttpResponse {
    match serde_json::to_string(&body.into_inner()) {
        Ok(json) => match fs::write(&state.config.favorites_file, json).await {
            Ok(_) => HttpResponse::Ok().json(serde_json::json!({"success": true})),
            Err(e) => {
                log::error!("Error saving favorites: {}", e);
                HttpResponse::InternalServerError()
                    .json(serde_json::json!({"error": "Failed to save favorites"}))
            }
        },
        Err(e) => {
            log::error!("Error serializing favorites: {}", e);
            HttpResponse::InternalServerError()
                .json(serde_json::json!({"error": "Failed to save favorites"}))
        }
    }
}
