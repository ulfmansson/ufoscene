// Physics + price model. Shared by the website and the offline scripts.

// Power curve of the IEA 15 MW reference turbine, as a share of rated power.
const CURVE = [[3, .0047], [4, .034], [5, .096], [6, .176], [7, .283], [8, .424], [9, .604], [10, .829], [10.59, 1], [25, 1]]
export const CUT_IN = 3, RATED = 10.59, CUT_OUT = 25
export const OTHER_LOSSES = 0.11 // cables, downtime, electrical; set so the model matches real Danish farms (scripts/validate-danish.mjs)
const WAKE_K = 0.05 // Jensen wake decay offshore

export function powerShare(v) {
  if (!(v >= CUT_IN) || v > CUT_OUT) return 0
  for (let i = 1; i < CURVE.length; i++) {
    if (v <= CURVE[i][0]) {
      const [a, pa] = CURVE[i - 1], [b, pb] = CURVE[i]
      return pa + (pb - pa) * (v - a) / (b - a)
    }
  }
  return 1
}
const thrust = v => v < CUT_IN || v > CUT_OUT ? 0 : v <= RATED ? 0.8 : Math.max(0.05, 0.8 * (RATED / v) ** 3)
export const rotor = unitMW => 240 * Math.sqrt(unitMW / 15) // m, same power per swept area as 15 MW / 240 m

function local(farm) {
  if (farm._xy) return farm._xy
  const k = 111195, c = Math.cos(farm.c[1] * Math.PI / 180)
  return farm._xy = farm.pts.map(([lon, lat]) => [(lon - farm.c[0]) * k * c, (lat - farm.c[1]) * k])
}

// Wind speed at every turbine after shading from the turbines upwind of it (Jensen model).
export function turbineWinds(farm, v, dirFrom) {
  const xy = local(farm), D = rotor(farm.unit), r0 = D / 2, a = dirFrom * Math.PI / 180
  const ux = -Math.sin(a), uy = -Math.cos(a) // direction the wind blows towards
  const p = xy.map(([x, y], i) => ({ i, s: x * ux + y * uy, t: -x * uy + y * ux })).sort((m, n) => m.s - n.s)
  const out = new Float64Array(p.length)
  for (let j = 0; j < p.length; j++) {
    let d2 = 0
    for (let i = 0; i < j; i++) {
      const dx = p[j].s - p[i].s
      if (dx < D) continue
      const rw = r0 + WAKE_K * dx, dy = Math.abs(p[j].t - p[i].t)
      if (dy >= rw + r0) continue
      const overlap = dy <= rw - r0 ? 1 : (rw + r0 - dy) / D
      const def = (1 - Math.sqrt(1 - thrust(out[p[i].i]))) * (r0 / rw) ** 2 * overlap
      d2 += def * def
    }
    out[p[j].i] = v * (1 - Math.min(0.6, Math.sqrt(d2)))
  }
  return out
}
export const turbineMW = (farm, v) => farm.unit * powerShare(v) * (1 - OTHER_LOSSES)

// Farm output via a small speed x direction table, so a whole day is instant.
export const SPEEDS = Array.from({ length: 34 }, (_, i) => 3 + i * .5), DIRS = 24
export function farmTable(farm) {
  if (farm._tab) return farm._tab
  return farm._tab = Array.from({ length: DIRS }, (_, d) => SPEEDS.map(v => {
    let s = 0
    for (const w of turbineWinds(farm, v, d * 360 / DIRS + 3)) s += powerShare(w)
    return s / farm.turbines
  }))
}
export function farmMW(farm, v, dir) {
  if (!(v >= CUT_IN) || v > CUT_OUT) return 0
  const t = farmTable(farm), dd = (((dir - 3) % 360) + 360) % 360 / (360 / DIRS), d0 = Math.floor(dd) % DIRS, d1 = (d0 + 1) % DIRS, fd = dd - Math.floor(dd)
  const s = Math.min(SPEEDS.length - 1.001, (v - 3) / .5), s0 = Math.floor(s), fs = s - s0
  const at = d => t[d][s0] * (1 - fs) + t[d][s0 + 1] * fs
  return (at(d0) * (1 - fd) + at(d1) * fd) * farm.mw * (1 - OTHER_LOSSES)
}

// year.json: n steps of three hours, output per farm as a share of capacity (0-250) and price per area (0.1 EUR/MWh), packed as base64.
export function unpackYear(y) {
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), o = { n: y.n, cf: {}, price: {} }
  for (const k in y.cf) o.cf[k] = bytes(y.cf[k]); for (const z in y.price) o.price[z] = new Int16Array(bytes(y.price[z]).buffer)
  return o
}
// The past year's prices per area, EUR/MWh, if a share q of these farms had existed.
export function yearSeries(year, farms, q, coef) {
  const out = {}; for (const z in year.price) out[z] = new Float64Array(year.n)
  for (let i = 0; i < year.n; i++) {
    let n = 0, s = 0; if (q) for (const f of farms) { const x = year.cf[f.id][i] * f.mw / 250000 * q; f.group === 'N' ? n += x : s += x }
    for (const z in out) out[z][i] = newPrice(year.price[z][i] / 10, z, n, s, coef)
  }
  return out
}

// Price: each extra GW lowers the price by a measured percentage (see scripts/fit-price.py).
// north = farms feeding SE1/SE2, south = farms feeding SE3/SE4. Negative prices are left alone.
export function newPrice(price, zone, gwNorth, gwSouth, coef) {
  if (price <= 0) return price
  const c = coef[zone]
  return price * Math.exp(c.north * gwNorth + c.south * gwSouth)
}
