mod audio;
mod dsp;

use axum::{
    extract::{DefaultBodyLimit, Multipart},
    routing::post,
    Router,
    Json,
};
use serde::{Deserialize, Serialize};
use std::net::SocketAddr;

#[derive(Serialize, Deserialize)]
struct TablatureNote {
    string: u8,
    fret: u8,
    start_time: f32,
    duration: f32,
}

#[derive(Serialize, Deserialize)]
struct TablatureData {
    notes: Vec<TablatureNote>,
    bpm: u32,
    tuning: Vec<String>,
}

async fn analyze_audio(mut multipart: Multipart) -> Json<TablatureData> {
    let mut file_bytes = Vec::new();
    
    // Read audio bytes
    while let Ok(Some(field)) = multipart.next_field().await {
        if let Some(name) = field.name() {
            if name == "file" {
                if let Ok(data) = field.bytes().await {
                    file_bytes = data.to_vec();
                } else {
                    println!("Failed to read file bytes (possibly too large)");
                }
                break;
            }
        }
    }

    let mut tab_notes = Vec::new();
    
    if !file_bytes.is_empty() {
        println!("Decoding audio of size {} bytes", file_bytes.len());
        if let Ok((samples, sample_rate)) = audio::decode_audio(&file_bytes) {
            println!("Decoded {} samples at {} Hz. Extracting notes...", samples.len(), sample_rate);
            let detected = dsp::extract_notes(&samples, sample_rate);
            
            for sn in detected {
                tab_notes.push(TablatureNote {
                    string: sn.string,
                    fret: sn.fret,
                    start_time: sn.start_time,
                    duration: sn.duration,
                });
            }
            println!("Extracted {} notes.", tab_notes.len());
        } else {
            println!("Failed to decode audio");
        }
    }

    let result = TablatureData {
        notes: tab_notes,
        bpm: 120, // Dummy BPM for MVP
        tuning: vec![
            "E".to_string(),
            "A".to_string(),
            "D".to_string(),
            "G".to_string(),
            "B".to_string(),
            "e".to_string(),
        ],
    };

    Json(result)
}

#[tokio::main]
async fn main() {
    let app = Router::new()
        .route("/analyze", post(analyze_audio))
        .layer(DefaultBodyLimit::max(50 * 1024 * 1024)); // 50 MB limit

    let addr = SocketAddr::from(([0, 0, 0, 0], 8081));
    println!("Analyzer listening on {}", addr);
    
    let listener = tokio::net::TcpListener::bind(addr).await.unwrap();
    axum::serve(listener, app).await.unwrap();
}
