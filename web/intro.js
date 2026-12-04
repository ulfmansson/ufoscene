// The first visit's intro: four screens over the running demo, each with a caption and small
// TVs showing other scenes (pictures in the picture, real frames rendered with the fxsnap
// example into intro/), and a sine scroller along the bottom:
//
//   1. the demo scene   2. music: radio or Spotify   3. concerts   4. help Ukraine
//
// The screens change on their own; after two rounds the intro closes and the demo runs on,
// with the setup guide's button at the top as before. Shown once per visitor (localStorage),
// and once more for a Musikhjälpen visitor, who also gets a Swedish welcome on screen 1.
// Keys: ← → change screen, Escape or Enter closes, G opens the setup guide.

import { AUCTION_URL, SITE_URL } from './musikhjalpen.js';

const SEEN = 'ufo.intro'; // 'seen', or 'seen mh' once the Musikhjälpen intro was shown too
const SCREEN_MS = 8000;
const ROUNDS = 2;
const GUIDE_LINE = '♪ Press G to open the setup guide';

const tv = (src, caption) =>
  `<figure class="tv"><img src="intro/${src}.png" alt=""><figcaption>${caption}</figcaption></figure>`;

const SCREENS = [
  {
    title: '1 · THE DEMO SCENE',
    text: `In the 80s and 90s, Swedish teenagers carried their Amigas and C64s to school halls and
      stayed up all weekend making <i>demos</i>: real-time graphics squeezed out of machines never
      meant for it. Here are <b>100 of them</b>, and they dance to your music.`,
    tvs: [tv('vector-balls', 'Vector balls'), tv('tunnel', 'Tunnel'), tv('maze-raid', 'ZX game room')],
    buttons: [['close', '▶ Start the demos', 'primary']],
  },
  {
    title: '2 · PUT ON MUSIC',
    text: `Everything here moves with the bass, the beat and the treble. Play internet <b>radio</b>
      by decade or genre, no account needed, or connect <b>Spotify</b> for a new demo with every
      song and the artist's name and photos in the effects.`,
    tvs: [tv('plasma', 'Spotify: a demo per song'), tv('outrun', 'Radio: 80s, 90s, synth…')],
    buttons: [
      ['radio', '♪ Play radio', 'primary'],
      ['guide', 'Spotify and more (G)', ''],
    ],
  },
  {
    title: '3 · PLAY A CONCERT',
    text: `Turn the screen into a stage: lights, a crowd and an LED wall, a whole show in order.
      With Spotify the music follows along.`,
    tvs: [tv('kite-live', '<kbd>K</kbd> Kite at Dalhalla'), tv('unplugged-live', '<kbd>A</kbd> Unplugged'), tv('svensk-fest', '<kbd>S</kbd> Svensk fest')],
    buttons: [
      ['rock', '★ Rock (C)', 'primary'],
      ['kite', 'Kite (K)', ''],
      ['unplugged', 'Unplugged (A)', ''],
      ['party', 'Svensk fest (S)', ''],
    ],
  },
  {
    title: '<span class="flag"></span> 4 · HELP UKRAINE',
    ua: true,
    text: `Donate to the defence of Ukraine and get a Raspberry Pi that runs ufoscene on your TV,
      or book a concert with your own dedication on the LED wall.`,
    tvs: [tv('ukraine-live', '<kbd>U</kbd> Ukraine at Eurovision'), tv('snowfall', 'On your TV with a Pi')],
    buttons: [
      ['link:https://ukraine.ufoscene.net', 'ukraine.ufoscene.net', 'ua'],
      ['ukraine', 'Ukraine concert (U)', ''],
    ],
  },
];

// Not from Musikhjälpen itself: ufoscene greets visitors who come from its auction. The steps
// are the tab and microphone sources the setup guide offers; the show's own box (M) also plays
// P3 in the page (P3_STREAMS in radio.js).
const MH = `<div class="mh">
  <h2>♥ Välkommen, Musikhjälpen-vän!</h2>
  <p><button type="button" class="btn primary" data-act="musikhjalpen">♥ Musikhjälpen live (M)</button>
     Glashuset som följer sändningen: konsert med publiken när det spelas musik, programledarna när de pratar.
     Tryck sedan <b>Lyssna på P3 här</b>, så hör scenen sändningen, i mobilen också.</p>
  <p>Eller låt demona dansa till sändningen i en annan flik:</p>
  <ol>
    <li>Öppna <a href="https://www.sverigesradio.se/p3" target="_blank" rel="noopener">P3</a> eller
        <a href="https://www.svtplay.se/" target="_blank" rel="noopener">SVT Play</a> i en ny flik och starta Musikhjälpen.</li>
    <li>Tryck <kbd>G</kbd> → <b>Set it up</b>, välj <b>A Chrome tab</b> och tryck <b>Start</b>.
        Välj fliken och ha <b>ljud från fliken</b> på.</li>
    <li>Står radion eller tv:n på i rummet? Välj <b>The microphone</b> i stället för fliken.</li>
  </ol>
  <p><b>Mer på ufoscene.net:</b> lyssna på din egen musik (Spotify eller radion), se 100 demos i
     Amiga-stil och lyssna på konserterna på scen, som Kite på Dalhalla och MTV Unplugged.</p>
  <p class="bid">♥ <b>Bjud på Musikhjälpens auktion</b> så får du <b>din egen konsert på ufoscene.net</b>,
     med din önskemusik, för evigt.
     <a href="${AUCTION_URL || SITE_URL}" target="_blank" rel="noopener">Till auktionen ›</a>
     Skänk till insamlingen på
     <a href="${SITE_URL}" target="_blank" rel="noopener">musikhjalpen.se</a>.</p>
</div>`;

const TEXT = '*** WELCOME TO UFOSCENE.NET ***   100 DEMOS   ·   RADIO OR SPOTIFY   ·   CONCERTS ON STAGE   ·   PRESS G FOR THE SETUP GUIDE   ·   SLAVA UKRAINI!   ·   GREETINGS TO EVERY DEMO GROUP THAT EVER WAS   ·   ';
const MH_TEXT = '*** UFOSCENE ♥ MUSIKHJÄLPEN ***   BJUD PÅ AUKTIONEN OCH FÅ DIN EGEN ÖNSKEKONSERT HÄR FÖR EVIGT   ·   SÄTT PÅ SÄNDNINGEN I EN FLIK, TRYCK G OCH VÄLJ FLIKEN   ·   LÅT DEMONA DANSA   ·   PRESS G FOR THE SETUP GUIDE   ·   SLAVA UKRAINI!   ·   ';

/** Whether this visitor should see the intro now (`mh`: a Musikhjälpen visitor). */
export function introDue(mh, store = globalThis.localStorage) {
  const seen = (store?.getItem(SEEN) || '').split(' ');
  return !seen.includes('seen') || (mh && !seen.includes('mh'));
}

/**
 * api: { radio(), guide(), concert(show), closed() } — what the buttons do, and a call when the
 * intro has gone (by a button, a key, or on its own after two rounds).
 */
export function createIntro(api, { mh = false } = {}) {
  const root = document.createElement('div');
  root.id = 'welcome'; // #intro is the panel's first line
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Welcome to ufoscene.net');
  root.innerHTML = `
    ${SCREENS.map(
      (s, i) => `<section class="screen${s.ua ? ' ua' : ''}" data-i="${i}">
        <div class="pips">${s.tvs.join('')}</div>
        <div class="cap">
          ${i === 0 && mh ? MH : ''}
          <h1>${s.title}</h1>
          <p>${s.text}</p>
          <div class="btns">${s.buttons
            .map(([act, label, kind]) =>
              act.startsWith('link:')
                ? `<a class="btn ${kind}" href="${act.slice(5)}" target="_blank" rel="noopener">${label}</a>`
                : `<button type="button" class="btn ${kind}" data-act="${act}">${label}</button>`,
            )
            .join('')}</div>
        </div>
      </section>`,
    ).join('')}
    <div class="nav">
      <button type="button" class="guide-line" data-act="guide">${GUIDE_LINE}</button>
      ${SCREENS.map((_, i) => `<button type="button" class="dot" data-go="${i}" aria-label="Screen ${i + 1}"></button>`).join('')}
      <button type="button" class="skip" data-act="close">Skip intro ›</button>
    </div>
    <div class="scroller" aria-hidden="true"></div>`;
  document.body.append(root);

  const screens = [...root.querySelectorAll('.screen')];
  const dots = [...root.querySelectorAll('.dot')];
  const scroller = root.querySelector('.scroller');
  const text = mh ? MH_TEXT : TEXT;
  let cur = 0;
  let shown = 0; // screens shown so far, for the two rounds
  let timer = 0;
  let held = false; // the pointer is on a caption: the screen waits
  let raf = 0;

  function go(i) {
    cur = (i + screens.length) % screens.length;
    screens.forEach((s, k) => s.classList.toggle('on', k === cur));
    dots.forEach((d, k) => d.classList.toggle('on', k === cur));
    schedule();
  }
  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (held) return schedule();
      shown++;
      if (shown >= ROUNDS * screens.length) close();
      else go(cur + 1);
    }, SCREEN_MS);
  }

  // the sine scroller: one span per letter, moved every frame
  let x = 0;
  let letters = [];
  const CW = 22;
  function scroll(t) {
    const n = Math.ceil(scroller.clientWidth / CW) + 1;
    if (letters.length !== n) {
      scroller.replaceChildren();
      letters = Array.from({ length: n }, () => scroller.appendChild(document.createElement('span')));
    }
    x += 2;
    const first = Math.floor(x / CW);
    letters.forEach((s, k) => {
      const at = first + k;
      s.textContent = text[at % text.length];
      s.style.transform = `translate(${k * CW - (x % CW)}px, ${Math.sin(t / 300 + at * 0.45) * 14}px)`;
    });
    raf = requestAnimationFrame(scroll);
  }

  function open() {
    root.hidden = false;
    document.body.classList.add('intro-on'); // the guide's button waits behind the intro
    shown = 0;
    go(0);
    raf = requestAnimationFrame(scroll);
    root.querySelector('.screen.on .btn')?.focus({ preventScroll: true });
  }
  function close() {
    if (root.hidden) return;
    root.hidden = true;
    document.body.classList.remove('intro-on');
    clearTimeout(timer);
    cancelAnimationFrame(raf);
    const seen = new Set((localStorage.getItem(SEEN) || '').split(' ').filter(Boolean));
    seen.add('seen');
    if (mh) seen.add('mh');
    localStorage.setItem(SEEN, [...seen].join(' '));
    api.closed?.();
  }

  root.addEventListener('click', (e) => {
    const b = e.target instanceof Element && e.target.closest('[data-act], [data-go]');
    if (!b) return;
    if (b.dataset.go) return go(Number(b.dataset.go));
    const act = b.dataset.act;
    close();
    if (act === 'radio') api.radio();
    else if (act === 'guide') api.guide();
    else if (act !== 'close') api.concert(act);
  });
  for (const cap of root.querySelectorAll('.cap')) {
    cap.addEventListener('pointerenter', () => (held = true));
    cap.addEventListener('pointerleave', () => (held = false));
  }

  /** A key while the intro is open; true when the intro took it. */
  function key(k) {
    if (k === 'arrowright') go(cur + 1);
    else if (k === 'arrowleft') go(cur - 1);
    else if (k === 'escape') close();
    else if (k === 'g') {
      close();
      api.guide();
    } else return false;
    return true;
  }

  return { open, close, key, isOpen: () => !root.hidden };
}
