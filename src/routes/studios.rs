use actix_web::{web, HttpRequest, HttpResponse};
use std::sync::Arc;
use tokio::fs;
use crate::config;
use crate::library::cache::AppState;
use crate::library::models::StudioSummary;

/// GET /api/studios — all studios (summary)
pub async fn list_studios(state: web::Data<Arc<AppState>>) -> HttpResponse {
    let lib = state.get_library().await;
    let summaries: Vec<StudioSummary> = lib
        .studios
        .iter()
        .map(|s| StudioSummary {
            name: s.name.clone(),
            actor_count: s.actors.len(),
            video_count: s.video_count,
        })
        .collect();

    HttpResponse::Ok()
        .insert_header(("Cache-Control", "public, max-age=300, stale-while-revalidate=30"))
        .json(summaries)
}

/// GET /api/studios/{name} — single studio detail
pub async fn get_studio(
    state: web::Data<Arc<AppState>>,
    name: web::Path<String>,
) -> HttpResponse {
    let lib = state.get_library().await;
    let name_lower = name.to_lowercase();
    match lib.studios.iter().find(|s| s.name.to_lowercase() == name_lower) {
        Some(studio) => HttpResponse::Ok()
            .insert_header(("Cache-Control", "public, max-age=300, stale-while-revalidate=30"))
            .json(studio),
        None => HttpResponse::NotFound().json(serde_json::json!({"error": "Studio not found"})),
    }
}

/// GET /api/studios/{name}/logo — studio logo image
pub async fn get_studio_logo(
    state: web::Data<Arc<AppState>>,
    name: web::Path<String>,
    _req: HttpRequest,
) -> HttpResponse {
    let logo_dir = &state.config.studio_logo_dir;
    if !logo_dir.exists() {
        return HttpResponse::NoContent().finish();
    }

    let entries = match fs::read_dir(logo_dir).await {
        Ok(mut rd) => {
            let mut files = Vec::new();
            while let Ok(Some(e)) = rd.next_entry().await {
                files.push(e.file_name().to_string_lossy().to_string());
            }
            files
        }
        Err(_) => return HttpResponse::NoContent().finish(),
    };

    let name_lower = name.to_lowercase();
    for fname in &entries {
        let p = std::path::Path::new(fname);
        let base = p.file_stem().and_then(|s| s.to_str()).unwrap_or("");
        if base.to_lowercase() == name_lower {
            let full_path = logo_dir.join(fname);
            if let Ok(data) = fs::read(&full_path).await {
                let ext = p
                    .extension()
                    .and_then(|e| e.to_str())
                    .unwrap_or("jpg")
                    .to_lowercase();
                return HttpResponse::Ok()
                    .insert_header(("Content-Type", config::mime_for_image(&ext)))
                    .insert_header(("Cache-Control", "public, max-age=604800"))
                    .body(data);
            }
        }
    }

    HttpResponse::NoContent().finish()
}

/// GET /api/studios/{name}/banner — studio banner image
pub async fn get_studio_banner(
    state: web::Data<Arc<AppState>>,
    name: web::Path<String>,
) -> HttpResponse {
    let decoded = urlencoding::decode(&name).map(|cow| cow.into_owned()).unwrap_or_else(|_| name.clone());
    let banner_dir = &state.config.studio_banners_dir;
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
