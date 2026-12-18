// Glue between the browser and the Rust demos in ufo.wasm: captures audio, hands
// FFT bins to Rust, blits the framebuffer, and (optionally) tells Rust what
// Spotify is playing and hands over the artist picture.

import * as spotify from './spotify.js';
import { artistPhotos } from './pictures.js';
import { Radio, DECADES, GENRES, DEFAULT_DECADE, DEFAULT_GENRE, P3_STREAMS } from './radio.js';
import * as lastfm from './lastfm.js';
import { createGuide, audioKind, setAudioKind, canShare, songs } from './guide.js';
import { initPlaylists, setlistLink } from './playlists.js';
import { initEggs, christmasWeek } from './eggs.js';
import { initConcerts, secretFromHash, SCHEDULE_URL } from './concerts.js';
import * as tempo from './tempo.js';
import { createIntro, introDue } from './intro.js';
import { isMusikhjalpenVisitor, createSoundHelp } from './musikhjalpen.js';

const $ = (id) => document.getElementById(id);
const canvas = $('c');
const ctx = canvas.getContext('2d');
const panel = $('panel');
const toast = $('toast');

const { instance } = await WebAssembly.instantiateStreaming(fetch('ufo.wasm'), {});
const ex = instance.exports;
const demo = ex.ufo_new();
ex.ufo_seed?.(demo, crypto.getRandomValues(new Uint32Array(1))[0]); // a new shuffle each start
const W = ex.ufo_width();
const H = ex.ufo_height();
canvas.width = W;
canvas.height = H;
const mem = () => ex.memory.buffer;
window.ufo = { ex, demo }; // for poking at it from the console

function say(text, ms = 6000) {
  toast.textContent = text;
  toast.style.opacity = 1;
  clearTimeout(say.timer);
  say.timer = setTimeout(() => (toast.style.opacity = 0), ms);
}

// One button over the demo for the one thing to do next, where keys and the panel are a long
// way off on a phone: "Connect Spotify" (a link from the computer brought the Client ID) or
// "Open Spotify" (a show's setlist found no Spotify app to play on), "Play … in Spotify" (a
// show's music, without a connection). `href` makes it a link, opened in a new tab so this
// page stays, and `then` runs as it opens; `run` makes it a button. offer('') takes it away.
// `alt: { label, run }` adds a second way beside it (a show's music: Connect Spotify).
// They wait behind the settings panel, where they would cover the panel's own buttons, and come
// back when the demo runs again; `overPanel` keeps them up over the panel too (Connect Spotify,
// which arrives as the page opens with the panel up).
const acts = $('acts');
const act = $('act');
const actAlt = $('act-alt');
let actRun = null;
let actThen = null;
let altRun = null;
function offer(label, { href = '', run = null, then = null, alt = null, overPanel = false } = {}) {
  act.textContent = label;
  act.hidden = !label;
  acts.classList.toggle('over-panel', overPanel);
  actRun = run;
  actThen = href ? then : null;
  act.href = href || '#';
  act.target = href ? '_blank' : '';
  actAlt.textContent = alt?.label || '';
  actAlt.hidden = !(label && alt);
  altRun = alt?.run || null;
}
act.addEventListener('click', (e) => {
  const run = actRun;
  if (!run) {
    const then = actThen;
    // after the click, so the link still opens
    setTimeout(() => {
      act.hidden = true;
      actAlt.hidden = true;
    }, 0);
    then?.();
    return;
  }
  e.preventDefault();
  offer('');
  run();
});
actAlt.addEventListener('click', (e) => {
  e.preventDefault();
  const run = altRun;
  offer('');
  run?.();
});

// Settings of a published site (site/config.json becomes site-config.json there); none locally.
const LOCAL = /^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname);
const siteConfig = LOCAL ? {} : await fetch('site-config.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
const lastfmKey = () => siteConfig.lastfmApiKey || localStorage.getItem('ufo.lastfm.key') || '';
let guide = null; // the setup guide, made once the Spotify login is settled (below)
let intro = null; // the first visit's intro (intro.js), made at the end of start-up (below)
let refreshPlaylists = null; // the ufoscene.net playlist picker in the Spotify section (below)

// ------------------------------------------------------------------ demo list

const demos = new TextDecoder()
  .decode(new Uint8Array(mem(), ex.ufo_list(demo), ex.ufo_list_len(demo)))
  .trim()
  .split('\n')
  .map((l) => l.split('\t'));
const list = $('demos');
demos.forEach(([name, group, parts], i) => {
  const el = document.createElement('div');
  el.innerHTML = `${i + 1}. ${name} <small>${group}</small>`;
  el.title = parts;
  el.onclick = () => {
    ex.ufo_set_demo(demo, i);
    start();
  };
  list.append(el);
});
function markCurrent() {
  const cur = ex.ufo_current_demo(demo);
  [...list.children].forEach((el, i) => el.classList.toggle('on', i === cur));
  const n = cur + 1;
  if (location.hash !== `#${n}`) history.replaceState(null, '', `#${n}`);
}
// #spotify=<Client ID>: the computer's "On your phone" QR code (below) brings the Spotify
// app's Client ID, so nobody types 32 letters on a phone; Connect Spotify (offered once the
// guide is ready) then logs in. A Client ID only names the app: the login uses PKCE, no
// secret. It leaves the address bar at once, like the secret show's code below.
const sentClientId = location.hash.match(/^#spotify=([A-Za-z0-9]{16,64})$/)?.[1] || '';
if (sentClientId) {
  history.replaceState(null, '', location.pathname + location.search);
  if (sentClientId !== spotify.clientId()) {
    spotify.logout(); // a login belongs to the app it was made with
    spotify.setClientId(sentClientId);
  }
}
// #egg-<code>-<letters>: the secret show for a donor (concerts.js). The code leaves the address
// bar at once, so a screenshot or a shared link does not give it away.
const eggHash = location.hash.startsWith('#egg-') ? location.hash : '';
if (eggHash) history.replaceState(null, '', location.pathname + location.search);
const fromHash = parseInt(location.hash.slice(1), 10);
if (fromHash >= 1 && fromHash <= demos.length) ex.ufo_set_demo(demo, fromHash - 1);
// A show's own address starts it as soon as the page is ready (see the end of this file):
// ufoscene.net/kite, /queen (or /concert), /ukraine, /unplugged, /hultsfred, /pianobasso and /musikhjalpen, or
// #kite, #queen, #concert, #ukraine, #party, #unplugged, #hultsfred, #pianobasso, #musikhjalpen.
const SHOW_LINKS = { kite: 'kite', queen: 'rock', concert: 'rock', ukraine: 'ukraine', party: 'party', unplugged: 'unplugged', hultsfred: 'hultsfred', pianobasso: 'pianobasso', musikhjalpen: 'musikhjalpen' };
const linkWord = (location.pathname.match(/\/(kite|queen|concert|ukraine|unplugged|hultsfred|pianobasso|musikhjalpen)\/?$/i)?.[1] || location.hash.slice(1)).toLowerCase();
let showOnStart = Object.hasOwn(SHOW_LINKS, linkWord) ? SHOW_LINKS[linkWord] : null;
/** The address that opens `show` (…/#kite): where the Spotify login comes back to, into the show. */
const showAddress = (show) => {
  const word = Object.keys(SHOW_LINKS).find((w) => SHOW_LINKS[w] === show);
  return word ? `${new URL(spotify.pageBase()).pathname}#${word}` : null;
};
const showFromLink = showOnStart;

const juke = $('juke');
juke.value = localStorage.getItem('ufo.juke') || '2'; // shuffle unless the visitor chose otherwise
ex.ufo_set_jukebox(demo, Number(juke.value));
juke.onchange = () => {
  localStorage.setItem('ufo.juke', juke.value);
  ex.ufo_set_jukebox(demo, Number(juke.value));
};
// with shuffle, a visit without #N in the address starts at a random demo too
if (!(fromHash >= 1 && fromHash <= demos.length) && juke.value === '2') ex.ufo_random_demo(demo);

// ------------------------------------------------------------------ audio

let analyser = null;
let freq = null;
let audioTried = false;
let ac = null;
let loopback = false;
// Untouched stereo: Chrome otherwise records mono with voice processing.
const PLAIN = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: { ideal: 2 } };

// Where the page plays the music it hears. "" = the tab's default output: Cast tab sends it to
// the TV (and Chrome mutes it on the Mac). A named device (speakers, AirPlay TV, HDMI) plays it
// there. "off" plays nothing. It is never played into BlackHole, which would loop it back in.
const sink = $('sink');
const savedSink = localStorage.getItem('ufo.sink') || '';

async function fillSinks() {
  const outs = (await navigator.mediaDevices.enumerateDevices()).filter(
    (d) => d.kind === 'audiooutput' && d.deviceId !== 'default' && d.deviceId !== 'communications' && !/blackhole/i.test(d.label),
  );
  [...sink.options].slice(2).forEach((o) => o.remove());
  for (const d of outs) sink.add(new Option(d.label || 'output device', d.label));
  sink.value = [...sink.options].some((o) => o.value === savedSink) ? savedSink : '';
}

async function applySink() {
  localStorage.setItem('ufo.sink', sink.value);
  if (!ac || !(loopback || radio)) return;
  try {
    if (sink.value === 'off') await ac.setSinkId({ type: 'none' });
    else if (sink.value === '') await ac.setSinkId('');
    else {
      const d = (await navigator.mediaDevices.enumerateDevices()).find((x) => x.kind === 'audiooutput' && x.label === sink.value);
      await ac.setSinkId(d ? d.deviceId : '');
    }
  } catch (e) {
    say(`Could not switch output (${e.message})`);
  }
}
sink.onchange = applySink;

// The sound source that runs now ('' until the first Start), and the stream it listens to.
let activeKind = '';
let inputStream = null;
/** Stop the running source, so Start can switch to the one picked since. */
function stopSource() {
  radio?.audio.pause();
  clearTimeout(radio?.songTimer); // a stopped station must not keep announcing its songs
  inputStream?.getTracks().forEach((t) => t.stop());
  inputStream = null;
  analyser = null;
  audioTried = false;
  activeKind = '';
}

async function startAudio() {
  // the music picked in the panel or the setup guide (G); radio when nothing was picked yet
  const kind = audioKind() || 'radio';
  if (audioTried && kind === activeKind) return; // already running: Start just carries on
  if (audioTried) stopSource();
  activeKind = kind;
  // these calls start inside the user's click or key, so the browser lets them ask
  if (kind === 'radio') return startRadio();
  if ((kind === 'tab' || kind === 'screen') && canShare()) return shareAudio();
  audioTried = true;
  // Spotify in its app (a phone): nothing here can hear it, so nothing listens; the demo keeps
  // Spotify's song and tempo when connected (playbackAt), else its autopilot or the tapped beat
  if (kind === 'spotify') return;
  try {
    ac ??= new AudioContext();
    let stream = await navigator.mediaDevices.getUserMedia({ audio: PLAIN });
    // Labels are only visible after permission was granted, so look for BlackHole now.
    const devices = await navigator.mediaDevices.enumerateDevices();
    const loop = devices.find((d) => d.kind === 'audioinput' && /blackhole/i.test(d.label));
    if (loop) {
      const current = stream.getAudioTracks()[0].getSettings().deviceId;
      if (current !== loop.deviceId) {
        stream.getTracks().forEach((t) => t.stop());
        stream = await navigator.mediaDevices.getUserMedia({ audio: { ...PLAIN, deviceId: { exact: loop.deviceId } } });
      }
      loopback = true;
    }
    inputStream = stream;
    const src = ac.createMediaStreamSource(stream);
    analyser = ac.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.55;
    freq = new Uint8Array(analyser.frequencyBinCount);
    src.connect(analyser);
    await fillSinks();
    if (loopback) {
      src.connect(ac.destination);
      await applySink();
      const where = sink.value === '' ? 'this tab — cast it with ⋮ → Cast… → Cast tab' : sink.selectedOptions[0].text;
      const def = (await navigator.mediaDevices.enumerateDevices()).find((d) => d.kind === 'audiooutput' && d.deviceId === 'default');
      if (sink.value === '' && /blackhole/i.test(def?.label || '')) {
        say('Music loops back into BlackHole until you cast this tab. Cast it now, or press P and pick your speakers under "Play the music on".', 12000);
      } else say(`Listening to ${loop.label}. Music plays on: ${where}. Change it with P → "Play the music on".`, 9000);
    } else {
      const label = stream.getAudioTracks()[0].label || 'microphone';
      say(`BlackHole not found — listening to ${label}. See README for loopback setup.`);
    }
    if (ac.state === 'suspended') await ac.resume();
  } catch (err) {
    say(`No audio (${err.name}). Running on autopilot at 125 BPM.`);
  }
}

// No-install alternative to BlackHole: share a Chrome tab that plays the music (such as
// open.spotify.com) or the entire screen with its system audio (Windows; macOS 14.2+ with a
// recent Chrome). Chrome only offers audio together with video, so ask for a tiny video track.
async function shareAudio() {
  audioTried = true; // do not also open the microphone
  try {
    const stream = await navigator.mediaDevices.getDisplayMedia({
      video: { frameRate: 1, width: 320 },
      audio: { ...PLAIN, suppressLocalAudioPlayback: true },
      systemAudio: 'include',
      selfBrowserSurface: 'exclude',
    });
    const track = stream.getAudioTracks()[0];
    const surface = stream.getVideoTracks()[0]?.getSettings().displaySurface;
    if (!track) {
      stream.getTracks().forEach((t) => t.stop());
      audioTried = false; // the next Start asks again
      activeKind = '';
      say('No sound was shared. Pick a tab or Entire screen and switch on its "share audio" option.', 10000);
      return;
    }
    inputStream = stream;
    ac ??= new AudioContext();
    if (ac.state === 'suspended') await ac.resume();
    const src = ac.createMediaStreamSource(new MediaStream([track]));
    analyser = ac.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.55;
    freq = new Uint8Array(analyser.frequencyBinCount);
    src.connect(analyser);
    // A shared tab goes quiet (suppressLocalAudioPlayback), so play it from this tab instead:
    // Cast tab then takes the music to the TV. Screen audio is already playing on the computer.
    if (surface === 'browser') src.connect(ac.destination);
    track.onended = () => {
      analyser = null;
      audioTried = false; // the next Start asks again
      activeKind = '';
      say('Audio sharing stopped. Running on autopilot at 125 BPM.');
    };
    say(surface === 'browser' ? 'Listening to the shared tab. Its music now plays from this tab.' : 'Listening to the computer\'s sound.', 8000);
  } catch (err) {
    audioTried = false; // the next Start asks again
    activeKind = '';
    say(`No audio shared (${err.name}). Running on autopilot at 125 BPM.`);
  }
}

// The settings panel (P) pauses everything: the demo stands still, the radio stops, the sound
// this tab plays goes quiet, and Spotify pauses (Premium). Closing the panel carries on.
let paused = false;
let pausedAt = 0;
let pausedTotal = 0; // ms the demo stood still, taken off its clock so parts keep their length
let spotifyPausedByUs = false;
/** localStorage key: the music that played last, 'radio' or 'spotify', for the next visit. */
const LAST_MUSIC = 'ufo.music';
function setPaused(on) {
  if (on === paused) return;
  paused = on;
  keepAwake();
  if (on) {
    pausedAt = performance.now();
    radio?.audio.pause();
    ac?.suspend().catch(() => {});
    if (songs() === 'spotify' && spotify.connected()) {
      spotify.pause().then(() => (spotifyPausedByUs = true)).catch(() => {});
    }
  } else {
    heldBySpotify = false; // carrying on here: no longer waiting for Spotify
    pausedTotal += performance.now() - pausedAt;
    ac?.resume().catch(() => {});
    if (activeKind === 'radio' && radio?.i >= 0) radio.audio.play().catch(() => {});
    // the radio took over from Spotify: it stays paused
    if (spotifyPausedByUs && activeKind !== 'radio') {
      spotifyPausedByUs = false;
      spotify.resume().catch(() => {});
    }
  }
}

// A phone dims and locks its screen after a minute or so without a touch, which would put
// Kite at Dalhalla (87 minutes) out in the dark. The screen stays on while a demo or a show
// runs, not while the panel pauses it. The browser lets go of the lock whenever the page is
// hidden (another app, the screen locked by hand), so it is asked for again when it is back,
// and on a tap, for browsers that only grant it in one.
let wakeLock = null;
let wakeAsking = false;
async function keepAwake() {
  const want = !paused && document.body.classList.contains('running') && document.visibilityState === 'visible';
  if (!want) {
    wakeLock?.release().catch(() => {});
    wakeLock = null;
    return;
  }
  if (wakeLock || wakeAsking || !navigator.wakeLock) return;
  wakeAsking = true;
  try {
    const lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => wakeLock === lock && (wakeLock = null));
    wakeLock = lock;
  } catch {
    // not now (battery saver, or no tap yet): the next tap or return to the page asks again
  } finally {
    wakeAsking = false;
  }
}
document.addEventListener('visibilitychange', keepAwake);
document.addEventListener('pointerdown', keepAwake);

// Now and then, while a demo runs: where the settings are.
const touchScreen = matchMedia('(pointer: coarse)').matches;
let hintTimer = null;
function scheduleHint(ms) {
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => {
    // never over another message (a station or song name): try again a little later
    if (toast.style.opacity === '1') return scheduleHint(10000);
    const keys = soundStarted ? 'Press P for settings · G for the setup guide' : 'Space for the radio · G for the setup guide · P for settings';
    if (panel.style.display === 'none' && !guide?.isOpen()) say(touchScreen ? 'Tap the screen for settings' : keys, 4000);
    scheduleHint(4 * 60 * 1000);
  }, ms);
}

let christmasShown = false;
// The page opens with the demo already running on its 125 BPM autopilot: a browser lets sound
// start only inside a click or a key. Until then a button at the top opens the setup guide,
// and Space or Enter starts the sound picked last time (the radio on a first visit).
let soundStarted = false;
const guideCta = $('guide-cta');
function soundBegins() {
  soundStarted = true;
  guideCta.hidden = true;
}
/** `sound: false` runs the demo without asking for any sound (the page's first start). */
function start({ sound = true } = {}) {
  // restart the chosen demo so its title card shows
  if (panel.style.display !== 'none' && !paused) ex.ufo_set_demo(demo, ex.ufo_current_demo(demo));
  // from 23 to 28 December, the first start of the evening opens with the Christmas scene
  if (!christmasShown && christmasWeek(new Date())) ex.ufo_christmas(demo);
  christmasShown = true;
  const show = showOnStart;
  if (show) {
    showOnStart = null;
    beginShow(show);
  }
  panel.style.display = 'none';
  document.body.classList.add('running');
  // the radio is about to play: the Spotify song the panel paused stays paused (startRadio)
  if (sound && (audioKind() || 'radio') === 'radio') spotifyPausedByUs = false;
  setPaused(false);
  keepAwake();
  scheduleHint(12000);
  if (!sound) return;
  soundBegins();
  // a show with a setlist brings its own music (on Spotify, or what the visitor puts on): the
  // tab's radio would play over it and its station messages would hide the show's. A shared
  // tab or screen can only be asked for in a click, so a show opened by its link leaves that
  // to the next Start. The secret show has no setlist: whatever plays carries on. Musikhjälpen
  // follows the broadcast, which the radio would drown: its help box picks P3, a tab or the microphone.
  const kind = audioKind() || 'radio';
  const needsClick = (kind === 'tab' || kind === 'screen') && !(navigator.userActivation?.isActive ?? true);
  const ownMusic = show && (SHOWS[show].setlist || SHOWS[show].broadcast);
  if (!(ownMusic && kind === 'radio') && !(show && needsClick)) startAudio();
}
// The panel's menu row: each explainer button opens its box under the row (one at a time)
// and closes it again.
const explainers = [...document.querySelectorAll('#menu [data-explain]')];
function explain(btn) {
  const open = btn?.getAttribute('aria-expanded') !== 'true';
  for (const b of explainers) {
    const on = open && b === btn;
    b.setAttribute('aria-expanded', String(on));
    $(b.dataset.explain).hidden = !on;
  }
}
for (const b of explainers) b.addEventListener('click', () => explain(b));

function togglePanel() {
  const show = panel.style.display === 'none';
  panel.style.display = show ? '' : 'none';
  document.body.classList.toggle('running', !show);
  setPaused(show);
  if (show) list.querySelector('.on')?.scrollIntoView({ block: 'nearest' });
}

$('go').addEventListener('click', () => start());
// 🥁 Tap the beat: back to the demo (without starting a sound: the music is elsewhere), and the
// next taps on the screen set the tempo (see tap below)
$('tap-go').addEventListener('click', () => {
  start({ sound: false });
  armTaps();
});

// ------------------------------------------------------------------ the concert

// Shows on a pixel stage (demo/src/fx/concert.rs), then the demos carry on:
// C: half an hour of rock concert, Queen's songs (the setlist in playlists/concert.txt).
// U: ten minutes of Ukraine's three Eurovision winners (playlists/ukraine.txt).
// K: Kite at Dalhalla, as long as the record Live At Dalhalla (playlists/kite-dalhalla.txt).
// S: Svensk fest, an hour of Swedish 80s and 90s party hits, one per artist (playlists/party.txt).
// A: Nirvana's MTV Unplugged in New York, as long as the record (playlists/unplugged.txt).
// L: Rage Against the Machine's Live at the Grand Olympic Auditorium, as long as the record
// (playlists/hultsfred.txt), on the Hawaii stage of the Hultsfred festival in 2009.
// BASSO typed in a demo or a show (eggs.js), an easter egg with no button: PianoBasso, piano and ståbas, the record Tranquillo IV
// (playlists/pianobasso.txt, not in the playlists' index.json).
// M: Musikhjälpen live from a glass studio on a snowy square (ufoscene.net/musikhjalpen). No
// setlist: it follows the broadcast it hears in a shared tab or the microphone, a concert with
// the crowd when music plays and the hosts when they talk (Audio::talk in the demo).
// Also the panel's buttons, the shows' addresses (ufoscene.net/kite, /queen, /ukraine, or
// #kite …), or ufo.concert('kite'). The secret show has no key: a donor's secret link or a
// booked public concert opens it (concerts.js), with a dedication on the LED wall.
// With Spotify connected (Premium) the show's music starts in order on the Spotify app, and
// every new song brings the next act. The same key again ends the show.
const SHOWS = {
  rock: { id: 0, setlist: 'playlists/concert.txt', key: 'C', name: 'Concert' },
  ukraine: { id: 1, setlist: 'playlists/ukraine.txt', key: 'U', name: 'Ukraine at Eurovision' },
  secret: { id: 2, setlist: null, key: '', name: 'Secret show' },
  kite: { id: 3, setlist: 'playlists/kite-dalhalla.txt', key: 'K', name: 'Kite at Dalhalla' },
  party: { id: 4, setlist: 'playlists/party.txt', key: 'S', name: 'Svensk fest' },
  unplugged: { id: 5, setlist: 'playlists/unplugged.txt', key: 'A', name: 'MTV Unplugged' },
  pianobasso: { id: 6, setlist: 'playlists/pianobasso.txt', key: 'BASSO', name: 'PianoBasso' },
  musikhjalpen: { id: 7, setlist: null, broadcast: true, key: 'M', name: 'Musikhjälpen live' },
  hultsfred: { id: 8, setlist: 'playlists/hultsfred.txt', key: 'L', name: 'Rage at Hultsfred' },
};
let secretOpen = false; // a right secret link, or a public concert, opened it on this page
let showNote = ''; // the dedication for the next show's LED wall
let currentShow = null;
// what Spotify played from when the show's songs began (see showFollowsSpotify): undefined
// until the first song of the show is seen
let showContext;
const inConcert = () => ex.ufo_concert_left(demo) > 0;

/** End the show that is on and carry on with the demos. */
function endShow(why) {
  musicOpened = null;
  if (showOffer) {
    showOffer = false;
    offer('');
  }
  if (setlistWaiting) {
    setlistWaiting = null;
    offer('');
  }
  mhHelp?.close();
  if (!inConcert()) return;
  ex.ufo_set_demo(demo, ex.ufo_current_demo(demo));
  say(`${SHOWS[currentShow]?.name || 'The show'} over: ${why}`, 4000);
}

/**
 * During a show, a playlist the listener switches to in Spotify ends it: the setlist plays
 * as single songs (no playlist), so a playlist that was not on when the show began means
 * someone picked other music. Other changes (the setlist starting) just move the baseline.
 */
function showFollowsSpotify(context) {
  if (!inConcert()) return;
  const uri = context?.uri ?? null;
  if (showContext !== undefined && uri !== showContext && context?.type === 'playlist') {
    endShow('a playlist is on, back to the demos');
    return;
  }
  showContext = uri;
}

// A show whose setlist found no Spotify app to play on (or one that did not start): the page
// offers "Open Spotify" with the record, and tries again when the visitor comes back from it.
let setlistWaiting = null;
/** The open.spotify.com page of a `spotify:album:…` or `spotify:track:…` URI; the Spotify app opens it on a phone. */
const openLink = (uri) => {
  const [, kind, id] = uri?.match(/^spotify:(album|track|playlist):([A-Za-z0-9]{22})$/) || [];
  return id ? `https://open.spotify.com/${kind}/${id}` : 'https://open.spotify.com/';
};
async function setlistBack() {
  const show = setlistWaiting;
  if (!show || document.visibilityState !== 'visible') return;
  setlistWaiting = null; // focus and visibilitychange both come: one retry
  offer('');
  if (!inConcert() || currentShow !== show) return;
  // pressed play in Spotify: the "now playing" watcher follows it from here
  if ((await spotify.player().catch(() => null))?.playing) return;
  playSetlist(show);
}
document.addEventListener('visibilitychange', setlistBack);
window.addEventListener('focus', setlistBack); // a desktop app leaves the tab visible

// Without a Spotify connection, one tap opens the show's music in the Spotify app: a public
// playlist or record (web/playlists/index.json, group "show"), which anyone can open, Free or
// Premium. The show starts again in the same tap, so its acts keep time with the music: Kite
// at Dalhalla follows the record's own song lengths, the others change acts on the clock (and
// with the songs, when Last.fm names them). Back on the page, one more tap lets the
// microphone hear the music, so the lights follow its beat.
let musicOpened = null; // the show whose music was just opened in Spotify
let showOffer = false; // the button is the show's (Play in Spotify, or the microphone)
/** A Spotify search for a setlist's record (# album:), until its link is in index.json. */
async function recordSearch(setlist) {
  const { songs, album } = spotify.parsePlaylist(await (await fetch(setlist)).text(), '');
  const artist = album && songs[0]?.split(/\s+[-–—]\s+/)[0];
  return artist ? `https://open.spotify.com/search/${encodeURIComponent(`${artist} ${album}`)}` : '';
}
async function offerShowMusic(show) {
  const { setlist, name, id } = SHOWS[show];
  const link = (await setlistLink(setlist.split('/').pop())) || (await recordSearch(setlist).catch(() => ''));
  if (!link || currentShow !== show || !inConcert()) return false;
  showOffer = true;
  offer('▶ Play it in Spotify', {
    href: link,
    then: () => {
      if (currentShow !== show || !inConcert()) return;
      ex.ufo_concert(demo, id); // from the top, with the music
      musicOpened = show;
    },
    // a link can only open the setlist in Spotify; connected (Premium), the page starts it itself
    alt: { label: '🔑 Connect Spotify', run: () => guide?.openSpotify({ back: showAddress(show) }) },
  });
  const tap = touchScreen ? 'Tap' : 'Press';
  say(`${name} on! ${tap} Play in Spotify, start the music there and come back: the show starts again with it.`, 12000);
  return true;
}
function musicBack() {
  const show = musicOpened;
  if (!show || document.visibilityState !== 'visible') return;
  musicOpened = null; // focus and visibilitychange both come: one offer
  if (!inConcert() || currentShow !== show || analyser || !navigator.mediaDevices?.getUserMedia) return;
  showOffer = true;
  offer('🎤 Sync to the music via microphone', {
    run: () => {
      setAudioKind('mic');
      showSound();
      start(); // inside the tap, so the browser may ask for the microphone
    },
  });
  say('For lights on the beat, let the microphone hear the music. Without it the show keeps time by itself.', 10000);
}
document.addEventListener('visibilitychange', musicBack);
window.addEventListener('focus', musicBack);

async function playSetlist(show) {
  const { setlist, name, broadcast } = SHOWS[show];
  if (broadcast) return listenToBroadcast();
  if (!setlist) {
    say(`${name}! Put some music on. Thank you for supporting Ukraine's defence 💙💛`, 9000);
    return;
  }
  if (!spotify.connected()) {
    if (await offerShowMusic(show)) return;
    const where = touchScreen ? 'in the settings (tap the screen)' : '(G)';
    say(`${name} on! Put the music on, or connect Spotify ${where} to start the setlist from here.`, 9000);
    return;
  }
  say(`${name} on! Finding the setlist in Spotify…`, 5000);
  let first = null; // the record, or the setlist's first song: what "Open Spotify" opens
  try {
    const text = await (await fetch(setlist)).text();
    const { name: title, songs, album } = spotify.parsePlaylist(text, name);
    // a setlist that is a whole record (a live album): play the record itself, in order
    const artist = album && songs[0]?.split(/\s+[-–—]\s+/)[0];
    const record = artist && (await spotify.findAlbum(artist, album).catch(() => null));
    if (record) {
      first = record.uri;
      await spotify.play(record.uri, { shuffle: false });
      say(`${record.label}: the whole record, in order. Enjoy the show!`, 6000);
      return;
    }
    const hits = (await Promise.all(songs.map((s) => spotify.findTrack(s).catch(() => null)))).filter(Boolean);
    if (!hits.length) throw new Error('none of its songs were found');
    first = hits[0].uri;
    await spotify.play(hits.map((h) => h.uri), { shuffle: false });
    say(`${title}: ${hits.length} songs, in order. Enjoy the show!`, 6000);
  } catch (e) {
    if (e.status === 404 || e.status === 409) {
      // no Spotify app open (404), or one that took the setlist but did not play it (409)
      setlistWaiting = show;
      offer('▶ Open Spotify', { href: openLink(first) });
      const open = touchScreen ? 'Tap Open Spotify' : 'Press Open Spotify (or open the Spotify app)';
      if (e.status === 404) say(`No Spotify app is open. ${open}, then come back here: ${name} starts by itself.`, 12000);
      else say(`The setlist is loaded in ${e.device || 'Spotify'}, but Spotify did not start it. Press play there, or open Spotify with the button and come back.`, 12000);
    } else if (e.status === 403) say('Starting songs from here needs Spotify Premium. Start the music in Spotify yourself.', 9000);
    else say(`Could not start the setlist (${e.message}).`, 8000);
  }
}

function beginShow(show) {
  currentShow = show;
  showContext = undefined;
  if (ex.ufo_set_concert_note) {
    const bytes = new TextEncoder().encode(show === 'secret' ? showNote : '').slice(0, 1024);
    new Uint8Array(mem(), ex.ufo_text_buf(demo), 1024).set(bytes);
    ex.ufo_set_concert_note(demo, bytes.length);
  }
  ex.ufo_concert(demo, SHOWS[show].id);
  // a show with a setlist brings its own music: stop the tab's radio, which would play over it,
  // and the song the panel paused must not come back on over the setlist (start() resumes it).
  // The secret show has no setlist, so whatever plays keeps playing.
  // P3 played here is Musikhjälpen's broadcast itself: it keeps playing.
  if (SHOWS[show].setlist || SHOWS[show].broadcast) {
    if (activeKind === 'radio' && !(SHOWS[show].broadcast && onP3())) stopSource();
    if (spotify.connected()) spotifyPausedByUs = false;
  }
  playSetlist(show);
}

// Musikhjälpen live hears the broadcast: P3 played by this page (any browser, a phone too), a
// shared tab (P3 or SVT Play in another tab) or the microphone. Already listening to one: carry
// on. Otherwise the help box says how, and its buttons start one inside their click.
const LIVE_KINDS = ['tab', 'screen', 'mic', 'blackhole'];
let mhHelp = null;
/** The radio plays P3 (Musikhjälpen's broadcast), not a station of the visitor's decade. */
const onP3 = () => activeKind === 'radio' && radio?.list === P3_STREAMS && radio.i >= 0;
function listenToP3() {
  if (audioTried) stopSource();
  activeKind = 'radio';
  soundBegins();
  startRadio(P3_STREAMS);
}
function listenWith(kind) {
  setAudioKind(kind);
  showSound();
  guide?.showStatus();
  soundBegins();
  startAudio();
}
function listenToBroadcast() {
  if (analyser && (LIVE_KINDS.includes(activeKind) || onP3())) {
    say('Musikhjälpen live: the stage follows what it hears. Music brings the concert, talk the hosts. ♥', 9000);
    return;
  }
  mhHelp ??= createSoundHelp({ p3: listenToP3, tab: () => listenWith('tab'), mic: () => listenWith('mic'), shareable: canShare() });
  mhHelp.open();
}

/** Start `show` ('rock', 'ukraine', 'kite', 'party', 'unplugged', 'hultsfred', 'pianobasso', 'musikhjalpen', or 'secret' once unlocked); the same show again ends it. */
function concert(show = 'rock') {
  if (!SHOWS[show] || (show === 'secret' && !secretOpen)) return;
  if (inConcert() && currentShow === show) {
    endShow('back to the demos');
    return;
  }
  // from the panel: Start closes it and begins the show, without its usual radio
  if (panel.style.display !== 'none') {
    showOnStart = show;
    start();
    return;
  }
  showOnStart = null; // started here, so Start must not start it again
  beginShow(show);
}
window.ufo.concert = concert;

// The secret link: Start opens the secret show, with the donor's letters on the stage.
if (eggHash) {
  secretFromHash(eggHash).then((letters) => {
    if (letters === null) {
      say('That secret link did not work. Copy the whole link from pi.ufoscene.net.', 9000);
      return;
    }
    secretOpen = true;
    showNote = letters ? `THANK YOU ${letters}` : 'THANK YOU';
    if (panel.style.display === 'none') beginShow('secret'); // already started
    else showOnStart = 'secret';
    say('🛸 The secret show is unlocked. Press Start!', 9000);
  });
}
$('concert-go').addEventListener('click', () => concert('rock'));
$('ukraine-go').addEventListener('click', () => concert('ukraine'));
$('kite-go').addEventListener('click', () => concert('kite'));
$('party-go').addEventListener('click', () => concert('party'));
$('unplugged-go').addEventListener('click', () => concert('unplugged'));
$('hultsfred-go').addEventListener('click', () => concert('hultsfred'));
$('musikhjalpen-go').addEventListener('click', () => concert('musikhjalpen'));

// Share: the system share sheet where there is one, otherwise copy the link. A page on this
// computer (127.0.0.1) shares https://ufoscene.net instead, since nobody else can open it.
const SITE = 'https://ufoscene.net/';
$('show-qr').addEventListener('click', () => {
  start();
  ex.ufo_show_qr(demo);
});
$('share-ufo').addEventListener('click', async () => {
  const local = /^(127\.0\.0\.1|localhost|\[::1\])$/.test(location.hostname);
  const url = local ? SITE : spotify.pageBase();
  const data = { title: 'ufoscene.net — a hymn to the Swedish demo scene', text: '100 Amiga-style demos that dance to your music #ufoscene', url };
  try {
    if (navigator.share) await navigator.share(data);
    else {
      await navigator.clipboard.writeText(url);
      say(`Link copied: ${url}`, 4000);
    }
  } catch (e) {
    if (e.name !== 'AbortError') say(`Could not share (${e.message}). The link: ${url}`, 8000);
  }
});
// No setup at all: internet radio, by decade and genre (80s & 90s by default).
// Space / B change station.
let radio = null;
const decadeSel = $('decade');
const genreSel = $('genre');
const radioChoice = () => ({
  decade: DECADES[localStorage.getItem('ufo.radio.decade')] ? localStorage.getItem('ufo.radio.decade') : DEFAULT_DECADE,
  genre: GENRES[localStorage.getItem('ufo.radio.genre')] ? localStorage.getItem('ufo.radio.genre') : DEFAULT_GENRE,
});
const radioLabel = ({ decade, genre }) =>
  genre === 'any' ? `${DECADES[decade][0]} radio` : `${DECADES[decade][0]} ${GENRES[genre][0]} radio`;
for (const [id, [label]] of Object.entries(DECADES)) decadeSel.add(new Option(label, id));
for (const [id, [label]] of Object.entries(GENRES)) genreSel.add(new Option(label, id));
/** After the decade or genre changed (here or in the guide): show it, and retune if the radio plays. */
function radioChanged() {
  const c = radioChoice();
  decadeSel.value = c.decade;
  genreSel.value = c.genre;
  if (activeKind === 'radio' && radio && radio.i >= 0) {
    say(`Tuning in ${radioLabel(c)} …`, 9000);
    radio.choose(c.decade, c.genre).catch((e) => say(`No station found for ${radioLabel(c)} (${e.message}).`, 8000));
  }
}
decadeSel.onchange = () => {
  localStorage.setItem('ufo.radio.decade', decadeSel.value);
  radioChanged();
};
genreSel.onchange = () => {
  localStorage.setItem('ufo.radio.genre', genreSel.value);
  radioChanged();
};
radioChanged();
/** The radio replaces Spotify: pause it (Premium), and do not resume it when the panel closes. */
function pauseSpotifyForRadio() {
  spotifyPausedByUs = false;
  if (spotify.connected()) spotify.pause().catch(() => {});
}
/** `streams`: play that one station (P3_STREAMS) instead of the chosen decade's radio. */
async function startRadio(streams = null) {
  audioTried = true; // do not also open the microphone
  pauseSpotifyForRadio();
  localStorage.setItem(LAST_MUSIC, 'radio');
  try {
    ac ??= new AudioContext();
    if (ac.state === 'suspended') await ac.resume();
    if (!radio) {
      radio = new Radio(ac, (st) => {
        if (radio.list === P3_STREAMS) {
          sendTrack(st.name, 'MUSIKHJÄLPEN LIVE');
          say('Sveriges Radio P3 plays here: the stage follows Musikhjälpen. Music brings the concert, talk the hosts. ♥', 9000);
          return;
        }
        sendTrack(st.name, 'RADIO - SPACE FOR NEXT STATION');
        // a new station brings a new demo: the next one, or a random one with shuffle (J)
        if (follow.checked && !inConcert()) {
          if (juke.value === '2') ex.ufo_random_demo(demo);
          else ex.ufo_next_demo(demo);
        }
        firstSong = true; // the station's first song keeps the demo the station just got
        say(`Radio: ${st.name}. Space = next station, B = previous.`, 6000);
      });
      // Stations that send the song: dancing artist and title, a new demo per song,
      // artist photos from Wikimedia Commons and the cover from iTunes.
      radio.onSong = async (artist, title) => {
        const main = artist.split(/\s+(?:feat\.?|ft\.?|featuring|x|vs\.?|with)\s+/i)[0];
        const art = await lastfm.cover(artist, title).catch(() => null);
        const cover = art ? { url: art, credit: 'COVER: ITUNES' } : null;
        await songStarted(artist, title, main, null, cover);
      };
      radio.analyser = ac.createAnalyser();
      radio.analyser.fftSize = 1024;
      radio.analyser.smoothingTimeConstant = 0.55;
      radio.node.connect(radio.analyser);
      radio.node.connect(ac.destination);
      await fillSinks();
      await applySink();
    }
    analyser = radio.analyser;
    freq = new Uint8Array(analyser.frequencyBinCount);
    const c = radioChoice();
    // the first time, or after another choice: that list; back from another source: the same station
    if (streams) {
      say('Tuning in Sveriges Radio P3 …', 9000);
      await radio.listenTo(streams);
    } else if (radio.i < 0 || radio.decade !== c.decade || radio.genre !== c.genre) {
      say(`Tuning in ${radioLabel(c)} …`, 9000);
      await radio.choose(c.decade, c.genre);
    } else {
      await radio.audio.play();
      radio.watchSongs(radio.list[radio.i]); // stopSource() stopped asking for its songs
    }
  } catch (e) {
    say(`No radio station could be played (${e.message}). Running on autopilot.`, 8000);
  }
}

// The sound picker: Radio, a shared tab, or whatever the setup guide chose (microphone,
// BlackHole, an app's sound). The choice is the guide's own (localStorage ufo.audio), so the two
// always agree; Start (or Space) then switches to it.
const soundInputs = [...document.querySelectorAll('#sound input')];
const OTHER = { screen: 'App sound', blackhole: 'BlackHole', mic: 'Microphone' };
function showSound() {
  const kind = audioKind() || 'radio';
  const other = kind in OTHER;
  for (const i of soundInputs) i.checked = i.value === (other ? 'other' : kind);
  $('sound-other').querySelector('span').textContent = other ? `${OTHER[kind]} (G)` : 'Microphone… (G)';
  // A phone cannot share a tab's sound: Spotify takes the tab's place there, with the same
  // ufoscene.net playlists (Open in Spotify opens the app; Play in Spotify once connected)
  const share = canShare();
  $('sound-tab').hidden = !share && kind !== 'tab';
  $('sound-tab').querySelector('input').disabled = !share;
  $('sound-spotify').hidden = share && kind !== 'spotify';
  $('radio-opts').hidden = kind !== 'radio';
  $('tab-opts').hidden = kind !== 'tab' && kind !== 'spotify';
  $('tab-note').hidden = kind !== 'tab';
  $('spotify-note').hidden = kind !== 'spotify';
}
for (const i of soundInputs) {
  i.onchange = () => {
    if (i.value === 'other') {
      showSound(); // stays on the current choice until the guide picks another
      guide?.open(1);
      return;
    }
    setAudioKind(i.value);
    showSound();
    guide?.showStatus();
    // Radio: Spotify stops and the demo starts with the radio at once (still inside the click)
    if (i.value === 'radio') {
      pauseSpotifyForRadio(); // before start(), whose setPaused(false) would resume Spotify
      start();
    }
  };
}
showSound();
// easter eggs (see eggs.js); its key codes listen before the keys below
window.ufo.egg = initEggs({
  start: (kind, arg) => ex.ufo_egg(demo, kind, arg),
  concert: (show) => concert(show), // BASSO: PianoBasso
  snow: (on) => ex.ufo_set_snow(demo, on ? 1 : 0),
  isRunning: () => panel.style.display === 'none' && !guide?.isOpen(),
});
window.ufo.christmas = () => ex.ufo_christmas(demo); // to see the Christmas scene any day
// Public concerts booked on pi.ufoscene.net play here at their time (concerts.js).
initConcerts({
  url: siteConfig.concertsUrl ?? SCHEDULE_URL,
  play: (note) => {
    secretOpen = true;
    showNote = note;
    if (!(inConcert() && currentShow === 'secret')) beginShow('secret');
  },
  isRunning: () => panel.style.display === 'none' && !guide?.isOpen(),
  say,
});
// A phone has no P key: on a touch screen a tap on the running demo opens the settings and a
// double tap goes fullscreen. The tap waits a moment, so a double tap doesn't open them as well.
let touchTap = false;
let tapTimer = null;
canvas.addEventListener('pointerdown', (e) => (touchTap = e.pointerType !== 'mouse'));
canvas.addEventListener('click', () => {
  if (tapping || !touchTap || panel.style.display !== 'none' || guide?.isOpen()) return;
  if (tapTimer) {
    clearTimeout(tapTimer);
    tapTimer = null;
    document.documentElement.requestFullscreen?.().catch(() => {});
    return;
  }
  tapTimer = setTimeout(() => {
    tapTimer = null;
    if (panel.style.display === 'none') togglePanel();
  }, 300);
});
canvas.addEventListener('dblclick', () => {
  if (!touchTap && !tapping) document.documentElement.requestFullscreen();
});
// Tapping the beat (D, or 🥁 Tap the beat): every tap on the screen is a beat, also outside
// the picture on a phone held upright, until the taps stop.
window.addEventListener('pointerdown', (e) => {
  if (!tapping || panel.style.display !== 'none' || guide?.isOpen() || intro?.isOpen()) return;
  if (e.target instanceof Element && e.target.closest('button, a, #guide')) return;
  tap(e.timeStamp);
});
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement || e.target === guideCta) return;
  const k = e.key.toLowerCase();
  if (intro?.isOpen()) {
    // the intro is on top: arrows, Escape and G are its own; Space and Enter press its buttons
    if (intro.key(k)) e.preventDefault();
    return;
  }
  if (guide?.isOpen()) {
    // the guide is on top: its buttons take Space and Enter, Escape closes it
    if (k === 'escape') guide.close();
    return;
  }
  if (mhHelp?.isOpen()) {
    // Musikhjälpen's sound box: its buttons take Space and Enter; Escape closes it, M ends the show
    if (k === 'escape') mhHelp.close();
    else if (k === 'm') concert('musikhjalpen');
    return;
  }
  if (k === 'p' && e.repeat) {
    e.preventDefault(); // holding P down must not flick the panel open and shut
    return;
  }
  const running = panel.style.display === 'none';
  if ((k === ' ' || k === 'enter') && running && !soundStarted) start();
  else if (activeKind === 'radio' && radio && ((k === ' ' && running) || k === 'b')) {
    // P3 is the broadcast itself, one station: nothing to skip to in the show; after it, the
    // visitor's own radio comes back
    if (!onP3()) (k === 'b' ? radio.prev() : radio.next()).catch(() => {});
    else if (!inConcert()) startRadio();
  }
  else if ((k === ' ' && running) || k === 'b') nextSong(k === 'b');
  else if (k === ' ' || k === 'enter') start();
  else if (k === 'f') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen();
  } else if (k === 'n') ex.ufo_next_scene(demo);
  else if (k === 'h') ex.ufo_toggle_hud(demo);
  else if (k === 'q') ex.ufo_show_qr(demo);
  else if (k === 'c') concert('rock');
  else if (k === 'u') concert('ukraine'); // U-F-O also starts the flyby egg
  else if (k === 'k') concert('kite');
  else if (k === 's') concert('party');
  else if (k === 'a') concert('unplugged'); // the cheat code's last key goes to the egg instead
  else if (k === 'l') concert('hultsfred');
  else if (k === 'm') concert('musikhjalpen');
  else if (k === 't') {
    setTv(!tvmode.checked);
    say(tvmode.checked ? 'TV mode on: steady 30 fps, no scanlines' : 'TV mode off: 60 fps with scanlines', 2500);
  }
  // in a show: the next or the previous act; otherwise the next or the previous demo
  else if (k === 'arrowright') forward(running);
  else if (k === 'arrowleft') ex.ufo_back(demo);
  else if (k === 'r') ex.ufo_random_demo(demo);
  else if (k === 'd' && running) e.repeat || tap(e.timeStamp);
  else if (k === 'escape' && explainers.some((b) => b.getAttribute('aria-expanded') === 'true')) explain(null);
  else if (k === 'p' || k === 'escape') togglePanel();
  else if (k === 'g') guide?.openG();
  else if (k === 'j') {
    juke.value = String((Number(juke.value) + 1) % 3);
    juke.onchange();
    say(`After a demo: ${juke.selectedOptions[0].text}`, 2500);
  } else return;
  e.preventDefault();
});

// ------------------------------------------------------------------ the beat

// With no sound to hear (Spotify in the app on a phone, the microphone off) the demo runs on
// its autopilot. Set to the song's tempo, and on the song's beat where Spotify says how far into
// the song it is, the demo still moves with the music (tempo.js). Live sound always wins.
const demoClock = (perf = performance.now()) => perf - pausedTotal; // the clock ufo_frame gets
/** The song now playing: `offsetMs` is where a beat falls in it, `tapBeat` a tapped beat. */
let beatSong = { key: '', id: '', bpm: 0, offsetMs: null, tapBeat: NaN };
let playing = null; // { id, start }: the Spotify song now playing began at `start` (demo clock)

function applyTempo() {
  const s = beatSong;
  const start = playing && s.id && playing.id === s.id ? playing.start : null;
  const beat = s.offsetMs != null && start != null ? start + s.offsetMs : s.tapBeat;
  ex.ufo_set_tempo?.(demo, s.bpm, s.bpm ? beat : NaN);
}

/** A new song: the tempo tapped for it before, else Spotify's, else the 125 BPM autopilot. */
async function tempoForSong(artist, title, id = '') {
  const key = tempo.songKey({ id, artist, title });
  beatSong = { key, id, bpm: 0, offsetMs: null, tapBeat: NaN };
  const known = tempo.remembered(key);
  if (known) Object.assign(beatSong, known);
  else if (id && spotify.connected()) {
    const bpm = await spotify.tempo(id);
    if (beatSong.key !== key) return; // the song changed meanwhile
    // Spotify gives the tempo but not where the beats are: the song's start is taken as one
    if (bpm) Object.assign(beatSong, { bpm, offsetMs: 0 });
  }
  applyTempo();
}

/** Each Spotify poll: how far into the song it is, which puts the beats where the song has them. */
function playbackAt(p) {
  if (!p) {
    playing = null;
    return;
  }
  if (paused) return; // the demo clock stands still; the next poll after the panel catches up
  const start = demoClock(p.at) - p.progressMs;
  const was = playing?.id === p.id ? playing.start : null;
  // a poll's timing wobbles by tens of ms: small changes are followed slowly, a jump (a seek,
  // a pause in the Spotify app) at once
  const next = was == null || Math.abs(start - was) > 300 ? start : was + (start - was) * 0.3;
  playing = { id: p.id, start: next };
  if (was == null || Math.abs(next - was) > 15) applyTempo();
}

// Tap the beat: D on a keyboard (each press a beat), or 🥁 Tap the beat in the panel and then
// taps on the screen. Two seconds after the last tap the tempo is set, and remembered for the song.
const TAPS_END = 2000;
let tapping = false;
let taps = [];
let tapsTimer = null;
function armTaps() {
  tapping = true;
  taps = [];
  clearTimeout(tapsTimer);
  tapsTimer = setTimeout(endTaps, 10000); // no tap at all: give up
  say(touchScreen ? '🥁 Tap the screen in time with the beat, 4 times or more' : '🥁 Press D in time with the beat, 4 times or more', 6000);
}
function tap(perf) {
  if (!tapping) armTaps();
  taps.push(demoClock(perf));
  clearTimeout(tapsTimer);
  tapsTimer = setTimeout(endTaps, TAPS_END);
  if (taps.length > 1) say(`🥁 ${'●'.repeat(Math.min(taps.length, 16))}`, TAPS_END);
}
function endTaps() {
  const got = taps;
  tapping = false;
  taps = [];
  clearTimeout(tapsTimer);
  if (!got.length) return say('No taps: the beat stays as it was', 3000);
  const t = tempo.fromTaps(got);
  if (!t) return say('Too few or too uneven taps: try again, 4 or more in time with the beat', 6000);
  const s = beatSong;
  const start = playing && s.id && playing.id === s.id ? playing.start : null;
  Object.assign(s, { bpm: t.bpm, tapBeat: t.beatAt, offsetMs: start != null ? tempo.mod(t.beatAt - start, 60000 / t.bpm) : null });
  tempo.remember(s.key, s.bpm, s.offsetMs);
  applyTempo();
  say(`♩ ${Math.round(tempo.fold(t.bpm))} BPM${s.key ? ', remembered for this song' : ''}`, 5000);
}
window.ufo.tempo = (bpm, beatMs = NaN) => ex.ufo_set_tempo(demo, bpm, beatMs); // to try from the console

// ------------------------------------------------------------------ on the home screen

// ufoscene.net installs as an app (manifest.webmanifest): an icon on the home screen, and the
// demo on the whole screen without the browser's bars. Chrome and Edge offer that through
// beforeinstallprompt; Safari on an iPhone or iPad only by hand (Share, Add to Home Screen).
const installBtn = $('install');
const installed = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const appleTouch = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let installPrompt = null;
installBtn.hidden = installed() || !appleTouch;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // the button in the panel instead of the browser's own bar
  installPrompt = e;
  installBtn.hidden = false;
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  installBtn.hidden = true;
  say('Installed: ufoscene.net is on your home screen', 6000);
});
installBtn.onclick = async () => {
  if (!installPrompt) {
    say('In Safari: tap Share (the square with the arrow up), then Add to Home Screen', 12000);
    return;
  }
  const p = installPrompt;
  installPrompt = null;
  await p.prompt();
  installBtn.hidden = (await p.userChoice).outcome === 'accepted';
};

// ------------------------------------------------------------------ Spotify

const spstate = $('spstate');
const result = $('result');
const follow = $('follow');
const pics = $('pics');
follow.checked = localStorage.getItem('ufo.follow') !== '0';
pics.checked = localStorage.getItem('ufo.pics') !== '0';
follow.onchange = () => localStorage.setItem('ufo.follow', follow.checked ? '1' : '0');
pics.onchange = () => localStorage.setItem('ufo.pics', pics.checked ? '1' : '0');

function showSpotifyState() {
  spstate.textContent = spotify.connected() ? 'connected ✓' : 'not connected';
  $('connect').textContent = spotify.connected() ? 'Disconnect' : 'Connect…';
  // a phone has no screen to show itself a QR code on; the link works everywhere
  $('sp-phone').hidden = touchScreen || !spotify.clientId();
  $('sp-link').hidden = !spotify.clientId();
  $('sp-phone-note').hidden = $('sp-link').hidden || !LOCAL;
  refreshPlaylists?.();
}
if (location.hostname === 'localhost') {
  spstate.textContent = `Open http://127.0.0.1:${location.port}/ instead — Spotify only accepts 127.0.0.1`;
}

// Connecting (Client ID, redirect URI) is explained in the setup guide's step 2.
$('connect').onclick = () => {
  if (!spotify.connected()) return guide?.open(2);
  spotify.logout();
  showSpotifyState();
};

// On your phone: a QR code to ufoscene.net/#spotify=<Client ID> for the phone to scan, so it
// can connect the same Spotify app without anyone typing the Client ID (see sentClientId).
// The phone logs in on ufoscene.net, so a Spotify app made for ./run.sh on this computer
// needs that site's redirect URI as well. With a show on, the link is the show's own address
// (ufoscene.net/kite#spotify=…): the phone logs in there and comes back into the show.
const SHOW_PATHS = { kite: 'kite', rock: 'queen', ukraine: 'ukraine', unplugged: 'unplugged', hultsfred: 'hultsfred' };
function phoneLink() {
  const path = inConcert() ? SHOW_PATHS[currentShow] || '' : '';
  return `${new URL(path, LOCAL ? SITE : spotify.pageBase()).href}#spotify=${spotify.clientId()}`;
}
const alsoRedirect = () => (LOCAL ? ` Your Spotify app needs ${new URL('callback', SITE).href} as a second redirect URI for that.` : '');
$('sp-phone').onclick = () => {
  const link = phoneLink();
  const bytes = new TextEncoder().encode(link);
  start();
  new Uint8Array(mem(), ex.ufo_text_buf(demo), 1024).set(bytes.slice(0, 1024));
  if (!ex.ufo_show_link_qr?.(demo, bytes.length)) {
    say(`Open this on your phone: ${link}`, 20000);
    return;
  }
  // after the station's name, which Start shows first
  setTimeout(() => say(`Scan it with your phone: it opens ${new URL(link).host} with your Spotify app, ready to connect.${alsoRedirect()}`, 15000), 3000);
};
// The same link as text, for a phone with no computer screen to scan: a phone gets its share
// sheet (Messages, AirDrop, mail), a computer the clipboard. Pasted into the setup guide's
// Client ID field, the link works too (guide.js takes the Client ID out of it).
$('sp-link').onclick = async () => {
  const link = phoneLink();
  if (touchScreen && navigator.share) {
    try {
      await navigator.share({ title: 'ufoscene.net with my Spotify app', url: link });
    } catch {} // closed without sharing
    return;
  }
  try {
    await navigator.clipboard.writeText(link);
    say(`Link copied. Send it to your phone and open it there: one tap on Connect Spotify.${alsoRedirect()}`, 12000);
  } catch {
    say(`Open this on your phone: ${link}`, 20000);
  }
};

// Space while a demo runs: next song in Spotify (B: previous). The song change then
// brings a new demo through the "now playing" watcher as usual.
async function nextSong(back) {
  if (!spotify.connected()) {
    say('Connect Spotify in the setup guide (G) to skip songs with Space.', 5000);
    return;
  }
  try {
    await spotify.skip(back);
    say(back ? 'Previous song' : 'Next song', 1500);
  } catch (e) {
    say(e.status === 403 ? 'Spotify only allows skipping songs from other apps with Premium.' : `Could not skip (${e.message})`, 7000);
  }
}

// → while a demo runs: the next demo (in a show: the next act) at once, and the next song in
// Spotify with it. The song that → asked for then only shows its name: the demo or the act
// already changed for it, so the "now playing" watcher must not change it a second time.
// The radio has no songs to skip (Space changes station), and Last.fm can only listen.
const SKIP_WAIT = 15000; // a song that comes later than this is not the one → asked for
let skippedAt = -Infinity;
let premiumSaid = false;
function forward(running) {
  ex.ufo_forward(demo);
  if (!running || activeKind === 'radio' || !spotify.connected()) return;
  skippedAt = performance.now();
  spotify.skip().catch((e) => {
    skippedAt = -Infinity;
    // said once, not on every press: → still steps through the demos without Premium
    if (e.status === 403 && !premiumSaid) say('The demo changed, but Spotify only allows skipping songs from other apps with Premium.', 7000);
    premiumSaid ||= e.status === 403;
  });
}

/** `skipped`: the song → asked for, which must not move a show on again. */
function sendTrack(artist, title, skipped = false) {
  // (also used from the console to test: ufo.sendTrack('ARTIST', 'SONG'))
  const bytes = new TextEncoder().encode(`${artist}\n${title}`).slice(0, 1024);
  new Uint8Array(mem(), ex.ufo_text_buf(demo), 1024).set(bytes);
  if (skipped && ex.ufo_set_skipped_track) ex.ufo_set_skipped_track(demo, bytes.length);
  else ex.ufo_set_track(demo, bytes.length);
}

window.ufo.sendTrack = (a, t) => sendTrack(a, t);
// Hand a 256×256 RGBA picture to the demo, with its credit line (photographer, licence, source).
function sendPixels(px, credit = '') {
  new Uint8Array(mem(), ex.ufo_image_buf(demo), 256 * 256 * 4).set(px);
  const bytes = new TextEncoder().encode(credit).slice(0, 1024);
  new Uint8Array(mem(), ex.ufo_text_buf(demo), 1024).set(bytes);
  ex.ufo_image_ready(demo, bytes.length);
}
window.ufo.sendPixels = sendPixels;

/** `pic` is { url, credit }. */
async function sendPicture(pic) {
  if (!pic?.url || !pics.checked) return;
  try {
    sendPixels(await spotify.picture(pic.url), pic.credit || '');
  } catch (e) {
    console.warn('picture failed', e);
  }
}

// Pictures for the song now playing: Spotify's artist photo first, then more photos of the
// artist from Wikimedia Commons, then the album cover, one every PICTURE_EVERY ms. Each new
// picture gets its own picture part at the next part change.
const PICTURE_EVERY = 45000;
let pictureTimer = null;
let songToken = 0;
/** `first` and `album` are { url, credit } or null. */
async function showPictures(mainArtist, first, album) {
  const token = ++songToken;
  clearTimeout(pictureTimer);
  if (!pics.checked) return;
  const list = [first].filter(Boolean);
  if (first) await sendPicture(first);
  const more = mainArtist ? await artistPhotos(mainArtist) : [];
  if (token !== songToken) return; // the song changed meanwhile
  list.push(...more);
  if (album && !list.some((p) => p.url === album.url)) list.push(album);
  if (!first && list.length) await sendPicture(list[0]);
  let i = 0;
  const next = () => {
    if (token !== songToken || list.length < 2) return;
    i = (i + 1) % list.length;
    sendPicture(list[i]);
    pictureTimer = setTimeout(next, PICTURE_EVERY);
  };
  pictureTimer = setTimeout(next, PICTURE_EVERY);
}

// Try it without Spotify from the console: ufo.showArtist('Roxette', 'Joyride')
window.ufo.showArtist = (artist, title = '') => {
  sendTrack(artist, title);
  return showPictures(artist, null, null);
};

// A new song (from Spotify or Last.fm): its name, a new demo, the artist's photos.
let firstSong = true;
/** `id`: the Spotify song's id, which finds its tempo and its beat. */
async function songStarted(artist, title, mainArtist, first, album, id = '') {
  const asked = performance.now() - skippedAt < SKIP_WAIT; // → already changed the demo for it
  skippedAt = -Infinity;
  sendTrack(artist, title, asked);
  tempoForSong(artist, title, id);
  // the first song keeps the demo that is already running; the concert keeps its stage
  if (follow.checked && !firstSong && !inConcert() && !asked) {
    if (juke.value === '2') ex.ufo_random_demo(demo);
    else ex.ufo_next_demo(demo);
  }
  firstSong = false;
  await showPictures(mainArtist, first, album);
}

function startWatching() {
  spotify.watch(
    async (song) => {
      // Spotify asks apps to credit Spotify for its images; Commons photos carry their own credit.
      const { artistImage: a, albumImage: c } = song;
      const first = a ? { url: a, credit: a === c ? 'COVER: SPOTIFY' : 'IMAGE: SPOTIFY' } : null;
      const album = c ? { url: c, credit: 'COVER: SPOTIFY' } : null;
      showFollowsSpotify(song.context);
      await songStarted(song.artist, song.title, song.mainArtist, first, album, song.id);
    },
    (e) => {
      if (e.status === 403) spstate.textContent = `Spotify refused: ${e.message}`;
      console.warn('spotify', e);
    },
    {
      onPlayback: (p, state) => {
        radioMakesWayForSpotify(!!p);
        showFollowsSpotifyPause(state);
        playbackAt(p);
      },
    },
  );
}

// Spotify started playing (its app, the web player, another device) while the radio is the
// sound: the radio stops, so the two do not play over each other. Start brings it back, and
// pauses Spotify again (startRadio).
let spotifyWasPlaying = false;
function radioMakesWayForSpotify(playing) {
  const started = playing && !spotifyWasPlaying;
  spotifyWasPlaying = playing;
  if (!started) return;
  localStorage.setItem(LAST_MUSIC, 'spotify'); // the next visit carries on with Spotify
  if (activeKind !== 'radio' || !radio) return;
  stopSource();
  say('Spotify started, so the radio stopped. Press P and Start to bring the radio back.', 8000);
}

// A show paused in Spotify stands still here too, like the panel's pause, and carries on when
// Spotify plays again; carrying on here (P twice, Start) starts Spotify again (setPaused).
// Only a song stopped halfway counts: a setlist that ended must not freeze the show's end.
let heldBySpotify = false;
let showSawPlaying = false;
function showFollowsSpotifyPause(state) {
  const playingNow = !!state?.is_playing;
  const was = showSawPlaying;
  showSawPlaying = playingNow;
  if (heldBySpotify) {
    if (!playingNow) return;
    heldBySpotify = false;
    spotifyPausedByUs = false; // it already plays again
    if (panel.style.display === 'none' && !guide?.isOpen()) {
      setPaused(false);
      say('▶ Spotify plays again: the show carries on.', 3000);
    }
    return;
  }
  const item = state?.item;
  const midSong = item && state.progress_ms > 1000 && state.progress_ms < item.duration_ms - 3000;
  if (!was || playingNow || !midSong || paused || !inConcert()) return;
  setPaused(true);
  heldBySpotify = true;
  spotifyPausedByUs = true;
  say('⏸ Paused in Spotify: the show waits. Press play in Spotify, or P twice here.', 10000);
}

try {
  const msg = await spotify.handleCallback();
  if (msg) say(msg);
} catch (e) {
  say(`Spotify login failed: ${e.message}`, 10000);
}
showSpotifyState();
if (spotify.connected()) startWatching();

// Last.fm "now playing" (chosen in the guide), for anyone without Spotify. Spotify wins when it
// is connected: two watchers would fight over the demo.
let stopLastfm = null;
function startLastfm() {
  stopLastfm?.();
  stopLastfm = null;
  guide?.setProblem('');
  const user = localStorage.getItem('ufo.lastfm.user');
  if (songs() !== 'lastfm' || !user || !lastfmKey() || spotify.connected()) return;
  stopLastfm = lastfm.watch(
    user,
    lastfmKey(),
    (t) => {
      const cover = t.image ? { url: t.image, credit: `COVER: ${t.imageSource || 'LAST.FM'}` } : null;
      songStarted(t.artist, t.title, t.artist, null, cover);
    },
    (e) => guide?.setProblem(e ? lastfm.explain(e) : ''),
  );
}

guide = createGuide({
  start,
  say,
  spotify,
  lastfm,
  config: siteConfig,
  lastfmKey,
  radioChanged,
  audioChanged: showSound,
  // the checklist's meter: how loud the running source is, 0…1 (null before Start)
  listening: () => {
    if (!analyser || !activeKind) return null;
    const bins = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(bins);
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += bins[i];
    return { kind: activeKind, level: sum / (256 * 255) };
  },
  songsChanged: () => {
    startLastfm();
    showSpotifyState();
  },
});
startLastfm();
// back from the Spotify login into a show's own address: the show starts, the guide's last
// step can wait (it would hold the show back until it is closed)
if (showFromLink && spotify.connected()) localStorage.removeItem('ufo.guide.resume');
guide.init();
guideCta.addEventListener('click', () => {
  guideCta.hidden = true;
  guide.openG();
});
// the Client ID came with the link (the computer's QR code, or a link sent to this phone): one tap logs in
if (sentClientId && !spotify.connected()) {
  offer('♪ Connect Spotify', { run: () => guide.connectSpotify(sentClientId), overPanel: true });
  say(`Your Spotify app came with the link. ${touchScreen ? 'Tap' : 'Press'} Connect Spotify to log in.`, 10000);
}
// a playlist started from here ends a show that is on: the playlist brings the demos back
const playlistStarts = () => endShow('a playlist is on, back to the demos');
refreshPlaylists = initPlaylists({
  spotify,
  say,
  container: $('playlists'),
  onStart: () => {
    playlistStarts();
    start();
  },
});
// a show's own address goes straight into the show; otherwise the demo runs without sound
// (back from the Spotify login, the guide is open on its last step instead). A show link that
// brings a Spotify app (ufoscene.net/kite#spotify=…) waits for Connect Spotify: the login
// comes back to the show's address, and the show starts there with its music.
const showWaits = sentClientId && !spotify.connected() && showOnStart;
if (showWaits) showOnStart = null;
if (showOnStart && !guide.isOpen()) start();
else if (showWaits && !guide.isOpen()) start({ sound: false }); // no radio over the show's music, which comes after the login
else if (!guide.isOpen()) {
  start({ sound: false });
  openWithMusic();
}

/**
 * The page opens with music: Spotify carries on when it played last (and is connected), else
 * the radio starts with the demo, when the sound picked is the radio (the default). A browser
 * may refuse sound before the visitor's first click or key: then that one starts the radio.
 */
async function openWithMusic() {
  if (localStorage.getItem(LAST_MUSIC) === 'spotify' && spotify.connected()) {
    try {
      const p = await spotify.player();
      if (!p) throw new Error('no Spotify app or web player is open');
      if (!p.playing) await spotify.resume();
      soundBegins(); // Space now skips Spotify songs instead of starting the radio
      say(p.playing ? `Spotify plays on ${p.device}.` : `Spotify carries on, on ${p.device}.`, 6000);
      return;
    } catch (e) {
      say(`Spotify could not carry on (${e.message}).`, 8000);
    }
  }
  if ((audioKind() || 'radio') !== 'radio' || soundStarted) return;
  ac ??= new AudioContext();
  if (ac.state === 'running') return start();
  // sound must wait for a click, a tap or a key; Space and Enter already start it (keydown)
  const first = (e) => {
    if (soundStarted || inConcert()) return off();
    // the intro's own keys (← → to change screen) and clicks wait too: the radio starts from its button
    if (panel.style.display !== 'none' || guide?.isOpen() || intro?.isOpen()) return;
    if (e.target instanceof Element && e.target.closest('button, a, input, select, #guide, #welcome, #mh-band')) return;
    if (e.type === 'keydown' && ['shift', 'control', 'alt', 'meta', 'tab'].includes(e.key.toLowerCase())) return;
    off();
    start();
  };
  const off = () => {
    window.removeEventListener('pointerdown', first);
    window.removeEventListener('keydown', first);
  };
  window.addEventListener('pointerdown', first);
  window.addEventListener('keydown', first);
}

// The first visit (and a Musikhjälpen visitor's first) opens with the intro over the running
// demo: what the scene is, music, concerts and Ukraine. Not over a show's own address, the
// guide back from the Spotify login, a Spotify app sent from the computer, or a secret link.
const mh = isMusikhjalpenVisitor();
if (!showFromLink && !guide.isOpen() && !sentClientId && !eggHash && introDue(mh)) {
  intro = createIntro(
    {
      radio: () => {
        if ((audioKind() || 'radio') !== 'radio') {
          setAudioKind('radio');
          showSound();
          guide.showStatus();
        }
        start();
      },
      guide: () => {
        guideCta.hidden = true;
        guide.openG();
      },
      concert,
      // the demo carries on with the setup guide's button at the top, as without the intro;
      // when the music already plays (the browser let the radio start) it goes after a while
      closed: () => {
        guideCta.hidden = false;
        if (soundStarted) setTimeout(() => (guideCta.hidden = true), 30000);
      },
    },
    { mh },
  );
  intro.open();
}

async function playlistFrom(text, fallbackName) {
  if (!spotify.connected()) {
    result.textContent = 'Connect to Spotify first.';
    return;
  }
  const { name, songs, public: isPublic, description } = spotify.parsePlaylist(text, fallbackName);
  if (!songs.length) {
    result.textContent = 'No songs in that file.';
    return;
  }
  result.textContent = `Looking up ${songs.length} songs…`;
  try {
    const pl = await spotify.makePlaylist(name, songs, (i, n) => (result.textContent = `Looking up songs: ${i}/${n}`), {
      public: isPublic,
      description,
    });
    result.innerHTML = '';
    const head = document.createElement('div');
    head.innerHTML = `Created <b></b> with ${pl.found.length} songs. <a target="_blank">Open in Spotify</a> <button>Play it now</button>`;
    head.querySelector('b').textContent = name;
    head.querySelector('a').href = pl.url || '#';
    head.querySelector('button').onclick = async () => {
      try {
        playlistStarts();
        await spotify.play(pl.uri);
        say('Playing — set Sound output to BlackHole if you have not already.');
      } catch (e) {
        say(`Could not start it (${e.message}). Start the playlist in Spotify instead.`, 9000);
      }
    };
    result.append(head);
    if (pl.missing.length) {
      const miss = document.createElement('div');
      miss.textContent = `Not found (${pl.missing.length}):\n  ` + pl.missing.join('\n  ');
      result.append(miss);
    }
  } catch (e) {
    result.textContent = `Could not make the playlist: ${e.message}`;
  }
}

$('file').onchange = async (e) => {
  const f = e.target.files[0];
  if (f) await playlistFrom(await f.text(), f.name.replace(/\.[^.]+$/, ''));
  e.target.value = '';
};
$('builtin').onclick = async () => {
  const text = await (await fetch('playlist.txt')).text();
  await playlistFrom(text, 'UFO demo mix');
};

// ------------------------------------------------------------------ frames

// TV mode: Cast tab films the tab at about 30 fps and compresses it like video. A steady
// 30 fps (instead of 60 with frames landing unevenly) and no fine scanline overlay give the
// encoder an easier job, so the TV stutters much less.
const tvmode = $('tvmode');
function setTv(on) {
  tvmode.checked = on;
  document.body.classList.toggle('tv', on);
  localStorage.setItem('ufo.tv', on ? '1' : '0');
}
setTv(localStorage.getItem('ufo.tv') === '1');
tvmode.onchange = () => setTv(tvmode.checked);
const STEP = 1000 / 30;
let due = 0;

let shown = -1;
function frame(now) {
  if (tvmode.checked) {
    if (now < due - 2) {
      requestAnimationFrame(frame);
      return;
    }
    // keep a fixed 30 fps grid; resync if we fell far behind (tab was hidden)
    due = now - due > 100 ? now + STEP : due + STEP;
  }
  if (paused) {
    // the panel is open: keep the last picture
    requestAnimationFrame(frame);
    return;
  }
  if (analyser) {
    analyser.getByteFrequencyData(freq);
    new Uint8Array(mem(), ex.ufo_bins(demo), 512).set(freq.subarray(0, 512));
  }
  ex.ufo_frame(demo, now - pausedTotal, analyser ? 1 : 0);
  // Views must be recreated each frame: the wasm memory buffer can be replaced when it grows.
  const px = new Uint8ClampedArray(mem(), ex.ufo_pixels(demo), W * H * 4);
  ctx.putImageData(new ImageData(px, W, H), 0, 0);
  const cur = ex.ufo_current_demo(demo);
  if (cur !== shown) {
    shown = cur;
    markCurrent();
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
