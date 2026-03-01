use symphonia::core::audio::SampleBuffer;
use symphonia::core::codecs::{DecoderOptions, CODEC_TYPE_NULL};
use symphonia::core::errors::Error;
use symphonia::core::formats::FormatOptions;
use symphonia::core::io::MediaSourceStream;
use symphonia::core::meta::MetadataOptions;
use symphonia::core::probe::Hint;

pub fn decode_audio(bytes: &[u8]) -> Result<(Vec<f32>, u32), Box<dyn std::error::Error>> {
    // Create a media source from the in-memory buffer
    let mss = MediaSourceStream::new(Box::new(std::io::Cursor::new(bytes.to_vec())), Default::default());
    
    // Create a hint to help the format registry guess what format the file is
    let hint = Hint::new();
    
    // Use the default options
    let format_opts: FormatOptions = Default::default();
    let metadata_opts: MetadataOptions = Default::default();
    let decoder_opts: DecoderOptions = Default::default();
    
    // Probe the media source and get a format reader
    let probed = symphonia::default::get_probe()
        .format(&hint, mss, &format_opts, &metadata_opts)?;
        
    let mut format = probed.format;
    
    // Find the first audio track
    let track = format.tracks().iter().find(|t| t.codec_params.codec != CODEC_TYPE_NULL)
        .expect("no supported audio tracks");
        
    let mut decoder = symphonia::default::get_codecs().make(&track.codec_params, &decoder_opts)?;
    
    let track_id = track.id;
    let sample_rate = track.codec_params.sample_rate.unwrap_or(44100);
    
    let mut samples: Vec<f32> = Vec::new();
    
    loop {
        let packet = match format.next_packet() {
            Ok(packet) => packet,
            Err(Error::ResetRequired) => {
                decoder.reset();
                continue;
            }
            Err(Error::IoError(err)) if err.kind() == std::io::ErrorKind::UnexpectedEof => {
                break; // end of file
            }
            Err(err) => {
                println!("A fatal error occurred at packet decoding: {:?}", err);
                break;
            }
        };

        while !format.metadata().is_latest() {
            format.metadata().pop();
        }

        if packet.track_id() != track_id {
            continue;
        }

        match decoder.decode(&packet) {
            Ok(decoded) => {
                let channels = decoded.spec().channels.count();
                
                let mut sample_buf = SampleBuffer::<f32>::new(decoded.capacity() as u64, *decoded.spec());
                sample_buf.copy_interleaved_ref(decoded);
                
                let raw_samples = sample_buf.samples();
                
                if channels == 1 {
                    samples.extend_from_slice(raw_samples);
                } else if channels == 2 {
                    for chunk in raw_samples.chunks(2) {
                        if chunk.len() == 2 {
                            samples.push((chunk[0] + chunk[1]) / 2.0);
                        }
                    }
                } else {
                    // Just take the first channel if it's more than 2
                    for (i, &sample) in raw_samples.iter().enumerate() {
                        if i % channels == 0 {
                            samples.push(sample);
                        }
                    }
                }
            }
            Err(err) => {
                println!("Failed to decode packet: {}", err);
            }
        }
    }
    
    Ok((samples, sample_rate))
}
