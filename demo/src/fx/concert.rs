//! A pixel rock concert, half an hour long: a four-piece band on a stage under a lighting
//! truss, a big LED wall behind them, speaker stacks, and a crowd that jumps, claps and holds
//! up lighters to whatever is playing. Started from the page (C, `ufo.concert()`, or
//! `#concert` in the address), it plays for [`SECONDS`] and then the demos carry on.
//!
//! The show runs in acts: the doors open in the dark, then a clap-along, a light show,
//! pyro, a disco with a mirror ball, a stadium wave, a guitar solo, a piano ballad and a
//! finale with fireworks and confetti, then the band takes a bow. With song names coming
//! from Spotify (or Last.fm, or the radio) every new song starts the next act; without
//! them the acts change every few minutes. The artist's photo, when there is one, shows on
//! the LED wall. The band itself is made up: any music can play this stage, but the setlist
//! is Queen's, so QUEEN comes up on the LED wall now and then.
//!
//! A second show, UKRAINE LIVE (E on the page, `#ukraine`), is ten minutes of Ukraine's
//! three Eurovision winners, one act each, staged after their Eurovision performances: fire,
//! big drums and trembita horns for Wild Dances (2004), a tree growing across the dark stage
//! for 1944 (2016), embroidery, a flute, a breakdancer and a pink bucket hat for Stefania
//! (2022), and a blue and yellow finale. The performers stay the same made-up pixel band.
//!
//! A third, SECRET SHOW, is the easter egg that donors to Ukraine's defence get on
//! pi.ufoscene.net: eight minutes of the rock stage with a UFO hovering over the band and the
//! page's dedication (`Ctx::text`, see `Demo::set_concert_note`) on the LED wall now and then.
//! The page opens it with a secret code, or for everyone at a booked public concert.
//!
//! A fourth, KITE LIVE (K on the page, `ufoscene.net/kite`), is inspired by the Swedish
//! synth duo Kite's homecoming concert in the Dalhalla quarry near Rättvik on 2 September
//! 2023, and lasts as long as the record of it, *Live At Dalhalla* (1:27:10, 17 songs). It
//! has a stage of its own (`dalhalla`): limestone walls and pines around a lake, the sky going
//! from dusk to night, and one act per song, among them the eight red signal flares lit on
//! the rock face before Glassy Eyes.
//!
//! A fifth, SVENSK FEST (S on the page, `#party`), is an hour-long Swedish party: the rock
//! concert's acts, going round again, to a setlist of Swedish party hits from the 80s and 90s,
//! one song per artist (`web/playlists/party.txt`), ending with a TACK! bow.
//!
//! A sixth, UNPLUGGED LIVE (A on the page, `#unplugged`), is staged after Nirvana's MTV
//! Unplugged taping in New York on 18 November 1993, and lasts as long as the record of it,
//! *MTV Unplugged in New York* (53:50, 14 songs). It has a stage of its own (`unplugged`):
//! dark drapes, a crystal chandelier, candles and stargazer lilies, the band seated with
//! acoustic guitars, a cello and brushes, filmed in slow shots with a close-up of the
//! singer now and then.
//!
//! A seventh, PIANOBASSO, an easter egg (BASSO typed on the page, no button), is the Swedish duo
//! PianoBasso, piano and ståbas, playing their record *Tranquillo IV* (2026) in a stone church
//! by candle light, one act per piece, as long as the record (31:23, 9 pieces). It has a stage
//! of its own (`pianobasso`), filmed in slow shots of its own.
//!
//! An eighth, MUSIKHJÄLPEN LIVE (M on the page, `ufoscene.net/musikhjalpen`), is for watching
//! along with Sweden's week-long charity broadcast Musikhjälpen: a glass studio in a snowy town
//! square (`musikhjalpen`). It has no setlist; the page listens to the broadcast, and the stage
//! shows a concert with the crowd dancing outside while music plays, and the hosts at their
//! desk while they talk (`Audio::talk`).
//!
//! A ninth, HULTSFRED LIVE (L on the page, `ufoscene.net/hultsfred`), puts Rage Against the
//! Machine's *Live at the Grand Olympic Auditorium* (Los Angeles, 2000; 16 songs, 1:10:51) on the
//! Hawaii stage of the Hultsfred festival as it looked in 2009: a black festival stage by
//! lake Hulingen on a light July night, one act per song, with a circle pit in the crowd. It
//! has a stage of its own (`hultsfred`), filmed by the same camera crew as the rock stage.
//!
//! The four shows on the rock stage are filmed rather than shown from one seat: the stage
//! is drawn whole and a camera crew (`camera`) cuts between the band, the LED wall and the
//! crowd on the beat, flies over the stage between shots and sways a little like a hand-held
//! camera. Kite's quarry is shown whole, as it was.
//!
//! Like the Christmas scene none of them is in `all()`, so the 100 demos stay as they are.

mod camera;

use std::f32::consts::TAU;

use super::*;
use crate::font;
use camera::{Camera, Cue, Spots};

mod dalhalla;
mod hultsfred;
mod musikhjalpen;
mod pianobasso;
mod unplugged;

/// How long the rock concert lasts, in seconds.
pub const SECONDS: f32 = 30.0 * 60.0;
/// How long the Ukraine show lasts: three songs, about three minutes each.
pub const UKRAINE_SECONDS: f32 = 10.0 * 60.0;
/// How long the secret show lasts.
pub const SECRET_SECONDS: f32 = 8.0 * 60.0;
/// Kite at Dalhalla: the songs of the record *Live At Dalhalla* (2026), in order, with their
/// lengths in seconds (from the record's track list). Songs 8 and 17 were played from tape.
pub const KITE_SONGS: [(&str, f32); 17] = [
    ("REMEMBER ME", 510.4),
    ("CHANGING", 205.1),
    ("TRUE COLOURS", 357.1),
    ("BOCELLI", 308.3),
    ("HAND OUT THE DRUGS", 385.9),
    ("HILLS", 383.4),
    ("DON'T TAKE THE LIGHT AWAY", 348.7),
    ("DON'T DANCE", 240.0),
    ("DANCE AGAIN", 355.3),
    ("TEENAGE BLISS", 212.8),
    ("GLASSY EYES", 184.6),
    ("I CAN'T STAND", 260.8),
    ("IF YOU WANT ME", 335.3),
    ("PANIC MUSIC", 285.8),
    ("JONNY BOY", 235.7),
    ("NOCTURNE", 373.5),
    ("CANNIBAL HOLOCAUST", 247.4),
];
/// How long the Kite show lasts: the whole record, 1:27:10.
pub const KITE_SECONDS: f32 = 5230.0;
/// How long the Swedish party lasts: an hour of 80s and 90s hits.
pub const PARTY_SECONDS: f32 = 60.0 * 60.0;
/// Nirvana's MTV Unplugged: the songs of the record *MTV Unplugged in New York* (1994), in
/// the order they were played on 18 November 1993, with their lengths in seconds.
pub const UNPLUGGED_SONGS: [(&str, f32); 14] = [
    ("ABOUT A GIRL", 217.0),
    ("COME AS YOU ARE", 253.0),
    ("JESUS DOESN'T WANT ME FOR A SUNBEAM", 277.0),
    ("THE MAN WHO SOLD THE WORLD", 260.0),
    ("PENNYROYAL TEA", 220.0),
    ("DUMB", 172.0),
    ("POLLY", 196.0),
    ("ON A PLAIN", 224.0),
    ("SOMETHING IN THE WAY", 241.0),
    ("PLATEAU", 218.0),
    ("OH ME", 206.0),
    ("LAKE OF FIRE", 175.0),
    ("ALL APOLOGIES", 263.0),
    ("WHERE DID YOU SLEEP LAST NIGHT", 308.0),
];
/// How long the acoustic show lasts: the whole record, 53:50.
pub const UNPLUGGED_SECONDS: f32 = 3230.0;
/// PianoBasso: the pieces of the record *Tranquillo IV* (2026), in order, with their lengths
/// in seconds. Their composers are in `pianobasso::COMPOSERS`.
pub const PIANOBASSO_SONGS: [(&str, f32); 9] = [
    ("GNOSSIENNE NO. 1", 223.0),
    ("PRELUDE, CELLO SUITE NO. 1", 198.0),
    ("INTERLUDE", 51.0),
    ("PRELUDE IN E MINOR", 147.0),
    ("IN A MONASTERY GARDEN", 296.0),
    ("ADAGIO IN G MINOR", 276.0),
    ("O MIO BABBINO CARO", 165.0),
    ("MELODIE", 230.0),
    ("LARGO IN F MINOR", 297.0),
];
/// How long the PianoBasso show lasts: the whole record, 31:23.
pub const PIANOBASSO_SECONDS: f32 = 1883.0;
/// How long the Musikhjälpen show lasts: an evening in front of the broadcast. The page can
/// start it again; the broadcast itself goes on for six days.
pub const MUSIKHJALPEN_SECONDS: f32 = 6.0 * 60.0 * 60.0;
/// Hultsfred: the songs of Rage Against the Machine's record *Live at the Grand Olympic
/// Auditorium* (recorded on 12 and 13 September 2000), in the record's order, with their
/// lengths in seconds.
pub const HULTSFRED_SONGS: [(&str, f32); 16] = [
    ("BULLS ON PARADE", 317.0),
    ("BULLET IN THE HEAD", 329.0),
    ("BORN OF A BROKEN MAN", 260.0),
    ("KILLING IN THE NAME", 303.0),
    ("CALM LIKE A BOMB", 290.0),
    ("TESTIFY", 202.0),
    ("BOMBTRACK", 246.0),
    ("WAR WITHIN A BREATH", 202.0),
    ("I'M HOUSIN'", 287.0),
    ("SLEEP NOW IN THE FIRE", 251.0),
    ("PEOPLE OF THE SUN", 147.0),
    ("GUERRILLA RADIO", 234.0),
    ("KICK OUT THE JAMS", 201.0),
    ("KNOW YOUR ENEMY", 318.0),
    ("NO SHELTER", 239.0),
    ("FREEDOM", 425.0),
];
/// How long the Hultsfred show lasts: the whole record, 1:10:51.
pub const HULTSFRED_SECONDS: f32 = 4251.0;
/// The shows the page can start (`Demo::concert`): the scene's name and its length.
pub const SHOWS: [(&str, f32); 9] = [
    ("LIVE CONCERT", SECONDS),
    ("UKRAINE LIVE", UKRAINE_SECONDS),
    ("SECRET SHOW", SECRET_SECONDS),
    ("KITE LIVE", KITE_SECONDS),
    ("SVENSK FEST", PARTY_SECONDS),
    ("UNPLUGGED LIVE", UNPLUGGED_SECONDS),
    ("PIANOBASSO", PIANOBASSO_SECONDS),
    ("MUSIKHJÄLPEN", MUSIKHJALPEN_SECONDS),
    ("HULTSFRED LIVE", HULTSFRED_SECONDS),
];
/// Every show starts from this seed and plays in this palette, so the crowd, the camera's
/// cuts and the light colours are the same each time it is put on.
pub const SEED: u32 = 1;
pub const PALETTE: usize = 3;
/// The dedication shows on the LED wall this long, every `NOTE_EVERY` seconds.
const NOTE_FOR: f32 = 8.0;
const NOTE_EVERY: f32 = 30.0;
/// The rock concert's setlist is Queen's: QUEEN on the LED wall this long, every `NAME_EVERY`
/// seconds, and the camera goes to the wall to show it.
const NAME_FOR: f32 = 6.0;
const NAME_EVERY: f32 = 45.0;
/// The dark minute before the lights go up (here: seconds).
const DOORS: f32 = 8.0;
/// The band takes its bow in the last seconds.
const GOODBYE: f32 = 18.0;
/// A song change in the opening seconds is the first song arriving, not a new one.
const FIRST_SONG: f32 = 25.0;

pub fn def() -> Def {
    Def { name: SHOWS[0].0, flags: VECTOR | OWN_TEXT, make: |s| Box::new(Concert::new(s, Show::Rock)) }
}

pub fn ukraine_def() -> Def {
    Def { name: SHOWS[1].0, flags: VECTOR | OWN_TEXT, make: |s| Box::new(Concert::new(s, Show::Ukraine)) }
}

pub fn secret_def() -> Def {
    Def { name: SHOWS[2].0, flags: VECTOR | OWN_TEXT, make: |s| Box::new(Concert::new(s, Show::Secret)) }
}

pub fn kite_def() -> Def {
    Def { name: SHOWS[3].0, flags: VECTOR | OWN_TEXT, make: |s| Box::new(Concert::new(s, Show::Kite)) }
}

pub fn party_def() -> Def {
    Def { name: SHOWS[4].0, flags: VECTOR | OWN_TEXT, make: |s| Box::new(Concert::new(s, Show::Party)) }
}

pub fn unplugged_def() -> Def {
    Def { name: SHOWS[5].0, flags: VECTOR | OWN_TEXT, make: |s| Box::new(Concert::new(s, Show::Unplugged)) }
}

pub fn pianobasso_def() -> Def {
    Def { name: SHOWS[6].0, flags: VECTOR | OWN_TEXT, make: |s| Box::new(Concert::new(s, Show::PianoBasso)) }
}

pub fn musikhjalpen_def() -> Def {
    Def { name: SHOWS[7].0, flags: VECTOR | OWN_TEXT, make: |s| Box::new(Concert::new(s, Show::Musikhjalpen)) }
}

pub fn hultsfred_def() -> Def {
    Def { name: SHOWS[8].0, flags: VECTOR | OWN_TEXT, make: |s| Box::new(Concert::new(s, Show::Hultsfred)) }
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum Show {
    Rock,
    Ukraine,
    /// The donors' easter egg: the rock stage, shorter, with a UFO and a dedication.
    Secret,
    Kite,
    /// Svensk fest: Swedish party hits of the 80s and 90s, an hour of the rock acts.
    Party,
    /// MTV Unplugged in New York: candles, lilies and a chandelier, the band seated.
    Unplugged,
    /// PianoBasso, Tranquillo IV: piano and ståbas in a stone church by candle light.
    PianoBasso,
    /// Musikhjälpen: the glass studio on the square, music or talk as the broadcast goes.
    Musikhjalpen,
    /// Hultsfred: the Hawaii stage by the lake in July 2009, Rage Against the Machine's set.
    Hultsfred,
}

#[derive(Clone, Copy, PartialEq, Debug)]
enum Act {
    Clap,
    Lights,
    Pyro,
    Disco,
    Stadium,
    Solo,
    Ballad,
    /// Ukraine 2004: fire, big drums and trembita horns.
    WildDances,
    /// Ukraine 2016: a tree grows across the dark stage.
    Tree,
    /// Ukraine 2022: embroidery, a flute, a breakdancer, a pink bucket hat.
    Stefania,
    Finale,
    /// Kite: the opener at dusk, white beams fanning slowly up into the evening sky.
    Dusk,
    /// Kite: laser fans over the lake and the crowd, onto the quarry walls.
    Lasers,
    /// Kite: the quarry walls flooded in slowly turning colours.
    Walls,
    /// Kite: searchlights from the stage straight up into the night, sweeping.
    Sky,
    /// Kite: white strobes on the beat.
    Strobe,
    /// Kite: one spot on the singer, phone lights all over the crowd.
    Spot,
    /// Kite: a song from tape. The band is off and the lights play on their own.
    Tape,
    /// Kite, Glassy Eyes: eight red signal flares burning on the quarry wall.
    Flares,
    /// Kite, Nocturne: fireworks over the quarry rim, mirrored in the lake.
    Fireworks,
    /// Unplugged: the band in the candle light.
    Candles,
    /// Unplugged, Jesus Doesn't Want Me for a Sunbeam: the bass player on the accordion.
    Accordion,
    /// Unplugged, Pennyroyal Tea: the singer alone in one spot, the band in the dark.
    Alone,
    /// Unplugged, Something in the Way: the lights down to blue, only the candles warm.
    Hush,
    /// Unplugged: two guests sit in with guitars for three of their own songs.
    Guests,
    /// Unplugged, Where Did You Sleep Last Night: the last song, ending in the long cry.
    Sleep,
    /// PianoBasso: piano and bass together.
    Duo,
    /// PianoBasso, Interlude: the bass alone, the piano in the dark.
    Interlude,
    /// PianoBasso, the Largo: the last piece, the church going down to the candles.
    Largo,
    /// Hultsfred: the whole band flat out, red and white, the star on the backdrop.
    Riot,
    /// Hultsfred: a song that simmers and then goes off; the star fills up as it gets loud.
    Build,
    /// Hultsfred, Born of a Broken Man: blue, slow, lighters up.
    Brood,
    /// Hultsfred, Killing in the Name: a fist on the backdrop and fists all over the crowd.
    Fists,
    /// Hultsfred, Bombtrack and Sleep Now in the Fire: columns of fire, the star burning.
    Burn,
    /// Hultsfred, I'm Housin' and People of the Sun: a golden sun turning behind the band.
    Sun,
    /// Hultsfred, Guerrilla Radio and No Shelter: rings going out from the star, green light.
    Radio,
    /// Hultsfred, Freedom: the last song, from simmering to everything at once.
    Freedom,
}

/// How a show runs: its acts (the finale last), how long it lasts, how long an act lasts
/// without song names, until when the acts go round again, and when the finale starts
/// whatever plays. A show with `songs` has one act per song, played once and in order, each
/// as long as its song.
struct Plan {
    acts: &'static [Act],
    length: f32,
    slot: f32,
    round_until: f32,
    finale_from: f32,
    songs: &'static [(&'static str, f32)],
}

impl Plan {
    /// How long act `i` lasts when no song names come in.
    fn slot(&self, i: usize) -> f32 {
        self.songs.get(i).map_or(self.slot, |s| s.1)
    }
}

const ROCK: Plan = Plan {
    acts: &[Act::Clap, Act::Lights, Act::Pyro, Act::Disco, Act::Stadium, Act::Solo, Act::Ballad, Act::Finale],
    length: SECONDS,
    slot: 224.0,
    round_until: SECONDS - 600.0,
    finale_from: SECONDS - 150.0,
    songs: &[],
};

const UKRAINE: Plan = Plan {
    acts: &[Act::WildDances, Act::Tree, Act::Stefania, Act::Finale],
    length: UKRAINE_SECONDS,
    slot: 184.0,
    round_until: UKRAINE_SECONDS - 600.0,
    finale_from: UKRAINE_SECONDS - 40.0,
    songs: &[],
};

/// Kite at Dalhalla: one act per song of `KITE_SONGS`; the last (from tape) is the goodbye.
const KITE: Plan = Plan {
    acts: &[
        Act::Dusk,
        Act::Lasers,
        Act::Walls,
        Act::Sky,
        Act::Strobe,
        Act::Walls,
        Act::Spot,
        Act::Tape,
        Act::Lasers,
        Act::Sky,
        Act::Flares,
        Act::Strobe,
        Act::Walls,
        Act::Lasers,
        Act::Sky,
        Act::Fireworks,
        Act::Tape,
    ],
    length: KITE_SECONDS,
    slot: 300.0,
    round_until: KITE_SECONDS - 600.0,
    finale_from: KITE_SECONDS - 247.4,
    songs: &KITE_SONGS,
};

/// MTV Unplugged in New York: one act per song of `UNPLUGGED_SONGS`; the last is the finale.
const UNPLUGGED: Plan = Plan {
    acts: &[
        Act::Candles,
        Act::Candles,
        Act::Accordion,
        Act::Candles,
        Act::Alone,
        Act::Candles,
        Act::Candles,
        Act::Candles,
        Act::Hush,
        Act::Guests,
        Act::Guests,
        Act::Guests,
        Act::Candles,
        Act::Sleep,
    ],
    length: UNPLUGGED_SECONDS,
    slot: 240.0,
    round_until: UNPLUGGED_SECONDS - 600.0,
    finale_from: UNPLUGGED_SECONDS - 308.0,
    songs: &UNPLUGGED_SONGS,
};

/// PianoBasso, Tranquillo IV: one act per piece of `PIANOBASSO_SONGS`; the Largo is the last.
const PIANOBASSO: Plan = Plan {
    acts: &[Act::Duo, Act::Duo, Act::Interlude, Act::Duo, Act::Duo, Act::Duo, Act::Duo, Act::Duo, Act::Largo],
    length: PIANOBASSO_SECONDS,
    slot: 210.0,
    round_until: PIANOBASSO_SECONDS - 600.0,
    finale_from: PIANOBASSO_SECONDS - 297.0,
    songs: &PIANOBASSO_SONGS,
};

/// Musikhjälpen: no songs of its own. An act is a band's turn in the glass house (a new
/// song from the page, or the clock, brings the next); the last is the goodbye.
const MUSIKHJALPEN: Plan = Plan {
    acts: &[Act::Lights, Act::Lights, Act::Lights, Act::Lights, Act::Finale],
    length: MUSIKHJALPEN_SECONDS,
    slot: 600.0,
    round_until: MUSIKHJALPEN_SECONDS - 120.0,
    finale_from: MUSIKHJALPEN_SECONDS - GOODBYE,
    songs: &[],
};

/// Hultsfred: one act per song of `HULTSFRED_SONGS`; Freedom is the finale.
const HULTSFRED: Plan = Plan {
    acts: &[
        Act::Riot,
        Act::Build,
        Act::Brood,
        Act::Fists,
        Act::Build,
        Act::Riot,
        Act::Burn,
        Act::Riot,
        Act::Sun,
        Act::Burn,
        Act::Sun,
        Act::Radio,
        Act::Strobe,
        Act::Build,
        Act::Radio,
        Act::Freedom,
    ],
    length: HULTSFRED_SECONDS,
    slot: 265.0,
    round_until: HULTSFRED_SECONDS - 600.0,
    finale_from: HULTSFRED_SECONDS - 425.0,
    songs: &HULTSFRED_SONGS,
};

const SECRET: Plan = Plan {
    acts: &[Act::Lights, Act::Disco, Act::Pyro, Act::Stadium, Act::Solo, Act::Finale],
    length: SECRET_SECONDS,
    slot: 80.0,
    round_until: SECRET_SECONDS - 600.0,
    finale_from: SECRET_SECONDS - 60.0,
    songs: &[],
};

/// The rock concert's acts for a whole hour: after the ballad they go round again from the
/// light show right up to the finale, which comes with the last song.
const PARTY: Plan = Plan {
    acts: ROCK.acts,
    length: PARTY_SECONDS,
    slot: 224.0,
    round_until: PARTY_SECONDS - 150.0,
    finale_from: PARTY_SECONDS - 150.0,
    songs: &[],
};

impl Show {
    fn plan(self) -> &'static Plan {
        match self {
            Show::Rock => &ROCK,
            Show::Ukraine => &UKRAINE,
            Show::Secret => &SECRET,
            Show::Kite => &KITE,
            Show::Party => &PARTY,
            Show::Unplugged => &UNPLUGGED,
            Show::PianoBasso => &PIANOBASSO,
            Show::Musikhjalpen => &MUSIKHJALPEN,
            Show::Hultsfred => &HULTSFRED,
        }
    }
}

/// The dedication in lines that fit the LED wall at scale 1 (20 bold letters), broken at
/// spaces where it can be, at most three lines.
fn wall_lines(note: &str) -> Vec<String> {
    const MAX: usize = 20;
    let mut lines: Vec<String> = Vec::new();
    for word in note.split_whitespace() {
        let mut word: Vec<char> = word.chars().collect();
        while word.len() > MAX {
            lines.push(word.drain(..MAX).collect());
        }
        let word: String = word.into_iter().collect();
        match lines.last_mut() {
            Some(l) if l.chars().count() + 1 + word.chars().count() <= MAX => {
                l.push(' ');
                l.push_str(&word);
            }
            _ => lines.push(word),
        }
    }
    lines.truncate(3);
    lines
}

/// The colours of Ukraine's flag.
const BLUE: u32 = 0xFFBB_5B00;
const YELLOW: u32 = 0xFF00_D5FF;

/// Who won Eurovision for Ukraine with each act's song: artist, song, year, points. All
/// three came first. Shown beside the LED wall while the act plays.
fn winner(act: Act) -> Option<(&'static str, &'static str, &'static str, &'static str)> {
    match act {
        Act::WildDances => Some(("RUSLANA", "WILD DANCES", "2004", "280 POINTS")),
        Act::Tree => Some(("JAMALA", "1944", "2016", "534 POINTS")),
        Act::Stefania => Some(("KALUSH ORCHESTRA", "STEFANIA", "2022", "631 POINTS")),
        _ => None,
    }
}

/// The width of a caption column beside the LED wall, between it and a speaker stack.
const CAPTION_W: i32 = 72;

/// The lines of a caption column: (text, bold, colour). Long names go one word a line.
fn winner_lines(act: Act) -> [Vec<(&'static str, bool, u32)>; 2] {
    let Some((artist, song, year, points)) = winner(act) else { return [vec![], vec![]] };
    let white = rgb(255, 255, 255);
    let mut who: Vec<_> = if font::text_width(artist, 1, true) <= CAPTION_W {
        vec![(artist, true, YELLOW)]
    } else {
        artist.split(' ').map(|w| (w, true, YELLOW)).collect()
    };
    who.push((song, false, white));
    let how = vec![("1ST PLACE", true, YELLOW), ("EUROVISION", false, white), (year, false, white), (points, false, white)];
    [who, how]
}

// The stage, top to bottom.
const TRUSS_Y: i32 = 3;
const CANS: usize = 8;
const SCREEN: (i32, i32, i32, i32) = (120, 13, 144, 58); // x, y, w, h
const FLOOR_TOP: i32 = 118;
const FLOOR_EDGE: i32 = 141;
const CROWD_TOP: i32 = 147;
const RISER: (i32, i32, i32, i32) = (148, 110, 88, 9);
const FLAMES: [f32; 4] = [56.0, 100.0, 284.0, 328.0];

/// What a band member looks like. `style`: 0 short hair, 1 big curls, 2 long, 3 spiky.
#[derive(Clone, Copy)]
struct Look {
    skin: u32,
    hair: u32,
    style: u8,
    top: u32,
    legs: u32,
}

const SINGER: Look = Look { skin: 0xFF8C_ACE0, hair: 0xFF10_1420, style: 0, top: 0xFFF0_F5F5, legs: 0xFF28_1EC8 };
const GUITARIST: Look = Look { skin: 0xFF9C_BAE6, hair: 0xFF16_1C28, style: 1, top: 0xFF28_1E1E, legs: 0xFF23_1919 };
const BASSIST: Look = Look { skin: 0xFF96_B4E2, hair: 0xFF32_5478, style: 2, top: 0xFFC8_6E3C, legs: 0xFF3C_2828 };
/// Wild Dances: fur and red, long dark hair.
const WARRIOR: Look = Look { skin: 0xFF96_B4E0, hair: 0xFF0F_141E, style: 2, top: 0xFF28_4678, legs: 0xFF1E_1EA0 };
const DRUMMER: Look = Look { skin: 0xFFA0_BEEC, hair: 0xFF6E_C8E6, style: 3, top: 0xFF3C_3CDC, legs: 0xFF28_2828 };

/// Where the left and right hand are.
type Hands = ((f32, f32), (f32, f32));

/// One person in the crowd.
struct Fan {
    x: f32,
    row: usize,
    ph: f32,
    jump: f32,
    /// Holds up a phone or a lighter in the quiet parts.
    light: bool,
}

/// kind 0: spark (falls, fades), 1: confetti (flutters down), 2: ember (rises).
struct Bit {
    x: f32,
    y: f32,
    vx: f32,
    vy: f32,
    age: f32,
    life: f32,
    col: u32,
    kind: u8,
}

pub struct Concert {
    show: Show,
    act: usize,
    act_t0: f32,
    song: Option<u32>,
    skips: Option<u32>,
    /// When ← last went back an act (-1: never). After the finale's time, it holds the
    /// finale off.
    back_at: f32,
    /// Song names arrive, so they set the pace instead of the clock.
    by_song: bool,
    fans: Vec<Fan>,
    bits: Vec<Bit>,
    flames: [f32; 4],
    /// Mirror ball reflections: x phase, y, colour phase.
    dots: Vec<(f32, f32, f32)>,
    /// Yellow to white, for the Ukraine show's dancing letters over the blue.
    gold: Palette,
    rng: Rng,
    /// The whole stage, drawn every frame for the camera to film.
    stage: Fb,
    cam: Camera,
    /// Musikhjälpen: talk or music, and who speaks.
    mh: musikhjalpen::State,
    /// Hultsfred: how hard the band is playing right now.
    hf: hultsfred::State,
}

impl Concert {
    fn new(seed: u32, show: Show) -> Self {
        let mut rng = Rng::new(seed ^ 0x51AE);
        let mut fans = Vec::new();
        for row in 0..4 {
            let gap = 11.0 + row as f32 * 4.0;
            let mut x = -4.0 + rng.f() * gap;
            while x < W as f32 + 8.0 {
                fans.push(Fan { x, row, ph: rng.f() * TAU, jump: 0.4 + rng.f() * 0.6, light: rng.below(3) == 0 });
                x += gap * (0.8 + rng.f() * 0.4);
            }
        }
        let dots = (0..70).map(|_| (rng.f(), 6.0 + rng.f() * 200.0, rng.f())).collect();
        let gold = Palette::cosine([0.95, 0.85, 0.45], [0.05, 0.15, 0.4], [1.0, 1.0, 1.0], [0.0, 0.0, 0.0]);
        Concert { show, act: 0, act_t0: 0.0, song: None, skips: None, back_at: -1.0, by_song: false, fans, bits: Vec::new(), flames: [0.0; 4], dots, gold, rng, stage: Fb::new(), cam: Camera::new(seed), mh: musikhjalpen::State::default(), hf: hultsfred::State::default() }
    }

    /// ← during a show: back to the act before (the first act starts again).
    fn prev_act(&mut self, t: f32) {
        self.act = self.act.saturating_sub(1);
        self.act_t0 = t;
        self.back_at = t;
    }

    fn next_act(&mut self, t: f32) {
        // the finale waits for the end of the show; in a long show the acts go round again,
        // but a show with an act per song plays them once
        let p = self.show.plan();
        let finale = p.acts.len() - 1;
        let again = p.songs.is_empty() && self.act + 1 >= finale && t < p.round_until;
        self.act = if again { 1 } else { (self.act + 1).min(finale) };
        self.act_t0 = t;
    }

    /// Which act is on at `t`, moving on with the songs (or the clock), on every N and →,
    /// and back on every ←.
    fn follow(&mut self, t: f32, song: u32, skips: u32) {
        if let Some(s) = self.skips {
            // every press counts, even two in one frame
            let d = (skips.wrapping_sub(s) as i32).clamp(-16, 16);
            for _ in 0..d.unsigned_abs() {
                if d > 0 { self.next_act(t) } else { self.prev_act(t) }
            }
        }
        self.skips = Some(skips);
        let p = self.show.plan();
        match self.song {
            None => self.song = Some(song),
            Some(s) if s != song => {
                self.song = Some(song);
                // With an act per song the clock keeps each act exactly as long as its song,
                // so it is often a little ahead of the music (which starts some seconds after
                // the show): a song arriving just after the clock moved on is that act's song.
                let caught_up = !self.by_song && !p.songs.is_empty() && t - self.act_t0 < 30.0;
                if t > FIRST_SONG {
                    self.by_song = true;
                    if !caught_up {
                        self.next_act(t);
                    }
                }
            }
            _ => {}
        }
        let finale = p.acts.len() - 1;
        let age = t - self.act_t0;
        // songs set the pace; a song that never seems to end still gives way after 7 minutes
        // (or a minute after its own length, when the show knows it)
        let slot = p.slot(self.act);
        let longest = if p.songs.is_empty() { 420.0 } else { slot + 60.0 };
        if !self.by_song && age > slot {
            // on the clock: the next act starts when this one's time is up, not on the frame
            // after, so a long show with an act per song keeps time with its record
            self.next_act(self.act_t0 + slot);
        } else if age > longest {
            self.next_act(t);
        }
        // the finale closes the show whatever plays, unless ← went back from it
        if t > p.finale_from && self.act != finale && self.back_at < p.finale_from {
            self.act = finale;
            self.act_t0 = t;
        }
    }
}

// ---------------------------------------------------------------- drawing helpers

#[inline]
fn add_px(fb: &mut Fb, x: i32, y: i32, c: u32, k: f32) {
    if x < 0 || y < 0 || x >= WI || y >= HI || k <= 0.0 {
        return;
    }
    let i = y as usize * W + x as usize;
    let p = fb.px[i];
    let ch = |s: u32| {
        let v = ((p >> s) & 0xFF) as f32 + ((c >> s) & 0xFF) as f32 * k;
        (v.min(255.0) as u32) << s
    };
    fb.px[i] = 0xFF00_0000 | ch(0) | ch(8) | ch(16);
}

fn thick(fb: &mut Fb, x0: f32, y0: f32, x1: f32, y1: f32, c: u32, w: i32) {
    for dx in 0..w {
        for dy in 0..w {
            line(fb, x0 + dx as f32, y0 + dy as f32, x1 + dx as f32, y1 + dy as f32, c);
        }
    }
}

fn ellipse(fb: &mut Fb, cx: f32, cy: f32, rx: f32, ry: f32, c: u32) {
    for y in (cy - ry).floor() as i32..=(cy + ry).ceil() as i32 {
        let dy = (y as f32 + 0.5 - cy) / ry;
        if dy.abs() >= 1.0 {
            continue;
        }
        let hw = rx * (1.0 - dy * dy).sqrt();
        fb.hspan((cx - hw).round() as i32, (cx + hw).round() as i32, y, c);
    }
}

/// A soft additive glow.
fn glow(fb: &mut Fb, cx: f32, cy: f32, r: f32, c: u32, k: f32) {
    let ri = r.ceil() as i32;
    for dy in -ri..=ri {
        for dx in -ri..=ri {
            let d = ((dx * dx + dy * dy) as f32).sqrt() / r;
            if d < 1.0 {
                add_px(fb, cx as i32 + dx, cy as i32 + dy, c, k * (1.0 - d) * (1.0 - d));
            }
        }
    }
}

/// A light beam in the haze, from a lamp at (x0, y0) to a pool of light at (x1, y1).
#[allow(clippy::too_many_arguments)]
fn beam(fb: &mut Fb, x0: f32, y0: f32, x1: f32, y1: f32, w: f32, c: u32, k: f32) {
    if k <= 0.01 || y1 <= y0 {
        return;
    }
    for y in (y0.max(0.0) as i32)..=(y1.min(H as f32 - 1.0) as i32) {
        let s = (y as f32 - y0) / (y1 - y0);
        let cx = x0 + (x1 - x0) * s;
        let hw = 1.0 + w * s;
        let fade = k * (0.55 - 0.25 * s);
        for x in ((cx - hw).floor() as i32).max(0)..=((cx + hw).ceil() as i32).min(WI - 1) {
            let d = 1.0 - (x as f32 - cx).abs() / hw;
            if d > 0.0 {
                add_px(fb, x, y, c, fade * d * d);
            }
        }
    }
    // the pool where it lands
    for dy in -3..=3 {
        let hw = w * (1.0 - (dy as f32 / 3.5).powi(2)).sqrt();
        for x in (x1 - hw) as i32..=(x1 + hw) as i32 {
            add_px(fb, x, y1 as i32 + dy, c, k * 0.35 * (1.0 - (x as f32 - x1).abs() / hw.max(1.0)));
        }
    }
}

// ---------------------------------------------------------------- the band

#[derive(Clone, Copy)]
struct Pose {
    bob: f32,
    lean: f32,
    spread: f32,
    sit: bool,
}

/// Legs, shirt and head of a band member with feet at (x, feet). Returns the shoulders, so
/// an instrument can go on before the arms (`arms`).
fn body(fb: &mut Fb, x: f32, feet: f32, lk: &Look, p: Pose, k: f32) -> ((f32, f32), (f32, f32)) {
    let hip = feet - 14.0 + p.bob;
    let legs = scale(lk.legs, k);
    if p.sit {
        // on a stool, facing left (at the piano)
        fb.fill_rect(x as i32 - 3, hip as i32 + 2, 7, 2, scale(rgb(40, 30, 30), k));
        fb.fill_rect(x as i32, hip as i32 + 4, 1, (feet - hip - 4.0) as i32, scale(rgb(40, 30, 30), k));
        thick(fb, x - 1.0, hip, x - 8.0, hip, legs, 3);
        thick(fb, x - 8.0, hip, x - 8.0, feet - 1.0, legs, 3);
        fb.fill_rect(x as i32 - 11, feet as i32 - 1, 4, 2, scale(rgb(20, 16, 16), k));
    } else {
        thick(fb, x - 2.0, hip, x - p.spread - 1.0, feet - 1.0, legs, 3);
        thick(fb, x + 1.0, hip, x + p.spread, feet - 1.0, legs, 3);
        let shoe = scale(rgb(20, 16, 16), k);
        fb.fill_rect((x - p.spread - 3.0) as i32, feet as i32 - 1, 4, 2, shoe);
        fb.fill_rect((x + p.spread - 1.0) as i32, feet as i32 - 1, 4, 2, shoe);
    }
    let top = hip - 12.0;
    let shirt = scale(lk.top, k);
    for r in 0..=12 {
        let s = r as f32 / 12.0; // 0 at the shoulders
        let cx = x + p.lean * (1.0 - s);
        let half = 4.5 - s;
        fb.hspan((cx - half).round() as i32, (cx + half).round() as i32 + 1, (top + r as f32) as i32, shirt);
    }
    let sx = x + p.lean;
    head(fb, sx + p.lean * 0.3, top - 1.0, lk, k);
    ((sx - 4.0, top + 1.5), (sx + 4.0, top + 1.5))
}

fn head(fb: &mut Fb, cx: f32, neck: f32, lk: &Look, k: f32) {
    let skin = scale(lk.skin, k);
    let hair = scale(lk.hair, k);
    let (x0, y0) = ((cx - 2.5).round() as i32, (neck - 7.0).round() as i32);
    match lk.style {
        1 => ellipse(fb, cx + 0.5, neck - 4.5, 6.5, 6.0, hair),
        2 => fb.fill_rect(x0 - 1, y0, 8, 10, hair),
        _ => {}
    }
    fb.fill_rect(x0 + 2, y0 + 6, 2, 2, skin);
    fb.fill_rect(x0, y0 + 1, 6, 5, skin);
    fb.fill_rect(x0 + 1, y0 + 6, 4, 1, skin);
    match lk.style {
        0 => {
            fb.fill_rect(x0, y0, 6, 2, hair);
            fb.put(x0, y0 + 2, hair);
            fb.put(x0 + 5, y0 + 2, hair);
        }
        1 => fb.fill_rect(x0 - 1, y0 - 1, 8, 3, hair),
        2 => fb.fill_rect(x0, y0, 6, 2, hair),
        _ => {
            fb.fill_rect(x0, y0, 6, 2, hair);
            for i in 0..3 {
                fb.put(x0 + i * 2, y0 - 1, hair);
            }
        }
    }
    let eye = scale(rgb(30, 20, 20), k);
    fb.put(x0 + 1, y0 + 3, eye);
    fb.put(x0 + 4, y0 + 3, eye);
}

/// Both arms, from the shoulders to the hands.
fn arms(fb: &mut Fb, sh: ((f32, f32), (f32, f32)), hands: ((f32, f32), (f32, f32)), lk: &Look, k: f32) {
    let skin = scale(lk.skin, k);
    for (s, h) in [(sh.0, hands.0), (sh.1, hands.1)] {
        thick(fb, s.0, s.1, h.0, h.1, skin, 2);
        fb.fill_rect(h.0 as i32, h.1 as i32, 2, 2, skin);
    }
}

/// A guitar (or with `long` a bass) at the hip. Returns where the strumming and the
/// fretting hand go.
fn guitar(fb: &mut Fb, x: f32, hip: f32, col: u32, long: bool, tilt: f32, k: f32) -> ((f32, f32), (f32, f32)) {
    let (bx, by) = (x + 2.0, hip - 1.0);
    let len = if long { 20.0 } else { 16.0 };
    let (ex, ey) = (bx - len, by - len * 0.45 - tilt * 6.0);
    thick(fb, bx, by, ex, ey, scale(rgb(110, 70, 40), k), 2);
    fb.fill_rect(ex as i32 - 2, ey as i32 - 1, 3, 3, scale(rgb(60, 40, 30), k));
    ellipse(fb, bx, by + 0.5, 5.5, 4.0, scale(col, k));
    ellipse(fb, bx + 2.0, by + 1.5, 3.5, 3.0, scale(col, k * 0.8));
    fb.fill_rect(bx as i32 - 1, by as i32 - 1, 3, 2, scale(rgb(20, 20, 20), k));
    ((bx + 1.0, by - 1.0), (bx + (ex - bx) * 0.6, by + (ey - by) * 0.6))
}

/// A big frame drum held in front of the body. Returns the hand that beats it (on the
/// beat it is on the skin, then it swings up) and the hand that holds the rim.
fn frame_drum(fb: &mut Fb, x: f32, hip: f32, c: &Ctx, k: f32) -> ((f32, f32), (f32, f32)) {
    let (cx, cy) = (x, hip - 4.0);
    ellipse(fb, cx, cy, 5.0, 8.0, scale(rgb(90, 50, 25), k));
    ellipse(fb, cx, cy, 4.0, 7.0, scale(rgb(225, 200, 150), (k + c.a.pulse * 0.3).min(1.0)));
    fb.hspan(cx as i32 - 3, cx as i32 + 4, cy as i32, scale(rgb(170, 40, 30), k));
    ((cx + 3.0, cy - 2.0 - 9.0 * c.phase), (cx - 4.0, cy + 5.0))
}

/// A bucket hat on a band member whose shoulders are `sh` (see `body`).
fn bucket_hat(fb: &mut Fb, sh: Hands, lean: f32, col: u32, k: f32) {
    let hx = (sh.0 .0 + sh.1 .0) / 2.0 + lean * 0.3;
    let top = sh.0 .1 - 1.5;
    let (x0, y0) = ((hx - 2.5).round() as i32, (top - 8.0).round() as i32);
    let col = scale(col, k);
    fb.fill_rect(x0 - 1, y0 - 2, 8, 4, col);
    fb.fill_rect(x0 - 3, y0 + 2, 12, 1, col);
    fb.hspan(x0, x0 + 6, y0 - 2, scale(mix(col, rgb(255, 255, 255), 0.4), 1.0));
}

/// A breakdancer spinning on their head at (x, floor), legs circling in the air.
fn breakdancer(fb: &mut Fb, x: f32, floor: f32, t: f32, c: &Ctx, k: f32) {
    let spin = t * TAU * (0.8 + c.a.bass * 0.6);
    let skin = scale(rgb(220, 170, 135), k);
    let (hx, hy) = (x, floor - 2.0);
    let hip = (x, floor - 15.0);
    thick(fb, x - 1.0, hy - 4.0, hip.0 - 1.0, hip.1, scale(rgb(245, 245, 245), k), 3);
    ellipse(fb, hx, hy, 2.5, 2.5, skin);
    for off in [0.0, std::f32::consts::PI] {
        let a = spin + off;
        let foot = (hip.0 + a.cos() * 12.0, hip.1 - 5.0 + a.sin() * 3.0);
        let leg = if a.sin() > 0.0 { scale(rgb(30, 30, 40), k) } else { scale(rgb(60, 60, 80), k) };
        thick(fb, hip.0, hip.1, foot.0, foot.1, leg, 2);
    }
    for side in [-1.0, 1.0] {
        thick(fb, hx + side, hy - 5.0, hx + side * 6.0, floor, skin, 1);
    }
}

/// One branch of the 1944 tree and everything that grows out of it. `grow` counts the
/// levels that have grown so far (fractional: the newest level is still growing).
#[allow(clippy::too_many_arguments)]
fn branch(fb: &mut Fb, x: f32, y: f32, ang: f32, len: f32, depth: u32, grow: f32, t: f32, pulse: f32, seed: u32) {
    let shown = (grow - depth as f32).clamp(0.0, 1.0);
    if shown <= 0.0 {
        return;
    }
    let ang = ang + (t * 0.6 + depth as f32).sin() * 0.015 * depth as f32;
    let l = len * shown;
    let (ex, ey) = (x + ang.cos() * l, y + ang.sin() * l);
    let col = scale(mix(rgb(255, 205, 130), rgb(170, 20, 40), depth as f32 / 8.0), 0.7 + 0.3 * pulse);
    thick(fb, x, y, ex, ey, col, (4 - depth as i32 / 2).max(1));
    if depth >= 8 {
        // blossom at the tips, glowing with the music
        glow(fb, ex, ey, 3.0, rgb(255, 80, 110), 0.5 + 0.5 * pulse);
        return;
    }
    if shown < 1.0 {
        return;
    }
    let h = |n: u32| ((seed.wrapping_mul(2_654_435_761).wrapping_add(n * 40_503)) >> 16 & 0xFF) as f32 / 255.0;
    let spread = 0.32 + 0.3 * h(1);
    let ratio = 0.72 + 0.1 * h(2);
    branch(fb, ex, ey, ang - spread, len * ratio, depth + 1, grow, t, pulse, seed * 2);
    branch(fb, ex, ey, ang + spread * (0.8 + 0.3 * h(3)), len * ratio, depth + 1, grow, t, pulse, seed * 2 + 1);
}

// ---------------------------------------------------------------- the scene

impl Concert {
    fn colour(&self, act: Option<Act>, pal: &Palette, t: f32, i: usize) -> u32 {
        match act {
            None => rgb(70, 90, 220),
            Some(Act::Clap) => if i.is_multiple_of(2) { rgb(255, 40, 40) } else { rgb(255, 235, 220) },
            Some(Act::Lights) => mix(pal.at(i as f32 * 0.12 + t * 0.05), rgb(255, 255, 255), 0.2),
            Some(Act::Pyro) => mix(rgb(255, 110, 20), rgb(255, 220, 90), (i % 3) as f32 / 2.0),
            Some(Act::Disco) => [rgb(255, 40, 200), rgb(40, 220, 255), rgb(160, 60, 255), rgb(255, 255, 255)][i % 4],
            Some(Act::Stadium) => rgb(255, 205, 130),
            Some(Act::Solo) => rgb(170, 100, 255),
            Some(Act::Ballad) => rgb(255, 190, 110),
            Some(Act::WildDances) => if i.is_multiple_of(2) { rgb(255, 140, 30) } else { rgb(255, 50, 30) },
            Some(Act::Tree) => rgb(255, 170, 90),
            Some(Act::Stefania) => [rgb(255, 90, 180), YELLOW, rgb(40, 130, 255)][i % 3],
            Some(Act::Finale) if self.show == Show::Ukraine => if i.is_multiple_of(2) { BLUE } else { YELLOW },
            Some(Act::Finale) => rainbow(i as f32 / 8.0 + t * 0.3),
            Some(Act::Dusk | Act::Sky) => rgb(225, 235, 255),
            Some(Act::Lasers) => [rgb(40, 255, 120), rgb(40, 220, 255)][i % 2],
            Some(Act::Walls) => rainbow(i as f32 / 8.0 + t * 0.02),
            Some(Act::Strobe | Act::Spot) => rgb(255, 255, 255),
            Some(Act::Tape) => mix(pal.at(i as f32 * 0.1 + t * 0.03), rgb(80, 120, 255), 0.4),
            Some(Act::Flares) => rgb(255, 40, 30),
            Some(Act::Fireworks) => rainbow(i as f32 / 8.0 + t * 0.2),
            Some(Act::Candles | Act::Accordion | Act::Alone | Act::Guests | Act::Duo | Act::Interlude | Act::Largo) => rgb(255, 190, 120),
            Some(Act::Hush) => rgb(110, 130, 220),
            Some(Act::Sleep) => rgb(230, 110, 70),
            Some(Act::Riot) => if i.is_multiple_of(2) { rgb(255, 30, 25) } else { rgb(255, 225, 200) },
            Some(Act::Build) => if i.is_multiple_of(2) { rgb(255, 35, 30) } else { rgb(120, 255, 60) },
            Some(Act::Brood) => rgb(80, 110, 255),
            Some(Act::Fists) => rgb(255, 25, 20),
            Some(Act::Burn) => mix(rgb(255, 90, 15), rgb(255, 200, 70), (i % 3) as f32 / 2.0),
            Some(Act::Sun) => mix(rgb(255, 150, 30), rgb(255, 225, 120), (i % 2) as f32),
            Some(Act::Radio) => if i.is_multiple_of(2) { rgb(60, 255, 90) } else { rgb(235, 255, 225) },
            Some(Act::Freedom) => [rgb(255, 30, 25), rgb(255, 235, 215), rgb(255, 120, 30)][i % 3],
        }
    }

    fn wash(&self, act: Option<Act>, pal: &Palette, t: f32) -> u32 {
        match act {
            None | Some(Act::Ballad) => rgb(40, 60, 170),
            Some(Act::Clap) => rgb(200, 30, 40),
            Some(Act::Lights) => pal.at(t * 0.03),
            Some(Act::Pyro) => rgb(230, 90, 20),
            Some(Act::Disco) => rgb(150, 40, 200),
            Some(Act::Stadium) => rgb(230, 160, 70),
            Some(Act::Solo) => rgb(90, 40, 170),
            Some(Act::WildDances) => rgb(200, 70, 20),
            Some(Act::Tree) => rgb(50, 20, 90),
            Some(Act::Stefania) => rgb(200, 50, 140),
            Some(Act::Finale) if self.show == Show::Ukraine => BLUE,
            Some(Act::Finale) => rainbow(t * 0.1),
            Some(Act::Dusk) => rgb(90, 110, 190),
            Some(Act::Lasers) => rgb(20, 150, 110),
            Some(Act::Walls) => rainbow(t * 0.02),
            Some(Act::Sky) => rgb(110, 130, 210),
            Some(Act::Strobe) => rgb(170, 170, 200),
            Some(Act::Spot) => rgb(30, 40, 110),
            Some(Act::Tape) => pal.at(t * 0.03),
            Some(Act::Flares) => rgb(210, 30, 25),
            Some(Act::Fireworks) => rainbow(t * 0.1),
            Some(Act::Candles | Act::Accordion | Act::Alone | Act::Guests | Act::Duo | Act::Interlude | Act::Largo) => rgb(150, 90, 40),
            Some(Act::Hush) => rgb(30, 40, 110),
            Some(Act::Sleep) => rgb(140, 40, 30),
            Some(Act::Riot | Act::Fists) => rgb(205, 25, 25),
            Some(Act::Build) => rgb(170, 40, 25),
            Some(Act::Brood) => rgb(35, 50, 150),
            Some(Act::Burn) => rgb(225, 85, 20),
            Some(Act::Sun) => rgb(215, 130, 35),
            Some(Act::Radio) => rgb(35, 150, 60),
            Some(Act::Freedom) => rgb(210, 45, 25),
        }
    }

    fn spawn(&mut self, x: f32, y: f32, n: usize, speed: f32, col: u32, kind: u8) {
        if self.bits.len() > 900 {
            return;
        }
        for _ in 0..n {
            let ang = self.rng.f() * TAU;
            let v = speed * (0.3 + self.rng.f() * 0.7);
            let life = 0.6 + self.rng.f() * 0.8;
            self.bits.push(Bit { x, y, vx: ang.cos() * v, vy: ang.sin() * v, age: 0.0, life, col, kind });
        }
    }

    fn crowd(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, wash: u32, goodbye: bool) {
        let a = c.a;
        // haze lit by the stage behind the crowd, so the people stand out against it
        let haze = mix(scale(wash, 0.55 + 0.2 * a.pulse), rgb(90, 80, 100), 0.25);
        for y in CROWD_TOP..HI {
            let k = (y - CROWD_TOP) as f32 / (HI - CROWD_TOP) as f32;
            fb.row(y, mix(haze, rgb(6, 5, 10), k.sqrt()));
        }
        self.fans(fb, c, act, wash, goodbye, 0..4, 0.0);
        // stomp, stomp, clap: the clap lights up the crowd
        if act == Some(Act::Clap) && c.beats % 3 == 2 && c.phase < 0.5 {
            for y in CROWD_TOP..HI {
                fb.hspan_blend(0, WI, y, rgb(255, 255, 255), 0.06 * (1.0 - c.phase * 2.0));
            }
        }
    }

    /// The people in `rows` of the crowd (0 the farthest). `open` (pixels) pushes those in
    /// the middle rows aside, to make room for a circle pit around the centre.
    #[allow(clippy::too_many_arguments)]
    fn fans(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, wash: u32, goodbye: bool, rows: std::ops::Range<usize>, open: f32) {
        let (t, a) = (c.t, c.a);
        let clap = c.beats % 3 == 2 && c.phase < 0.5;
        let sway = (t * TAU / (c.a.period * 4.0)).sin();
        for f in self.fans.iter().filter(|f| rows.contains(&f.row)) {
            // the closer to the middle, the farther out they are pushed; at the edges, not at all
            let from = f.x - 192.0;
            let aside = if open > 0.0 && (1..3).contains(&f.row) { open * (1.0 - (from.abs() / 192.0).min(1.0)) } else { 0.0 };
            let x = f.x + aside * from.signum();
            let r = 3.0 + f.row as f32;
            let base = 160.0 + f.row as f32 * 15.0;
            let jumpy = !matches!(act, None | Some(Act::Ballad | Act::Tree | Act::Dusk | Act::Spot | Act::Brood));
            let bounce = if jumpy { a.pulse * (1.5 + f.row as f32) * f.jump * 1.6 } else { (t * 1.3 + f.ph).sin() * 0.6 };
            let hy = base - bounce;
            let shade = rgb(5, 4, 9);
            // indoors they are shadows; on a light summer night hair and shirts show
            let (hair, shade) = match self.show {
                Show::Hultsfred => hultsfred::evening_look((f.ph * 1000.0) as u32, t, wash, a.pulse),
                _ => (shade, shade),
            };
            let rim = mix(mix(shade, wash, 0.7 + a.pulse * 0.3), rgb(255, 255, 255), 0.15);
            // shoulders, then the head with stage light on top
            ellipse(fb, x, hy + r * 2.2, r * 2.0, r * 1.4, shade);
            fb.fill_rect((x - r * 2.0) as i32, (hy + r * 2.2) as i32, (r * 4.0) as i32 + 1, 18, shade);
            ellipse(fb, x, hy, r, r, hair);
            fb.hspan((x - r * 0.6) as i32, (x + r * 0.6) as i32 + 1, (hy - r + 0.5) as i32, rim);
            fb.put((x - r * 0.85) as i32, (hy - r * 0.5) as i32, rim);
            fb.put((x + r * 0.85) as i32, (hy - r * 0.5) as i32, rim);
            let sh = (hy + r * 1.4, x - r * 1.4, x + r * 1.4);
            let reach = r * 2.6 + 4.0;
            let up = |dx: f32| (sh.1 + dx, sh.0 - reach);
            let (hands, light): (Option<Hands>, bool) = match act {
                _ if goodbye => (Some(((sh.1 - 3.0 + sway * 3.0, sh.0 - reach), (sh.2 + 3.0 + sway * 3.0, sh.0 - reach))), false),
                None => (f.light.then_some(((sh.1, sh.0 + 2.0), (sh.2 + 1.0, sh.0 - reach + 2.0))), f.light),
                Some(Act::Ballad | Act::Tree | Act::Spot | Act::Brood) => {
                    let s = (t * 1.1 + f.ph * 0.3).sin() * 4.0;
                    (f.light.then_some(((sh.1, sh.0 + 2.0), (sh.2 + s, sh.0 - reach))), f.light)
                }
                // the opener: phones up, filming the lights coming up over the quarry
                Some(Act::Dusk) => (f.light.then_some(((sh.1, sh.0 + 2.0), (sh.2 + 1.0, sh.0 - reach + 2.0))), f.light),
                Some(Act::Clap) => {
                    let pos = if clap { ((x - 1.0, sh.0 - reach - 1.0), (x + 1.0, sh.0 - reach - 1.0)) } else { (up(-3.0), (sh.2 + 3.0, sh.0 - reach + 3.0)) };
                    (Some(pos), false)
                }
                // one fist each, punching the air on the beat
                Some(Act::Fists) => {
                    let punch = reach - 5.0 + 5.0 * a.pulse;
                    (Some(((sh.1, sh.0 + 4.0), (sh.2 + 1.0, sh.0 - punch))), false)
                }
                Some(Act::Stadium | Act::Finale | Act::Stefania | Act::Fireworks | Act::Flares) => {
                    // most wave their arms in time, the rest jump on the beat
                    let s = sway * 5.0;
                    let waving = f.jump > 0.55 || a.pulse * f.jump > 0.3;
                    (waving.then_some(((sh.1 - 2.0 + s, sh.0 - reach), (sh.2 + 2.0 + s, sh.0 - reach))), false)
                }
                _ => {
                    let raised = a.pulse * f.jump > 0.35 || (f.jump > 0.85 && f.row % 2 == 0);
                    (raised.then_some(((sh.1 - 2.0, sh.0 - reach + 2.0), (sh.2 + 2.0, sh.0 - reach))), false)
                }
            };
            if let Some((l, rr)) = hands {
                let w = if f.row < 2 { 1 } else { 2 };
                thick(fb, sh.1, sh.0, l.0, l.1, shade, w);
                thick(fb, sh.2, sh.0, rr.0, rr.1, shade, w);
                fb.put(l.0 as i32, l.1 as i32, rim);
                fb.put(rr.0 as i32, rr.1 as i32, rim);
                if light {
                    if matches!(act, None | Some(Act::Dusk | Act::Spot)) {
                        // a phone, filming
                        fb.fill_rect(rr.0 as i32, rr.1 as i32 - 3, 2, 3, rgb(210, 225, 255));
                        glow(fb, rr.0 + 1.0, rr.1 - 2.0, 4.0, rgb(150, 170, 255), 0.5);
                    } else {
                        let fl = 0.7 + 0.3 * (t * 17.0 + f.ph * 5.0).sin();
                        fb.fill_rect(rr.0 as i32, rr.1 as i32 - 2, 1, 2, rgb(255, 220, 120));
                        glow(fb, rr.0, rr.1 - 2.0, 4.0, rgb(255, 160, 60), 0.6 * fl);
                    }
                }
            }
        }
    }

    /// The four columns of fire (`flames`) at `at` along the front of the stage, burning down.
    fn burn(&mut self, fb: &mut Fb, t: f32, dt: f32, at: [f32; 4]) {
        for i in 0..4 {
            let f = self.flames[i];
            if f <= 0.0 {
                continue;
            }
            let x = at[i];
            let h = 74.0 * f.sqrt();
            for s in 0..h as i32 {
                let u = s as f32 / h;
                let half = (6.0 * (1.0 - u) + 1.5) * (0.6 + 0.4 * f) + (t * 40.0 + s as f32 * 0.7).sin();
                let col = if u < 0.3 { mix(rgb(255, 250, 210), rgb(255, 200, 60), u / 0.3) } else { mix(rgb(255, 170, 40), rgb(200, 40, 10), (u - 0.3) / 0.7) };
                for px in (x - half) as i32..=(x + half) as i32 {
                    add_px(fb, px, FLOOR_EDGE - s, col, (1.0 - u * u) * f.min(1.0));
                }
            }
            glow(fb, x, FLOOR_EDGE as f32 - 20.0, 30.0, rgb(255, 140, 40), 0.4 * f);
            if self.rng.f() < f * 0.5 {
                self.spawn(x, FLOOR_EDGE as f32 - h, 1, 30.0, rgb(255, 180, 60), 2);
            }
            self.flames[i] -= dt / 0.8;
        }
    }

    /// Sparks, confetti and embers: on their way, then drawn.
    fn particles(&mut self, fb: &mut Fb, dt: f32) {
        for b in self.bits.iter_mut() {
            b.age += dt;
            match b.kind {
                0 => b.vy += 60.0 * dt,
                2 => b.vy -= 20.0 * dt,
                _ => b.x += (b.age * 5.0).sin() * 12.0 * dt,
            }
            b.x += b.vx * dt;
            b.y += b.vy * dt;
        }
        self.bits.retain(|b| (b.kind == 1 || b.age < b.life) && b.y < H as f32 + 2.0 && b.y > -40.0);
        for b in &self.bits {
            if b.kind == 1 {
                let w = if (b.age * 7.0).sin() > 0.0 { 2 } else { 1 };
                fb.fill_rect(b.x as i32, b.y as i32, w, 1, b.col);
            } else {
                add_px(fb, b.x as i32, b.y as i32, b.col, 1.0 - b.age / b.life);
            }
        }
    }

    fn drums(&self, fb: &mut Fb, c: &Ctx, k: f32) {
        let (cx, base) = (192.0, RISER.1 as f32);
        let a = c.a;
        // the drummer sits behind the kit
        let bob = -a.pulse * 1.5;
        let sh = body(fb, cx, base - 10.0 + bob, &DRUMMER, Pose { bob: 0.0, lean: 0.0, spread: 3.0, sit: false }, k);
        self.kit(fb, a.pulse, k);
        // sticks: one hand on the beat, the other on the off-beat
        let hit = |on: bool| if on { 1.0 - c.phase } else { 0.0 };
        let even = c.beats.is_multiple_of(2);
        let hands = [
            (sh.0, (cx - 9.0, base - 27.0 + 4.0 * hit(even)), (cx - 15.0, base - 29.0 + 7.0 * hit(even))),
            (sh.1, (cx + 9.0, base - 27.0 + 4.0 * hit(!even)), (cx + 17.0, base - 33.0 + 7.0 * hit(!even))),
        ];
        let skin = scale(DRUMMER.skin, k);
        for (s, h, tip) in hands {
            thick(fb, s.0, s.1, h.0, h.1, skin, 2);
            line(fb, h.0, h.1, tip.0, tip.1, scale(rgb(230, 200, 150), k));
        }
    }

    /// The drum kit on its own, without anybody behind it.
    fn kit(&self, fb: &mut Fb, pulse: f32, k: f32) {
        let (cx, base) = (192.0, RISER.1 as f32);
        // cymbals and their stands
        let stand = scale(rgb(120, 120, 130), k);
        let shine = scale(rgb(230, 200, 90), (k + pulse * 0.5).min(1.0));
        for (x, y, d) in [(cx - 21.0, base - 30.0, 1.0), (cx + 22.0, base - 33.0, -1.0)] {
            line(fb, x, y, x, base, stand);
            let tilt = pulse * 2.0 * d;
            thick(fb, x - 7.0, y + tilt, x + 7.0, y - tilt, shine, 1);
            fb.hspan((x - 6.0) as i32, (x + 7.0) as i32, (y + 1.0) as i32, shine);
        }
        // toms and the bass drum, with the band's name on it
        let shell = scale(rgb(180, 30, 40), k);
        ellipse(fb, cx - 8.0, base - 22.0, 5.5, 3.5, shell);
        ellipse(fb, cx + 8.0, base - 22.0, 5.5, 3.5, shell);
        ellipse(fb, cx - 8.0, base - 24.0, 5.0, 1.5, scale(rgb(230, 230, 220), k));
        ellipse(fb, cx + 8.0, base - 24.0, 5.0, 1.5, scale(rgb(230, 230, 220), k));
        ellipse(fb, cx, base - 11.0, 12.0, 11.0, shell);
        ellipse(fb, cx, base - 11.0, 10.0, 9.5, scale(rgb(235, 235, 228), k));
        font::text(fb, "UFO", cx as i32 - 9, base as i32 - 15, 1, true, scale(rgb(180, 30, 40), k));
    }

    fn piano(&self, fb: &mut Fb, k: f32) {
        let black = scale(rgb(14, 12, 16), k.max(0.5));
        let edge = scale(rgb(90, 80, 100), k);
        fb.tri([(138.0, 120.0), (178.0, 120.0), (144.0, 104.0)], black, 1.0);
        line(fb, 138.0, 120.0, 144.0, 104.0, edge);
        line(fb, 144.0, 104.0, 178.0, 120.0, edge);
        fb.fill_rect(136, 120, 46, 8, black);
        fb.hspan(136, 182, 120, edge);
        for x in [140, 176] {
            fb.fill_rect(x, 128, 2, 9, black);
        }
        fb.fill_rect(176, 119, 9, 3, scale(rgb(235, 235, 225), k));
        for x in (177..185).step_by(2) {
            fb.put(x, 119, black);
        }
    }

    /// The LED wall in the Ukraine show: an ornament for Wild Dances, dark for 1944 (the
    /// tree grows over it), embroidery for Stefania, the flag in the finale.
    fn ukraine_wall(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>) {
        let (sx, sy, sw, sh) = SCREEN;
        let (t, pulse) = (c.t, c.a.pulse);
        let lit = 0.7 + 0.3 * pulse;
        for y in 0..sh {
            for x in 0..sw {
                let col = match act {
                    Some(Act::WildDances) => {
                        // diamonds in red, orange and black, sliding sideways
                        let u = (x as f32 + t * 18.0) as i32;
                        let d = ((u.rem_euclid(16)) - 8).abs() + ((y.rem_euclid(16)) - 8).abs();
                        match d {
                            0..=2 => rgb(255, 190, 60),
                            3..=4 => rgb(200, 30, 20),
                            7..=8 => rgb(255, 120, 30),
                            _ => rgb(20, 8, 6),
                        }
                    }
                    Some(Act::Stefania) => {
                        // cross-stitch embroidery: red and black motifs on linen, two-pixel stitches
                        let cy = (y + (t * 6.0) as i32).rem_euclid(48) / 2;
                        let (dx, dy) = (((x / 2) % 12 - 6).abs(), (cy % 12 - 6).abs());
                        if dx + dy == 4 || (dx == dy && dx <= 2) {
                            rgb(200, 20, 30)
                        } else if dx + dy == 6 || (dx == 0 && dy == 0) {
                            rgb(20, 20, 20)
                        } else {
                            rgb(235, 228, 210)
                        }
                    }
                    Some(Act::Finale) => {
                        // the flag, waving
                        let w = (x as f32 * 0.09 - t * 3.0 + y as f32 * 0.04).sin();
                        let band = if (y as f32) < sh as f32 / 2.0 + w * 3.0 { BLUE } else { YELLOW };
                        scale(band, 0.8 + 0.2 * w)
                    }
                    _ => rgb(3, 3, 6),
                };
                let row = if y % 2 == 1 { lit * 0.75 } else { lit };
                fb.px[(sy + y) as usize * W + (sx + x) as usize] = scale(col, row);
            }
        }
        if act == Some(Act::Finale) && t - self.act_t0 < 12.0 {
            dancing_text(fb, "12 POINTS", (sx + (sw - 124) / 2) as f32, sy as f32 + 10.0, 2.0, t, c.a, c.beats, &self.gold);
        }
    }

    /// QUEEN on the rock concert's LED wall now (see `NAME_EVERY`), once the show is under way.
    fn name_up(&self, t: f32, act: Option<Act>, goodbye: bool) -> bool {
        self.show == Show::Rock && act.is_some() && !goodbye && (t - DOORS).rem_euclid(NAME_EVERY) >= NAME_EVERY - NAME_FOR
    }

    /// The page's dedication (`c.text`) over the LED wall, if there is one.
    fn note(&self, fb: &mut Fb, c: &Ctx) {
        let lines = wall_lines(c.text);
        if lines.is_empty() {
            return;
        }
        let (sx, sy, sw, sh) = SCREEN;
        fb.fill_rect(sx, sy, sw, sh, rgb(6, 6, 14));
        let n = lines.len() as i32;
        let top = sy + (sh - n * 12 + 4) / 2;
        for (i, l) in lines.iter().enumerate() {
            let w = font::text_width(l, 1, true);
            let col = if i == 0 { self.gold.hi } else { rgb(255, 255, 255) };
            font::text(fb, l, sx + (sw - w) / 2, top + i as i32 * 12, 1, true, col);
        }
        for y in (sy..sy + sh).step_by(2) {
            fb.hspan_blend(sx, sx + sw, y, rgb(0, 0, 0), 0.25);
        }
    }

    fn led_wall(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, wash: u32, goodbye: bool) {
        let (sx, sy, sw, sh) = SCREEN;
        fb.fill_rect(sx - 2, sy - 2, sw + 4, sh + 4, rgb(28, 28, 34));
        let lit = 0.75 + c.a.pulse * 0.25;
        let staged = self.show == Show::Ukraine && !goodbye;
        match c.image {
            _ if staged && act.is_some() => self.ukraine_wall(fb, c, act),
            Some(img) if act.is_some() && !goodbye => {
                for y in 0..sh {
                    let row = if y % 2 == 1 { lit * 0.7 } else { lit };
                    let iy = (74 + y * 256 / sw) as usize;
                    for x in 0..sw {
                        let ix = (x * 256 / sw) as usize;
                        fb.px[(sy + y) as usize * W + (sx + x) as usize] = scale(img.px[iy * 256 + ix], row);
                    }
                }
            }
            _ => {
                // a spectrum on the wall, the stage colours behind it
                fb.fill_rect(sx, sy, sw, sh, scale(wash, 0.12));
                let bars = 24;
                for b in 0..bars {
                    let lo = 2 + b * 7;
                    let v = c.a.bins[lo..lo + 7].iter().map(|&v| v as f32).sum::<f32>() / (7.0 * 255.0);
                    let v = if c.a.autopilot { 0.3 + 0.5 * c.a.pulse * (0.6 + 0.4 * ((b as f32 * 0.7 + c.t * 3.0).sin())) } else { v };
                    let h = (v * sh as f32 * 0.9) as i32;
                    let col = self.colour(act, c.pal, c.t, b);
                    fb.fill_rect(sx + 2 + b as i32 * 6, sy + sh - h, 4, h, scale(col, 0.85));
                }
                for y in (sy..sy + sh).step_by(2) {
                    fb.hspan_blend(sx, sx + sw, y, rgb(0, 0, 0), 0.35);
                }
            }
        }
        if self.name_up(c.t, act, goodbye) {
            fb.fill_rect(sx, sy, sw, sh, rgb(6, 6, 14));
            let w = 7.0 * 3.0 * 5.0 - 3.0; // five letters at scale 3, without the last gap
            dancing_text(fb, "QUEEN", sx as f32 + (sw as f32 - w) / 2.0, sy as f32 + 19.0, 3.0, c.t, c.a, c.beats, &self.gold);
            for y in (sy..sy + sh).step_by(2) {
                fb.hspan_blend(sx, sx + sw, y, rgb(0, 0, 0), 0.25);
            }
        }
        if act.is_none() && !goodbye {
            dancing_text(fb, "LIVE", (sx + (sw - 82) / 2) as f32, sy as f32 + 6.0, 3.0, c.t, c.a, c.beats, c.pal);
            let line = match self.show {
                Show::Ukraine => "UKRAINE",
                Show::Secret => "SECRET",
                Show::Kite => "KITE", // its own stage (`dalhalla`) draws the wall
                Show::Party => "SVERIGE",
                Show::Unplugged => "UNPLUGGED", // its own stage (`unplugged`) draws it
                Show::PianoBasso => "PIANOBASSO", // its own stage (`pianobasso`) draws it
                Show::Musikhjalpen => "MUSIKHJÄLPEN", // its own stage (`musikhjalpen`) draws it
                Show::Hultsfred => "HULTSFRED", // its own stage (`hultsfred`) draws it
                Show::Rock => "TONIGHT",
            };
            let w = font::text_width(line, 2, true);
            font::text(fb, line, sx + (sw - w) / 2, sy + 38, 2, true, rgb(255, 255, 255));
        }
    }

    /// The Ukraine show, beside the LED wall: who is on (left) and how they did at
    /// Eurovision (right), fading in as the act starts.
    fn winner_captions(&self, fb: &mut Fb, act: Act, age: f32) {
        let (sx, sy, sw, _) = SCREEN;
        let k = smoothstep(age / 1.5);
        let [who, how] = winner_lines(act);
        for (col, lines) in [(0, who), (1, how)] {
            for (i, (s, bold, c)) in lines.into_iter().enumerate() {
                let w = font::text_width(s, 1, bold);
                // the left column hugs the wall from the left, the right one from the right
                let x = if col == 0 { sx - 6 - w } else { sx + sw + 6 };
                let y = sy + 3 + i as i32 * 10;
                for row in y - 2..y + font::GH + 1 {
                    fb.hspan_blend(x - 2, x + w + 2, row, rgb(0, 0, 0), 0.55 * k);
                }
                font::text(fb, s, x, y, 1, bold, scale(c, k));
            }
        }
    }
}

impl Concert {
    /// The whole stage this frame, the band and the crowd; returns where the band is, for
    /// the camera.
    fn scene(&mut self, fb: &mut Fb, c: &Ctx) -> Spots {
        let (t, a, dt) = (c.t, c.a, c.dt);
        let plan = self.show.plan();
        let ukraine = self.show == Show::Ukraine;
        let act = (t >= DOORS).then(|| plan.acts[self.act]);
        let age = t - self.act_t0;
        let goodbye = t > plan.length - GOODBYE;
        let wash = self.wash(act, c.pal, t);
        let loud = !matches!(act, None | Some(Act::Ballad | Act::Solo | Act::Tree)) && !goodbye;

        // back wall and truss
        for y in 0..FLOOR_TOP {
            let k = y as f32 / FLOOR_TOP as f32;
            fb.row(y, mix(rgb(4, 3, 10), scale(wash, 0.2 + 0.12 * a.bass * loud as u8 as f32), k * k));
        }
        let metal = rgb(70, 70, 80);
        fb.hspan(0, WI, TRUSS_Y, metal);
        fb.hspan(0, WI, TRUSS_Y + 5, metal);
        for x in (0..WI).step_by(6) {
            line(fb, x as f32, TRUSS_Y as f32, x as f32 + 3.0, TRUSS_Y as f32 + 5.0, rgb(50, 50, 58));
        }
        let cans: [f32; CANS] = std::array::from_fn(|i| 24.0 + i as f32 * 48.0);
        for (i, &x) in cans.iter().enumerate() {
            fb.fill_rect(x as i32 - 3, TRUSS_Y + 6, 6, 5, rgb(36, 36, 44));
            let on = self.colour(act, c.pal, t, i);
            fb.fill_rect(x as i32 - 2, TRUSS_Y + 10, 4, 2, scale(on, 0.6 + a.pulse * 0.4));
        }

        // speaker stacks, cones pumping with the bass
        for x0 in [4, 344] {
            for b in 0..3 {
                let y0 = 60 + b * 19;
                fb.fill_rect(x0, y0, 36, 18, rgb(20, 20, 24));
                fb.fill_rect(x0 + 1, y0 + 1, 34, 1, rgb(46, 46, 52));
                for cx in [x0 + 10, x0 + 26] {
                    let r = 5.0 + a.bass * 1.6;
                    ellipse(fb, cx as f32, y0 as f32 + 9.0, r, r, rgb(40, 40, 46));
                    ellipse(fb, cx as f32, y0 as f32 + 9.0, r * 0.45, r * 0.45, rgb(70, 70, 80));
                }
            }
        }
        self.led_wall(fb, c, act, wash, goodbye);
        if act.is_some() && (goodbye || (t - DOORS).rem_euclid(NOTE_EVERY) < NOTE_FOR) {
            self.note(fb, c);
        }
        let mut ufo = None;
        if self.show == Show::Secret && act.is_some() {
            // the UFO came to see the show: it drifts over the stage, lights on the beat
            let cx = 192.0 + 150.0 * (t * 0.21).sin();
            let cy = 26.0 + 4.0 * (t * 1.3).sin() - 8.0 * a.pulse;
            crate::eggs::saucer(fb, cx as i32, cy as i32, t, a, c.pal);
            ufo = Some((cx, cy));
        }
        let tree = act == Some(Act::Tree) && !goodbye;
        if tree {
            // grows out of the stage behind the singer and spreads over the whole back wall
            let grow = smoothstep(age / 45.0) * 9.0;
            branch(fb, 192.0, FLOOR_TOP as f32, -std::f32::consts::FRAC_PI_2, 25.0, 0, grow, t, a.pulse, 1);
        }

        // stage floor and its front edge, with footlights
        for y in FLOOR_TOP..FLOOR_EDGE {
            let plank = if (y - FLOOR_TOP) % 5 == 0 { 30 } else { 22 };
            fb.row(y, mix(rgb(plank, plank - 2, plank + 4), scale(wash, 0.3), 0.15));
        }
        fb.fill_rect(0, FLOOR_EDGE, WI, CROWD_TOP - FLOOR_EDGE, rgb(10, 10, 12));
        for x in (8..WI).step_by(16) {
            fb.fill_rect(x, FLOOR_EDGE + 1, 3, 2, scale(wash, 0.6 + a.pulse * 0.4));
        }
        fb.fill_rect(RISER.0, RISER.1, RISER.2, RISER.3, rgb(30, 28, 34));
        for x in (RISER.0 + 4..RISER.0 + RISER.2).step_by(8) {
            fb.fill_rect(x, RISER.1 + 4, 3, 2, scale(wash, 0.5 + a.pulse * 0.5));
        }

        // where the band is
        let solo = act == Some(Act::Solo);
        let ballad = act == Some(Act::Ballad) && !goodbye;
        let s_in = smoothstep(age / 2.0);
        // the band walks a little up and down the stage, toward the crowd and back, each on a
        // slow wave of their own (no randomness: the same steps every show). They settle on
        // their marks before the bow.
        let roam = smoothstep((plan.length - GOODBYE - t) / 3.0);
        let depth = |speed: f32, ph: f32, reach: f32| reach * (t * speed + ph).sin() * roam;
        let g_feet0 = 133.0 + depth(0.31, 1.0, 3.0);
        let b_feet = 133.0 + depth(0.27, 2.6, 3.0);
        let gx = if solo { lerp(118.0, 192.0, s_in) } else { 118.0 };
        let g_feet = if solo { lerp(g_feet0, 139.0, s_in) } else { g_feet0 };
        // the singer has the front of the stage: never past its edge
        let s_feet = 137.5 + depth(0.37, 0.0, 2.5);
        let fx = if ballad {
            196.0
        } else if tree {
            192.0
        } else if solo {
            lerp(192.0, 300.0, s_in)
        } else {
            192.0 + 64.0 * (t * 0.23).sin()
        };

        // the lights
        for (i, &x) in cans.iter().enumerate() {
            let col = self.colour(act, c.pal, t, i);
            let fi = i as f32;
            let flash = 0.45 + 0.55 * a.pulse;
            let (tx, ty, w, k): (f32, f32, f32, f32) = match act {
                _ if goodbye => (x + (192.0 - x) * 0.3, 136.0, 16.0, 0.6),
                None => {
                    if i == 1 || i == 6 {
                        (192.0 + 170.0 * (t * 0.5 + fi).sin(), 205.0, 22.0, 0.35)
                    } else {
                        (0.0, 0.0, 0.0, 0.0)
                    }
                }
                Some(Act::Clap) => {
                    let side = if c.beats.is_multiple_of(2) ^ i.is_multiple_of(2) { 60.0 } else { -60.0 };
                    (x + side, 134.0, 14.0, (if c.beats % 3 == 2 { 1.0 } else { 0.5 }) * flash)
                }
                Some(Act::Lights) => (192.0 + 150.0 * (t * 0.7 + fi * 0.8).sin(), 136.0, 14.0, flash),
                Some(Act::Pyro) => (x + 20.0 * (t * 0.6 + fi).sin(), 136.0, 18.0, 0.4 + 0.4 * a.pulse),
                Some(Act::Disco) => (192.0 + 180.0 * (t * 1.6 + fi * 1.3).sin(), 130.0 + 6.0 * (t * 2.0 + fi).sin(), 10.0, flash),
                Some(Act::Stadium) => (x + (x - 192.0) * 0.7 * (t * 0.5).sin(), 136.0, 16.0, 0.4 + 0.4 * a.pulse),
                Some(Act::Solo) => {
                    if i == 3 || i == 4 {
                        (gx, g_feet, 12.0, 0.8)
                    } else {
                        (x, 134.0, 10.0, 0.15 + 0.2 * a.pulse)
                    }
                }
                Some(Act::Ballad) => {
                    if i == 4 {
                        (fx - 10.0, 132.0, 16.0, 0.7)
                    } else {
                        (0.0, 0.0, 0.0, 0.0)
                    }
                }
                Some(Act::WildDances) => (x + 40.0 * (t * 1.2 + fi).sin(), 136.0, 16.0, 0.4 + 0.5 * a.pulse),
                Some(Act::Tree) => {
                    if i == 3 || i == 4 {
                        (192.0, 137.0, 12.0, 0.45)
                    } else {
                        (0.0, 0.0, 0.0, 0.0)
                    }
                }
                Some(Act::Stefania) => (192.0 + 150.0 * (t * 0.9 + fi * 0.8).sin(), 136.0, 14.0, flash),
                Some(Act::Finale) => (192.0 + 170.0 * (t * 1.1 + fi * 0.9).sin(), 136.0, 14.0, flash),
                // these acts light stages of their own (`dalhalla`, `hultsfred` and the others)
                Some(
                    Act::Dusk
                    | Act::Lasers
                    | Act::Walls
                    | Act::Sky
                    | Act::Strobe
                    | Act::Spot
                    | Act::Tape
                    | Act::Flares
                    | Act::Fireworks
                    | Act::Candles
                    | Act::Accordion
                    | Act::Alone
                    | Act::Hush
                    | Act::Guests
                    | Act::Sleep
                    | Act::Duo
                    | Act::Interlude
                    | Act::Largo
                    | Act::Riot
                    | Act::Build
                    | Act::Brood
                    | Act::Fists
                    | Act::Burn
                    | Act::Sun
                    | Act::Radio
                    | Act::Freedom,
                ) => {
                    (0.0, 0.0, 0.0, 0.0)
                }
            };
            beam(fb, x, TRUSS_Y as f32 + 12.0, tx, ty, w, col, k);
        }
        if act == Some(Act::Disco) {
            let (bx, by) = (192.0, 22.0);
            line(fb, bx, TRUSS_Y as f32 + 5.0, bx, by - 7.0, rgb(90, 90, 100));
            for dy in -7..=7 {
                for dx in -7..=7 {
                    if dx * dx + dy * dy <= 49 {
                        let facet = ((dx + 8 + (t * 8.0) as i32) / 2 + (dy + 8) / 2) % 3;
                        fb.put(bx as i32 + dx, by as i32 + dy, [rgb(200, 200, 215), rgb(120, 120, 140), rgb(250, 250, 255)][facet as usize]);
                    }
                }
            }
            for &(px, py, ph) in &self.dots {
                let x = fract(px + t * 0.06) * W as f32;
                let col = mix(rainbow(ph + t * 0.2), rgb(255, 255, 255), 0.4);
                for (dx, dy) in [(0, 0), (1, 0), (0, 1), (1, 1)] {
                    add_px(fb, x as i32 + dx, py as i32 + dy, col, 0.7);
                }
            }
        }

        // the band; dimmer in the dark and the quiet parts
        let k = if act.is_none() { 0.3 } else if tree { 0.15 } else if ballad || solo { 0.45 } else { 0.78 + 0.22 * a.pulse };
        self.drums(fb, c, k);
        let bang = if loud { (c.phase * TAU).sin() * 1.8 } else { 0.0 };
        let wild = act == Some(Act::WildDances) && !goodbye;
        let stefania = act == Some(Act::Stefania) && !goodbye;
        if wild {
            // big frame drums in front, trembita horns on both sides
            for (x, side) in [(118.0, 1.0), (266.0, -1.0)] {
                let p = Pose { bob: -a.pulse * 2.0, lean: bang, spread: 4.0, sit: false };
                let sh = body(fb, x, 133.0, &WARRIOR, p, k);
                let (hit, rest) = frame_drum(fb, x + side * 2.0, 119.0 + p.bob, c, k);
                let hands = if side > 0.0 { (rest, hit) } else { (hit, rest) };
                arms(fb, sh, hands, &WARRIOR, k);
            }
            for (x, side) in [(24.0, 1.0), (360.0, -1.0)] {
                let sh = body(fb, x, 134.0, &WARRIOR, Pose { bob: 0.0, lean: -side, spread: 3.0, sit: false }, k);
                let mouth = ((sh.0 .0 + sh.1 .0) / 2.0 + side * 3.0, sh.0 .1 - 6.0);
                let bell = (mouth.0 + side * 34.0, mouth.1 - 46.0);
                let blow = c.beats.is_multiple_of(4);
                thick(fb, mouth.0, mouth.1, bell.0, bell.1, scale(rgb(150, 100, 50), k), 2);
                fb.fill_rect(bell.0 as i32 - 1, bell.1 as i32 - 1, 4, 3, scale(rgb(210, 170, 90), k));
                let along = |s: f32| (mouth.0 + (bell.0 - mouth.0) * s, mouth.1 + (bell.1 - mouth.1) * s);
                arms(fb, sh, (along(0.15), along(0.3)), &WARRIOR, k);
                if blow {
                    glow(fb, bell.0, bell.1, 10.0, rgb(255, 210, 120), 0.6 * (1.0 - c.phase));
                }
            }
        }
        // guitarist; the flute player in Stefania
        if stefania {
            let p = Pose { bob: -a.pulse * 1.5, lean: bang * 0.5, spread: 3.0, sit: false };
            let sh = body(fb, gx, g_feet, &GUITARIST, p, k);
            let top = sh.0 .1 - 1.5;
            let hx = (sh.0 .0 + sh.1 .0) / 2.0;
            let (fx0, fy0, fx1, fy1) = (hx + 2.0, top - 3.0, hx + 17.0, top + 1.0);
            thick(fb, fx0, fy0, fx1, fy1, scale(rgb(225, 190, 120), k), 1);
            let at = |s: f32| (fx0 + (fx1 - fx0) * s - 1.0, fy0 + (fy1 - fy0) * s);
            arms(fb, sh, (at(0.35), at(0.7)), &GUITARIST, k);
            if a.beat {
                self.spawn(fx1, fy1, 4, 25.0, rgb(255, 230, 160), 0);
            }
        } else if !wild && !tree {
            let kk = if solo { 1.0 } else { k };
            let p = Pose { bob: if loud || solo { -a.pulse * 1.5 } else { 0.0 }, lean: if goodbye { 3.0 } else { bang }, spread: if solo { 5.0 } else { 3.0 }, sit: false };
            let sh = body(fb, gx, g_feet, &GUITARIST, p, kk);
            let hip = g_feet - 14.0 + p.bob;
            let tilt = if solo { 0.8 + 0.3 * (t * 3.0).sin() } else { 0.0 };
            let (strum, fret) = guitar(fb, gx, hip, rgb(200, 30, 40), false, tilt, kk);
            let s = (t * TAU / (a.period * 0.5)).sin() * 2.0;
            arms(fb, sh, (fret, (strum.0, strum.1 + s)), &GUITARIST, kk);
            if solo && a.beat {
                self.spawn(strum.0, strum.1, 18, 60.0, rgb(255, 200, 80), 0);
            }
        }
        // bassist
        if !wild && !tree {
            let p = Pose { bob: 0.0, lean: if goodbye { 3.0 } else { (t * 2.0).sin() * 1.2 }, spread: 3.0, sit: false };
            let sh = body(fb, 266.0, b_feet, &BASSIST, p, k);
            let (strum, fret) = guitar(fb, 266.0, b_feet - 14.0, rgb(30, 90, 200), true, 0.0, k);
            let s = (t * TAU / a.period).sin() * 1.5;
            arms(fb, sh, (fret, (strum.0, strum.1 + s)), &BASSIST, k);
        }
        // singer: under the tree in 1944, at the piano in the ballad
        if tree {
            let p = Pose { bob: 0.0, lean: (t * 0.7).sin() * 0.6, spread: 2.0, sit: false };
            let sh = body(fb, fx, 139.0, &SINGER, p, 1.0);
            let rise = smoothstep(age / 30.0);
            let mic = (sh.1 .0 - 3.0, sh.1 .1 - 5.0);
            let reach = (sh.0 .0 - 4.0 - rise * 6.0, sh.0 .1 + 9.0 - rise * 20.0);
            arms(fb, sh, (reach, mic), &SINGER, 1.0);
            fb.fill_rect(mic.0 as i32 - 1, mic.1 as i32 - 2, 2, 3, rgb(40, 40, 40));
            glow(fb, fx, 120.0, 26.0, rgb(255, 220, 190), 0.3);
        } else if ballad {
            self.piano(fb, 0.6);
            let p = Pose { bob: 0.0, lean: -1.0 + (t * 1.5).sin() * 0.8, spread: 0.0, sit: true };
            let sh = body(fb, fx, 136.0, &SINGER, p, 1.0);
            let play = |i: f32| (183.0 - i * 4.0 + (t * 3.0 + i).sin(), 118.0 + (t * 5.0 + i * 2.0).sin().abs() * 1.5);
            arms(fb, sh, (play(1.0), play(0.0)), &SINGER, 1.0);
        } else {
            let kk = if solo { 0.6 } else { k.max(0.85) };
            let walk = 2.0 + 1.5 * (t * 5.0).sin();
            let p = Pose { bob: -a.pulse * 2.0 * loud as u8 as f32, lean: if goodbye { 3.0 } else { 0.0 }, spread: walk, sit: false };
            let sh = body(fb, fx, s_feet, &SINGER, p, kk);
            let (l, r) = sh;
            let pole = scale(rgb(200, 200, 210), kk);
            let hands = if goodbye {
                ((l.0 - 1.0, l.1 + 10.0), (r.0 + 1.0, r.1 + 10.0))
            } else if act == Some(Act::Clap) && c.beats % 3 == 2 {
                ((fx - 1.0, l.1 - 13.0), (fx + 1.0, r.1 - 13.0))
            } else {
                match (c.beats / 2) % 4 {
                    0 => ((l.0 - 3.0, l.1 + 9.0), (r.0 - 2.0, r.1 - 5.0)),
                    1 => ((l.0 - 3.0, l.1 + 7.0), (r.0 + 4.0, r.1 - 12.0 - a.pulse * 2.0)),
                    2 => ((l.0 - 10.0, l.1 - 4.0), (r.0 + 10.0, r.1 - 4.0)),
                    _ => ((l.0 - 2.0, l.1 - 11.0 - a.pulse * 3.0), (r.0 + 3.0, r.1 + 8.0)),
                }
            };
            arms(fb, sh, hands, &SINGER, kk);
            if stefania || (ukraine && goodbye) {
                bucket_hat(fb, sh, p.lean, rgb(255, 110, 190), kk);
            }
            // the microphone stand, held like a sceptre
            let (hx, hy) = hands.1;
            let (ex, ey) = match (c.beats / 2) % 4 {
                _ if goodbye => (hx + 2.0, hy + 12.0),
                1 => (hx + 3.0, hy - 14.0),
                2 => (hx + 13.0, hy - 3.0),
                3 => (hx + 10.0, hy - 8.0),
                _ => (hx + 4.0, hy + 13.0),
            };
            thick(fb, hx, hy - 1.0, ex, ey, pole, 1);
            fb.fill_rect(hx as i32 - 1, hy as i32 - 3, 3, 2, scale(rgb(40, 40, 40), kk));
        }
        if solo || ballad {
            // a follow spot from the front of house
            let (sx, sy) = if solo { (gx, g_feet) } else { (fx - 6.0, 136.0) };
            glow(fb, sx, sy - 18.0, 26.0, rgb(255, 240, 210), 0.35);
        }

        if stefania {
            glow(fb, 72.0, FLOOR_EDGE as f32 - 10.0, 18.0, rgb(255, 150, 210), 0.35 + 0.3 * a.pulse);
            breakdancer(fb, 72.0, FLOOR_EDGE as f32 - 2.0, t, c, 1.0);
        }
        if ukraine && (act == Some(Act::Finale) || goodbye) {
            // sunflowers along the front of the stage, nodding on the beat
            for (i, x) in (14..WI).step_by(30).enumerate() {
                let nod = if (i as u32 + c.beats).is_multiple_of(2) { a.pulse * 2.0 } else { 0.0 };
                let (x, y) = (x as f32, FLOOR_EDGE as f32 - 9.0 + nod);
                line(fb, x, y, x, FLOOR_EDGE as f32 + 4.0, rgb(40, 140, 40));
                fb.fill_rect(x as i32 + 1, y as i32 + 6, 3, 2, rgb(50, 160, 50));
                for k in 0..10 {
                    let ang = k as f32 * TAU / 10.0 + t * 0.3;
                    fb.fill_rect((x + ang.cos() * 4.0) as i32, (y + ang.sin() * 4.0) as i32, 2, 2, YELLOW);
                }
                ellipse(fb, x + 0.5, y + 0.5, 2.5, 2.5, rgb(110, 60, 20));
            }
        }

        // pyro: columns of fire on every other beat
        let pyro = matches!(act, Some(Act::Pyro | Act::Finale | Act::WildDances)) && !goodbye;
        if pyro && a.beat && c.beats.is_multiple_of(2) {
            let pair = (c.beats / 2) % 2;
            for (i, f) in self.flames.iter_mut().enumerate() {
                if act == Some(Act::Finale) || i % 2 == pair as usize {
                    *f = 1.0;
                }
            }
        }
        self.burn(fb, t, dt, FLAMES);
        if matches!(act, Some(Act::Pyro | Act::Finale | Act::WildDances)) && a.pulse > 0.2 {
            fb.flash(0.04 * a.pulse * self.flames.iter().cloned().fold(0.0, f32::max));
        }

        // fireworks and confetti for the finale and the bow
        let finale = act == Some(Act::Finale) || goodbye;
        if finale {
            if a.beat && self.rng.below(2) == 0 {
                let (x, y) = (60.0 + self.rng.f() * 264.0, 18.0 + self.rng.f() * 40.0);
                let col = if ukraine { [BLUE, YELLOW][self.rng.below(2) as usize] } else { rainbow(self.rng.f()) };
                self.spawn(x, y, 40, 70.0, col, 0);
            }
            for _ in 0..3 {
                if self.bits.len() < 900 {
                    let col = if ukraine { [BLUE, YELLOW][self.rng.below(2) as usize] } else { rainbow(self.rng.f()) };
                    let (x, ph) = (self.rng.f() * W as f32, self.rng.f() * TAU);
                    self.bits.push(Bit { x, y: -2.0, vx: 0.0, vy: 18.0 + self.rng.f() * 14.0, age: ph, life: 30.0, col, kind: 1 });
                }
            }
        }
        self.particles(fb, dt);

        self.crowd(fb, c, act, wash, goodbye);

        // the lights go up: one big flash when the show starts, a small one on each new act
        if (DOORS..DOORS + 0.5).contains(&t) {
            fb.flash(1.0 - (t - DOORS) / 0.5);
        } else if act.is_some() && age < 0.25 && t > DOORS + 1.0 {
            fb.flash((0.25 - age) * 2.0);
        }
        let singer_feet = if ballad { 136.0 } else if tree { 139.0 } else { s_feet };
        Spots { singer: (fx, singer_feet), guitar: (gx, g_feet), bass: (266.0, b_feet), ufo }
    }

    /// What stays put whatever the camera does: the bow's thank-you, the Ukraine show's
    /// captions and the show clock.
    fn overlays(&self, fb: &mut Fb, c: &Ctx, act: Option<Act>, goodbye: bool) {
        let (t, a) = (c.t, c.a);
        let plan = self.show.plan();
        let ukraine = self.show == Show::Ukraine;
        let age = t - self.act_t0;
        if goodbye {
            // "thank you" in Ukrainian (the font has no Cyrillic), then in English; the party says it in Swedish
            let (big, small) = match self.show {
                Show::Ukraine => ("DYAKUYU!", "THANK YOU!"),
                Show::Party => ("TACK!", "GOD NATT"),
                _ => ("THANK YOU!", "GOOD NIGHT"),
            };
            let w = 7.0 * big.len() as f32 * 3.0;
            let pal = if ukraine { &self.gold } else { c.pal };
            dancing_text(fb, big, (W as f32 - w) / 2.0, 16.0, 3.0, t, a, c.beats, pal);
            let w = font::text_width(small, 2, true);
            font::text(fb, small, (WI - w) / 2, 46, 2, true, rgb(255, 255, 255));
        }

        // the Ukraine show: who is on and how they did at Eurovision
        if let (true, false, Some(act)) = (ukraine, goodbye, act) {
            self.winner_captions(fb, act, age);
        }

        show_clock(fb, t, plan.length);
    }
}

impl Effect for Concert {
    fn draw(&mut self, fb: &mut Fb, c: &Ctx) {
        self.follow(c.t, c.song, c.skips);
        if self.show == Show::Kite {
            // a stage of its own: the quarry at Dalhalla, not filmed by the camera
            return self.dalhalla(fb, c);
        }
        if self.show == Show::Unplugged {
            // a stage of its own, filmed by a camera of its own: slow shots and close-ups
            return self.unplugged(fb, c);
        }
        if self.show == Show::PianoBasso {
            // a stage of its own: the church, filmed slowly
            return self.pianobasso(fb, c);
        }
        if self.show == Show::Musikhjalpen {
            // a stage of its own: the glass studio on the square, following the broadcast
            return self.musikhjalpen(fb, c);
        }
        if self.show == Show::Hultsfred {
            // a stage of its own: Hawaii by the lake, filmed by the same camera crew
            return self.hultsfred(fb, c);
        }
        // the stage goes into a frame of its own, then the camera films it into `fb`
        let mut stage = std::mem::replace(&mut self.stage, Fb { px: Vec::new() });
        let spots = self.scene(&mut stage, c);
        let t = c.t;
        let plan = self.show.plan();
        let act = (t >= DOORS).then(|| plan.acts[self.act]);
        let goodbye = t > plan.length - GOODBYE;
        let cue = Cue {
            t,
            beat: c.a.beat,
            period: c.a.period,
            pulse: c.a.pulse,
            act,
            act_key: (self.act, self.act_t0),
            goodbye,
            note: (!c.text.is_empty() && act.is_some() && !goodbye && (t - DOORS).rem_euclid(NOTE_EVERY) < NOTE_FOR)
                || self.name_up(t, act, goodbye),
            loud: !matches!(act, None | Some(Act::Ballad | Act::Solo | Act::Tree)) && !goodbye,
            secret: self.show == Show::Secret,
        };
        let view = self.cam.direct(&cue, &spots);
        camera::film(&stage, fb, view);
        self.stage = stage;
        self.overlays(fb, c, act, goodbye);
    }
}

/// "LIVE 12:34 / 30:00" in the bottom right corner, with a blinking red dot.
fn show_clock(fb: &mut Fb, t: f32, length: f32) {
    let mmss = |s: u32| format!("{:02}:{:02}", s / 60, s % 60);
    let clock = format!("LIVE {} / {}", mmss(t.clamp(0.0, length) as u32), mmss(length as u32));
    let w = font::text_width(&clock, 1, false);
    let (x, y) = (WI - w - 8, HI - 11);
    fb.fill_rect(x - 10, y - 2, w + 14, 11, rgb(0, 0, 0));
    if ((t * 2.0) as u32).is_multiple_of(2) {
        fb.fill_rect(x - 7, y + 1, 4, 4, rgb(255, 40, 40));
    }
    font::text(fb, &clock, x, y, 1, false, rgb(230, 230, 230));
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::audio::Audio;

    #[test]
    fn queen_comes_up_on_the_rock_concerts_wall_now_and_then() {
        let rock = Concert::new(SEED, Show::Rock);
        let act = Some(Act::Clap);
        let up: Vec<u32> = (DOORS as u32..SECONDS as u32).filter(|&t| rock.name_up(t as f32, act, false)).collect();
        let times = ((SECONDS - DOORS) / NAME_EVERY) as usize; // whole rounds of NAME_EVERY
        assert_eq!(up.len(), times * NAME_FOR as usize, "{NAME_FOR} s every {NAME_EVERY} s");
        assert!(up[0] as f32 > DOORS + 30.0, "not right at the start: {}", up[0]);
        assert!(!rock.name_up(up[0] as f32, None, false), "not in the dark before the show");
        assert!(!rock.name_up(up[0] as f32, act, true), "not in the bow");
        // the other shows have names of their own on the wall, or none
        for show in [Show::Ukraine, Show::Secret, Show::Party] {
            assert!(!Concert::new(SEED, show).name_up(up[0] as f32, act, false), "{show:?}");
        }
    }

    fn frame(fx: &mut Concert, fb: &mut Fb, a: &mut Audio, t: f32, song: u32) {
        a.update(t, 1.0 / 30.0, false);
        let pal = palette(3);
        let skips = fx.skips.unwrap_or(0);
        let c = Ctx { t, time: t, dt: 1.0 / 30.0, a, pal: &pal, beats: a.beats, phase: 0.3, name: "", text: "", image: None, song, skips };
        fx.draw(fb, &c);
    }

    #[test]
    fn the_band_walks_up_and_down_the_stage_and_lines_up_for_the_bow() {
        let (mut fx, mut stage, mut a) = (Concert::new(SEED, Show::Rock), Fb::new(), Audio::new());
        let pal = palette(PALETTE);
        let (mut lo, mut hi) = ([f32::MAX; 3], [f32::MIN; 3]);
        let mut t = DOORS + 1.0;
        while t < DOORS + 60.0 {
            a.update(t, 1.0 / 30.0, false);
            let c = Ctx { t, time: t, dt: 1.0 / 30.0, a: &a, pal: &pal, beats: a.beats, phase: 0.3, name: "", text: "", image: None, song: 0, skips: 0 };
            let s = fx.scene(&mut stage, &c);
            for (i, feet) in [s.singer.1, s.guitar.1, s.bass.1].into_iter().enumerate() {
                lo[i] = lo[i].min(feet);
                hi[i] = hi[i].max(feet);
            }
            t += 1.0 / 30.0;
        }
        for i in 0..3 {
            assert!(hi[i] - lo[i] >= 4.0, "player {i} moves toward the crowd and back: {}..{}", lo[i], hi[i]);
            assert!(hi[i] < FLOOR_EDGE as f32, "player {i} stays on the stage: {}", hi[i]);
            assert!(lo[i] >= FLOOR_TOP as f32 + 12.0, "player {i} stays in front of the drums: {}", lo[i]);
        }
        // on their marks for the bow
        let t = SECONDS - GOODBYE / 2.0;
        a.update(t, 1.0 / 30.0, false);
        let c = Ctx { t, time: t, dt: 1.0 / 30.0, a: &a, pal: &pal, beats: a.beats, phase: 0.3, name: "", text: "", image: None, song: 0, skips: 0 };
        let s = fx.scene(&mut stage, &c);
        assert_eq!((s.singer.1, s.guitar.1, s.bass.1), (137.5, 133.0, 133.0));
    }

    #[test]
    fn the_party_goes_round_the_acts_for_an_hour_and_ends_with_the_finale() {
        // fifteen songs of about four minutes: the acts go round, the finale comes last
        let (mut fx, mut fb, mut a) = (Concert::new(5, Show::Party), Fb::new(), Audio::new());
        let mut seen = Vec::new();
        let mut t = 0.0;
        let mut song = 1;
        while t < PARTY_SECONDS {
            if t > 0.0 && (t as u32).is_multiple_of(232) {
                song += 1;
            }
            frame(&mut fx, &mut fb, &mut a, t, song);
            if seen.last() != Some(&fx.act) {
                seen.push(fx.act);
            }
            t += 1.0;
        }
        assert_eq!(&seen[..9], &[0, 1, 2, 3, 4, 5, 6, 1, 2], "the opener once, then round again from the light show");
        assert_eq!(seen.last(), Some(&7), "the finale last");
        assert_eq!(seen.iter().filter(|&&a| a == 7).count(), 1, "and only once");
        assert_eq!(seen.iter().filter(|&&a| a == 0).count(), 1, "the clap-along opens it, once");
        assert!(fx.act_t0 >= PARTY.finale_from, "the finale waits for the last song, not the last ten minutes");
    }

    #[test]
    fn acts_follow_the_clock_without_songs() {
        let (mut fx, mut fb, mut a) = (Concert::new(1, Show::Rock), Fb::new(), Audio::new());
        let mut seen = Vec::new();
        let mut t = 0.0;
        while t < SECONDS {
            frame(&mut fx, &mut fb, &mut a, t, 0);
            if seen.last() != Some(&fx.act) {
                seen.push(fx.act);
            }
            t += 2.0;
        }
        assert_eq!(seen, vec![0, 1, 2, 3, 4, 5, 6, 7], "every act once, the finale last");
    }

    #[test]
    fn the_arrows_step_through_the_acts_both_ways() {
        let (mut fx, mut fb, mut a) = (Concert::new(7, Show::Rock), Fb::new(), Audio::new());
        let pal = palette(3);
        let mut at = |fx: &mut Concert, t: f32, skips: u32| {
            a.update(t, 1.0 / 30.0, false);
            let c = Ctx { t, time: t, dt: 1.0 / 30.0, a: &a, pal: &pal, beats: 0, phase: 0.0, name: "", text: "", image: None, song: 0, skips };
            fx.draw(&mut fb, &c);
            fx.act
        };
        assert_eq!(at(&mut fx, 20.0, 0), 0);
        assert_eq!(at(&mut fx, 21.0, 1), 1, "→ the next act");
        assert_eq!(at(&mut fx, 22.0, 2), 2);
        assert_eq!(at(&mut fx, 23.0, 1), 1, "← the act before");
        assert_eq!(at(&mut fx, 24.0, 0), 0);
        assert_eq!(at(&mut fx, 24.5, 3), 3, "three presses in one frame, three acts");
        assert_eq!(at(&mut fx, 24.7, 0), 0);
        assert_eq!(at(&mut fx, 25.0, u32::MAX), 0, "← on the first act starts it again");
        assert_eq!(fx.act_t0, 25.0);
        let finale = ROCK.acts.len() - 1;
        assert_eq!(at(&mut fx, ROCK.finale_from + 5.0, u32::MAX), finale, "the finale still comes on time");
        assert_eq!(at(&mut fx, ROCK.finale_from + 6.0, u32::MAX - 1), finale - 1, "← goes back from the finale");
        assert_eq!(at(&mut fx, ROCK.finale_from + 7.0, u32::MAX - 1), finale - 1, "and stays there");
    }

    #[test]
    fn songs_set_the_pace_but_the_first_one_does_not_skip_the_opener() {
        let (mut fx, mut fb, mut a) = (Concert::new(2, Show::Rock), Fb::new(), Audio::new());
        frame(&mut fx, &mut fb, &mut a, 1.0, 0);
        frame(&mut fx, &mut fb, &mut a, 5.0, 1); // the first song arrives
        assert_eq!(fx.act, 0);
        // N moves on at once, even in the opening seconds
        let pal = palette(3);
        let c = Ctx { t: 6.0, time: 6.0, dt: 1.0 / 30.0, a: &a, pal: &pal, beats: 0, phase: 0.0, name: "", text: "", image: None, song: 1, skips: 1 };
        fx.draw(&mut fb, &c);
        assert_eq!(fx.act, 1, "N skips to the next act");
        frame(&mut fx, &mut fb, &mut a, 7.0, 1);
        assert_eq!(fx.act, 1);
        fx.act = 0;
        frame(&mut fx, &mut fb, &mut a, 130.0, 2);
        assert_eq!(fx.act, 1, "a new song, a new act");
        // a long song: no clock change after the usual slot once songs are known
        frame(&mut fx, &mut fb, &mut a, 130.0 + ROCK.slot + 10.0, 2);
        assert_eq!(fx.act, 1);
        frame(&mut fx, &mut fb, &mut a, ROCK.finale_from + 1.0, 2);
        assert_eq!(fx.act, 7, "the finale closes the show whatever plays");
    }

    #[test]
    fn the_secret_show_plays_every_act_once_in_eight_minutes() {
        let (mut fx, mut fb, mut a) = (Concert::new(5, Show::Secret), Fb::new(), Audio::new());
        let mut seen = Vec::new();
        let mut t = 0.0;
        while t < SECRET_SECONDS {
            frame(&mut fx, &mut fb, &mut a, t, 0);
            let act = SECRET.acts[fx.act];
            if seen.last() != Some(&act) {
                seen.push(act);
            }
            t += 1.0;
        }
        assert_eq!(seen, SECRET.acts.to_vec(), "every act once, the finale last");
        assert_eq!(SHOWS[2], ("SECRET SHOW", SECRET_SECONDS));
    }

    #[test]
    fn the_dedication_fits_the_wall() {
        assert_eq!(wall_lines(""), Vec::<String>::new());
        assert_eq!(wall_lines("FOR ABC"), vec!["FOR ABC"]);
        assert_eq!(wall_lines("ABC: SLAVA UKRAINI! HEROIAM SLAVA!"), vec!["ABC: SLAVA UKRAINI!", "HEROIAM SLAVA!"]);
        assert_eq!(wall_lines(&"X".repeat(45)), vec!["X".repeat(20), "X".repeat(20), "X".repeat(5)]);
        assert_eq!(wall_lines(&"AB ".repeat(40)).len(), 3, "at most three lines");
        for l in wall_lines("A DEDICATION OF FORTY LETTERS OR SO, WITH WORDS") {
            assert!(font::text_width(&l, 1, true) <= SCREEN.2, "{l}");
        }
        // drawn on the wall in the show, and nothing breaks without one
        let (mut fx, mut fb, mut a) = (Concert::new(6, Show::Secret), Fb::new(), Audio::new());
        let pal = palette(3);
        a.update(20.0, 1.0 / 30.0, false);
        for text in ["", "ABC: SLAVA UKRAINI!"] {
            let c = Ctx { t: 20.0, time: 20.0, dt: 1.0 / 30.0, a: &a, pal: &pal, beats: 0, phase: 0.0, name: "", text, image: None, song: 0, skips: 0 };
            fx.draw(&mut fb, &c);
        }
    }

    #[test]
    fn the_ukraine_show_plays_its_three_winners_then_the_finale() {
        let (mut fx, mut fb, mut a) = (Concert::new(3, Show::Ukraine), Fb::new(), Audio::new());
        let mut seen = Vec::new();
        let mut t = 0.0;
        while t < UKRAINE_SECONDS {
            frame(&mut fx, &mut fb, &mut a, t, 0);
            let act = UKRAINE.acts[fx.act];
            if seen.last() != Some(&act) {
                seen.push(act);
            }
            t += 1.0;
        }
        assert_eq!(seen, vec![Act::WildDances, Act::Tree, Act::Stefania, Act::Finale]);
        // with songs: the three songs set the pace and the finale still comes at the end
        let (mut fx, mut fb, mut a) = (Concert::new(4, Show::Ukraine), Fb::new(), Audio::new());
        frame(&mut fx, &mut fb, &mut a, 3.0, 1);
        frame(&mut fx, &mut fb, &mut a, 180.0, 2);
        frame(&mut fx, &mut fb, &mut a, 360.0, 3);
        assert_eq!(UKRAINE.acts[fx.act], Act::Stefania);
        frame(&mut fx, &mut fb, &mut a, 545.0, 3);
        assert_eq!(UKRAINE.acts[fx.act], Act::Stefania, "Stefania plays to its end");
        frame(&mut fx, &mut fb, &mut a, UKRAINE.finale_from + 1.0, 3);
        assert_eq!(UKRAINE.acts[fx.act], Act::Finale);
    }

    /// When each song of *Live At Dalhalla* starts on the record.
    fn kite_starts() -> Vec<f32> {
        KITE_SONGS.iter().scan(0.0, |at, s| Some(std::mem::replace(at, *at + s.1))).collect()
    }

    fn unplugged_starts() -> Vec<f32> {
        UNPLUGGED_SONGS.iter().scan(0.0, |at, s| Some(std::mem::replace(at, *at + s.1))).collect()
    }

    #[test]
    fn the_unplugged_show_is_as_long_as_the_record_with_an_act_per_song() {
        assert_eq!(UNPLUGGED.acts.len(), UNPLUGGED_SONGS.len());
        let record: f32 = UNPLUGGED_SONGS.iter().map(|s| s.1).sum();
        assert!((record - UNPLUGGED_SECONDS).abs() < 1.0, "the record is {record} s");
        assert_eq!(SHOWS[5], ("UNPLUGGED LIVE", UNPLUGGED_SECONDS));
        assert_eq!(UNPLUGGED.acts[4], Act::Alone, "Pennyroyal Tea, alone");
        assert_eq!(&UNPLUGGED.acts[9..12], &[Act::Guests; 3], "the guests' three songs");
        assert_eq!(UNPLUGGED.acts.last(), Some(&Act::Sleep));
        // without song names the acts change exactly as each song of the record ends
        let (mut fx, mut fb, mut a) = (Concert::new(5, Show::Unplugged), Fb::new(), Audio::new());
        let mut changes = vec![(0.0, 0)];
        let mut t = 0.0;
        while t < UNPLUGGED_SECONDS {
            frame(&mut fx, &mut fb, &mut a, t, 0);
            if changes.last().unwrap().1 != fx.act {
                changes.push((fx.act_t0, fx.act));
            }
            t += 1.0;
        }
        assert_eq!(changes.len(), UNPLUGGED_SONGS.len());
        for ((at, i), start) in changes.iter().zip(unplugged_starts()) {
            assert!((at - start).abs() < 0.01, "song {i} starts at {at}, the record at {start}");
        }
    }

    #[test]
    fn every_unplugged_act_draws_and_the_singer_gets_close_ups_now_and_then() {
        let (mut fx, mut fb, mut a) = (Concert::new(8, Show::Unplugged), Fb::new(), Audio::new());
        for (i, start) in unplugged_starts().into_iter().enumerate() {
            let mut close = 0;
            let mut s = 0.0;
            while s < UNPLUGGED_SONGS[i].1 - 1.0 {
                frame(&mut fx, &mut fb, &mut a, start + 0.5 + s, 0);
                let act = Some(UNPLUGGED.acts[fx.act]);
                if fx.shot(start + 0.5 + s, act, start + 0.5 + s - fx.act_t0, false).0 == unplugged::Shot::Close {
                    close += 1;
                }
                s += 1.0;
            }
            assert_eq!(fx.act, i);
            let share = close as f32 / UNPLUGGED_SONGS[i].1;
            assert!((0.1..0.5).contains(&share), "song {i}: close-ups {share:.2} of the time");
            assert!(fb.px.iter().any(|&p| p & 0x00FF_FFFF > 0x0040_4040), "song {i} is not all dark");
        }
        // every song opens on the wide shot
        let start = unplugged_starts()[3];
        frame(&mut fx, &mut fb, &mut a, start + 2.0, 0);
        assert_eq!(fx.shot(start + 2.0, Some(Act::Candles), 2.0, false).0, unplugged::Shot::Wide);
    }

    #[test]
    fn the_last_song_ends_on_the_close_up_and_the_stare() {
        let (mut fx, mut fb, mut a) = (Concert::new(9, Show::Unplugged), Fb::new(), Audio::new());
        let last = *unplugged_starts().last().unwrap();
        frame(&mut fx, &mut fb, &mut a, last + 1.0, 0);
        assert_eq!(fx.act, 13);
        let cry = last + 308.0 - 10.0;
        assert_eq!(fx.shot(cry, Some(Act::Sleep), cry - fx.act_t0, false).0, unplugged::Shot::Close, "the last cry");
        let g = UNPLUGGED_SECONDS - GOODBYE;
        assert_eq!(fx.shot(g + 2.0, Some(Act::Sleep), 0.0, true).0, unplugged::Shot::Close, "the stare");
        assert_eq!(fx.shot(g + 12.0, Some(Act::Sleep), 0.0, true).0, unplugged::Shot::Wide, "then good night");
        for s in 0..90 {
            frame(&mut fx, &mut fb, &mut a, g - 20.0 + s as f32 * 0.4, 0);
        }
        assert!(fb.px.iter().any(|&p| p & 0x00FF_FFFF > 0x0040_4040));
    }

    #[test]
    fn unplugged_captions_fit_and_use_letters_the_font_has() {
        for i in 0..UNPLUGGED_SONGS.len() {
            let lines = unplugged::song_caption(i);
            assert_eq!(lines.len(), if (4..=4).contains(&i) || (9..12).contains(&i) { 2 } else { 1 }, "{lines:?}");
            for s in &lines {
                assert_eq!(font::clean(s, 60), *s, "{s} has letters the font cannot draw");
                assert!(8 + font::text_width(s, 1, true) + 2 < WI, "{s} is too wide");
            }
        }
        assert_eq!(unplugged::song_caption(4), ["5/14 PENNYROYAL TEA", "SOLO"]);
        for s in ["NIRVANA", "UNPLUGGED IN NEW YORK", "18 NOVEMBER 1993", "THANK YOU", "GOOD NIGHT, NEW YORK"] {
            assert_eq!(font::clean(s, 40), s);
        }
    }

    fn hultsfred_starts() -> Vec<f32> {
        HULTSFRED_SONGS.iter().scan(0.0, |t, s| Some(std::mem::replace(t, *t + s.1))).collect()
    }

    #[test]
    fn the_hultsfred_show_is_as_long_as_the_record_with_an_act_per_song() {
        assert_eq!(HULTSFRED.acts.len(), HULTSFRED_SONGS.len());
        let record: f32 = HULTSFRED_SONGS.iter().map(|s| s.1).sum();
        assert!((record - HULTSFRED_SECONDS).abs() < 1.0, "the record is {record} s");
        assert_eq!(SHOWS[8], ("HULTSFRED LIVE", HULTSFRED_SECONDS));
        assert_eq!(HULTSFRED.acts[2], Act::Brood, "Born of a Broken Man, in blue");
        assert_eq!(HULTSFRED.acts[3], Act::Fists, "Killing in the Name, fists up");
        assert_eq!(HULTSFRED.acts.last(), Some(&Act::Freedom));
        // without song names the acts change exactly as each song of the record ends
        let (mut fx, mut fb, mut a) = (Concert::new(5, Show::Hultsfred), Fb::new(), Audio::new());
        let mut changes = vec![(0.0, 0)];
        let mut t = 0.0;
        while t < HULTSFRED_SECONDS {
            frame(&mut fx, &mut fb, &mut a, t, 0);
            if changes.last().unwrap().1 != fx.act {
                changes.push((fx.act_t0, fx.act));
            }
            t += 1.0;
        }
        assert_eq!(changes.len(), HULTSFRED_SONGS.len());
        for ((at, i), start) in changes.iter().zip(hultsfred_starts()) {
            assert!((at - start).abs() < 0.01, "song {i} starts at {at}, the record at {start}");
        }
    }

    #[test]
    fn every_hultsfred_act_draws() {
        let (mut fx, mut fb, mut a) = (Concert::new(8, Show::Hultsfred), Fb::new(), Audio::new());
        for (i, start) in hultsfred_starts().into_iter().enumerate() {
            for s in 0..40 {
                frame(&mut fx, &mut fb, &mut a, start + 10.0 + s as f32 * 3.0, 0);
                assert!(fb.px.iter().any(|&p| p & 0x00FF_FFFF > 0x0040_4040), "song {i} is not all dark");
            }
            assert_eq!(fx.act, i);
        }
        for s in 0..60 {
            frame(&mut fx, &mut fb, &mut a, HULTSFRED_SECONDS - 25.0 + s as f32 * 0.4, 0);
        }
        assert!(fb.px.iter().any(|&p| p & 0x00FF_FFFF > 0x0040_4040), "the bow");
    }

    #[test]
    fn hultsfred_captions_fit_and_use_letters_the_font_has() {
        let songs = (0..HULTSFRED_SONGS.len()).map(|i| (hultsfred::song_caption(i), 1));
        let title = hultsfred::TITLE.iter().enumerate().map(|(i, s)| (s.to_string(), if i == 0 { 2 } else { 1 }));
        let bye = hultsfred::BYE.iter().map(|s| (s.to_string(), 2));
        for (s, sc) in songs.chain(title).chain(bye) {
            assert_eq!(font::clean(&s, 60), s, "{s} has letters the font cannot draw");
            assert!(9 + font::text_width(&s, sc, true) + 2 < WI, "{s} is too wide");
        }
    }

    fn pianobasso_starts() -> Vec<f32> {
        PIANOBASSO_SONGS.iter().scan(0.0, |at, s| Some(std::mem::replace(at, *at + s.1))).collect()
    }

    #[test]
    fn the_pianobasso_show_is_as_long_as_the_record_with_an_act_per_piece() {
        assert_eq!(PIANOBASSO.acts.len(), PIANOBASSO_SONGS.len());
        assert_eq!(pianobasso::COMPOSERS.len(), PIANOBASSO_SONGS.len());
        let record: f32 = PIANOBASSO_SONGS.iter().map(|s| s.1).sum();
        assert!((record - PIANOBASSO_SECONDS).abs() < 1.0, "the record is {record} s");
        assert_eq!(SHOWS[6], ("PIANOBASSO", PIANOBASSO_SECONDS));
        assert_eq!(PIANOBASSO.acts[2], Act::Interlude, "the bass alone");
        assert_eq!(PIANOBASSO.acts.last(), Some(&Act::Largo));
        // without song names the acts change exactly as each piece of the record ends
        let (mut fx, mut fb, mut a) = (Concert::new(5, Show::PianoBasso), Fb::new(), Audio::new());
        let mut changes = vec![(0.0, 0)];
        let mut t = 0.0;
        while t < PIANOBASSO_SECONDS {
            frame(&mut fx, &mut fb, &mut a, t, 0);
            if changes.last().unwrap().1 != fx.act {
                changes.push((fx.act_t0, fx.act));
            }
            t += 1.0;
        }
        assert_eq!(changes.len(), PIANOBASSO_SONGS.len());
        for ((at, i), start) in changes.iter().zip(pianobasso_starts()) {
            assert!((at - start).abs() < 0.01, "piece {i} starts at {at}, the record at {start}");
        }
    }

    #[test]
    fn every_pianobasso_piece_draws_and_opens_on_the_whole_church() {
        let (mut fx, mut fb, mut a) = (Concert::new(8, Show::PianoBasso), Fb::new(), Audio::new());
        for (i, start) in pianobasso_starts().into_iter().enumerate() {
            frame(&mut fx, &mut fb, &mut a, start + 2.0, 0);
            assert_eq!(fx.act, i);
            let act = Some(PIANOBASSO.acts[i]);
            assert_eq!(fx.pb_shot(act, 2.0, false).0, pianobasso::Shot::Wide, "piece {i} opens wide");
            let mut closer = 0;
            let mut s = 2.0;
            while s < PIANOBASSO_SONGS[i].1 - 1.0 {
                frame(&mut fx, &mut fb, &mut a, start + s, 0);
                if fx.pb_shot(act, s, false).0 != pianobasso::Shot::Wide {
                    closer += 1;
                }
                s += 1.0;
            }
            assert!(fb.px.iter().any(|&p| p & 0x00FF_FFFF > 0x0040_4040), "piece {i} is not all dark");
            if PIANOBASSO_SONGS[i].1 > 60.0 {
                assert!(closer > 0, "piece {i} never comes closer");
            }
        }
    }

    #[test]
    fn pianobasso_captions_fit_and_use_letters_the_font_has() {
        for i in 0..PIANOBASSO_SONGS.len() {
            for s in &pianobasso::piece_caption(i) {
                assert_eq!(font::clean(s, 60), *s, "{s} has letters the font cannot draw");
                assert!(8 + font::text_width(s, 1, true) + 2 < WI, "{s} is too wide");
            }
        }
        assert_eq!(pianobasso::piece_caption(0), ["1/9 GNOSSIENNE NO. 1", "ERIK SATIE"]);
        for s in ["PIANOBASSO", "TRANQUILLO IV", "PIANO OCH STÅBAS", "TACK!", "THANK YOU FOR LISTENING"] {
            assert_eq!(font::clean(s, 40), s);
        }
    }

    #[test]
    fn the_kite_show_is_as_long_as_the_record_with_an_act_per_song() {
        assert_eq!(KITE.acts.len(), KITE_SONGS.len());
        let record: f32 = KITE_SONGS.iter().map(|s| s.1).sum();
        assert!((record - KITE_SECONDS).abs() < 1.0, "the record is {record} s");
        assert_eq!(SHOWS[3], ("KITE LIVE", KITE_SECONDS));
        // without song names the acts change when the record's songs do, once each, in order
        let (mut fx, mut fb, mut a) = (Concert::new(5, Show::Kite), Fb::new(), Audio::new());
        let mut changes = vec![(0.0, 0)];
        let mut t = 0.0;
        while t < KITE_SECONDS {
            frame(&mut fx, &mut fb, &mut a, t, 0);
            if changes.last().unwrap().1 != fx.act {
                changes.push((t, fx.act));
            }
            t += 0.5;
        }
        let acts: Vec<usize> = changes.iter().map(|c| c.1).collect();
        assert_eq!(acts, (0..17).collect::<Vec<_>>(), "every song once, in order");
        for ((at, i), start) in changes.iter().zip(kite_starts()) {
            assert!((at - start).abs() <= 1.0, "song {} starts at {at} s, on the record at {start} s", i + 1);
        }
    }

    #[test]
    fn kite_songs_arriving_a_little_behind_the_clock_keep_their_own_act() {
        // Spotify starts the record a few seconds after the show: every song arrives just
        // after the clock moved on to its act, and must not push the show one act ahead
        let (mut fx, mut fb, mut a) = (Concert::new(6, Show::Kite), Fb::new(), Audio::new());
        let starts = kite_starts();
        let mut t = 0.0;
        while t < KITE_SECONDS - 30.0 {
            let song = starts.iter().filter(|&&s| s + 4.0 <= t).count() as u32 + 1;
            frame(&mut fx, &mut fb, &mut a, t, song);
            let playing = starts.iter().filter(|&&s| s + 4.0 <= t).count().saturating_sub(1);
            if starts.iter().all(|&s| (t - s - 4.0).abs() > 6.0) {
                assert_eq!(fx.act, playing, "at {t} s");
            }
            t += 1.0;
        }
        // a skip (Space) moves on at once, and the show still ends on the last song
        let (mut fx, mut fb, mut a) = (Concert::new(7, Show::Kite), Fb::new(), Audio::new());
        frame(&mut fx, &mut fb, &mut a, 2.0, 1);
        frame(&mut fx, &mut fb, &mut a, 100.0, 2);
        assert_eq!(fx.act, 1, "a new song well into an act is the next act");
        frame(&mut fx, &mut fb, &mut a, KITE.finale_from + 1.0, 2);
        assert_eq!(fx.act, 16);
    }

    #[test]
    fn kite_captions_fit_and_use_letters_the_font_has() {
        for i in 0..KITE_SONGS.len() {
            let lines = dalhalla::song_caption(i);
            assert_eq!(lines.len(), if [7, 16].contains(&i) { 2 } else { 1 }, "{lines:?}");
            for s in &lines {
                assert_eq!(font::clean(s, 60), *s, "{s} has letters the font cannot draw");
                assert!(8 + font::text_width(s, 1, true) + 2 < WI, "{s} is too wide");
            }
        }
        assert_eq!(dalhalla::song_caption(10)[0], "11/17 GLASSY EYES");
        for s in ["TACK DALHALLA!", "GOD NATT", "LIVE AT DALHALLA", "KITE"] {
            assert_eq!(font::clean(s, 40), s);
        }
    }

    #[test]
    fn every_kite_act_draws() {
        let (mut fx, mut fb, mut a) = (Concert::new(8, Show::Kite), Fb::new(), Audio::new());
        for (i, start) in kite_starts().into_iter().enumerate() {
            for s in 0..40 {
                frame(&mut fx, &mut fb, &mut a, start + 0.5 + s as f32 * 0.25, 0);
            }
            assert_eq!(fx.act, i);
        }
        // the goodbye, and a picture that is not all black
        for s in 0..80 {
            frame(&mut fx, &mut fb, &mut a, KITE_SECONDS - 17.0 + s as f32 * 0.2, 0);
        }
        assert!(fb.px.iter().any(|&p| p & 0x00FF_FFFF > 0x0040_4040));
    }

    #[test]
    fn each_winner_is_named_with_its_eurovision_placement_beside_the_wall() {
        let (sx, sy, sw, _) = SCREEN;
        for &act in &UKRAINE.acts[..3] {
            let [who, how] = winner_lines(act);
            assert!(who.len() >= 2 && how.len() == 4, "{act:?}");
            assert_eq!(how[0].0, "1ST PLACE");
            for (s, bold, _) in who.iter().chain(&how) {
                assert!(font::text_width(s, 1, *bold) <= CAPTION_W, "{s} is too wide");
                assert_eq!(font::clean(s, 40), *s, "{s} has letters the font cannot draw");
            }
            // both columns clear the speaker stacks (x 4..40 and 344..380) and their tops (y 60)
            let widest = |lines: &[(&str, bool, u32)]| lines.iter().map(|(s, b, _)| font::text_width(s, 1, *b)).max().unwrap();
            assert!(sx - 6 - widest(&who) - 2 > 40 && sx + sw + 6 + widest(&how) + 2 < 344);
            assert!(sy + 3 + who.len().max(how.len()) as i32 * 10 < 60);
        }
        assert_eq!(winner(Act::WildDances).map(|w| w.0), Some("RUSLANA"));
        assert_eq!(winner(Act::Stefania).map(|w| w.2), Some("2022"));
        assert!(winner(Act::Finale).is_none() && winner(Act::Clap).is_none());
    }

    #[test]
    fn musikhjalpen_follows_talk_and_music_with_some_hysteresis() {
        use musikhjalpen::{Mode, State};
        let mut st = State::default();
        let dt = 1.0 / 60.0;
        // live sound: talk once the detector is sure, music again once it is sure of that
        st.update(20.0, dt, false, false, 0.5);
        assert_eq!(st.mode(), Mode::Music, "not sure yet");
        st.update(20.1, dt, false, false, 0.7);
        assert_eq!(st.mode(), Mode::Talk);
        st.update(20.2, dt, false, false, 0.45);
        assert_eq!(st.mode(), Mode::Talk, "in between: stays");
        // a pause keeps the talk, whatever the detector says
        st.update(20.3, dt, false, true, 0.0);
        assert_eq!(st.mode(), Mode::Talk);
        st.update(20.4, dt, false, false, 0.2);
        assert_eq!(st.mode(), Mode::Music);
        // without sound the show talks for half a minute in every two and a half
        let mut st = State::default();
        let talk: Vec<bool> = (0..300).map(|s| {
            st.update(s as f32, 1.0, true, false, 0.0);
            st.mode() == Mode::Talk
        }).collect();
        assert!(talk[20] && !talk[60] && talk[170] && !talk[200]);
        assert_eq!(talk.iter().filter(|&&t| t).count(), 60);
    }

    #[test]
    fn the_musikhjalpen_stage_draws_both_ways_and_talk_goes_to_the_hosts() {
        let (mut fx, mut fb, mut a) = (Concert::new(SEED, Show::Musikhjalpen), Fb::new(), Audio::new());
        let mut shots = (vec![], vec![]);
        for f in 0..(80 * 30) {
            let t = f as f32 / 30.0;
            frame(&mut fx, &mut fb, &mut a, t, 0);
            if t > 14.0 {
                let pal = palette(PALETTE);
                let c = Ctx { t, time: t, dt: 1.0 / 30.0, a: &a, pal: &pal, beats: (t * 2.0) as u32, phase: 0.0, name: "", text: "", image: None, song: 0, skips: 0 };
                let (shot, _) = fx.mh_shot(&c, false);
                match fx.mh.mode() {
                    musikhjalpen::Mode::Talk => shots.0.push(shot),
                    musikhjalpen::Mode::Music => shots.1.push(shot),
                }
            }
        }
        assert!(!shots.0.is_empty() && !shots.1.is_empty(), "both talk and music in the first 80 s");
        // talk: every close shot is at the desk (x left of the riser), music: some on the band
        for s in &shots.0 {
            if let musikhjalpen::Shot::Medium(x, y, _) = s {
                assert!(*x < 200.0 || *y > 150.0, "talk shot at the band: {s:?}");
            }
        }
        assert!(shots.1.iter().any(|s| matches!(s, musikhjalpen::Shot::Medium(x, y, _) if *x > 200.0 && *y < 120.0)));
        assert_eq!(SHOWS[7].0, "MUSIKHJÄLPEN");
        assert!(crate::fx::seasonal().iter().any(|d| d.name == SHOWS[7].0));
    }
}
