// Website-only additions, added by site/build.sh (the app itself, setup guide included, is
// all in web/): a "Support UFO ♥" link in the settings panel and an optional extra
// scroll-text line, both from site-config.json (made from site/config.json); the newest line
// of news.txt for a few seconds at the start; and a one-line feature-request box at the
// bottom of the panel.

const config = await fetch('site-config.json')
  .then((r) => (r.ok ? r.json() : {}))
  .catch(() => ({}));

// At the start: the newest feature, from news.txt. It goes in the panel under the intro line,
// and when the panel is closed (a demo already running) also on screen for a few seconds,
// in a box that never takes clicks.
fetch('news.txt')
  .then((r) => (r.ok ? r.text() : ''))
  .catch(() => '')
  .then((text) => {
    const latest = text
      .split('\n')
      .map((l) => l.trim())
      .find((l) => l && !l.startsWith('#'));
    if (!latest) return;
    const panel = document.getElementById('panel');
    const line = document.createElement('div');
    line.id = 'news-line';
    line.innerHTML = '<b>New:</b> ';
    line.append(latest);
    (panel?.querySelector('#intro') ?? panel?.querySelector('h1')?.nextElementSibling)?.after(line);
    if (panel && getComputedStyle(panel).display !== 'none') return;
    const el = document.createElement('div');
    el.id = 'news';
    el.setAttribute('role', 'status');
    el.textContent = `New: ${latest}`;
    document.body.append(el);
    setTimeout(() => el.classList.add('gone'), 9000);
    setTimeout(() => el.remove(), 10000);
  });

/** window.ufo once ufo.js has loaded the wasm and set up its helpers. */
async function ready() {
  while (!window.ufo?.sendPixels) await new Promise((ok) => setTimeout(ok, 100));
  return window.ufo;
}
const ufo = await ready();

// A small link in the panel (P). The panel is hidden while a demo runs, so it never covers one.
if (/^https?:\/\//i.test(config.supportUrl || '')) {
  const a = document.createElement('a');
  a.id = 'support';
  a.href = config.supportUrl;
  a.target = '_blank';
  a.rel = 'noopener';
  a.textContent = config.supportText || 'Support UFO ♥';
  const row = document.getElementById('setup-status')?.parentElement || document.querySelector('#panel .row');
  row?.append(a);
}

// One line at the end of every scroll text, only if the wasm exports ufo_set_scroll_extra.
if (config.scrollLine && ufo.ex.ufo_set_scroll_extra) {
  const bytes = new TextEncoder().encode(config.scrollLine).slice(0, 1024);
  new Uint8Array(ufo.ex.memory.buffer, ufo.ex.ufo_text_buf(ufo.demo), 1024).set(bytes);
  ufo.ex.ufo_set_scroll_extra(ufo.demo, bytes.length);
}

const panel = document.getElementById('panel');

// Party photos: a photo and a one-line greeting, shared from the panel. ufoscene.net is static,
// so the photo goes to the marketplace backend (ufoscene-site, POST /party-photos), which
// re-encodes it (dropping EXIF and GPS), makes a thumbnail, and shows it at once in
// /party-photos.json; the admin deletes what should not be there. A multipart form is a CORS
// simple request: no preflight. config.partyPhotosUrl changes the address, "" turns it off.
const partyUrl = config.partyPhotosUrl ?? 'https://pi.ufoscene.net/party-photos';
const PARTY_MAX_EDGE = 2048;
const PARTY_MAX_BYTES = 10 * 1024 * 1024;

/** The photo as a JPEG of at most PARTY_MAX_EDGE px, upright; phone photos are often 5-15 MB.
 *  Falls back to the file as it is when the browser cannot decode it (the server then decides). */
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, PARTY_MAX_EDGE / Math.max(bmp.width, bmp.height));
    if (scale === 1 && file.size <= PARTY_MAX_BYTES && /^image\/(jpeg|png|webp)$/.test(file.type)) {
      bmp.close();
      return file;
    }
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bmp.width * scale);
    canvas.height = Math.round(bmp.height * scale);
    canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
    bmp.close();
    const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.88));
    return blob || file;
  } catch {
    return file;
  }
}

if (panel && /^https:\/\//i.test(partyUrl)) {
  const box = document.createElement('form');
  box.id = 'party';
  box.innerHTML =
    '<div class="row">' +
    '<label for="party-caption">📸 Party photo</label>' +
    '<label id="party-pick" tabindex="0" role="button">Choose photo' +
    '<input type="file" id="party-file" name="photo" accept="image/jpeg,image/png,image/webp,image/*" required hidden></label>' +
    '<input type="text" id="party-caption" name="caption" maxlength="140" autocomplete="off" placeholder="One line from the party (optional)">' +
    '<button type="submit">Share</button><span id="party-status" role="status"></span>' +
    '</div>' +
    '<div id="party-strip" aria-label="The latest party photos"></div>';
  panel.append(box);
  const file = box.querySelector('#party-file');
  const pick = box.querySelector('#party-pick');
  const caption = box.querySelector('#party-caption');
  const button = box.querySelector('button[type=submit]');
  const status = box.querySelector('#party-status');
  const strip = box.querySelector('#party-strip');

  pick.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.stopPropagation(); // Space would also skip the song
      file.click();
    }
  });
  file.addEventListener('change', () => {
    pick.firstChild.textContent = file.files[0] ? `✓ ${file.files[0].name.slice(0, 24)}` : 'Choose photo';
    status.textContent = '';
  });

  const thumb = (p) => {
    const a = document.createElement('a');
    a.href = p.photo;
    a.target = '_blank';
    a.rel = 'noopener';
    a.title = p.caption || 'Party photo';
    const img = document.createElement('img');
    img.src = p.thumb;
    img.alt = p.caption || 'Party photo';
    img.loading = 'lazy';
    a.append(img);
    return a;
  };
  const load = () =>
    fetch(`${partyUrl}.json`)
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then((list) => strip.replaceChildren(...list.slice(0, 12).map(thumb)));
  // Only once the panel is open, so a demo running on a TV fetches nothing.
  let loaded = false;
  const watch = new IntersectionObserver((seen) => {
    if (!loaded && seen.some((s) => s.isIntersecting)) {
      loaded = true;
      load();
    }
  });
  watch.observe(box);

  const shareLink = (p) => {
    const text = `${p.caption ? `${p.caption} ` : ''}#ufoscene`;
    if (navigator.share) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = 'Share link';
      b.addEventListener('click', () => navigator.share({ title: 'ufoscene.net', text, url: p.photo }).catch(() => {}));
      return b;
    }
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Copy link';
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(`${text} ${p.photo}`);
        b.textContent = 'Copied ✓';
      } catch {
        b.textContent = 'Could not copy';
      }
    });
    return b;
  };

  box.addEventListener('submit', async (e) => {
    e.preventDefault();
    const chosen = file.files[0];
    if (!chosen) {
      status.textContent = 'Choose a photo first.';
      return;
    }
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const photo = await shrink(chosen);
      if (photo.size > PARTY_MAX_BYTES) {
        status.textContent = 'That photo is too big (10 MB at most).';
        return;
      }
      const body = new FormData();
      body.append('caption', caption.value);
      body.append('photo', photo, 'party.jpg');
      const r = await fetch(partyUrl, { method: 'POST', body });
      if (r.ok) {
        const p = await r.json();
        box.reset();
        pick.firstChild.textContent = 'Choose photo';
        const seeIt = document.createElement('a');
        seeIt.href = p.photo;
        seeIt.target = '_blank';
        seeIt.rel = 'noopener';
        seeIt.textContent = 'see it';
        status.replaceChildren('Shared! ♥ ', seeIt, ' ', shareLink(p));
        strip.prepend(thumb(p));
        while (strip.children.length > 12) strip.lastChild.remove();
      } else if (r.status === 429) {
        status.textContent = 'Thanks, that is plenty for now. Try again in an hour.';
      } else if (r.status === 413) {
        status.textContent = 'That photo is too big (10 MB at most).';
      } else if (r.status === 415) {
        status.textContent = 'Use a JPEG, PNG or WebP photo.';
      } else if (r.status === 422) {
        status.textContent = 'Keep the greeting to one line (140 characters).';
      } else {
        status.textContent = 'Could not share it. Try again later.';
      }
    } catch {
      status.textContent = 'Could not share it. Try again later.';
    } finally {
      button.disabled = false;
    }
  });
}

// Approved party photos in the demo itself, like the artist photos: every PARTY_EVERY one of
// them, in random order, gets its own picture part with "#UFOSCENE PARTY: <caption>" as the
// credit. Only photos the admin approved (?approved=1), only while a demo runs (panel closed,
// tab visible), and not when "show artist pictures" is off. Try it from the console:
// ufo.showPartyPhoto().
const PARTY_EVERY = 3 * 60 * 1000;
const PARTY_FEED_EVERY = 10 * 60 * 1000;
if (/^https:\/\//i.test(partyUrl)) {
  let approved = [];
  let queue = [];
  const refresh = () =>
    fetch(`${partyUrl}.json?approved=1`)
      .then((r) => (r.ok ? r.json() : []))
      .catch(() => [])
      .then((list) => {
        // approved === true too: a backend without approval ignores ?approved=1 and sends all
        approved = Array.isArray(list) ? list.filter((p) => p.approved === true) : [];
        queue = queue.filter((p) => approved.some((q) => q.id === p.id)); // unapproved: gone
      });
  /** 256×256 RGBA from the middle of the photo, as the demo wants it. */
  const pixels = async (url) => {
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) throw new Error(`${url} ${r.status}`);
    const bmp = await createImageBitmap(await r.blob());
    const c = new OffscreenCanvas(256, 256);
    const s = Math.min(bmp.width, bmp.height);
    c.getContext('2d').drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, 256, 256);
    bmp.close();
    return c.getContext('2d').getImageData(0, 0, 256, 256).data;
  };
  const showOne = async (force = false) => {
    const panelOpen = panel && getComputedStyle(panel).display !== 'none';
    const pics = document.getElementById('pics');
    if (!force && (document.hidden || panelOpen || pics?.checked === false)) return;
    if (!approved.length) return;
    if (!queue.length) {
      queue = [...approved];
      for (let i = queue.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [queue[i], queue[k]] = [queue[k], queue[i]];
      }
    }
    const p = queue.shift();
    try {
      ufo.sendPixels(await pixels(p.thumb), `#UFOSCENE PARTY: ${p.caption || 'PARTY PHOTO'}`);
    } catch (e) {
      console.warn('party photo', e);
    }
  };
  window.ufo.showPartyPhoto = () => refresh().then(() => showOne(true));
  refresh();
  setInterval(refresh, PARTY_FEED_EVERY);
  setInterval(showOne, PARTY_EVERY);
}

// The feature-request box, last in the panel. ufoscene.net is static, so the line goes to the
// marketplace backend (ufoscene-site, POST /ideas), which keeps only the text. A urlencoded
// body makes it a CORS simple request: no preflight. config.ideasUrl changes the address and
// "" turns the box off (for copies of the site elsewhere).
const ideasUrl = config.ideasUrl ?? 'https://pi.ufoscene.net/ideas';
if (panel && /^https:\/\//i.test(ideasUrl)) {
  const form = document.createElement('form');
  form.id = 'idea';
  form.className = 'row';
  form.innerHTML =
    '<label for="idea-text">Feature request</label>' +
    '<input type="text" id="idea-text" name="text" minlength="3" maxlength="300" required autocomplete="off" placeholder="What should UFO do next?">' +
    '<button type="submit">Send</button><span id="idea-status" role="status"></span>';
  panel.append(form);
  const input = form.querySelector('input');
  const button = form.querySelector('button');
  const status = form.querySelector('#idea-status');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    button.disabled = true;
    status.textContent = 'Sending…';
    try {
      const r = await fetch(ideasUrl, { method: 'POST', body: new URLSearchParams({ text: input.value }) });
      if (r.ok) {
        input.value = '';
        status.textContent = 'Thanks! ♥';
      } else if (r.status === 429) {
        status.textContent = 'Thanks, that is plenty for now. Try again in an hour.';
      } else if (r.status === 422) {
        status.textContent = 'Write 3 to 300 characters.';
      } else {
        status.textContent = 'Could not send it. Try again later.';
      }
    } catch {
      status.textContent = 'Could not send it. Try again later.';
    }
    button.disabled = false;
  });
}
