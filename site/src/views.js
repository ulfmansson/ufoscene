// Website-only page-view counter, added by site/build.sh to index.html (and so 404.html),
// guides.html and wind.html. When a page opens it fetches /stats/view/<page> once: an empty answer that the
// CloudFront function counts (one log line with the page name, and for /wind the country and
// approximate city; no IP address, no cookie, no visitor ID, no storage). site/view-stats.mjs turns the lines into views per page and per day.
// Only over https, so a local ./run.sh counts nothing; browsers driven by automation
// (navigator.webdriver) are not counted, and a prerendered page counts only once it is shown.

const SHOWS = ['kite', 'queen', 'concert', 'ukraine', 'unplugged', 'hultsfred', 'musikhjalpen'];

/** The page name for a path, or null for /callback (the return from the Spotify login). */
function pageName(path) {
  const p = path.toLowerCase().replace(/\/+$/, '') || '/';
  if (p === '/' || p === '/index.html') return 'home';
  if (p === '/guides.html') return 'guides';
  if (p === '/wind' || p === '/wind.html') return 'wind';
  if (p === '/wind/calculation' || p === '/wind-calculation.html') return 'wind-calculation';
  if (p === '/callback') return null;
  const show = p.slice(1);
  return SHOWS.includes(show) ? show : 'missing'; // anything else got 404.html
}

function countView() {
  const page = pageName(location.pathname);
  if (!page || location.protocol !== 'https:' || navigator.webdriver) return;
  try {
    fetch(`/stats/view/${page}`, { keepalive: true, cache: 'no-store', credentials: 'omit' }).catch(() => {});
  } catch {}
}

if (document.prerendering) {
  document.addEventListener('prerenderingchange', countView, { once: true });
} else {
  countView();
}
