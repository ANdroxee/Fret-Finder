use pitch_detection::detector::mcleod::McLeodDetector;
use pitch_detection::detector::PitchDetector;

const STD_GUITAR_HZ: [(u8, u8, f32); 48] = generate_guitar_fretboard();

// Generated mapping of (string (1-6), fret (0-24), frequency Hz)
const fn generate_guitar_fretboard() -> [(u8, u8, f32); 48] {
    // We'll calculate these dynamically in a real scenario, but for MVP we hardcode standard E tuning
    // E2=82.41, A2=110.00, D3=146.83, G3=196.00, B3=246.94, E4=329.63
    // This is just a stub for mapping frequencies to notes. We'll find nearest.
    [(0,0,0.0); 48] // Placeholder initialization, we'll do this functionally instead
}

fn freq_to_note(freq: f32) -> (u8, u8) {
    if freq < 75.0 { return (6, 0); }
    
    // Musical note calculation
    let midi_note = 69.0 + 12.0 * (freq / 440.0).log2();
    let note = midi_note.round() as i32;
    
    // E2 = 40. Strings: E2(40), A2(45), D3(50), G3(55), B3(59), E4(64)
    if note < 45 {
        (6, (note - 40).max(0) as u8)
    } else if note < 50 {
        (5, (note - 45).max(0) as u8)
    } else if note < 55 {
        (4, (note - 50).max(0) as u8)
    } else if note < 59 {
        (3, (note - 55).max(0) as u8)
    } else if note < 64 {
        (2, (note - 59).max(0) as u8)
    } else {
        (1, (note - 64).max(0).min(24) as u8)
    }
}

pub struct DetectedNote {
    pub string: u8,
    pub fret: u8,
    pub start_time: f32,
    pub duration: f32,
    pub frequency: f32,
}

pub fn extract_notes(samples: &[f32], sample_rate: u32) -> Vec<DetectedNote> {
    let window_size = 2048;
    let padding = window_size / 2;
    let mut detector = McLeodDetector::new(window_size, padding);
    
    let hop_size = 1024; // ~23ms at 44.1kHz
    let mut notes = Vec::new();
    
    let mut current_note: Option<DetectedNote> = None;
    let mut current_freqs = Vec::new();

    for (i, chunk) in samples.chunks(hop_size).enumerate() {
        if chunk.len() < window_size {
            // Need a full window
            let mut padded = chunk.to_vec();
            padded.resize(window_size, 0.0);
            if let Some(pitch) = detector.get_pitch(&padded, sample_rate as usize, 5.0, 0.5) {
                process_pitch(pitch.frequency, i, hop_size, sample_rate, &mut current_note, &mut current_freqs, &mut notes);
            }
        } else {
            if let Some(pitch) = detector.get_pitch(chunk, sample_rate as usize, 5.0, 0.5) {
                process_pitch(pitch.frequency, i, hop_size, sample_rate, &mut current_note, &mut current_freqs, &mut notes);
            }
        }
    }
    
    // Push the last note if exists
    if let Some(mut n) = current_note {
        n.duration = (current_freqs.len() * hop_size) as f32 / sample_rate as f32;
        if n.duration > 0.1 {
            notes.push(n);
        }
    }

    notes
}

fn process_pitch(
    freq: f32, 
    idx: usize, 
    hop_size: usize, 
    sample_rate: u32,
    current_note: &mut Option<DetectedNote>,
    current_freqs: &mut Vec<f32>,
    notes: &mut Vec<DetectedNote>
) {
    if freq < 75.0 || freq > 1000.0 {
        // Silence or out of bounds for standard guitar. Close current note.
        if let Some(mut n) = current_note.take() {
            n.duration = (current_freqs.len() * hop_size) as f32 / sample_rate as f32;
            if n.duration > 0.1 { // Minimum duration 100ms
                notes.push(n);
            }
            current_freqs.clear();
        }
        return;
    }

    let time = (idx * hop_size) as f32 / sample_rate as f32;
    let (string, fret) = freq_to_note(freq);

    if let Some(n) = current_note {
        // If note is basically the same, extend it. Else create new.
        if n.string == string && n.fret == fret {
            current_freqs.push(freq);
        } else {
            let mut old_n = current_note.take().unwrap();
            old_n.duration = (current_freqs.len() * hop_size) as f32 / sample_rate as f32;
            if old_n.duration > 0.1 {
                notes.push(old_n);
            }
            current_freqs.clear();
            
            *current_note = Some(DetectedNote {
                string,
                fret,
                start_time: time,
                duration: 0.0,
                frequency: freq,
            });
            current_freqs.push(freq);
        }
    } else {
        *current_note = Some(DetectedNote {
            string,
            fret,
            start_time: time,
            duration: 0.0,
            frequency: freq,
        });
        current_freqs.push(freq);
    }
}
