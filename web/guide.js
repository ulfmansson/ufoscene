// The setup guide, in two views in one overlay:
//  · the wizard, from the demo's top button or G until it has been seen (and "Walk me through it"): a welcome, then one decision at
//    a time with a step bar: 1 the music (radio, a shared tab, an app's sound, BlackHole or the
//    microphone), 2 song names (Last.fm, or Spotify with your own free developer app),
//    3 showtime. Each choice is a card; the picked card's how-to opens below the cards.
//  · the checklist, on G once the wizard has been seen: every part of the setup checks itself
//    while it is open (song names, Spotify open on a device, sound reaching the page, with a
//    meter) and says what to do about the first one that isn't ready.
// The choices live in localStorage; ufo.js reads them when Start is pressed.

import { DECADES, GENRES, DEFAULT_DECADE, DEFAULT_GENRE } from './radio.js';

const LS = {
  get: (k) => {
    try {
      return localStorage.getItem('ufo.' + k);
    } catch {
      return null;
    }
  },
  set: (k, v) => {
    try {
      localStorage.setItem('ufo.' + k, v);
    } catch {}
  },
  del: (k) => {
    try {
      localStorage.removeItem('ufo.' + k);
    } catch {}
  },
};
// The copy symbol beside a command or an address (data-act="copy"; data-text, or the redirect URI).
const COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="9" y="9" width="12" height="12"/><path d="M5 15H3V3h12v2"/></svg>';
const copyBtn = (text) => `<button class="cp" data-act="copy"${text ? ` data-text="${esc(text)}"` : ''} title="Copy" aria-label="Copy">${COPY}</button>`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const AUDIO = {
  radio: 'internet radio',
  tab: 'a shared Chrome tab',
  screen: 'the shared screen (system audio)',
  blackhole: 'BlackHole, or the microphone without it',
  mic: 'the microphone',
  spotify: 'the Spotify app',
};
const SHORT = { radio: 'Internet radio', tab: 'A Chrome tab', screen: 'An app’s sound', blackhole: 'BlackHole', mic: 'Microphone', spotify: 'Spotify' };
export const audioKind = () => LS.get('audio') || '';
export const setAudioKind = (k) => LS.set('audio', k);
export const canShare = () => !!navigator.mediaDevices?.getDisplayMedia;
/** Where song names come from: 'lastfm', 'spotify' or 'none'. */
export const songs = () => LS.get('songs') || 'none';

// What to try when a source is chosen and running but the page hears nothing.
const SILENT = {
  radio: 'The station may still be tuning in. <kbd>Space</kbd> tries the next one.',
  tab: 'Press play in the shared tab. If Chrome didn’t share its sound, pick the tab again with <b>Also share tab audio</b> on.',
  screen: 'Press play in the app, and share the screen with <b>Also share system audio</b> on.',
  blackhole: 'Send the computer’s sound to it: System Settings → Sound → Output → <b>BlackHole 2ch</b>.',
  mic: 'Turn the music up, or move the computer closer to the speakers.',
};

/**
 * api: { start(), say(text, ms), spotify (module), lastfm (module), config, lastfmKey(),
 *        songsChanged(), radioChanged(), audioChanged(),
 *        listening(): { kind, level } while a source runs (level 0…1), else null }
 */
export function createGuide(api) {
  const { spotify, lastfm, config, say } = api;
  const $ = (id) => document.getElementById(id);

  // Someone who connected Spotify in the panel before the guide existed keeps Spotify.
  if (!LS.get('songs') && spotify.connected()) LS.set('songs', 'spotify');

  function songsLabel() {
    if (songs() === 'lastfm') return `Last.fm (${LS.get('lastfm.user') || '?'})`;
    if (songs() === 'spotify') return spotify.connected() ? 'Spotify ✓' : 'Spotify (not connected)';
    return 'none';
  }

  // ---------------------------------------------------------------- panel status line

  const status = $('setup-status');
  let problem = '';
  function showStatus() {
    if (!status) return;
    status.textContent = `Song names: ${songsLabel()}${problem ? ` — ${problem}` : ''}`;
  }
  $('guide-open')?.addEventListener('click', () => openG());

  // ---------------------------------------------------------------- the overlay

  const guide = document.createElement('div');
  guide.id = 'guide';
  guide.hidden = true;
  guide.innerHTML = '<div class="box" role="dialog" aria-modal="true" aria-label="UFO setup"></div>';
  document.body.append(guide);
  const box = guide.firstElementChild;
  let view = 'wizard'; // or 'check'
  let step = 0;
  // openSpotify(): step 2 opens on the Spotify card (nothing saved until Connect), and the
  // login comes back to `back` (a show's address) instead of here
  let pickSongs = null;
  let loginBack = '';

  /**
   * One decision as cards: each with a title, an optional tag, what it does and what it
   * needs. The picked card's how-to (`how`) shows below the cards.
   */
  function cards(name, current, list) {
    const usable = list.filter((o) => !o.off);
    const cur = usable.some((o) => o.value === current) ? current : usable[0]?.value;
    return `<div class="cards" role="radiogroup">${list
      .map(
        (o) => `<label class="card${o.off ? ' off' : ''}"><input type="radio" name="${name}" value="${o.value}"${o.value === cur ? ' checked' : ''}${o.off ? ' disabled' : ''}>
        <b>${o.title}</b>${o.tag ? `<span class="tag">${o.tag}</span>` : ''}
        <span class="what">${o.what}</span>
        <span class="needs">${o.off ? `(${esc(o.off)})` : o.needs}</span></label>`,
      )
      .join('')}</div>
    ${list.map((o) => `<div class="how" data-for="${name}:${o.value}"${o.value === cur ? '' : ' hidden'}>${o.how}</div>`).join('')}`;
  }

  // Decade and genre for the radio (the same choice as in the panel).
  function radioPicker() {
    const cur = (key, table, dflt) => (table[LS.get(key)] ? LS.get(key) : dflt);
    const sel = (id, key, table, dflt) =>
      `<select id="${id}" data-key="${key}">${Object.entries(table)
        .map(([v, [label]]) => `<option value="${v}"${v === cur(key, table, dflt) ? ' selected' : ''}>${esc(label)}</option>`)
        .join('')}</select>`;
    return `<span class="picker">Decade ${sel('g-decade', 'radio.decade', DECADES, DEFAULT_DECADE)}
      Genre ${sel('g-genre', 'radio.genre', GENRES, DEFAULT_GENRE)}</span>`;
  }

  // The step bar above each wizard step: done, now, next.
  function bar(at) {
    const steps = [
      ['Music', SHORT[audioKind() || 'radio']],
      ['Song names', songsLabel()],
      ['Showtime', 'start and cast'],
    ];
    return `<ol class="bar">${steps
      .map(([title, sub], i) => {
        const n = i + 1;
        const s = n < at ? 'done' : n === at ? 'now' : 'next';
        return `<li class="${s}"${s === 'now' ? ' aria-current="step"' : ''}><small>${{ done: '✓ DONE', now: 'NOW', next: 'NEXT' }[s]}</small>
          <b>${n} · ${title}</b><span>${esc(sub)}</span></li>`;
      })
      .join('')}</ol>`;
  }

  const nav = (n, back, next) =>
    `<div class="nav"><button data-act="close">Close</button><span class="spacer"></span>
      <button data-act="back">← ${back}</button><span class="where">Step ${n} of 3</span>
      <button class="primary" data-act="next">Next: ${next} →</button></div>`;

  const STEPS = [
    // 0: welcome
    () => `
    <h1>UFOSCENE.NET <small>· 100 DEMOS</small></h1>
    <p class="tagline">A hymn to the Swedish demo scene</p>
    <p>Amiga-style demos that dance to music, made to be cast to a TV.</p>
    <p><b>No setup:</b> press <i>Just play</i> for internet radio — 80s &amp; 90s, or pick a decade and a
       genre: ${radioPicker()} <kbd>Space</kbd> changes the station.</p>
    <p><b>Your own music, song names and artist photos:</b> <i>Set it up</i> takes three short steps.</p>
    <p class="note">This guide comes back with <kbd>G</kbd> as a checklist that tests your setup; the settings are under <kbd>P</kbd>.
       <a href="guides.html" target="_blank" rel="noopener">Step-by-step guides</a> for Mac, Windows, Linux, phones,
       the TV and a Raspberry Pi.</p>
    <div class="nav"><button data-act="close">Just watch</button><span class="spacer"></span>
      <button data-act="setup">Set it up</button><button class="primary" data-act="radio">Just play</button></div>`,

    // 1: music
    () => {
      const noShare = canShare() ? '' : 'needs Chrome or Edge on a computer';
      const mac = /Mac/i.test(navigator.userAgentData?.platform || navigator.platform || '');
      return `
    ${bar(1)}
    <h2>Where does the music come from?</h2>
    <p>The demos dance to whatever sound reaches this page. Pick one way: you can change it later with <kbd>G</kbd>.</p>
    ${cards('g-audio', audioKind() || 'radio', [
      {
        value: 'radio',
        title: 'Internet radio',
        tag: 'no setup',
        what: 'Stations by decade and genre, played in this tab.',
        needs: 'Nothing to install',
        how: `${radioPicker()}<br>
          Stations from <a href="https://www.radio-browser.info" target="_blank" rel="noopener">radio-browser.info</a>.
          No account, nothing to install. <kbd>Space</kbd> = next station, <kbd>B</kbd> = previous.
          The station's name shows instead of song names.`,
      },
      {
        value: 'tab',
        title: 'A Chrome tab',
        tag: 'easiest for your own music',
        what: 'Spotify, YouTube or SoundCloud in another tab, shared with its sound.',
        needs: 'Chrome or Edge on a computer',
        off: noShare,
        how: `For example <a href="https://open.spotify.com" target="_blank" rel="noopener">open.spotify.com</a>, <a href="https://listen.tidal.com" target="_blank" rel="noopener">listen.tidal.com</a>, YouTube or SoundCloud in another tab.
          When you press Start, Chrome asks what to share: choose <b>Chrome tab</b>, pick the music tab and keep
          <b>Also share tab audio</b> on. The music then plays from this tab, so <b>Cast tab</b> takes it to the TV.`,
      },
      // a phone cannot share a tab's or an app's sound: its own music is the Spotify app
      ...(noShare
        ? [
            {
              value: 'spotify',
              title: 'Spotify on this phone',
              tag: 'your own music',
              what: 'The ufoscene.net playlists, or your own, in the Spotify app.',
              needs: 'The Spotify app',
              how: `Under <kbd>P</kbd> → <b>Spotify</b>, pick a playlist and press <b>Open in Spotify</b>: it plays in the Spotify app.
                The page cannot hear the app, so the demos keep their own beat: connect Spotify in the next step for each song's name
                and tempo, or tap along with <b>🥁 Tap the beat</b>.`,
            },
          ]
        : []),
      {
        value: 'screen',
        title: 'An app’s sound',
        what: 'The Spotify app, TIDAL, Music or any player, shared as system audio.',
        needs: mac ? 'macOS 14.2 or newer, Chrome' : 'Chrome or Edge',
        off: noShare,
        how: `When you press Start, choose <b>Entire screen</b> and switch on <b>Also share system audio</b>.
          ${mac ? 'On a Mac this needs macOS 14.2 or newer and a current Chrome; the first time, macOS asks you to allow Chrome under <b>Screen &amp; System Audio Recording</b> (then restart Chrome).' : 'Works in Chrome and Edge on Windows.'}
          The sound keeps playing on the computer, so a Cast TV shows the demo without the music.`,
      },
      {
        value: 'blackhole',
        title: 'BlackHole (Mac)',
        what: 'A free virtual speaker that carries an app’s sound into the page.',
        needs: 'Installed once · best for casting',
        how: `Best when you cast the Spotify app's music. Install it once:
          <code>brew install --cask blackhole-2ch</code>${copyBtn('brew install --cask blackhole-2ch')} (or from <a href="https://existential.audio/blackhole/" target="_blank" rel="noopener">existential.audio</a>),
          then System Settings → Sound → Output → <b>BlackHole 2ch</b>. Start finds it by itself and plays the
          music from this tab for Cast tab. Switch the output back when you are done.`,
      },
      {
        value: 'mic',
        title: 'The microphone',
        what: 'Listens to the room.',
        needs: 'Loud speakers work best',
        how: 'No setup: the demos listen to the room. Loud music from speakers works well; quiet music makes them twitchy.',
      },
    ])}
    <p class="note">Start asks for permission the first time. Without any sound the demos run on a 125 BPM autopilot.
       Windows and Linux have loopbacks too: see the <a href="guides.html#windows" target="_blank" rel="noopener">step-by-step guides</a>.</p>
    ${nav(1, 'Welcome', 'song names')}`;
    },

    // 2: song names and artist photos
    () => {
      const guest = config.spotifyClientId && spotify.clientId() === config.spotifyClientId;
      const cur = pickSongs ?? (songs() === 'spotify' && guest ? 'guest' : songs());
      const user = esc(LS.get('lastfm.user') || '');
      const keyField = config.lastfmApiKey
        ? ''
        : `<li>Get a free Last.fm API key (a minute) at
         <a href="https://www.last.fm/api/account/create" target="_blank" rel="noopener">last.fm/api/account/create</a>
         and paste the <b>API key</b> (not the shared secret): <input type="text" id="g-lfm-key" spellcheck="false" value="${esc(LS.get('lastfm.key') || '')}"></li>`;
      const connected = spotify.connected() ? ' <span class="ok">connected ✓</span>' : '';
      const radioNote = audioKind() === 'radio' || !audioKind()
        ? '<p class="note">With the radio, the station name is shown; this is for your own music.</p>'
        : '';
      const list = [
        {
          value: 'lastfm',
          title: 'Last.fm',
          tag: 'free, any player',
          what: 'Your player tells Last.fm each song, and Last.fm tells this page.',
          needs: 'Free account · 3 min · names a few seconds late',
          how: `<ol>
            <li>Sign in or sign up at <a href="https://www.last.fm/join" target="_blank" rel="noopener">last.fm</a>.</li>
            <li>Let Spotify tell Last.fm what you play: <a href="https://www.last.fm/settings/applications" target="_blank" rel="noopener">Settings → Applications</a>
                → Spotify Scrobbling → <b>Connect</b>. On TIDAL, connect Last.fm in the TIDAL app's settings instead. (Apple Music, YouTube Music and other players can scrobble too, with their own apps.)</li>
            <li>Keep your listening visible: <a href="https://www.last.fm/settings/privacy" target="_blank" rel="noopener">Settings → Privacy</a>,
                <i>Hide recent listening information</i> off.</li>
            ${keyField}
            <li>Your Last.fm username: <input type="text" id="g-lfm-user" spellcheck="false" autocomplete="username" value="${user}">
                <button data-act="lfm-check">Check</button> <span id="g-lfm-result"></span></li>
          </ol>`,
        },
        {
          value: 'spotify',
          title: 'Your own Spotify app',
          tag: 'plays the shows',
          what: 'Knows each song at once, skips with <kbd>Space</kbd> and starts a show’s album for you.',
          needs: 'Spotify Premium · 5 min',
          how: `<ol>
            <li>Open the <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noopener">Spotify developer dashboard</a>,
                log in, accept the terms and press <b>Create app</b>.</li>
            <li>Any name and description. <b>Redirect URI</b>: <code id="g-redir">${esc(spotify.redirectUri())}</code>${copyBtn()}
                — add it, tick <b>Web API</b>, save.</li>
            <li>Copy the app's <b>Client ID</b> (not the secret) here:
                <input type="text" id="g-cid" spellcheck="false" value="${esc(guest ? '' : spotify.clientId())}">
                <button data-act="sp-paste" title="Paste the Client ID (or a ufoscene.net link with it) from the clipboard">📋 Paste</button>
                <button data-act="sp-connect">Connect</button>${connected}<br>
                Spotify asks you to agree, then sends you back here.</li>
          </ol>
          <p class="note">The app stays in Spotify's development mode, where only its owner (you) can use it — all this needs.
             Once connected, the <i>ufoscene.net playlists</i> under <kbd>P</kbd> → <i>Your music in a tab</i> (on a phone: <i>Spotify</i>) play on your Spotify app (Premium).</p>${
            matchMedia('(pointer: coarse)').matches
              ? `<p class="note"><b>On a phone?</b> All of it works here: the dashboard opens in a new tab, the copy button copies
                 the redirect URI, and in the dashboard you copy the Client ID (no typing). Back here, tap <b>📋 Paste</b> and
                 <b>Connect</b>. Connected on a computer already? Press <b>📱 On your phone</b> there and scan the code, or
                 <b>🔗 Send the link</b> to this phone and open it. On an iPhone the home-screen app keeps its own login:
                 paste the Client ID (or the link) again inside it.</p>`
              : ''
          }`,
        },
      ];
      if (config.spotifyClientId) {
        list.push({
          value: 'guest',
          title: 'This site’s guest list',
          what: 'Spotify through the site owner’s app.',
          needs: 'Only if the owner added your Spotify e-mail (five places)',
          how: `Only if the site owner added the e-mail of your Spotify account to their app (it holds five people).
            <button data-act="guest-connect">Connect</button>${connected}`,
        });
      }
      list.push({
        value: 'none',
        title: 'No song names',
        tag: 'nothing to do',
        what: 'The demos still dance to the sound; a show follows its record’s own track lengths.',
        needs: 'Nothing to set up',
        how: 'Nothing to set up. Song names can be added later with <kbd>G</kbd>.',
      });
      return `
    ${bar(2)}
    <h2>How should ufoscene know which song is playing?</h2>
    <p>Then every new song starts a new demo, its name dances in and photos of the artist show up in the graphics.
       In a show, every new song starts the next act.</p>
    ${radioNote}
    ${cards('g-songs', cur, list)}
    ${nav(2, 'Music', 'showtime')}`;
    },

    // 3: showtime
    () => `
    ${bar(3)}
    <h2>Showtime</h2>
    <p>Music: <b>${esc(AUDIO[audioKind()] || AUDIO.radio)}</b><br>Song names: <b>${esc(songsLabel())}</b></p>
    <p><b>On the TV:</b> Chrome ⋮ → <i>Cast, save and share</i> → <i>Cast…</i> → Sources → <b>Cast tab</b>.
       Press <kbd>T</kbd> for the smoother TV mode and <kbd>F</kbd> for fullscreen.
       HDMI, AirPlay and a Raspberry Pi: <a href="guides.html#tv" target="_blank" rel="noopener">guides</a>.</p>
    <p>Keys: <kbd>Space</kbd> next song or station · <kbd>←</kbd><kbd>→</kbd> demo (in a show: act; <kbd>→</kbd> also the next Spotify song) · <kbd>N</kbd> next part ·
       <kbd>R</kbd> random demo · <kbd>D</kbd> tap the beat · <kbd>H</kbd> info · <kbd>P</kbd> settings (pauses) · <kbd>G</kbd> checks your setup.</p>
    <div class="nav"><button data-act="close">Close</button><span class="spacer"></span>
      <button data-act="back">← Song names</button><span class="where">Step 3 of 3</span>
      <button class="primary" data-act="start">▶ Start</button></div>`,
  ];

  // ---------------------------------------------------------------- the checklist (G)

  let heardAt = 0; // when the page last heard sound above the noise
  let player = { state: 'wait', text: 'Asking Spotify…' }; // the Spotify app, while connected
  let timer = null;
  let polling = false;
  let lastRows = '';

  async function pollPlayer() {
    if (polling || songs() !== 'spotify' || !spotify.connected()) return;
    polling = true;
    try {
      const p = await spotify.player();
      if (!p) player = { state: 'need', text: 'No Spotify app is open. Open the Spotify app or <a href="https://open.spotify.com" target="_blank" rel="noopener">open.spotify.com</a> and play any song once.' };
      else if (!p.playing) player = { state: 'need', text: `Spotify is open on ${esc(p.device)}, but paused. Press play there.` };
      else player = { state: 'ok', text: `Playing on ${esc(p.device)}.` };
    } catch (e) {
      player = { state: 'need', text: `Spotify didn’t answer: ${esc(e.message)}` };
    }
    polling = false;
  }

  /** Each part of the setup: state 'ok', 'need', 'wait' (can't tell yet) or 'opt'. */
  function rows() {
    const out = [];
    const kind = audioKind() || 'radio';
    out.push({ state: 'ok', title: 'Music', text: `From ${esc(AUDIO[kind])}.`, act: ['to-1', 'Change'] });

    const s = songs();
    if (s === 'spotify' && spotify.connected()) out.push({ state: 'ok', title: 'Song names', text: 'From Spotify, connected.', act: ['to-2', 'Change'] });
    else if (s === 'spotify') out.push({ state: 'need', title: 'Song names', text: 'Spotify is picked but not connected.', act: ['to-2', 'Connect'] });
    else if (s === 'lastfm' && problem) out.push({ state: 'need', title: 'Song names', text: `Last.fm: ${esc(problem)}`, act: ['to-2', 'Fix'] });
    else if (s === 'lastfm') out.push({ state: 'ok', title: 'Song names', text: `From Last.fm, as ${esc(LS.get('lastfm.user') || '?')}.`, act: ['to-2', 'Change'] });
    else out.push({ state: 'opt', title: 'Song names', text: 'Off. The demos dance without them.', act: ['to-2', 'Add them'] });

    if (s === 'spotify' && spotify.connected()) out.push({ title: 'Spotify open on a device', ...player, act: ['check', 'Check again'] });

    const l = api.listening?.();
    if (kind === 'spotify') {
      // nothing listens: the Spotify app's sound never reaches a page on a phone
      out.push({ state: 'opt', title: 'Sound reaches the page', text: 'Not on a phone: the demos follow Spotify’s songs when it is connected, or the beat you tap (<b>🥁 Tap the beat</b>).' });
    } else if (!l) {
      out.push({ state: 'wait', title: 'Sound reaches the page', text: 'Not listening yet. Press <b>Start</b>: the meter moves when sound arrives.', meter: true });
    } else if (performance.now() - heardAt < 2500) {
      out.push({ state: 'ok', title: 'Sound reaches the page', text: `Hearing ${esc(AUDIO[l.kind] || 'it')}.`, meter: true });
    } else {
      out.push({ state: 'need', title: 'Sound reaches the page', text: `Silent so far. ${SILENT[l.kind] || ''}`, meter: true });
    }

    out.push({
      state: 'opt',
      title: 'On the TV',
      text: 'Cast this tab from Chrome (⋮ → Cast…), or go fullscreen with <kbd>F</kbd>. TV mode (<kbd>T</kbd>) keeps it smooth. <a href="guides.html#tv" target="_blank" rel="noopener">More ways</a>',
    });
    return out;
  }

  const MARK = { ok: '✓ READY', need: '! NEEDS YOU', wait: '… WAITING', opt: 'OPTIONAL' };
  const meterHtml = `<div class="meter" role="meter" aria-label="Sound level" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">${'<i></i>'.repeat(16)}</div>`;

  function renderRows() {
    const list = rows();
    const counted = list.filter((r) => r.state !== 'opt');
    const ready = counted.filter((r) => r.state === 'ok').length;
    const html = `
      <h2 class="big">Your setup: ${ready} of ${counted.length} ready</h2>
      <div class="progress" role="progressbar" aria-label="Setup" aria-valuemin="0" aria-valuemax="${counted.length}" aria-valuenow="${ready}">
        ${counted.map((r) => `<i class="s-${r.state}"></i>`).join('')}</div>
      <ul class="checks">${list
        .map(
          (r) => `<li class="s-${r.state}"><span class="mark">${MARK[r.state]}</span>
          <div><b>${r.title}</b><span>${r.text}</span>${r.meter ? meterHtml : ''}</div>
          ${r.act ? `<button data-act="${r.act[0]}">${r.act[1]}</button>` : ''}</li>`,
        )
        .join('')}</ul>`;
    if (html !== lastRows) {
      lastRows = html;
      const at = box.querySelector('.rows');
      if (at) at.innerHTML = html;
    }
  }

  function tick() {
    const l = api.listening?.();
    const level = l ? l.level : 0;
    if (level > 0.03) heardAt = performance.now();
    const m = box.querySelector('.meter');
    if (m) {
      const lit = Math.round(Math.min(1, level * 2) * 16);
      [...m.children].forEach((seg, i) => (seg.className = i < lit ? (i < 12 ? 'on' : 'hot') : ''));
      m.setAttribute('aria-valuenow', String(Math.round(level * 100)));
    }
    renderRows();
  }

  function renderCheck() {
    lastRows = '';
    box.classList.add('wide');
    box.innerHTML = `
    <div class="top"><span class="kicker">UFOSCENE.NET · YOUR SETUP</span><span class="note">Esc closes · G opens it again</span></div>
    <div class="split">
      <div class="rows"></div>
      <aside>
        <h2>Ready?</h2>
        <p>Each line checks itself while this is open. Fix the orange ones, then start. Nothing here needs doing twice.</p>
        <button class="primary go" data-act="start">▶ Start</button>
        <p class="note">Keys: <kbd>Space</kbd> next song · <kbd>←</kbd><kbd>→</kbd> demo (in a show: act; <kbd>→</kbd> with the next song) · <kbd>P</kbd> settings · <kbd>F</kbd> fullscreen</p>
        <p><button data-act="walk">Walk me through it again</button></p>
        <p class="note"><a href="guides.html" target="_blank" rel="noopener">Step-by-step guides</a> for every computer, phone and TV.</p>
      </aside>
    </div>
    <div class="nav"><button data-act="close">Close</button></div>`;
    tick();
    box.querySelector('.go')?.focus();
  }

  function stopChecks() {
    clearInterval(timer);
    timer = null;
  }
  function openCheck() {
    view = 'check';
    player = { state: 'wait', text: 'Asking Spotify…' };
    renderCheck();
    guide.hidden = false;
    stopChecks();
    pollPlayer().then(tick);
    let n = 0;
    timer = setInterval(() => {
      if (++n % 40 === 0) pollPlayer(); // Spotify every 4 s, the meter ten times a second
      tick();
    }, 100);
  }

  // ---------------------------------------------------------------- the wizard

  function render() {
    box.classList.remove('wide');
    box.innerHTML = STEPS[step]();
    box.querySelector('.primary')?.focus();
  }
  function open(at = 0) {
    stopChecks();
    view = 'wizard';
    step = at;
    render();
    guide.hidden = false;
  }
  /** A show's "Connect Spotify": the Spotify step, and the login comes back to `back`. */
  function openSpotify({ back = '' } = {}) {
    pickSongs = config.spotifyClientId && spotify.clientId() === config.spotifyClientId ? 'guest' : 'spotify';
    loginBack = back || '';
    open(2);
    pickSongs = null; // only for this render; a choice made here stays the visitor's
  }
  /** G and the panel's button: the checklist once the wizard has been seen, else the wizard. */
  function openG() {
    if (LS.get('guided')) openCheck();
    else open(0);
  }
  function close() {
    loginBack = ''; // a later Connect from G comes back here, not into that show
    stopChecks();
    guide.hidden = true;
    LS.set('guided', '1');
    showStatus();
    api.audioChanged?.(); // the panel's sound picker shows what was chosen here
  }

  const checked = (name) => box.querySelector(`input[name="${name}"]:checked`)?.value;
  const field = (id) => box.querySelector('#' + id)?.value.trim() || '';

  function saveLastfmFields() {
    const user = field('g-lfm-user');
    if (user) LS.set('lastfm.user', user);
    if (box.querySelector('#g-lfm-key')) {
      const key = field('g-lfm-key');
      if (key) LS.set('lastfm.key', key);
      else LS.del('lastfm.key');
    }
    return user;
  }

  async function checkLastfm() {
    const out = box.querySelector('#g-lfm-result');
    const user = saveLastfmFields();
    if (!user) return (out.innerHTML = '<span class="bad">Enter your username.</span>'), false;
    if (!api.lastfmKey()) return (out.innerHTML = '<span class="bad">Paste an API key first (step above).</span>'), false;
    out.textContent = 'Asking Last.fm…';
    try {
      const t = await lastfm.recent(user, api.lastfmKey());
      if (!t) out.innerHTML = '<span class="ok">✓ Found you.</span> Nothing played yet: start a song and it shows up here.';
      else {
        out.innerHTML = `<span class="ok">✓ ${t.nowPlaying ? 'Now playing' : 'Found you. Last played'}:</span> `;
        out.append(`${t.artist} — ${t.title}`);
      }
      return true;
    } catch (e) {
      out.innerHTML = '<span class="bad"></span>';
      out.firstChild.textContent = lastfm.explain(e);
      return false;
    }
  }

  // A Spotify Client ID is 32 hexadecimal letters. Taking it out of whatever was pasted also
  // takes a ufoscene.net/#spotify=… link (🔗 Send the link), a dashboard address or stray spaces.
  const clientIdIn = (text) => text.match(/(?:^|[^0-9a-f])([0-9a-f]{32})(?![0-9a-f])/i)?.[1] || text.trim();

  async function connectSpotify(id) {
    id = clientIdIn(id || '');
    if (!id) return say('Paste the Client ID first.');
    spotify.setClientId(id);
    const cid = $('cid');
    if (cid) cid.value = id;
    LS.set('songs', 'spotify');
    LS.set('guide.resume', '1');
    api.songsChanged();
    try {
      await spotify.login({ back: loginBack }); // leaves for Spotify and comes back on …/callback
    } catch (e) {
      LS.del('guide.resume');
      say(e.message);
    }
  }

  box.addEventListener('change', (e) => {
    const t = e.target;
    // a picked card opens its how-to below the cards
    if (t.type === 'radio' && t.name) {
      for (const how of box.querySelectorAll(`.how[data-for^="${t.name}:"]`)) {
        how.hidden = how.dataset.for !== `${t.name}:${t.value}`;
        if (!how.hidden) how.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); // on a phone it is below the fold
      }
      return;
    }
    const key = t.dataset?.key;
    if (!key) return;
    LS.set(key, t.value);
    api.radioChanged?.();
  });

  box.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'close') return close();
    if (act === 'walk') return open(1);
    if (act === 'to-1' || act === 'to-2') return open(Number(act.slice(3)));
    if (act === 'check') return pollPlayer().then(tick);
    if (act === 'back') return (step = Math.max(0, step - 1)), render();
    if (act === 'setup') return (step = 1), render();
    if (act === 'radio' || act === 'start') {
      if (act === 'radio') LS.set('audio', 'radio');
      close();
      api.start(); // still inside the click, so the browser lets radio, tab or screen sharing start
      return;
    }
    if (act === 'copy') {
      e.preventDefault(); // the button sits inside an option's <label>
      const text = e.target.closest('[data-act]').dataset.text;
      try {
        await navigator.clipboard.writeText(text || spotify.redirectUri());
        say(text ? 'Copied' : 'Redirect URI copied', 2000);
      } catch {
        say('Select the address and copy it by hand.', 4000);
      }
      return;
    }
    if (act === 'lfm-check') return checkLastfm();
    if (act === 'sp-paste') {
      const input = box.querySelector('#g-cid');
      try {
        input.value = clientIdIn(await navigator.clipboard.readText());
        say(input.value ? 'Pasted. Now Connect.' : 'The clipboard is empty: copy the Client ID first.', 3000);
      } catch {
        input.focus(); // the browser would not hand over the clipboard: the field's own Paste does
        say(matchMedia('(pointer: coarse)').matches ? 'Hold your finger on the field and tap Paste.' : 'Paste into the field.', 4000);
      }
      return;
    }
    if (act === 'sp-connect') return connectSpotify(field('g-cid'));
    if (act === 'guest-connect') return connectSpotify(config.spotifyClientId);
    if (act !== 'next') return;

    if (step === 1) LS.set('audio', checked('g-audio') || 'radio');
    if (step === 2) {
      const pick = checked('g-songs') || 'none';
      if (pick === 'lastfm') {
        if (!(await checkLastfm())) return;
        if (spotify.connected()) {
          spotify.logout(); // Last.fm takes over; Spotify can be connected again any time
          $('connect') && ($('connect').textContent = 'Connect');
          $('spstate') && ($('spstate').textContent = '');
        }
        LS.set('songs', 'lastfm');
      } else if (pick === 'spotify' || pick === 'guest') {
        if (!spotify.connected()) return say('Press Connect first, or pick another option.', 4000);
        LS.set('songs', 'spotify');
      } else {
        LS.set('songs', 'none');
      }
      api.songsChanged();
    }
    step = Math.min(STEPS.length - 1, step + 1);
    render();
  });

  // ---------------------------------------------------------------- first visit

  /** Opens nothing by itself, except after the Spotify login: the demo runs and its top button opens the guide. */
  async function init() {
    showStatus();
    if (LS.get('guide.resume')) {
      // back from the Spotify login: ufo.js has finished it by now; show the last step
      LS.del('guide.resume');
      if (!spotify.connected()) LS.set('songs', 'none');
      api.songsChanged();
      showStatus();
      open(spotify.connected() ? 3 : 2);
    }
  }

  return {
    open,
    openG,
    openSpotify,
    close,
    init,
    connectSpotify,
    isOpen: () => !guide.hidden,
    showStatus,
    setProblem: (text) => {
      if (text !== problem) {
        problem = text;
        showStatus();
      }
    },
  };
}
