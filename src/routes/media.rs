use actix_web::{web, HttpResponse};
use std::sync::Arc;
use tokio::fs;
use crate::config;
use crate::library::cache::AppState;

/// GET /api/thumbnail/{studio}/{actor}/{filename}
pub async fn get_thumbnail(
    state: web::Data<Arc<AppState>>,
    path: web::Path<(String, String, String)>,
) -> HttpResponse {
    let (studio, actor, filename) = path.into_inner();
    let decoded_studio = urlencoding::decode(&studio).map(|cow| cow.into_owned()).unwrap_or_else(|_| studio.clone());
    let decoded_actor = urlencoding::decode(&actor).map(|cow| cow.into_owned()).unwrap_or_else(|_| actor.clone());
    let decoded_filename = urlencoding::decode(&filename).map(|cow| cow.into_owned()).unwrap_or_else(|_| filename.clone());

    let base_name = std::path::Path::new(&decoded_filename)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_string();

    // Fast path: look up pre-built thumbnail index
    let key = format!("{}|{}|{}", decoded_studio, decoded_actor, base_name);
    {
        let index = state.thumbnail_index.read().await;
        if let Some(indexed_path) = index.get(&key) {
            if let Ok(data) = fs::read(indexed_path).await {
                let ext = indexed_path
                    .extension()
                    .and_then(|e| e.to_str())
                    .unwrap_or("jpg")
                    .to_lowercase();
                return HttpResponse::Ok()
                    .insert_header(("Content-Type", config::mime_for_image(&ext)))
                    .insert_header(("Cache-Control", "public, max-age=604800, immutable"))
                    .body(data);
            }
        }
    }

    // Fallback: probe disk
    let base_path = if decoded_actor == "_direct" {
        state.config.thumb_root.join(&decoded_studio).join(&base_name)
    } else {
        state
            .config
            .thumb_root
            .join(&decoded_studio)
            .join(&decoded_actor)
            .join(&base_name)
    };

    for ext in config::image_extensions() {
        let thumb_path = base_path.with_extension(ext);
        if let Ok(data) = fs::read(&thumb_path).await {
            // Add to index for future requests
            {
                let mut index = state.thumbnail_index.write().await;
                index.insert(key, thumb_path);
            }
            return HttpResponse::Ok()
                .insert_header(("Content-Type", config::mime_for_image(ext)))
                .insert_header(("Cache-Control", "public, max-age=604800, immutable"))
                .body(data);
        }
    }

    HttpResponse::NoContent().finish()
}

/// GET /api/sprite/{studio}/{actor}/{filename}
pub async fn get_sprite(
    state: web::Data<Arc<AppState>>,
    path: web::Path<(String, String, String)>,
) -> HttpResponse {
    let (studio, actor, filename) = path.into_inner();
    let decoded_studio = urlencoding::decode(&studio).map(|cow| cow.into_owned()).unwrap_or_else(|_| studio.clone());
    let decoded_actor = urlencoding::decode(&actor).map(|cow| cow.into_owned()).unwrap_or_else(|_| actor.clone());
    let decoded_filename = urlencoding::decode(&filename).map(|cow| cow.into_owned()).unwrap_or_else(|_| filename.clone());

    let base_name = std::path::Path::new(&decoded_filename)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("");

    let sprite_path = if decoded_actor == "_direct" {
        state
            .config
            .sprite_root
            .join(&decoded_studio)
            .join("sprites")
            .join(format!("{}.webp", base_name))
    } else {
        state
            .config
            .sprite_root
            .join(&decoded_studio)
            .join(&decoded_actor)
            .join("sprites")
            .join(format!("{}.webp", base_name))
    };

    if let Ok(data) = fs::read(&sprite_path).await {
        return HttpResponse::Ok()
            .insert_header(("Content-Type", "image/webp"))
            .insert_header(("Cache-Control", "public, max-age=604800, immutable"))
            .body(data);
    }

    HttpResponse::NoContent().finish()
}

/// GET /api/sprite-vtt/{studio}/{actor}/{filename}
pub async fn get_sprite_vtt(
    state: web::Data<Arc<AppState>>,
    path: web::Path<(String, String, String)>,
) -> HttpResponse {
    let (studio, actor, filename) = path.into_inner();
    let decoded_studio = urlencoding::decode(&studio).map(|cow| cow.into_owned()).unwrap_or_else(|_| studio.clone());
    let decoded_actor = urlencoding::decode(&actor).map(|cow| cow.into_owned()).unwrap_or_else(|_| actor.clone());
    let decoded_filename = urlencoding::decode(&filename).map(|cow| cow.into_owned()).unwrap_or_else(|_| filename.clone());

    let base_name = std::path::Path::new(&decoded_filename)
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("");

    let vtt_path = if decoded_actor == "_direct" {
        state
            .config
            .sprite_root
            .join(&decoded_studio)
            .join("vtt")
            .join(format!("{}.vtt", base_name))
    } else {
        state
            .config
            .sprite_root
            .join(&decoded_studio)
            .join(&decoded_actor)
            .join("vtt")
            .join(format!("{}.vtt", base_name))
    };

    if let Ok(data) = fs::read(&vtt_path).await {
        return HttpResponse::Ok()
            .insert_header(("Content-Type", "text/vtt"))
            .insert_header(("Cache-Control", "public, max-age=604800, immutable"))
            .body(data);
    }

    HttpResponse::NoContent().finish()
}

/// GET /api/stars/background — random stars background image
pub async fn get_stars_background(state: web::Data<Arc<AppState>>) -> HttpResponse {
    let bg_dir = &state.config.stars_bg_dir;

    let images: Vec<String> = match fs::read_dir(bg_dir).await {
        Ok(mut rd) => {
            let mut files = Vec::new();
            while let Ok(Some(e)) = rd.next_entry().await {
                let fname = e.file_name().to_string_lossy().to_string();
                let ext = std::path::Path::new(&fname)
                    .extension()
                    .and_then(|e| e.to_str())
                    .unwrap_or("")
                    .to_lowercase();
                if ["jpg", "jpeg", "png", "webp", "gif"].contains(&ext.as_str()) {
                    files.push(fname);
                }
            }
            files
        }
        Err(_) => {
            return HttpResponse::NotFound()
                .json(serde_json::json!({"error": "No background images found"}));
        }
    };

    if images.is_empty() {
        return HttpResponse::NotFound()
            .json(serde_json::json!({"error": "No background images found"}));
    }

    use rand::Rng;
    let idx = rand::thread_rng().gen_range(0..images.len());
    let img_path = bg_dir.join(&images[idx]);

    if let Ok(data) = fs::read(&img_path).await {
        let ext = std::path::Path::new(&images[idx])
            .extension()
            .and_then(|e| e.to_str())
            .unwrap_or("jpg")
            .to_lowercase();
        return HttpResponse::Ok()
            .insert_header(("Content-Type", config::mime_for_image(&ext)))
            .insert_header(("Cache-Control", "public, max-age=3600"))
            .body(data);
    }

    HttpResponse::InternalServerError()
        .json(serde_json::json!({"error": "Internal server error"}))
}
