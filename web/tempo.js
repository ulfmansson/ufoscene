// The beat for music the demos cannot hear: Spotify in the app on a phone, with the
// microphone off. The demo's autopilot then runs at the song's own tempo instead of 125 BPM,
// on the song's own beat when the page knows where in the song it is (Spotify's position).
// A tempo comes from tapping along (D, or 🥁 Tap the beat on a phone), which this browser
// remembers per song, or from Spotify for apps that still get a song's tempo.

const STORE = 'ufo.tempo.';
const KEEP = 500; // songs remembered; the oldest go first

/** The key a song's tempo is remembered under: its Spotify id, else artist and title. */
export function songKey({ id = '', artist = '', title = '' } = {}) {
  if (id) return `sp:${id}`;
  return artist || title ? `${artist}\n${title}`.toLowerCase() : '';
}

/** A tempo halved or doubled into 60–200 BPM, the range the demo runs at. */
export function fold(bpm) {
  if (!(bpm > 0)) return 0;
  while (bpm > 200) bpm /= 2;
  while (bpm < 60) bpm *= 2;
  return bpm;
}

/**
 * Tap times (ms) → `{ bpm, beatAt }`: the tempo, and the time of the last tapped beat on the
 * line through all the taps. Null for fewer than 4 taps, or taps too uneven to be a beat.
 */
export function fromTaps(times) {
  if (times.length < 4) return null;
  const gaps = times.slice(1).map((t, i) => t - times[i]);
  const sorted = [...gaps].sort((a, b) => a - b);
  const median = sorted[sorted.length >> 1];
  if (median < 250 || median > 2000) return null; // 30–240 BPM taps
  if (gaps.some((g) => Math.abs(g - median) > median * 0.35)) return null;
  // least squares through (i, t_i): the slope is the beat, the line its phase
  const n = times.length;
  const mi = (n - 1) / 2;
  const mt = times.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  times.forEach((t, i) => {
    num += (i - mi) * (t - mt);
    den += (i - mi) ** 2;
  });
  const period = num / den;
  return { bpm: 60000 / period, beatAt: mt + period * (n - 1 - mi) };
}

/** `x` mod `m`, always 0 ≤ result < m. */
export const mod = (x, m) => ((x % m) + m) % m;

/** `{ bpm, offsetMs }` remembered for a song (`offsetMs`: a beat, in ms into the song, or null). */
export function remembered(key) {
  if (!key) return null;
  try {
    const v = JSON.parse(localStorage.getItem(STORE + key) || 'null');
    return v?.bpm > 0 ? { bpm: v.bpm, offsetMs: Number.isFinite(v.offsetMs) ? v.offsetMs : null } : null;
  } catch {
    return null;
  }
}

export function remember(key, bpm, offsetMs = null) {
  if (!key || !(bpm > 0)) return;
  try {
    localStorage.setItem(STORE + key, JSON.stringify({ bpm, offsetMs, at: Date.now() }));
    const all = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(STORE)) all.push([k, JSON.parse(localStorage.getItem(k) || '{}').at || 0]);
    }
    if (all.length > KEEP) {
      all.sort((a, b) => a[1] - b[1]);
      for (const [k] of all.slice(0, all.length - KEEP)) localStorage.removeItem(k);
    }
  } catch {
    // storage full or off: the tempo still holds for this song
  }
}
