import { farmMW, turbineWinds, turbineMW, newPrice, powerShare, unpackYear, yearSeries, OTHER_LOSSES } from './model.js'
import { farmEconomy, nuclearEconomy, income, seaOf, mostProfitable, SUPPORT } from './economy.js'
import { methodPage } from './metod.js'
import { windPage, startWindPage } from './windpage.js'
const $ = id => document.getElementById(id), ZONES = ['SE1', 'SE2', 'SE3', 'SE4'], TZ = 'Europe/Stockholm'
const get = async u => { const r = await fetch(u); if (!r.ok) throw Object.assign(Error(`${new URL(u, location).host} svarade ${r.status}`), { status: r.status }); return r.json() }
const TEMPORARY = [500, 502, 503, 504], WAITS = [1000, 3000] // server errors that pass, and the milliseconds before the second and third try
// Like get, but a lost connection or a temporary server error is tried again, twice at most.
// `retry()` is called before and after each wait. It returns false when the answer is no longer wanted.
async function getWithRetry(u, retry) {
  for (let i = 0; ; i++) {
    try { return await get(u) } catch (e) {
      if (i >= WAITS.length || !(e instanceof TypeError || TEMPORARY.includes(e.status)) || !retry()) throw e
      await new Promise(f => setTimeout(f, WAITS[i])); if (!retry()) throw e
    }
  }
}
const nf = (v, d = 0) => v.toLocaleString('sv-SE', { minimumFractionDigits: d, maximumFractionDigits: d })
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const compass = d => ['nordlig', 'nordostlig', 'ostlig', 'sydostlig', 'sydlig', 'sydvästlig', 'västlig', 'nordvästlig'][Math.round(d / 45) % 8]
const cap = s => s[0].toUpperCase() + s.slice(1)
const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim()
const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ }).format(new Date())
const shift = (d, n) => new Date(Date.parse(d + 'T12:00Z') + n * 864e5).toISOString().slice(0, 10)
const longDate = (d, o = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) => new Date(d + 'T12:00Z').toLocaleDateString('sv-SE', { timeZone: 'UTC', ...o })
const MONTH = { month: 'long', year: 'numeric' }, DAY = { day: 'numeric', month: 'long', year: 'numeric' }
// date: null = live. on: the farms that count, ticked in the list. pool, paused, q: they are the most profitable q % of these farms; q is null when the viewer has ticked them one by one.
// pick: of those, only the ones that break even. click: what a click on a farm does, show or tick. aid (0 none, 1 as for nuclear, 2 minimum price) and cables: the support in the profit simulation. alone: each farm is judged as if it were the only one built.
const S = { on: new Set(), pool: 'distinct', paused: false, q: 100, click: 'show', aid: 1, cables: true, alone: false, zone: 'SE3', sel: null, wind: null, price: null, date: null, color: 'power', pick: false }
let farms = [], refused = [], paused = [], approved = [], land = [], sum = null, year = null, days = null, job = 0

const counted = f => S.on.has(f.id)
const byId = id => farms.find(f => f.id === id)
const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0

// ---------- data ----------
const VARS = 'wind_speed_120m,wind_speed_180m,wind_direction_120m', UNITS = '&wind_speed_unit=ms&timezone=Europe%2FStockholm'
const places = (list = farms) => 'latitude=' + list.map(f => f.c[1]) + '&longitude=' + list.map(f => f.c[0])
const LIVE = 'https://api.open-meteo.com/v1/forecast?', PAST = 'https://historical-forecast-api.open-meteo.com/v1/forecast?'
async function loadWind(date, retry) {
  const d = await getWithRetry(date ? `${PAST}${places()}&hourly=${VARS}&start_date=${date}&end_date=${date}${UNITS}` : `${LIVE}${places()}&current=${VARS}&hourly=${VARS}&forecast_days=1${UNITS}`, retry)
  const n = d[0].hourly.time.length, w = { hours: n, farm: {}, pos: n }
  if (!date) { w.time = d[0].current.time.slice(11); const [h, m] = w.time.split(':').map(Number); w.pos = h + m / 60 }
  farms.forEach((f, i) => {
    const c = d[i].current, y = d[i].hourly
    const hrs = y.time.map((_, k) => ({ v: (y.wind_speed_120m[k] + y.wind_speed_180m[k]) / 2, d: y.wind_direction_120m[k] }))
    const mw = hrs.map(x => farmMW(f, x.v, x.d)), total = soFar(mw, w.pos)
    if (date) { // the day's averages; direction as a vector mean
      const a = hrs.map(h => h.d * Math.PI / 180), dir = Math.atan2(mean(a.map((x, k) => Math.sin(x) * hrs[k].v)), mean(a.map((x, k) => Math.cos(x) * hrs[k].v))) * 180 / Math.PI
      w.farm[f.id] = { v: mean(hrs.map(h => h.v)), d: (dir + 360) % 360, now: mean(mw), hrs, mw, today: total }
    } else { const v = (c.wind_speed_120m + c.wind_speed_180m) / 2; w.farm[f.id] = { v, d: c.wind_direction_120m, now: farmMW(f, v, c.wind_direction_120m), hrs, mw, today: total } }
  })
  return w
}
const soFar = (a, pos) => a.reduce((s, x, i) => s + x * Math.max(0, Math.min(1, pos - i)), 0)
const priceUrl = (date, z) => `https://www.elprisetjustnu.se/api/v1/prices/${date.slice(0, 4)}/${date.slice(5)}_${z}.json`
async function loadPrices(date, retry) {
  const all = await Promise.all(ZONES.map(z => getWithRetry(priceUrl(date, z), retry)))
  return Object.fromEntries(ZONES.map((z, i) => [z, all[i].map(r => ({ t: Date.parse(r.time_start), e: Date.parse(r.time_end), p: r.SEK_per_kWh * 100 }))]))
}
function added(k, list = farms.filter(counted)) { // GW fed into the north and south in hour k, or now / on average over the chosen day
  let n = 0, s = 0
  for (const f of list) { const w = S.wind.farm[f.id], x = (k === undefined ? w.now : w.mw[Math.min(k, w.mw.length - 1)]) / 1000; f.group === 'N' ? n += x : s += x }
  return [n, s]
}
function priceSeries(z, list) { // actual and estimated price through the day
  const P = S.price[z], mid = P[0].t, hour = r => Math.floor((r.t - mid) / 36e5)
  return { x: P.map(r => (r.t - mid) / 36e5), hour: P.map(hour), act: P.map(r => r.p), est: P.map(r => newPrice(r.p, z, ...added(hour(r), list), sum.coef)) }
}
function yearPrices(list) { // mean price over the past year, €/MWh, if these farms had existed
  const P = priceWith(list).joint; return Object.fromEntries(ZONES.map(z => [z, mean([...P[z]])]))
}

// ---------- map ----------
const cv = $('map'), ctx = cv.getContext('2d'), X = l => l, Y = l => -Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360)) * 180 / Math.PI
const CITIES = [['Stockholm', 18.07, 59.33], ['Göteborg', 11.97, 57.71], ['Malmö', 13.0, 55.6], ['Visby', 18.29, 57.64], ['Gävle', 17.14, 60.67], ['Sundsvall', 17.31, 62.39], ['Umeå', 20.26, 63.83], ['Luleå', 22.15, 65.58], ['Karlskrona', 15.59, 56.16], ['Halmstad', 12.86, 56.67], ['Norrköping', 16.19, 58.59]]
const view = { k: 1, x: 0, y: 0 }; let W = 0, Hh = 0, landPath, hover = null, turb = null, C = {}, atHome = false, pointed = null // pointed: a farm that the mouse or the keyboard is on in one of the lists
const path = rings => { const p = new Path2D(); for (const r of rings) { r.forEach(([a, b], i) => i ? p.lineTo(X(a), Y(b)) : p.moveTo(X(a), Y(b))); p.closePath() } return p }
const box = pts => { const a = pts.map(p => X(p[0])), b = pts.map(p => Y(p[1])); return [Math.min(...a), Math.min(...b), Math.max(...a), Math.max(...b)] }
// The boxes that lie on top of the map, in its own pixels: the choices, the legend and the zoom buttons. On small screens the first two are below it instead.
const boxes = () => { const m = cv.getBoundingClientRect(); return ['.mode', '.legend', '.zoom'].map(q => document.querySelector(q)).map(el => getComputedStyle(el).position === 'absolute' ? el.getBoundingClientRect() : null).map(r => r && [r.left - m.left, r.top - m.top, r.right - m.left, r.bottom - m.top]) }
function fit(b, pad = 40) { // as large as it gets in the part of the map that the boxes leave free: beside or below the choices, beside or above the legend
  const [mode, legend] = boxes(), ways = []
  for (const [top, right] of mode ? [[mode[3], 0], [0, W - mode[0]]] : [[0, 0]]) for (const [bottom, left] of legend ? [[Hh - legend[1], 0], [0, legend[2]]] : [[0, 0]]) {
    const w = W - left - right, h = Hh - top - bottom; ways.push({ k: Math.min((w - 2 * pad) / (b[2] - b[0]), (h - 2 * pad) / (b[3] - b[1])), x: left + w / 2, y: top + h / 2 })
  }
  const best = ways.filter(a => a.k > 0).sort((a, c) => c.k - a.k)[0] ?? { k: Math.max(1, Math.min(W / (b[2] - b[0]), Hh / (b[3] - b[1])) * .8), x: W / 2, y: Hh / 2 }
  view.k = best.k; view.x = best.x - best.k * (b[0] + b[2]) / 2; view.y = best.y - best.k * (b[1] + b[3]) / 2; setHome(false); draw()
}
const setHome = on => { atHome = on; $('zall').hidden = on } // the button back to the whole map shows only when it is needed
const home = () => { fit(box([[10, 54.75], [24.3, 66]]), 20); setHome(true) }
const sx = l => view.x + view.k * X(l), sy = l => view.y + view.k * Y(l)
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
const ramp = (t, f) => { const a = hex(f.paused ? C.plo : C.lo), b = hex(f.paused ? C.phi : C.hi); t = Math.max(0, Math.min(1, t)); return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t))})` }
// Result in öre/kWh to colour. Green earns, orange loses, with a clear step at zero. The square root keeps small differences near zero visible.
const FULL = 100, mix = (a, b, t) => `rgb(${hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t))})`
const rampAt = (win, t) => { const k = win ? 'win' : 'loss'; return t < .5 ? mix(C[k + 1], C[k + 2], t * 2) : mix(C[k + 2], C[k + 3], t * 2 - 1) }
const profitColor = e => rampAt(e.win, Math.sqrt(Math.min(1, Math.abs(e.margin) / FULL)))
function renderLegend() {
  const p = S.color === 'profit', at = i => rampAt(i >= 0, Math.abs(i) / 8)
  document.querySelector('.ramp').hidden = p; $('profitramp').hidden = $('terms').hidden = !p; renderTerms()
  $('profitramp').querySelector('i').style.background = `linear-gradient(90deg,${[-8, -6, -4, -2, -1e-9].map(i => `${at(i)} ${50 + i * 6.25}%`)},${[0, 2, 4, 6, 8].map(i => `${at(i)} ${50 + i * 6.25}%`)})`
  document.querySelectorAll('[data-color]').forEach(b => b.setAttribute('aria-pressed', b.dataset.color === S.color))
}
function theme() { for (const n of ['win1', 'win2', 'win3', 'loss1', 'loss2', 'loss3', 'lo', 'hi', 'land', 'sea', 'coast', 'ink', 'ink2', 'base', 'accent', 'card', 'plo', 'phi', 'paused']) C[n] = css('--' + n) }
function resize() { const r = cv.getBoundingClientRect(), first = !W, cx = (W / 2 - view.x) / view.k, cy = (Hh / 2 - view.y) / view.k; W = r.width; Hh = r.height; const d = devicePixelRatio || 1; cv.width = W * d; cv.height = Hh * d; if (first || atHome) home(); else { view.x = W / 2 - cx * view.k; view.y = Hh / 2 - cy * view.k; draw() } }
let queued = false
function draw() { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint() }) } }
function paint() {
  if (!landPath || !W) return
  const d = devicePixelRatio || 1, k = view.k
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = C.sea; ctx.fillRect(0, 0, W, Hh)
  const world = () => ctx.setTransform(d * k, 0, 0, d * k, d * view.x, d * view.y)
  world(); ctx.fillStyle = C.land; ctx.fill(landPath); ctx.strokeStyle = C.coast; ctx.lineWidth = .8 / k; ctx.setLineDash([]); ctx.stroke(landPath)
  ctx.setLineDash([5 / k, 4 / k]); ctx.strokeStyle = C.base; ctx.lineWidth = 1.3 / k; for (const a of approved) ctx.stroke(a.path)
  const profit = S.color === 'profit' && money, line = f => f.paused ? C.paused : profit ? economy(f).win ? C.accent : C.loss2 : counted(f) ? C.accent : C.ink2, order = [...farms].sort((a, b) => counted(a) - counted(b) || b.km2 - a.km2) // chosen farms: full colour and a solid dark outline; the others: grey, or the faint colour of their result, and dotted
  for (const f of order) {
    const w = S.wind?.farm[f.id], on = counted(f), act = f.id === S.sel || f.id === hover?.id || f.id === pointed, detail = f.id === S.sel && turb
    ctx.globalAlpha = detail ? .16 : on ? .95 : profit ? .3 : .45; ctx.fillStyle = profit ? profitColor(economy(f)) : !on ? C.base : w ? ramp(w.now / f.mw, f) : C.base; ctx.fill(f.path)
    ctx.globalAlpha = 1; ctx.setLineDash(on ? [] : [1.5 / k, 3 / k]); ctx.strokeStyle = act || on ? C.ink : line(f); ctx.lineWidth = (act ? 2.6 : 1.2) / k; ctx.stroke(f.path)
  }
  ctx.setTransform(d, 0, 0, d, 0, 0); ctx.setLineDash([])
  if (pointed) { // a ring around it, so that a small farm is found too
    const b = byId(pointed).box, r = k * Math.hypot(b[2] - b[0], b[3] - b[1]) / 2
    if (r < 70) { ctx.beginPath(); ctx.arc(view.x + k * (b[0] + b[2]) / 2, view.y + k * (b[1] + b[3]) / 2, Math.max(16, r + 8), 0, 7); ctx.lineWidth = 5; ctx.strokeStyle = C.sea; ctx.stroke(); ctx.lineWidth = 2.5; ctx.strokeStyle = C.ink; ctx.stroke() }
  }
  for (const f of farms) { // individual turbines once there is room for them
    const gap = f.spacing / 111.2 / Math.cos(f.c[1] * Math.PI / 180) * k; if (gap < 5 && f.id !== S.sel) continue
    const r = Math.max(1.4, Math.min(6, gap * .26)), own = f.id === S.sel && turb
    f.pts.forEach((p, i) => { const x = sx(p[0]), y = sy(p[1]); if (x < -9 || y < -9 || x > W + 9 || y > Hh + 9) return; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = own && profit ? profitColor(economy(f)) : own ? ramp(turb.mw[i] / (f.unit * (1 - OTHER_LOSSES)), f) : C.card; ctx.fill(); if (own) { ctx.lineWidth = hover?.t === i ? 2.5 : .8; ctx.strokeStyle = hover?.t === i ? C.ink : line(f); ctx.stroke() } })
  }
  const used = boxes().filter(Boolean), free = b => b[0] > 2 && b[2] < W - 2 && !used.some(u => b[0] < u[2] && b[2] > u[0] && b[1] < u[3] && b[3] > u[1])
  ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'
  const text = (s, x, y, font, color, halo, dot, left = 7, west) => { ctx.font = font; const tw = ctx.measureText(s).width; for (const [ox, oy] of dot ? west ? [[-tw - left, 0], [7, 0]] : [[7, 0], [-tw - left, 0]] : [[-tw / 2, 0], [-tw / 2, -14], [-tw / 2, 14]]) { const b = [x + ox - 3, y + oy - 8, x + ox + tw + 3, y + oy + 8]; if (!free(b)) continue; used.push(b); ctx.lineWidth = 3.5; ctx.strokeStyle = halo; ctx.strokeText(s, x + ox, y + oy); ctx.fillStyle = color; ctx.fillText(s, x + ox, y + oy); return true } }
  const F = '-apple-system,"Segoe UI",Roboto,sans-serif'
  const tag = f => f.name + (profit ? ' ' + signed(economy(f).margin) : ''), rest = []
  for (const f of [...farms].sort((a, b) => (b.id === S.sel) - (a.id === S.sel) || (b.id === pointed) - (a.id === pointed) || (b.id === hover?.id) - (a.id === hover?.id) || counted(b) - counted(a) || b.mw - a.mw)) {
    if (f.id === S.sel && turb) { const b = f.box; text(tag(f), view.x + k * (b[0] + b[2]) / 2, view.y + k * b[1] - 14, `600 14px ${F}`, C.ink, C.sea); continue }
    if (k > 45 || f.id === hover?.id || f.id === pointed || f.mw > 3000 || f.paused) { const b = f.box, right = view.x + k * b[2] + 4, y = view.y + k * (b[1] + b[3]) / 2; text(tag(f), right - 5, y, `600 12px ${F}`, counted(f) ? C.ink : C.ink2, C.sea, true, k * (b[2] - b[0]) + 6, f.paused) } // to the west, or Kriegers Flak's name covers its neighbours
    else if (profit) rest.push(f)
  }
  for (const f of rest) { const b = f.box; text(signed(economy(f).margin), view.x + k * (b[0] + b[2]) / 2, view.y + k * (b[1] + b[3]) / 2, `600 12px ${F}`, counted(f) ? C.ink : C.ink2, C.sea) }
  for (const [n, a, b] of CITIES) { const x = sx(a), y = sy(b); if (x < 0 || y < 0 || x > W || y > Hh) continue; if (text(n, x, y, `12px ${F}`, C.ink2, C.land, true)) { ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 7); ctx.fillStyle = C.ink2; ctx.fill() } }
}
function hit(px, py) {
  if (S.sel && turb) { const f = byId(S.sel); let best = null, bd = 14; f.pts.forEach((p, i) => { const e = Math.hypot(sx(p[0]) - px, sy(p[1]) - py); if (e < bd) { bd = e; best = i } }); if (best !== null) return { id: f.id, t: best } }
  ctx.setTransform(1, 0, 0, 1, 0, 0); const x = (px - view.x) / view.k, y = (py - view.y) / view.k
  for (const f of [...farms].sort((a, b) => counted(b) - counted(a) || a.km2 - b.km2)) if (ctx.isPointInPath(f.path, x, y)) return { id: f.id }
  let near = null, nd = 12; for (const f of farms) { const b = f.box, w = (b[2] - b[0]) * view.k, h = (b[3] - b[1]) * view.k; if (Math.max(w, h) > 24) continue; const e = Math.hypot(view.x + view.k * (b[0] + b[2]) / 2 - px, view.y + view.k * (b[1] + b[3]) / 2 - py); if (e < nd) { nd = e; near = f.id } } // small on the screen: close is enough
  if (near) return { id: near }
  for (const a of approved) if (ctx.isPointInPath(a.path, x, y)) return { ap: a.name }
  return null
}
const chosen = f => `<br>${counted(f) ? 'Vald' : 'Inte vald'}${S.click === 'tick' ? `. Klicka för att ${counted(f) ? 'ta bort' : 'ta med'}.` : ''}`
function tip(px, py) {
  const t = $('tip'); if (!hover) { t.hidden = true; return }
  if (hover.ap) t.innerHTML = `<b>${esc(hover.ap)}</b>Fick tillstånd av samma regering. Räknas inte med här.`
  else {
    const f = byId(hover.id), w = S.wind?.farm[f.id]
    if (S.color === 'profit' && money) { const e = economy(f); t.innerHTML = `<b>${esc(f.name)}: ${signed(e.margin)} öre/kWh</b>${e.win ? 'Går ihop' : 'Går inte ihop'} ${caseText()}.<br>Kostar ${nf(e.cost)}, får ${nf(e.price)} öre/kWh${chosen(f)}` }
    else if (!w) t.innerHTML = `<b>${esc(f.name)}</b>Ingen vinddata än`
    else if (hover.t !== undefined) t.innerHTML = `<b>Vindkraftverk ${hover.t + 1} av ${f.turbines}</b>${nf(turb.mw[hover.t], 1)} MW ${S.date ? 'i snitt' : 'just nu'} i ${nf(turb.v[hover.t], 1)} m/s<br>${nf(turb.today[hover.t])} MWh ${S.date ? 'under dygnet' : 'hittills i dag'}`
    else t.innerHTML = `<b>${esc(f.name)}</b>${nf(w.now)} av ${nf(f.mw)} MW ${S.date ? 'i snitt' : 'just nu'}<br>${cap(compass(w.d))} vind, ${nf(w.v, 1)} m/s${f.paused ? `<br>Hade tillstånd, pausad ${longDate(f.paused.date, MONTH)}` : ''}${chosen(f)}`
  }
  t.hidden = false; const r = t.getBoundingClientRect(); t.style.left = Math.max(6, Math.min(W - r.width - 6, px + 14)) + 'px'; t.style.top = (py + r.height + 20 > Hh ? py - r.height - 12 : py + 14) + 'px'
}
const zoomAt = (x, y, s) => { const k = Math.max(15, Math.min(6000, view.k * s)), q = k / view.k; view.x = x - (x - view.x) * q; view.y = y - (y - view.y) * q; view.k = k; setHome(false); draw() }
function mapEvents() {
  const pts = new Map(); let moved = 0
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
  cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, at(e)); if (pts.size === 1) moved = 0 })
  cv.addEventListener('pointermove', e => {
    const p = at(e), o = pts.get(e.pointerId)
    if (!o) { hover = hit(...p); cv.style.cursor = hover ? 'pointer' : 'grab'; tip(...p); draw(); return }
    if (pts.size === 1) { view.x += p[0] - o[0]; view.y += p[1] - o[1] }
    else { const q = [...pts].find(([id]) => id !== e.pointerId)[1], a = Math.hypot(o[0] - q[0], o[1] - q[1]), b = Math.hypot(p[0] - q[0], p[1] - q[1]); if (a > 5) zoomAt((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, b / a) }
    moved += Math.hypot(p[0] - o[0], p[1] - o[1]); pts.set(e.pointerId, p); if (moved > 5) { hover = null; tip(); setHome(false) } draw()
  })
  const up = e => { const p = at(e), had = pts.delete(e.pointerId); if (e.type === 'pointerup' && had && moved < 6) { const h = hit(...p); hover = h; if (S.click === 'tick' && h?.id) toggle(h.id, !S.on.has(h.id)); else if (h?.id && h.id !== S.sel) select(h.id); else if (!h && S.sel) select(null); tip(...p); draw() } }
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)
  cv.addEventListener('pointerleave', () => { if (!pts.size) { hover = null; tip(); draw() } })
  cv.addEventListener('wheel', e => { e.preventDefault(); zoomAt(...at(e), Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0022))) }, { passive: false })
  cv.addEventListener('keydown', e => { const m = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key]; if (m) { view.x += m[0]; view.y += m[1]; setHome(false); draw(); e.preventDefault() } else if (e.key === '+' || e.key === '=') zoomAt(W / 2, Hh / 2, 1.4); else if (e.key === '-') zoomAt(W / 2, Hh / 2, .7); else if (e.key === 'Escape') select(null) })
  $('zin').onclick = () => zoomAt(W / 2, Hh / 2, 1.6); $('zout').onclick = () => zoomAt(W / 2, Hh / 2, .625); $('zall').onclick = () => { select(null); home() }
}
const narrow = () => innerWidth <= 900
const placeDetail = () => { const d = $('detail'), next = document.querySelector(narrow() ? '.mode' : '.now'); if (d.nextElementSibling !== next) next.before(d) } // small screens: the farm's card sits right under the map
function select(id) { // show the farm on the map and its card next to it
  S.sel = id; turb = null; hover = null; tip(); placeDetail()
  if (id) { computeTurbines(); fit(byId(id).box, Math.min(W, Hh) * .16) }
  renderDetail(); draw()
  if (id) narrow() ? cv.scrollIntoView({ behavior: 'smooth', block: 'start' }) : document.querySelector('.panel').scrollTo({ top: 0, behavior: 'smooth' })
}
function computeTurbines() {
  const f = byId(S.sel), w = S.wind?.farm[S.sel]; if (!w) { turb = null; return }
  const today = new Float64Array(f.turbines), vs = new Float64Array(f.turbines)
  w.hrs.forEach((h, i) => { const part = Math.max(0, Math.min(1, S.wind.pos - i)); if (part) turbineWinds(f, h.v, h.d).forEach((x, j) => { today[j] += turbineMW(f, x) * part; vs[j] += x / w.hrs.length }) })
  if (S.date) turb = { v: vs, mw: [...today].map(x => x / w.hrs.length), today }
  else { const v = turbineWinds(f, w.v, w.d); turb = { v, mw: [...v].map(x => turbineMW(f, x)), today } }
}

// ---------- day picker ----------
let month = null, filled = {}
const firstDay = () => sum.days[0][0]
function renderDay() {
  // the weakest, the typical and the strongest day of the past year, one press away
  $('keydays').innerHTML = [['low', 'Minst el'], ['typical', 'Vanlig dag'], ['high', 'Mest el']].map(([k, name]) => { const x = days.days[k]; return `<button data-d="${x.date}" aria-pressed="${x.date === S.date}" title="${cap(longDate(x.date))}: ${nf(x.gwh)} GWh från parkerna"><b>${name}</b><span>${longDate(x.date, { day: 'numeric', month: 'long' })}</span></button>` }).join('')
  $('keydays').querySelectorAll('button').forEach(b => b.onclick = () => { openPicker(false); setDay(b.dataset.d) })
  const t = today(); $('daybtn').textContent = S.date ? cap(longDate(S.date)) : `Just nu, ${longDate(t, { weekday: 'long', day: 'numeric', month: 'long' })}`
  $('prev').disabled = (S.date ?? t) <= firstDay(); $('next').disabled = !S.date; $('live').hidden = !S.date
}
function renderPicker() {
  const el = $('picker'); if (el.hidden) return
  month ??= (S.date ?? today()).slice(0, 7)
  const days = sum.days.filter(d => d[0].startsWith(month) && d[0] < today()).reverse(), zi = ZONES.indexOf(S.zone) + 1, prev = shift(month + '-01', -1).slice(0, 7), next = shift(month + '-28', 5).slice(0, 7)
  el.innerHTML = `<div class="mon"><button data-m="${prev}" aria-label="Föregående månad" ${prev < firstDay().slice(0, 7) ? 'disabled' : ''}>‹</button><b>${cap(longDate(month + '-01', { month: 'long', year: 'numeric' }))}</b><button data-m="${next}" aria-label="Nästa månad" ${next > today().slice(0, 7) ? 'disabled' : ''}>›</button></div>
    <div class="zones" role="group" aria-label="Elområde för priset">${ZONES.map(z => `<button data-z="${z}" aria-pressed="${z === S.zone}">${z}</button>`).join('')}</div>
    <div class="dayhead"><span>Dag</span><span>Högsta pris, öre/kWh</span><span>Medelvind</span></div>
    <div class="days">${days.map(d => `<button data-d="${d[0]}" aria-pressed="${d[0] === S.date}"><span>${cap(longDate(d[0], { weekday: 'short', day: 'numeric', month: 'short' }))}</span><span>${d[zi] == null ? '–' : nf(d[zi])}</span><span>${d[5] == null ? '–' : nf(d[5], 1) + ' m/s'}</span></button>`).join('') || '<p class="note">Inga avslutade dagar den här månaden än.</p>'}</div>`
  el.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { month = b.dataset.m; renderPicker() })
  el.querySelectorAll('[data-z]').forEach(b => b.onclick = () => { S.zone = b.dataset.z; renderPicker(); renderPrices(); fillDays() })
  el.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { openPicker(false); setDay(b.dataset.d) })
}
function openPicker(open) { $('picker').hidden = !open; $('daybtn').setAttribute('aria-expanded', open); if (open) { month = null; renderPicker(); fillDays() } }
async function fillDays() { // days newer than the stored index, at most a month of them
  const last = shift(today(), -1); let d = sum.days.at(-1)[0]
  while (d < last) { d = shift(d, 1); sum.days.push([d, null, null, null, null, null]) }
  const zi = ZONES.indexOf(S.zone) + 1, windy = sum.days.filter(x => x[5] == null).slice(-31), priced = sum.days.filter(x => x[zi] == null).slice(-31)
  if (filled[S.zone] || !(windy.length + priced.length)) return
  filled[S.zone] = true; renderPicker()
  const jobs = priced.map(async x => { x[zi] = Math.round(Math.max(...(await get(priceUrl(x[0], ZONES[zi - 1]))).map(r => r.SEK_per_kWh * 100))) })
  if (windy.length) jobs.push((async () => { const r = await get(`${PAST}${places(refused)}&hourly=${VARS}&start_date=${windy[0][0]}&end_date=${windy.at(-1)[0]}${UNITS}`); for (const x of windy) x[5] = mean(r.flatMap(p => p.hourly.time.flatMap((t, k) => t.startsWith(x[0]) ? [(p.hourly.wind_speed_120m[k] + p.hourly.wind_speed_180m[k]) / 2] : []))) })())
  await Promise.allSettled(jobs); renderPicker()
}
function setDay(d) { S.date = d && d < today() ? d : null; history.replaceState(null, '', '#' + (S.date ?? '')); renderDay(); refresh() }
function linkedDay() { // the day in an address such as #2026-02-10, if there are figures for it
  const d = location.hash.slice(1), t = /^\d{4}-\d\d-\d\d$/.test(d) && Date.parse(d + 'T12:00Z')
  return t && new Date(t).toISOString().startsWith(d) && d >= firstDay() && d < today() ? d : null
}

// ---------- panel ----------
function renderDetail() {
  const el = $('detail'); if (!S.sel) { el.hidden = true; return }
  const f = byId(S.sel), w = S.wind?.farm[f.id], o = sum.groups.find(g => g.includes(f.id))?.filter(x => x !== f.id), t = turb ? [...turb.mw].sort((a, b) => a - b) : null
  const p1 = t && nf(t[0], 1), p2 = t && nf(t.at(-1), 1)
  el.hidden = false
  el.innerHTML = `<h2>${esc(f.name)}</h2><button class="close">Stäng</button>` + (w ? `<dl>
    <div><dt>Produktion ${S.date ? 'i snitt' : 'just nu'}</dt><dd>${nf(w.now)} MW</dd></div><div><dt>${S.date ? 'Under dygnet' : 'Hittills i dag'}</dt><dd>${nf(w.today / 1000, 1)} GWh</dd></div><div><dt>${cap(compass(w.d))} vind</dt><dd>${nf(w.v, 1)} m/s</dd></div>
    <div><dt>Per verk ${S.date ? 'i snitt' : 'just nu'}</dt><dd>${p1 === p2 ? p1 : p1 + '–' + p2} MW</dd></div><div><dt>Per verk ${S.date ? 'under dygnet' : 'hittills'}</dt><dd>${nf(w.today / f.turbines)} MWh</dd></div><div><dt>Elområde</dt><dd>${f.zone.replace('/', ' eller ')}</dd></div></dl>` : '') +
    `<p><label class="check"><input type="checkbox" ${counted(f) ? 'checked' : ''}> Räkna med parken i summan och elpriset</label></p>
    <p>${f.turbines} vindkraftverk, ${nf(f.mw)} MW${f.basis === 'assumed' ? ` (vi antar ${f.unit} MW per verk)` : ''}, på ${nf(f.km2)} km². ${f.paused ? `Tillstånd den ${longDate(f.date, DAY)}.</p>
    <p class="stopped"><b>Pausad av Vattenfall ${longDate(f.paused.date, DAY)}.</b> ${esc(f.paused.why)} <a href="${esc(f.paused.url)}">Källa</a>` : `Avslag den ${longDate(f.date, DAY)}.`}</p>
    <p>Planerad produktion: ${f.twh.map(x => nf(x, x % 1 ? 1 : 0)).filter((x, i, a) => a.indexOf(x) === i).join('–')} TWh per år. Vår modell ger ${nf(sum.year[f.id], 1)} TWh för det senaste året. <a href="${esc(f.url)}">Källa</a></p>${o ? `<p>Området överlappar ${o.map(x => esc(byId(x).name)).join(' och ')}.</p>` : ''}<div id="farmmoney"></div><p>Peka på ett vindkraftverk på kartan för att se dess egna siffror. Placeringen är ungefärlig.</p>`
  renderFarmMoney()
  el.querySelector('.close').onclick = () => { select(null); home() }
  el.querySelector('input').onchange = e => toggle(f.id, e.target.checked)
}
function renderTotals() {
  const pre = [...S.on], np = pre.filter(id => byId(id).paused).length
  showShare()
  document.querySelectorAll('[data-set]').forEach(b => b.setAttribute('aria-pressed', b.dataset.set === 'none' ? !pre.length && S.q === null : !S.pick && S.q !== null && b.dataset.set === S.pool))
  $('paused').checked = S.q === null ? np === paused.length : S.paused; $('paused').indeterminate = S.q === null && np > 0 && np < paused.length
  $('pickinfo').hidden = !S.pick; $('onlywin').checked = S.pick
  const clash = sum.groups.map(g => g.filter(x => S.on.has(x)).map(x => byId(x).name)).filter(g => g.length > 1), o = $('overlap')
  o.hidden = !clash.length; o.textContent = `Parkerna ligger i samma område och hade inte kunnat byggas fullt ut samtidigt: ${clash.map(g => g.slice(0, -1).join(', ') + ' och ' + g.at(-1)).join('; ')}.`
  const twh = pre.reduce((s, id) => s + sum.year[id], 0), use = sum.observed.loadMean * 8.76
  $('yearsum').textContent = pre.length ? `${pre.length} ${pre.length === 1 ? 'park vald. Den' : 'parker valda. De'} hade kunnat ge ${nf(twh, twh < 10 ? 1 : 0)} TWh det senaste året. Sverige använde ${nf(use)} TWh.` : 'Inga parker valda.'
  if (!S.wind || S.loaded !== S.date) return
  const w = S.wind, hrs = Array.from({ length: w.hours }, (_, k) => { const [n, s] = added(k); return n + s }), [n, s] = added(), now = n + s, mx = farms.filter(counted).reduce((a, f) => a + f.mw, 0) / 1000, r = now / sum.observed.loadMean
  $('gw').textContent = nf(now, 1); $('gwunit').textContent = S.date ? 'GW i snitt' : 'GW just nu'
  $('nowtext').textContent = mx ? `${nf(now / mx * 100)} % av parkernas kapacitet på ${nf(mx, 1)} GW. Det motsvarar ${r >= 1 ? nf(r, 1) + ' gånger' : nf(r * 100) + ' % av'} Sveriges genomsnittliga elanvändning. ${nf(soFar(hrs, w.pos))} GWh ${S.date ? 'under dygnet' : `hittills i dag. Vinddata från kl. ${w.time}`}.` : 'Välj minst en park för att se produktionen.'
  lineChart($('daychart'), { label: 'Möjlig produktion, GW', x: hrs.map((_, i) => i), series: [{ name: 'GW', y: hrs, color: 'var(--accent)', area: true }], pos: S.date ? null : w.pos, fmt: v => nf(v, 1) + ' GW' })
}
function renderPrices() {
  renderDayTable()
  $('pricehead').textContent = S.date ? 'Dygnets medelpris, med parkerna' : 'Elpriset just nu, med parkerna'
  const el = $('prices'); if (!S.price || !S.wind) return
  const t = Date.now(), [n, s] = added(), d1 = v => nf(v, Math.abs(v) < 10 ? 1 : 0)
  el.innerHTML = ZONES.map(z => {
    let a, b; if (S.date) { const p = priceSeries(z); a = mean(p.act); b = mean(p.est) } else { a = (S.price[z].find(r => r.t <= t && t < r.e) ?? S.price[z].at(-1)).p; b = newPrice(a, z, n, s, sum.coef) }
    const c = a > 0 ? Math.round((1 - b / a) * 100) : 0
    return `<button data-z="${z}" aria-pressed="${z === S.zone}"><span class="zone">${z}</span><span>${S.date ? 'Verkligt' : 'Just nu'}</span><i>${d1(a)}</i><span>Med parkerna</span><b>${d1(b)}</b><em class="${c < 1 ? 'same' : ''}">${c < 1 ? 'Ingen skillnad' : (c > 98 ? '>98' : c) + ' % lägre'}</em></button>` }).join('') + '<p>Öre per kWh</p>'
  el.querySelectorAll('button').forEach(b => b.onclick = () => { S.zone = b.dataset.z; renderPrices(); renderPicker() })
  const o = sum.observed, wild = n + o.northMean > o.northMax || s + o.southMean > o.southMax, calm = !wild && n + s > 0
  $('rangewarn').hidden = !wild; $('range').hidden = !calm // the warning comes before the prices, so that nobody reads them without it
  $('rangewarn').textContent = wild ? `Priserna här under är mycket osäkra. Parkerna ger ${nf(n + s, 1)} GW extra, och Sverige har som mest haft ${nf(o.totalMax)} GW vindkraft samtidigt det senaste året. Läs priset som ”mycket lågt”, inte som en exakt siffra. Välj en mindre del av parkerna för en säkrare siffra.` : ''
  $('range').textContent = calm ? 'Inom den mängd vindkraft som Sverige redan har haft. Uppskattningen bygger därför på uppmätta priser.' : ''
  const A = priceSeries(S.zone)
  lineChart($('pricechart'), { label: `${S.zone}, öre/kWh`, x: A.x, series: [{ name: 'Verkligt', y: A.act, color: 'var(--ink)' }, { name: 'Med parkerna', y: A.est, color: 'var(--accent)' }], pos: S.date ? null : S.wind.pos, step: true, fmt: v => d1(v) + ' öre' })
  const avg = (a, k) => mean(a.filter((_, i) => A.hour[i] === k))
  $('hours').innerHTML = `<thead><tr><th>Timme</th><th>Produktion, GW</th><th>${S.zone} verkligt, öre</th><th>Med parkerna, öre</th></tr></thead><tbody>${Array.from({ length: S.wind.hours }, (_, k) => `<tr><td>${String(k).padStart(2, '0')}–${String(k + 1).padStart(2, '0')}</td><td>${nf(added(k)[0] + added(k)[1], 1)}</td><td>${nf(avg(A.act, k), 1)}</td><td>${nf(avg(A.est, k), 1)}</td></tr>`).join('')}</tbody>`
}
function priceTable(el, at, f) { // at(list): mean price per area if these farms had existed
  const pick = [...new Set([10, 50, S.q ?? 100, 100])].sort((a, b) => a - b), row = (name, o, b) => `<tr><td>${b ? '<b>' : ''}${name}${b ? '</b>' : ''}</td>${ZONES.map(z => `<td>${b ? '<b>' : ''}${f(o[z])}${b ? '</b>' : ''}</td>`).join('')}</tr>`
  el.innerHTML = `<thead><tr><th>öre/kWh</th>${ZONES.map(z => `<th>${z}</th>`).join('')}</tr></thead><tbody>${row('Verkligt', at([]))}${pick.map(q => row(S.pick ? `Lönsamma av ${q} %` : `Om ${q} % byggs`, at(built(q)), q === S.q)).join('')}${S.q === null && S.on.size ? row('Ditt urval', at(farms.filter(counted)), true) : ''}</tbody>`
}
const renderYear = () => priceTable($('year'), yearPrices, v => nf(v * sum.rate / 10))
function renderDayTable() { // the whole chosen day, or the whole of today with the wind forecast for the hours left
  const ok = S.price && S.wind; $('daybox').hidden = !ok; if (!ok) return
  $('dayhead').textContent = S.date ? `Medelpris ${longDate(S.date)}` : 'Medelpris i dag, hela dygnet'
  priceTable($('daytable'), list => Object.fromEntries(ZONES.map(z => [z, mean(priceSeries(z, list).est)])), v => nf(v, Math.abs(v) < 10 ? 1 : 0))
}
// ---------- profit with and without the support that new nuclear power gets ----------
let money = null // the farms that are judged together, the past year's prices with them, and what each farm is paid
const priceOf = list => yearSeries(year, list, 1, sum.coef), made = new Map()
function priceWith(list) { // these farms built at the same time. A farm that is not one of them is judged as if it were added.
  const key = list.map(f => f.id).sort().join(); if (made.size > 60) made.clear()
  if (!made.has(key)) { const joint = priceOf(list); made.set(key, { list, joint, prices: f => list.includes(f) ? joint : priceOf([...list, f]), pay: {} }) }
  return made.get(key)
}
const payAlone = {} // what each farm is paid when it is built in full and no other is
const oneByOne = list => ({ list, prices: f => priceOf([f]), pay: payAlone }), judged = list => S.alone ? oneByOne(list) : priceWith(list)
const pool = () => [...PRESET[S.pool](), ...(S.paused ? paused : [])], best = (q, support = S) => mostProfitable(pool(), q / 100, f => economy(f, support, oneByOne([])).margin)
const winners = m => m.list.filter(f => economy(f, S, m).win), built = q => S.pick ? winners(judged(best(q))) : best(q) // S.pick: judged among all that are built, or one by one if S.alone
function judge() {
  money = judged(S.q === null ? farms.filter(counted) : best(S.q))
  if (S.q !== null) S.on = new Set((S.pick ? winners(money) : money.list).map(f => f.id))
}
function renderPick() { // said under the choice to count only the farms that break even
  if (!S.pick) return
  const won = winners(money), n = won.length, these = n === 1 ? 'den park' : `de ${n} parker`
  if (!n) { const best = money.list.map(f => ({ f, e: economy(f) })).sort((a, b) => b.e.margin - a.e.margin)[0]; $('pickinfo').textContent = `Ingen park går ihop ${aidText()}, så ingen räknas med.${best ? ` Närmast är ${best.f.name}, som saknar ${nf(-best.e.margin)} öre/kWh.` : ''}`; return }
  const only = priceWith(won), still = won.filter(f => economy(f, S, only).win).length // with only the chosen ones built, the electricity price is another
  // Why fewer break even at that price. The nuclear guarantee pays the strike price less the gap between the year's average and the farm's own price: fewer farms give a higher price but a wider gap in öre, and farms built together widen it by lowering the price in the hours they all sell.
  // The minimum price only fills up the cheap hours, so farms built together lose what they earned in the dear ones.
  const few = still ? 'bara ' + still : 'ingen', average = 'Garantin räknas på årets medelpris, men parkerna säljer mest när det blåser, och då är elen billigare än medelpriset.', higher = S.aid === 1 && won.every(f => only.pay[f.id].avg >= money.pay[f.id].avg)
  const fewer = higher ? ` Byggs bara de blir elpriset högre. Ändå går ${few} av dem ihop. ${average} Den skillnaden blir då större i öre, så parkerna får mindre betalt.` : ` Byggs bara de blir elpriset ett annat, och då går ${still || 'ingen'} av dem ihop.`
  const why = S.aid === 1 ? ` ${average} Den skillnaden blir större när parkerna sänker priset samtidigt, så de får mindre betalt.` : S.aid === 2 ? ' Minimipriset skyddar mot låga priser, men parkerna tjänar också på timmar med högre pris. De timmarna blir färre när parkerna producerar samtidigt.' : ''
  const joint = ` Byggs de samtidigt blir elpriset lägre, och då går ${why ? few : still || 'ingen'} av dem ihop.${why}`
  $('pickinfo').textContent = `Nu räknas bara ${these} som går ihop${S.alone ? ' var för sig' : ''} ${aidText()}.` + (still === n || n === 1 ? '' : S.alone ? joint : still < n ? fewer : '')
}
const economy = (f, support = S, m = money) => farmEconomy(f, { ...(m.pay[f.id] ??= income(f, year, m.prices(f), sum.rate)), twh: sum.year[f.id] }, support)
const signed = (v, d = 0) => { const r = +v.toFixed(d); return (r > 0 ? '+' : r < 0 ? '−' : '±') + nf(Math.abs(r), d) }
const bn = v => nf(v, v < 10 ? 1 : 0) + ' miljarder kronor', base = s => s.floating > .95 ? 'flytande' : s.floating > .05 ? `${nf(s.floating * 100)} % flytande` : 'bottenfast'
const aidText = () => S.aid ? `med ${S.aid === 2 ? 'minimipris' : 'kärnkraftens villkor'}${S.cables ? ' och betalda kablar' : ''}` : S.cables ? 'om staten betalar kablarna' : 'utan stöd'
const renderTerms = () => { $('terms').innerHTML = `Färgen visar varje parks resultat ${caseText()}. <a href="#simulering" data-to="simulering">Ändra stödet</a>` } // on the map, the terms are said and changed in one place
const caseText = () => aidText() + (!S.alone ? '' : S.cables && !S.aid ? ' och den byggs ensam' : ', om den byggs ensam')
function renderMoney() {
  renderPick()
  const on = money.list, all = on.map(f => ({ f, e: economy(f) })).sort((a, b) => b.e.margin - a.e.margin), wins = all.filter(x => x.e.win), tot = k => all.reduce((s, x) => s + x.e[k], 0), N = nuclearEconomy(S.aid)
  document.querySelectorAll('[name=aid]').forEach(r => r.checked = +r.value === S.aid); $('cables').checked = S.cables
  renderTerms()
  document.querySelectorAll('[data-alone]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.alone === +S.alone)); $('alonenote').hidden = !S.alone
  const n = on.length, these = n === 1 ? 'den park' : `de ${n} parker` // which farms the result counts: the ones that are built, not all of them
  $('basis').innerHTML = `${!n ? 'Inga parker är valda.' : S.q === null ? `Räknat på ${these} som du har valt.` : S.q === 100 ? `Räknat på alla ${n} parker i urvalet.` : `Räknat på ${these} som byggs: ${S.q} % av ${pool().length}, de mest lönsamma först.`} <a href="#urval" data-to="urval">Ändra urvalet</a>`
  $('wins').textContent = n ? wins.length : '–'; $('winsunit').textContent = n ? `av ${n} ${n === 1 ? 'park' : 'parker'} som byggs går ihop${S.alone ? ', var för sig' : ''}` : 'inga parker att räkna på'
  const state = tot('state'), grid = tot('grid'), parts = []
  if (S.aid) parts.push(state >= 0 ? `${S.aid === 2 ? 'minimipriset' : 'garantin'} kostar ${bn(state)} per år` : `garantin ger ${bn(-state)} per år`, `lånen blir ${bn(tot('loan'))}`)
  if (S.cables) parts.push(`kablarna kostar ${bn(grid)} en gång`)
  const said = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' och ' + parts.at(-1) : parts[0]
  $('statecost').innerHTML = !on.length ? 'Välj minst en park.' : said ? S.alone ? 'Parkerna räknas var för sig, så statens kostnad går inte att lägga ihop.' : `<b>För staten:</b> ${said}. Det gäller när ${on.length === 1 ? 'parken' : on.length === 2 ? 'båda parkerna' : `alla ${on.length} parkerna`} byggs.` : 'Utan stöd betalar staten ingenting. Parkerna får bara marknadspriset.'
  $('combos').innerHTML = `<thead><tr><th>Stöd</th><th>Går ihop</th><th>Garantin per år</th><th>Kablar</th></tr></thead><tbody>${[['Inget stöd', 0, false], ['Bara kablarna', 0, true], ['Som kärnkraft', 1, false], ['Som kärnkraft, och kablarna', 1, true], ['Minimipris', 2, false], ['Minimipris, och kablarna', 2, true]].map(([name, aid, cables]) => {
    const sup = { aid, cables }, m = S.q === null ? money : judged(best(S.q, sup)), r = m.list.map(f => economy(f, sup, m)), sum = k => r.reduce((s, e) => s + e[k], 0), b = aid === S.aid && cables === S.cables ? ['<b>', '</b>'] : ['', '']
    return `<tr>${[name, `${r.filter(e => e.win).length} av ${on.length}`, aid && !S.alone ? nf(sum('state')) + ' mdr kr' : '–', cables && !S.alone ? nf(sum('grid')) + ' mdr kr' : '–'].map(x => `<td>${b[0]}${x}${b[1]}</td>`).join('')}</tr>` }).join('')}</tbody>`
  const row = (name, sub, e) => `<td>${name}<span class="sub">${sub}</span></td><td>${nf(e.cost)}</td><td>${nf(e.price)}</td><td><b>${signed(e.margin)}</b><i class="sw" style="background:${profitColor(e)}"></i></td>`, head = t => `<tr class="split"><th colspan="4" scope="rowgroup">${t}</th></tr>`
  const part = (t, a) => a.length ? `<tbody>${head(t)}${a.map(({ f, e }) => `<tr>${row(`<button class="name" data-id="${f.id}">${esc(f.name)}</button>`, `${base(seaOf(f))}, ${nf(f.sea.km)} km till land`, e)}</tr>`).join('')}</tbody>` : ''
  $('profit').innerHTML = `<thead><tr><th>öre/kWh</th><th>Kostar</th><th>Får</th><th>Resultat</th></tr></thead>${part('Går ihop', wins)}${part('Går inte ihop', all.filter(x => !x.e.win))}<tbody>${head('Jämförelse')}<tr>${row('Ny kärnkraft', `regeringens exempel, ${['utan stöd', 'med stöd', 'med sitt eget stöd'][S.aid]}`, N)}</tr></tbody>`
  $('profit').querySelectorAll('[data-id]').forEach(b => b.onclick = () => { select(b.dataset.id) })
  renderWhy(all)
  renderFarmMoney()
}
// With support, how a farm's price comes about: what it sells its power for, and what the state adds or takes. The parts are rounded so that they add up.
function priceParts(f, who) {
  if (!S.aid) return ''
  const e = economy(f), { avg, got } = money.pay[f.id], sold = Math.round(got), top = Math.round(e.price) - sold, goal = SUPPORT.strike, start = `${who} säljer sin el för ${nf(sold)} öre/kWh i snitt.`, mean = `Medelpriset över året i ${f.zone.replace('/', ' och ')} blir ${nf(avg)} öre`
  if (S.aid === 2) return `${start} Staten fyller på de timmar då elen kostar under ${goal} öre, i snitt med ${nf(top)} öre. Parken får ${nf(e.price)} öre.`
  return top >= 0 ? `${start} ${mean}, så staten lägger till ${nf(top)} öre. Parken får ${nf(e.price)} öre.` : `${start} ${mean}. Det är över ${goal} öre, så parken betalar ${nf(-top)} öre till staten och får ${nf(e.price)} öre.`
}
function renderWhy(all) { // above the farms' table: why the price they get is not the guaranteed one
  const p = $('why'), goal = SUPPORT.strike; p.hidden = !S.aid || !all.length; if (p.hidden) return
  const ex = `Exempel: ${priceParts(all[0].f, esc(all[0].f.name))}`
  p.innerHTML = S.aid === 2 ? `<b>Så räknas minimipriset.</b> Staten fyller på varje timme som elen kostar under ${goal} öre. De timmar elen är dyrare behåller parken hela priset, så snittet blir över ${goal} öre. ${ex}`
    : `<b>${all.every(x => Math.round(x.e.price) < goal) ? `Därför får parkerna inte ${goal} öre.` : 'Så räknas garantin.'}</b> Garantin betalar skillnaden mellan ${goal} öre och elens medelpris över året, inte det som parken själv säljer för. När det blåser är elen billigare än medelpriset, så en vindkraftpark hamnar under ${goal} öre. Kärnkraft producerar jämnt och hamnar på ${goal}. ${ex}`
}
function renderFarmMoney() { // the chosen farm's own sums
  const el = $('farmmoney'); if (!el || !money || !S.sel) return
  const f = byId(S.sel), e = economy(f), s = seaOf(f), pc = v => v === null ? 'pengarna kommer inte tillbaka' : nf(v * 100, 1) + ' % per år'
  el.innerHTML = `<h3>Hade den gått ihop ${caseText()}?</h3><dl><div><dt>Kostar</dt><dd>${nf(e.cost)} öre/kWh</dd></div><div><dt>Får</dt><dd>${nf(e.price)} öre/kWh</dd></div><div><dt>Resultat</dt><dd>${signed(e.year, 1)} mdr kr/år</dd></div></dl>
    <p>${e.win ? 'Ja, enligt beräkningen.' : 'Nej, enligt beräkningen.'} ${priceParts(f, 'Parken')} Att bygga kostar ungefär ${bn(e.invest)}, varav ${nf(e.grid)} för anslutningen${S.cables ? ', som staten betalar här' : ''}. Havet är ${nf(s.mean)} meter djupt i snitt, och ${s.floating > .95 ? 'verken måste flyta' : s.floating > .05 ? `${nf(s.floating * 100)} % av verken måste flyta` : 'verken kan stå på botten'}. Avkastning på hela bygget: ${pc(e.project)}${S.aid ? `, för ägarna efter lånen: ${pc(e.owners)}` : ''}. <a href="#simulering" data-to="simulering">Ändra stödet</a></p>`
}
function renderFarms() {
  const rows = [...farms].sort((a, b) => S.wind ? S.wind.farm[b.id].now - S.wind.farm[a.id].now : b.mw - a.mw)
  const tr = f => { const w = S.wind?.farm[f.id]; return `<tr data-id="${f.id}" class="${f.paused ? 'paused ' : ''}${counted(f) ? '' : 'off'}"><td><div class="fcell"><input type="checkbox" ${counted(f) ? 'checked' : ''} aria-label="Räkna med ${esc(f.name)}"><div><button class="name">${esc(f.name)}</button><span class="sub">${f.zone}, ${f.turbines} verk${sum.groups.some(g => g.includes(f.id)) ? ', överlappar' : ''}${f.paused ? `, pausad ${longDate(f.paused.date, MONTH)}` : ''}</span></div></div></td><td>${w ? nf(w.v, 1) + ' m/s' : '–'}</td><td>${w ? nf(w.now) : '–'}<span class="meter"><i style="width:${w ? w.now / f.mw * 100 : 0}%"></i></span></td><td>${w ? nf(w.today / 1000, 1) : '–'}</td></tr>` }
  $('farms').innerHTML = `<thead><tr><th>Räkna med</th><th>Vind</th><th>${S.date ? 'MW i snitt' : 'MW nu'}</th><th>${S.date ? 'GWh' : 'GWh i dag'}</th></tr></thead><tbody>${rows.filter(f => !f.paused).map(tr).join('')}</tbody><tbody><tr class="split"><th colspan="4" scope="rowgroup"><i class="k paused"></i>Hade tillstånd, men pausades</th></tr>${rows.filter(f => f.paused).map(tr).join('')}</tbody>`
  $('farms').querySelectorAll('tr[data-id]').forEach(r => {
    r.querySelector('.name').onclick = () => { select(r.dataset.id) }
    r.querySelector('input').onchange = e => toggle(r.dataset.id, e.target.checked)
  })
}
function recount() { // after a change in which farms count, how much is built or the support; the farm table is updated in place so focus stays put
  judge()
  $('farms').querySelectorAll('tr[data-id]').forEach(r => { const on = S.on.has(r.dataset.id); r.classList.toggle('off', !on); r.querySelector('input').checked = on })
  renderTotals(); renderPrices(); renderYear(); renderMoney(); if (S.sel) $('detail').querySelector('input').checked = S.on.has(S.sel); draw()
}
function toggle(id, on) { // by hand; if that gives one of the usual shares, it is shown as that
  S.pick = false; on ? S.on.add(id) : S.on.delete(id); if (paused.every(counted)) S.paused = true
  S.q = [100, 50, 10].find(q => { const b = best(q); return b.length === S.on.size && b.every(counted) }) ?? null; recount()
}
function showShare() { // which farms the share stands for, said under its buttons
  const n = S.on.size, all = pool().length, one = n === 1, wins = money.list.some(f => economy(f).win), names = farms.filter(counted).map(f => esc(f.name)), p = document.querySelector('.which')
  document.querySelectorAll('[data-q]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.q === S.q))
  p.hidden = !S.pick && (!n || S.q === 100)
  p.innerHTML = S.pick ? `Just nu räknas bara ${n ? `${one ? 'den park' : `de ${n} parker`} som går ihop ${aidText()}` : `parker som går ihop ${aidText()}, och det gör ingen`}. Det är valt under <a href="#simulering" data-to="simulering">Räkna själv</a>.`
    : S.q === null ? `Ditt eget urval: ${n} ${one ? 'park' : 'parker'}.` : `${S.q} % är ${wins ? `${one ? 'den mest lönsamma parken' : `de ${n} mest lönsamma parkerna`} av ${all}` : `${one ? 'den' : `de ${n}`} av ${all} parker som är närmast att gå ihop`} ${aidText()}${n < 5 ? ': ' + (one ? names[0] : names.slice(0, -1).join(', ') + ' och ' + names.at(-1)) : ''}. ${one ? 'Den är ikryssad' : 'De är ikryssade'} i <a href="#parker" data-to="parker">listan längre ned</a>.`
}
const PRESET = { distinct: () => refused.filter(f => !sum.overlap[f.id]), all: () => refused, none: () => [] }
const usePreset = k => { S.pick = false; if (k === 'none') { S.q = null; S.paused = false; S.on = new Set() } else { S.pool = k; S.q = 100 } } // the paused farms have a switch of their own
const renderAll = () => { renderDay(); renderTotals(); renderPrices(); renderYear(); renderFarms(); if (S.sel) { computeTurbines(); renderDetail() } draw() }

function lineChart(el, o) {
  const w = Math.max(260, el.clientWidth), h = 150, L = 34, R = 8, T = 22, B = 20, n = o.x.length, end = 24
  const hi = Math.max(1, o.max ?? 0, ...o.series.flatMap(s => s.y)), lo = Math.min(0, ...o.series.flatMap(s => s.y)), raw = (hi - lo) / 3, m = 10 ** Math.floor(Math.log10(raw)), stp = [1, 2, 5, 10].map(a => a * m).find(a => a >= raw), top = Math.ceil(hi / stp) * stp, bot = Math.floor(lo / stp) * stp
  const x = v => L + (w - L - R) * v / end, y = v => T + (h - T - B) * (1 - (v - bot) / (top - bot)), ticks = []; for (let v = bot; v <= top + 1e-9; v += stp) ticks.push(v)
  const line = s => s.y.map((v, i) => o.step ? `${i ? 'H' : 'M'}${x(o.x[i]).toFixed(1)}${i ? 'V' : ' '}${y(v).toFixed(1)}` + (i === n - 1 ? `H${x(end)}` : '') : `${i ? 'L' : 'M'}${x(o.x[i]).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const legend = o.series.length > 1 ? o.series.map((s, i) => `<g transform="translate(${w - R - (i ? 100 : 178)},8)"><line x2="14" stroke="${s.color}" stroke-width="2.5"/><text x="19" y="4">${s.name}</text></g>`).join('') : ''
  el.innerHTML = `<svg height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${o.label}"><text class="dl" y="12">${o.label}</text>${legend}${ticks.map(v => `<line x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${nf(v, stp < 1 ? 1 : 0)}</text>`).join('')}${[0, 6, 12, 18, 24].map(v => `<text x="${x(v)}" y="${h - 4}" text-anchor="${v === 24 ? 'end' : 'middle'}">${String(v).padStart(2, '0')}</text>`).join('')}
  ${o.series.map(s => (s.area ? `<path d="${line(s)}L${x(o.x[n - 1])} ${y(0)}L${x(0)} ${y(0)}Z" fill="${s.color}" opacity=".12"/>` : '') + `<path d="${line(s)}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round"/>`).join('')}
  ${o.pos === null ? '' : `<line x1="${x(o.pos)}" x2="${x(o.pos)}" y1="${T}" y2="${h - B}" stroke="var(--ink)" stroke-dasharray="2 3"/><text x="${x(o.pos) + (o.pos > 20 ? -4 : 4)}" y="${T + 9}" text-anchor="${o.pos > 20 ? 'end' : 'start'}">nu</text>`}
  <g class="cross" visibility="hidden"><line y1="${T}" y2="${h - B}" stroke="var(--ink2)"/>${o.series.map(s => `<circle r="4" fill="${s.color}" stroke="var(--bg)" stroke-width="2"/>`).join('')}</g></svg><div class="tip" hidden></div>`
  const svg = el.firstChild, cross = svg.querySelector('.cross'), tp = el.lastChild
  svg.onpointermove = e => { const r = svg.getBoundingClientRect(), v = (e.clientX - r.left - L) / (w - L - R) * end; let i = 0; o.x.forEach((a, j) => { if (o.step ? a <= v : Math.abs(a - v) < Math.abs(o.x[i] - v)) i = j }); const px = x(o.x[i]); cross.setAttribute('visibility', 'visible'); cross.firstChild.setAttribute('x1', px); cross.firstChild.setAttribute('x2', px); cross.querySelectorAll('circle').forEach((c, j) => { c.setAttribute('cx', px); c.setAttribute('cy', y(o.series[j].y[i])) })
    const hh = Math.floor(o.x[i]), mm = Math.round((o.x[i] - hh) * 60); tp.innerHTML = `<b>${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}</b>${o.series.map(s => (o.series.length > 1 ? s.name + ': ' : '') + o.fmt(s.y[i])).join('<br>')}`; tp.hidden = false; const tw = tp.offsetWidth; tp.style.left = (px + tw + 14 > w ? px - tw - 10 : px + 10) + 'px'; tp.style.top = T + 'px' }
  svg.onpointerleave = () => { cross.setAttribute('visibility', 'hidden'); tp.hidden = true }
}

// ---------- start ----------
async function refresh() {
  const me = ++job, date = S.date
  if (S.loaded !== date) { // another day: no figures from the old one under the new date
    $('app').classList.add('loading'); $('error').hidden = true; $('gw').textContent = '–'; $('nowtext').textContent = 'Hämtar vind och elpriser…'
  }
  const retry = () => { if (me !== job) return false; if (S.loaded !== date) $('nowtext').textContent = 'Det tar längre tid än vanligt. Vi försöker igen …'; return true } // a service that fails gets two more tries before the error is shown
  const r = await Promise.allSettled([loadWind(date, retry), loadPrices(date ?? today(), retry)])
  if (me !== job) return // another day was chosen meanwhile
  r.forEach(x => x.reason && console.error(x.reason))
  const bad = r.map((x, i) => x.status === 'rejected' && ['vinddata', 'elpriser'][i]).filter(Boolean), e = $('error')
  S.wind = r[0].value ?? (S.loaded === date ? S.wind : null); S.price = r[1].value ?? (S.loaded === date ? S.price : null); S.loaded = date; $('app').classList.remove('loading')
  e.hidden = !bad.length
  if (bad.length) { e.innerHTML = `Det gick inte att hämta ${bad.join(' och ')}.<button>Försök igen</button>`; e.querySelector('button').onclick = ev => { ev.target.disabled = true; ev.target.textContent = 'Hämtar …'; refresh() } }
  if (!S.wind) { turb = null; $('gw').textContent = '–'; $('nowtext').textContent = 'Utan vinddata går det inte att räkna ut något.'; $('daychart').innerHTML = '' }
  if (!S.price || !S.wind) { $('prices').innerHTML = '<p class="note">Elpriset kan inte visas just nu.</p>'; $('pricechart').innerHTML = $('hours').innerHTML = $('range').textContent = ''; $('rangewarn').hidden = true }
  renderAll()
}
let stopPage = null
function route() {
  const page = ['metod', 'havsvind'].find(p => location.hash === '#' + p), o = { farms, sum, days, land, nf, esc, css, longDate, lineChart, powerShare, losses: OTHER_LOSSES, newPrice }
  stopPage?.(); stopPage = null; $('app').hidden = !!page; $('metod').hidden = page !== 'metod'; $('havsvind').hidden = page !== 'havsvind'
  if (!page) return
  const el = $(page); el.innerHTML = (page === 'metod' ? methodPage : windPage)(o); if (page === 'havsvind') stopPage = startWindPage(el, o)
  scrollTo(0, 0); el.querySelector('h1').focus({ preventScroll: true })
}
const [a, l, s, y, d] = await Promise.all(['farms', 'land', 'summary', 'year', 'days'].map(n => get(`data/${n}.json`)))
farms = a.farms; refused = farms.filter(f => !f.paused); paused = farms.filter(f => f.paused); approved = a.approved; land = l; sum = s; year = unpackYear(y); days = d
farms.forEach(f => { f.path = path(f.rings); f.box = box(f.rings.flat()) }); approved.forEach(p => p.path = path(p.rings)); landPath = path(land.flatMap(c => c.rings))
usePreset('distinct'); judge(); theme(); renderLegend(); mapEvents(); new ResizeObserver(resize).observe(cv)
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { theme(); renderLegend(); renderMoney(); draw() })
document.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { S.q = +b.dataset.q; recount() })
document.querySelectorAll('[data-set]').forEach(b => b.onclick = () => { usePreset(b.dataset.set); recount() })
$('paused').onchange = e => { S.paused = e.target.checked; if (S.q === null) paused.forEach(f => e.target.checked ? S.on.add(f.id) : S.on.delete(f.id)); recount() }
const setColor = c => { S.color = c; renderLegend(); tip(); draw() }
document.querySelectorAll('[name=aid]').forEach(r => r.onchange = () => { S.aid = +r.value; recount() }); $('cables').onchange = e => { S.cables = e.target.checked; recount() }
document.querySelectorAll('[data-color]').forEach(b => b.onclick = () => setColor(b.dataset.color))
$('onlywin').onchange = e => { S.pick = e.target.checked; if (S.pick) { S.q ??= 100; setColor('profit') } recount() } // only the farms that break even, on the terms chosen
document.querySelectorAll('[data-alone]').forEach(b => b.onclick = () => { S.alone = b.dataset.alone === '1'; recount() })
// A farm's row in a list under the mouse or the keyboard: the map shows which one it is
const point = id => { if (id !== pointed) { pointed = id; draw() } }, rowId = e => { const r = e.target.closest?.('tr'); return r?.dataset.id ?? r?.querySelector('[data-id]')?.dataset.id ?? null }
for (const t of [$('farms'), $('profit')]) {
  t.addEventListener('pointerover', e => { if (e.pointerType !== 'touch') point(rowId(e)) }); t.addEventListener('pointerleave', () => point(null))
  t.addEventListener('focusin', e => point(rowId(e))); t.addEventListener('focusout', () => point(null))
}
addEventListener('click', e => { const a = e.target.closest?.('a[data-to]'); if (!a) return; const to = $(a.dataset.to); e.preventDefault(); if (to.tagName === 'DETAILS') to.open = true; to.scrollIntoView({ behavior: 'smooth' }) }) // links within the page
const fitted = new ResizeObserver(() => { if (W) atHome ? home() : draw() }); document.querySelectorAll('.mode,.legend').forEach(el => fitted.observe(el)) // a box on the map changed size
const setClick = c => { S.click = c; document.querySelectorAll('[data-click]').forEach(b => b.setAttribute('aria-pressed', b.dataset.click === c)) }
document.querySelectorAll('[data-click]').forEach(b => b.onclick = () => setClick(b.dataset.click)); setClick('show')
$('daybtn').onclick = () => openPicker($('picker').hidden); $('live').onclick = () => setDay(null)
$('prev').onclick = () => setDay(shift(S.date ?? today(), -1)); $('next').onclick = () => setDay(shift(S.date, 1))
let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { placeDetail(); renderTotals(); renderPrices() }, 150) })
addEventListener('hashchange', () => {
  route(); if ($('app').hidden) return
  renderAll(); const d = linkedDay(); if (!d) return
  if (d !== S.date) setDay(d)
  document.querySelector('.panel').scrollTop = 0; scrollTo(0, 0); if (innerWidth <= 900) $('daybtn').scrollIntoView(); $('daybtn').focus({ preventScroll: true })
})
route(); S.date = linkedDay()
renderDay(); renderTotals(); renderYear(); renderMoney(); renderFarms(); await refresh(); setInterval(() => { if (!S.date) refresh() }, 15 * 60e3)
