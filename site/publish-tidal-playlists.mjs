#!/usr/bin/env node
// Publish the ufoscene.net playlists (web/playlists/*.txt) as public TIDAL playlists in your
// account, and write their links into web/playlists/index.json (the "tidal" field). The TIDAL
// twin of publish-playlists.mjs: for the site owner, once (and again for any list that has no
// TIDAL link yet). Visitors only ever see the finished links.
//
//   node site/publish-tidal-playlists.mjs [--client-id <id>] [--country SE] [--port 8100] [--dry-run]
//
// Make an app at https://developer.tidal.com/dashboard and add the redirect URI
// http://127.0.0.1:<port>/callback (stop ./run.sh while this runs, it uses the same port).
// The Client ID comes from --client-id, TIDAL_CLIENT_ID or site/config.json (tidalClientId).
// Login is PKCE, and the tokens only live in this process. If TIDAL_CLIENT_SECRET is set, the
// catalogue search uses an app token instead of your login (TIDAL lists search under the app
// flow); keep the secret in the environment, never in a file in this repository.
//
// TIDAL's API has no "now playing" and no play/skip, so this is all the page uses TIDAL for:
// an "Open in TIDAL" link beside each playlist.

import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parsePlaylist } from '../web/spotify.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LISTS = join(ROOT, 'web', 'playlists');
const INDEX = join(LISTS, 'index.json');
const API = 'https://openapi.tidal.com/v2';
const AUTH = 'https://login.tidal.com/authorize';
const TOKEN = 'https://auth.tidal.com/v1/oauth2/token';
const JSONAPI = 'application/vnd.api+json';
const hasLink = (link) => /^https:\/\//.test(link || '');

// ---------------------------------------------------------------- arguments

const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
if (args.includes('--help') || args.includes('-h')) {
  console.log('node site/publish-tidal-playlists.mjs [--client-id <id>] [--country SE] [--port 8100] [--scopes "..."] [--dry-run]');
  process.exit(0);
}
const dryRun = args.includes('--dry-run');
const port = Number(opt('--port') || 8100);
const redirectUri = `http://127.0.0.1:${port}/callback`;
const siteConfig = await readFile(join(ROOT, 'site', 'config.json'), 'utf8').then(JSON.parse).catch(() => ({}));
const clientId = opt('--client-id') || process.env.TIDAL_CLIENT_ID || siteConfig.tidalClientId || '';
const clientSecret = process.env.TIDAL_CLIENT_SECRET || '';
const country = (opt('--country') || process.env.TIDAL_COUNTRY || siteConfig.tidalCountry || 'SE').toUpperCase();
// playlists.write is the one that matters; the API reference also lists w_usr, which is for
// TIDAL's own apps, so it is left out unless you pass --scopes.
const scopes = opt('--scopes') || 'playlists.write playlists.read search.read user.read';

const index = JSON.parse(await readFile(INDEX, 'utf8'));
const todo = index.filter((p) => !hasLink(p.tidal));
console.log(`${index.length} lists in web/playlists/index.json, ${todo.length} without a TIDAL link.`);
if (!todo.length) process.exit(0);
for (const p of todo) console.log(`  - ${p.title} (${p.file})`);
if (dryRun) process.exit(0);
if (!clientId) {
  console.error('\nNo Client ID: pass --client-id, set TIDAL_CLIENT_ID, or add tidalClientId to site/config.json.');
  process.exit(1);
}

// ---------------------------------------------------------------- login (PKCE)

const b64url = (buf) => buf.toString('base64url');
const verifier = b64url(randomBytes(48));
const challenge = b64url(createHash('sha256').update(verifier).digest());
const state = b64url(randomBytes(12));

const code = await new Promise((resolve, reject) => {
  const server = createServer((req, res) => {
    const url = new URL(req.url, redirectUri);
    if (url.pathname !== '/callback') return res.writeHead(404).end();
    const done = (status, text) => {
      res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }).end(text);
      server.close();
    };
    if (url.searchParams.get('error')) {
      done(400, 'Login cancelled. You can close this tab.');
      const why = url.searchParams.get('error_description') || url.searchParams.get('error');
      return reject(new Error(`login cancelled (${why})`));
    }
    if (url.searchParams.get('state') !== state) {
      done(400, 'Bad state. Run the script again.');
      return reject(new Error('bad state in the callback'));
    }
    done(200, 'Logged in. You can close this tab; the playlists are being made in the terminal.');
    resolve(url.searchParams.get('code'));
  });
  server.on('error', (e) =>
    reject(e.code === 'EADDRINUSE' ? new Error(`port ${port} is in use: stop ./run.sh, or pass --port`) : e),
  );
  server.listen(port, '127.0.0.1', () => {
    const q = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      scope: scopes,
      redirect_uri: redirectUri,
      code_challenge_method: 'S256',
      code_challenge: challenge,
      state,
    });
    console.log(`\nOpen this in your browser and log in to the TIDAL account that should own the playlists:\n\n  ${AUTH}?${q}\n`);
  });
});

async function token(body, headers = {}) {
  const r = await fetch(TOKEN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', ...headers },
    body: new URLSearchParams(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.error || `token request failed (${r.status})`);
  return j.access_token;
}

const userToken = await token({ client_id: clientId, grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: verifier });
const appToken = clientSecret
  ? await token(
      { grant_type: 'client_credentials' },
      { Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}` },
    )
  : null;

// ---------------------------------------------------------------- the API

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** One JSON:API call: JSON in and out, waits on 429 (up to three times). */
async function call(path, { method = 'GET', body, as = userToken } = {}, tries = 3) {
  const headers = { Authorization: `Bearer ${as}`, Accept: JSONAPI };
  if (body) {
    headers['Content-Type'] = JSONAPI;
    headers['Idempotency-Key'] = randomUUID();
  }
  const r = await fetch(API + path, { method, headers, body: body && JSON.stringify(body) });
  if (r.status === 429 && tries > 1) {
    await sleep(Math.min(Number(r.headers.get('Retry-After') || 2), 30) * 1000);
    return call(path, { method, body, as }, tries - 1);
  }
  if (r.status === 204) return null;
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const why = j?.errors?.map((e) => e.detail || e.title || e.code).filter(Boolean).join('; ');
    const e = new Error(`TIDAL ${r.status} on ${method} ${path.split('?')[0]}${why ? `: ${why}` : ''}`);
    e.status = r.status;
    throw e;
  }
  return j;
}

/** Catalogue reads: the app token when there is one, else the login (falling back once). */
async function read(path) {
  if (!appToken) return call(path);
  try {
    return await call(path, { as: appToken });
  } catch (e) {
    if (e.status !== 401 && e.status !== 403) throw e;
    return call(path);
  }
}

// ---------------------------------------------------------------- finding songs

const norm = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Tracks (with artist names) for up to 20 ids, in the order given. */
async function tracksWithArtists(ids) {
  const q = new URLSearchParams({ countryCode: country, include: 'artists' });
  for (const id of ids) q.append('filter[id]', id);
  const j = await read(`/tracks?${q}`);
  const artists = new Map((j?.included || []).filter((x) => x.type === 'artists').map((a) => [a.id, a.attributes?.name || '']));
  const byId = new Map(
    (j?.data || []).map((t) => [
      t.id,
      {
        id: t.id,
        title: t.attributes?.title || '',
        version: t.attributes?.version || '',
        artists: (t.relationships?.artists?.data || []).map((a) => artists.get(a.id)).filter(Boolean),
      },
    ]),
  );
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

const label = (t) => `${t.artists.join(', ') || '?'} - ${t.title}${t.version ? ` (${t.version})` : ''}`;

/**
 * Look up one playlist line ("Artist - Title" or a TIDAL track link): { id, label }, or null.
 * TIDAL's search is free text, so among the first hits the one whose artist matches wins.
 * Spotify links are not understood here and end up in the "not found" list.
 */
async function findTrack(line) {
  const id = line.match(/tidal\.com\/(?:browse\/)?track\/(\d+)/)?.[1];
  if (id) {
    const [t] = await tracksWithArtists([id]);
    return t ? { id: t.id, label: label(t) } : null;
  }
  if (/spotify\.com|spotify:/.test(line)) return null;
  const parts = line.split(/\s+[-–—]\s+/);
  const artist = parts.length >= 2 ? parts[0] : '';
  const title = parts.length >= 2 ? parts.slice(1).join(' - ') : line;
  const q = new URLSearchParams({ 'filter[query]': artist ? `${artist} ${title}` : line, countryCode: country, include: 'tracks' });
  const j = await read(`/searchResults?${q}`);
  const ids = (j?.data?.relationships?.tracks?.data || []).filter((x) => x.type === 'tracks').map((x) => x.id).slice(0, 10);
  if (!ids.length) return null;
  const hits = await tracksWithArtists(ids);
  if (!artist) return hits[0] ? { id: hits[0].id, label: label(hits[0]) } : null;
  const want = norm(artist);
  const wantTitle = norm(title);
  const artistOk = (t) => t.artists.some((a) => norm(a).includes(want) || want.includes(norm(a)));
  const best =
    hits.find((t) => artistOk(t) && norm(t.title) === wantTitle) ||
    hits.find((t) => artistOk(t) && (norm(t.title).includes(wantTitle) || wantTitle.includes(norm(t.title)))) ||
    hits.find(artistOk);
  return best ? { id: best.id, label: label(best) } : null;
}

// ---------------------------------------------------------------- making a playlist

async function makePlaylist({ name, songs, description }, progress) {
  const found = [];
  const missing = [];
  const ids = [];
  for (let i = 0; i < songs.length; i++) {
    const hit = await findTrack(songs[i]).catch((e) => {
      if (e.status === 401 || e.status === 403) throw e; // a login problem, not a missing song
      return null;
    });
    if (hit) {
      if (!ids.includes(hit.id)) ids.push(hit.id);
      found.push(hit.label);
    } else missing.push(songs[i]);
    progress(i + 1, songs.length);
  }
  if (!ids.length) throw new Error('none of the songs were found on TIDAL');
  const attributes = { name: name.slice(0, 250), accessType: 'PUBLIC' };
  if (description) attributes.description = description.slice(0, 500);
  const pl = await call('/playlists', { method: 'POST', body: { data: { type: 'playlists', attributes } } });
  const plId = pl?.data?.id;
  if (!plId) throw new Error('TIDAL made the playlist but sent back no id');
  for (let i = 0; i < ids.length; i += 50) {
    await call(`/playlists/${encodeURIComponent(plId)}/relationships/items`, {
      method: 'POST',
      body: { data: ids.slice(i, i + 50).map((id) => ({ id, type: 'tracks' })), meta: { onDuplicates: 'SKIP' } },
    });
  }
  const links = pl.data.attributes?.externalLinks || [];
  const url = links.find((l) => l.meta?.type === 'TIDAL_SHARING')?.href || `https://tidal.com/playlist/${plId}`;
  return { id: plId, url, found, missing };
}

// ---------------------------------------------------------------- make them

console.log(`Logged in. Searching TIDAL's ${country} catalogue${appToken ? ' with the app token' : ''}.\n`);

let made = 0;
const problems = [];
for (const entry of todo) {
  try {
    const list = parsePlaylist(await readFile(join(LISTS, entry.file), 'utf8'), entry.title);
    const pl = await makePlaylist(list, (i, n) => process.stdout.write(`\r${entry.title}: looking up songs ${i}/${n}   `));
    entry.tidal = pl.url;
    made++;
    // written after every list, so a stop halfway keeps the links made so far
    await writeFile(INDEX, JSON.stringify(index, null, 2) + '\n');
    console.log(`\r${entry.title}: ${pl.found.length} songs → ${pl.url}`);
    if (pl.missing.length) problems.push(`${entry.title}: not found: ${pl.missing.join('; ')}`);
  } catch (e) {
    console.log(`\r${entry.title}: NOT CREATED (${e.message})`);
    problems.push(`${entry.title}: NOT CREATED (${e.message})`);
    if (e.status === 401 || e.status === 403) {
      console.log(
        '\nTIDAL refused the login token. Check that the app has the playlists.write scope on the developer' +
          ' dashboard; if it insists on more, try --scopes "playlists.write w_usr" or set TIDAL_CLIENT_SECRET for the search.',
      );
      break;
    }
  }
}

console.log(`\nMade ${made} of ${todo.length} playlists; their links are in web/playlists/index.json.`);
if (problems.length) console.log(`\nNot found or failed:\n  ${problems.join('\n  ')}`);
if (made) console.log('\nCommit web/playlists/index.json and deploy.');
