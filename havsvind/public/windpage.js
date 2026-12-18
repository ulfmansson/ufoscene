// The page about how offshore wind works (#havsvind). Figures come from data/days.json, made by scripts/build-days.mjs.
export function windPage({ days: D, sum, nf, esc, losses, farms, longDate }) {
  const use = sum.observed.loadMean, perDay = use * 24, x = D.days, date = (d, o = { day: 'numeric', month: 'long', year: 'numeric' }) => longDate(d, o), lat = Object.values(D.region).flatMap(r => r.ids).map(id => farms.find(f => f.id === id)).sort((a, b) => a.c[1] - b.c[1]), [south, north] = [lat[0], lat.at(-1)]
  const card = (k, name) => `<div><button data-day="${k}"><span>${name}</span><b>${nf(x[k].gwh)} GWh</b><span>${date(x[k].date, { day: 'numeric', month: 'long' })}</span><span>${nf(x[k].gwh / perDay * 100)} % av Sveriges elanvändning</span></button><a href="#${x[k].date}" aria-label="Visa ${date(x[k].date)} på kartan">Visa dagen på kartan</a></div>`
  const least = D.years.reduce((a, b) => b.lowMW < a.lowMW ? b : a), worstDay = D.years.map(y => y.low).reduce((a, b) => b[1] < a[1] ? b : a)
  const [ld, lh] = D.low.at.split(' '), worst = Math.max(...D.region.map(r => r.under)), best = Math.min(...D.region.map(r => r.under))
  return `<p><a href="#">← Tillbaka till kartan</a></p>
<h1 tabindex="-1">Så fungerar havsvind</h1>
<p>Till havs blåser det oftast mer och jämnare än på land. Ingen enskild park ger el hela tiden, men Sverige har en lång kust och det blåser sällan lika mycket överallt samtidigt. Här kan du prova själv och se hur det såg ut under det senaste året.</p>

<h2>Från vind till el</h2>
<p>Vinden får bladen att snurra, och en generator i toppen av tornet gör rörelsen till el. Elen går i kablar på havsbotten till en transformatorstation och vidare in till land. Dra i reglaget och se vad ett verk på 15 MW ger.</p>
<div class="turbine">
  <svg viewBox="0 0 200 210" role="img" aria-label="Vindkraftverk till havs"><path d="M97 78 94 190h12L103 78Z" fill="var(--base)"/><g id="rotor" fill="var(--accent)">${[0, 120, 240].map(a => `<path d="M100 76 96 60 99 6h2l5 50Z" transform="rotate(${a} 100 76)"/>`).join('')}</g><circle cx="100" cy="76" r="5" fill="var(--ink)"/><path d="M0 188q12.500-8 25 0t25 0 25 0 25 0 25 0 25 0 25 0 25 0v22H0Z" fill="var(--sea)" stroke="var(--coast)"/></svg>
  <div><label for="ws">Vind <output id="wsv"></output></label><input id="ws" type="range" min="0" max="30" step="0.5" value="9"><p class="big"><b id="wmw"></b> <span>MW</span></p><p id="wtext" class="note" aria-live="polite"></p></div>
</div>
<ul>
<li><b>Under 3 m/s</b> orkar vinden inte driva verket.</li>
<li><b>Från 3 till 10,6 m/s</b> ökar effekten snabbt. Dubbelt så mycket vind ger ungefär åtta gånger så mycket energi.</li>
<li><b>Från 10,6 till 25 m/s</b> ger verket full effekt. Bladen vrids så att de släpper förbi resten.</li>
<li><b>Över 25 m/s</b> stängs verket av för att inte skadas.</li>
</ul>

<h2>Simulera en lugn, en vanlig och en blåsig dag</h2>
<p>De här tre dagarna har funnits på riktigt. De är den svagaste, den mest genomsnittliga och den starkaste dagen mellan december 2025 och november 2026, om alla ${farms.filter(f => !f.paused && !sum.overlap[f.id]).length} nekade parker utan överlapp hade varit byggda.</p>
<div class="daycards" role="group" aria-label="Välj dag">${card('low', 'Minst el')}${card('typical', 'Vanlig dag')}${card('high', 'Mest el')}</div>
<div class="sim">
  <canvas id="simmap" role="img" aria-label="Karta där varje ring är en park och den fyllda delen visar hur mycket den ger"></canvas>
  <div>
    <div class="simrow"><button id="play" aria-label="Spela upp dygnet">▶ Spela</button><label for="hour">Klockan <output id="hourv"></output></label></div>
    <input id="hour" type="range" min="0" max="23" step="1" value="12">
    <p class="big"><b id="simgw"></b> <span>GW</span></p>
    <p id="simtext" class="note"></p>
    <table id="simreg"></table>
    <p class="note">Ringens storlek är parkens kapacitet. Den fyllda ytan är det som parken ger den timmen.</p>
  </div>
</div>
<div id="simchart" class="chart"></div>

<h2>Hela året, dag för dag</h2>
<p>I snitt hade parkerna gett ${nf(D.mean)} GWh per dygn. Sverige använde i snitt ${nf(perDay)} GWh. ${D.below100} av ${D.daily.length} dagar hade gett mindre än 100 GWh.</p>
<div id="yearbars" class="chart"></div>

<h2>Ger havsvinden alltid något?</h2>
<p><b>Ja, under det senaste året gav parkerna tillsammans el varje timme.</b> Men ibland är det lite. Den sämsta timmen var ${date(ld)} klockan ${lh.slice(0, 2)}, då de hade gett ${nf(D.low.mw)} MW. Det är ${nf(D.low.mw / D.cap * 100, 1)} % av kapaciteten och ungefär ${nf(D.low.mw / use / 10)} % av vad Sverige använder i snitt.</p>
<p><b>Vi har också räknat på fem tidigare år, ${D.years[0].y}–${D.years.at(-1).y}.</b> Inte heller då blev det någon timme helt noll. Men det var nära: den ${date(least.lowAt)} gav alla parker tillsammans bara ${nf(least.lowMW)} MW under en timme, vilket i praktiken är ingenting. Den sämsta dagen var ${date(worstDay[0])} med ${nf(worstDay[1])} GWh.</p>
<p>Att det alltid kommer något betyder alltså inte att det alltid räcker. Under lugna dagar behövs annan el, till exempel vattenkraft, kärnkraft, import eller lagrad el. Sverige har mycket vattenkraft, som kan sparas när det blåser och användas när det är lugnt.</p>

<h2>Därför hjälper den långa kusten</h2>
<p>Från ${esc(south.name)} i söder till ${esc(north.name)} i norr är det ungefär ${nf(Math.round((north.c[1] - south.c[1]) * 111.2 / 50) * 50)} km i nord-sydlig riktning. Ett lågtryck kan ge storm på västkusten medan det är lugnt i Bottenviken, och ett dygn senare kan det vara tvärtom. Tabellen visar hur stor del av året varje område hade gett mindre än 5 % av sin kapacitet.</p>
<div class="scroll"><table><thead><tr><th>Område</th><th>Kapacitet</th><th>Nästan stilla</th></tr></thead><tbody>${D.region.map(r => `<tr><td>${esc(r.name)}</td><td>${nf(r.mw / 1000, 1)} GW</td><td>${nf(r.under, 1)} % av tiden</td></tr>`).join('')}<tr><td><b>Alla tillsammans</b></td><td><b>${nf(D.cap / 1000, 1)} GW</b></td><td><b>${nf(D.under, 1)} % av tiden</b></td></tr></tbody></table></div>
<p>Ett enskilt område står nästan stilla ${nf(best)}–${nf(worst)} % av tiden, alla tillsammans bara ${nf(D.under, 1)} %. Det förutsätter att elen kan flyttas mellan områdena, och det klarar dagens ledningar bara delvis.</p>

<h2>Så är det räknat</h2>
<p>Vinden kommer från en vädermodell för varje park. Produktionen är den som vinden räcker till, med ${nf(losses * 100)} % förluster. Verkliga parker kan ge mindre, till exempel när elpriset är mycket lågt. <a href="#metod">Läs mer om beräkningen</a></p>
<p><a href="#">← Tillbaka till kartan</a></p>`
}

// Makes the two simulations work. Returns a function that stops them.
export function startWindPage(root, { days: D, sum, nf, farms, land, powerShare, losses, css, lineChart, longDate }) {
  const q = id => root.querySelector('#' + id), use = sum.observed.loadMean, still = matchMedia('(prefers-reduced-motion:reduce)').matches
  // --- one turbine
  const spin = q('rotor').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 8000, iterations: Infinity })
  const turbine = () => {
    const v = +q('ws').value, share = powerShare(v), on = share > 0
    q('wsv').textContent = nf(v, 1) + ' m/s'; q('wmw').textContent = nf(15 * share * (1 - losses), 1); spin.updatePlaybackRate(on && !still ? Math.min(1, v / 10.6) : 0)
    q('wtext').textContent = v < 3 ? 'För lite vind. Verket står still.' : !on ? 'Storm. Verket är avstängt för att inte skadas.' : share < 1 ? `${nf(share * 100)} % av full effekt, minus ${nf(losses * 100)} % förluster i kablar och vid driftstopp.` : `Full effekt, minus ${nf(losses * 100)} % förluster. Mer vind ger inte mer el.`
  }
  q('ws').oninput = turbine; turbine()
  // --- three real days
  const cv = q('simmap'), ctx = cv.getContext('2d'), F = D.region.flatMap(r => r.ids).map(id => farms.find(f => f.id === id)), X = l => l, Y = l => -Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360)) * 180 / Math.PI, B = [9.2, Y(66.1), 25, Y(54.6)]
  let key = 'low', hour = 12, timer = null
  const map = () => {
    const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1; if (!r.width) return
    cv.width = r.width * d; cv.height = r.height * d; const k = Math.min(r.width / (B[2] - B[0]), r.height / (B[3] - B[1])), ox = (r.width - k * (B[2] - B[0])) / 2 - k * B[0], oy = (r.height - k * (B[3] - B[1])) / 2 - k * B[1], px = l => ox + k * X(l), py = l => oy + k * Y(l)
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = css('--sea'); ctx.fillRect(0, 0, r.width, r.height); ctx.fillStyle = css('--land'); ctx.strokeStyle = css('--coast'); ctx.lineWidth = .6; ctx.beginPath()
    for (const c of land) for (const g of c.rings) { g.forEach(([a, b], i) => i ? ctx.lineTo(px(a), py(b)) : ctx.moveTo(px(a), py(b))); ctx.closePath() } ctx.fill(); ctx.stroke()
    for (const f of F) { const x = px(f.c[0]), y = py(f.c[1]), R = Math.sqrt(f.mw) * k * .0085; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fillStyle = css('--bg'); ctx.globalAlpha = .75; ctx.fill(); ctx.globalAlpha = 1; ctx.strokeStyle = css('--accent'); ctx.lineWidth = 1.2; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, R * Math.sqrt(D.days[key].cf[f.id][hour] / 100), 0, 7); ctx.fillStyle = css('--accent'); ctx.fill() }
  }
  const show = () => {
    const x = D.days[key], gw = x.mw[hour] / 1000
    hour = Math.min(hour, x.mw.length - 1); q('hour').max = x.mw.length - 1; q('hour').value = hour; q('hourv').textContent = String(x.hours[hour]).padStart(2, '0') + '.00'; q('simgw').textContent = nf(gw, 1); q('simtext').textContent = `${longDate(x.date, { day: 'numeric', month: 'long', year: 'numeric' })}. ${nf(gw / D.cap * 1e5)} % av parkernas kapacitet och ${nf(gw / use * 100)} % av Sveriges genomsnittliga elanvändning.`
    q('simreg').innerHTML = `<thead><tr><th>Område</th><th>Vind</th><th>Av kapaciteten</th></tr></thead><tbody>${D.region.map(r => { const part = f => r.ids.reduce((s, id) => s + f(id) * farms.find(a => a.id === id).mw, 0) / r.mw, c = part(id => x.cf[id][hour]); return `<tr><td>${r.name}</td><td>${nf(part(id => x.v[id][hour]), 1)} m/s</td><td>${nf(c)} %<span class="meter"><i style="width:${c}%"></i></span></td></tr>` }).join('')}</tbody>`
    map()
  }
  const chart = () => lineChart(q('simchart'), { label: `Produktion ${longDate(D.days[key].date, { day: 'numeric', month: 'long' })}, GW`, x: D.days[key].hours, series: [{ name: 'GW', y: D.days[key].mw.map(v => v / 1000), color: 'var(--accent)', area: true }], max: D.cap / 1000, pos: null, fmt: v => nf(v, 1) + ' GW' })
  const stop = () => { clearInterval(timer); timer = null; q('play').textContent = '▶ Spela' }
  const day = k => { key = k; root.querySelectorAll('[data-day]').forEach(b => b.setAttribute('aria-pressed', b.dataset.day === k)); show(); chart() }
  root.querySelectorAll('[data-day]').forEach(b => b.onclick = () => day(b.dataset.day)); q('hour').oninput = e => { stop(); hour = +e.target.value; show() }
  q('play').onclick = () => { if (timer) return stop(); const last = () => D.days[key].mw.length - 1; if (hour >= last()) hour = -1; q('play').textContent = '❚❚ Pausa'; const step = () => { hour++; show(); if (hour >= last()) stop() }; step(); timer = setInterval(step, 450) }
  // --- every day of the year
  const bars = () => {
    const el = q('yearbars'), w = Math.max(280, el.clientWidth), h = 218, L = 40, R = 4, T = 36, b = 22, n = D.daily.length, top = 1200, x = i => L + (w - L - R) * i / n, y = v => T + (h - T - b) * (1 - v / top), at = i => new Date(Date.parse(D.from + 'T12:00Z') + i * 864e5).toISOString().slice(0, 10), mark = { low: 'Minst', typical: 'Vanlig', high: 'Mest' }, pick = Object.fromEntries(Object.entries(D.days).map(([k, v]) => [Math.round((Date.parse(v.date) - Date.parse(D.from)) / 864e5), k])), U = use * 24
    el.innerHTML = `<svg height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="Möjlig produktion per dygn under ett år, GWh"><text class="dl" y="12">GWh per dygn</text><text x="92" y="12">– – Sveriges elanvändning i snitt</text>${[0, 400, 800, 1200].map(v => `<line x1="${L}" x2="${w - R}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end">${nf(v)}</text>`).join('')}${D.daily.map((v, i) => `<rect x="${x(i).toFixed(2)}" width="${((w - L - R) / n * .8).toFixed(2)}" y="${y(v).toFixed(1)}" height="${(y(0) - y(v)).toFixed(1)}" fill="var(--accent)" opacity="${i in pick ? 1 : .45}"/>`).join('')}<line x1="${L}" x2="${w - R}" y1="${y(U)}" y2="${y(U)}" stroke="var(--ink)" stroke-dasharray="5 4"/>${Object.entries(pick).map(([i, k]) => `<path d="M${x(+i + .4)} ${y(D.daily[i]) - 3}l-4-7h8Z" fill="var(--ink)"/><text class="dl" x="${x(+i + .4)}" y="${y(D.daily[i]) - 13}" text-anchor="middle" stroke="var(--bg)" stroke-width="3" paint-order="stroke">${mark[k]}</text>`).join('')}${D.daily.map((_, i) => at(i)).map((d, i) => d.endsWith('-01') && (+d.slice(5, 7) % (w > 520 ? 1 : 3) === 0) ? `<text x="${x(i)}" y="${h - 5}">${longDate(d, { month: 'short' }).replace('.', '')}</text>` : '').join('')}</svg><div class="tip" hidden></div>`
    const svg = el.firstChild, t = el.lastChild
    svg.onpointermove = e => { const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(n - 1, Math.floor((e.clientX - r.left - L) / (w - L - R) * n))); t.innerHTML = `<b>${longDate(at(i), { day: 'numeric', month: 'long', year: 'numeric' })}</b>${nf(D.daily[i])} GWh`; t.hidden = false; const tw = t.offsetWidth; t.style.left = (x(i) + tw + 12 > w ? x(i) - tw - 8 : x(i) + 8) + 'px'; t.style.top = T + 'px' }; svg.onpointerleave = () => { t.hidden = true }
  }
  const draw = () => { map(); chart(); bars() }, ro = new ResizeObserver(draw), dark = matchMedia('(prefers-color-scheme:dark)')
  day('low'); bars(); ro.observe(cv); dark.addEventListener('change', map)
  return () => { stop(); spin.cancel(); ro.disconnect(); dark.removeEventListener('change', map) }
}
