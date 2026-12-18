// The review page at /wind/calculation: every input, assumption, formula and check, for someone who wants to verify the site.
// It is not linked from the site. Constants are read from the code that does the sums, so the page cannot drift from it.
import { powerShare, newPrice, unpackYear, yearSeries, CUT_IN, RATED, CUT_OUT, OTHER_LOSSES } from './model.js'
import { COST, EUR, PRICES, LIFE, BUILD, TAX, SUPPORT, NUCLEAR, farmCost, farmEconomy, nuclearEconomy, income, seaOf, costPerKWh, annuity, spent, mostProfitable } from './economy.js'
const get = async u => { const r = await fetch(u); if (!r.ok) throw Error(u + ' ' + r.status); return u.endsWith('.js') ? r.text() : r.json() }
const $ = id => document.getElementById(id), Z = ['SE1', 'SE2', 'SE3', 'SE4']
const nf = (v, d = 0) => v.toLocaleString('sv-SE', { minimumFractionDigits: d, maximumFractionDigits: d }), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))
const [{ farms }, sum, raw, days, modelCode, economyCode] = await Promise.all(['data/farms.json', 'data/summary.json', 'data/year.json', 'data/days.json', 'model.js', 'economy.js'].map(get))
const year = unpackYear(raw), base = farms.filter(f => !f.paused && !sum.overlap[f.id]), mean = a => a.reduce((s, x) => s + x, 0) / a.length
const cache = {}, pricesWith = list => cache[list.map(f => f.id).sort()] ??= yearSeries(year, list, 1, sum.coef)
// The farms built at share q: 0 none, 1 all, otherwise the best ones on the terms given, each judged as if it were the only one built.
const builtAt = (q, support, change) => !q ? [] : q === 1 ? base : cache[q + JSON.stringify([support.aid, support.cables, change])] ??= mostProfitable(base, q, f => eco(f, 'own', support, change).margin)
const paidBy = (f, q, support, change) => { if (q === 'own') return pricesWith([f]); const list = builtAt(q, support, change); return pricesWith(!q || list.includes(f) ? list : [...list, f]) } // 'own': the farm is the only one built
const judgedAt = (q, support, change) => !q || q === 'own' ? base : builtAt(q, support, change)
const paid = (f, P) => (P.paid ??= {})[f.id] ??= { ...income(f, year, P, sum.rate), twh: sum.year[f.id] }
const eco = (f, q, support, change) => farmEconomy(f, paid(f, paidBy(f, q, support, change)), support, change), BOTH = { aid: 1, cables: true }, MINI = { aid: 2, cables: true }, NONE = { aid: 0, cables: false }
function dear(f, q) { // output (TWh) and income in the hours above the guaranteed price
  const P = paidBy(f, q, BOTH), zones = f.zone.split('/'), cf = year.cf[f.id], o = { out: 0, highOut: 0, pay: 0, highPay: 0 }
  for (let i = 0; i < year.n; i++) { const p = zones.reduce((s, z) => s + P[z][i], 0) / zones.length * sum.rate / 10, high = p > SUPPORT.strike; o.out += cf[i]; o.pay += p * cf[i]; if (high) { o.highOut += cf[i]; o.highPay += p * cf[i] } }
  const k = sum.year[f.id] / o.out; for (const n in o) o[n] *= k
  return o
}
const table = (head, rows, cls = '') => `<div class="scroll"><table class="${cls}"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`
const a = (u, t) => `<a href="${esc(u)}">${t}</a>`, pct = v => v === null ? '–' : nf(v * 100, 1) + ' %'
const L = {
  dea: a('https://ens.dk/en/analyses-and-statistics/technology-data-generation-electricity-and-district-heating', 'Energistyrelsen, Technology Data, kap. 21'),
  prop: a('https://www.regeringen.se/contentassets/06039e8504de48ad83de3829d101d6f9/finansiering-och-riskdelning-vid-investeringar-i-ny-karnkraft-prop.-202425150.pdf', 'prop. 2024/25:150'),
  pm: a('https://www.regeringen.se/contentassets/785ee941726840229ed69135ca8f890c/finansiering-och-riskdelning-vid-investeringar-i-ny-karnkraft.pdf', 'promemorian till prop. 2024/25:150'),
  lag: a('https://www.riksdagen.se/sv/dokument-och-lagar/dokument/svensk-forfattningssamling/lag-2025587-om-statligt-stod-for-investeringar_sfs-2025-587', 'SFS 2025:587'),
  lund: a('https://lup.lub.lu.se/student-papers/record/9200319/file/9200432.pdf', 'examensarbete, Lunds universitet 2025'),
  iea: a('https://github.com/IEAWindTask37/IEA-15-240-RWT', 'IEA Wind Task 37, 15 MW'), depth: a('https://emodnet.ec.europa.eu/en/bathymetry', 'EMODnet Bathymetry'), own: '<b>Eget antagande</b>', fit: '<b>Anpassat</b>' }

const S = SUPPORT, N = NUCLEAR, u = nuclearEconomy(false), w = nuclearEconomy(true), wins = (q, support, change) => judgedAt(q, support, change).filter(f => eco(f, q, support, change).win).length, count = q => mostProfitable(base, q, () => 0).length, of = (q, support, change) => `${wins(q, support, change)} av ${count(q)}`, total = (q, support, k) => builtAt(q, support).reduce((s, f) => s + eco(f, q, support)[k], 0), SHARES = [.1, .5, 1].map(q => `${nf(q * 100)} % byggs (${count(q)} parker)`)
const nuke = (capex, build) => costPerKWh(capex, N.hours, N.om * 1.03, .07, N.life, build, 0)
const constants = [
  ['Verket startar, full effekt, stoppar', `${nf(CUT_IN)} / ${nf(RATED, 2)} / ${nf(CUT_OUT)} m/s`, L.iea], ['Rotor för 15 MW', '240 m, skalas med roten ur effekten', L.iea + ', skalningen ' + L.own],
  ['Vakens spridning till havs (Jensen)', '0,05', L.own + ', vanligt värde till havs'], ['Övriga förluster', nf(OTHER_LOSSES * 100) + ' %', L.fit + ' mot danska parker, se 6'],
  ['Projektering, bottenfast / flytande', `${nf(COST.develop, 2)} / ${nf(COST.developFloating, 2)} M€/MW`, L.dea], ['Vindkraftverk', nf(COST.turbine, 2) + ' M€/MW', L.dea],
  ['Bottenfast fundament', `${nf(COST.foundation, 2)} M€/MW + ${nf(COST.perMetre * 1000)} k€/MW per meter djup`, L.dea], ['Flytande fundament', nf(COST.floating, 2) + ' M€/MW', L.dea + ', gäller 2025'],
  ['Kablar inne i parken', nf(COST.array, 2) + ' M€/MW', L.dea], ['Transformatorstation, växelström / likström', `${nf(COST.substation, 2)} / ${nf(COST.substationDC, 2)} M€/MW`, L.dea],
  ['Kabel till land, växelström / likström', `${nf(COST.cable * 1000, 2)} / ${nf(COST.cableDC * 1000, 2)} k€/MW och km`, L.dea], ['Likström används över', nf(COST.maxAC) + ' km', L.dea],
  ['Största djup för bottenfasta verk', nf(COST.maxDepth) + ' m', L.dea + ': ”up to 70 metres”'], ['Fast drift, bottenfast / flytande', `${nf(COST.fixedOM * 1000)} / ${nf(COST.fixedOM * 2000)} k€/MW och år`, L.dea],
  ['Rörlig drift, bottenfast / flytande', `${nf(COST.variableOM)} / ${nf(COST.variableOM * 2)} €/MWh`, L.dea], ['Växelkurs för byggkostnader', nf(EUR, 2) + ' kr/€', L.own], ['Priser 2023 till 2025', '+' + nf((PRICES - 1) * 100, 1) + ' %', L.own + ', ungefär eurozonens inflation'],
  ['Växelkurs för elpriser', nf(sum.rate, 3) + ' kr/€', 'Frankfurter/ECB, årets snitt'], ['Livslängd, havsvind', LIFE + ' år', L.dea], ['Byggtid, havsvind', BUILD + ' år', L.dea + ' anger 3,5, avrundat uppåt'], ['Bolagsskatt', nf(TAX * 100, 1) + ' %', L.prop],
  ['Krav på real avkastning utan stöd', nf(S.needWithout * 100, 1) + ' %', '8,7 % nominellt enligt Sweco i SOU 2024:89, via ' + L.lund + ', minus 2 % inflation'], ['Krav på real avkastning med stöd', nf(S.need * 100) + ' %', L.prop + ', nivån för ny kärnkraft'],
  ['Garanterat pris', `${S.strike} öre/kWh i ${S.years} år, följer inflationen`, L.pm + '. Verkliga villkor förhandlas'], ['Statligt lån', nf(S.loan * 100) + ' % av bygget', L.pm + ', ' + L.lag], ['Låneränta, real', `${nf(S.rate * 100, 1)} %, från år ${S.wait + 1} efter start +${nf(S.step * 100, 2)} procentenheter per år, högst +${nf(S.cap * 100)}`, L.pm + ', trappan tolkad av oss']]
const assumptions = [
  ['Det senaste årets vind och elpriser gäller under hela livslängden.', 'Ingen vet hur priserna blir om 30 år. Ett verkligt år är lätt att kontrollera.', 'Oklart. Skillnaden mellan norr och söder var stor under året, och den kan ändras.'],
  ['Parkerna producerar allt vinden räcker till, även när priset är nära noll.', 'Visar möjlig produktion.', 'För mycket el. Danska parker gav en tredjedel mindre än modellen under sådana timmar.'],
  ['Prissambandet är detsamma även för mycket större mängder vindkraft än Sverige har haft.', 'Det finns inga mätningar.', 'Troligen för låga priser med parkerna, eftersom användning, export och elnät anpassar sig.'],
  ['De mest lönsamma parkerna byggs först. 10 % är 2 parker och 50 % är 10, fullt utbyggda och i drift samtidigt.', 'Bolagen bygger helst där det lönar sig bäst. Ordningen gäller varje park för sig, med det stöd som är valt.', 'Verkligheten hade styrts även av tillstånd, elnät och bolagens pengar.'],
  ['Varje park säljer till priset i det elområde den ligger närmast.', 'Anslutningspunkten var sällan bestämd.', 'Oklart. Stor betydelse i norr, där priset är lägst.'],
  ['Ett verk motsvarar 15 MW, eller 20 MW, när bolaget inte har angett effekten.', 'Se kolumnen ”MW antagen” i tabell 8.', 'Påverkar parkens storlek men knappt kostnaden per kWh.'],
  ['Vinden i parkens mitt gäller för hela parken.', 'En punkt per park i vädermodellen.', 'Liten för årssumman, större för enstaka timmar.'],
  ['En park skymmer inte en annan.', 'Förenkling.', 'För mycket el, främst i södra Östersjön.'],
  ['Bottenfasta verk går att bygga ned till 70 meter, oavsett botten och is.', 'Djupet är det enda vi har för alla parker.', 'För låg kostnad där botten är svår eller isen ligger, främst i Bottenviken.'],
  ['Flytande och bottenfasta verk kostar lika mycket per MW i alla svenska vatten.', 'Danska katalogen skiljer inte på hav med is.', 'För låg kostnad i norr.'],
  ['Kabeln går rakt till närmaste punkt på fastlandet.', 'Verklig sträckning var inte bestämd.', 'För låg kostnad. Kablar på land och förstärkt stamnät ingår inte.'],
  ['Kostnaderna gäller investeringsbeslut 2025.', 'Katalogen räknar med sjunkande priser till 2030 och 2050.', 'För hög kostnad om parkerna hade byggts senare.'],
  ['Stödet fungerar som för kärnkraft: garantin betalar skillnaden mellan 80 öre och årets medelpris i elområdet.', 'Så är kärnkraftens avtal utformat.', 'Havsvind får då mindre än 80 öre, för det är billigare när det blåser.'],
  ['Minimipriset har samma lån och avkastningskrav som kärnkraftens villkor. Staten fyller på varje timme under 80 öre och får inget tillbaka.', 'En jämförelse på sajten. Inget som kärnkraften erbjuds.', 'Fler parker går ihop och staten betalar mer.'],
  ['Garantin gäller all el som parken producerar.', 'Kärnkraftens avtal använder en referensvolym som vi förenklar.', 'Kostnaden för staten blir högre än om timmar med negativt pris räknas bort.'],
  ['Avkastningskravet är 4 % även för havsvind med stöd.', 'Samma villkor som kärnkraften.', 'För låg kostnad om långivare och ägare ser större risker i havsvind.'],
  ['Rivning, avgifter till kommuner och kostnader för balans i elnätet ingår inte.', 'Vi har inte hittat siffror som går att jämföra mellan parkerna.', 'För låg kostnad.'],
  ['Golvet och taket för kärnkraftsägarnas vinst ingår inte.', 'De gäller bara när utfallet avviker mycket.', 'Liten i normalfallet.']]

const list = [...farms].sort((x, y) => x.name.localeCompare(y.name, 'sv')), state = { id: 'triton', q: 100, aid: 1, cables: true }
$('calc').innerHTML = `<h1>Underlag och beräkningar</h1>
<p>Den här sidan är till för dig som vill granska siffrorna på <a href="/wind">sajten om de nekade havsvindparkerna</a>. Här finns alla indata, antaganden, formler och kontroller. Värdena läses direkt ur den kod som räknar, och koden finns längst ned.</p>
<p>Perioden är ${sum.period[0]} till ${sum.period[1]}. Om inget annat står gäller siffrorna de ${base.length} parkerna utan överlapp.</p>
<p class="dl-row"><button id="csv">Ladda ned parkerna (CSV)</button><button id="json">Ladda ned alla data (JSON)</button></p>
<ol class="toc">${['Huvudresultat', 'Räkna om en park steg för steg', 'Formler', 'Alla konstanter', 'Alla antaganden', 'Kontroller mot andra källor', 'Känslighet', 'Indata för varje park', 'Prismodellen', 'Vind under fler år', 'Kända brister', 'Källor', 'Källkod'].map((t, i) => `<li><a href="#s${i + 1}">${t}</a></li>`).join('')}</ol>

<h2 id="s1">1. Huvudresultat</h2>
<p>10 % och 50 % är de mest lönsamma parkerna, eller de som är närmast, med det stöd som raden gäller. Medelpriserna gäller parkerna som väljs med kärnkraftens villkor och betalda kablar. 10 % är då ${builtAt(.1, BOTH).map(f => esc(f.name)).join(' och ')}, och med minimipris ${builtAt(.1, MINI).map(f => esc(f.name)).join(' och ')}.</p>
${table(['', 'Utan parker', ...SHARES], [
  ...Z.map(z => [`Medelpris ${z}, öre/kWh`, ...[0, .1, .5, 1].map(q => nf(mean([...pricesWith(builtAt(q, BOTH))[z]]) * sum.rate / 10, 1))]),
  ['Parker som går ihop, utan stöd', '–', ...[.1, .5, 1].map(q => of(q, NONE))], ['Parker som går ihop, med kärnkraftens villkor och betalda kablar', '–', ...[.1, .5, 1].map(q => of(q, BOTH))], ['Parker som går ihop, med minimipris och betalda kablar', '–', ...[.1, .5, 1].map(q => of(q, MINI))],
  ['Garantins kostnad, miljarder kr/år', '–', ...[.1, .5, 1].map(q => nf(total(q, BOTH, 'state'), 1))], ['Minimiprisets kostnad, miljarder kr/år', '–', ...[.1, .5, 1].map(q => nf(total(q, MINI, 'state'), 1))], ['Kablar, miljarder kr', '–', ...[.1, .5, 1].map(q => nf(total(q, BOTH, 'grid')))], ['Hela bygget, miljarder kr', '–', ...[.1, .5, 1].map(q => nf(total(q, BOTH, 'invest')))]])}
<p>Kapacitet ${nf(days.cap)} MW. Möjlig produktion ${nf(sum.tot.twh, 1)} TWh per år. Bolagens egna planer: ${nf(sum.tot.stated, 1)} TWh.</p>

<h2 id="s2">2. Räkna om en park steg för steg</h2>
<p>Välj en park och följ varje mellanresultat.</p>
<div class="pick"><label>Park <select id="farm">${list.map(f => `<option value="${f.id}">${esc(f.name)}</option>`).join('')}</select></label><label>Andel av parkerna som byggs <select id="share">${[0, 10, 50, 100].map(q => `<option value="${q}">${q} %</option>`).join('')}<option value="own">Bara den här parken</option></select></label><label>Lån och garanterat pris <select id="xaid"><option value="0">Utan</option><option value="1" selected>Som kärnkraft</option><option value="2">Minimipris</option></select></label><label class="check"><input type="checkbox" id="xcab" checked>Staten betalar kablarna</label></div>
<div id="steps"></div>

<h2 id="s3">3. Formler</h2>
<p><b>Vind:</b> medelvärdet av vinden på 120 och 180 meters höjd i parkens mitt, timme för timme.</p>
<p><b>Skuggning:</b> för varje verk <i>j</i> och varje verk <i>i</i> uppströms, med andelen av rotorn som ligger i vaken:</p>
<code class="f">d(i,j) = (1 − √(1 − Ct)) × (r / (r + 0,05 × avstånd))² × överlapp
vind(j) = vind × (1 − √Σ d(i,j)²)          summan högst 0,6
Ct      = 0,8 upp till ${nf(RATED, 2)} m/s, därefter 0,8 × (${nf(RATED, 2)} / vind)³, minst 0,05</code>
<p><b>Produktion:</b></p>
<code class="f">MW = parkens MW × medel(andel enligt effektkurvan) × ${nf(1 - OTHER_LOSSES, 2)}</code>
${table(['Vind, m/s', ...[3, 4, 5, 6, 7, 8, 9, 10, 10.59, 25].map(v => nf(v, v % 1 ? 2 : 0))], [['Andel av full effekt, %', ...[3, 4, 5, 6, 7, 8, 9, 10, 10.59, 25].map(v => nf(powerShare(v) * 100, 1))]])}
<p>Mellan punkterna räknas värdet linjärt.</p>
<p><b>Elpris:</b></p>
<code class="f">nytt pris = pris × exp(a × GW i norr + b × GW i söder)     a och b i avsnitt 9
priser som är noll eller negativa ändras inte</code>
<p><b>Kostnad per kWh</b> vid real avkastning <i>r</i> efter skatt:</p>
<code class="f">A      = (1 − (1 + r)^−T) / r                       T = ${LIFE} år
B      = Σ (1 + r)^(n − i − 1) / n,  i = 0 … n − 1   n = ${BUILD} byggår
kostnad = bygge × (B − skatt × A / T) / ((1 − skatt) × A) / fullasttimmar + drift</code>
<p>Skatteavdraget är lika stort varje år i ${LIFE} år. Allt räknas i fasta priser.</p>
<p><b>Intäkt per kWh:</b></p>
<code class="f">utan garanti: parkens eget medelpris = Σ (pris × produktion) / Σ produktion
med garanti:  eget medelpris + (${S.strike} − årets medelpris i elområdet)
minimipris:   Σ (det högsta av ${S.strike} och priset × produktion) / Σ produktion</code>
<p><b>Går ihop</b> betyder att intäkten minus kostnaden, avrundad till hela ören, är noll eller mer.</p>
<p><b>Statens kostnad per år</b> = (${S.strike} − årets medelpris) × produktion. Blir medelpriset högre än ${S.strike} öre betalar bolaget till staten. Med minimipris är kostnaden (priset med minimipris − eget medelpris) × produktion.</p>
<p><b>Timmar över ${S.strike} öre</b> ingår i parkens eget medelpris, eftersom varje timme räknas med sitt pris. Tabellen visar hur stor del av elen och av elintäkten de står för, och hur många parker som går ihop. Andelen el gäller parkerna som väljs med kärnkraftens villkor och betalda kablar. Kolumnen Minimipris är en jämförelse och inte kärnkraftens villkor: staten fyller på varje timme under ${S.strike} öre, och bolaget behåller allt över.</p>
${table(['Byggs', `El över ${S.strike} öre`, 'Av intäkten', 'Garanti', 'Minimipris'], [.1, .5, 1].map(q => { const r = builtAt(q, BOTH).map(f => dear(f, q)), sum2 = k => r.reduce((s, x) => s + x[k], 0); return [nf(q * 100) + ' %', pct(sum2('highOut') / sum2('out')), pct(sum2('highPay') / sum2('pay')), of(q, BOTH), of(q, MINI)] }))}
<p><b>Ägarnas avkastning</b> är internräntan på ägarnas 25 %, efter ränta, amortering och skatt. Räntan under byggtiden läggs till lånet. Amorteringen är lika stor varje år.</p>

<h2 id="s4">4. Alla konstanter</h2>
${table(['Konstant', 'Värde', 'Källa'], constants, 'left')}
<p>Kostnaderna i den danska katalogen är i 2023 års priser och räknas om till 2025 års priser.</p>

<h2 id="s5">5. Alla antaganden</h2>
${table(['Antagande', 'Varför', 'Trolig effekt på resultatet'], assumptions, 'left wrap')}

<h2 id="s6">6. Kontroller mot andra källor</h2>
<h3>Regeringens egen beräkning för ny kärnkraft</h3>
<p>Samma kod, med regeringens förutsättningar: ${nf(N.capex)} miljoner kr/MW, ${N.build} års byggtid, ${N.life} års drift, 89 % tillgänglighet, drift ${nf(N.om, 1)} öre/kWh, elpris ${N.market} öre och ${nf((N.capture - 1) * 100)} % bättre betalt än medelpriset. Källa: ${L.prop}.</p>
${table(['', 'Vår kod', 'Regeringen'], [['Kostnad vid 7 % real avkastning före skatt, öre/kWh', nf(costPerKWh(N.capex, N.hours, N.om, .07, N.life, N.build, 0)), '110'], ['Kostnad i 2025 års priser (83 Mkr/MW), öre/kWh', nf(nuke(83, 7)), '113'], ['Samma med 100 Mkr/MW', nf(nuke(100, 7)), '133'], ['Samma med 10 års byggtid', nf(nuke(83, 10)), '124'], ['Båda samtidigt', nf(nuke(100, 10)), '146'], ['Real avkastning på projektet med 80 öre i 40 år', pct(w.project), '4 %']])}
<p>Att 110 öre gäller före skatt är vår tolkning, för då stämmer siffrorna. Med vårt krav utan stöd (${nf(S.needWithout * 100, 1)} % efter skatt) blir kostnaden ${nf(u.cost)} öre.</p>
<h3>Byggkostnad jämfört med studien från Lund</h3>
${table(['Park', 'Djup, m', 'Km till land', 'Vår formel, Mkr/MW', 'Lund, Mkr/MW', 'Skillnad'], [['Kriegers Flak', 28.2, 32.1, 31.6], ['Kattegatt Syd', 37.6, 26.2, 32.1], ['Galene', 48, 20.7, 32.5], ['Poseidon (flytande)', 184, 43.4, 56.8]].map(([n, depth, km, lund]) => { const c = farmCost({ depth, km, floating: depth > COST.maxDepth ? 1 : 0 }), t = c.farm + c.grid; return [n, nf(depth, 1), nf(km, 1), nf(t, 1), nf(lund, 1), '+' + nf((t / lund - 1) * 100) + ' %'] }))}
<p>Källa: ${L.lund}. Studien fann att ingen av parkerna är lönsam utan stöd, men att de tre bottenfasta är det med 80 öre garanterat. <b>Vi kommer fram till ett lägre resultat med garantin.</b> Troliga skäl är att vi räknar med högre byggkostnad, och att kärnkraftens garanti följer årets medelpris. Havsvind får då inte hela 80 öre.</p>
<h3>Produktion jämfört med danska parker</h3>
${table(['Dec 2025 – nov 2026', 'Modellen', 'Verkligheten', 'Korrelation'], [['Pris i SE4 över 10 €/MWh (90 % av tiden)', '39,7 %', '40,0 %', '0,96'], ['Pris på 10 €/MWh eller lägre', '52,7 %', '35,1 %', '0,64']])}
<p>Danska Kriegers Flak, Rødsand 2 och Nysted, timme för timme, som andel av full kapacitet. Förlusterna på ${nf(OTHER_LOSSES * 100)} % är valda för att nivån ska stämma, så nivån är inte ett oberoende bevis. Korrelationen är det.</p>

<h2 id="s7">7. Känslighet</h2>
<p>Så många av parkerna som byggs går ihop med kärnkraftens villkor och betalda kablar om ett antagande ändras:</p>
${table(['Ändring', ...SHARES], [['Som på sajten', {}], ['Bygget kostar 20 % mindre', { scale: .8 }], ['Bygget kostar 10 % mindre', { scale: .9 }], ['Bygget kostar 10 % mer', { scale: 1.1 }], ['Bygget kostar 20 % mer', { scale: 1.2 }], ['Garantin är 70 öre', { strike: 70 }], ['Garantin är 90 öre', { strike: 90 }], ['Garantin är 100 öre', { strike: 100 }], ['Bottenfast bara ned till 50 m', { maxDepth: 50 }], ['Bottenfast bara ned till 60 m', { maxDepth: 60 }], ['Krav på 3 % avkastning', { need: .03 }], ['Krav på 5 % avkastning', { need: .05 }]].map(([n, ch]) => [n, ...[.1, .5, 1].map(q => wins(q, BOTH, ch))]))}
<p><b>Resultatet är känsligt.</b> Många parker ligger nära gränsen, så antalet som går ihop ska läsas som ungefär så många, inte som ett exakt svar. Katalogen anger själv ±10 % för kostnaderna 2025.</p>
<p><b>Elpriset påverkar svaret mest.</b> Så många av ${base.length} parker går ihop med tre olika elpriser. ”Verkligt pris” är priset som det var, utan att någon park sänker det. ”En och en” är när varje park byggs ensam och bara sänker priset själv.</p>
${table(['Stöd', 'Verkligt pris', 'En och en', 'Alla ' + base.length + ' byggs'], [['Inget', 0, false], ['Bara kablarna', 0, true], ['Som kärnkraft', 1, false], ['Som kärnkraft, och kablarna', 1, true], ['Minimipris', 2, false], ['Minimipris, och kablarna', 2, true]].map(([n, aid, cables]) => [n, ...[0, 'own', 1].map(q => wins(q, { aid, cables }))]))}
<p><b>Urvalet påverkar svaret.</b> Parkerna som byggs bedöms tillsammans, med elpriserna som blir då. Knappen ”Bara de som hade lönat sig” väljer dem som går ihop. Byggs bara de blir elpriset högre. Garantin betalar då mindre, och avdraget för att elen säljs när det blåser blir större i öre. Så många går ihop i de två fallen, med kärnkraftens villkor och betalda kablar:</p>
${table(['Byggs', 'Går ihop', 'Av dem, om bara de byggs'], [.1, .5, 1].map((q, i) => { const won = builtAt(q, BOTH).filter(f => eco(f, q, BOTH).win), P = pricesWith(won); return [SHARES[i].replace(' byggs', ''), won.length, won.filter(f => farmEconomy(f, paid(f, P), BOTH).win).length] }))}

<h2 id="s8">8. Indata för varje park</h2>
${table(['Park', 'Område', 'Verk', 'MW', 'MW antagen', 'km²', 'Mitt (lat, lon)', 'Djup, m (min–medel–max)', 'Djuppunkter', 'Flytande', 'Km till land', 'TWh modell', 'TWh plan', 'Källa'], list.map(f => { const s = seaOf(f), d = f.sea.d; return [esc(f.name) + (f.paused ? ' (pausad)' : sum.overlap[f.id] ? ' (överlappar)' : ''), f.zone, f.turbines, nf(f.mw), f.basis === 'assumed' ? 'ja' : 'nej', nf(f.km2), `${nf(f.c[1], 3)}, ${nf(f.c[0], 3)}`, `${Math.min(...d)}–${nf(s.mean)}–${Math.max(...d)}`, d.length, nf(s.floating * 100) + ' %', nf(f.sea.km), nf(sum.year[f.id], 2), [...new Set(f.twh)].map(x => nf(x, x % 1 ? 1 : 0)).join('–'), a(f.url, 'länk')] }))}
<p>Andelen flytande är andelen av djuppunkterna som är djupare än ${COST.maxDepth} meter. Djup från ${L.depth}. Avstånd räknas från parkens mitt till fastlandet i Natural Earth, inte till Öland eller Gotland.</p>

<h2 id="s9">9. Prismodellen</h2>
<p>Poissonregression (log-länk) på timdata, ${sum.period[0]} till ${sum.period[1]}. Beroende variabel är spotpriset i varje område, där negativa priser sätts till noll. Förklarande variabler: svensk vindkraft i norr och söder, elanvändning, kärnkraft, vindkraft i Danmark, Finland och Tyskland, tysk solkraft, tyskt elpris, månad, tid på dygnet i steg om tre timmar, och helg.</p>
${table(['Område', 'a (norr), per GW', 'intervall', 'b (söder), per GW', 'intervall', 'R²'], Z.map(z => { const c = sum.coef[z]; return [z, nf(c.north, 4), c.north_range.map(x => nf(x, 3)).join(' till '), nf(c.south, 4), c.south_range.map(x => nf(x, 3)).join(' till '), nf(c.r2, 2)] }))}
<ul><li>Intervallen kommer från 24 omräkningar på slumpade veckor. De visar ungefär ett 90-procentigt intervall.</li><li>a för SE4 skattades till +0,020 och är satt till noll, för att mer vind inte rimligen höjer priset.</li><li>Skattat på varannan vecka och prövat på de andra förklarar modellen 60–78 % av variationen.</li><li>Tyskt elpris är med som förklaring, men påverkas också av svensk vind. Det kan göra sambanden för svaga.</li><li>Högsta uppmätta vindkraft: ${nf(sum.observed.northMax, 1)} GW i norr och ${nf(sum.observed.southMax, 1)} GW i söder. Allt däröver är extrapolering.</li></ul>
<p>Medelpris om 50 % byggs, valda med kärnkraftens villkor och betalda kablar, med intervallets svagaste och starkaste samband:</p>
${table(['öre/kWh', ...Z], [['Svagaste', 1], ['Som på sajten', null], ['Starkaste', 0]].map(([n, i]) => { const c = i === null ? sum.coef : Object.fromEntries(Z.map(z => [z, { north: Math.min(0, sum.coef[z].north_range[i]), south: sum.coef[z].south_range[i] }])), P = yearSeries(year, builtAt(.5, BOTH), 1, c); return [n, ...Z.map(z => nf(mean([...P[z]]) * sum.rate / 10, 1))] }))}

<h2 id="s10">10. Vind under fler år</h2>
<p>Sajtens sida om havsvind säger att parkerna tillsammans aldrig stod helt stilla. Det är prövat på ${days.years.length + 1} år. Tidigare år är räknade på ERA5 med vinden på 100 meters höjd × 1,04, alltså en annan vindkälla än resten av sajten.</p>
${table(['År', 'Andel av kapaciteten', 'Timmar med noll', 'Lägsta timme, MW', 'Datum', 'Under 5 % av kapaciteten', 'Sämsta dygn, GWh', 'Bästa dygn, GWh'], [...days.years.map(y => [y.y, nf(y.cf, 1) + ' %', y.zero, nf(y.lowMW), y.lowAt, nf(y.under, 1) + ' % av tiden', `${nf(y.low[1])} (${y.low[0]})`, `${nf(y.high[1])} (${y.high[0]})`]), ['Sajtens år', nf(days.mean / 24 / days.cap * 1e5, 1) + ' %', 0, nf(days.low.mw), days.low.at.slice(0, 10), nf(days.under, 1) + ' % av tiden', `${nf(days.days.low.gwh)} (${days.days.low.date})`, `${nf(days.days.high.gwh)} (${days.days.high.date})`]])}
<p>Den lägsta timmen gav ${nf(Math.min(...days.years.map(y => y.lowMW)))} MW av ${nf(days.cap)} MW. ”Aldrig noll” betyder alltså inte att det alltid kommer en användbar mängd el.</p>

<h2 id="s11">11. Kända brister</h2>
<ul>
<li>Priset vid stora mängder ny vindkraft går inte att mäta. Det påverkar både elpriserna och statens kostnad mycket.</li>
<li>Vi har inte en modell av elnätet. El från parker i norr antas alltid komma fram.</li>
<li>Kostnaderna är schabloner per MW och djup. Ingen park har en egen offert eller projektering bakom siffran.</li>
<li>Årets vind och priser används för ${LIFE} år. Produktionsdata för ekonomin har en upplösning på tre timmar.</li>
<li>Statens kostnad är inte ett samhällsekonomiskt resultat. Lägre elpriser för kunderna och lägre intäkter för annan elproduktion räknas inte in.</li>
<li>Jämförelsen med kärnkraft bygger på regeringens exempel och ett elpris på ${N.market} öre. Parkerna räknas med det senaste årets priser. De två är därför inte fullt jämförbara.</li>
<li>Det verkliga avtalet med Videberg Kraft är inte offentligt i alla delar och kan skilja sig från exemplet.</li>
</ul>

<h2 id="s12">12. Källor</h2>
${table(['Vad', 'Källa'], [['Vind, nu och bakåt', a('https://open-meteo.com/en/docs', 'Open-Meteo') + ': forecast, historical-forecast och ERA5'], ['Effektkurva', L.iea], ['Parkernas områden', a('https://emodnet.ec.europa.eu/en/human-activities', 'EMODnet Human Activities')], ['Havsdjup', L.depth], ['Kustlinjer', a('https://www.naturalearthdata.com/', 'Natural Earth 1:10 m')], ['Ansökningar och beslut', a('https://www.regeringen.se/regeringens-politik/miljo-och-klimat/havsbaserad-vindkraft/', 'Regeringskansliet')], ['Elpriser, dag', a('https://www.elprisetjustnu.se/elpris-api', 'Elpriset just nu')], ['Elpriser, år, samt tysk och finsk produktion', a('https://www.energy-charts.info/', 'Energy-Charts')], ['Svensk produktion och användning', a('https://opendata.esett.com/', 'eSett')], ['Dansk produktion', a('https://www.energidataservice.dk/', 'Energi Data Service')], ['Växelkurs', a('https://frankfurter.dev/', 'Frankfurter (ECB)')], ['Kostnader', L.dea + ' (' + a('https://ens.dk/media/8614/download', 'katalog') + ', ' + a('https://ens.dk/media/8615/download', 'datablad') + ')'], ['Stödet till kärnkraft', L.prop + ', ' + L.pm + ', ' + L.lag], ['Jämförande studie', L.lund]], 'left')}

<h2 id="s13">13. Källkod</h2>
<p>All produktion, alla priser och all ekonomi på sajten kommer från de här två filerna.</p>
<details><summary>model.js: vind, skuggning, effekt och pris</summary><pre>${esc(modelCode)}</pre></details>
<details><summary>economy.js: kostnader, stöd och lönsamhet</summary><pre>${esc(economyCode)}</pre></details>`

function steps() {
  const f = farms.find(x => x.id === state.id), q = state.q === 'own' ? 'own' : state.q / 100, p = paid(f, paidBy(f, q, state)), twh = sum.year[f.id], s = seaOf(f), c = farmCost(s), e = eco(f, q, state), m = EUR * PRICES, dc = s.km > COST.maxAC, need = state.aid ? S.need : S.needWithout, A = annuity(need, LIFE), B = spent(need, BUILD), n = v => nf(v, 2)
  const capital = e.cost - e.om
  $('steps').innerHTML = table(['Steg', 'Uträkning', 'Resultat'], [
    ['Fullasttimmar', `${n(twh)} TWh × 1 000 000 / ${nf(f.mw)} MW`, nf(e.hours) + ' h/år'], ['Andel av full kapacitet', `${nf(e.hours)} / 8 760`, pct(e.hours / 8760)], ['Djup och andel flytande', `${f.sea.d.length} djuppunkter, gräns ${COST.maxDepth} m`, `${nf(s.mean)} m, ${nf(s.floating * 100)} % flytande`],
    ['Parken, Mkr/MW', `(${n(COST.develop + (COST.developFloating - COST.develop) * s.floating)} + ${n(COST.turbine)} + ${n(COST.array)} + ${n(s.floating * COST.floating + (1 - s.floating) * (COST.foundation + COST.perMetre * s.depth))} fundament) M€ × ${n(m)}`, n(c.farm)],
    ['Anslutningen, Mkr/MW', `(${n(dc ? COST.substationDC : COST.substation)} + ${nf((dc ? COST.cableDC : COST.cable) * 1000, 2)} × ${nf(s.km)} km / 1 000) M€ × ${n(m)}`, n(c.grid)],
    ['Bolaget betalar, Mkr/MW', state.cables ? 'parken, staten betalar anslutningen' : 'parken + anslutningen', n(e.capex)],
    ['Drift, öre/kWh', `${nf(c.fixedOM, 3)} Mkr × 100 000 / ${nf(e.hours)} + ${nf(c.variableOM, 1)}`, nf(e.om, 1)],
    ['A och B', `real avkastning ${pct(need)}, ${LIFE} år, ${BUILD} byggår`, `${nf(A, 3)} och ${nf(B, 3)}`],
    ['Kapital, öre/kWh', `${n(e.capex)} × (${nf(B, 3)} − ${nf(TAX, 3)} × ${nf(A, 3)} / ${LIFE}) / (${nf(1 - TAX, 3)} × ${nf(A, 3)}) × 100 000 / ${nf(e.hours)}`, nf(capital, 1)],
    ['<b>Kostar, öre/kWh</b>', `${nf(capital, 1)} + ${nf(e.om, 1)}`, `<b>${nf(e.cost, 1)}</b>`], [`Årets medelpris i ${f.zone.replace('/', ' och ')}, öre/kWh`, q === 'own' ? 'om bara den här parken byggs' : !q ? 'verkligt pris, utan nya parker' : q === 1 && base.includes(f) ? `om alla ${base.length} parker byggs` : `om ${q === 1 ? `alla ${base.length} parker` : `de ${count(q)} mest lönsamma`} byggs${builtAt(q, state).includes(f) ? ', där den här ingår' : ' och den här dessutom'}`, nf(p.avg, 1)], ['Medelpris när parken producerar, öre/kWh', 'vägt med produktionen', nf(p.got, 1)],
    ['<b>Får, öre/kWh</b>', state.aid === 2 ? `minst ${S.strike} öre varje timme, vägt med produktionen` : state.aid ? `${nf(p.got, 1)} + (${S.strike} − ${nf(p.avg, 1)})` : 'bara marknadspriset', `<b>${nf(e.price, 1)}</b>`], ['<b>Resultat, öre/kWh</b>', `${nf(e.price, 1)} − ${nf(e.cost, 1)}`, `<b>${nf(e.margin, 1)}</b>`], ['Resultat, miljarder kr/år', `${nf(e.margin, 1)} × ${n(twh)} / 100`, n(e.year)],
    ['Statens prisstöd, miljarder kr/år', state.aid === 2 ? `(${nf(e.price, 1)} − ${nf(p.got, 1)}) × ${n(twh)} / 100` : state.aid ? `(${S.strike} − ${nf(p.avg, 1)}) × ${n(twh)} / 100` : 'ingen', n(e.state)], ['Hela bygget och anslutningen, miljarder kr', `parken ${nf(f.mw)} MW fullt utbyggd`, `${nf(e.invest, 1)} varav ${nf(e.grid, 1)}`], ['Real avkastning, projektet / ägarna', state.aid ? `lån ${nf(S.loan * 100)} %` : 'utan lån', `${pct(e.project)} / ${pct(e.owners)}`]], 'left')
}
$('farm').value = state.id; $('share').value = state.q
$('farm').onchange = e => { state.id = e.target.value; steps() }; $('share').onchange = e => { state.q = e.target.value === 'own' ? 'own' : +e.target.value; steps() }; $('xaid').onchange = e => { state.aid = +e.target.value; steps() }; $('xcab').onchange = e => { state.cables = e.target.checked; steps() }; steps()
const save = (name, text, type) => { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob([text], { type })); l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 1e4) }
$('csv').onclick = () => { // semicolons and decimal commas, as Swedish Excel expects
  const num = (v, d = 2) => v === null ? '' : typeof v === 'number' ? String(+v.toFixed(d)).replace('.', ',') : v, cols = ['id', 'namn', 'elområde', 'pausad', 'överlappar', 'verk', 'MW', 'MW_antagen', 'km2', 'lat', 'lon', 'djup_medel_m', 'andel_flytande', 'km_till_land', 'TWh', 'fullasttimmar', 'park_Mkr_per_MW', 'anslutning_Mkr_per_MW', ...['0%', '10%', '50%', '100%', 'ensam'].flatMap(q => ['utan_stöd', 'kärnkraftens_villkor_och_kablar', 'minimipris_och_kablar'].flatMap(s => ['kostar', 'får', 'projektavkastning'].map(k => `${k}_${s}_${q}`)))]
  const rows = list.map(f => { const s = seaOf(f), c = farmCost(s); return [f.id, f.name, f.zone, f.paused ? 1 : 0, sum.overlap[f.id] ?? '', f.turbines, f.mw, f.basis === 'assumed' ? 1 : 0, f.km2, num(f.c[1], 4), num(f.c[0], 4), s.mean, s.floating, s.km, sum.year[f.id], sum.year[f.id] * 1e6 / f.mw, c.farm, c.grid, ...[0, .1, .5, 1, 'own'].flatMap(q => [NONE, BOTH, MINI].flatMap(x => { const e = eco(f, q, x); return [e.cost, e.price, e.project === null ? null : num(e.project, 4)] }))].map(v => num(v)) })
  save('havsvind-parker.csv', '\ufeff' + [cols, ...rows].map(r => r.join(';')).join('\r\n'), 'text/csv')
}
$('json').onclick = () => save('havsvind-data.json', JSON.stringify({ note: 'year: n steps of three hours from period[0] 00 UTC, base64. cf: one byte per step, 0-250 = 0-100 % of capacity. price: 16-bit integers, 0.1 EUR/MWh. rate: SEK per EUR.', farms, summary: sum, year: raw, days }), 'application/json')
if (location.hash) document.querySelector(location.hash)?.scrollIntoView()
