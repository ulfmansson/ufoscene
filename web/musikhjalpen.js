// Musikhjälpen: visitors who come from the Musikhjälpen auction get a line at the top of every
// page (the demo and guides.html) asking them to bid for a wish concert of their own.
//
// A visitor counts as one when they arrive on ufoscene.net/musikhjalpen, or follow a link from
// Tradera (where Musikhjälpen's auctions run). That arrival is kept in localStorage for DAYS, so
// the line stays on every page they open afterwards; × hides it until the tab is closed.
// Self-contained (its own styles), so any page can load it with one script tag.

/** The auction on Tradera. Were it empty, the line would link to musikhjalpen.se. */
export const AUCTION_URL = 'https://www.tradera.com/item/251401/764881612/din-egen-onskekonsert-pa-ufoscene-net-for-alltid';
export const SITE_URL = 'https://www.musikhjalpen.se/';
export const LINE = 'Bjud på auktionen på Musikhjälpen för att få din egen önskekonsert här för evigt';

const KEY = 'ufo.musikhjalpen'; // when the visitor arrived, in ms
const HIDDEN = 'ufo.musikhjalpen.hidden'; // sessionStorage: × pressed in this tab
const DAYS = 30;

/** Arrived on this page load from /musikhjalpen or a Tradera link (not just remembered). */
export function arrivedNow(loc = globalThis.location, referrer = globalThis.document?.referrer || '') {
  if (/\/musikhjalpen\/?$/i.test(loc?.pathname || '')) return 'musikhjalpen';
  try {
    if (referrer && /(^|\.)tradera\.(se|com)$/i.test(new URL(referrer).hostname)) return 'tradera';
  } catch {
    // a referrer that is not a URL: not from Tradera
  }
  return '';
}

/** Remembers a fresh arrival, then says whether this visitor counts as a Musikhjälpen one. */
export function isMusikhjalpenVisitor(now = Date.now(), store = globalThis.localStorage) {
  if (arrivedNow()) store?.setItem(KEY, String(now));
  const at = Number(store?.getItem(KEY));
  return at > 0 && now - at < DAYS * 24 * 60 * 60 * 1000;
}

const CSS = `
  #mh-band {
    position: fixed; left: 0; right: 0; top: 0; z-index: 9; box-sizing: border-box;
    display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 6px 14px;
    padding: 6px 44px; background: #e6007e; color: #fff; border-bottom: 3px solid #fff;
    font: bold 14px/1.35 ui-monospace, Menlo, monospace; text-align: center; cursor: auto;
  }
  #mh-band a { color: #000; background: #fff; padding: 2px 10px; text-decoration: none; border: 2px solid #000; white-space: nowrap; }
  #mh-band a:hover, #mh-band a:focus-visible { background: #ffdd88; outline: none; }
  #mh-band button {
    position: absolute; right: 8px; top: 50%; transform: translateY(-50%);
    font: bold 18px ui-monospace, Menlo, monospace; color: #fff; background: none; border: 0; cursor: pointer; padding: 2px 8px;
  }
  body.mh-band #guide-cta { top: calc(3vh + var(--mh-band, 40px)); }
  body.mh-band #welcome .cap { margin-top: var(--mh-band, 40px); }
`;

function showBand() {
  if (document.getElementById('mh-band') || sessionStorage.getItem(HIDDEN)) return;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const band = document.createElement('div');
  band.id = 'mh-band';
  band.setAttribute('role', 'note');
  const text = document.createElement('span');
  text.textContent = `♥ ${LINE}`;
  const link = document.createElement('a');
  link.href = AUCTION_URL || SITE_URL;
  link.target = '_blank';
  link.rel = 'noopener';
  link.textContent = AUCTION_URL ? 'Till auktionen ›' : 'musikhjalpen.se ›';
  const close = document.createElement('button');
  close.type = 'button';
  close.title = 'Dölj';
  close.setAttribute('aria-label', 'Dölj');
  close.textContent = '×';
  band.append(text, link, close);
  document.body.prepend(band);
  document.body.classList.add('mh-band');
  // the page's own content moves down by the band's height, however many lines it wraps to
  const fit = () => {
    document.documentElement.style.setProperty('--mh-band', `${band.offsetHeight}px`);
    document.body.style.paddingTop = `${band.offsetHeight}px`;
  };
  new ResizeObserver(fit).observe(band);
  fit();
  close.onclick = () => {
    sessionStorage.setItem(HIDDEN, '1');
    band.remove();
    style.remove();
    document.body.classList.remove('mh-band');
    document.body.style.paddingTop = '';
  };
}

if (globalThis.document && isMusikhjalpenVisitor()) {
  if (document.body) showBand();
  else addEventListener('DOMContentLoaded', showBand);
}

// ------------------------------------------------------------------ the show's sound
// MUSIKHJÄLPEN LIVE (M, ufoscene.net/musikhjalpen) is a stage that follows the broadcast: a
// concert with the crowd when music plays, the hosts when they talk. It has no music of its
// own, so it has to hear the broadcast: P3 played by this page (any browser, a phone too), a
// shared tab with P3 or SVT Play (Chrome or Edge on a computer), or the microphone by a radio or
// TV in the room. This box says how, with buttons that start each one inside the click (which
// the browser needs to play sound or ask for it).

export const P3_URL = 'https://www.sverigesradio.se/p3';
export const SVT_URL = 'https://www.svtplay.se/';

const HELP_CSS = `
  #mh-help { position: fixed; inset: 0; z-index: 10; display: flex; align-items: center; justify-content: center;
             background: rgba(0, 0, 0, 0.45); cursor: auto; }
  #mh-help[hidden] { display: none; }
  #mh-help .box { max-width: min(560px, 92vw); max-height: 90vh; overflow: auto; box-sizing: border-box;
                  background: #fff; color: #111; border: 3px solid #fff; box-shadow: 5px 5px 0 #e6007e;
                  padding: 16px 18px; font: 15px/1.45 ui-monospace, Menlo, monospace; }
  #mh-help h2 { margin: 0 0 6px; font-size: 18px; color: #e6007e; }
  #mh-help p { margin: 6px 0; }
  #mh-help ol { margin: 8px 0; padding-left: 1.5em; }
  #mh-help li { margin: 6px 0; }
  #mh-help a { color: #e6007e; font-weight: bold; }
  #mh-help .row { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
  #mh-help button { font: bold 14px ui-monospace, Menlo, monospace; padding: 7px 12px; cursor: pointer;
                    background: #fff; color: #000; border: 2px solid #000; }
  #mh-help button.primary { background: #e6007e; color: #fff; border-color: #e6007e; }
  #mh-help button:hover, #mh-help button:focus-visible { outline: 2px solid #ffdd88; }
  #mh-help .note { font-size: 13px; color: #555; }
  #mh-help .more { margin-top: 14px; padding-top: 10px; border-top: 2px dashed #e6007e; }
  #mh-help .more h3 { margin: 0 0 4px; font-size: 15px; color: #e6007e; }
  #mh-help .more ul { margin: 6px 0; padding-left: 1.3em; }
  #mh-help .bid { background: #fde6f2; padding: 8px 10px; margin-top: 8px; }
`;

/**
 * The box that says how to let the show hear the broadcast. `p3()`, `tab()` and `mic()` start
 * that sound (they run inside the button's click), `shareable` says whether this browser can
 * share a tab. Returns `{ open, close, isOpen }`.
 */
export function createSoundHelp({ p3, tab, mic, shareable }) {
  const style = document.createElement('style');
  style.textContent = HELP_CSS;
  document.head.append(style);
  const root = document.createElement('div');
  root.id = 'mh-help';
  root.hidden = true;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', 'Låt scenen höra Musikhjälpen');
  root.innerHTML = `<div class="box">
    <h2>♥ Musikhjälpen live</h2>
    <p>Glashuset följer sändningen: <b>konsert med publiken</b> när det spelas musik,
       <b>programledarna i studion</b> när de pratar. Då behöver scenen höra sändningen:</p>
    <p>Enklast: tryck <b>Lyssna på P3 här</b>. Sveriges Radio P3 sänder Musikhjälpen, och
       sändningen spelas då på den här sidan, som hör den direkt. Det fungerar i mobilen också,
       utan mikrofon. Vill du hellre titta på SVT Play?</p>
    <ol>
      <li>Öppna Musikhjälpen i en ny flik:
          <a href="${P3_URL}" target="_blank" rel="noopener">P3</a> (radio) eller
          <a href="${SVT_URL}" target="_blank" rel="noopener">SVT Play</a> (tv), och starta sändningen.</li>
      <li class="tab">Kom tillbaka hit och tryck <b>Dela fliken</b>. Välj fliken med Musikhjälpen och
          slå på <b>Dela även flikens ljud</b>. Ljudet spelas sedan härifrån.</li>
      <li class="notab">Den här webbläsaren kan inte dela en flik (det kan Chrome och Edge på en dator).
          Lyssna på P3 här eller använd mikrofonen.</li>
      <li>Står radion eller tv:n på i rummet? Tryck <b>Mikrofonen</b> och ställ datorn nära högtalaren.</li>
    </ol>
    <p class="note">Utan ljud spelar scenen ändå, på egen hand. M avslutar showen, G öppnar
       installationsguiden. Skänk gärna på <a href="https://www.musikhjalpen.se/" target="_blank" rel="noopener">musikhjalpen.se</a>.</p>
    <div class="row">
      <button type="button" class="primary" data-act="p3">📻 Lyssna på P3 här</button>
      <button type="button" data-act="tab">🗂️ Dela fliken</button>
      <button type="button" data-act="mic">🎙️ Mikrofonen</button>
      <button type="button" data-act="close">Stäng</button>
    </div>
    <div class="more">
      <h3>Mer på ufoscene.net</h3>
      <ul>
        <li>🎵 <b>Lyssna på din egen musik</b>: Spotify, radion eller det som spelas i rummet.
            Demona dansar i takt med den.</li>
        <li>🛸 <b>Se demona</b>: 100 demos i Amiga-stil från den svenska demoscenen.</li>
        <li>🎤 <b>Lyssna på konserterna</b> på scen: Kite på Dalhalla, MTV Unplugged, Svensk fest
            och fler.</li>
      </ul>
      <p class="note">Stäng rutan och tryck på skärmen (eller P) för menyn med allt det här.
         M lämnar Musikhjälpen live.</p>
      <p class="bid">♥ <b>Bjud på Musikhjälpens auktion</b> så får du <b>din egen konsert på
         ufoscene.net</b>, med din önskemusik, för evigt.
         <a href="${AUCTION_URL || SITE_URL}" target="_blank" rel="noopener">${AUCTION_URL ? 'Till auktionen ›' : 'musikhjalpen.se ›'}</a></p>
    </div>
  </div>`;
  document.body.append(root);
  const tabBtn = root.querySelector('[data-act="tab"]');
  root.querySelector('.tab').hidden = !shareable;
  root.querySelector('.notab').hidden = shareable;
  tabBtn.hidden = !shareable;

  const close = () => (root.hidden = true);
  root.addEventListener('click', (e) => {
    if (e.target === root) return close(); // a click beside the box
    const act = e.target instanceof Element && e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    close();
    if (act === 'p3') p3();
    else if (act === 'tab') tab();
    else if (act === 'mic') mic();
  });
  return {
    open() {
      root.hidden = false;
      root.querySelector('button:not([hidden])')?.focus({ preventScroll: true });
    },
    close,
    isOpen: () => !root.hidden,
  };
}
