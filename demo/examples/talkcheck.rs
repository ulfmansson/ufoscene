//! How the talk detector (`Audio::talk`) hears a recording: is it music, or people talking?
//!
//!     ffmpeg -i clip.mp3 -ac 1 -ar 48000 -f f32le clip.f32
//!     cargo run -p ufo-demo --example talkcheck --release -- clip.f32 [more.f32 …]
//!
//! The recording goes through the same analysis as in the browser (an AnalyserNode with
//! fftSize 1024, smoothing 0.55, -100…-30 dB, 60 frames a second), then into `Audio`. Prints
//! one line per second: the time, the detector's view (TALK / music / quiet), its 0…1 value,
//! and the features it decides on. A summary per file says how much was taken for talk.
//! Use it with a recording of the Musikhjälpen broadcast to check (or tune) the thresholds.

use std::f32::consts::TAU;

use ufo_demo::audio::{Audio, BINS};

const RATE: usize = 48_000;
const N: usize = 1024;
const FPS: usize = 60;

/// An AnalyserNode: Blackman window, magnitude smoothed over time, bytes on a dB scale.
struct Analyser {
    window: Vec<f32>,
    smooth: Vec<f32>,
}

impl Analyser {
    fn new() -> Self {
        let window = (0..N)
            .map(|i| {
                let x = i as f32 / N as f32;
                0.42 - 0.5 * (TAU * x).cos() + 0.08 * (2.0 * TAU * x).cos()
            })
            .collect();
        Analyser { window, smooth: vec![0.0; N / 2] }
    }

    fn bytes(&mut self, samples: &[f32], out: &mut [u8; BINS]) {
        let mut re: Vec<f32> = samples.iter().zip(&self.window).map(|(s, w)| s * w).collect();
        let mut im = vec![0.0f32; N];
        fft(&mut re, &mut im);
        for k in 0..N / 2 {
            let mag = (re[k] * re[k] + im[k] * im[k]).sqrt() / N as f32;
            self.smooth[k] = 0.55 * self.smooth[k] + 0.45 * mag;
            let db = 20.0 * self.smooth[k].max(1e-12).log10();
            out[k] = (255.0 / 70.0 * (db + 100.0)).clamp(0.0, 255.0) as u8;
        }
    }
}

/// In-place radix-2 FFT.
fn fft(re: &mut [f32], im: &mut [f32]) {
    let n = re.len();
    let mut j = 0;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j |= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }
    let mut len = 2;
    while len <= n {
        let ang = -TAU / len as f32;
        for start in (0..n).step_by(len) {
            for k in 0..len / 2 {
                let (s, c) = (ang * k as f32).sin_cos();
                let (a, b) = (start + k, start + k + len / 2);
                let (tr, ti) = (re[b] * c - im[b] * s, re[b] * s + im[b] * c);
                re[b] = re[a] - tr;
                im[b] = im[a] - ti;
                re[a] += tr;
                im[a] += ti;
            }
        }
        len <<= 1;
    }
}

fn main() {
    for path in std::env::args().skip(1) {
        let raw = std::fs::read(&path).unwrap_or_else(|e| panic!("{path}: {e}"));
        let samples: Vec<f32> = raw.chunks_exact(4).map(|b| f32::from_le_bytes([b[0], b[1], b[2], b[3]])).collect();
        let mut an = Analyser::new();
        let mut a = Audio::new();
        let hop = RATE / FPS;
        let dt = 1.0 / FPS as f32;
        let (mut talk_s, mut music_s, mut quiet_s) = (0, 0, 0);
        println!("== {path}");
        for f in 0.. {
            let end = (f + 1) * hop;
            if end < N {
                continue;
            }
            if end > samples.len() {
                break;
            }
            an.bytes(&samples[end - N..end], &mut a.bins);
            let t = f as f32 * dt;
            a.update(t, dt, true);
            if f % FPS == 0 {
                let what = if a.quiet { "quiet" } else if a.talk > 0.5 { "TALK " } else { "music" };
                match what {
                    "TALK " => talk_s += 1,
                    "quiet" => quiet_s += 1,
                    _ => music_s += 1,
                }
                println!("{:5.0}s {what} {:.2}  {}", t, a.talk, a.talk_meter());
            }
        }
        let all = (talk_s + music_s + quiet_s).max(1);
        println!("-- {path}: talk {}%, music {}%, quiet {}%", talk_s * 100 / all, music_s * 100 / all, quiet_s * 100 / all);
    }
}
