//! The stage of the PianoBasso show: the Swedish duo PianoBasso (piano and double bass)
//! playing their record *Tranquillo IV* (Naxos Sweden, 2026) in a stone church by candle
//! light, one act per piece, as long as the record (31:23, 9 pieces).
//!
//! The duo plays piano and ståbas (the double bass), both dressed in black. Whitewashed
//! stone, three tall arched windows, iron candelabras and candles on the sills. A black grand
//! piano with its lid up, the pianist on the bench, and the bass player standing in the curve
//! of the piano, bowing slowly or plucking. The windows change with the music: moonlight for
//! Satie, rain for Chopin, a dawn with birds for In a Monastery Garden, and only the candles
//! for the last Largo.
//!
//! It is filmed slowly: every piece opens on the whole church, then the camera takes its time
//! over the hands on the keys, the bass, the windows. The players are pixel people rather than
//! portraits; the staging is made up, the music is the record's.

use super::camera::{film, View};
use super::unplugged::{flicker, noise};
use super::*;

/// The back wall meets the floor here.
const BACK: i32 = 124;
/// The front edge of the floor, where the pews start.
const EDGE: i32 = 158;
/// Where the players' feet are.
const FEET: f32 = 148.0;
/// The grand piano: its tail on the left, the keyboard at the right end of the case.
const TAIL_X: f32 = 142.0;
const KEYS_X: f32 = 224.0;
/// The pianist on the bench, facing the keys (left).
const PIANIST_X: f32 = 236.0;
/// The bass player stands in the curve of the piano, the bass in front of them.
const BASSIST_X: f32 = 112.0;
const BASS_X: f32 = 120.0;
/// The three windows, their centres; arched at the top.
const WINDOWS: [f32; 3] = [96.0, 192.0, 288.0];
const WIN_TOP: i32 = 20;
const WIN_BOTTOM: i32 = 96;
const WIN_HALF: i32 = 12;
/// The two iron candelabras.
const CANDELABRAS: [f32; 2] = [34.0, 350.0];
/// How long each shot lasts, after the whole church every piece opens on.
const SHOT: f32 = 9.0;
const OPENING: f32 = 12.0;
/// The duo's name and the record stay up this long into the first piece.
const TITLE: f32 = 25.0;

/// The pianist: short dark hair, all in black.
const PIANIST: Look = Look { skin: 0xFF96_B6E2, hair: 0xFF1C_2430, style: 0, top: 0xFF1E_1A1C, legs: 0xFF1A_1618 };
/// The bass player: short fair hair, all in black too.
const BASSIST: Look = Look { skin: 0xFF98_B8E4, hair: 0xFF50_8CB4, style: 0, top: 0xFF22_1E20, legs: 0xFF1A_1618 };

/// The windows behind the duo during a piece.
#[derive(Clone, Copy, PartialEq, Debug)]
enum Sky {
    Night,
    /// The full moon in the middle window.
    Moon,
    /// Rain running down the glass.
    Rain,
    /// From night to a golden morning over the piece, birds on the sills.
    Dawn,
    /// Dark: only the candles.
    Dark,
}

/// How each piece is lit: the light on the walls, the windows, and whether the bass is
/// plucked (true) or bowed.
struct Mood {
    wash: u32,
    sky: Sky,
    pizz: bool,
}

const MOODS: [Mood; 9] = [
    Mood { wash: 0xFFD2_8C6E, sky: Sky::Moon, pizz: true },  // Gnossienne No. 1: moonlight
    Mood { wash: 0xFF6E_C8F0, sky: Sky::Night, pizz: false }, // the Bach prelude: gold
    Mood { wash: 0xFF5A_96DC, sky: Sky::Night, pizz: true },  // Interlude: the bass alone
    Mood { wash: 0xFFB4_6E8C, sky: Sky::Rain, pizz: false },  // Chopin's E minor prelude: rain
    Mood { wash: 0xFF8C_D2F0, sky: Sky::Dawn, pizz: false },  // In a Monastery Garden: dawn
    Mood { wash: 0xFF3C_50C8, sky: Sky::Night, pizz: false }, // Albinoni's Adagio: deep red
    Mood { wash: 0xFFAA_96F0, sky: Sky::Night, pizz: false }, // O mio babbino caro: rose
    Mood { wash: 0xFFE6_C8B4, sky: Sky::Moon, pizz: false },  // Gluck's Mélodie: silver
    Mood { wash: 0xFF50_82D2, sky: Sky::Dark, pizz: false },  // the Largo: candles only
];

/// Who wrote each piece of `PIANOBASSO_SONGS`, as the caption names them.
pub(super) const COMPOSERS: [&str; 9] = [
    "ERIK SATIE",
    "J. S. BACH",
    "ANDREAS GUSTAFSON",
    "FREDERIC CHOPIN",
    "ALBERT KETELBEY",
    "ALBINONI / GIAZOTTO",
    "GIACOMO PUCCINI",
    "C. W. GLUCK",
    "J. S. BACH",
];

/// What the camera shows: the whole church, or a closer shot of (x, y) at a zoom.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(super) enum Shot {
    Wide,
    Medium(f32, f32, f32),
}

/// One candle: (x, the top of the wax, how tall).
type Candle = (f32, f32, f32);

/// Every candle, the same every show: three on each candelabra and three on each sill.
fn candles() -> Vec<Candle> {
    let mut v = Vec::new();
    for cx in CANDELABRAS {
        for (dx, dy) in [(-7.0, 5.0), (0.0, 0.0), (7.0, 5.0)] {
            v.push((cx + dx, 66.0 + dy, 7.0));
        }
    }
    for (w, &cx) in WINDOWS.iter().enumerate() {
        for i in 0..3 {
            let h = 5.0 + noise(w as u32 * 7 + i) * 6.0;
            v.push((cx - 7.0 + i as f32 * 7.0, WIN_BOTTOM as f32 + 3.0 - h, h));
        }
    }
    v
}

/// Is (x, y) inside the window centred at `cx`?
fn in_window(cx: f32, x: i32, y: i32) -> bool {
    let dx = x - cx as i32;
    if dx.abs() > WIN_HALF || !(WIN_TOP..=WIN_BOTTOM).contains(&y) {
        return false;
    }
    let arch = WIN_TOP + WIN_HALF;
    y >= arch || dx * dx + (y - arch) * (y - arch) <= WIN_HALF * WIN_HALF
}

impl Concert {
    pub(super) fn pianobasso(&mut self, fb: &mut Fb, c: &Ctx) {
        let t = c.t;
        let plan = self.show.plan();
        let act = (t >= DOORS).then(|| plan.acts[self.act]);
        let age = t - self.act_t0;
        let goodbye = t > plan.length - GOODBYE;
        let (shot, s) = self.pb_shot(act, age, goodbye);
        let mut stage = std::mem::replace(&mut self.stage, Fb { px: Vec::new() });
        self.church(&mut stage, c, act, age, goodbye);
        let view = match shot {
            Shot::Wide => View { x: W as f32 / 2.0, y: H as f32 / 2.0, zoom: 1.0, roll: 0.0 },
            Shot::Medium(x, y, z) => View { x: x + 4.0 * (s - 0.5), y, zoom: z * (1.0 + 0.06 * s), roll: 0.0 },
        };
        film(&stage, fb, view.fit());
        self.stage = stage;
        self.pb_texts(fb, c, act, age, goodbye);
        show_clock(fb, t, plan.length);
    }

    /// The director: every piece opens on the whole church, then slow shots of the hands,
    /// the bass and the windows. The Interlude is the bass alone. Also returns how far into
    /// the shot it is (0..1), for the slow push-in.
    pub(super) fn pb_shot(&self, act: Option<Act>, age: f32, goodbye: bool) -> (Shot, f32) {
        let Some(act) = act else { return (Shot::Wide, 0.0) };
        if goodbye || age < OPENING || (self.act == 0 && age < TITLE) {
            return (Shot::Wide, 0.0);
        }
        let n = ((age - OPENING) / SHOT) as u32;
        let s = (age - OPENING) / SHOT - n as f32;
        let duo = Shot::Medium((BASS_X + PIANIST_X) / 2.0, FEET - 24.0, 1.7);
        let keys = Shot::Medium(KEYS_X - 2.0, FEET - 20.0, 3.4);
        let pianist = Shot::Medium(PIANIST_X - 8.0, FEET - 26.0, 2.5);
        let bass = Shot::Medium(BASS_X - 2.0, FEET - 22.0, 2.6);
        let bow = Shot::Medium(BASS_X + 2.0, FEET - 14.0, 3.4);
        let window = Shot::Medium(WINDOWS[(n as usize / 3 + self.act) % 3], 58.0, 2.4);
        let cycle: &[Shot] = match act {
            Act::Interlude => &[bass, bow, Shot::Wide, bass],
            _ => &[duo, keys, bass, pianist, Shot::Wide, bow, window, keys],
        };
        (cycle[(n as usize + self.act) % cycle.len()], s)
    }

    /// How bright the lights are on player `who` (0 the pianist, 1 the bass): the Interlude
    /// leaves the piano in the dark, the Largo goes down to the candles.
    fn pb_lit(&self, act: Option<Act>, who: usize, t: f32, age: f32) -> f32 {
        let up = smoothstep((t - DOORS) / 4.0);
        let k = match act {
            None => 0.0,
            Some(Act::Interlude) if who == 0 => 0.18,
            Some(Act::Largo) => 0.85 - 0.3 * smoothstep(age / 240.0),
            _ => 0.85,
        };
        let goodbye = smoothstep((t - (self.show.plan().length - GOODBYE)) / 3.0);
        (0.2 + (k - 0.2).max(0.0) * up).max(goodbye)
    }

    /// The piece that is on, for its mood.
    fn mood(&self) -> &'static Mood {
        &MOODS[self.act.min(MOODS.len() - 1)]
    }

    /// The church as the audience sees it, drawn whole for the camera.
    fn church(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let t = c.t;
        let lit = self.pb_lit(act, 1, t, age);
        let mood = self.mood();
        let wash = if act.is_some() { mood.wash } else { rgb(240, 170, 100) };
        let candles = candles();
        let burning = |i: usize| t >= DOORS * 0.95 * noise(i as u32 * 5 + 7);
        let slot = self.show.plan().slot(self.act);
        let dawn = if mood.sky == Sky::Dawn && act.is_some() { smoothstep(age / slot.max(1.0)) } else { 0.0 };

        // the wall: whitewashed stone blocks, darker up in the vault
        for y in 0..BACK {
            let v = y as f32 / BACK as f32;
            let row = y / 8;
            for x in 0..WI {
                let joint = y % 8 == 7 || (x + row * 11) % 22 == 0;
                let n = noise((x / 3 + y * 131) as u32);
                let stone = mix(rgb(30, 26, 26), rgb(118, 108, 98), (0.25 + 0.75 * v) * (0.85 + 0.15 * n));
                let col = if joint { scale(stone, 0.75) } else { stone };
                fb.px[y as usize * W + x as usize] = scale(col, 0.35 + 0.55 * lit);
            }
        }
        // pilasters between the windows
        for x in [48, 144, 240, 336] {
            fb.fill_rect(x - 4, 10, 9, BACK - 10, scale(rgb(96, 88, 82), 0.35 + 0.5 * lit));
            fb.fill_rect(x - 6, 10, 13, 3, scale(rgb(120, 110, 100), 0.35 + 0.5 * lit));
        }

        for (w, &cx) in WINDOWS.iter().enumerate() {
            self.window(fb, t, w, cx, mood.sky, dawn, act.is_some());
        }

        // the light of the piece, a soft wash over the wall behind the duo
        glow(fb, (BASS_X + PIANIST_X) / 2.0, 92.0, 110.0, wash, 0.16 * lit);
        // candle light warming the stone
        for (i, &(x, top, _)) in candles.iter().enumerate() {
            if burning(i) {
                glow(fb, x, top - 5.0, 22.0, rgb(255, 150, 70), 0.10 * flicker(t, i as u32));
            }
        }

        // the floor: big stone flags
        for y in BACK..EDGE {
            let d = (y - BACK) as f32 / (EDGE - BACK) as f32;
            for x in 0..WI {
                let flag = (y - BACK) % 9 == 0 || (x + (y - BACK) / 9 * 17) % 34 == 0;
                let k = (0.3 + 0.45 * d) * (if flag { 0.75 } else { 1.0 }) * (0.55 + 0.6 * lit);
                fb.px[y as usize * W + x as usize] = scale(rgb(84, 76, 70), k);
            }
        }

        // the candelabras
        for cx in CANDELABRAS {
            let iron = scale(rgb(40, 36, 36), 0.6 + 0.4 * lit);
            fb.fill_rect(cx as i32, 70, 1, FEET as i32 - 70, iron);
            fb.hspan(cx as i32 - 8, cx as i32 + 9, 72, iron);
            fb.hspan(cx as i32 - 8, cx as i32 + 9, 75, iron);
            fb.fill_rect(cx as i32 - 4, FEET as i32 - 1, 9, 2, iron);
        }
        for &(x, top, h) in &candles {
            fb.fill_rect(x as i32 - 1, top as i32, 3, h as i32, scale(rgb(232, 222, 200), 0.4 + 0.5 * lit));
        }

        // the duo, in their pools of light
        let k = self.pb_lit(act, 1, t, age);
        beam(fb, BASS_X, -6.0, BASS_X, FEET + 1.0, 12.0, rgb(255, 210, 160), 0.2 * k);
        let k = self.pb_lit(act, 0, t, age);
        beam(fb, (KEYS_X + PIANIST_X) / 2.0, -6.0, (KEYS_X + PIANIST_X) / 2.0 - 10.0, FEET + 1.0, 16.0, rgb(255, 210, 160), 0.2 * k);
        self.pb_duo(fb, c, act, age, goodbye);

        fb.hspan(0, WI, EDGE, scale(rgb(40, 34, 30), 0.8));
        self.pews(fb, c, act, age, goodbye);

        // the Largo: the church goes dark round the candles
        if act == Some(Act::Largo) && !goodbye {
            let k = 0.4 * smoothstep(age / 120.0);
            for y in 0..HI {
                fb.hspan_blend(0, WI, y, rgb(6, 4, 10), k);
            }
        }
        // the flames last, so they burn bright whatever the light
        for (i, &(x, top, _)) in candles.iter().enumerate() {
            if !burning(i) {
                continue;
            }
            let f = flicker(t, i as u32);
            glow(fb, x, top - 3.0, 6.0, rgb(255, 170, 70), 0.5 * f);
            fb.fill_rect(x as i32, top as i32 - 3, 1, 3, rgb(255, 230, 150));
            fb.put(x as i32, top as i32 - 4, scale(rgb(255, 250, 220), f));
        }
    }

    /// One arched window: leaded panes over the sky of the piece.
    #[allow(clippy::too_many_arguments)]
    fn window(&self, fb: &mut Fb, t: f32, w: usize, cx: f32, sky: Sky, dawn: f32, on: bool) {
        let sky = if on { sky } else { Sky::Night };
        let night_top = rgb(6, 10, 34);
        let night_low = rgb(20, 30, 70);
        for y in WIN_TOP..=WIN_BOTTOM {
            let v = (y - WIN_TOP) as f32 / (WIN_BOTTOM - WIN_TOP) as f32;
            let mut col = match sky {
                Sky::Dark => mix(rgb(4, 4, 12), rgb(10, 12, 26), v),
                Sky::Rain => mix(rgb(18, 22, 36), rgb(40, 46, 64), v),
                _ => mix(night_top, night_low, v),
            };
            if sky == Sky::Dawn {
                let morning = mix(rgb(120, 170, 230), rgb(255, 200, 140), v);
                col = mix(col, morning, dawn);
            }
            for x in cx as i32 - WIN_HALF..=cx as i32 + WIN_HALF {
                if !in_window(cx, x, y) {
                    continue;
                }
                let lead = (x - cx as i32).rem_euclid(6) == 0 || (y - WIN_TOP).rem_euclid(9) == 0;
                let mut p = if lead { rgb(20, 18, 20) } else { col };
                // stars in the night
                if !lead && matches!(sky, Sky::Night | Sky::Moon) && noise((x * 97 + y * 13) as u32) > 0.985 {
                    p = scale(rgb(230, 230, 255), 0.5 + 0.5 * (t * 2.0 + x as f32).sin().abs());
                }
                fb.put(x, y, p);
            }
        }
        match sky {
            Sky::Moon if w == 1 => {
                let (mx, my) = (cx + 3.0, WIN_TOP as f32 + 22.0);
                glow(fb, mx, my, 20.0, rgb(200, 210, 255), 0.25);
                ellipse(fb, mx, my, 6.0, 6.0, rgb(235, 235, 220));
                fb.put(mx as i32 - 2, my as i32 - 1, rgb(200, 200, 190));
                fb.put(mx as i32 + 2, my as i32 + 2, rgb(205, 205, 195));
                // the moonlight falls in across the floor
                beam(fb, mx, my, mx - 30.0, BACK as f32 + 20.0, 20.0, rgb(150, 170, 255), 0.18);
            }
            Sky::Rain => {
                for i in 0..10u32 {
                    let x = cx as i32 - WIN_HALF + 1 + (noise(i * 3 + w as u32 * 31) * (2 * WIN_HALF - 2) as f32) as i32;
                    let speed = 14.0 + noise(i * 7 + w as u32) * 20.0;
                    let y = WIN_TOP as f32 + ((t * speed + noise(i * 11) * 90.0) % (WIN_BOTTOM - WIN_TOP) as f32);
                    for d in 0..4 {
                        if in_window(cx, x, y as i32 - d) {
                            add_px(fb, x, y as i32 - d, rgb(150, 170, 200), 0.5 - d as f32 * 0.1);
                        }
                    }
                }
            }
            Sky::Dawn if dawn > 0.25 => {
                // two small birds on the sill, hopping now and then
                for b in 0..2 {
                    let bx = cx - 6.0 + b as f32 * 10.0 + w as f32;
                    let hop = if (t * 0.7 + b as f32 * 1.3 + w as f32).sin() > 0.93 { 2.0 } else { 0.0 };
                    let by = WIN_BOTTOM as f32 - 2.0 - hop;
                    let col = scale(rgb(60, 46, 36), 0.6 + 0.4 * dawn);
                    fb.fill_rect(bx as i32, by as i32, 3, 2, col);
                    fb.put(bx as i32 + 3, by as i32 - 1, col);
                    fb.put(bx as i32 + 4, by as i32 - 1, rgb(220, 160, 60));
                }
            }
            _ => {}
        }
        // the sill
        fb.fill_rect(cx as i32 - WIN_HALF - 2, WIN_BOTTOM + 1, 2 * WIN_HALF + 5, 2, rgb(110, 100, 92));
    }

    /// The grand piano with its lid up and the pianist, the double bass and its player.
    fn pb_duo(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let (t, a) = (c.t, c.a);
        let playing = act.is_some() && !goodbye;
        let mood = self.mood();
        // tranquillo: slow, whatever the tempo
        let beat = a.period.max(0.3) * 2.0;

        // the bass player, the bass in front of them
        let k = self.pb_lit(act, 1, t, age);
        let lean = if playing { 0.6 + 0.6 * (t * TAU / (beat * 4.0)).sin() } else { 0.0 };
        let sh = body(fb, BASSIST_X, FEET, &BASSIST, Pose { bob: 0.0, lean, spread: 2.0, sit: false }, k);
        let wood = scale(rgb(140, 70, 30), k);
        let dark = scale(rgb(30, 20, 16), k);
        line(fb, BASS_X, FEET - 4.0, BASS_X, FEET, scale(rgb(120, 120, 120), k)); // the endpin
        ellipse(fb, BASS_X, FEET - 10.0, 7.0, 7.5, wood);
        ellipse(fb, BASS_X, FEET - 20.0, 5.5, 5.5, wood);
        fb.fill_rect(BASS_X as i32 - 4, FEET as i32 - 16, 9, 3, wood);
        for dx in [-3, 3] {
            fb.fill_rect(BASS_X as i32 + dx, FEET as i32 - 15, 1, 5, dark); // f-holes
        }
        thick(fb, BASS_X, FEET - 12.0, BASS_X - 1.0, FEET - 44.0, dark, 2); // fingerboard
        fb.fill_rect(BASS_X as i32 - 3, FEET as i32 - 48, 3, 4, wood); // the scroll
        fb.put(BASS_X as i32 - 3, FEET as i32 - 46, dark);
        let neck_hand = (BASS_X - 3.0, FEET - 36.0 + if playing { 3.0 * (t * 0.6).sin() } else { 0.0 });
        let right = if !playing {
            (BASS_X + 4.0, FEET - 18.0)
        } else if mood.pizz || act == Some(Act::Interlude) {
            let pluck = if a.beat { 2.0 } else { 0.0 };
            (BASS_X + 3.0 + pluck, FEET - 24.0)
        } else {
            // the bow, drawn slowly across the strings between the f-holes
            let bow = 7.0 * (t * TAU / (beat * 2.0)).sin();
            let hand = (BASS_X + 6.0 + bow, FEET - 13.0);
            line(fb, hand.0 - 16.0, FEET - 12.0, hand.0 + 3.0, FEET - 14.0, scale(rgb(200, 185, 150), k));
            hand
        };
        sleeves(fb, sh, (neck_hand, right), &BASSIST, k);

        // the grand piano: black, the lid up, gold inside
        let k = self.pb_lit(act, 0, t, age);
        let black = scale(rgb(16, 14, 18), k.max(0.5));
        let shine = scale(rgb(110, 104, 120), k);
        let case_top = FEET - 19.0;
        let case_bottom = FEET - 11.0;
        fb.tri([(TAIL_X + 2.0, case_top), (KEYS_X - 6.0, case_top), (TAIL_X + 30.0, FEET - 54.0)], black, 1.0);
        line(fb, TAIL_X + 2.0, case_top, TAIL_X + 30.0, FEET - 54.0, shine);
        line(fb, TAIL_X + 30.0, FEET - 54.0, KEYS_X - 6.0, case_top, shine);
        line(fb, TAIL_X + 34.0, case_top, TAIL_X + 30.0, FEET - 54.0, scale(rgb(60, 56, 60), k)); // the prop
        fb.hspan(TAIL_X as i32 + 4, KEYS_X as i32 - 6, case_top as i32 - 1, scale(rgb(200, 160, 70), k));
        // the case, rounded at the tail
        fb.fill_rect(TAIL_X as i32 + 3, case_top as i32, (KEYS_X - TAIL_X) as i32 - 3, (case_bottom - case_top) as i32, black);
        ellipse(fb, TAIL_X + 4.0, (case_top + case_bottom) / 2.0, 4.0, (case_bottom - case_top) / 2.0, black);
        fb.hspan(TAIL_X as i32 + 1, KEYS_X as i32, case_top as i32, shine);
        // the legs, on brass castors
        for x in [TAIL_X + 6.0, KEYS_X - 8.0] {
            fb.fill_rect(x as i32, case_bottom as i32, 3, (FEET - case_bottom) as i32 - 1, black);
            fb.fill_rect(x as i32, FEET as i32 - 1, 3, 1, scale(rgb(180, 140, 60), k));
        }
        // the lyre with the pedals
        fb.fill_rect(KEYS_X as i32 - 18, case_bottom as i32, 2, (FEET - case_bottom) as i32 - 2, black);
        fb.fill_rect(KEYS_X as i32 - 20, FEET as i32 - 2, 6, 1, scale(rgb(180, 140, 60), k));
        // the music stand with the score, and the keyboard
        fb.fill_rect(KEYS_X as i32 - 9, case_top as i32 - 9, 8, 7, black);
        fb.fill_rect(KEYS_X as i32 - 8, case_top as i32 - 8, 6, 5, scale(rgb(230, 222, 200), k));
        fb.fill_rect(KEYS_X as i32 - 6, case_top as i32 + 1, 10, 3, scale(rgb(235, 235, 225), k));
        for x in (KEYS_X as i32 - 5..KEYS_X as i32 + 4).step_by(2) {
            fb.put(x, case_top as i32 + 1, black);
        }

        // the pianist on the bench, the hands on the keys
        let k = self.pb_lit(act, 0, t, age);
        fb.fill_rect(PIANIST_X as i32 - 5, FEET as i32 - 13, 10, 2, scale(rgb(30, 24, 22), k.max(0.3)));
        let sway = if playing { -0.6 + 0.8 * (t * TAU / (beat * 4.0) + 1.0).sin() } else { 0.0 };
        let sh = body(fb, PIANIST_X, FEET, &PIANIST, Pose { bob: 0.0, lean: sway, spread: 0.0, sit: true }, k);
        let run = |speed: f32, ph: f32| if playing { 3.0 * (t * speed + ph).sin() } else { 0.0 };
        let keys_y = case_top + 0.5;
        let left = (KEYS_X - 4.0 + run(1.3, 0.0), keys_y - if playing && a.beat { 1.0 } else { 0.0 });
        let right = (KEYS_X + 1.0 + run(1.7, 2.0), keys_y);
        sleeves(fb, sh, (left, right), &PIANIST, k);
    }

    /// The audience in the pews, in the dark; they listen still, and clap between the
    /// pieces and at the end.
    fn pews(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let t = c.t;
        let clapping = goodbye || (act.is_some() && age < 5.0 && t > DOORS + 4.0);
        for y in EDGE + 1..HI {
            let d = (y - EDGE) as f32 / (HI - EDGE) as f32;
            fb.row(y, mix(rgb(30, 24, 22), rgb(4, 3, 4), d.sqrt()));
        }
        for f in &self.fans {
            let r = 3.0 + f.row as f32 * 0.9;
            let base = 168.0 + f.row as f32 * 14.0;
            let hy = base - (t * 0.4 + f.ph).sin() * 0.4;
            let shade = rgb(8, 6, 8);
            let rim = mix(shade, rgb(230, 160, 90), 0.3 - f.row as f32 * 0.05);
            ellipse(fb, f.x, hy + r * 2.2, r * 2.0, r * 1.4, shade);
            fb.fill_rect((f.x - r * 2.0) as i32, (hy + r * 2.2) as i32, (r * 4.0) as i32 + 1, 20, shade);
            ellipse(fb, f.x, hy, r, r, shade);
            fb.hspan((f.x - r * 0.6) as i32, (f.x + r * 0.6) as i32 + 1, (hy - r + 0.5) as i32, rim);
            if clapping && f.jump > 0.5 {
                let hit = (t * 6.0 + f.ph).sin().abs();
                for side in [-1.0, 1.0] {
                    fb.fill_rect((f.x + side * (1.0 + 2.5 * hit)) as i32, (hy + r * 1.2) as i32, 2, 2, rim);
                }
            }
        }
        // the backs of the pews
        for row in 0..4 {
            let y = 174 + row * 14;
            fb.fill_rect(0, y, WI, 2, scale(rgb(60, 36, 24), 0.5 - row as f32 * 0.08));
        }
    }

    /// The words on the screen: the duo and the record before the show, each piece as it
    /// starts, and the thanks at the end.
    fn pb_texts(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let t = c.t;
        let plan = self.show.plan();
        if goodbye {
            let k = smoothstep((t - (plan.length - GOODBYE) - 2.0) / 2.0);
            if k <= 0.02 {
                return;
            }
            for (i, (s, sc)) in [("TACK!", 2), ("THANK YOU FOR LISTENING", 1)].into_iter().enumerate() {
                let w = font::text_width(s, sc, true);
                font::text(fb, s, (WI - w) / 2, 24 + i as i32 * 22, sc, true, scale(rgb(255, 230, 200), k));
            }
            return;
        }
        if act.is_none() || (self.act == 0 && age < TITLE) {
            let k = if act.is_none() { smoothstep(t / 2.0) } else { smoothstep((TITLE - age) / 4.0) };
            if k > 0.02 {
                for (i, (s, sc, col)) in [("PIANOBASSO", 2, rgb(255, 235, 210)), ("TRANQUILLO IV", 1, rgb(255, 225, 190)), ("PIANO OCH STÅBAS", 1, rgb(220, 210, 200))]
                    .into_iter()
                    .enumerate()
                {
                    let w = font::text_width(s, sc, true);
                    font::text(fb, s, (WI - w) / 2, 34 + [0, 20, 31][i], sc, true, scale(col, k));
                }
            }
        }
        if act.is_none() {
            return;
        }
        let k = smoothstep(age / 1.0) * smoothstep((10.0 - age) / 1.5);
        if k <= 0.0 {
            return;
        }
        for (i, line) in piece_caption(self.act).iter().enumerate() {
            let bold = i == 0;
            let w = font::text_width(line, 1, bold);
            let y = HI - 40 + i as i32 * 10;
            for row in y - 2..y + font::GH + 1 {
                fb.hspan_blend(6, 10 + w, row, rgb(0, 0, 0), 0.55 * k);
            }
            font::text(fb, line, 8, y, 1, bold, scale(if bold { rgb(255, 225, 190) } else { rgb(230, 230, 230) }, k));
        }
    }
}

/// Both arms in black sleeves, from the shoulders to the hands.
fn sleeves(fb: &mut Fb, sh: Hands, hands: Hands, lk: &Look, k: f32) {
    let (cloth, skin) = (scale(mix(lk.top, rgb(90, 84, 90), 0.25), k), scale(lk.skin, k));
    for (s, h) in [(sh.0, hands.0), (sh.1, hands.1)] {
        thick(fb, s.0, s.1, h.0, h.1, cloth, 2);
        fb.fill_rect(h.0 as i32, h.1 as i32, 2, 2, skin);
    }
}

/// The caption as piece `i` of the record starts: "1/9 GNOSSIENNE NO. 1" and its composer.
pub(super) fn piece_caption(i: usize) -> [String; 2] {
    let i = i.min(PIANOBASSO_SONGS.len() - 1);
    [format!("{}/{} {}", i + 1, PIANOBASSO_SONGS.len(), PIANOBASSO_SONGS[i].0), COMPOSERS[i].to_string()]
}
