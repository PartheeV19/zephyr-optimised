use actix_web::{web, HttpResponse};
use std::sync::Arc;
use crate::library::cache::AppState;

/// GET /api/library — full library
pub async fn get_library(state: web::Data<Arc<AppState>>) -> HttpResponse {
    let lib = state.get_library().await;
    HttpResponse::Ok()
        .insert_header(("Cache-Control", "public, max-age=300, stale-while-revalidate=30"))
        .json(lib)
}

/// POST /api/library/refresh — force rescan
pub async fn refresh_library(state: web::Data<Arc<AppState>>) -> HttpResponse {
    state.invalidate().await;
    let lib = state.get_library().await;
    HttpResponse::Ok().json(lib)
}

/// GET /api/carousel — 5 random videos, cached until restart
pub async fn get_carousel(state: web::Data<Arc<AppState>>) -> HttpResponse {
    // Return cached carousel if available
    {
        let cached = state.carousel_cache.read().await;
        if let Some(ref c) = *cached {
            return HttpResponse::Ok()
                .insert_header(("Cache-Control", "public, max-age=300, stale-while-revalidate=30"))
                .json(c);
        }
    }

    let lib = state.get_library().await;
    let mut all_videos = Vec::new();
    for studio in &lib.studios {
        for actor_folder in &studio.actors {
            all_videos.extend(actor_folder.videos.iter().cloned());
        }
    }

    if all_videos.is_empty() {
        return HttpResponse::Ok().json(Vec::<()>::new());
    }

    // Fisher-Yates shuffle and take 5
    use rand::seq::SliceRandom;
    let mut rng = rand::thread_rng();
    all_videos.shuffle(&mut rng);
    let carousel: Vec<_> = all_videos.into_iter().take(5).collect();

    *state.carousel_cache.write().await = Some(carousel.clone());

    HttpResponse::Ok()
        .insert_header(("Cache-Control", "public, max-age=300, stale-while-revalidate=30"))
        .json(carousel)
}
