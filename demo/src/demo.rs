//! Plays the demos: runs one recipe's parts in order, switching on the beat,
//! draws the logo, scroller, title card and "now playing" band over them, and
//! moves on to the next demo when one ends (or when the page says the song changed).
//! When the page hands over an artist picture, a picture part is slipped in at
//! the next switch, and again every few parts after that.

use crate::audio::Audio;
use crate::eggs::{self, Eggs};
use crate::font::{self, Logo, ScrollStyle, Scroller};
use crate::fx::{self, Ctx, Def, Effect, Image, Palette, Rng};
use crate::gfx::*;
use crate::recipes::{self, Recipe};

/// What happens when a demo has played all its parts.
pub const NEXT: u8 = 0;
pub const REPEAT: u8 = 1;
pub const SHUFFLE: u8 = 2;

pub const IMAGE_SIZE: usize = 256;

/// Where the code lives; shown now and then (font-safe upper case).
pub const HOME: &str = "GITHUB.COM/ULFMANSSON/UFOSCENE";
/// The website, for the QR code (Q) and share texts.
pub const SITE_URL: &str = "https://ufoscene.net";
pub const SITE: &str = "UFOSCENE.NET";
/// How long the QR code stays up after Q (seconds).
const QR_SECONDS: f32 = 10.0;
/// A link's QR code (`show_link_qr`) stays up longer: time to find the phone and its camera.
const LINK_QR_SECONDS: f32 = 30.0;
/// Under a link's QR code, instead of the share lines.
const LINK_QR_LINES: [&str; 2] = ["SCAN WITH YOUR PHONE", "IT OPENS UFOSCENE WITH YOUR SPOTIFY APP"];
/// How often the "share UFO" band shows (seconds), and for how long.
const PROMO_EVERY: f32 = 420.0;
const PROMO_LEN: f32 = 8.0;
/// Asks the guests for their party photos, under the QR code and now and then in the band.
const PHOTO_LINE: &str = "PARTY PICS? POST THEM WITH #UFOSCENE!";
const SHARE_LINES: [&str; 7] = [
    "LIKE IT? SHARE UFOSCENE.NET WITH A FRIEND!",
    PHOTO_LINE,
    "TELL YOUR FRIENDS ABOUT UFOSCENE.NET!",
    "DELA UFOSCENE.NET MED DINA VÄNNER!",
    "DELA DINA FESTBILDER MED #UFOSCENE!",
    "SPREAD THE WORD - #UFOSCENE",
    "SHOW UFOSCENE.NET AT YOUR NEXT PARTY!",
];

/// The promo band at `secs` since the start: which one (0, 1, 2, ...) and how far into it,
/// or None. The first comes after 4 minutes, then one every 7 minutes; every third one shows
/// the GitHub address instead of a share line.
pub fn promo_at(secs: f32) -> Option<(u32, f32)> {
    let first = 240.0;
    if secs < first {
        return None;
    }
    let k = ((secs - first) / PROMO_EVERY).floor();
    let dt = secs - first - k * PROMO_EVERY;
    (dt < PROMO_LEN).then_some((k as u32, dt))
}
pub const TEXT_BUF: usize = 1024;

pub struct Demo {
    pub fb: Fb,
    pub audio: Audio,
    defs: Vec<Def>,
    pub recipes: Vec<Recipe>,
    pals: Vec<Palette>,
    image_fx: Vec<usize>,
    demo: usize,
    part: usize,
    fx: Box<dyn Effect>,
    fx_idx: usize,
    pal_idx: usize,
    in_image_part: bool,
    /// A seasonal scene opens the show before the demo's first part (`christmas_first`).
    intro: bool,
    christmas_fx: Option<usize>,
    /// The half-hour concert (`concert`) is on; the demos carry on when it ends.
    in_concert: bool,
    /// How long the concert that is on lasts (`fx::concert::SHOWS`).
    concert_len: f32,
    /// New songs so far (`set_track`), handed to effects as `Ctx::song`.
    songs: u32,
    /// N and → presses during concerts minus ← presses (wrapping), handed to effects as
    /// `Ctx::skips`.
    skips: u32,
    t: f32,
    last: Option<f32>,
    start: Option<f32>,
    demo_t0: f32,
    part_t0: f32,
    part_beat0: u32,
    pub hud: bool,
    hud_until: f32,
    logo: Logo,
    title: Logo,
    float_logo: Logo,
    scroll: Scroller,
    /// `NEXT`, `REPEAT` or `SHUFFLE`.
    pub jukebox: u8,
    rng: Rng,
    /// The page writes a 256×256 RGBA picture here, then calls `image_ready`.
    pub image_buf: Vec<u32>,
    /// The page writes UTF-8 "artist\ntrack" here, then calls `set_track`.
    pub text_buf: Vec<u8>,
    image: Option<Image>,
    image_due: bool,
    parts_since_image: u32,
    image_turn: u32,
    track: Option<(String, String)>,
    track_t: f32,
    /// One line the page adds to the end of every scroll text (`set_scroll_extra`).
    scroll_extra: String,
    /// The dedication on the concert stage's LED wall (`set_concert_note`), handed to the
    /// concert as `Ctx::text`; concerts have no scroll text of their own.
    concert_note: String,
    list: Vec<u8>,
    qr: Option<crate::qr::Qr>,
    qr_since: Option<f32>,
    /// The link the page asked for (`show_link_qr`), shown instead of `qr` until it is gone.
    link_qr: Option<crate::qr::Qr>,
    /// Easter eggs: snow, a UFO flying by, fireworks and so on.
    pub eggs: Eggs,
}

impl Default for Demo {
    fn default() -> Self {
        Self::new()
    }
}

struct Blank;
impl Effect for Blank {
    fn draw(&mut self, fb: &mut Fb, _: &Ctx) {
        fb.clear(0);
    }
}

fn top_logo(name: &str) -> Logo {
    Logo::new(name, (330 / font::text_width(name, 1, true).max(1)).clamp(2, 4))
}

impl Demo {
    pub fn new() -> Self {
        let mut defs = fx::all();
        let recipes = recipes::build(&defs);
        let image_fx = (0..defs.len()).filter(|&i| defs[i].flags & fx::IMAGE != 0).collect();
        // seasonal scenes go after the recipes are built, so they never end up in a demo
        defs.extend(fx::seasonal());
        let christmas_fx = defs.iter().position(|d| d.name == "GOD JUL");
        let list = recipes
            .iter()
            .map(|r| {
                let parts: Vec<&str> = r.parts.iter().map(|p| defs[p.0].name).collect();
                format!("{}\t{}\t{}\n", r.name, r.group, parts.join(", "))
            })
            .collect::<String>()
            .into_bytes();
        let mut d = Demo {
            fb: Fb::new(),
            audio: Audio::new(),
            defs,
            recipes,
            pals: (0..16).map(fx::palette).collect(),
            image_fx,
            demo: 0,
            part: 0,
            fx: Box::new(Blank),
            fx_idx: 0,
            pal_idx: 0,
            in_image_part: false,
            intro: false,
            christmas_fx,
            in_concert: false,
            concert_len: 0.0,
            songs: 0,
            skips: 0,
            t: 0.0,
            last: None,
            start: None,
            demo_t0: 0.0,
            part_t0: 0.0,
            part_beat0: 0,
            hud: false,
            hud_until: 15.0,
            logo: top_logo("UFO"),
            title: Logo::new("UFO", 6),
            float_logo: Logo::new("UFO", 3),
            scroll: Scroller::new(""),
            jukebox: NEXT,
            rng: Rng::new(2024),
            image_buf: vec![0; IMAGE_SIZE * IMAGE_SIZE],
            text_buf: vec![0; TEXT_BUF],
            image: None,
            image_due: false,
            parts_since_image: 0,
            image_turn: 0,
            track: None,
            track_t: -100.0,
            scroll_extra: String::new(),
            concert_note: String::new(),
            list,
            qr: crate::qr::encode(SITE_URL.as_bytes()),
            qr_since: None,
            link_qr: None,
            eggs: Eggs::new(),
        };
        d.set_demo(0);
        d
    }

    pub fn count(&self) -> usize {
        self.recipes.len()
    }

    pub fn current(&self) -> usize {
        self.demo
    }

    /// "title\tgroup\tpart, part, ...\n" for every demo.
    pub fn list(&self) -> &[u8] {
        &self.list
    }

    pub fn set_demo(&mut self, i: usize) {
        self.demo = i % self.recipes.len();
        let r = &self.recipes[self.demo];
        self.logo = top_logo(r.name);
        self.title = Logo::new(r.name, (340 / font::text_width(r.name, 1, true).max(1)).clamp(2, 6));
        self.float_logo = Logo::new(r.name, (150 / font::text_width(r.name, 1, true).max(1)).clamp(1, 3));
        self.scroll = Scroller::new(&self.scroll_text());
        self.demo_t0 = self.t;
        self.intro = false;
        self.start_part(0);
    }

    /// Open with the Christmas scene (the page asks for it from 23 to 28 December); the
    /// current demo starts, with its title card, when the scene is over.
    pub fn christmas_first(&mut self) {
        let Some(idx) = self.christmas_fx else { return };
        self.begin(idx, 1, self.pal_idx);
        self.intro = true;
        self.in_concert = false;
        self.in_image_part = false;
    }

    /// Start a concert now: show 0 is the half-hour rock concert (C on the page), show 1 the
    /// ten-minute Ukraine show (U), show 2 the secret show, show 3 Kite at Dalhalla (K), show 4
    /// the hour-long Swedish party (S), show 5 the acoustic MTV Unplugged show (A), show 6
    /// PianoBasso (BASSO typed), show 7 Musikhjälpen live (M), show 8 Rage Against the Machine at
    /// the Hultsfred festival (L). When it is over, the current demo starts again from its title card. Any other demo or part change
    /// ends it early.
    pub fn concert(&mut self, show: usize) {
        let (name, len) = fx::concert::SHOWS[show % fx::concert::SHOWS.len()];
        let Some(idx) = self.defs.iter().position(|d| d.name == name) else { return };
        self.concert_len = len;
        // the same show every time: one seed and one palette, whatever played before
        self.begin(idx, fx::concert::SEED, fx::concert::PALETTE);
        self.in_concert = true;
        self.intro = false;
        self.in_image_part = false;
    }

    /// Seconds left of the concert, or 0 when none is on.
    pub fn concert_left(&self) -> f32 {
        if self.in_concert { (self.concert_len - (self.t - self.part_t0)).max(0.0) } else { 0.0 }
    }

    pub fn next_demo(&mut self) {
        self.set_demo(self.demo + 1);
    }

    pub fn prev_demo(&mut self) {
        self.set_demo(self.demo + self.recipes.len() - 1);
    }

    /// → (and the remote's next): in a show the next act, otherwise the next demo.
    pub fn forward(&mut self) {
        if self.in_concert {
            self.skips = self.skips.wrapping_add(1);
        } else {
            self.next_demo();
        }
    }

    /// ← (and the remote's previous): in a show the act before, otherwise the demo before.
    pub fn back(&mut self) {
        if self.in_concert {
            self.skips = self.skips.wrapping_sub(1);
        } else {
            self.prev_demo();
        }
    }

    pub fn random_demo(&mut self) {
        let n = self.recipes.len() as u32;
        let i = (self.demo as u32 + 1 + self.rng.below(n - 1)) % n;
        self.set_demo(i as usize);
    }

    /// Seed the random choices (shuffle, the first demo, eggs), so each start is different.
    pub fn seed(&mut self, seed: u32) {
        self.rng = Rng::new(seed);
    }

    fn start_part(&mut self, p: usize) {
        let r = &self.recipes[self.demo];
        self.part = p.min(r.parts.len() - 1);
        let (idx, seed) = r.parts[self.part];
        self.begin(idx, seed, r.pal[self.part % 2]);
        self.in_image_part = false;
        self.in_concert = false;
        self.parts_since_image += 1;
    }

    fn begin(&mut self, idx: usize, seed: u32, pal: usize) {
        self.fx_idx = idx;
        self.fx = (self.defs[idx].make)(seed);
        self.pal_idx = pal;
        self.part_t0 = self.t;
        self.part_beat0 = self.audio.beats;
    }

    /// Start an easter egg (`eggs::FLYBY`, ...) now.
    pub fn egg(&mut self, kind: u32, arg: u32) {
        self.eggs.start(kind, arg, self.t);
    }

    /// Next part (the N key). Slips in a picture part when one is due.
    pub fn next_part(&mut self) {
        // now and then, after the first couple of minutes, a UFO flies by on its own
        let running = self.t - self.start.unwrap_or(self.t);
        if running > 120.0 && self.eggs.active(self.t).is_none() && self.rng.below(36) == 0 {
            self.eggs.start(eggs::FLYBY, 0, self.t);
        }
        if self.in_concert {
            // N during the concert: on to the next act
            self.skips = self.skips.wrapping_add(1);
            return;
        }
        if self.intro {
            self.intro = false;
            self.demo_t0 = self.t;
            self.start_part(0);
            return;
        }
        let has_image = self.image.is_some() && !self.image_fx.is_empty();
        if has_image && !self.in_image_part && (self.image_due || self.parts_since_image >= 3) {
            let idx = self.image_fx[self.image_turn as usize % self.image_fx.len()];
            self.image_turn += 1;
            let pal = self.recipes[self.demo].pal[0];
            self.begin(idx, self.image_turn, pal);
            self.in_image_part = true;
            self.image_due = false;
            self.parts_since_image = 0;
            return;
        }
        let next = self.part + 1;
        if next < self.recipes[self.demo].parts.len() {
            self.start_part(next);
        } else {
            match self.jukebox {
                REPEAT => self.set_demo(self.demo),
                SHUFFLE => self.random_demo(),
                _ => self.next_demo(),
            }
        }
    }

    /// Show the QR code to the website for 10 seconds (Q); Q again hides it.
    pub fn toggle_qr(&mut self) {
        let showing = self.qr_since.is_some();
        self.link_qr = None;
        self.qr_since = if showing { None } else { Some(self.t) };
    }

    /// Show a QR code for the link the page wrote into `text_buf` (UTF-8, `len` bytes) for 30
    /// seconds: Spotify for the phone (the panel's "On your phone"). False, and nothing shown,
    /// if the link is too long for a code. Q hides it; the next Q shows the site's own code.
    pub fn show_link_qr(&mut self, len: usize) -> bool {
        self.link_qr = crate::qr::encode(&self.text_buf[..len.min(TEXT_BUF)]);
        self.qr_since = self.link_qr.as_ref().map(|_| self.t);
        self.link_qr.is_some()
    }

    fn qr_seconds(&self) -> f32 {
        if self.link_qr.is_some() { LINK_QR_SECONDS } else { QR_SECONDS }
    }

    pub fn toggle_hud(&mut self) {
        self.hud = !self.hud;
        self.hud_until = 0.0;
    }

    /// The page wrote "artist\ntrack" (UTF-8, `len` bytes) into `text_buf`.
    pub fn set_track(&mut self, len: usize) {
        self.show_track(len);
        self.songs += 1;
    }

    /// The song that → asked for (`set_track` otherwise): its name shows, but it is not a new
    /// song for a show, since → already moved the show on to the next act.
    pub fn set_skipped_track(&mut self, len: usize) {
        self.show_track(len);
    }

    fn show_track(&mut self, len: usize) {
        let s = String::from_utf8_lossy(&self.text_buf[..len.min(TEXT_BUF)]).to_string();
        let mut it = s.splitn(2, '\n');
        let artist = font::clean(it.next().unwrap_or(""), 40);
        let track = font::clean(it.next().unwrap_or(""), 48);
        self.track = Some((artist, track));
        self.track_t = self.t;
    }

    /// The page wrote a new 256×256 picture into `image_buf`.
    /// The page wrote one UTF-8 line into `text_buf` to add to every scroll text
    /// (a website's "support" line); an empty line removes it. Restarts the scroller.
    pub fn set_scroll_extra(&mut self, len: usize) {
        let s = String::from_utf8_lossy(&self.text_buf[..len.min(TEXT_BUF)]).to_string();
        self.scroll_extra = font::clean(s.trim(), 120);
        self.scroll = Scroller::new(&self.scroll_text());
    }

    /// The page wrote one UTF-8 line into `text_buf` for the concert stage's LED wall (the
    /// secret show's dedication); an empty line removes it.
    pub fn set_concert_note(&mut self, len: usize) {
        let s = String::from_utf8_lossy(&self.text_buf[..len.min(TEXT_BUF)]).to_string();
        self.concert_note = font::clean(s.trim(), 60);
    }

    fn scroll_text(&self) -> String {
        let text = &self.recipes[self.demo].text;
        if self.scroll_extra.is_empty() { text.clone() } else { format!("{text}     {}", self.scroll_extra) }
    }

    /// `credit_len` bytes of `text_buf` hold the picture's credit line (UTF-8), or 0 for none.
    pub fn image_ready(&mut self, credit_len: usize) {
        let id = self.image.as_ref().map_or(1, |i| i.id + 1);
        let caption = self.track.as_ref().map(|t| t.0.clone()).unwrap_or_default();
        let credit = font::clean(&String::from_utf8_lossy(&self.text_buf[..credit_len.min(TEXT_BUF)]), 62);
        self.image = Some(Image { px: self.image_buf.clone(), id, caption, credit });
        self.image_due = true;
    }

    /// The autopilot's tempo (see `Audio::set_tempo`); `beat` is NaN when no beat is known.
    pub fn set_tempo(&mut self, bpm: f32, beat: f32) {
        let t = self.t;
        self.audio.set_tempo(bpm, Some(beat), t);
    }

    /// Render one frame. `t` is in seconds; `has_audio` says whether `audio.bins` holds live data.
    pub fn frame(&mut self, t: f32, has_audio: bool) {
        let dt = self.last.map_or(0.0, |l| (t - l).clamp(0.0, 0.1));
        self.last = Some(t);
        if self.start.is_none() {
            self.start = Some(t);
            self.demo_t0 = t;
            self.part_t0 = t;
            self.hud_until = t + 15.0;
        }
        self.t = t;
        self.audio.update(t, dt, has_audio);

        let st = t - self.part_t0;
        let sb = self.audio.beats.wrapping_sub(self.part_beat0);
        // picture parts are shorter; normal parts last 12 s and 32 beats, at most 45 s
        let (min_t, max_t) = if self.intro {
            (24.0, 60.0)
        } else if self.in_image_part {
            (8.0, 20.0)
        } else {
            (12.0, 45.0)
        };
        if self.in_concert {
            // when the show is over, the demo that was on starts again
            if st > self.concert_len {
                self.set_demo(self.demo);
            }
        } else if (self.audio.beat && st > min_t && sb >= 32) || st > max_t || (self.in_image_part && st > min_t && self.audio.beat && sb >= 16) {
            self.next_part();
        }
        let st = t - self.part_t0;
        let flags = self.defs[self.fx_idx].flags;
        let r = &self.recipes[self.demo];
        let ctx = Ctx {
            t: st,
            time: t - self.demo_t0,
            dt,
            a: &self.audio,
            pal: &self.pals[self.pal_idx],
            beats: self.audio.beats.wrapping_sub(self.part_beat0),
            phase: self.audio.phase(t),
            name: r.name,
            text: if self.in_concert { &self.concert_note } else { &r.text },
            image: self.image.as_ref(),
            song: self.songs,
            skips: self.skips,
        };
        self.fx.draw(&mut self.fb, &ctx);

        self.scroll.advance(dt, 75.0 + self.audio.pulse * 90.0, 3);
        if flags & fx::OWN_TEXT == 0 {
            self.overlays(flags);
        }
        let dtime = t - self.demo_t0;
        if dtime < 5.0 && self.part == 0 && !self.in_image_part && !self.intro && !self.in_concert {
            self.title_card(dtime);
        }
        let playing = self.track.is_some() && !self.in_image_part && self.now_playing(t - self.track_t);
        if !playing {
            if let Some((k, dt)) = promo_at(t - self.start.unwrap_or(t)) {
                self.promo(k, dt);
            }
        }
        if st < 0.6 {
            self.transition(st / 0.6);
        }
        // the Hultsfred festival was in July, whatever the calendar says now
        self.eggs.july = self.in_concert && self.defs[self.fx_idx].name == fx::concert::SHOWS[8].0;
        self.eggs.draw(&mut self.fb, t, dt, &self.audio, &self.pals[self.pal_idx]);
        if let Some(t0) = self.qr_since {
            if t - t0 < self.qr_seconds() && t >= t0 {
                self.draw_qr(t - t0);
            } else {
                self.qr_since = None;
                self.link_qr = None;
            }
        }
        let since_start = t - self.start.unwrap_or(t);
        if since_start < 1.5 {
            self.fb.darken(since_start / 1.5);
        }
        if self.hud || t < self.hud_until {
            self.draw_hud();
        }
        self.fb.quantize_ocs();
    }

    fn overlays(&mut self, flags: u32) {
        let (t, a) = (self.t, &self.audio);
        let r = &self.recipes[self.demo];
        if r.logo == 0 && flags & fx::LOGO_TOP != 0 {
            self.logo.draw(&mut self.fb, WI / 2, 6 - (a.pulse * 3.0) as i32, t, 1.0 + a.bass * 3.0);
        } else if r.logo == 1 && self.part % 2 == 0 {
            let x = WI / 2 + ((t * 1.3).cos() * 100.0) as i32;
            let y = HI / 2 - self.float_logo.h / 2 + ((t * 2.0).sin() * 50.0) as i32;
            self.float_logo.draw(&mut self.fb, x, y, t, 1.0 + a.bass * 3.0);
        }
        if flags & fx::SCROLL_BOTTOM != 0 {
            let st = ScrollStyle { y: H as f32 - 27.0, sc: 3, amp: 4.0 + a.mid * 2.0, freq: 0.035, speed: 3.0 };
            self.scroll.draw(&mut self.fb, &st, t);
        } else if self.part % 2 == 1 {
            let st = ScrollStyle { y: H as f32 / 2.0 - 10.0, sc: 3, amp: 24.0 + a.mid * 10.0, freq: 0.03, speed: 2.5 };
            self.scroll.draw(&mut self.fb, &st, t);
        }
    }

    /// "<GROUP> PRESENTS" and the title, over the first part of each demo.
    fn title_card(&mut self, dt: f32) {
        let r = &self.recipes[self.demo];
        let k = (dt / 0.4).min(1.0).min((5.0 - dt) / 0.6).clamp(0.0, 1.0);
        let half = (k * 44.0) as i32;
        let cy = HI / 2;
        for y in cy - half..cy + half {
            self.fb.hspan_blend(0, WI, y, rgb(0, 0, 0), 0.7);
        }
        if k < 0.9 {
            return;
        }
        let pres = format!("{} PRESENTS", r.group);
        let w = font::text_width(&pres, 1, false);
        font::text(&mut self.fb, &pres, (WI - w) / 2, cy - 38, 1, false, self.pals[r.pal[0]].hi);
        let num = format!("A HYMN TO THE SWEDISH DEMO SCENE - DEMO {} OF {}", self.demo + 1, self.recipes.len());
        let w = font::text_width(&num, 1, false);
        font::text(&mut self.fb, &num, (WI - w) / 2, cy + 32, 1, false, rgb(200, 200, 200));
        self.title.draw(&mut self.fb, WI / 2, cy - self.title.h / 2 + 2, self.t, 1.0 + self.audio.bass * 3.0);
    }

    /// "NOW PLAYING" band at the top, the artist and song in dancing letters. It shows for
    /// 10 s when the song changes, then for 7 s about every 50 s.
    /// Returns whether the band is on screen.
    fn now_playing(&mut self, since: f32) -> bool {
        let (start, len) = if since < 10.0 { (0.0, 10.0) } else { (50.0 + ((since - 50.0) / 50.0).floor() * 50.0, 7.0) };
        let dt = since - start;
        if !(0.0..len).contains(&dt) {
            return false;
        }
        let Some((artist, track)) = &self.track else { return false };
        let fit = |s: &str, max: f32| ((W as f32 - 24.0) / (s.chars().count().max(1) as f32 * 7.0)).clamp(1.0, max);
        let (sa, ss) = (fit(artist, 3.0), fit(track, 2.0));
        let h = 12.0 + 7.0 * sa + 8.0 + if track.is_empty() { 0.0 } else { 7.0 * ss + 6.0 };
        let slide = smoothstep(dt / 0.6).min(smoothstep((len - dt) / 0.6));
        let y0 = -h + slide * (h + 4.0);
        for y in y0 as i32..(y0 + h) as i32 {
            self.fb.hspan_blend(0, WI, y, rgb(0, 0, 0), 0.72);
        }
        let pal = &self.pals[self.pal_idx];
        self.fb.hspan(0, WI, (y0 + h) as i32, pal.hi);
        font::text(&mut self.fb, "NOW PLAYING", 10, y0 as i32 + 4, 1, false, rgb(170, 170, 170));
        let (t, beats) = (self.t, self.audio.beats);
        let wa = artist.chars().count() as f32 * 7.0 * sa;
        fx::dancing_text(&mut self.fb, artist, (W as f32 - wa) / 2.0, y0 + 14.0, sa, t, &self.audio, beats, pal);
        if !track.is_empty() {
            let ws = track.chars().count() as f32 * 7.0 * ss;
            // the song dances half a beat behind the artist
            fx::dancing_text(&mut self.fb, track, (W as f32 - ws) / 2.0, y0 + 14.0 + 7.0 * sa + 8.0, ss, t + 0.3, &self.audio, beats + 3, pal);
        }
        true
    }

    /// Now and then, a band at the top asks people to share UFO; every third time it
    /// shows where the code is instead.
    fn promo(&mut self, k: u32, dt: f32) {
        let github = k % 3 == 2;
        let (label, line) = if github {
            ("FREE AND OPEN SOURCE", HOME)
        } else {
            ("PSST ...", SHARE_LINES[(k as usize) % SHARE_LINES.len()])
        };
        let sc = ((W as f32 - 24.0) / (line.chars().count() as f32 * 7.0)).clamp(1.0, 2.0);
        let h = 12.0 + 7.0 * sc + 10.0;
        let slide = smoothstep(dt / 0.6).min(smoothstep((PROMO_LEN - dt) / 0.6));
        let y0 = -h + slide * (h + 4.0);
        for y in y0 as i32..(y0 + h) as i32 {
            self.fb.hspan_blend(0, WI, y, rgb(0, 0, 0), 0.72);
        }
        let pal = &self.pals[self.pal_idx];
        self.fb.hspan(0, WI, (y0 + h) as i32, pal.hi);
        font::text(&mut self.fb, label, 10, y0 as i32 + 4, 1, false, rgb(170, 170, 170));
        let w = line.chars().count() as f32 * 7.0 * sc;
        fx::dancing_text(&mut self.fb, line, (W as f32 - w) / 2.0, y0 + 14.0, sc, self.t, &self.audio, self.audio.beats, pal);
    }

    /// The QR code to the site on a white card, "#UFOSCENE" dancing under it.
    /// A link's code (`show_link_qr`) instead, with what to do with it under it.
    fn draw_qr(&mut self, dt: f32) {
        let secs = self.qr_seconds();
        let link = self.link_qr.is_some();
        let Some(qr) = self.link_qr.as_ref().or(self.qr.as_ref()) else { return };
        let k = smoothstep(dt / 0.4).min(smoothstep((secs - dt) / 0.4));
        self.fb.darken(1.0 - 0.82 * k);
        if k < 0.05 {
            return;
        }
        let quiet = 3; // light border around the code, in modules
        // pixels per module: 4, or 3 for a longer link's bigger code, so the lines under it fit
        let m = if (qr.size as i32 + quiet * 2) * 4 <= 124 { 4 } else { 3 };
        let side = (qr.size as i32 + quiet * 2) * m;
        let x0 = (WI - side) / 2;
        let y0 = 10 + ((1.0 - k) * -40.0) as i32;
        self.fb.fill_rect(x0 - 2, y0 - 2, side + 4, side + 4, self.pals[self.pal_idx].hi);
        self.fb.fill_rect(x0, y0, side, side, rgb(255, 255, 255));
        for y in 0..qr.size {
            for x in 0..qr.size {
                if qr.get(x, y) {
                    self.fb.fill_rect(x0 + (quiet + x as i32) * m, y0 + (quiet + y as i32) * m, m, m, rgb(0, 0, 0));
                }
            }
        }
        let ty = (y0 + side + 8) as f32;
        let tag = "#UFOSCENE";
        let w = tag.len() as f32 * 7.0 * 3.0;
        fx::dancing_text(&mut self.fb, tag, (W as f32 - w) / 2.0, ty, 3.0, self.t, &self.audio, self.audio.beats, &self.pals[self.pal_idx]);
        let share = format!("SCAN ME - {SITE} - SHARE WITH #UFOSCENE");
        let (line, second) = if link { (LINK_QR_LINES[0], LINK_QR_LINES[1]) } else { (share.as_str(), PHOTO_LINE) };
        let lw = font::text_width(line, 1, false);
        font::text(&mut self.fb, line, (WI - lw) / 2, ty as i32 + 28, 1, false, rgb(230, 230, 230));
        let pw = font::text_width(second, 1, true);
        font::text(&mut self.fb, second, (WI - pw) / 2, ty as i32 + 39, 1, true, self.pals[self.pal_idx].hi);
    }

    fn transition(&mut self, p: f32) {
        let style = if self.in_image_part { 1 } else { self.recipes[self.demo].transition };
        let fb = &mut self.fb;
        match style {
            1 => {
                fb.darken(smoothstep(p));
                fb.flash((1.0 - p) * 0.2);
            }
            2 => {
                for (i, px) in fb.px.iter_mut().enumerate() {
                    let h = (i as u32).wrapping_mul(2_654_435_761) >> 24;
                    if h as f32 / 255.0 > p {
                        *px = rgb(0, 0, 0);
                    }
                }
            }
            3 => {
                let edge = p * (W as f32 + 80.0);
                for y in 0..HI {
                    let e = (edge - y as f32 * 0.35) as i32;
                    fb.hspan(e.max(0), WI, y, rgb(0, 0, 0));
                    fb.hspan(e - 2, e, y, rgb(255, 255, 255));
                }
            }
            4 => {
                let b = ((1.0 - p) * 24.0) as usize + 1;
                if b > 1 {
                    for by in (0..H).step_by(b) {
                        for bx in (0..W).step_by(b) {
                            let c = fb.px[by * W + bx];
                            for y in by..(by + b).min(H) {
                                fb.px[y * W + bx..y * W + (bx + b).min(W)].fill(c);
                            }
                        }
                    }
                }
            }
            _ => {
                fb.flash((1.0 - p) * 0.5);
                for y in 0..HI {
                    if (y % 12) as f32 >= p * 12.0 {
                        fb.row(y, rgb(0, 0, 0));
                    }
                }
            }
        }
    }

    fn draw_hud(&mut self) {
        let a = &self.audio;
        let r = &self.recipes[self.demo];
        let mode = if a.autopilot { "AUTOPILOT" } else { "LIVE" };
        let jb = ["NEXT", "REPEAT", "SHUFFLE"][self.jukebox as usize % 3];
        let part = if self.in_image_part {
            "PICTURE".to_string()
        } else if self.intro {
            "INTRO".to_string()
        } else { format!("PART {}/{}", self.part + 1, r.parts.len()) };
        let l1 = format!("DEMO {}/{} {} BY {}", self.demo + 1, self.recipes.len(), r.name, r.group);
        let l2 = format!("{part} {}  {}  {} BPM  {mode}  THEN {jb}", self.defs[self.fx_idx].name, fx::PALETTE_NAMES[self.pal_idx], (60.0 / a.period).round());
        for (i, s) in [l1, l2].iter().enumerate() {
            let y = HI - 22 + i as i32 * 10;
            let w = font::text_width(s, 1, false);
            self.fb.fill_rect(2, y - 2, w + 6, 10, rgb(0, 0, 0));
            font::text(&mut self.fb, s, 5, y, 1, false, rgb(255, 255, 255));
        }
        let levels = [(a.bass, rgb(255, 80, 80)), (a.mid, rgb(255, 220, 80)), (a.treble, rgb(80, 200, 255))];
        for (i, (v, c)) in levels.iter().enumerate() {
            let x = WI - 30 + i as i32 * 9;
            self.fb.fill_rect(x, HI - 42, 7, 40, rgb(0, 0, 0));
            let h = (v * 38.0) as i32;
            self.fb.fill_rect(x + 1, HI - 3 - h, 5, h, *c);
        }
        if a.pulse > 0.5 {
            self.fb.fill_rect(WI - 42, HI - 10, 8, 8, rgb(255, 255, 255));
        }
    }

    /// For tests and tools: which demo / part / effect is on screen.
    pub fn state(&self) -> (usize, usize, &'static str, bool) {
        (self.demo, self.part, self.defs[self.fx_idx].name, self.in_image_part)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(d: &mut Demo, t: &mut f32, secs: f32) {
        for _ in 0..(secs * 60.0) as usize {
            d.frame(*t, false);
            *t += 1.0 / 60.0;
        }
    }

    #[test]
    fn christmas_opens_the_show_then_the_demo_starts() {
        let mut d = Demo::new();
        let mut t = 10.0;
        d.set_demo(41);
        d.christmas_first();
        run(&mut d, &mut t, 1.0);
        assert_eq!(d.state(), (41, 0, "GOD JUL", false));
        let t0 = t;
        while d.state().2 == "GOD JUL" && t < t0 + 70.0 {
            run(&mut d, &mut t, 0.1);
        }
        let (demo, part, name, _) = d.state();
        assert!(t - t0 >= 23.0, "the Christmas scene plays for a while, not {} s", t - t0);
        assert_ne!(name, "GOD JUL", "it ends within a minute");
        assert_eq!((demo, part), (41, 0), "then the chosen demo starts from its first part");
        assert!(d.recipes.iter().all(|r| r.parts.iter().all(|p| d.defs[p.0].name != "GOD JUL")), "never inside a demo");
    }

    #[test]
    fn the_concert_plays_half_an_hour_then_the_demos_carry_on() {
        let mut d = Demo::new();
        let mut t = 10.0;
        d.set_demo(7);
        d.concert(0);
        run(&mut d, &mut t, 1.0);
        assert_eq!(d.state().2, "LIVE CONCERT");
        // songs come and go, N skips an act: the concert stays on
        let len = "QUEEN\nSONG".len();
        d.text_buf[..len].copy_from_slice(b"QUEEN\nSONG");
        d.set_track(len);
        d.next_part();
        for _ in 0..6 {
            t += 290.0; // jump ahead, then 5 s on screen: 29.5 minutes in all
            run(&mut d, &mut t, 5.0);
        }
        assert_eq!(d.state().2, "LIVE CONCERT", "still on after {:.0} s", d.t - d.part_t0);
        assert!(d.concert_left() > 0.0 && d.concert_left() < 60.0);
        run(&mut d, &mut t, 61.0);
        assert_eq!(d.concert_left(), 0.0);
        assert_eq!(d.state().0, 7, "then the demo that was on starts again");
        assert_ne!(d.state().2, "LIVE CONCERT");
        assert!(d.recipes.iter().all(|r| r.parts.iter().all(|p| d.defs[p.0].name != "LIVE CONCERT")), "never inside a demo");
    }

    #[test]
    fn the_arrows_step_through_a_show_and_through_the_demos_otherwise() {
        let mut d = Demo::new();
        let mut t = 10.0;
        d.set_demo(7);
        d.forward();
        assert_eq!(d.state().0, 8, "→ outside a show: the next demo");
        d.back();
        assert_eq!(d.state().0, 7, "← outside a show: the demo before");
        d.concert(0);
        run(&mut d, &mut t, 1.0);
        let skips = d.skips;
        d.forward();
        d.forward();
        d.back();
        run(&mut d, &mut t, 1.0);
        assert_eq!(d.skips, skips.wrapping_add(1));
        assert_eq!(d.state().2, "LIVE CONCERT", "the arrows keep the show on");
        assert_eq!(d.state().0, 7);
    }

    #[test]
    fn the_song_that_the_arrow_asked_for_shows_without_counting_as_a_new_song() {
        let mut d = Demo::new();
        let mut t = 10.0;
        d.concert(0);
        run(&mut d, &mut t, 1.0);
        let (songs, skips) = (d.songs, d.skips);
        d.forward();
        let len = "QUEEN\nSONG".len();
        d.text_buf[..len].copy_from_slice(b"QUEEN\nSONG");
        d.set_skipped_track(len);
        run(&mut d, &mut t, 1.0);
        assert_eq!(d.track, Some(("QUEEN".to_string(), "SONG".to_string())), "its name shows");
        assert_eq!(d.songs, songs, "the show moves on once, for the arrow");
        assert_eq!(d.skips, skips.wrapping_add(1));
        d.set_track(len);
        assert_eq!(d.songs, songs + 1, "any other song still counts");
    }

    #[test]
    fn a_concert_is_the_same_show_every_time() {
        // whatever the page seeded and whichever demo played before, the show looks the same
        let show = |seed: u32| {
            let mut d = Demo::new();
            d.seed(seed);
            d.random_demo();
            let mut t = 10.0;
            run(&mut d, &mut t, 2.0);
            d.concert(0);
            run(&mut d, &mut t, 20.0);
            d.fb.px.clone()
        };
        assert!(show(1) == show(0xBEEF), "two starts of the rock concert drew different frames");
    }

    #[test]
    fn the_secret_show_plays_eight_minutes_with_its_dedication() {
        let mut d = Demo::new();
        let mut t = 10.0;
        d.set_demo(5);
        let note = "abc: slava ukraini! ♥";
        d.text_buf[..note.len()].copy_from_slice(note.as_bytes());
        d.set_concert_note(note.len());
        assert_eq!(d.concert_note, "ABC: SLAVA UKRAINI!", "what the font cannot draw goes");
        d.concert(2);
        run(&mut d, &mut t, 1.0);
        assert_eq!(d.state().2, "SECRET SHOW");
        t += 470.0;
        run(&mut d, &mut t, 1.0);
        assert!(d.concert_left() > 0.0 && d.concert_left() < 15.0, "{} s left", d.concert_left());
        run(&mut d, &mut t, 15.0);
        assert_eq!(d.concert_left(), 0.0);
        assert_eq!(d.state().0, 5);
        d.set_concert_note(0);
        assert_eq!(d.concert_note, "");
    }

    #[test]
    fn the_swedish_party_plays_an_hour() {
        let mut d = Demo::new();
        let mut t = 10.0;
        d.set_demo(5);
        d.concert(4);
        run(&mut d, &mut t, 1.0);
        assert_eq!(d.state().2, "SVENSK FEST");
        t += 3580.0;
        run(&mut d, &mut t, 1.0);
        assert!(d.concert_left() > 0.0 && d.concert_left() < 25.0, "{} s left", d.concert_left());
        run(&mut d, &mut t, 25.0);
        assert_eq!(d.concert_left(), 0.0);
        assert_eq!(d.state().0, 5);
        assert!(d.recipes.iter().all(|r| r.parts.iter().all(|p| d.defs[p.0].name != "SVENSK FEST")), "never inside a demo");
    }

    #[test]
    fn the_ukraine_show_plays_ten_minutes() {
        let mut d = Demo::new();
        let mut t = 10.0;
        d.set_demo(3);
        d.concert(1);
        run(&mut d, &mut t, 1.0);
        assert_eq!(d.state().2, "UKRAINE LIVE");
        t += 590.0;
        run(&mut d, &mut t, 1.0);
        assert!(d.concert_left() > 0.0 && d.concert_left() < 15.0, "{} s left", d.concert_left());
        run(&mut d, &mut t, 15.0);
        assert_eq!(d.concert_left(), 0.0);
        assert_eq!(d.state().0, 3);
        assert!(d.recipes.iter().all(|r| r.parts.iter().all(|p| d.defs[p.0].name != "UKRAINE LIVE")), "never inside a demo");
    }

    #[test]
    fn the_kite_show_plays_as_long_as_the_record() {
        let mut d = Demo::new();
        let mut t = 10.0;
        d.set_demo(5);
        d.concert(3);
        run(&mut d, &mut t, 1.0);
        assert_eq!(d.state().2, "KITE LIVE");
        t += 87.0 * 60.0;
        run(&mut d, &mut t, 1.0);
        assert!(d.concert_left() > 0.0 && d.concert_left() < 15.0, "{} s left", d.concert_left());
        run(&mut d, &mut t, 15.0);
        assert_eq!(d.concert_left(), 0.0);
        assert_eq!(d.state().0, 5);
        assert!(d.recipes.iter().all(|r| r.parts.iter().all(|p| d.defs[p.0].name != "KITE LIVE")), "never inside a demo");
    }

    #[test]
    fn the_unplugged_show_plays_as_long_as_the_record() {
        let mut d = Demo::new();
        let mut t = 10.0;
        d.set_demo(5);
        d.concert(5);
        run(&mut d, &mut t, 1.0);
        assert_eq!(d.state().2, "UNPLUGGED LIVE");
        t += 3220.0;
        run(&mut d, &mut t, 1.0);
        assert!(d.concert_left() > 0.0 && d.concert_left() < 15.0, "{} s left", d.concert_left());
        run(&mut d, &mut t, 15.0);
        assert_eq!(d.concert_left(), 0.0);
        assert_eq!(d.state().0, 5);
        assert!(d.recipes.iter().all(|r| r.parts.iter().all(|p| d.defs[p.0].name != "UNPLUGGED LIVE")), "never inside a demo");
    }

    #[test]
    fn the_hultsfred_show_plays_as_long_as_the_record() {
        let mut d = Demo::new();
        let mut t = 10.0;
        d.set_demo(5);
        d.concert(8);
        run(&mut d, &mut t, 1.0);
        assert_eq!(d.state().2, "HULTSFRED LIVE");
        assert!(d.eggs.july, "no December snow over a July festival");
        t += 4240.0;
        run(&mut d, &mut t, 1.0);
        assert!(d.concert_left() > 0.0 && d.concert_left() < 15.0, "{} s left", d.concert_left());
        run(&mut d, &mut t, 15.0);
        assert_eq!(d.concert_left(), 0.0);
        assert_eq!(d.state().0, 5);
        assert!(!d.eggs.july, "the demos after it have their snow back");
        assert!(d.recipes.iter().all(|r| r.parts.iter().all(|p| d.defs[p.0].name != "HULTSFRED LIVE")), "never inside a demo");
    }

    #[test]
    fn every_demo_starts_and_switches() {
        let mut d = Demo::new();
        let mut t = 10.0;
        for i in 0..d.count() {
            d.set_demo(i);
            run(&mut d, &mut t, 0.3);
            assert_eq!(d.state().0, i);
            d.next_part();
            run(&mut d, &mut t, 0.2);
            assert_eq!(d.state().1, 1, "demo {i} should be on part 2");
        }
    }

    #[test]
    fn demo_ends_into_next_and_pictures_slip_in() {
        let mut d = Demo::new();
        let mut t = 10.0;
        run(&mut d, &mut t, 0.5);
        let n = d.recipes[0].parts.len();
        for _ in 0..n {
            d.next_part();
        }
        assert_eq!(d.state().0, 1, "after the last part comes the next demo");
        // a picture arrives: the next switch shows it
        let len = "ABBA\nSOS".len();
        d.text_buf[..len].copy_from_slice(b"ABBA\nSOS");
        d.set_track(len);
        d.image_buf.fill(rgb(200, 40, 40));
        d.image_ready(0);
        d.next_part();
        assert!(d.state().3, "a new picture should get its own part");
        run(&mut d, &mut t, 1.0);
        d.next_part();
        assert!(!d.state().3);
    }

    #[test]
    fn promo_is_seldom_and_github_rarer() {
        assert_eq!(promo_at(10.0), None, "nothing in the first minutes");
        assert!(promo_at(242.0).is_some());
        let secs = (0..3600).filter(|&s| promo_at(s as f32).is_some()).count();
        assert!(secs <= 3600 / 50, "on screen at most 2% of an hour, got {secs} s");
        let starts = (0..3600).filter_map(|s| promo_at(s as f32)).filter(|p| p.1 < 1.0);
        let github = starts.filter(|p| p.0 % 3 == 2).count();
        assert_eq!(github, 2, "the GitHub address about every 20 minutes");
        assert!(HOME.chars().all(|c| crate::font::glyph(c) != [0; 7]));
        assert!(SHARE_LINES.iter().flat_map(|l| l.chars()).all(|c| c == ' ' || crate::font::glyph(c) != [0; 7]));
    }

    #[test]
    fn guests_are_asked_for_party_photos_under_the_qr_code_and_in_the_band() {
        assert!(crate::font::text_width(PHOTO_LINE, 1, true) <= WI - 8, "fits under the QR code");
        let shown: Vec<&str> = (0..3600)
            .filter_map(|s| promo_at(s as f32))
            .filter(|p| p.1 < 1.0 && p.0 % 3 != 2)
            .map(|p| SHARE_LINES[p.0 as usize % SHARE_LINES.len()])
            .collect();
        assert_eq!(shown.first().copied(), Some(SHARE_LINES[0]));
        assert!(shown.contains(&PHOTO_LINE), "the photo ask comes within the first hour: {shown:?}");
    }

    #[test]
    fn qr_shows_for_ten_seconds() {
        let mut d = Demo::new();
        let mut t = 10.0;
        run(&mut d, &mut t, 0.5);
        assert!(d.qr.as_ref().is_some_and(|q| q.size == 25));
        d.toggle_qr();
        run(&mut d, &mut t, 2.0);
        // the card is white in the middle of the top area
        assert_eq!(d.fb.px[(14 * W) + W / 2] & 0x00FF_FFFF, 0x00FF_FFFF);
        run(&mut d, &mut t, 9.0);
        assert!(d.qr_since.is_none(), "gone after 10 s");
    }

    #[test]
    fn a_link_qr_shows_for_half_a_minute_then_q_shows_the_site_again() {
        let mut d = Demo::new();
        let mut t = 10.0;
        run(&mut d, &mut t, 0.5);
        let link = b"https://ufoscene.net/#spotify=0123456789abcdef0123456789abcdef";
        d.text_buf[..link.len()].copy_from_slice(link);
        assert!(d.show_link_qr(link.len()));
        let size = d.link_qr.as_ref().map(|q| q.size).unwrap();
        assert!(size > 25, "a bigger code than the site's: {size}");
        // the card and the two lines under it fit on the screen at 3 pixels a module
        assert!(10 + (size as i32 + 6) * 3 + 8 + 39 + 8 <= HI, "{size} modules do not fit");
        for l in LINK_QR_LINES {
            assert!(font::text_width(l, 1, true) <= WI - 8, "{l} fits");
        }
        run(&mut d, &mut t, 2.0);
        assert_eq!(d.fb.px[(14 * W) + W / 2] & 0x00FF_FFFF, 0x00FF_FFFF, "the white card is up");
        run(&mut d, &mut t, 20.0);
        assert!(d.qr_since.is_some(), "still up after 22 s");
        run(&mut d, &mut t, 10.0);
        assert!(d.qr_since.is_none() && d.link_qr.is_none(), "gone after 30 s");
        d.toggle_qr();
        assert!(d.qr_since.is_some() && d.link_qr.is_none(), "Q brings the site's own code");
    }

    #[test]
    fn a_link_too_long_for_a_qr_code_shows_nothing() {
        let mut d = Demo::new();
        let link = [b'a'; 200];
        d.text_buf[..200].copy_from_slice(&link);
        assert!(!d.show_link_qr(200));
        assert!(d.qr_since.is_none());
    }

    #[test]
    fn scroll_extra_line_is_added_and_removed() {
        let mut d = Demo::new();
        let line = b"LIKE IT? SHARE IT AT UFOSCENE.NET";
        d.text_buf[..line.len()].copy_from_slice(line);
        d.set_scroll_extra(line.len());
        assert!(d.scroll_text().ends_with("UFOSCENE.NET"));
        d.set_scroll_extra(0);
        assert_eq!(d.scroll_text(), d.recipes[d.current()].text);
    }

    #[test]
    fn parts_switch_on_their_own() {
        let mut d = Demo::new();
        let mut t = 10.0;
        run(&mut d, &mut t, 50.0);
        assert!(d.state().1 >= 1, "the first part should have ended within 45 s");
    }
}
