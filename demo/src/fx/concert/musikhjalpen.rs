//! The stage of MUSIKHJÄLPEN LIVE (M on the page, `ufoscene.net/musikhjalpen`): a glass
//! studio in a snowy town square on a December night, for watching along with Musikhjälpen's
//! own broadcast. The page listens to the broadcast (a shared tab with P3 or SVT Play, or the
//! microphone by the radio), and the stage follows what it hears:
//!
//! - **Music**: a concert. The band plays on the riser in the glass house under coloured
//!   beams, and the crowd outside in the snow jumps on the beat, hands and phones in the air.
//!   The camera cuts between the band, the singer and the crowd on the beat.
//! - **Talk**: the hosts at the desk on the other side of the glass. Whoever speaks moves
//!   their mouth with the voice and gets a speech bubble; the lights go warm and steady, the
//!   band waits, the crowd sways and waves, their breath steaming in the cold. The camera
//!   stays on the hosts.
//!
//! What is talk and what is music comes from `Audio::talk` (the detector in `audio.rs`). With
//! no sound to hear (the autopilot) the show goes through talk and music on a clock of its
//! own, so it still looks alive, and a line says how to let it hear the broadcast.
//!
//! Everything is made up and drawn here: the glass house, the hosts and the bands are pixel
//! people, not portraits, and nothing imitates Musikhjälpen's own logo or graphics.

use super::camera::{film, View};
use super::unplugged::noise;
use super::*;

/// The glass house: its walls, roof and floor.
const HX0: i32 = 96;
const HX1: i32 = 288;
const ROOF: i32 = 48;
const FLOOR: i32 = 136;
/// Where the people inside stand.
const FEET: f32 = 133.0;
/// The steel posts between the glass panes, and the one crossbar above the heads.
const POSTS: [i32; 5] = [96, 144, 192, 240, 288];
const TRANSOM: i32 = 64;
/// The hosts' desk (left) and the riser the bands play on (right).
const DESK: (i32, i32, i32) = (102, 170, 119); // x0, x1, top
const HOSTS: [f32; 3] = [113.0, 130.0, 157.0];
const RISER: (i32, i32, i32) = (178, 284, 128); // x0, x1, top
const GUITAR_X: f32 = 204.0;
const SINGER_X: f32 = 226.0;
const KEYS_X: f32 = 262.0;
/// The lamps on the truss inside, over the riser.
const CANS: [f32; 6] = [184.0, 204.0, 222.0, 240.0, 258.0, 276.0];
/// The crowd outside: the feet of the back row, and how far apart the rows are.
const CROWD_Y: f32 = 156.0;
const ROW_GAP: f32 = 16.0;
/// The show's name stays up this long at the start.
const TITLE: f32 = 14.0;
/// Without sound: talk for this long at the start of every round of this length.
const AUTO_ROUND: f32 = 150.0;
const AUTO_TALK: f32 = 30.0;
/// Talk starts above this `Audio::talk` and ends below the other.
const TALK_ON: f32 = 0.6;
const TALK_OFF: f32 = 0.35;
/// The scrolling line on the roof.
const TICKER: &str = "SKÄNK EN SLANT PÅ MUSIKHJALPEN.SE   ·   ALLA KAN GÖRA NÅGOT   ·   TACK FÖR ATT NI STÅR HÄR I KYLAN   ·   ";

/// The hosts: a pink sweater, a Christmas jumper, and the guest of the hour.
const HOST_LOOKS: [Look; 3] = [
    Look { skin: 0xFF96_B6E2, hair: 0xFF50_8CB4, style: 2, top: 0xFF7E_00E6, legs: 0xFF6E_4632 },
    Look { skin: 0xFF7C_9CD0, hair: 0xFF10_1420, style: 0, top: 0xFF28_1EC8, legs: 0xFF2A_2424 },
    Look { skin: 0xFF8C_ACE0, hair: 0xFF20_40A0, style: 1, top: 0xFF3C_7828, legs: 0xFF2A_2424 },
];

/// The bands that come and play: singer, guitarist and keyboard player, a new one for every
/// set (after talk, or a new song from the page).
const BANDS: [[Look; 3]; 4] = [
    [
        Look { skin: 0xFF8C_ACE0, hair: 0xFF10_1420, style: 2, top: 0xFFF0_F0F0, legs: 0xFF20_1C1C },
        Look { skin: 0xFF9C_BAE6, hair: 0xFF16_1C28, style: 1, top: 0xFF28_1E1E, legs: 0xFF6E_4632 },
        Look { skin: 0xFF96_B4E2, hair: 0xFF50_8CB4, style: 3, top: 0xFFC8_6E3C, legs: 0xFF20_1C1C },
    ],
    [
        Look { skin: 0xFF6C_88B8, hair: 0xFF10_1010, style: 1, top: 0xFF00_C8FF, legs: 0xFF20_1C1C },
        Look { skin: 0xFF96_B6E2, hair: 0xFF20_40A0, style: 2, top: 0xFF50_3C3C, legs: 0xFF6E_4632 },
        Look { skin: 0xFF8C_ACE0, hair: 0xFF10_1420, style: 0, top: 0xFF7E_00E6, legs: 0xFF20_1C1C },
    ],
    [
        Look { skin: 0xFF98_B8E4, hair: 0xFF60_A0D0, style: 2, top: 0xFF7E_00E6, legs: 0xFF20_1C1C },
        Look { skin: 0xFF7C_9CD0, hair: 0xFF10_1420, style: 3, top: 0xFF20_1C1C, legs: 0xFF3C_2828 },
        Look { skin: 0xFF96_B4E2, hair: 0xFF32_5478, style: 1, top: 0xFFF0_F0F0, legs: 0xFF6E_4632 },
    ],
    [
        Look { skin: 0xFF8C_ACE0, hair: 0xFF32_5478, style: 0, top: 0xFF28_1EC8, legs: 0xFF20_1C1C },
        Look { skin: 0xFF96_B6E2, hair: 0xFF10_1420, style: 2, top: 0xFF3C_7828, legs: 0xFF20_1C1C },
        Look { skin: 0xFF6C_88B8, hair: 0xFF10_1010, style: 0, top: 0xFFE6_B43C, legs: 0xFF6E_4632 },
    ],
];

/// The washes inside while the music plays, one per set: pink, cyan, violet, amber.
const WASHES: [(u8, u8, u8); 4] = [(230, 0, 126), (0, 200, 255), (150, 60, 255), (255, 170, 30)];

/// Winter jackets and bobble hats in the crowd.
const JACKETS: [(u8, u8, u8); 8] = [(30, 34, 60), (120, 24, 30), (24, 60, 40), (60, 60, 66), (180, 120, 40), (20, 20, 24), (40, 80, 140), (230, 0, 126)];
const HATS: [(u8, u8, u8); 6] = [(230, 40, 40), (240, 240, 240), (230, 0, 126), (40, 120, 230), (250, 200, 40), (40, 160, 90)];

/// Talk or music, as the stage shows it.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(super) enum Mode {
    Music,
    Talk,
}

/// What the stage remembers from frame to frame.
#[derive(Default)]
pub(super) struct State {
    /// The detector's talk, with some hysteresis.
    talking: bool,
    /// 0 music … 1 talk, eased so the lights and the camera change smoothly.
    blend: f32,
    /// When the last change between talk and music happened.
    since: f32,
    /// Sets played so far: every return to the music brings the next band.
    sets: usize,
    /// The host who speaks, and until when.
    speaker: usize,
    speak_until: f32,
}

impl State {
    pub(super) fn mode(&self) -> Mode {
        if self.talking { Mode::Talk } else { Mode::Music }
    }

    /// Follow the sound: the detector when there is live sound, the show's own clock on the
    /// autopilot. A pause (`quiet`) keeps what was on.
    pub(super) fn update(&mut self, t: f32, dt: f32, autopilot: bool, quiet: bool, talk: f32) {
        let was = self.talking;
        if autopilot {
            self.talking = (t - DOORS).rem_euclid(AUTO_ROUND) < AUTO_TALK;
        } else if !quiet {
            if talk > TALK_ON {
                self.talking = true;
            } else if talk < TALK_OFF {
                self.talking = false;
            }
        }
        if was != self.talking {
            self.since = t;
            if !self.talking {
                self.sets += 1;
            }
        }
        let want = if self.talking { 1.0 } else { 0.0 };
        self.blend += (want - self.blend) * (1.0 - (-dt * 2.5).exp());
        if t >= self.speak_until {
            self.speaker = (self.speaker + 1 + (noise(t as u32) * 2.0) as usize) % HOSTS.len();
            self.speak_until = t + 3.0 + noise(t as u32 + 77) * 5.0;
        }
    }
}

/// What the camera shows: the whole square, or a closer shot of (x, y) at a zoom.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(super) enum Shot {
    Wide,
    Medium(f32, f32, f32),
}

impl Concert {
    pub(super) fn musikhjalpen(&mut self, fb: &mut Fb, c: &Ctx) {
        let t = c.t;
        self.mh.update(t, c.dt, c.a.autopilot, c.a.quiet, c.a.talk);
        let plan = self.show.plan();
        let goodbye = t > plan.length - GOODBYE;
        let (shot, s) = self.mh_shot(c, goodbye);
        let mut stage = std::mem::replace(&mut self.stage, Fb { px: Vec::new() });
        self.square(&mut stage, c, goodbye);
        let view = match shot {
            Shot::Wide => View { x: W as f32 / 2.0, y: H as f32 / 2.0, zoom: 1.0, roll: 0.0 },
            Shot::Medium(x, y, z) => View { x: x + 3.0 * (s - 0.5), y, zoom: z * (1.0 + 0.05 * s), roll: 0.0 },
        };
        film(&stage, fb, view.fit());
        self.stage = stage;
        self.mh_texts(fb, c, goodbye);
    }

    /// The band that plays now.
    fn band(&self) -> &'static [Look; 3] {
        &BANDS[(self.mh.sets + self.act) % BANDS.len()]
    }

    /// The director. Music: the band, the singer and the crowd, cutting every eight beats.
    /// Talk: the hosts, the one who speaks up close, now and then the crowd listening. Every
    /// change between them opens on the whole square. Also returns how far into the shot it
    /// is (0..1), for the slow push-in.
    pub(super) fn mh_shot(&self, c: &Ctx, goodbye: bool) -> (Shot, f32) {
        let t = c.t;
        let age = t - self.mh.since;
        if goodbye || t < TITLE || age < 3.0 {
            return (Shot::Wide, 0.0);
        }
        match self.mh.mode() {
            Mode::Talk => {
                const LEN: f32 = 5.0;
                let n = ((age - 3.0) / LEN) as usize;
                let s = (age - 3.0) / LEN - n as f32;
                let who = HOSTS[self.mh.speaker];
                let cycle = [
                    Shot::Medium(136.0, 104.0, 2.4),
                    Shot::Medium(who, 104.0, 3.6),
                    Shot::Medium(192.0, 96.0, 1.6),
                    Shot::Medium(who, 104.0, 3.6),
                    Shot::Medium(140.0, 168.0, 2.0),
                    Shot::Medium(136.0, 104.0, 2.4),
                ];
                (cycle[n % cycle.len()], s)
            }
            Mode::Music => {
                let n = (c.beats / 8) as usize;
                let s = ((c.beats % 8) as f32 + c.phase) / 8.0;
                let cycle = [
                    Shot::Medium(232.0, 106.0, 2.4),
                    Shot::Medium(192.0, 170.0, 1.7),
                    Shot::Medium(SINGER_X + 2.0, 106.0, 3.6),
                    Shot::Wide,
                    Shot::Medium(GUITAR_X, 110.0, 3.2),
                    Shot::Medium(250.0, 172.0, 2.2),
                    Shot::Medium(192.0, 94.0, 1.6),
                    Shot::Medium(KEYS_X, 110.0, 3.0),
                ];
                (cycle[(n + self.mh.sets) % cycle.len()], s)
            }
        }
    }

    /// The colour inside the glass house: the set's wash with the music, warm white for talk.
    fn mh_wash(&self, c: &Ctx) -> u32 {
        let (r, g, b) = WASHES[(self.mh.sets + self.act) % WASHES.len()];
        let music = mix(rgb(r, g, b), rgb(255, 255, 255), 0.25 * c.a.pulse);
        mix(music, rgb(255, 226, 180), self.mh.blend)
    }

    /// The whole square, drawn for the camera.
    fn square(&self, fb: &mut Fb, c: &Ctx, goodbye: bool) {
        let t = c.t;
        let music = 1.0 - self.mh.blend;
        let wash = self.mh_wash(c);

        // the night sky and a few stars
        for y in 0..FLOOR {
            let v = y as f32 / FLOOR as f32;
            fb.row(y, mix(rgb(4, 6, 22), rgb(26, 30, 62), v));
        }
        for i in 0..40u32 {
            let (x, y) = ((noise(i * 3) * W as f32) as i32, (noise(i * 3 + 1) * 70.0) as i32);
            let k = 0.4 + 0.4 * (t * 1.5 + i as f32).sin().abs();
            fb.put(x, y, scale(rgb(220, 225, 255), k));
        }
        self.houses(fb, t);
        self.tree(fb, c);

        // the snow on the square, lit by the glass house
        for y in FLOOR..HI {
            let d = (y - FLOOR) as f32 / (HI - FLOOR) as f32;
            let base = mix(rgb(70, 78, 110), rgb(150, 156, 186), d);
            for x in 0..WI {
                let n = noise((x * 7 + y * 389) as u32);
                fb.px[y as usize * W + x as usize] = scale(base, 0.9 + 0.12 * n);
            }
        }
        glow(fb, 192.0, FLOOR as f32 + 4.0, 130.0, wash, 0.22 + 0.12 * music * c.a.pulse);

        self.glass_house(fb, c, wash, goodbye);
        self.lights_string(fb, c);
        self.mh_crowd(fb, c, wash, goodbye);
        snow(fb, t);
    }

    /// Old town houses round the square, windows lit, snow on the roofs.
    fn houses(&self, fb: &mut Fb, t: f32) {
        let mut x = -6;
        let mut i = 0u32;
        while x < WI {
            let w = 26 + (noise(i * 5) * 16.0) as i32;
            let top = 58 + (noise(i * 5 + 1) * 40.0) as i32;
            let wall = mix(rgb(22, 20, 34), rgb(46, 36, 44), noise(i * 5 + 2));
            fb.fill_rect(x, top, w - 1, FLOOR - top, wall);
            // the gable, and the snow on it
            for r in 0..6 {
                fb.hspan(x + r, x + w - 1 - r, top - r, wall);
            }
            fb.hspan(x + 4, x + w - 5, top - 6, rgb(210, 215, 235));
            fb.hspan(x, x + w - 1, top, rgb(190, 196, 220));
            for wy in (top + 6..FLOOR - 8).step_by(11) {
                for wx in (x + 4..x + w - 6).step_by(9) {
                    let n = noise((wx * 13 + wy * 7) as u32 + i);
                    let lit = n > 0.35;
                    let col = if lit { mix(rgb(255, 190, 90), rgb(255, 230, 160), n) } else { rgb(14, 14, 26) };
                    fb.fill_rect(wx, wy, 4, 6, col);
                    // a candlestick in the window, as in December
                    if lit && n > 0.85 {
                        let k = 0.7 + 0.3 * (t * 3.0 + n * 9.0).sin();
                        fb.put(wx + 1, wy + 4, scale(rgb(255, 250, 220), k));
                        fb.put(wx + 2, wy + 4, scale(rgb(255, 250, 220), k));
                    }
                }
            }
            x += w;
            i += 1;
        }
    }

    /// The Christmas tree on the square, its lights twinkling (chasing on the beat).
    fn tree(&self, fb: &mut Fb, c: &Ctx) {
        let (tx, base) = (50.0, FLOOR as f32 + 6.0);
        fb.fill_rect(tx as i32 - 2, base as i32 - 6, 5, 6, rgb(50, 30, 20));
        for tier in 0..4 {
            let top = base - 18.0 - tier as f32 * 13.0;
            let half = 22.0 - tier as f32 * 4.5;
            fb.tri([(tx, top - 8.0), (tx - half, top + 10.0), (tx + half, top + 10.0)], rgb(18, 70, 40), 1.0);
        }
        let music = 1.0 - self.mh.blend;
        for i in 0..28u32 {
            let v = noise(i * 11);
            let y = base - 12.0 - v * 52.0;
            let half = 4.0 + (base - y) * -0.33 + 22.0;
            let x = tx + (noise(i * 11 + 1) - 0.5) * 2.0 * half.max(3.0) * 0.8;
            let chase = ((c.beats + i) % 4 == 0) as u8 as f32 * music;
            let k = 0.5 + 0.4 * (c.t * 2.0 + i as f32).sin().abs() + 0.5 * chase;
            let col = [rgb(255, 60, 60), rgb(255, 210, 80), rgb(80, 160, 255), rgb(255, 255, 255)][i as usize % 4];
            fb.put(x as i32, y as i32, scale(col, k.min(1.0)));
        }
        // the star
        let sy = base - 74.0;
        glow(fb, tx, sy, 7.0, rgb(255, 220, 120), 0.6);
        fb.fill_rect(tx as i32 - 1, sy as i32 - 1, 3, 3, rgb(255, 240, 160));
    }

    /// Strings of lights from the glass house's roof out to the houses.
    fn lights_string(&self, fb: &mut Fb, c: &Ctx) {
        let music = 1.0 - self.mh.blend;
        for (x0, x1) in [(HX0 as f32, 0.0), (HX1 as f32, W as f32)] {
            let n = 26;
            for i in 0..=n {
                let s = i as f32 / n as f32;
                let x = x0 + (x1 - x0) * s;
                let y = ROOF as f32 - 6.0 + 22.0 * s - 14.0 * (s * std::f32::consts::PI).sin() * 0.6;
                fb.put(x as i32, y as i32, rgb(30, 30, 30));
                if i % 2 == 0 {
                    let col = [rgb(255, 80, 80), rgb(255, 220, 90), rgb(90, 220, 140), rgb(120, 160, 255)][(i / 2) % 4];
                    let on = if music > 0.5 { (c.beats as usize + i / 2) % 3 != 0 } else { true };
                    let k = if on { 0.9 } else { 0.25 };
                    fb.put(x as i32, y as i32 + 1, scale(col, k));
                    add_px(fb, x as i32, y as i32 + 2, col, 0.3 * k);
                }
            }
        }
    }

    /// The glass house: the studio inside, the glass and its steel, the roof and its sign.
    fn glass_house(&self, fb: &mut Fb, c: &Ctx, wash: u32, goodbye: bool) {
        let t = c.t;
        let music = 1.0 - self.mh.blend;
        let (x0, x1) = (HX0, HX1);
        // the back wall, in the wash
        for y in ROOF..FLOOR {
            let v = (y - ROOF) as f32 / (FLOOR - ROOF) as f32;
            fb.hspan(x0, x1, y, mix(rgb(30, 24, 40), scale(wash, 0.55), 0.35 + 0.25 * v));
        }
        // a big neon heart on the wall behind the hosts
        heart(fb, 136.0, 82.0, 1.0 + 0.1 * self.mh.blend, scale(rgb(255, 40, 150), 0.8 + 0.2 * c.a.pulse * music));
        glow(fb, 136.0, 84.0, 22.0, rgb(255, 40, 150), 0.25);
        // the screen behind the band: the music in bars, or the hosts' faces in talk
        let (sx, sy, sw, sh) = (198, 70, 64, 34);
        fb.fill_rect(sx - 1, sy - 1, sw + 2, sh + 2, rgb(10, 10, 14));
        for b in 0..16 {
            let lo = 2 + b * 6;
            let v = c.a.bins[lo..lo + 6].iter().map(|&v| v as f32).sum::<f32>() / (6.0 * 255.0);
            let v = if c.a.autopilot { 0.3 + 0.5 * c.a.pulse * (0.6 + 0.4 * (b as f32 * 0.7 + t * 3.0).sin()) } else { v };
            let h = (v * sh as f32 * 0.9 * music) as i32;
            fb.fill_rect(sx + 1 + b as i32 * 4, sy + sh - h, 3, h, scale(wash, 0.9));
        }
        if self.mh.blend > 0.3 {
            let k = smoothstep((self.mh.blend - 0.3) / 0.5);
            let s = "I STUDION";
            let w = font::text_width(s, 1, true);
            font::text(fb, s, sx + (sw - w) / 2, sy + 13, 1, true, scale(rgb(255, 230, 200), k));
        }

        // the floor inside
        fb.fill_rect(x0, FLOOR - 3, x1 - x0, 3, rgb(150, 120, 90));

        // the band on the riser
        self.mh_band(fb, c, goodbye);
        // the hosts behind the desk
        self.mh_hosts(fb, c, goodbye);

        // the truss and its lamps; beams on the band while it plays
        fb.fill_rect(178, TRANSOM - 6, 106, 2, rgb(90, 90, 100));
        for (i, &x) in CANS.iter().enumerate() {
            fb.fill_rect(x as i32 - 1, TRANSOM - 4, 3, 3, rgb(30, 30, 34));
            let swing = 14.0 * (t * 0.8 + i as f32 * 1.1).sin();
            let col = if i % 2 == 0 { wash } else { mix(wash, rgb(255, 255, 255), 0.5) };
            beam(fb, x, TRANSOM as f32 - 2.0, x + swing, FEET - 4.0, 7.0, col, 0.45 * music * (0.6 + 0.4 * c.a.pulse));
        }
        // the talk light: soft and warm over the desk
        glow(fb, 136.0, 100.0, 50.0, rgb(255, 220, 170), 0.18 * self.mh.blend);

        // the glass: a cold tint, reflections sliding across, mist at the bottom
        for y in ROOF..FLOOR {
            for x in x0..x1 {
                let stripe = ((x + y / 2 + (t * 6.0) as i32).rem_euclid(70)) < 5;
                add_px(fb, x, y, rgb(70, 90, 120), if stripe { 0.14 } else { 0.05 });
            }
            if y > FLOOR - 12 {
                fb.hspan_blend(x0, x1, y, rgb(200, 210, 230), 0.03 * (y - (FLOOR - 12)) as f32);
            }
        }
        // the beat flashes on the glass
        if music > 0.5 && c.a.pulse > 0.6 {
            for y in ROOF..FLOOR {
                fb.hspan_blend(x0, x1, y, wash, 0.08 * c.a.pulse);
            }
        }
        // the steel
        let steel = rgb(60, 64, 74);
        for x in POSTS {
            fb.fill_rect(x - 1, ROOF, 3, FLOOR - ROOF, steel);
        }
        fb.fill_rect(x0, TRANSOM, x1 - x0, 2, steel);
        // the plinth, with snow drifted against it
        fb.fill_rect(x0 - 2, FLOOR, x1 - x0 + 5, 4, rgb(50, 50, 58));
        for x in x0 - 4..x1 + 6 {
            let h = 2 + (noise(x as u32 * 3) * 3.0) as i32;
            fb.fill_rect(x, FLOOR + 4 - h, 1, h, rgb(200, 206, 228));
        }

        // the roof, the snow on it, the ticker along its edge
        fb.fill_rect(x0 - 4, ROOF - 9, x1 - x0 + 9, 9, rgb(36, 36, 44));
        for x in x0 - 4..x1 + 5 {
            let h = 2 + (noise(x as u32 * 5 + 1) * 3.0) as i32;
            fb.fill_rect(x, ROOF - 9 - h, 1, h, rgb(220, 226, 244));
        }
        self.ticker(fb, t, x0, x1, ROOF - 8);
        // the sign on the roof, and the red light that says it is on the air
        let name = "MUSIKHJÄLPEN";
        let w = font::text_width(name, 1, true);
        let (nx, ny) = (192 - w / 2, ROOF - 26);
        fb.fill_rect(nx - 5, ny - 3, w + 10, 13, rgb(14, 10, 18));
        fb.fill_rect(nx - 4, ny + 10, 2, 4, rgb(60, 60, 70));
        fb.fill_rect(nx + w + 2, ny + 10, 2, 4, rgb(60, 60, 70));
        glow(fb, 192.0, ny as f32 + 3.0, 46.0, rgb(255, 40, 150), 0.12);
        font::text(fb, name, nx, ny, 1, true, rgb(255, 90, 180));
        let lamp = 0.7 + 0.3 * (t * 2.0).sin().abs();
        fb.fill_rect(HX1 - 22, ny - 1, 18, 9, rgb(14, 10, 18));
        font::text(fb, "LIVE", HX1 - 21, ny, 1, false, scale(rgb(255, 50, 50), lamp));
        glow(fb, (HX1 - 13) as f32, ny as f32 + 3.0, 12.0, rgb(255, 40, 40), 0.25 * lamp);
    }

    /// The scrolling line along the roof's edge.
    fn ticker(&self, fb: &mut Fb, t: f32, x0: i32, x1: i32, y: i32) {
        fb.fill_rect(x0, y, x1 - x0, 8, rgb(6, 6, 10));
        let adv = font::advance(true);
        let total = TICKER.chars().count() as i32 * adv;
        let off = (t * 22.0) as i32 % total;
        for (i, ch) in TICKER.chars().cycle().take(((x1 - x0) / adv + 2) as usize + TICKER.chars().count()).enumerate() {
            let x = x0 + i as i32 * adv - off;
            if x < x0 - adv {
                continue;
            }
            if x > x1 {
                break;
            }
            let mut b = [0u8; 4];
            font::text(fb, ch.encode_utf8(&mut b), x, y, 1, true, rgb(255, 120, 200));
        }
        // the text runs only on the strip
        fb.fill_rect(x0 - 8, y, 8, 8, rgb(36, 36, 44));
        fb.fill_rect(x1, y, 8, 8, rgb(36, 36, 44));
    }

    /// The band on the riser: playing with the music, waiting while the hosts talk.
    fn mh_band(&self, fb: &mut Fb, c: &Ctx, goodbye: bool) {
        let t = c.t;
        let music = 1.0 - self.mh.blend;
        let playing = music > 0.5 && !goodbye;
        let [singer, guitarist, keys] = self.band();
        let (rx0, rx1, rtop) = RISER;
        fb.fill_rect(rx0, rtop, rx1 - rx0, FLOOR - 3 - rtop, rgb(26, 24, 30));
        fb.hspan(rx0, rx1, rtop, rgb(80, 76, 90));
        let feet = rtop as f32;
        let k = 0.55 + 0.45 * music;
        let bob = if playing { -1.5 * (1.0 - c.phase).powi(2) } else { 0.0 };

        // the guitarist
        let lean = if playing { 0.8 * (t * 2.0).sin() } else { 0.0 };
        let sh = body(fb, GUITAR_X, feet, guitarist, Pose { bob, lean, spread: 2.5, sit: false }, k);
        let hip = feet - 14.0 + bob;
        let (strum, fret) = guitar(fb, GUITAR_X, hip, rgb(200, 30, 40), false, if playing { 0.3 * c.a.pulse } else { 0.0 }, k);
        let strum = (strum.0, strum.1 + if playing { 2.0 * (t * 14.0).sin() } else { 0.0 });
        arms(fb, sh, (fret, strum), guitarist, k);

        // the keyboard player behind the keys
        let sh = body(fb, KEYS_X, feet, keys, Pose { bob: bob * 0.5, lean: 0.0, spread: 2.0, sit: false }, k);
        let ky = feet - 20.0;
        fb.fill_rect(KEYS_X as i32 - 11, ky as i32, 22, 3, scale(rgb(20, 20, 24), k));
        fb.hspan(KEYS_X as i32 - 10, KEYS_X as i32 + 10, ky as i32, scale(rgb(230, 230, 230), k));
        for x in [-9, 9] {
            thick(fb, KEYS_X + x as f32, ky + 3.0, KEYS_X + x as f32 * 0.6, feet - 1.0, scale(rgb(50, 50, 56), k), 1);
        }
        let run = |sp: f32, ph: f32| if playing { 4.0 * (t * sp + ph).sin() } else { 0.0 };
        arms(fb, sh, ((KEYS_X - 5.0 + run(2.1, 0.0), ky - 1.0), (KEYS_X + 3.0 + run(2.7, 1.0), ky - 1.0)), keys, k);

        // the singer at the microphone stand
        let lean = if playing { 1.2 * (t * TAU / (c.a.period * 4.0)).sin() } else { 0.0 };
        let sh = body(fb, SINGER_X, feet, singer, Pose { bob, lean, spread: 2.0, sit: false }, k);
        let (mx, my) = (SINGER_X + 6.0, feet - 30.0);
        line(fb, SINGER_X + 7.0, feet - 1.0, mx, my, scale(rgb(80, 80, 90), k));
        fb.fill_rect(SINGER_X as i32 + 4, feet as i32 - 1, 7, 1, scale(rgb(80, 80, 90), k));
        fb.fill_rect(mx as i32 - 1, my as i32 - 1, 2, 2, scale(rgb(30, 30, 30), k));
        let free = if playing && c.beats % 8 >= 4 {
            (SINGER_X - 7.0, feet - 38.0 - 2.0 * c.a.pulse) // the hand in the air
        } else {
            (SINGER_X - 5.0, feet - 18.0)
        };
        arms(fb, sh, (free, (mx - 1.0, my + 1.0)), singer, k);
        if playing {
            let x0 = (SINGER_X + lean * 1.3 - 2.5).round() as i32;
            let y0 = (feet - 34.0 + bob).round() as i32;
            if c.a.mid > 0.45 || (c.a.autopilot && (t * 7.0).sin() > 0.0) {
                fb.fill_rect(x0 + 2, y0 + 5, 2, 1, scale(rgb(60, 20, 20), k));
            }
        }
    }

    /// The hosts behind the desk, with headphones and microphones; the one who speaks moves
    /// their mouth with the voice and gets a speech bubble.
    fn mh_hosts(&self, fb: &mut Fb, c: &Ctx, goodbye: bool) {
        let t = c.t;
        let talk = self.mh.blend;
        let (dx0, dx1, top) = DESK;
        // the voice, syllable by syllable: the voice band live, a made-up chatter on autopilot
        let voice = if c.a.autopilot { ((t * 9.0).sin() > 0.1 && (t * 1.7).sin() > -0.5) as u8 as f32 } else { ((c.a.mid - 0.4) * 4.0).clamp(0.0, 1.0) };
        for (i, (&x, lk)) in HOSTS.iter().zip(&HOST_LOOKS).enumerate() {
            let speaking = talk > 0.5 && i == self.mh.speaker && !goodbye;
            // the hosts lean in to talk; with the music on they nod along
            let lean = if speaking { 1.0 + 0.6 * voice } else if talk < 0.5 { 0.6 * (t * TAU / (c.a.period * 2.0) + i as f32).sin() } else { 0.3 * (t * 0.5 + i as f32).sin() };
            let lean = if i == 2 { -lean } else { lean };
            let feet = FEET;
            let sh = body(fb, x, feet, lk, Pose { bob: 0.0, lean, spread: 1.5, sit: false }, 1.0);
            let x0 = (x + lean * 1.3 - 2.5).round() as i32;
            let y0 = (feet - 34.0).round() as i32;
            // headphones
            let hp = rgb(20, 20, 24);
            fb.hspan(x0 - 1, x0 + 7, y0 - 1, hp);
            fb.fill_rect(x0 - 1, y0 + 2, 1, 3, hp);
            fb.fill_rect(x0 + 6, y0 + 2, 1, 3, hp);
            // the mouth
            if speaking && voice > 0.3 {
                fb.fill_rect(x0 + 2, y0 + 5, 2, 1 + (voice > 0.7) as i32, rgb(70, 20, 30));
            }
            // the microphone on its arm
            let (mx, my) = (x0 as f32 + if i == 2 { -2.0 } else { 7.0 }, y0 as f32 + 6.0);
            line(fb, x + if i == 2 { -6.0 } else { 6.0 }, top as f32, mx, my + 2.0, rgb(60, 60, 66));
            fb.fill_rect(mx as i32, my as i32, 2, 3, rgb(30, 30, 34));
            // hands on the desk, or one up to make a point
            let point = speaking && (t * 0.7 + i as f32).sin() > 0.4;
            let hands = ((x - 4.0, top as f32 - 1.0), if point { (x + 2.0, top as f32 - 10.0 - 2.0 * voice) } else { (x + 4.0, top as f32 - 1.0) });
            arms(fb, sh, hands, lk, 1.0);
            // the speech bubble
            if speaking {
                let k = smoothstep((talk - 0.5) * 3.0);
                let (bx, by) = (x0 + 3, y0 - 13);
                fb.fill_rect(bx - 7, by, 15, 8, scale(rgb(255, 255, 255), k));
                fb.fill_rect(bx - 6, by - 1, 13, 1, scale(rgb(255, 255, 255), k));
                fb.fill_rect(bx - 6, by + 8, 13, 1, scale(rgb(255, 255, 255), k));
                fb.put(bx - 1, by + 9, scale(rgb(255, 255, 255), k));
                fb.put(bx - 1, by + 10, scale(rgb(255, 255, 255), k));
                for d in 0..3 {
                    let up = ((t * 4.0) as i32 + d) % 3 == 0;
                    fb.fill_rect(bx - 4 + d * 3, by + 3 - up as i32, 2, 2, rgb(40, 40, 60));
                }
            }
        }
        // the desk, in front of their legs, with laptops and mugs
        fb.fill_rect(dx0, top, dx1 - dx0, FLOOR - 3 - top, rgb(235, 232, 240));
        fb.fill_rect(dx0, top + 4, dx1 - dx0, 3, rgb(230, 0, 126));
        fb.hspan(dx0 - 1, dx1 + 1, top, rgb(255, 255, 255));
        for x in [108, 146] {
            fb.fill_rect(x, top - 5, 8, 5, rgb(70, 74, 84));
            fb.fill_rect(x + 1, top - 4, 6, 3, rgb(140, 190, 240));
        }
        fb.fill_rect(124, top - 3, 2, 3, rgb(200, 40, 40));
        fb.fill_rect(165, top - 3, 2, 3, rgb(240, 240, 240));
    }

    /// The crowd outside in the snow, seen from behind: bobble hats and winter jackets. With
    /// the music they jump on the beat, hands and phones in the air; while the hosts talk
    /// they sway and wave, and their breath steams.
    fn mh_crowd(&self, fb: &mut Fb, c: &Ctx, wash: u32, goodbye: bool) {
        let t = c.t;
        let music = 1.0 - self.mh.blend;
        for row in 0..4 {
            for f in self.fans.iter().filter(|f| f.row == row) {
                let id = (f.ph * 1000.0) as u32;
                let r = 2.6 + row as f32 * 0.9;
                let base = CROWD_Y + row as f32 * ROW_GAP;
                let bounce = music * f.jump * (2.0 + row as f32) * (1.0 - c.phase).powi(2);
                let sway = self.mh.blend * 1.2 * (t * 0.9 + f.ph).sin();
                let (hx, hy) = (f.x + sway, base - bounce);
                let near = 0.6 + 0.4 * row as f32 / 3.0;
                let (jr, jg, jb) = JACKETS[id as usize % JACKETS.len()];
                let jacket = mix(scale(rgb(jr, jg, jb), 0.55 * near), wash, 0.12);
                let (hr, hg, hb) = HATS[(id / 7) as usize % HATS.len()];
                let hat = scale(rgb(hr, hg, hb), 0.75 * near);
                // shoulders and back
                ellipse(fb, hx, hy + r * 2.3, r * 1.9, r * 1.3, jacket);
                fb.fill_rect((hx - r * 1.9) as i32, (hy + r * 2.3) as i32, (r * 3.8) as i32 + 1, HI, jacket);
                // the rim of light from the glass house on the shoulders
                fb.hspan((hx - r * 1.2) as i32, (hx + r * 1.2) as i32 + 1, (hy + r * 1.1) as i32, mix(jacket, wash, 0.35));
                // the back of the head under the bobble hat
                ellipse(fb, hx, hy, r, r, scale(rgb(60, 40, 30), near));
                ellipse(fb, hx, hy - r * 0.35, r * 1.05, r * 0.75, hat);
                fb.fill_rect(hx as i32 - 1, (hy - r * 1.3) as i32 - 1, 2, 2, scale(rgb(250, 250, 250), near));
                // hands up with the music, a phone filming now and then; a wave while they talk
                let shoulders = [(hx - r * 1.5, hy + r * 1.4), (hx + r * 1.5, hy + r * 1.4)];
                let skin = scale(rgb(220, 180, 150), near);
                if music > 0.5 && !goodbye && f.jump > 0.7 {
                    let swing = 2.0 * (t * TAU / (c.a.period * 2.0) + f.ph).sin();
                    for (side, s) in shoulders.iter().enumerate() {
                        let dir = if side == 0 { -1.0 } else { 1.0 };
                        let hand = (s.0 + dir * (2.0 + swing), hy - r * 3.0 - 2.0);
                        thick(fb, s.0, s.1, hand.0, hand.1, jacket, 2);
                        fb.fill_rect(hand.0 as i32, hand.1 as i32 - 1, 2, 2, skin);
                    }
                } else if music > 0.5 && f.light && !goodbye {
                    let s = shoulders[1];
                    let hand = (hx + r * 0.6, hy - r * 2.6);
                    thick(fb, s.0, s.1, hand.0, hand.1, jacket, 2);
                    fb.fill_rect(hand.0 as i32 - 1, hand.1 as i32 - 4, 3, 4, rgb(20, 20, 24));
                    fb.fill_rect(hand.0 as i32, hand.1 as i32 - 3, 1, 2, rgb(200, 230, 255));
                    glow(fb, hand.0, hand.1 - 3.0, 4.0, rgb(200, 220, 255), 0.35);
                } else if (self.mh.blend > 0.5 || goodbye) && f.jump > 0.85 {
                    let s = shoulders[(id % 2) as usize];
                    let wave = 3.0 * (t * 6.0 + f.ph).sin();
                    let hand = (s.0 + wave, hy - r * 2.8);
                    thick(fb, s.0, s.1, hand.0, hand.1, jacket, 2);
                    fb.fill_rect(hand.0 as i32, hand.1 as i32 - 1, 2, 2, skin);
                }
                // breath steaming in the cold, more of it while they stand still
                let puff = (t * 0.6 + f.ph * 3.0).rem_euclid(TAU) / TAU;
                if puff < 0.3 && noise(id) > 0.4 - 0.3 * self.mh.blend {
                    let p = puff / 0.3;
                    let side = if id % 2 == 0 { -1.0 } else { 1.0 };
                    add_px(fb, (hx + side * (r + 1.0 + 2.0 * p)) as i32, (hy - p * 4.0) as i32, rgb(220, 225, 240), 0.5 * (1.0 - p));
                    add_px(fb, (hx + side * (r + 2.0 + 2.0 * p)) as i32, (hy - 1.0 - p * 4.0) as i32, rgb(220, 225, 240), 0.35 * (1.0 - p));
                }
            }
        }
    }

    /// The words on the screen: the show's name at the start, music or talk in the corner,
    /// how to let the show hear the broadcast, a clock, and the thanks at the end.
    fn mh_texts(&self, fb: &mut Fb, c: &Ctx, goodbye: bool) {
        let t = c.t;
        let plan = self.show.plan();
        if goodbye {
            let k = smoothstep((t - (plan.length - GOODBYE) - 2.0) / 2.0);
            for (i, (s, sc)) in [("TACK FÖR I KVÄLL!", 2), ("SKÄNK PÅ MUSIKHJALPEN.SE", 1)].into_iter().enumerate() {
                let w = font::text_width(s, sc, true);
                font::text(fb, s, (WI - w) / 2, 70 + i as i32 * 22, sc, true, scale(rgb(255, 230, 240), k));
            }
            return;
        }
        if t < TITLE {
            let k = smoothstep(t / 1.5) * smoothstep((TITLE - t) / 2.0);
            for (i, (s, sc, col)) in [("MUSIKHJÄLPEN LIVE", 2, rgb(255, 120, 200)), ("FRÅN GLASHUSET PÅ TORGET", 1, rgb(240, 240, 255))].into_iter().enumerate() {
                let w = font::text_width(s, sc, true);
                for row in 64 + i as i32 * 22 - 3..64 + i as i32 * 22 + font::GH * sc + 2 {
                    fb.hspan_blend((WI - w) / 2 - 6, (WI + w) / 2 + 6, row, rgb(0, 0, 0), 0.5 * k);
                }
                font::text(fb, s, (WI - w) / 2, 64 + i as i32 * 22, sc, true, scale(col, k));
            }
        }
        // music or talk, in the top left corner
        let (tag, col) = match self.mh.mode() {
            Mode::Music => ("MUSIK", rgb(255, 120, 200)),
            Mode::Talk => ("PRAT I STUDION", rgb(255, 230, 190)),
        };
        let w = font::text_width(tag, 1, true);
        for row in 4..15 {
            fb.hspan_blend(4, 18 + w, row, rgb(0, 0, 0), 0.6);
        }
        match self.mh.mode() {
            Mode::Music => {
                // a note
                fb.fill_rect(9, 6, 1, 6, col);
                fb.fill_rect(7, 10, 3, 2, col);
                fb.fill_rect(10, 6, 2, 1, col);
            }
            Mode::Talk => {
                fb.fill_rect(6, 6, 7, 5, col);
                fb.put(8, 11, col);
            }
        }
        font::text(fb, tag, 15, 6, 1, true, col);
        // no sound to follow: say how to let it hear the broadcast, now and then
        if c.a.autopilot && t > TITLE && (t - TITLE).rem_euclid(40.0) < 14.0 {
            let lines = ["HÖR INTE SÄNDNINGEN ÄN:", "SPELA P3 ELLER SVT PLAY I EN FLIK,", "TRYCK G OCH VÄLJ FLIKEN ELLER MIKROFONEN"];
            for (i, s) in lines.iter().enumerate() {
                let w = font::text_width(s, 1, i == 0);
                let y = HI - 40 + i as i32 * 10;
                for row in y - 2..y + font::GH + 1 {
                    fb.hspan_blend(4, 10 + w, row, rgb(0, 0, 0), 0.65);
                }
                font::text(fb, s, 7, y, 1, i == 0, if i == 0 { rgb(255, 200, 120) } else { rgb(235, 235, 235) });
            }
        }
        // the clock: how long we have watched, like a broadcast that never stops
        let secs = t as u32;
        let clock = format!("LIVE {:02}:{:02}:{:02}", secs / 3600, secs / 60 % 60, secs % 60);
        let w = font::text_width(&clock, 1, false);
        let (x, y) = (WI - w - 8, HI - 11);
        fb.fill_rect(x - 10, y - 2, w + 14, 11, rgb(0, 0, 0));
        if ((t * 2.0) as u32).is_multiple_of(2) {
            fb.fill_rect(x - 7, y + 1, 4, 4, rgb(255, 40, 40));
        }
        font::text(fb, &clock, x, y, 1, false, rgb(230, 230, 230));
    }
}

/// A pixel heart, `s` times its size, centred at (cx, cy).
fn heart(fb: &mut Fb, cx: f32, cy: f32, s: f32, col: u32) {
    for y in -8..=9 {
        for x in -10..=10 {
            let (u, v) = (x as f32 / (8.0 * s), -(y as f32) / (8.0 * s) + 0.2);
            // the classic heart curve: (u² + v² − 1)³ − u² v³ ≤ 0
            let a = u * u + v * v - 1.0;
            let inside = a * a * a - u * u * v * v * v <= 0.0;
            let edge = {
                let a2 = u * u * 1.1 + v * v * 1.1 - 1.0;
                a2 * a2 * a2 - u * u * v * v * v * 1.3 <= 0.0
            };
            if inside && !edge {
                fb.put(cx as i32 + x, cy as i32 + y, col);
            } else if inside {
                add_px(fb, cx as i32 + x, cy as i32 + y, col, 0.25);
            }
        }
    }
}

/// Snow falling over everything, the near flakes bigger and faster.
fn snow(fb: &mut Fb, t: f32) {
    for i in 0..160u32 {
        let near = noise(i * 7 + 3) > 0.8;
        let speed = if near { 22.0 } else { 9.0 + noise(i * 7 + 4) * 6.0 };
        let x = (noise(i * 7) * W as f32 + (t * 0.7 + i as f32).sin() * 5.0 + t * 3.0).rem_euclid(W as f32);
        let y = (noise(i * 7 + 1) * H as f32 + t * speed).rem_euclid(H as f32);
        let col = rgb(235, 240, 255);
        if near {
            fb.fill_rect(x as i32, y as i32, 2, 2, col);
        } else {
            add_px(fb, x as i32, y as i32, col, 0.7);
        }
    }
}
