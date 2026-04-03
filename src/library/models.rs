use serde::{Deserialize, Serialize};

/// A single video file entry
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Video {
    pub filename: String,
    pub title: String,
    pub studio: String,
    pub actor: String,
    pub actors: Vec<String>,
    pub size: u64,
    pub modified: f64,
    pub extension: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub duration: Option<f64>,
}

/// An actor's folder within a studio
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ActorFolder {
    pub name: String,
    pub video_count: usize,
    pub videos: Vec<Video>,
}

/// A studio directory
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Studio {
    pub name: String,
    pub actors: Vec<ActorFolder>,
    pub video_count: usize,
}

/// A cross-referenced actor (appears across studios)
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Actor {
    pub name: String,
    pub studios: Vec<String>,
    pub studio_count: usize,
    pub video_count: usize,
    pub videos: Vec<Video>,
}

/// The full library
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Library {
    pub studios: Vec<Studio>,
    pub actors: Vec<Actor>,
}

/// Studio summary (for /api/studios list)
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StudioSummary {
    pub name: String,
    pub actor_count: usize,
    pub video_count: usize,
}

/// Actor summary (for /api/actors list)
#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ActorSummary {
    pub name: String,
    pub studio_count: usize,
    pub video_count: usize,
    pub studios: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub first_video: Option<FirstVideoRef>,
}

#[derive(Debug, Serialize)]
pub struct FirstVideoRef {
    pub studio: String,
    pub actor: String,
    pub filename: String,
}

/// Search results
#[derive(Debug, Serialize)]
pub struct SearchResults {
    pub studios: Vec<StudioSummary>,
    pub actors: Vec<ActorSummary>,
    pub videos: Vec<Video>,
}

/// Sidecar JSON metadata (per-video .json file)
#[derive(Debug, Deserialize)]
pub struct SidecarMeta {
    #[serde(default)]
    pub actors: Vec<String>,
    #[serde(default)]
    pub duration: Option<f64>,
}

/// Disk cache envelope
#[derive(Debug, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiskCache {
    pub data: Library,
    pub fingerprint: String,
    pub saved_at: f64,
}
