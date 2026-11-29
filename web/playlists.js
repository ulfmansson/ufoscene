// The ufoscene.net playlists: public Spotify playlists by decade, genre, Kite and computer
// music. The song lists are in playlists/*.txt; playlists/index.json lists them and, once
// they are published, holds each one's Spotify link.
//
// Visitors with Spotify connected pick one and play it on their Spotify app (Premium) or open
// it in Spotify. The site owner makes them, once, with site/publish-playlists.mjs, which
// writes the links into index.json; the page itself never creates playlists. The same lists
// on TIDAL (site/publish-tidal-playlists.mjs, the "tidal" link) get an "Open in TIDAL" link:
// TIDAL's API cannot start music from a web page, so there is no Play button for it.
//
// Pressing Play or Open also fetches stats/play/<id>/<play|open>, an empty answer that the
// CloudFront function counts (no cookie, no visitor ID; see site/playlist-stats.mjs for the
// top list). Only over https, so a local ./run.sh counts nothing.

const GROUPS = { decade: 'Decades', genre: 'Genres', artist: 'Artists', computer: 'Computer music' };
const playlistId = (link) => link?.match(/playlist[/:]([A-Za-z0-9]{22})/)?.[1] || null;
const tidalLink = (link) => (/^https:\/\/([a-z]+\.)?tidal\.com\//.test(link || '') ? link : null);
const published = (p) => !!(playlistId(p.spotify) || tidalLink(p.tidal));

/** Count one Play or Open of playlist `id` (`how`: 'play' or 'open'). Never throws. */
function countPlay(id, how) {
  if (location.protocol !== 'https:' || !/^[a-z0-9-]{1,40}$/.test(id || '')) return;
  try {
    // keepalive: "Open in Spotify" (or TIDAL) opens a new tab, and the ping must not be cut off by it
    fetch(`/stats/play/${id}/${how}`, { keepalive: true, cache: 'no-store', credentials: 'omit' }).catch(() => {});
  } catch {}
}

/**
 * The public Spotify link (a playlist, or a record) of a show's setlist file, such as
 * 'kite-dalhalla.txt', or '' before site/publish-playlists.mjs has made it.
 */
export async function setlistLink(file) {
  const entry = (await loadIndex().catch(() => [])).find((p) => p.group === 'show' && p.file === file);
  return /^https:\/\/open\.spotify\.com\/(playlist|album)\/[A-Za-z0-9]{22}$/.test(entry?.spotify || '') ? entry.spotify : '';
}

/** Load playlists/index.json: [{ id, group, title, file, spotify, tidal }]. */
export async function loadIndex() {
  const r = await fetch('playlists/index.json');
  if (!r.ok) throw new Error(`playlists/index.json: ${r.status}`);
  return r.json();
}

/**
 * Show the picker in `container`. `onStart()` is called first when Play is pressed: the
 * panel pauses everything, so playing must also close it and carry on (and, with tab audio
 * chosen, ask for the tab while the click still counts).
 * Returns a refresh() to call when the Spotify connection changes.
 */
export function initPlaylists({ spotify, say, container, onStart }) {
  if (!container) return () => {};
  let index = [];

  async function play(entry) {
    const id = playlistId(entry.spotify);
    if (!id) return;
    try {
      await spotify.play(`spotify:playlist:${id}`);
      say(`Playing ${entry.title} in Spotify.`, 5000);
    } catch (e) {
      if (e.status === 404) say('Open the Spotify app (or open.spotify.com) and play anything once, then try again.', 9000);
      else if (e.status === 409) say(`${entry.title} is loaded in ${e.device || 'Spotify'}, but Spotify did not start it. Press play there once.`, 10000);
      else if (e.status === 403) say('Starting playback from here needs Spotify Premium. Use "Open in Spotify" instead.', 9000);
      else say(`Could not start it (${e.message}).`, 8000);
    }
  }

  function render() {
    container.textContent = '';
    const lists = index.filter(published);
    const anySpotify = lists.some((p) => playlistId(p.spotify));
    const anyTidal = lists.some((p) => tidalLink(p.tidal));
    const row = document.createElement('div');
    row.className = 'row';
    if (!lists.length) {
      row.textContent = 'ufoscene.net playlists: not published yet.';
    } else {
      const label = document.createElement('label');
      label.textContent = 'Playlist ';
      const sel = document.createElement('select');
      sel.id = 'ufo-playlist';
      for (const [group, heading] of Object.entries(GROUPS)) {
        const items = lists.filter((p) => p.group === group);
        if (!items.length) continue;
        const og = document.createElement('optgroup');
        og.label = heading;
        for (const p of items) og.append(new Option(p.title, p.id));
        sel.append(og);
      }
      try {
        const saved = localStorage.getItem('ufo.playlist');
        if (lists.some((p) => p.id === saved)) sel.value = saved;
      } catch {}
      label.append(sel);
      const current = () => lists.find((p) => p.id === sel.value);
      const playBtn = document.createElement('button');
      playBtn.textContent = 'Play in Spotify';
      playBtn.disabled = !spotify.connected();
      playBtn.title = spotify.connected() ? 'Plays on your Spotify app (Premium)' : 'Connect Spotify first';
      playBtn.onclick = () => {
        onStart?.();
        countPlay(current()?.id, 'play');
        play(current());
      };
      const open = document.createElement('a');
      open.target = '_blank';
      open.rel = 'noopener';
      open.textContent = 'Open in Spotify';
      open.onclick = () => countPlay(current()?.id, 'open');
      const openTidal = document.createElement('a');
      openTidal.target = '_blank';
      openTidal.rel = 'noopener';
      openTidal.textContent = 'Open in TIDAL';
      // counted as an open; the stats counter only knows play and open
      openTidal.onclick = () => countPlay(current()?.id, 'open');
      const update = () => {
        const p = current();
        const onSpotify = !!playlistId(p?.spotify);
        playBtn.hidden = !onSpotify;
        open.hidden = !onSpotify;
        open.href = onSpotify ? p.spotify : '#';
        openTidal.hidden = !tidalLink(p?.tidal);
        openTidal.href = tidalLink(p?.tidal) || '#';
        try {
          localStorage.setItem('ufo.playlist', sel.value);
        } catch {}
      };
      sel.onchange = update;
      update();
      row.append(label, playBtn, open, openTidal);
    }
    container.append(row);
    if (lists.length) {
      const note = document.createElement('div');
      note.className = 'note';
      const where = anySpotify && anyTidal ? 'Spotify or TIDAL' : anyTidal ? 'TIDAL' : 'Spotify';
      note.textContent = !anySpotify
        ? `Anyone can open these public playlists in ${where}.`
        : spotify.connected()
          ? `"Play in Spotify" starts it in your open Spotify tab or app (needs Premium).${anyTidal ? ' TIDAL playlists open in TIDAL.' : ''}`
          : `Anyone can open these public playlists in ${where}. To start them from here, connect Spotify in the setup guide (G); that needs Premium.`;
      container.append(note);
    }
  }

  loadIndex()
    .then((list) => {
      index = list.filter((p) => p.group in GROUPS); // the shows' setlists (group "show") open from the show
      render();
    })
    .catch((e) => {
      container.textContent = '';
      console.warn('playlists', e);
    });

  return render;
}
