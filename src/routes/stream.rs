use actix_web::{web, HttpRequest, HttpResponse};
use std::sync::Arc;
use tokio::fs::File;
use tokio::io::{AsyncReadExt, AsyncSeekExt};
use crate::config;
use crate::library::cache::AppState;

const CHUNK_SIZE: u64 = 10 * 1024 * 1024; // 10 MB

/// GET /api/stream/{studio}/{actor}/{filename} — video streaming with Range support
pub async fn stream_video(
    state: web::Data<Arc<AppState>>,
    path: web::Path<(String, String, String)>,
    req: HttpRequest,
) -> HttpResponse {
    let (studio, actor, filename) = path.into_inner();
    let decoded_studio = urlencoding::decode(&studio).map(|cow| cow.into_owned()).unwrap_or_else(|_| studio.clone());
    let decoded_actor = urlencoding::decode(&actor).map(|cow| cow.into_owned()).unwrap_or_else(|_| actor.clone());
    let decoded_filename = urlencoding::decode(&filename).map(|cow| cow.into_owned()).unwrap_or_else(|_| filename.clone());

    let file_path = if decoded_actor == "_direct" {
        state
            .config
            .video_root
            .join(&decoded_studio)
            .join(&decoded_filename)
    } else {
        state
            .config
            .video_root
            .join(&decoded_studio)
            .join(&decoded_actor)
            .join(&decoded_filename)
    };

    let metadata = match tokio::fs::metadata(&file_path).await {
        Ok(m) => m,
        Err(_) => {
            return HttpResponse::NotFound()
                .json(serde_json::json!({"error": "Video not found"}));
        }
    };

    let file_size = metadata.len();
    let ext = std::path::Path::new(&decoded_filename)
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("mp4")
        .to_lowercase();
    let content_type = config::mime_for_video(&ext);

    // ETag based on path + size + mtime (using fast xxhash instead of MD5)
    let mtime = metadata
        .modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let etag_input = format!("{}-{}-{}", file_path.display(), file_size, mtime);
    let etag = format!("{:x}", xxhash_rust::xxh3::xxh3_64(etag_input.as_bytes()));

    // ETag match check
    if let Some(if_none_match) = req.headers().get("if-none-match") {
        if if_none_match.to_str().unwrap_or("") == etag {
            return HttpResponse::NotModified().finish();
        }
    }

    let range_header = req.headers().get("range");

    if let Some(range_val) = range_header {
        let range_str = range_val.to_str().unwrap_or("");
        if let Some(range) = parse_range(range_str, file_size) {
            let (start, end) = range;
            let chunk_size = end - start + 1;

            match File::open(&file_path).await {
                Ok(mut file) => {
                    if let Err(_) = file.seek(std::io::SeekFrom::Start(start)).await {
                        return HttpResponse::InternalServerError().finish();
                    }

                    let mut buf = vec![0u8; chunk_size as usize];
                    let mut total_read = 0usize;
                    while total_read < chunk_size as usize {
                        match file.read(&mut buf[total_read..]).await {
                            Ok(0) => break,
                            Ok(n) => total_read += n,
                            Err(_) => break,
                        }
                    }
                    buf.truncate(total_read);

                    HttpResponse::PartialContent()
                        .insert_header(("Content-Range", format!("bytes {}-{}/{}", start, end, file_size)))
                        .insert_header(("Accept-Ranges", "bytes"))
                        .insert_header(("Content-Length", total_read.to_string()))
                        .insert_header(("Content-Type", content_type))
                        .insert_header(("Connection", "keep-alive"))
                        .insert_header(("Cache-Control", "public, max-age=86400"))
                        .insert_header(("ETag", etag))
                        .body(buf)
                }
                Err(_) => HttpResponse::InternalServerError().finish(),
            }
        } else {
            HttpResponse::RangeNotSatisfiable()
                .insert_header(("Content-Range", format!("bytes */{}", file_size)))
                .finish()
        }
    } else {
        // No range — stream entire file
        match tokio::fs::read(&file_path).await {
            Ok(data) => HttpResponse::Ok()
                .insert_header(("Content-Length", file_size.to_string()))
                .insert_header(("Content-Type", content_type))
                .insert_header(("Accept-Ranges", "bytes"))
                .insert_header(("Connection", "keep-alive"))
                .insert_header(("Cache-Control", "public, max-age=86400"))
                .insert_header(("ETag", etag))
                .body(data),
            Err(_) => HttpResponse::InternalServerError().finish(),
        }
    }
}

/// Parse "bytes=START-END" range header
fn parse_range(range_str: &str, file_size: u64) -> Option<(u64, u64)> {
    let range_str = range_str.strip_prefix("bytes=")?;
    let parts: Vec<&str> = range_str.splitn(2, '-').collect();
    if parts.len() != 2 {
        return None;
    }

    let start: u64 = parts[0].parse().ok()?;
    let end: u64 = if parts[1].is_empty() {
        std::cmp::min(start + CHUNK_SIZE, file_size - 1)
    } else {
        parts[1].parse().ok()?
    };

    if start >= file_size || end >= file_size || start > end {
        return None;
    }

    Some((start, end))
}
