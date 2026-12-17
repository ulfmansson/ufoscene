//! The stage of the Hultsfred show: Hawaii, the big stage of the Hultsfred festival in Småland,
//! as it looked in July 2009. A black festival stage with a truss roof stands by lake Hulingen:
//! seen from the crowd the lake, its far forest shore and a big tree are on the left, spruces
//! and the camping on the right. Tall video screens hang on both sides of the stage, speaker
//! lines outside them, and rows of round warm blinders on the trusses among red and green
//! lamps. It is a Swedish summer night: the sky goes from sunset to deep blue, never black.
//!
//! The music is Rage Against the Machine's *Live at the Grand Olympic Auditorium*, recorded in
//! Los Angeles on 12 and 13 September 2000. The band did play Hawaii (1997, 2000 and 2008) but
//! not in 2009, so this is a concert that never was: that record, on this stage.
//!
//! Nobody knows here when a song goes off, so the stage listens: `State::heat` follows how hard
//! the music plays, and the lights, the blinders, the jumping and the circle pit follow it.
//!
//! The band is drawn the way this stage draws everyone, pixel people rather than portraits, and
//! the star and the fist on the backdrop are drawn for this show.

use super::camera::film;
use super::dalhalla::skybeam;
use super::unplugged::noise;
use super::*;

/// Where the lake meets the far shore.
const HORIZON: i32 = 112;
/// The stage house, from x to x, and its opening between the two video screens.
const HOUSE: (i32, i32) = (54, 330);
const OPENING: (i32, i32) = (90, 294);
/// The video screens: their left edges, top, width and height.
const SCREENS: [i32; 2] = [58, 298];
const SCREEN_TOP: i32 = 46;
const SCREEN_W: i32 = 28;
const SCREEN_H: i32 = 58;
/// The middle of the star on the backdrop, and how big it is.
const STAR: (f32, f32) = (192.0, 72.0);
const STAR_R: f32 = 36.0;
/// The trusses with the lamps: y, from x, to x. The first carries the cans.
const TRUSSES: [(i32, i32, i32); 3] = [(37, 92, 292), (51, 98, 150), (51, 234, 286)];
/// Where the fire comes up.
const FIRE: [f32; 4] = [98.0, 142.0, 242.0, 286.0];
/// Where the guitarist and the bass player stand, and the line their feet are on.
const GUITAR_X: f32 = 118.0;
const BASS_X: f32 = 266.0;
const MARK: f32 = 133.0;
/// How far into a song (as a share of it) the guitar solo comes, and how long it lasts.
const SOLO: (f32, f32) = (0.6, 0.72);
/// How high the singer jumps, in pixels.
const SINGER_HOP: f32 = 10.0;
/// The circle pit: where its middle is.
const PIT: (f32, f32) = (192.0, 183.0);
/// The star comes up behind the drums this long into the first song.
const RISE: f32 = 14.0;

/// The singer: long dreadlocks, a dark shirt, khakis.
const VOICE: Look = Look { skin: 0xFF74_98CC, hair: 0xFF14_1E30, style: 2, top: 0xFF2C_2424, legs: 0xFF46_6070 };
/// The guitarist: a black cap (drawn on top), a black work shirt.
const GUITARIST: Look = Look { skin: 0xFF6C_90C0, hair: 0xFF10_1418, style: 0, top: 0xFF30_2A28, legs: 0xFF3C_3834 };
/// The bass player: short hair, a white tank top.
const BASSIST: Look = Look { skin: 0xFF8C_B0E0, hair: 0xFF1E_3048, style: 3, top: 0xFFD8_DCDC, legs: 0xFF30_2828 };
/// The drummer, for the bow: dark hair, a red shirt.
const DRUMS: Look = Look { skin: 0xFF90_B4E2, hair: 0xFF16_2234, style: 2, top: 0xFF28_24A0, legs: 0xFF28_2828 };

/// A raised fist, for the backdrop in Killing in the Name: two pixels to each `#`.
const FIST: [&str; 18] = [
    ".....###.###.....",
    ".###.###.###.###.",
    ".###.###.###.###.",
    ".###.###.###.###.",
    ".###.###.###.###.",
    ".###.###.###.###.",
    ".................",
    "##########..####.",
    "###########.#####",
    "###########.#####",
    ".#########..#####",
    "............#####",
    ".################",
    "..##############.",
    "...############..",
    "....##########...",
    "....##########...",
    "....##########...",
];

/// What the stage remembers from frame to frame.
#[derive(Default)]
pub(super) struct State {
    /// How hard the band plays right now, 0..1, smoothed over a second or two.
    heat: f32,
    /// How open the circle pit is, 0..1.
    pit: f32,
    /// How far round the pit its runners are.
    lap: f32,
}

/// How much daylight is left: the sun has just set when the show starts, and after three
/// quarters of an hour only the light blue of a July night is left.
fn daylight(t: f32) -> f32 {
    1.0 - smoothstep((t - 20.0) / 2700.0)
}

/// How far inside a five-pointed star of radius `r` the point (dx, dy) from its middle is:
/// above 0 inside, 0 on the edge, below 0 outside (in pixels, near enough).
fn star(dx: f32, dy: f32, r: f32) -> f32 {
    let d = dx.hypot(dy);
    let fifth = TAU / 5.0;
    // folded into half a point, measured from its tip (straight up)
    let a = ((dx.atan2(-dy)).rem_euclid(fifth) - fifth / 2.0).abs();
    let a = fifth / 2.0 - a;
    let (tip, notch) = ((r, 0.0), (r * 0.382 * (fifth / 2.0).cos(), r * 0.382 * (fifth / 2.0).sin()));
    let (px, py) = (d * a.cos(), d * a.sin());
    let (ex, ey) = (notch.0 - tip.0, notch.1 - tip.1);
    ((px - tip.0) * ey - (py - tip.1) * ex) / -ex.hypot(ey)
}

/// The star on the bass drum, where the house band has its name.
fn drum_head(fb: &mut Fb, k: f32) {
    let (cx, cy) = (192, RISER.1 - 11);
    ellipse(fb, cx as f32, cy as f32, 10.0, 9.5, scale(rgb(235, 235, 228), k));
    let red = scale(rgb(205, 25, 30), k);
    for y in -8..=8 {
        for x in -8..=8 {
            if star(x as f32, y as f32 - 0.5, 8.5) > 0.0 {
                fb.put(cx + x, cy + y, red);
            }
        }
    }
}

/// The roof line over the stage at x, a little higher in the middle.
fn roof(x: f32) -> f32 {
    24.0 + 5.0 * ((x - 192.0) / 138.0).powi(2)
}

/// Whether the guitar solo is on, `age` seconds into a song of `slot` seconds.
fn solo(act: Option<Act>, age: f32, slot: f32) -> bool {
    let has_one = !matches!(act, None | Some(Act::Brood | Act::Fists | Act::Strobe));
    has_one && (SOLO.0..SOLO.1).contains(&(age / slot))
}

/// Where the runner `i` of the circle pit is: around the middle, the farther round the more.
fn runner(i: usize, lap: f32, open: f32) -> (f32, f32) {
    let ang = i as f32 * TAU / 11.0 + lap + 0.3 * noise(i as u32 + 40);
    let out = 0.75 + 0.25 * noise(i as u32 + 60);
    (PIT.0 + ang.cos() * 46.0 * open * out, PIT.1 + ang.sin() * 8.5 * open * out)
}

/// The song that starts: "4/16 KILLING IN THE NAME".
pub(super) fn song_caption(i: usize) -> String {
    let i = i.min(HULTSFRED_SONGS.len() - 1);
    format!("{}/{} {}", i + 1, HULTSFRED_SONGS.len(), HULTSFRED_SONGS[i].0)
}

/// The words of the show besides the songs: the title and the goodbye.
pub(super) const TITLE: [&str; 3] = ["RAGE AGAINST THE MACHINE", "HAWAII, HULTSFRED", "JULY 2009"];
pub(super) const BYE: [&str; 2] = ["TACK HULTSFRED!", "GOD NATT"];

/// Where everyone is this frame.
struct Marks {
    singer: (f32, f32),
    guitar: (f32, f32),
    bass: (f32, f32),
}

impl Concert {
    pub(super) fn hultsfred(&mut self, fb: &mut Fb, c: &Ctx) {
        let (t, a) = (c.t, c.a);
        let plan = self.show.plan();
        let act = (t >= DOORS).then(|| plan.acts[self.act]);
        let age = t - self.act_t0;
        let goodbye = t > plan.length - GOODBYE;
        self.listen(c, act, age, goodbye);

        let mut stage = std::mem::replace(&mut self.stage, Fb { px: Vec::new() });
        let m = self.hawaii(&mut stage, c, act, age, goodbye);
        // in the guitar solo the camera stays with the guitarist
        let filming = if solo(act, age, plan.slot(self.act)) && !goodbye { Some(Act::Solo) } else { act };
        let cue = Cue {
            t,
            beat: a.beat,
            period: a.period,
            pulse: a.pulse * self.hf.heat,
            act: filming,
            act_key: (self.act, self.act_t0),
            goodbye,
            note: false,
            loud: act.is_some() && act != Some(Act::Brood) && !goodbye,
            secret: false,
        };
        let view = self.cam.direct(&cue, &Spots { singer: m.singer, guitar: m.guitar, bass: m.bass, ufo: None });
        film(&stage, fb, view);
        self.stage = stage;

        self.hultsfred_texts(fb, c, act, age, goodbye);
        show_clock(fb, t, plan.length);
    }

    /// How hard the band plays: from the sound when there is some, else eight bars of holding
    /// back and eight of going off. The slow song stays low, the loud ones never go quiet.
    fn listen(&mut self, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let a = c.a;
        let heard = if a.autopilot {
            if c.beats % 64 >= 32 { 1.0 } else { 0.3 + 0.4 * ((c.beats % 32) as f32 / 32.0).powi(2) }
        } else {
            smoothstep((0.45 * a.bass + 0.35 * a.mid + 0.2 * a.treble - 0.15) / 0.4)
        };
        let (lo, hi) = match act {
            None => (0.0, 0.1),
            _ if goodbye => (0.5, 0.5),
            Some(Act::Brood) => (0.15, 0.5),
            Some(Act::Build | Act::Fists | Act::Freedom) => (0.15, 1.0),
            Some(Act::Sun) => (0.35, 0.85),
            _ => (0.5, 1.0),
        };
        // Freedom ends with everything on, whatever is heard
        let end = if act == Some(Act::Freedom) && !goodbye { smoothstep((age - 340.0) / 30.0) } else { 0.0 };
        let want = lerp(lerp(lo, hi, heard), 1.0, end);
        // up fast when it goes off, down slowly
        let speed = if want > self.hf.heat { 3.0 } else { 0.8 };
        self.hf.heat += (want - self.hf.heat) * (speed * c.dt).min(1.0);

        // the pit opens when it has been loud for a while, not in the first half minute of a song
        let pits = !matches!(act, None | Some(Act::Brood | Act::Sun)) && !goodbye && age > 30.0;
        let open = if pits { smoothstep((self.hf.heat - 0.55) / 0.3) } else { 0.0 };
        self.hf.pit += (open - self.hf.pit) * (0.7 * c.dt).min(1.0);
        self.hf.lap += c.dt * (1.2 + 1.6 * self.hf.heat);
    }

    /// The whole festival this frame, for the camera to film; returns where the band is.
    fn hawaii(&mut self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) -> Marks {
        let (t, a) = (c.t, c.a);
        let heat = self.hf.heat;
        let wash = self.wash(act, c.pal, t);
        let day = daylight(t);
        let slot = self.show.plan().slot(self.act);
        let solo = solo(act, age, slot) && !goodbye;

        self.summer_sky(fb, c, day);
        if act == Some(Act::Radio) && !goodbye {
            // two searchlights from behind the stage, sweeping the evening sky
            for (x, side) in [(70.0, -1.0), (314.0, 1.0)] {
                skybeam(fb, x, 110.0, x + side * 70.0 + 90.0 * (t * 0.4 + side).sin(), -20.0, 8.0, rgb(200, 255, 210), 0.3 + 0.3 * heat);
            }
        }
        lakeside(fb, t, day);
        campsite(fb, t, day);

        // ------------------------------------------------------------ the stage house
        for x in HOUSE.0..HOUSE.1 {
            for y in roof(x as f32) as i32..FLOOR_EDGE {
                fb.put(x, y, rgb(9, 9, 13));
            }
        }
        let lit = match act {
            None => 0.0,
            _ if goodbye => 0.5,
            _ => 0.25 + 0.75 * heat,
        };
        for y in 34..FLOOR_TOP {
            let k = (y - 34) as f32 / (FLOOR_TOP - 34) as f32;
            fb.hspan(OPENING.0, OPENING.1, y, mix(rgb(5, 4, 9), scale(wash, 0.42), lit * k * (0.75 + 0.25 * a.pulse)));
        }
        self.backdrop(fb, c, act, age, goodbye);
        rig(fb, day);
        self.backline(fb, c, wash, lit);

        // the floor: black boards, worn where the band stands
        for y in FLOOR_TOP..FLOOR_EDGE {
            let plank = if (y - FLOOR_TOP) % 5 == 0 { 34 } else { 25 };
            let col = mix(rgb(plank, plank - 2, plank), scale(wash, 0.5), 0.15 + 0.2 * lit);
            fb.hspan(HOUSE.0, HOUSE.1, y, col);
        }
        fb.fill_rect(RISER.0, RISER.1, RISER.2, RISER.3, rgb(22, 21, 26));
        fb.hspan(RISER.0, RISER.0 + RISER.2, RISER.1, scale(wash, 0.4 + 0.5 * lit));

        let m = self.marks(t, act, age, slot, solo);
        self.lamps(fb, c, act, &m, solo, goodbye);
        self.foursome(fb, c, act, &m, solo, goodbye);
        self.fire(fb, c, act, goodbye);
        self.smoke(fb, t, wash, lit);
        self.screens(fb, c, act, &m, solo, goodbye);
        self.blinders(fb, c, act, goodbye);

        // ------------------------------------------------------------ in front of the stage
        fb.fill_rect(HOUSE.0 - 14, FLOOR_EDGE, HOUSE.1 - HOUSE.0 + 28, 9, rgb(12, 12, 15));
        fb.hspan(HOUSE.0, HOUSE.1, FLOOR_EDGE, scale(wash, 0.35 + 0.4 * lit));
        // the security crew in the photo pit, in red shirts
        for i in 0..6 {
            let x = 88 + i * 41 + (noise(i as u32 + 5) * 14.0) as i32;
            fb.fill_rect(x - 2, FLOOR_EDGE + 4, 6, 6, rgb(150, 24, 28));
            fb.fill_rect(x, FLOOR_EDGE + 1, 2, 3, rgb(176, 130, 100));
            fb.hspan(x, x + 2, FLOOR_EDGE, rgb(40, 28, 20));
        }
        self.people(fb, c, act, wash, day, goodbye);

        // the lights go up: one big flash when the show starts, a small one on each new song
        if (DOORS..DOORS + 0.5).contains(&t) {
            fb.flash(0.8 * (1.0 - (t - DOORS) / 0.5));
        } else if act.is_some() && age < 0.25 && t > DOORS + 1.0 {
            fb.flash((0.25 - age) * 1.6);
        }
        m
    }

    /// The sky over Småland in July: sunset over the lake, then deep blue with a pale band left
    /// in the north, thin clouds lit from below, a few stars.
    fn summer_sky(&self, fb: &mut Fb, c: &Ctx, day: f32) {
        let top = mix(rgb(8, 16, 52), rgb(62, 108, 178), day);
        let low = mix(rgb(44, 78, 132), rgb(255, 186, 122), day);
        for y in 0..CROWD_TOP {
            let k = (y as f32 / HORIZON as f32).clamp(0.0, 1.0);
            let base = mix(top, low, k.powf(1.5));
            for x in 0..WI {
                // the sun went down over the lake, so it is brightest there
                let west = (1.0 - x as f32 / 300.0).max(0.0) * k * k;
                let mut col = mix(base, mix(rgb(120, 140, 170), rgb(255, 214, 150), day), 0.55 * west);
                // long thin clouds, drifting slowly
                let (u, v) = (x as f32 * 0.018 + c.t * 0.006, y as f32 * 0.13);
                let cloud = ((u + (v * 0.7).sin()).sin() * (u * 0.43 - v + 1.0).sin() - 0.45).max(0.0) * (1.0 - k * 0.5);
                col = mix(col, mix(rgb(40, 60, 100), rgb(255, 170, 150), day), cloud.min(0.6));
                fb.px[y as usize * W + x as usize] = col;
            }
        }
        for &(px, py, ph) in self.dots.iter().take(26) {
            let twinkle = 0.5 + 0.5 * (c.t * 1.7 + ph * 40.0).sin();
            add_px(fb, (px * W as f32) as i32, (py * 0.22) as i32, rgb(220, 230, 255), (0.55 - day).max(0.0) * twinkle);
        }
    }

    /// The backdrop: the star, in its own way for every kind of song.
    fn backdrop(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let (t, a) = (c.t, c.a);
        let heat = self.hf.heat;
        let Some(act) = act else { return };
        // hoisted up from behind the drums as the first song begins
        let up = if self.act == 0 { smoothstep((age - DOORS) / RISE) } else { 1.0 };
        let (cx, cy) = (STAR.0, STAR.1 + 62.0 * (1.0 - up));
        let red = scale(rgb(225, 24, 28), 0.5 + 0.3 * heat + 0.2 * a.pulse);
        if act == Act::Fists && !goodbye {
            // one on each side of the drums, mirrored, pushed up on the beat
            let y0 = cy as i32 - 14 - (4.0 * a.pulse * heat) as i32;
            for (x0, flip) in [(128, false), (222, true)] {
                glow(fb, x0 as f32 + 17.0, cy, 34.0, rgb(255, 30, 20), 0.12 + 0.2 * heat * a.pulse);
                for (j, row) in FIST.iter().enumerate() {
                    for (i, ch) in row.chars().enumerate() {
                        if ch == '#' {
                            let i = if flip { 16 - i as i32 } else { i as i32 };
                            fb.fill_rect(x0 + i * 2, y0 + j as i32 * 2, 2, 2, red);
                        }
                    }
                }
            }
            return;
        }
        let r = STAR_R * if act == Act::Freedom { 1.0 + 0.12 * heat * a.pulse } else { 1.0 };
        let reach = 48;
        for dy in -reach..=reach {
            let y = cy as i32 + dy;
            if !(34..FLOOR_TOP).contains(&y) {
                continue;
            }
            for dx in -reach * 2..=reach * 2 {
                let (fx, fy) = (dx as f32, dy as f32);
                let x = cx as i32 + dx;
                if !(OPENING.0..OPENING.1).contains(&x) {
                    continue;
                }
                if act == Act::Sun && !goodbye {
                    // a golden sun with rays that turn, instead of the star
                    let d = fx.hypot(fy);
                    if d < 17.0 {
                        fb.put(x, y, mix(rgb(255, 225, 110), rgb(255, 130, 30), d / 17.0));
                    } else if d < 46.0 && (fy.atan2(fx) * 16.0 / TAU + t * 0.25).rem_euclid(1.0) < 0.5 {
                        add_px(fb, x, y, rgb(255, 150, 40), (0.35 + 0.3 * heat * a.pulse) * (1.0 - (d - 17.0) / 29.0));
                    }
                    continue;
                }
                let inside = star(fx, fy, r);
                if inside > 0.0 {
                    let col = match act {
                        // the outline only, cold
                        Act::Brood if !goodbye => {
                            if inside < 1.5 { rgb(70, 100, 220) } else { rgb(10, 14, 44) }
                        }
                        // fills up from its feet as the song gets loud
                        Act::Build | Act::Freedom if !goodbye => {
                            let full = cy + r - 2.0 * r * ((heat - 0.1) / 0.75).clamp(0.0, 1.0) + (x as f32 * 0.35 + t * 5.0).sin();
                            if y as f32 > full { red } else if inside < 1.5 { scale(red, 0.7) } else { rgb(40, 8, 12) }
                        }
                        // on fire: licking upwards
                        Act::Burn if !goodbye => {
                            let lick = (x as f32 * 0.45 + (y as f32 * 0.22 + t * 7.0).sin() * 1.6).sin() * 0.5 + 0.5;
                            let hot = ((fy + r) / (2.0 * r) * 0.9 + lick * 0.45).clamp(0.0, 1.0);
                            mix(rgb(150, 16, 10), rgb(255, 205, 80), hot)
                        }
                        Act::Strobe if !goodbye => {
                            if c.beats.is_multiple_of(2) { mix(red, rgb(255, 250, 240), a.pulse) } else { red }
                        }
                        _ => red,
                    };
                    fb.put(x, y, col);
                } else if act == Act::Radio && !goodbye {
                    // rings going out from the star, one for every two beats
                    let ring = (fx.hypot(fy) / 17.0 - t / (2.0 * a.period)).rem_euclid(1.0);
                    if ring < 0.16 {
                        add_px(fb, x, y, rgb(70, 255, 100), (0.3 + 0.4 * heat) * (1.0 - fx.hypot(fy) / 108.0).max(0.0));
                    }
                }
            }
        }
        if act != Act::Brood && act != Act::Sun {
            glow(fb, cx, cy, 46.0, rgb(255, 40, 25), 0.06 + 0.16 * heat * a.pulse);
        }
    }

    /// The backline: two guitar stacks and two bass stacks, their little lamps on, the drums.
    fn backline(&self, fb: &mut Fb, c: &Ctx, wash: u32, lit: f32) {
        for (x0, tall) in [(94, 2), (110, 2), (260, 2), (276, 2)] {
            for b in 0..tall {
                let y0 = FLOOR_TOP + 2 - (b + 1) * 14;
                fb.fill_rect(x0, y0, 14, 13, mix(rgb(20, 19, 22), wash, 0.12 * lit));
                fb.hspan(x0, x0 + 14, y0, scale(wash, 0.25 + 0.35 * lit));
                for (dx, dy) in [(3, 3), (9, 3), (3, 8), (9, 8)] {
                    let r = if c.a.bass > 0.6 { 3 } else { 2 };
                    fb.fill_rect(x0 + dx, y0 + dy, r, r, rgb(44, 42, 48));
                }
            }
            // the head on top, with its lamp
            let y0 = FLOOR_TOP + 2 - tall * 14 - 5;
            fb.fill_rect(x0 + 1, y0, 12, 5, rgb(26, 25, 29));
            fb.hspan(x0 + 2, x0 + 12, y0 + 3, rgb(120, 110, 90));
            fb.put(x0 + 11, y0 + 1, rgb(255, 60, 40));
        }
    }

    /// Where the band is: the singer all over the front of the stage, the others around their
    /// marks, the guitarist out front for the solo.
    fn marks(&self, t: f32, act: Option<Act>, age: f32, slot: f32, solo: bool) -> Marks {
        let heat = self.hf.heat;
        let roam = smoothstep((self.show.plan().length - GOODBYE - t) / 3.0);
        let still = matches!(act, None | Some(Act::Brood));
        let wide = if still { 8.0 } else { 34.0 + 26.0 * (t * 0.05).sin().abs() };
        let sx = 192.0 + wide * ((t * 0.31).sin() + 0.25 * (t * 1.13).sin() * heat) * roam;
        let k = age / slot;
        // out to the front and back again
        let out = if solo { smoothstep((k - SOLO.0) * slot / 1.5) * smoothstep((SOLO.1 - k) * slot / 1.5) } else { 0.0 };
        let gx = GUITAR_X + 7.0 * (t * 0.23).sin() * roam * !still as u8 as f32;
        Marks {
            singer: (if solo { lerp(sx, 226.0, out) } else { sx }, 137.5 + 2.0 * (t * 0.37).sin() * roam),
            guitar: (lerp(gx, 172.0, out), lerp(MARK + 2.0 * (t * 0.31 + 1.0).sin() * roam, 139.0, out)),
            bass: (BASS_X + 9.0 * (t * 0.27 + 2.0).sin() * roam, MARK + 2.0 * (t * 0.22 + 2.6).sin() * roam),
        }
    }

    /// The lamps on the front truss and their beams.
    fn lamps(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, m: &Marks, solo: bool, goodbye: bool) {
        let (t, a) = (c.t, c.a);
        let heat = self.hf.heat;
        let flash = (0.35 + 0.65 * a.pulse) * (0.25 + 0.75 * heat);
        for i in 0..CANS {
            let x = 102.0 + i as f32 * 25.7;
            let fi = i as f32;
            let col = self.colour(act, c.pal, t, i);
            let (tx, ty, w, k) = match act {
                None => (0.0, 0.0, 0.0, 0.0),
                _ if goodbye => (x + (192.0 - x) * 0.3, 138.0, 14.0, 0.5),
                // one lamp on the singer, the rest barely there
                Some(Act::Brood) if i == 4 => (m.singer.0, m.singer.1, 12.0, 0.7),
                Some(Act::Brood) => (x, 134.0, 9.0, 0.12 + 0.25 * heat),
                _ if solo && (i == 2 || i == 3) => (m.guitar.0, m.guitar.1, 10.0, 0.8),
                // straight down, all together, on the beat
                Some(Act::Fists) => (x, 136.0, 10.0, flash * if heat > 0.6 || c.beats % 4 == 0 { 1.0 } else { 0.4 }),
                Some(Act::Strobe) => (x, 136.0, 12.0, if c.beats.is_multiple_of(2) { flash } else { 0.12 }),
                // crossing in pairs
                Some(Act::Build | Act::Radio) => (192.0 + (192.0 - x) * (t * 0.5).sin() + 14.0 * (t * 0.9 + fi).sin(), 135.0, 11.0, flash),
                Some(Act::Sun) => (x + (x - 192.0) * 0.35 * (t * 0.4).sin(), 135.0, 13.0, 0.6 * flash),
                _ => (192.0 + 100.0 * (t * 0.9 + fi * 0.8).sin(), 135.0, 11.0, flash),
            };
            fb.fill_rect(x as i32 - 2, TRUSSES[0].0 + 4, 5, 4, rgb(30, 30, 36));
            fb.fill_rect(x as i32 - 1, TRUSSES[0].0 + 7, 3, 2, scale(col, 0.3 + 0.7 * k.min(1.0)));
            beam(fb, x, TRUSSES[0].0 as f32 + 9.0, tx, ty, w, col, k * 1.15);
        }
    }

    /// The rows of round warm lamps on the trusses. They burn low all the time, and blast the
    /// crowd on the first beat of the bar when the band goes off.
    fn blinders(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, goodbye: bool) {
        let a = c.a;
        let heat = self.hf.heat;
        let off = matches!(act, None | Some(Act::Brood));
        let blast = if off || goodbye || heat < 0.6 || !c.beats.is_multiple_of(4) { 0.0 } else { a.pulse * (heat - 0.5) * 2.0 };
        let low = if off { 0.06 } else { 0.22 + 0.3 * heat };
        let k = low + (1.0 - low) * blast;
        let warm = rgb(255, 214, 140);
        for &(y, x0, x1) in &TRUSSES[1..] {
            for i in 0..8 {
                let x = x0 as f32 + 5.0 + i as f32 * ((x1 - x0 - 10) as f32 / 7.0);
                // round, with a hot middle
                let (x, y) = (x as i32, y + 5);
                fb.fill_rect(x - 1, y, 2, 4, scale(warm, k * 0.75));
                fb.fill_rect(x - 2, y + 1, 4, 2, scale(warm, k * 0.75));
                fb.fill_rect(x - 1, y + 1, 2, 2, scale(rgb(255, 240, 205), (k * 1.3).min(1.0)));
            }
            if blast > 0.05 {
                glow(fb, (x0 + x1) as f32 / 2.0, y as f32 + 6.0, 40.0, warm, 0.5 * blast);
            }
        }
        // the lamps on the towers at both sides, out over the crowd
        for x in [HOUSE.0 as f32 - 1.0, HOUSE.1 as f32] {
            for y in [38.0, 72.0, 106.0] {
                ellipse(fb, x, y, 2.0, 2.0, scale(warm, (k * 1.2).min(1.0)));
                if !off {
                    glow(fb, x, y, 9.0 + 12.0 * blast, warm, 0.25 * k + 0.5 * blast);
                }
            }
        }
        if blast > 0.0 {
            fb.flash(0.07 * blast);
        }
    }

    /// How wildly the band moves, 0 until it is quite loud.
    fn wild(&self) -> f32 {
        ((self.hf.heat - 0.45) / 0.4).clamp(0.0, 1.0)
    }

    /// How far off the floor a jump of `high` pixels on this beat is right now.
    fn hop(&self, c: &Ctx, high: f32) -> f32 {
        high * self.wild() * (std::f32::consts::PI * c.phase).sin()
    }

    /// The band. Everyone jumps when it goes off; in the bow all four come to the front.
    fn foursome(&mut self, fb: &mut Fb, c: &Ctx, act: Option<Act>, m: &Marks, solo: bool, goodbye: bool) {
        let (t, a) = (c.t, c.a);
        let heat = self.hf.heat;
        let k = match act {
            None => 0.15,
            Some(Act::Brood) => 0.5,
            _ => 0.72 + 0.13 * heat + 0.15 * a.pulse,
        };
        if goodbye {
            // the kit is empty: the drummer is at the front with the others
            self.kit(fb, a.pulse, 0.45);
            drum_head(fb, 0.45);
            self.bow(fb, t);
            return;
        }
        self.drums(fb, c, k);
        drum_head(fb, k);
        // a hop on every beat for the singer, on every other for the rest
        let wild = self.wild();
        let leap = self.hop(c, 1.0);
        let hop = |high: f32, on: bool| if on { -high * leap } else { 0.0 };
        let bang = (c.phase * TAU).sin() * 2.6 * wild;
        let even = c.beats.is_multiple_of(2);

        // the bass player, low and swaying, or banging his head
        let (x, feet) = (m.bass.0, m.bass.1 + hop(5.0, !even));
        let p = Pose { bob: 0.0, lean: bang + (t * 1.7).sin(), spread: 4.0, sit: false };
        let sh = body(fb, x, feet, &BASSIST, p, k);
        let (strum, fret) = guitar(fb, x, feet - 13.0, rgb(150, 80, 40), true, -0.3, k);
        let s = (t * TAU / (a.period * 0.5)).sin() * 1.5;
        arms(fb, sh, (fret, (strum.0, strum.1 + s)), &BASSIST, k);

        // the guitarist: the guitar held high, a black cap, spinning on the spot now and then
        let kk = if solo { 1.0 } else { k };
        let (x, feet) = (m.guitar.0, m.guitar.1 + hop(6.0, even && !solo));
        let p = Pose { bob: if solo { -a.pulse } else { 0.0 }, lean: if solo { (t * 2.2).sin() * 2.0 } else { bang * 0.7 }, spread: if solo { 5.0 } else { 3.5 }, sit: false };
        let sh = body(fb, x, feet, &GUITARIST, p, kk);
        let (strum, fret) = guitar(fb, x, feet - 17.0, rgb(120, 170, 215), false, if solo { 0.9 + 0.3 * (t * 3.0).sin() } else { 0.35 }, kk);
        let s = (t * TAU / (a.period * 0.5)).sin() * 2.0;
        arms(fb, sh, (fret, (strum.0, strum.1 + s)), &GUITARIST, kk);
        cap(fb, sh, p.lean, kk);
        if solo {
            glow(fb, x, feet - 18.0, 24.0, rgb(255, 240, 215), 0.3);
            if a.beat {
                self.spawn(strum.0, strum.1, 10, 50.0, rgb(255, 210, 120), 0);
            }
        }

        // the singer: the microphone in one hand, the other in the air
        let brood = act == Some(Act::Brood);
        let kk = if act.is_none() { 0.2 } else { k.max(0.85) };
        let (x, feet) = (m.singer.0, m.singer.1 + hop(SINGER_HOP, !solo));
        let p = if brood {
            Pose { bob: 0.0, lean: (t * 0.8).sin() * 2.0, spread: 3.0, sit: false }
        } else {
            Pose { bob: -a.pulse, lean: bang + (t * 0.9).sin(), spread: 3.5 + 1.5 * wild, sit: false }
        };
        let sh = body(fb, x, feet, &VOICE, p, kk);
        let (l, r) = sh;
        let mic = (r.0 - 2.0, r.1 - 2.0);
        let free = match (c.beats / 4) % 4 {
            _ if brood => (l.0 - 4.0, l.1 + 6.0 - 8.0 * (t * 0.4).sin().max(0.0)),
            // a fist up, and a pump on the beat
            _ if act == Some(Act::Fists) => (l.0 - 2.0, l.1 - 11.0 - 4.0 * a.pulse),
            0 => (l.0 - 3.0, l.1 - 11.0 - 3.0 * a.pulse),
            1 => (l.0 - 11.0, l.1 - 2.0 + 4.0 * a.pulse),
            2 => (l.0 - 8.0, l.1 - 8.0 + 6.0 * a.pulse),
            _ => (l.0 - 5.0, l.1 + 8.0),
        };
        dreads(fb, sh, p.lean, t, wild, c.phase, kk);
        arms(fb, sh, (free, mic), &VOICE, kk);
        fb.fill_rect(mic.0 as i32 - 1, mic.1 as i32 - 1, 2, 2, scale(rgb(90, 90, 98), kk));
        // the cable, trailing off to the side of the stage
        let (mut px, mut py) = (mic.0, mic.1 + 3.0);
        for i in 1..=8 {
            let u = i as f32 / 8.0;
            let (nx, ny) = (mic.0 + 26.0 * u, lerp(mic.1 + 3.0, FLOOR_EDGE as f32 - 2.0, (u * 1.6).min(1.0)) + (t * 3.0 + u * 6.0).sin() * (1.0 - u));
            line(fb, px, py, nx, ny, scale(rgb(34, 34, 38), kk));
            (px, py) = (nx, ny);
        }
        if brood {
            glow(fb, m.singer.0, feet - 18.0, 26.0, rgb(190, 205, 255), 0.35);
        }
    }

    /// The last bow: the four of them at the front, fists up, then bowing.
    fn bow(&self, fb: &mut Fb, t: f32) {
        let g = t - (self.show.plan().length - GOODBYE);
        let bow = smoothstep((g - 9.0) / 2.0) * (1.0 - smoothstep((g - 13.0) / 2.0));
        for (i, lk) in [&GUITARIST, &VOICE, &DRUMS, &BASSIST].into_iter().enumerate() {
            let x = 165.0 + i as f32 * 18.0;
            let p = Pose { bob: 0.0, lean: 4.0 * bow, spread: 3.0, sit: false };
            let sh = body(fb, x, 138.0, lk, p, 1.0);
            let (l, r) = sh;
            let up = 12.0 - 20.0 * bow + (t * 4.0 + i as f32).sin();
            if i == 1 {
                dreads(fb, sh, p.lean, t, 0.0, 0.0, 1.0);
            }
            arms(fb, sh, ((l.0 - 2.0, l.1 + 9.0), (r.0 + 2.0, r.1 - up)), lk, 1.0);
            if i == 0 {
                cap(fb, sh, p.lean, 1.0);
            }
        }
    }

    /// The pyro: fire in Bombtrack and Sleep Now in the Fire, and all of it at the end.
    fn fire(&mut self, fb: &mut Fb, c: &Ctx, act: Option<Act>, goodbye: bool) {
        let heat = self.hf.heat;
        let on = !goodbye && (act == Some(Act::Burn) || (act == Some(Act::Freedom) && heat > 0.9));
        if on && heat > 0.55 && c.a.beat && c.beats.is_multiple_of(4) {
            let outer = (c.beats / 4).is_multiple_of(2) || act == Some(Act::Freedom);
            for (i, f) in self.flames.iter_mut().enumerate() {
                if act == Some(Act::Freedom) || (i == 0 || i == 3) == outer {
                    *f = 0.75;
                }
            }
        }
        self.burn(fb, c.t, c.dt, FIRE);
        if goodbye && c.a.beat && c.beats.is_multiple_of(2) {
            // red and white paper over the crowd for the bow
            for _ in 0..14 {
                let (x, ph) = (self.rng.f() * W as f32, self.rng.f() * TAU);
                let col = if self.rng.below(2) == 0 { rgb(230, 30, 35) } else { rgb(245, 240, 230) };
                let vy = 20.0 + self.rng.f() * 14.0;
                self.bits.push(Bit { x, y: -2.0, vx: 0.0, vy, age: ph, life: 30.0, col, kind: 1 });
            }
        }
        self.particles(fb, c.dt);
    }

    /// Smoke rolling out over the edge of the stage roof and floor, lit by the lamps.
    fn smoke(&self, fb: &mut Fb, t: f32, wash: u32, lit: f32) {
        for i in 0..7 {
            let fi = i as f32;
            let x = 100.0 + (fi * 34.0 + t * (3.0 + fi * 0.4)).rem_euclid(190.0);
            let edge = ((x - 100.0) / 30.0).min((290.0 - x) / 30.0).clamp(0.0, 1.0);
            glow(fb, x, 122.0 + 5.0 * (t * 0.3 + fi).sin(), 24.0, mix(wash, rgb(200, 200, 210), 0.35), 0.13 * lit * edge);
        }
    }

    /// The video screens at the sides: the live pictures, filmed off the stage as it is drawn,
    /// twice as large. The artist's photo, when there is one, takes turns with them.
    fn screens(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, m: &Marks, solo: bool, goodbye: bool) {
        let (t, a) = (c.t, c.a);
        let shots = (t / 11.0) as usize;
        for (side, &x0) in SCREENS.iter().enumerate() {
            fb.fill_rect(x0 - 1, SCREEN_TOP - 1, SCREEN_W + 2, SCREEN_H + 2, rgb(30, 30, 36));
            let photo = c.image.filter(|_| act.is_some() && !goodbye && (shots + side) % 3 == 2);
            let (cx, feet) = match (side + shots) % 4 {
                // one of the four in the bow at a time
                _ if goodbye => (165.0 + 18.0 * ((shots + 2 * side) % 4) as f32, 138.0),
                _ if solo => m.guitar,
                2 if act == Some(Act::Brood) => m.singer,
                // the cameraman follows the jumps
                0 => (m.singer.0, m.singer.1 - self.hop(c, SINGER_HOP)),
                1 => m.guitar,
                2 => (192.0, 101.0),
                _ => m.bass,
            };
            let (w2, h2) = (SCREEN_W / 2, SCREEN_H / 2);
            let (sx, sy) = (cx as i32 - w2 / 2, feet as i32 - 38);
            // copied first: the screen must not film itself
            let mut shot = [0u32; (SCREEN_W / 2 * (SCREEN_H / 2)) as usize];
            for y in 0..h2 {
                for x in 0..w2 {
                    shot[(y * w2 + x) as usize] = fb.get((sx + x).clamp(0, WI - 1), (sy + y).clamp(0, HI - 1));
                }
            }
            for y in 0..SCREEN_H {
                for x in 0..SCREEN_W {
                    let col = match photo {
                        _ if act.is_none() => scale(rgb(120, 16, 18), 0.3 + 0.1 * (y as f32 * 0.3 - t * 2.0).sin()),
                        Some(img) => {
                            // the middle of the photo, as tall as the screen
                            let iy = (y * 256 / SCREEN_H) as usize;
                            let ix = (128 + (x - SCREEN_W / 2) * 256 / SCREEN_H) as usize;
                            img.px[iy * 256 + ix]
                        }
                        None => shot[((y / 2) * w2 + x / 2) as usize],
                    };
                    let k = (0.95 + 0.2 * a.pulse) * if y % 2 == 1 { 0.82 } else { 1.0 };
                    fb.put(x0 + x, SCREEN_TOP + y, add(scale(col, k), rgb(10, 9, 14)));
                }
            }
            if act.is_none() {
                // the year down the screens in the dark before the show
                for (i, ch) in "2009".chars().enumerate() {
                    let y = SCREEN_TOP + 7 + i as i32 * 12;
                    font::text(fb, ch.encode_utf8(&mut [0; 4]), x0 + SCREEN_W / 2 - 3, y, 1, true, rgb(255, 235, 220));
                }
            }
        }
    }

    /// Everyone in front of the stage: a sea of small heads up to the fence, flags, the circle
    /// pit, somebody carried over the hands, and the people closest to us.
    fn people(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, wash: u32, day: f32, goodbye: bool) {
        let (t, a) = (c.t, c.a);
        let heat = self.hf.heat;
        let dusk = mix(rgb(22, 30, 58), rgb(92, 74, 78), day);
        let lit = mix(scale(wash, 0.25 + 0.45 * heat + 0.2 * a.pulse * heat), dusk, 0.4);
        for y in CROWD_TOP + 1..HI {
            let k = (y - CROWD_TOP) as f32 / (HI - CROWD_TOP) as f32;
            fb.row(y, mix(scale(lit, 0.75), rgb(7, 6, 11), k.sqrt()));
        }
        // the fence
        fb.hspan(HOUSE.0 - 14, HOUSE.1 + 14, CROWD_TOP + 2, rgb(70, 70, 78));

        // thousands of them, all the way along the shore
        let jump = if matches!(act, None | Some(Act::Brood)) { 0.0 } else { heat };
        for row in 0..4 {
            for i in 0..110 {
                let n = row * 131 + i;
                let x = (i as f32 * 3.6 + noise(n) * 3.0) as i32 - 2;
                let hop = (jump * a.pulse * 3.0 * noise(n + 900)) as i32;
                let y = 150 + row as i32 * 4 - hop;
                let shade = noise(n + 300);
                let hair = if shade > 0.7 { rgb(205, 170, 110) } else if shade > 0.35 { rgb(110, 76, 54) } else { rgb(44, 36, 36) };
                let top = mix(rgb(16, 15, 22), scale(rainbow(noise(n + 600)), 0.4), 0.4);
                let light = mix(hair, lit, 0.55);
                fb.fill_rect(x - 1, y + 2, 4, 6, mix(top, lit, 0.18));
                fb.fill_rect(x, y, 2, 2, light);
                let hands = match act {
                    None | Some(Act::Brood) => noise(n + 77) > 0.94,
                    Some(Act::Fists) => noise(n + 77) < 0.35 + 0.5 * heat,
                    _ => noise(n + 77) < 0.12 + 0.4 * heat,
                };
                if hands || goodbye {
                    let arm = 3 + (2.0 * a.pulse) as i32;
                    fb.fill_rect(x + 2, y - arm, 1, arm + 1, scale(mix(rgb(220, 170, 135), lit, 0.5), 0.85));
                }
            }
        }
        flags(fb, t);

        let open = self.hf.pit;
        self.fans(fb, c, act, wash, goodbye, 0..1, 0.0);
        if open > 0.05 {
            self.circle_pit(fb, c, lit, open);
        }
        self.fans(fb, c, act, wash, goodbye, 1..2, 46.0 * open);
        if act.is_some() && act != Some(Act::Brood) && !goodbye {
            surfer(fb, t);
        }
        self.fans(fb, c, act, wash, goodbye, 2..4, 46.0 * open);
    }

    /// The circle pit: trampled dry grass, people running round, dust in the light.
    fn circle_pit(&self, fb: &mut Fb, c: &Ctx, lit: u32, open: f32) {
        ellipse(fb, PIT.0, PIT.1 + 3.0, 60.0 * open, 13.0 * open, mix(rgb(70, 56, 38), lit, 0.45));
        ellipse(fb, PIT.0, PIT.1 + 3.0, 34.0 * open, 6.0 * open, mix(rgb(96, 78, 52), lit, 0.4));
        // the ones behind first
        let mut who: Vec<(usize, f32, f32)> = (0..11).map(|i| (i, runner(i, self.hf.lap, open))).map(|(i, (x, y))| (i, x, y)).collect();
        who.sort_by(|p, q| p.2.total_cmp(&q.2));
        for (i, x, y) in who {
            let step = (self.hf.lap * 9.0 + i as f32 * 2.0).sin();
            let shirt = mix(scale(rainbow(noise(i as u32 + 12)), 0.5), rgb(30, 28, 34), 0.5);
            let skin = rgb(205, 155, 120);
            let dir = -(self.hf.lap + i as f32 * TAU / 11.0).sin().signum();
            let feet = y + 5.0;
            line(fb, x, feet - 6.0, x + step * 3.0, feet, rgb(24, 24, 34));
            line(fb, x, feet - 6.0, x - step * 3.0, feet, rgb(24, 24, 34));
            fb.fill_rect((x + dir) as i32 - 2, feet as i32 - 12, 4, 7, shirt);
            fb.fill_rect((x + dir * 2.0) as i32 - 1, feet as i32 - 15, 3, 3, skin);
            line(fb, x, feet - 11.0, x + dir * 4.0, feet - 12.0 - step * 3.0, skin);
        }
        for i in 0..5 {
            let ang = -self.hf.lap * 0.6 + i as f32 * 1.3;
            glow(fb, PIT.0 + ang.cos() * 44.0 * open, PIT.1 - 5.0 + ang.sin() * 5.0, 16.0, rgb(170, 140, 100), 0.1 * open * (0.6 + 0.4 * c.a.pulse));
        }
    }

    /// The words on the screen: the title before and into the first song, each song as it
    /// starts, the goodbye.
    fn hultsfred_texts(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, age: f32, goodbye: bool) {
        let t = c.t;
        if goodbye {
            let w = 7.0 * BYE[0].len() as f32 * 3.0;
            dancing_text(fb, BYE[0], (W as f32 - w) / 2.0, 10.0, 3.0, t, c.a, c.beats, &self.gold);
            let w = font::text_width(BYE[1], 2, true);
            font::text(fb, BYE[1], (WI - w) / 2, 40, 2, true, rgb(255, 255, 255));
            return;
        }
        let k = if act.is_none() { smoothstep(t / 1.5) } else if self.act == 0 { smoothstep((DOORS + 6.0 - age) / 2.0) } else { 0.0 };
        if k > 0.0 {
            for (i, s) in TITLE.iter().enumerate() {
                let sc = if i == 0 { 2 } else { 1 };
                let w = font::text_width(s, sc, true);
                let y = [6, 24, 34][i];
                for row in y - 2..y + font::GH * sc + 1 {
                    fb.hspan_blend((WI - w) / 2 - 4, (WI + w) / 2 + 4, row, rgb(0, 0, 0), 0.5 * k);
                }
                let col = if i == 0 { rgb(255, 70, 60) } else { rgb(255, 235, 220) };
                font::text(fb, s, (WI - w) / 2, y, sc, true, mix(fb.get(WI / 2, y), col, k));
            }
            return;
        }
        // the first song is named once the title is gone
        let since = if self.act == 0 { age - DOORS - 6.0 } else { age };
        let k = smoothstep(since / 1.0) * smoothstep((10.0 - since) / 1.5);
        if k <= 0.0 {
            return;
        }
        let s = song_caption(self.act);
        let w = font::text_width(&s, 1, true);
        for row in 6..8 + font::GH + 2 {
            fb.hspan_blend(6, 12 + w, row, rgb(0, 0, 0), 0.6 * k);
        }
        font::text(fb, &s, 9, 8, 1, true, scale(rgb(255, 225, 200), k));
    }
}

// ---------------------------------------------------------------- the place

/// Lake Hulingen on the left: the forest on the far shore, the water mirroring the sky, two
/// boats that came to listen, and the big tree on the beach.
fn lakeside(fb: &mut Fb, t: f32, day: f32) {
    let shore = mix(rgb(8, 16, 26), rgb(34, 48, 52), day);
    for x in 0..HOUSE.0 + 4 {
        let h = 3.0 + 2.0 * (x as f32 * 0.07).sin() + 1.5 * noise(x as u32 / 2 + 3);
        for y in HORIZON - h as i32..HORIZON {
            fb.put(x, y, shore);
        }
    }
    let deep = mix(rgb(10, 20, 46), rgb(70, 92, 130), day);
    for y in HORIZON..CROWD_TOP + 1 {
        for x in 0..HOUSE.0 + 4 {
            // the sky upside down, broken up by the ripples
            let d = y - HORIZON;
            let ripple = ((y as f32 * 1.3 - t * 1.6).sin() * 1.6 + (x as f32 * 0.3 + t).sin()) as i32;
            let sky = fb.get((x + ripple).clamp(0, WI - 1), (HORIZON - 9 - d * 2).max(0));
            let glint = noise(x as u32 / 3 + y as u32 * 97 + (t * 2.0) as u32 * 7) > 0.965;
            let col = mix(scale(sky, 0.85), deep, 0.35);
            fb.put(x, y, if glint { mix(col, rgb(255, 236, 200), 0.5) } else { col });
        }
    }
    for (i, (x0, y)) in [(30.0, 121), (44.0, 129)].into_iter().enumerate() {
        let x = (x0 + 5.0 * (t * 0.05 + i as f32 * 2.0).sin()) as i32;
        fb.hspan(x - 4, x + 5, y, rgb(30, 22, 24));
        fb.hspan(x - 3, x + 4, y + 1, rgb(22, 16, 20));
        fb.fill_rect(x - 1, y - 3, 2, 3, rgb(34, 28, 34));
        fb.put(x + 3, y - 2, rgb(255, 210, 120));
        glow(fb, x as f32 + 3.0, y as f32 - 2.0, 5.0, rgb(255, 180, 80), 0.5 * (1.0 - 0.6 * day));
    }
    // the beach and the tree
    for y in 140..CROWD_TOP + 1 {
        fb.hspan(0, HOUSE.0 + 4, y, mix(rgb(14, 16, 18), rgb(58, 56, 42), 0.3 + 0.7 * day));
    }
    let bark = mix(rgb(8, 8, 12), rgb(44, 36, 30), day);
    thick(fb, 13.0, 146.0, 13.0, 116.0, bark, 3);
    thick(fb, 13.0, 124.0, 5.0, 108.0, bark, 2);
    thick(fb, 14.0, 122.0, 22.0, 106.0, bark, 2);
    let (dark, light) = (mix(rgb(5, 10, 14), rgb(24, 44, 26), day), mix(rgb(10, 20, 22), rgb(62, 88, 44), day));
    // the crown: leaves in clumps, all the dark ones behind the light ones
    let clump = |i: u32, spread: f32| {
        let (ang, out) = (i as f32 * 2.4, (noise(i * 5 + 400) * 0.9 + 0.1).sqrt() * spread);
        (14.0 + ang.cos() * out * 19.0 + 0.7 * (t * 0.9 + ang).sin(), 98.0 + ang.sin() * out * 15.0)
    };
    for i in 0..34 {
        let (x, y) = clump(i, 1.0);
        ellipse(fb, x, y, 7.0, 5.5, dark);
    }
    for i in 0..60 {
        let (x, y) = clump(i + 50, 1.15);
        let r = 1.5 + 1.5 * noise(i * 7 + 1);
        ellipse(fb, x, y - 2.0, r, r * 0.6, light);
    }
}

/// The right side: spruces, tents with a light on in some of them, a string of bulbs.
fn campsite(fb: &mut Fb, t: f32, day: f32) {
    let far = mix(rgb(10, 20, 34), rgb(48, 62, 66), day);
    let near = mix(rgb(4, 9, 13), rgb(20, 36, 28), day);
    for (n, col, base, tall) in [(14u32, far, 128.0, 26.0), (11, near, 140.0, 38.0)] {
        for i in 0..n {
            let x = 326.0 + i as f32 * (64.0 / n as f32) + 4.0 * noise(i * 11 + n);
            let h = tall * (0.7 + 0.5 * noise(i * 17 + n * 3));
            for step in 0..4 {
                let s = step as f32;
                let (y, w) = (base - h + s * h * 0.22, 2.0 + s * 1.9);
                fb.tri([(x - w, y + h * 0.34), (x + w, y + h * 0.34), (x, y)], col, 1.0);
            }
        }
    }
    for y in 128..CROWD_TOP + 1 {
        fb.hspan(HOUSE.1 - 4, WI, y, mix(rgb(12, 15, 16), rgb(62, 60, 42), 0.25 + 0.75 * day));
    }
    let tents = [(344.0, 138.0, rgb(200, 70, 50)), (362.0, 135.0, rgb(60, 120, 190)), (379.0, 139.0, rgb(220, 170, 60)), (353.0, 145.0, rgb(70, 150, 90)), (372.0, 146.0, rgb(170, 80, 150))];
    for (i, &(x, y, col)) in tents.iter().enumerate() {
        let on = i % 2 == 0;
        let k = 0.35 + 0.35 * day + if on { 0.25 } else { 0.0 };
        fb.tri([(x - 8.0, y), (x + 8.0, y), (x, y - 8.0)], scale(col, k), 1.0);
        fb.tri([(x - 2.0, y), (x + 2.0, y), (x, y - 6.0)], if on { rgb(255, 215, 140) } else { scale(col, 0.25) }, 1.0);
        if on {
            glow(fb, x, y - 3.0, 10.0, rgb(255, 180, 90), 0.3 * (1.0 - 0.5 * day));
        }
    }
    for i in 0..9 {
        let u = i as f32 / 8.0;
        let (x, y) = (336.0 + u * 50.0, 120.0 + 7.0 * (u * 2.0 * std::f32::consts::PI).cos().abs() + 0.5 * (t + u * 5.0).sin());
        fb.put(x as i32, y as i32, rgb(255, 220, 140));
        glow(fb, x, y, 4.0, rgb(255, 190, 100), 0.4);
    }
}

/// The steel: the roof truss, the towers, the lamp trusses, and the speaker lines hanging on
/// both sides with the bass bins under them.
fn rig(fb: &mut Fb, day: f32) {
    let (bright, dim) = (mix(rgb(74, 78, 92), rgb(120, 116, 118), day), mix(rgb(44, 46, 56), rgb(72, 70, 74), day));
    for x in HOUSE.0..HOUSE.1 {
        let y = roof(x as f32) as i32;
        fb.put(x, y, bright);
        fb.put(x, y + 7, dim);
        let zig = (x - HOUSE.0) % 14;
        fb.put(x, y + if zig < 7 { zig } else { 14 - zig }, dim);
    }
    for x0 in [HOUSE.0, OPENING.0 - 3, OPENING.1, HOUSE.1 - 3] {
        for y in roof(x0 as f32) as i32 + 8..FLOOR_EDGE {
            fb.put(x0, y, bright);
            fb.put(x0 + 3, y, dim);
            let zig = y % 8;
            fb.put(x0 + if zig < 4 { zig } else { 7 - zig }, y, dim);
        }
    }
    for &(y, x0, x1) in &TRUSSES {
        fb.hspan(x0, x1, y, dim);
        fb.hspan(x0, x1, y + 3, dim);
        for x in (x0..x1).step_by(4) {
            fb.put(x, y + 1, dim);
            fb.put(x + 2, y + 2, dim);
        }
    }
    for x0 in [40, 336] {
        line(fb, x0 as f32 + 4.0, 22.0, x0 as f32 + 4.0, 36.0, dim);
        let toward = if x0 < 192 { HOUSE.0 } else { HOUSE.1 - 1 };
        line(fb, x0 as f32 + 4.0, 24.0, toward as f32, roof(toward as f32), bright);
        for b in 0..10 {
            // curving in under itself, the way they hang
            let dx = (b * b) / 30 * if x0 < 192 { 1 } else { -1 };
            fb.fill_rect(x0 + dx, 34 + b * 5, 9, 4, rgb(17, 17, 21));
            fb.hspan(x0 + dx, x0 + dx + 9, 34 + b * 5, rgb(48, 48, 56));
        }
        for b in 0..3 {
            fb.fill_rect(x0 - 2, 117 + b * 11, 14, 10, rgb(15, 15, 19));
            fb.hspan(x0 - 2, x0 + 12, 117 + b * 11, rgb(46, 46, 54));
            ellipse(fb, x0 as f32 + 5.0, 122.5 + b as f32 * 11.0, 3.5, 3.5, rgb(32, 32, 38));
        }
    }
}

// ---------------------------------------------------------------- small things

/// The singer's dreadlocks, flying when it goes off. `sh` is the shoulders (see `body`).
fn dreads(fb: &mut Fb, sh: Hands, lean: f32, t: f32, wild: f32, phase: f32, k: f32) {
    let hx = ((sh.0 .0 + sh.1 .0) / 2.0 + lean * 0.3).round();
    let top = (sh.0 .1 - 10.0).round();
    let (dark, light) = (scale(rgb(62, 40, 26), k), scale(rgb(104, 70, 44), k));
    // up and out as the singer comes down
    let fling = wild * (phase * TAU).sin().max(0.0);
    for i in 0..10 {
        let side = if i < 5 { -1.0 } else { 1.0 };
        let s = (i % 5) as f32 / 4.0; // 0 at the face .. 1 the outermost
        let (x0, y0) = (hx + side * (2.5 + s), top + 1.0);
        let sway = (t * 5.0 + i as f32 * 1.7).sin() * (0.5 + wild);
        let (x1, y1) = (hx + side * (3.5 + 2.0 * s + 7.0 * fling * s) + sway, top + 12.0 - 1.5 * s - 11.0 * fling * s);
        line(fb, x0, y0, x1, y1, if i % 2 == 0 { dark } else { light });
    }
    fb.fill_rect(hx as i32 - 3, top as i32 - 1, 7, 3, dark);
    fb.hspan(hx as i32 - 2, hx as i32 + 2, top as i32 - 1, light);
}

/// The guitarist's black cap, its peak to the right.
fn cap(fb: &mut Fb, sh: Hands, lean: f32, k: f32) {
    let hx = (sh.0 .0 + sh.1 .0) / 2.0 + lean * 0.3;
    let (x0, y0) = ((hx - 3.0).round() as i32, (sh.0 .1 - 10.5).round() as i32);
    let col = scale(rgb(46, 46, 54), k);
    fb.fill_rect(x0, y0, 7, 3, col);
    fb.fill_rect(x0 + 5, y0 + 2, 5, 1, scale(rgb(70, 70, 80), k));
}

/// The flags over the crowd: the Swedish one, a red one with a star, an orange one.
fn flags(fb: &mut Fb, t: f32) {
    for (i, (x, y, w, h)) in [(82, 128, 18, 11), (306, 126, 15, 10), (238, 136, 13, 9)].into_iter().enumerate() {
        let sway = (t * 0.7 + i as f32 * 2.0).sin() * 2.0;
        let (px, py) = (x as f32 + sway, y as f32);
        line(fb, x as f32, 164.0, px, py, rgb(60, 54, 50));
        for dx in 0..w {
            let u = dx as f32 / w as f32;
            let wave = (u * 6.0 - t * 5.0 + i as f32).sin();
            for dy in 0..h {
                let col = match i {
                    0 if (5..8).contains(&dx) || (4..7).contains(&dy) => rgb(250, 200, 20),
                    0 => rgb(10, 90, 165),
                    1 if star(dx as f32 - 7.0, dy as f32 - 4.5, 4.5) > 0.0 => rgb(250, 245, 235),
                    1 => rgb(200, 24, 28),
                    _ => rgb(235, 120, 30),
                };
                fb.put(px as i32 + 1 + dx, py as i32 + dy + (wave * u * 2.0).round() as i32, scale(col, 0.75 + 0.2 * wave));
            }
        }
    }
}

/// What somebody in the crowd looks like from behind in the evening light: hair and shirt.
/// `n` is the same number for the same person every frame.
pub(super) fn evening_look(n: u32, t: f32, wash: u32, pulse: f32) -> (u32, u32) {
    let hair = [rgb(206, 168, 104), rgb(150, 108, 66), rgb(92, 62, 44), rgb(48, 38, 36), rgb(176, 84, 46), rgb(60, 60, 72)][(noise(n) * 5.99) as usize];
    let shirt = [rgb(34, 34, 42), rgb(34, 34, 42), rgb(150, 150, 156), rgb(140, 36, 40), rgb(44, 70, 120), rgb(66, 92, 62), rgb(170, 130, 60)][(noise(n + 500) * 6.99) as usize];
    let dusk = mix(rgb(50, 66, 120), rgb(170, 140, 130), daylight(t));
    let shade = |c: u32, k: f32| {
        let lit = add(scale(dusk, 0.75), scale(wash, 0.3 * pulse));
        let ch = |s: u32| (((c >> s & 0xFF) * (lit >> s & 0xFF)) / 255) << s;
        scale(0xFF00_0000 | ch(0) | ch(8) | ch(16), k)
    };
    (shade(hair, 0.85), shade(shirt, 0.6))
}

/// Somebody carried over the crowd to the fence, every half minute.
fn surfer(fb: &mut Fb, t: f32) {
    const EVERY: f32 = 31.0;
    const RIDE: f32 = 13.0;
    let n = (t / EVERY) as u32;
    let u = (t - n as f32 * EVERY) / RIDE;
    if u >= 1.0 {
        return;
    }
    let from = if n.is_multiple_of(2) { 60.0 } else { 324.0 };
    let to = 150.0 + 84.0 * noise(n + 21);
    let (x, y) = (lerp(from, to, u), lerp(172.0, 150.0, u) + 1.5 * (t * 4.0).sin());
    let size = lerp(1.0, 0.65, u);
    let kick = (t * 6.0).sin() * 2.0;
    let skin = rgb(215, 165, 130);
    thick(fb, x - 6.0 * size, y, x + 4.0 * size, y, scale(rainbow(noise(n + 8)), 0.65), 3);
    thick(fb, x + 4.0 * size, y, x + 12.0 * size, y - kick, rgb(50, 60, 100), 2);
    ellipse(fb, x - 9.0 * size, y, 2.4, 2.2, skin);
    line(fb, x - 5.0 * size, y, x - 8.0 * size, y - 6.0 - kick, skin);
    line(fb, x - 3.0 * size, y, x + 1.0, y - 6.0 + kick, skin);
}
