use actix_web::{web, HttpResponse};
use std::sync::Arc;
use serde::Deserialize;
use crate::library::cache::AppState;
use crate::library::models::{ActorSummary, FirstVideoRef, StudioSummary, SearchResults};

#[derive(Deserialize)]
pub struct PaginationParams {
    pub limit: Option<usize>,
    pub offset: Option<usize>,
}

/// GET /api/videos?limit=N&offset=N — all videos (paginated, sorted by modified desc)
pub async fn list_videos(
    state: web::Data<Arc<AppState>>,
    query: web::Query<PaginationParams>,
) -> HttpResponse {
    let lib = state.get_library().await;
    let mut all_videos = Vec::new();
    for studio in &lib.studios {
        for actor_folder in &studio.actors {
            all_videos.extend(actor_folder.videos.iter().cloned());
        }
    }
    all_videos.sort_by(|a, b| b.modified.partial_cmp(&a.modified).unwrap_or(std::cmp::Ordering::Equal));

    let limit = query.limit.unwrap_or(50);
    let offset = query.offset.unwrap_or(0);
    let page: Vec<_> = all_videos.into_iter().skip(offset).take(limit).collect();

    HttpResponse::Ok()
        .insert_header(("Cache-Control", "public, max-age=300, stale-while-revalidate=30"))
        .json(page)
}

#[derive(Deserialize)]
pub struct SearchQuery {
    pub q: Option<String>,
}

/// GET /api/search?q= — search studios, actors, and videos
pub async fn search(
    state: web::Data<Arc<AppState>>,
    query: web::Query<SearchQuery>,
) -> HttpResponse {
    let q = query
        .q
        .as_deref()
        .unwrap_or("")
        .to_lowercase()
        .trim()
        .to_string();

    if q.is_empty() {
        return HttpResponse::Ok().json(SearchResults {
            studios: vec![],
            actors: vec![],
            videos: vec![],
        });
    }

    let lib = state.get_library().await;

    let matched_studios: Vec<StudioSummary> = lib
        .studios
        .iter()
        .filter(|s| s.name.to_lowercase().contains(&q))
        .take(20)
        .map(|s| StudioSummary {
            name: s.name.clone(),
            actor_count: s.actors.len(),
            video_count: s.video_count,
        })
        .collect();

    let matched_actors: Vec<ActorSummary> = lib
        .actors
        .iter()
        .filter(|a| a.name.to_lowercase().contains(&q))
        .take(20)
        .map(|a| ActorSummary {
            name: a.name.clone(),
            studio_count: a.studio_count,
            video_count: a.video_count,
            studios: a.studios.clone(),
            first_video: a.videos.first().map(|v| FirstVideoRef {
                studio: v.studio.clone(),
                actor: v.actor.clone(),
                filename: v.filename.clone(),
            }),
        })
        .collect();

    let mut matched_videos = Vec::new();
    for studio in &lib.studios {
        for actor_folder in &studio.actors {
            for video in &actor_folder.videos {
                if video.title.to_lowercase().contains(&q) {
                    matched_videos.push(video.clone());
                    if matched_videos.len() >= 50 {
                        break;
                    }
                }
            }
            if matched_videos.len() >= 50 {
                break;
            }
        }
        if matched_videos.len() >= 50 {
            break;
        }
    }

    HttpResponse::Ok()
        .insert_header(("Cache-Control", "public, max-age=300, stale-while-revalidate=30"))
        .json(SearchResults {
            studios: matched_studios,
            actors: matched_actors,
            videos: matched_videos,
        })
}
