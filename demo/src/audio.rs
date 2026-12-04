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
    /// 0…1: how sure the detector is that people are talking rather than music playing
    /// (`Talk`). 0 on the autopilot, which hears nothing.
    pub talk: f32,
    /// Live sound, but hardly any: a pause, or the volume turned right down.
    pub quiet: bool,
    meter: Talk,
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
            talk: 0.0,
            quiet: false,
            meter: Talk::default(),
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
        if self.autopilot {
            self.meter = Talk::default();
            self.talk = 0.0;
            self.quiet = false;
        } else {
            let bands = [self.band(6, 80), self.band(110, 220)];
            self.meter.update(bands, dt);
            self.talk = self.meter.talk;
            self.quiet = self.meter.quiet;
        }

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

impl Audio {
    /// The talk detector's features, for `examples/talkcheck.rs`.
    pub fn talk_meter(&self) -> String {
        let m = &self.meter;
        format!("lvl {:.2} wob {:.3} tilt {:.2} dips {:.2} score {:.2}", m.level, m.wob, m.tilt, m.dips, m.score)
    }
}

/// An exponential follower with time constant `tau` seconds.
fn ema(v: &mut f32, x: f32, dt: f32, tau: f32) {
    *v += (x - *v) * (1.0 - (-dt / tau).exp());
}

/// Talk or music? Read from the analyser's bytes (a dB scale), a few seconds at a time.
#[derive(Default)]
struct Talk {
    /// The voice band (270 Hz – 3.6 kHz): slow level, and how much it wobbles round it.
    env: f32,
    wob: f32,
    level: f32,
    /// The voice band over the treble (5–10 kHz): music can be bright, a voice is not.
    tilt: f32,
    /// How often the voice band drops well under its recent peak: the gaps between words.
    peak: f32,
    dips: f32,
    score: f32,
    talk: f32,
    quiet: bool,
    warm: f32,
}

impl Talk {
    fn update(&mut self, [mid, hi]: [f32; 2], dt: f32) {
        if self.warm == 0.0 {
            (self.env, self.level, self.peak) = (mid, mid, mid);
        }
        self.warm += dt;
        ema(&mut self.env, mid, dt, 0.4);
        ema(&mut self.wob, (mid - self.env).abs(), dt, 1.5);
        ema(&mut self.level, mid, dt, 1.5);
        ema(&mut self.tilt, mid - hi, dt, 1.5);
        self.peak = mid.max(self.peak - dt * 0.15);
        ema(&mut self.dips, if mid < self.peak - 0.08 { 1.0 } else { 0.0 }, dt, 2.0);
        self.quiet = self.level < 0.2;
        // Tuned with examples/talkcheck.rs on Sveriges Radio P1 (talk) and P3 (talk, then
        // music), a UK talk station, and pop, dance and soft-rock stations. A voice wobbles with
        // the syllables and drops between the words; music runs on. The treble only votes one
        // way: music can be bright and speech never is, but a 96 kbit stream (SR's) cuts the
        // treble off music too, so a dark top end says little.
        self.score = ((self.tilt - 0.15) / 0.02).clamp(-4.0, 1.0) + (self.wob - 0.048) / 0.018 + 0.8 * (self.dips - 0.3) / 0.15;
        // the first seconds only fill the followers: no verdict yet
        let p = if self.warm < 2.0 { 0.0 } else { 1.0 / (1.0 + (-1.5 * self.score).exp()) };
        ema(&mut self.talk, p, dt, 1.2);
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

    /// Feeds `secs` of sound at 60 fps: `voice(t)` and `treble(t)` are the bytes of the voice
    /// band and the treble, with the bass at 170. Returns the detector's talk at the end.
    fn hear(a: &mut Audio, secs: f32, voice: impl Fn(f32) -> u8, treble: impl Fn(f32) -> u8) -> f32 {
        let dt = 1.0 / 60.0;
        for f in 0..(secs * 60.0) as usize {
            let t = f as f32 * dt;
            a.bins = [0; BINS];
            a.bins[1..6].fill(170);
            a.bins[6..80].fill(voice(t));
            a.bins[80..300].fill(treble(t));
            a.update(t, dt, true);
        }
        a.talk
    }

    #[test]
    fn talk_is_told_from_music() {
        // music: loud and bright the whole time, a little movement with the beat
        let mut a = Audio::new();
        let music = hear(&mut a, 12.0, |t| (170.0 + 6.0 * (t * 12.0).sin()) as u8, |_| 160);
        assert!(music < 0.2, "music heard as talk {music}");
        assert!(!a.quiet);
        // talk: syllables about five a second with gaps between the words, a dark top end
        let syllables = |t: f32| if (t * 5.0).fract() < 0.6 && (t * 0.7).fract() < 0.8 { 165 } else { 105 };
        let mut a = Audio::new();
        let talk = hear(&mut a, 12.0, syllables, |_| 90);
        assert!(talk > 0.8, "talk heard as music {talk}");
        // the same voice over a dull (low bit rate) stream with no treble at all is still talk
        let mut a = Audio::new();
        assert!(hear(&mut a, 12.0, syllables, |_| 0) > 0.8);
        // and from talk to music it changes within a few seconds
        assert!(hear(&mut a, 6.0, |t| (170.0 + 6.0 * (t * 12.0).sin()) as u8, |_| 160) < 0.3);
    }

    #[test]
    fn the_autopilot_hears_no_talk() {
        let mut a = Audio::new();
        beats(&mut a, 0.0, 5.0);
        assert_eq!(a.talk, 0.0);
        assert!(!a.quiet);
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
