// Musikhjälpen: visitors who come from the Musikhjälpen auction get a line at the top of every
// page (the demo and guides.html) asking them to bid for a wish concert of their own.
//
// A visitor counts as one when they arrive on ufoscene.net/musikhjalpen, or follow a link from
// Tradera (where Musikhjälpen's auctions run). That arrival is kept in localStorage for DAYS, so
// the line stays on every page they open afterwards; × hides it until the tab is closed.
// Self-contained (its own styles), so any page can load it with one script tag.

/** The auction on Tradera. Until it is set, the line links to musikhjalpen.se. */
export const AUCTION_URL = '';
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
