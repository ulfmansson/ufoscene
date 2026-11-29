//! Turns 512 FFT bins from the browser's AnalyserNode into a handful of
//! musical control signals: bass / mid / treble levels, beats and tempo.
//! When there is no signal it switches to an "autopilot" at 125 BPM so the
//! demo keeps moving. The page can set the autopilot to the song's own tempo, on
//! the song's own beat (`set_tempo`), for music it knows but cannot hear.

pub const BINS: usize = 512;
const AUTOPILOT_BPM: f32 = 125.0;

pub struct Audio {
    pub bins: [u8; BINS],
    /// Smoothed, auto-gained levels in 0..1.
    pub bass: f32,
    pub mid: f32,
    pub treble: f32,
    /// True on the frame a beat was detected.
    pub beat: bool,
    /// 1.0 on a beat, decaying towards 0.
    pub pulse: f32,
    pub beats: u32,
    /// Estimated seconds between beats.
    pub period: f32,
    pub autopilot: bool,
    /// The autopilot's seconds between beats, and a moment one of its beats falls on.
    auto_period: f32,
    anchor: Option<f32>,
    avg_bass: f32,
    peak: [f32; 3],
    last_beat: f32,
    last_signal: f32,
    auto_next: f32,
}

impl Default for Audio {
    fn default() -> Self {
        Self::new()
    }
}

impl Audio {
    pub fn new() -> Self {
        Audio {
            bins: [0; BINS],
            bass: 0.0,
            mid: 0.0,
            treble: 0.0,
            beat: false,
            pulse: 0.0,
            beats: 0,
            period: 60.0 / AUTOPILOT_BPM,
            autopilot: true,
            auto_period: 60.0 / AUTOPILOT_BPM,
            anchor: None,
            avg_bass: 0.0,
            peak: [0.2; 3],
            last_beat: -10.0,
            last_signal: -10.0,
            auto_next: 0.0,
        }
    }

    fn band(&self, a: usize, b: usize) -> f32 {
        let sum: u32 = self.bins[a..b].iter().map(|&v| v as u32).sum();
        sum as f32 / ((b - a) as f32 * 255.0)
    }

    /// 0..1 position inside the current beat at time `t` (0 right on the beat).
    pub fn phase(&self, t: f32) -> f32 {
        ((t - self.last_beat) / self.period).clamp(0.0, 1.0)
    }

    /// The autopilot's tempo: `bpm` beats a minute (0 or less: back to 125), with its beats on
    /// the grid through `anchor` (a moment on the demo clock, in seconds, that a beat falls on),
    /// or running freely with `None`. `t` is the time now. A tempo outside 60–200 BPM is halved
    /// or doubled into it. Live sound, when there is some, still wins over the autopilot.
    pub fn set_tempo(&mut self, bpm: f32, anchor: Option<f32>, t: f32) {
        let mut bpm = if bpm.is_finite() && bpm > 0.0 { bpm } else { AUTOPILOT_BPM };
        while bpm > 200.0 {
            bpm /= 2.0;
        }
        while bpm < 60.0 {
            bpm *= 2.0;
        }
        self.auto_period = 60.0 / bpm;
        self.anchor = anchor.filter(|a| a.is_finite());
        if let Some(a) = self.anchor {
            // the next beat on the new grid, but never a second one right after the last beat:
            // the page re-anchors every few seconds, and the grid can shift a little each time
            let from = t.max(self.last_beat + 0.5 * self.auto_period);
            self.auto_next = grid_after(a, self.auto_period, from);
        }
    }

    pub fn update(&mut self, t: f32, dt: f32, has_audio: bool) {
        self.beat = false;
        // With fftSize 1024 at 44.1/48 kHz each bin is ~45 Hz wide.
        let raw = [self.band(1, 7), self.band(7, 60), self.band(60, 300)];
        if has_audio && raw[0] + raw[1] + raw[2] > 0.02 {
            self.last_signal = t;
        }
        self.autopilot = t - self.last_signal > 1.5;

        let target = if self.autopilot {
            let p = self.auto_period;
            if t >= self.auto_next {
                self.auto_next = match self.anchor {
                    Some(a) => grid_after(a, p, t),
                    None if t - self.auto_next > p => t + p,
                    None => self.auto_next + p,
                };
                self.beat = true;
            }
            let ph = (1.0 - (self.auto_next - t) / p).clamp(0.0, 1.0);
            let kick = (1.0 - ph).powi(3);
            [
                0.25 + 0.75 * kick,
                0.55 + 0.3 * (t * 0.9).sin(),
                0.45 + 0.35 * (t * 1.7 + 1.0).sin(),
            ]
        } else {
            let mut out = [0.0; 3];
            for i in 0..3 {
                // auto-gain: follow the recent peak, release slowly
                self.peak[i] = raw[i].max(self.peak[i] * (1.0 - dt * 0.12)).max(0.04);
                out[i] = (raw[i] / self.peak[i]).clamp(0.0, 1.0);
            }
            let since = t - self.last_beat;
            if raw[0] > self.avg_bass * 1.25 + 0.015 && raw[0] > 0.08 && since > 0.28 {
                self.beat = true;
                if since < 1.2 {
                    self.period += (since - self.period) * 0.2;
                }
            }
            let k = 1.0 - (-dt * 3.0).exp();
            self.avg_bass += (raw[0] - self.avg_bass) * k;
            out
        };

        let follow = |v: &mut f32, target: f32| {
            if target > *v {
                *v = target;
            } else {
                *v += (target - *v) * (1.0 - (-dt * 7.0).exp());
            }
        };
        follow(&mut self.bass, target[0]);
        follow(&mut self.mid, target[1]);
        follow(&mut self.treble, target[2]);

        if self.beat {
            self.beats += 1;
            self.pulse = 1.0;
            self.last_beat = t;
        }
        if self.autopilot {
            self.period = self.auto_period;
        }
        self.period = self.period.clamp(0.3, 1.0);
        self.pulse *= (-dt * 5.0).exp();
    }
}

/// The first beat after `t` on the grid of `period` seconds through `anchor`.
fn grid_after(anchor: f32, period: f32, t: f32) -> f32 {
    anchor + (((t - anchor) / period).floor() + 1.0) * period
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Runs the autopilot (no sound) at 60 fps from `from` to `to` seconds, returning beat times.
    fn beats(a: &mut Audio, from: f32, to: f32) -> Vec<f32> {
        let dt = 1.0 / 60.0;
        let mut out = vec![];
        let mut t = from;
        while t < to {
            a.update(t, dt, false);
            if a.beat {
                out.push(t);
            }
            t += dt;
        }
        out
    }

    #[test]
    fn autopilot_runs_at_125_bpm() {
        let mut a = Audio::new();
        let b = beats(&mut a, 0.0, 10.0);
        let gap = (b[b.len() - 1] - b[1]) / (b.len() - 2) as f32;
        assert!((gap - 0.48).abs() < 0.01, "gap {gap}");
    }

    #[test]
    fn song_tempo_lands_on_the_song_beat() {
        let mut a = Audio::new();
        beats(&mut a, 0.0, 2.0);
        // 100 BPM, a beat at 2.3 s
        a.set_tempo(100.0, Some(2.3), 2.0);
        let b = beats(&mut a, 2.0, 8.0);
        assert!((b[0] - 2.3).abs() < 0.02, "first beat {}", b[0]);
        for (i, t) in b.iter().enumerate() {
            let want = 2.3 + 0.6 * i as f32;
            assert!((t - want).abs() < 0.02, "beat {i} at {t}, want {want}");
        }
        assert!((a.period - 0.6).abs() < 1e-4);
    }

    #[test]
    fn re_anchoring_does_not_double_a_beat() {
        let mut a = Audio::new();
        a.set_tempo(120.0, Some(0.0), 0.0);
        let first = beats(&mut a, 0.0, 1.01);
        // the page re-anchors a little later than the beat that just played
        a.set_tempo(120.0, Some(1.03), 1.01);
        let next = beats(&mut a, 1.01, 2.0);
        let last = *first.last().unwrap();
        assert!(next[0] - last > 0.25, "beats at {last} and {}", next[0]);
    }

    #[test]
    fn tempo_is_folded_into_range_and_zero_goes_back_to_125() {
        let mut a = Audio::new();
        a.set_tempo(400.0, None, 0.0);
        assert!((a.auto_period - 0.3).abs() < 1e-4);
        a.set_tempo(45.0, None, 0.0);
        assert!((a.auto_period - 60.0 / 90.0).abs() < 1e-4);
        a.set_tempo(0.0, None, 0.0);
        assert!((a.auto_period - 0.48).abs() < 1e-4);
        assert!(a.anchor.is_none());
    }
}
