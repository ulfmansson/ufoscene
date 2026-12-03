//! The stage of the acoustic show, staged after Nirvana's MTV Unplugged taping at Sony Music
//! Studios in New York on 18 November 1993: dark drapes, a crystal chandelier over the band,
//! white and black candles everywhere and stargazer lilies, "like a funeral", as the band
//! asked for. The band sits down to play: acoustic guitars, a cello, an acoustic bass (an
//! accordion for one song) and drums played with brushes, a small audience sitting close.
//!
//! It is filmed like the broadcast: long, slow shots, and now and then a close-up of the
//! singer at the microphone, drawn large rather than zoomed. Pennyroyal Tea is played alone,
//! three songs have two guests sitting in, and the last song ends on the close-up: the long
//! last cry, then the eyes open.
//!
//! The players are drawn the way this stage draws everyone, pixel people rather than
//! portraits; only the staging nods to the original.

use super::camera::{film, View};
use super::*;

/// The back of the stage, where the drapes meet the floor.
const BACK: i32 = 118;
/// The front edge of the stage.
const EDGE: i32 = 152;
/// Where the seated players' feet are, and the drummer's on the riser behind.
const FEET: f32 = 141.0;
const RISER_FEET: f32 = 133.0;
/// Where the players sit, from the left: the cello, the second guitar, the singer, the bass
/// and the drums. The guests sit in between.
const CELLO_X: f32 = 84.0;
const GUITAR_X: f32 = 146.0;
const SINGER_X: f32 = 192.0;
const BASS_X: f32 = 250.0;
const DRUMS_X: f32 = 306.0;
const GUESTS_X: [f32; 2] = [116.0, 222.0];
/// The chandelier hangs over the singer.
const CHANDELIER: (f32, f32) = (192.0, 30.0);
/// How long each shot of the camera lasts, after the wide shot every song opens on.
const SHOT: f32 = 8.0;
const OPENING: f32 = 12.0;
/// The band's name and the night stay up this long into the first song, on the wide shot.
const TITLE: f32 = 25.0;
/// The last cry of the last song is this long, in seconds before it ends.
const CRY: f32 = 24.0;
/// The eyes stay open on the close-up this long at the start of the goodbye.
const STARE: f32 = 6.0;

/// The singer: a long blond shag, an olive mohair cardigan, jeans.
const SINGER_LOOK: Look = Look { skin: 0xFF96_B8E6, hair: 0xFF5C_AED4, style: 2, top: 0xFF42_6C66, legs: 0xFF60_4434 };
/// The second guitar: short dark hair, dark shirt.
const SECOND: Look = Look { skin: 0xFF90_B0DC, hair: 0xFF14_1418, style: 0, top: 0xFF22_1E1E, legs: 0xFF2A_2222 };
/// The bass: tall, short brown hair, a grey sweater.
const BASS: Look = Look { skin: 0xFF96_B4E2, hair: 0xFF20_3048, style: 0, top: 0xFF46_4240, legs: 0xFF30_2A2A };
/// The drums: long dark hair, a white t-shirt.
const DRUMS: Look = Look { skin: 0xFF9A_BAE6, hair: 0xFF14_1820, style: 2, top: 0xFFD2_D6D6, legs: 0xFF2A_2828 };
/// The cello: long brown hair, black.
const CELLIST: Look = Look { skin: 0xFF9C_BEEA, hair: 0xFF22_3046, style: 2, top: 0xFF1E_181A, legs: 0xFF1E_181A };
/// The two guests: long hair, flannel and denim.
const GUESTS: [Look; 2] = [
    Look { skin: 0xFF90_B2E0, hair: 0xFF18_2C44, style: 2, top: 0xFF2C_2C80, legs: 0xFF5A_4638 },
    Look { skin: 0xFF94_B4E0, hair: 0xFF30_4860, style: 1, top: 0xFF60_5040, legs: 0xFF2A_2626 },
];

/// A number in 0..1 from `n`, the same every frame.
pub(super) fn noise(n: u32) -> f32 {
    let mut h = n.wrapping_mul(0x9E37_79B1) ^ 0x5bd1_e995;
    h ^= h >> 15;
    h = h.wrapping_mul(0x85EB_CA77);
    h ^= h >> 13;
    (h & 0xFFFF) as f32 / 65535.0
}

/// How the candle at `i` flickers at `t`, about 0.75..1.
pub(super) fn flicker(t: f32, i: u32) -> f32 {
    let p = noise(i) * 40.0;
    0.86 + 0.08 * (t * 11.0 + p).sin() + 0.06 * (t * 23.0 + p * 1.7).sin()
}

/// One candle: (x, the top of the wax, how tall, black wax or white).
type Candle = (f32, f32, f32, bool);

/// Every candle on the stage, the same every show: clusters at both sides, a row along the
/// back between the players, and three on each of the two tall candelabras.
fn candles() -> Vec<Candle> {
    let mut v = Vec::new();
    let mut n = 0u32;
    let mut put = |x: f32, base: f32, h: f32| {
        n += 1;
        v.push((x, base - h, h, noise(n * 7 + 3) < 0.45));
    };
    for i in 0..14 {
        let side = if i < 7 { 10.0 + i as f32 * 8.0 } else { 318.0 + (i - 7) as f32 * 8.0 };
        let fi = i as f32;
        put(side + noise(i * 13) * 4.0, BACK as f32 + 2.0 + (fi * 1.7).sin().abs() * 4.0, 8.0 + noise(i * 31) * 22.0);
    }
    for i in 0..9 {
        let x = 70.0 + i as f32 * 30.0 + noise(i * 5 + 1) * 8.0;
        put(x, BACK as f32 + 1.0, 10.0 + noise(i * 17 + 2) * 14.0);
    }
    for cx in [58.0, 326.0] {
        for (dx, dy) in [(-7.0, 6.0), (0.0, 0.0), (7.0, 6.0)] {
            put(cx + dx, 70.0 + dy, 6.0);
        }
    }
    v
}

/// The guests sit in on these acts; the others play alone, or with the band.
fn with_guests(act: Option<Act>) -> bool {
    act == Some(Act::Guests)
}

/// What the camera shows: the whole stage, a medium shot of the stage around (x, y) at a
/// zoom, or the close-up of the singer.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(super) enum Shot {
    Wide,
    Medium(f32, f32, f32),
    Close,
}

impl Concert {
    pub(super) fn unplugged(&mut self, fb: &mut Fb, c: &Ctx) {
        let t = c.t;
        let plan = self.show.plan();
        let act = (t >= DOORS).then(|| plan.acts[self.act]);
        let age = t - self.act_t0;
        let goodbye = t > plan.length - GOODBYE;
        let (shot, s) = self.shot(t, act, age, goodbye);
        let mut stage = std::mem::replace(&mut self.stage, Fb { px: Vec::new() });
        let view = match shot {
            Shot::Close => {
                self.closeup(&mut stage, c, act, age, goodbye);
                View { x: W as f32 / 2.0 + 5.0 * (s - 0.5), y: H as f32 / 2.0, zoom: 1.0 + 0.05 * s, roll: 0.0 }
            }
            Shot::Medium(x, y, z) => {
                self.studio(&mut stage, c, act, age, goodbye);
                View { x: x + 4.0 * (s - 0.5), y, zoom: z * (1.0 + 0.06 * s), roll: 0.0 }
            }
            Shot::Wide => {
                self.studio(&mut stage, c, act, age, goodbye);
                View { x: W as f32 / 2.0, y: H as f32 / 2.0, zoom: 1.0, roll: 0.0 }
            }
        };
        film(&stage, fb, view.fit());
        self.stage = stage;
        self.unplugged_texts(fb, c, act, age, goodbye);
        show_clock(fb, t, plan.length);
    }

    /// The director: every song opens on the wide shot, then the camera takes its time over
    /// the players, and every fourth shot or so is the close-up of the singer. The last cry
    /// and the stare after it are close-ups too. Also returns how far into the shot it is
    /// (0..1), for the slow push-in.
    pub(super) fn shot(&self, t: f32, act: Option<Act>, age: f32, goodbye: bool) -> (Shot, f32) {
        let plan = self.show.plan();
        if goodbye {
            let g = t - (plan.length - GOODBYE);
            return if g < STARE { (Shot::Close, g / STARE) } else { (Shot::Wide, 0.0) };
        }
        let Some(act) = act else { return (Shot::Wide, 0.0) };
        let slot = plan.slot(self.act);
        if act == Act::Sleep && age > slot - CRY {
            return (Shot::Close, ((age - (slot - CRY)) / CRY).min(1.0));
        }
        if age < OPENING || (self.act == 0 && age < TITLE) {
            return (Shot::Wide, 0.0);
        }
        let n = ((age - OPENING) / SHOT) as u32;
        let s = (age - OPENING) / SHOT - n as f32;
        let medium = |x: f32, feet: f32, z: f32| Shot::Medium(x, feet - 16.0, z);
        // the other players, in turn: who is on depends on the song
        let others: &[Shot] = match act {
            Act::Alone => &[Shot::Wide],
            Act::Guests => &[
                Shot::Medium(GUESTS_X[0], FEET - 16.0, 2.4),
                Shot::Medium(GUESTS_X[1], FEET - 16.0, 2.4),
                Shot::Medium(GUITAR_X, FEET - 16.0, 2.4),
                Shot::Medium(BASS_X, FEET - 16.0, 2.2),
            ],
            _ => &[
                Shot::Medium(CELLO_X, FEET - 16.0, 2.4),
                Shot::Medium(BASS_X, FEET - 16.0, 2.2),
                Shot::Medium(GUITAR_X, FEET - 16.0, 2.4),
                Shot::Medium(DRUMS_X, RISER_FEET - 14.0, 2.4),
            ],
        };
        let other = others[(n as usize / 2 + self.act) % others.len()];
        let detail = [Shot::Medium(CHANDELIER.0, CHANDELIER.1 + 8.0, 2.6), Shot::Medium(42.0, 96.0, 2.6), Shot::Medium(342.0, 96.0, 2.6)]
            [(n as usize / 8 + self.act) % 3];
        let pick = match n % 8 {
            0 => medium(SINGER_X, FEET, 2.3),
            1 => other,
            2 => Shot::Close,
            3 => Shot::Wide,
            4 => other,
            5 => detail,
            6 => Shot::Close,
            _ => Shot::Wide,
        };
        (pick, s)
    }

    /// How bright the stage lights are on player `who` (0 the singer): Pennyroyal Tea is
    /// the singer alone in one spot; Something in the Way is down to the candles.
    fn lit(&self, act: Option<Act>, who: usize, t: f32, age: f32) -> f32 {
        let up = smoothstep((t - DOORS) / 4.0);
        let k = match act {
            None => 0.0,
            Some(Act::Alone) if who != 0 => 0.15,
            Some(Act::Hush) => 0.55,
            Some(Act::Sleep) => 0.85 - 0.25 * smoothstep(age / 300.0),
            _ => 0.85,
        };
        // after the last song the stage lights go down, leaving the candles
        let end = self.show.plan().length - GOODBYE + STARE;
        let down = 1.0 - 0.65 * smoothstep((t - end) / 4.0);
        (0.22 + (k - 0.22).max(0.0) * up) * down
    }

    /// The studio as the audience sees it, drawn whole for the camera.
    fn studio(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let t = c.t;
        let lit = self.lit(act, 0, t, age);
        let warm = match act {
            Some(Act::Hush) => rgb(110, 120, 200),
            Some(Act::Sleep) => rgb(230, 120, 80),
            Some(Act::Guests) => rgb(220, 150, 170),
            _ => rgb(240, 170, 100),
        };
        let candles = candles();
        // how many candles are lit: one by one in the dark before the show
        let burning = |i: usize| t >= DOORS * 0.95 * noise(i as u32 * 3 + 11);

        // the drapes: deep blue-purple velvet in tall folds, darker up high
        for y in 0..BACK {
            let v = y as f32 / BACK as f32;
            for x in 0..WI {
                let xf = x as f32;
                let fold = (xf * 0.21 + (xf * 0.037).sin() * 2.0 + v * 0.6).sin();
                let f = 0.45 + 0.55 * fold * fold;
                let base = mix(rgb(8, 5, 16), rgb(46, 26, 60), f * (0.35 + 0.65 * v));
                fb.px[y as usize * W + x as usize] = base;
            }
        }
        // candle light warming the drapes behind each candle
        for (i, &(x, top, _, _)) in candles.iter().enumerate() {
            if burning(i) {
                glow(fb, x, top - 6.0, 26.0, rgb(255, 150, 70), 0.10 * flicker(t, i as u32));
            }
        }
        // the light over the band, a soft wash on the drapes
        glow(fb, SINGER_X, 96.0, 90.0, warm, 0.12 * lit);

        self.chandelier(fb, t, lit);

        // the floor: dark boards, a deep red rug under the band
        for y in BACK..EDGE {
            let d = (y - BACK) as f32 / (EDGE - BACK) as f32;
            for x in 0..WI {
                let board = if (x + (y - BACK) * 3) % 23 == 0 { 0.7 } else { 1.0 };
                let rug = (60..324).contains(&x) && y > BACK + 6;
                let col = if rug { rgb(70, 16, 22) } else { rgb(42, 26, 20) };
                fb.px[y as usize * W + x as usize] = scale(col, (0.35 + 0.4 * d) * board * (0.6 + 0.6 * lit));
            }
        }

        // lilies in tall vases at both sides, behind the candles
        for (x, h) in [(28.0, 44.0), (52.0, 34.0), (334.0, 34.0), (358.0, 44.0)] {
            vase(fb, x, BACK as f32 + 4.0, h, lit);
        }
        // the two candelabras
        for cx in [58.0, 326.0] {
            let brass = scale(rgb(150, 110, 50), 0.4 + 0.4 * lit);
            fb.fill_rect(cx as i32, 72, 1, BACK - 72 + 3, brass);
            fb.hspan(cx as i32 - 8, cx as i32 + 9, 76, brass);
            fb.fill_rect(cx as i32 - 4, BACK + 2, 9, 2, brass);
        }
        // the candles themselves
        for (i, &(x, top, h, black)) in candles.iter().enumerate() {
            let wax = if black { rgb(22, 18, 22) } else { rgb(225, 215, 195) };
            let k = 0.35 + 0.5 * lit + if burning(i) { 0.15 } else { 0.0 };
            fb.fill_rect(x as i32 - 1, top as i32, 3, h as i32, scale(wax, k));
            if !black {
                fb.fill_rect(x as i32 + 1, top as i32, 1, h as i32, scale(wax, k * 0.7));
            }
        }

        // the band
        self.players(fb, c, act, age, goodbye);

        // lilies along the front of the stage
        for i in 0..12 {
            let x = 14.0 + i as f32 * 33.0 + noise(i * 3) * 6.0;
            if (150.0..236.0).contains(&x) {
                continue; // the singer's spot stays clear
            }
            bouquet(fb, x, EDGE as f32 - 1.0, 9.0, i * 11, lit);
        }
        // the edge of the stage
        fb.hspan(0, WI, EDGE, scale(rgb(30, 20, 18), 0.8));

        self.audience(fb, c, act, age, goodbye);

        // Something in the Way: the room goes blue, only the candles stay warm
        if act == Some(Act::Hush) && !goodbye {
            for y in 0..HI {
                fb.hspan_blend(0, WI, y, rgb(10, 20, 60), 0.35);
            }
        }
        // the flames last, so they burn bright whatever the light
        for (i, &(x, top, _, _)) in candles.iter().enumerate() {
            if !burning(i) {
                continue;
            }
            let f = flicker(t, i as u32);
            let sway = ((t * 3.0 + i as f32).sin() * 0.5).round();
            glow(fb, x + sway, top - 3.0, 6.0, rgb(255, 170, 70), 0.5 * f);
            fb.fill_rect((x + sway) as i32, top as i32 - 3, 1, 3, rgb(255, 230, 150));
            fb.put((x + sway) as i32, top as i32 - 4, scale(rgb(255, 250, 220), f));
        }
    }

    /// The crystal chandelier: a chain from the ceiling, two rings of glass drops that
    /// catch the candle light, and small lamps on the arms.
    fn chandelier(&self, fb: &mut Fb, t: f32, lit: f32) {
        let (cx, cy) = CHANDELIER;
        let metal = scale(rgb(150, 130, 90), 0.5 + 0.3 * lit);
        line(fb, cx, 0.0, cx, cy - 12.0, metal);
        glow(fb, cx, cy, 34.0, rgb(255, 200, 140), 0.12 + 0.1 * lit);
        for (ry, rx, drops) in [(cy - 8.0, 10.0, 10), (cy, 20.0, 16), (cy + 6.0, 13.0, 12)] {
            fb.hspan((cx - rx) as i32, (cx + rx) as i32 + 1, ry as i32, metal);
            for i in 0..drops {
                let x = cx - rx + 2.0 * rx * (i as f32 + 0.5) / drops as f32;
                let len = 3.0 + noise(i as u32 + ry as u32 * 7) * 4.0;
                for d in 0..len as i32 {
                    let tw = 0.5 + 0.5 * (t * 2.3 + i as f32 * 1.7 + d as f32).sin();
                    add_px(fb, x as i32, ry as i32 + 1 + d, rgb(200, 210, 255), 0.25 + 0.5 * tw * tw);
                }
                // a sparkle now and then
                if (t * 0.9 + noise(i as u32 * 19 + ry as u32) * 9.0).fract() < 0.04 {
                    glow(fb, x, ry + len, 3.0, rgb(255, 255, 255), 0.9);
                }
            }
        }
        for dx in [-20.0, -10.0, 0.0, 10.0, 20.0] {
            glow(fb, cx + dx, cy - 2.0, 4.0, rgb(255, 210, 150), 0.6);
        }
        for y in [cy - 12.0, cy + 14.0] {
            fb.put(cx as i32, y as i32, metal);
        }
        fb.fill_rect(cx as i32 - 1, (cy + 10.0) as i32, 3, 4, metal);
    }

    /// The band, seated, in the lights; the guests sit in on their three songs, and
    /// Pennyroyal Tea is the singer alone in a spot with the others in the dark.
    fn players(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let (t, a) = (c.t, c.a);
        let strum = |speed: f32, ph: f32| (t * TAU / a.period.max(0.2) * speed + ph).sin() * 1.5;
        let pools = [(CELLO_X, 1), (GUITAR_X, 2), (SINGER_X, 0), (BASS_X, 3), (DRUMS_X, 4)];
        for (x, who) in pools {
            let k = self.lit(act, who, t, age);
            let feet = if who == 4 { RISER_FEET } else { FEET };
            let col = if act == Some(Act::Alone) { rgb(255, 235, 200) } else { rgb(255, 190, 120) };
            beam(fb, x, -6.0, x, feet + 1.0, if who == 0 { 14.0 } else { 11.0 }, col, 0.22 * k);
        }

        // the drums on their riser, at the back
        let k = self.lit(act, 4, t, age);
        fb.fill_rect(DRUMS_X as i32 - 22, RISER_FEET as i32, 44, 5, scale(rgb(30, 22, 20), 0.6 + 0.4 * k));
        let sh = seated(fb, DRUMS_X, RISER_FEET, &DRUMS, (t * 0.7).sin() * 0.5, k);
        drum_kit(fb, DRUMS_X, RISER_FEET, k);
        // brushes: one circling on the snare, one tapping on the beat
        let circle = (DRUMS_X - 10.0 + 2.5 * (t * 5.0).cos(), RISER_FEET - 13.0 + 1.0 * (t * 5.0).sin());
        let tap = (DRUMS_X + 8.0, RISER_FEET - 15.0 - 3.0 * c.phase);
        arms(fb, sh, (circle, tap), &DRUMS, k);
        for h in [circle, tap] {
            line(fb, h.0, h.1, h.0 - 2.0, h.1 + 3.0, scale(rgb(180, 170, 150), k));
        }

        // the cello: the bow drawn slowly across, the left hand high on the neck
        let k = self.lit(act, 1, t, age);
        let sh = seated(fb, CELLO_X, FEET, &CELLIST, 0.0, k);
        let wood = scale(rgb(130, 50, 24), k);
        line(fb, CELLO_X + 1.0, FEET - 1.0, CELLO_X + 1.0, FEET + 2.0, scale(rgb(90, 90, 90), k));
        ellipse(fb, CELLO_X + 1.0, FEET - 7.0, 5.0, 6.0, wood);
        ellipse(fb, CELLO_X + 1.0, FEET - 14.0, 4.0, 4.0, wood);
        thick(fb, CELLO_X + 1.0, FEET - 16.0, CELLO_X + 2.0, FEET - 33.0, scale(rgb(30, 20, 16), k), 1);
        let bow = 6.0 * (t * 0.9).sin();
        let bow_hand = (CELLO_X + 6.0 + bow, FEET - 10.0);
        line(fb, bow_hand.0 - 12.0, FEET - 9.0, bow_hand.0 + 4.0, FEET - 11.0, scale(rgb(200, 190, 160), k));
        arms(fb, sh, ((CELLO_X - 1.0, FEET - 26.0 + 2.0 * (t * 0.5).sin()), bow_hand), &CELLIST, k);

        // the second guitar
        let k = self.lit(act, 2, t, age);
        let sh = seated(fb, GUITAR_X, FEET, &SECOND, 0.0, k);
        let (st, fr) = acoustic(fb, GUITAR_X, FEET - 9.0, 1.0, rgb(40, 30, 26), k);
        arms(fb, sh, ((st.0, st.1 + strum(0.5, 1.0)), fr), &SECOND, k);

        // the guests
        if with_guests(act) && !goodbye {
            for (i, (&x, lk)) in GUESTS_X.iter().zip(&GUESTS).enumerate() {
                let k = self.lit(act, 2, t, age).max(0.8);
                let sh = seated(fb, x, FEET, lk, (t * 0.8 + i as f32).sin() * 0.6, k);
                let col = if i == 0 { rgb(170, 110, 50) } else { rgb(30, 50, 110) };
                let (st, fr) = acoustic(fb, x, FEET - 9.0, 1.0, col, k);
                arms(fb, sh, ((st.0, st.1 + strum(0.5, i as f32)), fr), lk, k);
            }
        }

        // the bass, or for Jesus Doesn't Want Me for a Sunbeam the accordion
        let k = self.lit(act, 3, t, age);
        let sh = seated(fb, BASS_X, FEET, &BASS, (t * 0.6).sin() * 0.4, k);
        if act == Some(Act::Accordion) && !goodbye {
            let breathe = 3.0 + 2.5 * (t * TAU / (a.period.max(0.2) * 4.0)).sin();
            let (x0, y0) = (BASS_X - 4.0 - breathe / 2.0, FEET - 21.0);
            fb.fill_rect(x0 as i32 - 3, y0 as i32, 4, 9, scale(rgb(150, 20, 30), k));
            for i in 0..breathe as i32 {
                let col = if i % 2 == 0 { rgb(30, 30, 30) } else { rgb(200, 200, 190) };
                fb.fill_rect(x0 as i32 + 1 + i, y0 as i32 + 1, 1, 7, scale(col, k));
            }
            fb.fill_rect((x0 + breathe) as i32 + 1, y0 as i32, 4, 9, scale(rgb(150, 20, 30), k));
            fb.fill_rect((x0 + breathe) as i32 + 2, y0 as i32 + 1, 2, 7, scale(rgb(235, 235, 225), k));
            let l = (x0 - 2.0, y0 + 3.0);
            let r = (x0 + breathe + 3.0, y0 + 4.0 + (t * 6.0).sin());
            arms(fb, sh, (l, r), &BASS, k);
        } else {
            let (st, fr) = acoustic(fb, BASS_X, FEET - 9.0, 1.0, rgb(150, 100, 50), k);
            let pluck = if a.beat { 1.0 } else { 0.0 };
            arms(fb, sh, ((st.0, st.1 + pluck), (fr.0 + 3.0, fr.1 - 1.0)), &BASS, k);
        }

        // the singer in the middle: left-handed, so the neck points the other way
        let k = self.lit(act, 0, t, age).max(if act == Some(Act::Alone) { 1.0 } else { 0.0 });
        let lean = (t * 0.5).sin() * 0.6 + a.pulse * 0.5;
        let sh = seated(fb, SINGER_X, FEET, &SINGER_LOOK, lean, k);
        let (st, fr) = acoustic(fb, SINGER_X, FEET - 9.0, -1.0, rgb(210, 160, 90), k);
        arms(fb, sh, (fr, (st.0, st.1 + strum(1.0, 0.0))), &SINGER_LOOK, k);
        // hair over the face, as always
        let hx = (sh.0 .0 + sh.1 .0) / 2.0 + lean * 0.3;
        let top = sh.0 .1 - 9.5;
        let hair = scale(SINGER_LOOK.hair, k);
        fb.fill_rect(hx as i32 - 3, top as i32, 7, 3, hair);
        fb.put(hx as i32 - 1, top as i32 + 3, hair);
        fb.put(hx as i32 + 2, top as i32 + 4, hair);
        // the microphone at his mouth
        let stand = scale(rgb(70, 70, 76), k.max(0.4));
        let (mx, my) = (hx - 4.0, top + 5.0);
        line(fb, SINGER_X - 9.0, FEET, SINGER_X - 9.0, my + 4.0, stand);
        line(fb, SINGER_X - 9.0, my + 4.0, mx, my, stand);
        fb.fill_rect(mx as i32 - 1, my as i32 - 1, 2, 2, rgb(30, 30, 32));
    }

    /// The audience, sitting close in the dark, the candle light on their heads. They
    /// listen, sway a little, and clap as each song starts and at the end.
    fn audience(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let t = c.t;
        let clapping = goodbye || (act.is_some() && age < 5.0 && t > DOORS + 4.0);
        let nod = act == Some(Act::Guests);
        for y in EDGE + 1..HI {
            let d = (y - EDGE) as f32 / (HI - EDGE) as f32;
            fb.row(y, mix(rgb(34, 20, 26), rgb(4, 3, 6), d.sqrt()));
        }
        for f in &self.fans {
            let r = 3.2 + f.row as f32 * 0.9;
            let base = 164.0 + f.row as f32 * 15.0;
            let bob = (t * 0.8 + f.ph).sin() * 0.6 + if nod { c.a.pulse * f.jump } else { 0.0 };
            let hy = base - bob;
            let shade = rgb(6, 4, 8);
            let rim = mix(shade, rgb(230, 150, 80), 0.35 - f.row as f32 * 0.06);
            ellipse(fb, f.x, hy + r * 2.2, r * 2.0, r * 1.4, shade);
            fb.fill_rect((f.x - r * 2.0) as i32, (hy + r * 2.2) as i32, (r * 4.0) as i32 + 1, 20, shade);
            ellipse(fb, f.x, hy, r, r, shade);
            fb.hspan((f.x - r * 0.6) as i32, (f.x + r * 0.6) as i32 + 1, (hy - r + 0.5) as i32, rim);
            fb.put((f.x - r * 0.85) as i32, (hy - r * 0.5) as i32, rim);
            fb.put((f.x + r * 0.85) as i32, (hy - r * 0.5) as i32, rim);
            if clapping && f.jump > 0.5 {
                let hit = (t * 7.0 + f.ph).sin().abs();
                let hy2 = hy + r * 1.2 - if goodbye { r * 2.5 } else { 0.0 };
                for side in [-1.0, 1.0] {
                    let hx = f.x + side * (1.0 + 2.5 * hit);
                    fb.fill_rect(hx as i32, hy2 as i32, 2, 2, rim);
                }
            }
        }
    }

    /// The close-up: the singer at the microphone, large, the candles a warm blur behind.
    /// The eyes are mostly closed, the hair over them; now and then they open. At the end
    /// of the last song the long cry, and then the stare.
    fn closeup(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let (t, a) = (c.t, c.a);
        let plan = self.show.plan();
        let slot = plan.slot(self.act);
        let cry = !goodbye && act == Some(Act::Sleep) && age > slot - CRY;
        let stare = goodbye;
        let shot_n = ((age - OPENING).max(0.0) / SHOT) as u32 + self.act as u32 * 17;

        // the room behind him, out of focus: drapes and candle light
        for y in 0..HI {
            for x in 0..WI {
                let fold = 0.5 + 0.5 * (x as f32 * 0.05 + 1.3).sin();
                fb.px[y as usize * W + x as usize] = mix(rgb(8, 4, 12), rgb(36, 20, 40), fold * (0.4 + 0.6 * y as f32 / HI as f32));
            }
        }
        for i in 0..12u32 {
            let (x, y) = (noise(i * 3 + 1) * W as f32, 30.0 + noise(i * 5 + 2) * 150.0);
            let r = 10.0 + noise(i * 7 + 3) * 14.0;
            let col = if i % 4 == 3 { rgb(240, 200, 215) } else { rgb(255, 160, 70) };
            glow(fb, x, y, r, col, 0.22 * flicker(t, i));
        }

        // the head moves with the song: a slow sway, closer to the microphone when it is loud
        let still = if stare { 0.0 } else { 1.0 };
        let sway = still * (2.5 * (t * 0.6).sin() + 1.0 * (t * 1.7).sin());
        let (hx, hy) = (206.0 + sway, 96.0 + still * ((t * 0.9).sin() + a.pulse * 1.2) - if cry { 4.0 } else { 0.0 });
        let skin = rgb(232, 194, 166);
        let blond = |n: u32| match (noise(n) * 4.0) as u32 {
            0 => rgb(150, 112, 56),
            1 => rgb(236, 206, 140),
            _ => rgb(204, 166, 96),
        };

        // long hair behind, down past the shoulders
        for x in (hx - 34.0) as i32..(hx + 34.0) as i32 {
            let u = (x as f32 - hx) / 34.0;
            let end = hy + 36.0 + noise(x as u32 / 2 + 400) * 18.0;
            let col = blond(x as u32 / 2 + 100);
            for y in (hy - 30.0 + 24.0 * u * u) as i32..end as i32 {
                fb.put(x, y, scale(col, 0.55 + 0.25 * noise((x * 7 + y) as u32)));
            }
        }
        // the cardigan: olive mohair, fuzzy, open over a dark t-shirt
        let body_x = 196.0 + sway * 0.4;
        for y in 140..HI {
            let d = (y - 140) as f32;
            // the shoulders slope away from the neck
            let half = (d * 900.0).sqrt().min(170.0);
            let open = 7.0 + d * 0.22;
            for x in (body_x - half) as i32..=(body_x + half) as i32 {
                let dx = x as f32 - body_x;
                let n = noise((x * 131 + y * 7919) as u32);
                let col = if dx.abs() < open {
                    scale(rgb(38, 36, 42), 0.8 + 0.2 * n)
                } else {
                    // warmer from the candles on the left, the fuzz catching the light
                    let side = 0.75 + 0.3 * (1.0 - (dx + half) / (2.0 * half));
                    let fuzz = if n > 0.9 { 1.35 } else { 0.8 + 0.3 * n };
                    scale(rgb(104, 112, 66), side * fuzz)
                };
                fb.put(x, y, col);
            }
            // the edges of the opening
            for side in [-1.0, 1.0] {
                fb.put((body_x + side * open) as i32, y, rgb(60, 66, 38));
            }
        }
        // the neck, in the shadow of the chin
        fb.fill_rect(hx as i32 - 9, (hy + 20.0) as i32, 18, (146.0 - hy - 20.0) as i32 + 1, scale(skin, 0.62));
        // hair over the shoulders
        for x in ((hx - 34.0) as i32..(hx - 17.0) as i32).chain((hx + 17.0) as i32..(hx + 34.0) as i32) {
            let end = hy + 44.0 + noise(x as u32 + 900) * 22.0;
            let col = blond(x as u32 / 2 + 300);
            for y in (hy + 10.0) as i32..end as i32 {
                fb.put(x, y, scale(col, 0.7 + 0.25 * noise((x * 3 + y * 5) as u32)));
            }
        }

        // the face: lit warm from the left, a little stubble on the jaw
        for y in (hy - 27.0) as i32..=(hy + 27.0) as i32 {
            let dy = (y as f32 - hy) / 27.0;
            let jaw = 1.0 - 0.28 * dy.max(0.0).powi(2);
            let hw = 20.0 * (1.0 - dy * dy).max(0.0).sqrt() * jaw;
            for x in (hx - hw).round() as i32..=(hx + hw).round() as i32 {
                let u = (x as f32 - hx) / hw.max(1.0);
                let mut col = scale(skin, 0.95 - 0.3 * (u + 0.3).max(0.0) - 0.1 * u.abs().powi(3));
                if dy > 0.35 && noise((x * 37 + y * 101) as u32) > 0.8 {
                    col = mix(col, rgb(150, 110, 70), 0.4);
                }
                fb.put(x, y, col);
            }
        }

        // the eyes: closed, singing; open now and then; wide open in the stare
        let ye = hy - 3.0;
        let blink = (t * 0.27).fract() < 0.04;
        let open = stare || (!cry && noise(shot_n + 5) > 0.55 && !blink);
        let brow = rgb(150, 114, 60);
        for ex in [hx - 9.0, hx + 9.0] {
            line(fb, ex - 4.0, ye - 6.0 + if cry { 1.0 } else { 0.0 }, ex + 3.0, ye - 6.5, brow);
            if open {
                ellipse(fb, ex, ye, 3.5, 1.8, rgb(235, 230, 225));
                fb.fill_rect(ex as i32 - 1, ye as i32 - 1, 3, 3, rgb(70, 120, 190));
                fb.put(ex as i32, ye as i32, rgb(10, 10, 14));
                fb.put(ex as i32 + 1, ye as i32 - 1, rgb(255, 255, 255));
                fb.hspan(ex as i32 - 3, ex as i32 + 4, ye as i32 - 2, rgb(90, 56, 40));
            } else {
                let lid = rgb(80, 46, 36);
                fb.hspan(ex as i32 - 3, ex as i32 + 4, ye as i32, lid);
                fb.put(ex as i32 - 4, ye as i32 - 1, lid);
                fb.put(ex as i32 + 4, ye as i32 - 1, lid);
                if cry {
                    // screwed shut
                    fb.hspan(ex as i32 - 2, ex as i32 + 3, ye as i32 - 2, scale(skin, 0.6));
                }
            }
        }
        // the nose
        line(fb, hx + 2.0, ye + 2.0, hx + 3.0, hy + 10.0, scale(skin, 0.7));
        fb.put(hx as i32 - 2, (hy + 11.0) as i32, scale(skin, 0.5));
        fb.put(hx as i32 + 3, (hy + 11.0) as i32, scale(skin, 0.5));
        fb.put(hx as i32, (hy + 9.0) as i32, scale(skin, 1.08));
        // the mouth: opens with the song, wide for the last cry
        let my = hy + 17.0;
        let voice = if stare {
            0.0
        } else if cry {
            9.0 + 2.0 * a.pulse
        } else if a.autopilot {
            (2.0 + 3.0 * a.pulse) * (0.5 + 0.5 * (t * 2.1).sin().abs())
        } else {
            (a.mid * 9.0 + a.bass * 3.0).min(7.0)
        };
        let lip = rgb(170, 104, 92);
        if voice < 1.0 {
            fb.hspan(hx as i32 - 5, hx as i32 + 6, my as i32, lip);
        } else {
            let w = if cry { 7.0 } else { 5.5 };
            ellipse(fb, hx + 0.5, my + voice / 2.0, w, voice / 2.0 + 0.6, rgb(64, 20, 24));
            fb.hspan(hx as i32 - 4, hx as i32 + 5, my as i32, rgb(225, 215, 200));
            fb.hspan(hx as i32 - 5, hx as i32 + 6, my as i32 - 1, lip);
        }

        // the hair on top and the fringe over the eyes
        ellipse(fb, hx, hy - 20.0, 25.0, 14.0, blond(7));
        for i in 0..18u32 {
            let x0 = hx - 26.0 + i as f32 * 3.0 + sway * 0.4;
            let long = noise(i * 13 + 1);
            let end = hy - 10.0 + long * 16.0 + if (5..12).contains(&i) { 0.0 } else { 14.0 };
            let lean = (i as f32 - 8.5) * 0.035;
            let col = blond(i * 5 + 2);
            for y in (hy - 30.0) as i32..end as i32 {
                let x = x0 + lean * (y as f32 - (hy - 30.0)) + 0.7 * (y as f32 * 0.25 + i as f32).sin();
                fb.fill_rect(x as i32, y, 2 + (i % 2) as i32, 1, col);
            }
        }
        // strands framing the face, down to the jaw
        for side in [-1.0, 1.0] {
            for j in 0..4 {
                let x = hx + side * (16.0 + j as f32 * 2.0);
                let col = blond(j * 3 + if side < 0.0 { 50 } else { 60 });
                for y in (hy - 14.0) as i32..(hy + 22.0 + j as f32 * 4.0) as i32 {
                    fb.fill_rect(x as i32, y, 2, 1, col);
                }
            }
        }

        // the microphone in front of him, a little to the side of the mouth
        let (mx, mxy) = (hx - 22.0, hy + 23.0);
        thick(fb, mx - 2.0, mxy + 8.0, mx - 26.0, HI as f32, rgb(26, 26, 30), 5);
        fb.fill_rect(mx as i32 - 5, (mxy + 6.0) as i32, 9, 3, rgb(120, 120, 128));
        for y in (mxy - 8.0) as i32..=(mxy + 7.0) as i32 {
            let dy = (y as f32 - mxy) / 8.0;
            let hw = 7.0 * (1.0 - dy * dy).max(0.0).sqrt();
            for x in (mx - hw) as i32..=(mx + hw) as i32 {
                let mesh = (x + y) % 3 == 0 || (x - y).rem_euclid(3) == 0;
                let shine = 1.0 - ((x as f32 - mx + 3.0).powi(2) + (y as f32 - mxy + 4.0).powi(2)).sqrt() / 12.0;
                let col = if mesh { rgb(150, 150, 160) } else { rgb(50, 50, 56) };
                fb.put(x, y, scale(col, 0.6 + 0.6 * shine.max(0.0)));
            }
        }

        // the guitar at the bottom: the top of its body, the neck out to the left, the
        // fretting hand moving on it and the strumming hand
        ellipse(fb, hx + 14.0, 238.0, 74.0, 40.0, rgb(196, 140, 70));
        ellipse(fb, hx + 14.0, 238.0, 70.0, 37.0, rgb(176, 120, 58));
        ellipse(fb, hx + 2.0, 222.0, 12.0, 8.0, rgb(30, 18, 12));
        // the neck rises gently to the left: y at x
        let neck = |x: f32| 180.0 + (x - 8.0) * 0.1;
        thick(fb, 8.0, neck(8.0) - 1.0, hx - 40.0, neck(hx - 40.0) - 1.0, rgb(70, 44, 26), 10);
        for i in 0..10 {
            let x = 20.0 + i as f32 * 13.0;
            line(fb, x, neck(x), x, neck(x) + 7.0, rgb(200, 190, 160));
        }
        for i in 0..3 {
            let dy = 1.0 + i as f32 * 3.0;
            line(fb, 8.0, neck(8.0) + dy, hx + 30.0, neck(hx + 30.0) + dy, rgb(150, 145, 140));
        }
        let move_ = (t * 0.7).sin() * 14.0 * still;
        let fx = 70.0 + move_;
        let fy = neck(fx);
        // the fretting hand: the thumb behind the neck, the fingers over it onto the strings
        ellipse(fb, fx, fy + 10.0, 6.0, 4.0, scale(skin, 0.75));
        for i in 0..4 {
            fb.fill_rect(fx as i32 - 6 + i * 3, fy as i32 - 3, 2, 7, scale(skin, 0.85));
        }
        let strum = if stare { 0.0 } else { (t * TAU / a.period.max(0.2)).sin() * 4.0 };
        ellipse(fb, hx + 34.0, 206.0 + strum, 8.0, 6.0, scale(skin, 0.9));

        // Something in the Way is blue down to the candles; the last song ends in red
        let tint = match act {
            Some(Act::Hush) => Some((rgb(10, 20, 60), 0.35)),
            Some(Act::Sleep) if !goodbye => Some((rgb(90, 10, 10), 0.18)),
            _ => None,
        };
        if let Some((col, k)) = tint {
            for y in 0..HI {
                fb.hspan_blend(0, WI, y, col, k);
            }
        }
    }

    /// The words on the screen: the band and the night before the show, each song as it
    /// starts, the guests, and the goodbye.
    fn unplugged_texts(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let t = c.t;
        let plan = self.show.plan();
        if goodbye {
            let g = t - (plan.length - GOODBYE);
            let k = smoothstep((g - STARE - 1.0) / 2.0);
            if k <= 0.02 {
                return;
            }
            for (i, (s, sc)) in [("THANK YOU", 2), ("GOOD NIGHT, NEW YORK", 1)].into_iter().enumerate() {
                let w = font::text_width(s, sc, true);
                font::text(fb, s, (WI - w) / 2, 24 + i as i32 * 22, sc, true, scale(rgb(255, 225, 190), k));
            }
            return;
        }
        if act.is_none() || (self.act == 0 && age < TITLE) {
            let k = if act.is_none() { smoothstep(t / 2.0) } else { smoothstep((TITLE - age) / 4.0) };
            for (i, (s, sc, col)) in [("NIRVANA", 2, rgb(255, 235, 210)), ("UNPLUGGED IN NEW YORK", 1, rgb(255, 225, 190)), ("18 NOVEMBER 1993", 1, rgb(220, 210, 200))]
                .into_iter()
                .enumerate()
            {
                let w = font::text_width(s, sc, true);
                if k > 0.02 {
                    font::text(fb, s, (WI - w) / 2, 58 + [0, 20, 31][i], sc, true, scale(col, k));
                }
            }
        }
        if act.is_none() {
            return;
        }
        // the song that starts: its number and name, and who sits in
        let k = smoothstep(age / 1.0) * smoothstep((10.0 - age) / 1.5);
        if k <= 0.0 {
            return;
        }
        for (i, line) in song_caption(self.act).iter().enumerate() {
            let bold = i == 0;
            let w = font::text_width(line, 1, bold);
            let y = 18 + i as i32 * 10;
            for row in y - 2..y + font::GH + 1 {
                fb.hspan_blend(6, 10 + w, row, rgb(0, 0, 0), 0.55 * k);
            }
            font::text(fb, line, 8, y, 1, bold, scale(if bold { rgb(255, 225, 190) } else { rgb(230, 230, 230) }, k));
        }
    }
}

/// The caption as song `i` of the record starts: "2/14 COME AS YOU ARE", and who else is
/// on: the singer alone for Pennyroyal Tea, the guests for their three songs.
pub(super) fn song_caption(i: usize) -> Vec<String> {
    let i = i.min(UNPLUGGED_SONGS.len() - 1);
    let mut lines = vec![format!("{}/{} {}", i + 1, UNPLUGGED_SONGS.len(), UNPLUGGED_SONGS[i].0)];
    match UNPLUGGED.acts[i] {
        Act::Alone => lines.push("SOLO".to_string()),
        Act::Guests => lines.push("WITH CRIS AND CURT KIRKWOOD".to_string()),
        _ => {}
    }
    lines
}

/// A player sitting on a chair, facing the audience, feet at (x, feet). Returns the
/// shoulders, like `body`.
fn seated(fb: &mut Fb, x: f32, feet: f32, lk: &Look, lean: f32, k: f32) -> Hands {
    let hip = feet - 9.0;
    let wood = scale(rgb(46, 30, 22), k.max(0.3));
    fb.fill_rect(x as i32 - 6, hip as i32 + 1, 13, 2, wood);
    for dx in [-5, 5] {
        fb.fill_rect(x as i32 + dx, hip as i32 + 3, 1, (feet - hip - 3.0) as i32, wood);
    }
    let legs = scale(lk.legs, k);
    thick(fb, x - 3.0, hip, x - 4.0, feet - 1.0, legs, 3);
    thick(fb, x + 1.0, hip, x + 2.0, feet - 1.0, legs, 3);
    let shoe = scale(rgb(20, 16, 16), k);
    fb.fill_rect(x as i32 - 6, feet as i32 - 1, 4, 2, shoe);
    fb.fill_rect(x as i32 + 2, feet as i32 - 1, 4, 2, shoe);
    let top = hip - 12.0;
    let shirt = scale(lk.top, k);
    for r in 0..=12 {
        let s = r as f32 / 12.0;
        let cx = x + lean * (1.0 - s);
        let half = 4.5 - s;
        fb.hspan((cx - half).round() as i32, (cx + half).round() as i32 + 1, (top + r as f32) as i32, shirt);
    }
    let sx = x + lean;
    head(fb, sx + lean * 0.3, top - 1.0, lk, k);
    ((sx - 4.0, top + 1.5), (sx + 4.0, top + 1.5))
}

/// An acoustic guitar on the lap of a player seated at x, the neck out to the right
/// (`dir` 1, as a right-handed player holds it, seen from the audience) or to the left
/// (-1). Returns where the strumming and the fretting hand go.
fn acoustic(fb: &mut Fb, x: f32, hip: f32, dir: f32, col: u32, k: f32) -> ((f32, f32), (f32, f32)) {
    let (bx, by) = (x - dir * 2.0, hip - 1.0);
    let len = 17.0;
    let (ex, ey) = (bx + dir * len, by - 7.0);
    thick(fb, bx, by - 1.0, ex, ey, scale(rgb(70, 44, 26), k), 2);
    fb.fill_rect(ex as i32 - 1, ey as i32 - 2, 3, 3, scale(rgb(40, 26, 18), k));
    ellipse(fb, bx - dir * 2.0, by + 1.5, 6.0, 4.5, scale(col, k));
    ellipse(fb, bx + dir * 2.0, by, 4.5, 3.5, scale(col, k * 0.92));
    ellipse(fb, bx + dir * 1.0, by + 0.5, 1.5, 1.5, scale(rgb(16, 10, 8), k));
    ((bx - dir * 2.5, by + 1.0), (bx + dir * len * 0.6, by + (ey - by) * 0.6))
}

/// A small drum kit for brushes, in front of the drummer at (x, feet).
fn drum_kit(fb: &mut Fb, x: f32, feet: f32, k: f32) {
    let shell = scale(rgb(150, 120, 90), k);
    let skin = scale(rgb(225, 220, 205), k);
    let stand = scale(rgb(120, 120, 130), k);
    ellipse(fb, x, feet - 7.0, 8.0, 7.0, shell);
    ellipse(fb, x, feet - 7.0, 6.5, 5.5, skin);
    ellipse(fb, x - 10.0, feet - 12.0, 5.0, 2.0, skin);
    line(fb, x - 10.0, feet - 10.0, x - 10.0, feet, stand);
    ellipse(fb, x + 11.0, feet - 9.0, 4.5, 4.0, shell);
    ellipse(fb, x + 11.0, feet - 12.0, 4.5, 1.5, skin);
    line(fb, x - 17.0, feet - 22.0, x - 17.0, feet, stand);
    thick(fb, x - 22.0, feet - 22.0, x - 12.0, feet - 22.0, scale(rgb(200, 170, 80), k), 1);
}

/// A tall vase of stargazer lilies standing at (x, floor), `h` high.
fn vase(fb: &mut Fb, x: f32, floor: f32, h: f32, lit: f32) {
    let k = 0.45 + 0.4 * lit;
    fb.fill_rect(x as i32 - 3, (floor - 12.0) as i32, 7, 12, scale(rgb(30, 28, 34), k));
    fb.hspan(x as i32 - 4, x as i32 + 5, (floor - 12.0) as i32, scale(rgb(60, 56, 66), k));
    for i in 0..9u32 {
        let fi = i as f32;
        let ang = -std::f32::consts::FRAC_PI_2 + (fi - 4.0) * 0.22;
        let len = h * (0.55 + 0.45 * noise(i * 9 + x as u32));
        let (ex, ey) = (x + ang.cos() * len, floor - 12.0 + ang.sin() * len);
        line(fb, x, floor - 12.0, ex, ey, scale(rgb(30, 70, 30), k));
        lily(fb, ex, ey, i + x as u32, k);
    }
}

/// A low bunch of lilies at the front of the stage.
fn bouquet(fb: &mut Fb, x: f32, floor: f32, h: f32, seed: u32, lit: f32) {
    let k = 0.4 + 0.35 * lit;
    for i in 0..5u32 {
        let dx = (i as f32 - 2.0) * 4.0 + noise(seed + i) * 2.0;
        let fy = floor - h * (0.5 + 0.5 * noise(seed * 3 + i));
        line(fb, x + dx * 0.4, floor, x + dx, fy, scale(rgb(30, 64, 30), k));
        fb.put((x + dx * 0.7) as i32 - 1, (floor - 3.0) as i32, scale(rgb(40, 90, 40), k));
        lily(fb, x + dx, fy, seed + i, k);
    }
}

/// One stargazer lily: six white petals with pink at the heart.
fn lily(fb: &mut Fb, x: f32, y: f32, seed: u32, k: f32) {
    let turn = noise(seed * 7 + 1) * 1.0;
    for p in 0..6 {
        let a = turn + p as f32 * TAU / 6.0;
        let (px, py) = (x + a.cos() * 2.0, y + a.sin() * 1.6);
        fb.put(px.round() as i32, py.round() as i32, scale(rgb(245, 235, 240), k));
        fb.put((x + a.cos() * 3.0).round() as i32, (y + a.sin() * 2.4).round() as i32, scale(rgb(235, 200, 215), k * 0.85));
    }
    fb.put(x as i32, y as i32, scale(rgb(220, 60, 120), k));
}
