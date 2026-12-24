use axum::{
    extract::State,
    http::StatusCode,
    routing::{get, put},
    Json, Router,
};
use serde::{Deserialize, Serialize};
use std::{net::SocketAddr, path::PathBuf, sync::Arc};
use tokio::sync::RwLock;
use tower_http::{
    cors::CorsLayer,
    services::{ServeDir, ServeFile},
};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct AppSettings {
    swap_hands: bool,
    #[serde(default)]
    invert_pitch_angle: bool,
    #[serde(default = "default_pitch_divisions")]
    pitch_divisions: u8,
    #[serde(default = "default_hand_volume_control")]
    hand_volume_control: bool,
    finger_mode: String,
    scale: String,
    base_octave: i32,
    angle_range_semitones: f32,
    angle_sensitivity: f32,
    quantize_pitch: bool,
    waveform: i32,
    brightness: f32,
    glide_ms: f32,
    volume: f32,
    wave_color: String,
    wave_secondary_color: String,
    wave_height: f32,
    wave_smoothness: f32,
    #[serde(default = "default_wave_sensitivity")]
    wave_sensitivity: f32,
    #[serde(default = "default_wave_thickness")]
    wave_thickness: f32,
    wave_layers: u8,
    show_hand_landmarks: bool,
}

fn default_pitch_divisions() -> u8 {
    3
}

fn default_hand_volume_control() -> bool {
    true
}

fn default_wave_sensitivity() -> f32 {
    1.0
}

fn default_wave_thickness() -> f32 {
    2.4
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            swap_hands: false,
            invert_pitch_angle: false,
            pitch_divisions: 3,
            hand_volume_control: true,
            finger_mode: "count".to_string(),
            scale: "pentatonic_major".to_string(),
            base_octave: 4,
            angle_range_semitones: 12.0,
            angle_sensitivity: 1.0,
            quantize_pitch: false,
            waveform: 0,
            brightness: 0.58,
            glide_ms: 5.0,
            volume: 0.7,
            wave_color: "#38bdf8".to_string(),
            wave_secondary_color: "#a855f7".to_string(),
            wave_height: 0.85,
            wave_smoothness: 0.8,
            wave_sensitivity: 1.0,
            wave_thickness: 2.4,
            wave_layers: 3,
            show_hand_landmarks: true,
        }
    }
}

#[derive(Clone)]
struct AppState {
    settings: Arc<RwLock<AppSettings>>,
    settings_path: PathBuf,
}

async fn health() -> &'static str {
    "ok"
}

async fn get_settings(State(state): State<AppState>) -> Json<AppSettings> {
    let settings = state.settings.read().await.clone();
    Json(settings)
}

async fn update_settings(
    State(state): State<AppState>,
    Json(payload): Json<AppSettings>,
) -> Result<Json<AppSettings>, StatusCode> {
    {
        let mut guard = state.settings.write().await;
        *guard = payload.clone();
    }
    if let Ok(json) = serde_json::to_string_pretty(&payload) {
        let _ = tokio::fs::write(&state.settings_path, json).await;
    }
    Ok(Json(payload))
}

#[tokio::main]
async fn main() {
    let settings_path = PathBuf::from("settings.json");
    let initial_settings = tokio::fs::read_to_string(&settings_path)
        .await
        .ok()
        .and_then(|raw| serde_json::from_str::<AppSettings>(&raw).ok())
        .unwrap_or_default();

    let state = AppState {
        settings: Arc::new(RwLock::new(initial_settings)),
        settings_path,
    };

    let dist_dir = PathBuf::from(
        std::env::var("FRONTEND_DIST").unwrap_or_else(|_| "../frontend/dist".to_string()),
    );
    let index_file = dist_dir.join("index.html");

    let api = Router::new()
        .route("/health", get(health))
        .route("/settings", get(get_settings))
        .route("/settings", put(update_settings))
        .with_state(state);

    let app = Router::new()
        .nest("/api", api)
        .fallback_service(ServeDir::new(&dist_dir).not_found_service(ServeFile::new(index_file)))
        .layer(CorsLayer::permissive());

    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(3000);
    let addr = SocketAddr::from(([0, 0, 0, 0], port));

    println!("NaoNao Rust backend escuchando en http://{}", addr);
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .expect("No se pudo abrir el puerto");
    axum::serve(listener, app)
        .await
        .expect("Error en el servidor Axum");
}
