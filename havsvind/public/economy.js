// What a farm costs and earns, with and without the support that new nuclear power gets. Shared by the site and scripts/check-economy.mjs.
// Everything is in real terms (2025 prices): money in MSEK per MW, prices in öre/kWh.
export const EUR = 11, PRICES = 1.045 // SEK per euro, and euro prices from 2023 to 2025
// Danish Energy Agency, Technology Data (August 2026), offshore wind with an investment decision in 2025, million euro per MW in 2023 prices
export const COST = { develop: .20, developFloating: .25, turbine: 1.35, foundation: .45, perMetre: .005, floating: 2.65, array: .05, substation: .65, cable: .00505, substationDC: 1.20, cableDC: .0036, fixedOM: .05, variableOM: 5, maxDepth: 70, maxAC: 100 }
export const LIFE = 30, BUILD = 4, TAX = .206
// The government's calculation for new nuclear power (prop. 2024/25:150, Fi 2023:F)
export const SUPPORT = { strike: 80, years: 40, loan: .75, rate: .005, step: .0025, wait: 2, cap: .02, need: .04, needWithout: 1.087 / 1.02 - 1 } // needWithout: 8.7 % nominal after tax (Sweco for SOU 2024:89), less 2 % inflation
export const NUCLEAR = { capex: 80, build: 7, life: 60, hours: 8760 * .89, om: 20.2, market: 60, capture: 1.05 }

// Investment per MW split into the farm itself and the connection to land, plus running costs
export function farmCost(site) {
  const C = COST, fl = site.floating, dc = site.km > C.maxAC, m = EUR * PRICES
  const farm = (C.develop + (C.developFloating - C.develop) * fl + C.turbine + C.array + fl * C.floating + (1 - fl) * (C.foundation + C.perMetre * site.depth)) * m
  const grid = (dc ? C.substationDC + C.cableDC * site.km : C.substation + C.cable * site.km) * m
  return { farm, grid, fixedOM: C.fixedOM * (1 + fl) * m, variableOM: C.variableOM * (1 + fl) * m / 10 } // MSEK/MW, MSEK/MW, MSEK/MW a year, öre/kWh
}
export const annuity = (r, n) => r ? (1 - (1 + r) ** -n) / r : n
export const spent = (r, build) => { let s = 0; for (let i = 0; i < build; i++) s += (1 + r) ** (build - i - 1) / build; return s } // value of 1 spent evenly, one year before the first year of operation, as in returns()
// Price per kWh that gives the real return r after tax. hours: full-load hours a year; om: öre/kWh
export function costPerKWh(capex, hours, om, r, life = LIFE, build = BUILD, tax = TAX) {
  const a = annuity(r, life), perMW = capex * (spent(r, build) - tax * a / life) / ((1 - tax) * a) // MSEK per MW and year
  return perMW * 1e5 / hours + om
}
// price: öre/kWh for each year of operation. Returns the project's real return and what is left for the owners after the state loans.
export function returns(capex, hours, om, price, { loan = 0, life = LIFE, build = BUILD } = {}) {
  const S = SUPPORT, free = [], own = []
  let debt = 0
  for (let i = 0; i < build; i++) { debt = debt * (1 + S.rate) + capex / build * loan; free.push(-capex / build); own.push(-capex / build * (1 - loan)) }
  const pay = debt / life
  for (let y = 0; y < life; y++) {
    const gross = (price(y) - om) * hours / 1e5, rate = S.rate + Math.min(S.cap, Math.max(0, y - S.wait + 1) * S.step), interest = debt * rate
    free.push(gross - Math.max(0, TAX * (gross - capex / life))); own.push(gross - interest - pay - Math.max(0, TAX * (gross - interest - capex / life))); debt -= pay
  }
  return { project: irr(free), owners: irr(own) }
}
export function irr(flow) { // null when the money never comes back
  const npv = r => flow.reduce((s, x, i) => s + x / (1 + r) ** i, 0)
  if (flow.reduce((s, x) => s + x, 0) <= 0) return null
  let a = 0, b = 1; if (npv(b) > 0) return b
  for (let i = 0; i < 60; i++) { const m = (a + b) / 2; npv(m) > 0 ? a = m : b = m }
  return a
}
// What a farm is paid, öre/kWh. avg: mean price in its area over the year, got: mean price weighted by its own output, floor: the same when no hour pays less than the strike price.
export function income(f, year, prices, rate) {
  const zones = f.zone.split('/'), cf = year.cf[f.id], k = rate / 10; let avg = 0, got = 0, floor = 0, sum = 0
  for (let i = 0; i < year.n; i++) { const p = zones.reduce((s, z) => s + prices[z][i], 0) / zones.length * k; avg += p; got += p * cf[i]; floor += Math.max(SUPPORT.strike, p) * cf[i]; sum += cf[i] }
  return { avg: avg / year.n, got: got / sum, floor: floor / sum }
}
// Depth, share of the turbines that must float, and distance to the mainland, from the sample points in farms.json
export function seaOf(f, maxDepth = COST.maxDepth) {
  const mean = a => a.length ? a.reduce((s, x) => s + x, 0) / a.length : 0, low = f.sea.d.filter(x => x <= maxDepth)
  return { mean: mean(f.sea.d), depth: mean(low), floating: 1 - low.length / f.sea.d.length, km: f.sea.km }
}
// One farm. avg, got and floor from income(), twh: output a year. cables: the state pays the connection.
// aid: 0 none, 1 loans and price guarantee as for nuclear, 2 the same loans with a plain minimum price: the state tops up each hour below the strike price and gets nothing back.
// change: other assumptions for the sensitivity table, { scale: investment, strike, need, maxDepth }
export function farmEconomy(f, { avg, got, floor, twh }, { aid, cables }, change = {}) {
  const c = farmCost(seaOf(f, change.maxDepth)), scale = change.scale ?? 1, strike = change.strike ?? SUPPORT.strike, need = change.need ?? (aid ? SUPPORT.need : SUPPORT.needWithout)
  const capex = (c.farm + (cables ? 0 : c.grid)) * scale, hours = twh * 1e6 / f.mw, om = c.fixedOM * 1e5 / hours + c.variableOM
  const top = aid === 2 ? floor - got : aid ? strike - avg : 0, price = got + top // top: what the state adds. The guarantee pays the gap between the strike price and the year's average, as for nuclear
  const cost = costPerKWh(capex, hours, om, need), r = returns(capex, hours, om, () => price, { loan: aid ? SUPPORT.loan : 0 }), bn = f.mw / 1000 // MSEK/MW to billion SEK
  return { hours, om, capex, price, cost, margin: price - cost, win: Math.round(price - cost) >= 0, year: (price - cost) * twh / 100, project: r.project, owners: r.owners, invest: (c.farm + c.grid) * scale * bn, grid: c.grid * scale * bn, state: top * twh / 100, loan: aid ? capex * SUPPORT.loan * bn : 0 } // year, invest, grid, state and loan in billion SEK
}
// The share q of the farms that is built: the most profitable first, or those closest to it. margin(f): öre/kWh when the farm is the only one built.
export function mostProfitable(list, q, margin) {
  const m = new Map(list.map(f => [f, margin(f)]))
  return [...list].sort((a, b) => m.get(b) - m.get(a)).slice(0, q > 0 ? Math.max(1, Math.round(list.length * q)) : 0)
}
// The government's own example for new nuclear power, on the same terms
export function nuclearEconomy(aid) {
  const N = NUCLEAR, S = SUPPORT, need = aid ? S.need : S.needWithout, extra = N.market * (N.capture - 1), at = y => (aid && y < S.years ? S.strike : N.market) + extra
  let paid = 0, all = 0; for (let y = 0; y < N.life; y++) { const d = (1 + need) ** -(y + 1); paid += at(y) * d; all += d }
  const cost = costPerKWh(N.capex, N.hours, N.om, need, N.life, N.build), price = paid / all
  return { cost, price, margin: price - cost, win: Math.round(price - cost) >= 0, ...returns(N.capex, N.hours, N.om, at, { loan: aid ? S.loan : 0, life: N.life, build: N.build }) }
}
