// The documentation page (#metod). Numbers come from the same data files and model as the site.
import { SUPPORT, LIFE, COST, NUCLEAR, nuclearEconomy } from './economy.js'
export function methodPage({ farms: every, sum, nf, esc, powerShare, losses, newPrice }) {
  const farms = every.filter(f => !f.paused), stopped = every.filter(f => f.paused), day = d => new Date(d + 'T12:00Z').toLocaleDateString('sv-SE', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' })
  const Z = ['SE1', 'SE2', 'SE3', 'SE4'], pc = (v, d = 0) => nf((1 - Math.exp(v)) * 100, d), o = sum.observed, L = 1 - losses
  const name = id => esc(farms.find(f => f.id === id).name), v = 8, mw = 15 * powerShare(v), span = (a, d = 0) => `${pc(a[1], d)}–${pc(a[0], d)}`
  const coef = (z, k) => sum.coef[z][k] ? `${pc(sum.coef[z][k])} % (${span(sum.coef[z][k + '_range'])})` : 'ingen'
  return `<p><a href="#">← Tillbaka till kartan</a></p>
<h1 tabindex="-1">Så räknar vi</h1>
<p>Sajten svarar på tre frågor: hur mycket el de nekade havsvindparkerna skulle ha kunnat producera i den vind som faktiskt blåste, hur mycket lägre elpriset då kunde ha varit, och om parkerna hade lönat sig. Produktionen kan vi räkna ut ganska säkert. Priset och lönsamheten är betydligt osäkrare.</p>

<h2>1. Parkerna</h2>
<p>Listan kommer från Regeringskansliets förteckning över ansökningar om havsbaserad vindkraft. Vi tar med de 26 som fick avslag mellan juli 2023 och juli 2026.</p>
<ul>
<li><b>Områden:</b> gränserna kommer från EU:s havsdatabas EMODnet. Stora Middelgrund följer koordinaterna i regeringsbeslutet. Långgrund är avritad från bolagets karta. Lambda North är den norra delen av det större Lambda-området, anpassad efter antalet verk.</li>
<li><b>Antal verk:</b> det högsta antalet i ansökan eller i bolagets egna uppgifter.</li>
<li><b>Kapacitet:</b> uppgiven där vi har hittat den. Annars antar vi 15 MW per verk, eller 20 MW om 15 MW inte räcker för den produktion bolaget planerade.</li>
<li><b>Placering:</b> verken är jämnt utspridda över området. De verkliga positionerna var inte bestämda.</li>
<li><b>Elområde:</b> varje park räknas till det elområde den ligger närmast. Var parkerna skulle ha anslutits till elnätet var sällan bestämt, så det är vår bedömning.</li>
</ul>
<p>Fyra grupper av ansökningar gäller helt eller delvis samma hav: ${sum.groups.map(g => g.slice(0, -1).map(name).join(', ') + ' och ' + name(g.at(-1))).join('; ')}. De hade inte kunnat byggas fullt ut samtidigt. Från början räknar sidan därför bara med den park i varje grupp som har störst planerad produktion.</p>

<h2>2. Vinden</h2>
<p>Vinden hämtas från Open-Meteo för mitten av varje park. Vi använder medelvärdet av vinden på 120 och 180 meters höjd, vilket motsvarar ungefär 150 meter, där navet på ett modernt havsvindkraftverk sitter. Värdet för ”just nu” uppdateras var femtonde minut. För en dag bakåt i tiden används timvärden ur arkivet för samma vädermodeller.</p>

<h2>3. Från vind till el</h2>
<p>Varje verk följer effektkurvan för ett 15 MW referensverk från Internationella energiorganet, IEA:</p>
<div class="scroll"><table><thead><tr><th>Vind, m/s</th>${[3, 5, 7, 8, 9, 10, 10.6, 25].map(x => `<th>${nf(x, x % 1 ? 1 : 0)}</th>`).join('')}</tr></thead><tbody><tr><td>Andel av full effekt</td>${[3, 5, 7, 8, 9, 10, 10.6, 25].map(x => `<td>${nf(powerShare(x) * 100)} %</td>`).join('')}</tr></tbody></table></div>
<p>Under 3 m/s står verket still. Från 10,6 m/s ger det full effekt, och över 25 m/s stängs det av.</p>
<code class="f">effekt = verkets maxeffekt × andel enligt kurvan × ${nf(L, 2)}</code>
<p>Faktorn ${nf(L, 2)} är förluster på ${nf(losses * 100)} % i kablar och vid driftstopp. <b>Exempel:</b> vid ${v} m/s ger ett verk på 15 MW ungefär 15 × ${nf(powerShare(v), 2)} × ${nf(L, 2)} = ${nf(mw * L, 1)} MW.</p>

<h2>4. Verken skymmer varandra</h2>
<p>Bakom ett verk blåser det svagare. Vi räknar ut det för varje verk med Jensens vakmodell, utifrån vindriktningen:</p>
<code class="f">vindminskning = (1 − √(1 − Ct)) × (r / (r + 0,05 × avstånd))²</code>
<p>Här är r rotorns radie och Ct hur hårt rotorn bromsar vinden: 0,8 upp till full effekt, därefter lägre. Skyms ett verk av flera läggs minskningarna ihop som roten ur summan av kvadraterna. Vi räknar inte med att en park kan skymma en annan.</p>

<h2>5. Kontroll mot verkliga havsvindparker</h2>
<p>Vi har räknat ut produktionen för tre danska parker i södra Östersjön (Kriegers Flak, Rødsand 2 och Nysted) med samma modell, men med deras egna verk. Resultatet jämfördes timme för timme med den verkliga produktionen under ett år.</p>
<div class="scroll"><table><thead><tr><th>Dec 2025 – nov 2026</th><th>Modellen</th><th>Verkligheten</th><th>Samvariation</th></tr></thead><tbody>
<tr><td>Pris i SE4 över 10 €/MWh (90 % av tiden)</td><td>39,7 %</td><td>40,0 %</td><td>0,96</td></tr><tr><td>Pris på 10 €/MWh eller lägre</td><td>52,7 %</td><td>35,1 %</td><td>0,64</td></tr></tbody></table></div>
<p>Siffrorna visar produktionen som andel av full kapacitet. Samvariation 1 betyder perfekt följsamhet.</p>
<ul>
<li>Vid normala priser stämmer modellen mycket väl. Förlusterna i avsnitt 3 är justerade från 8 till ${nf(losses * 100)} % med hjälp av den här jämförelsen, så den genomsnittliga nivån är inte ett oberoende bevis. Att modellen följer svängningarna är det.</li>
<li>När priset är nära noll producerar de verkliga parkerna ungefär en tredjedel mindre än vinden räcker till, troligen för att de stänger av. <b>Sidan visar därför möjlig produktion, inte vad som säkert hade sålts.</b></li>
</ul>
<p>För de ${sum.tot.count} parkerna utan överlapp ger modellen ${nf(sum.tot.twh)} TWh för det senaste året. Bolagens egna planer summerar till ${nf(sum.tot.stated)} TWh.</p>

<h2>6. Elpriset</h2>
<p>Vi har jämfört ett år av timpriser i SE1–SE4 med hur mycket vindkraft Sverige faktiskt producerade. Jämförelsen tar hänsyn till elanvändning, kärnkraft, vindkraft i Danmark, Finland och Tyskland, tysk solkraft, tyskt elpris, månad, tid på dygnet och helg. Metoden är en Poissonregression, där varje extra gigawatt sänker priset med en viss procent:</p>
<code class="f">nytt pris = verkligt pris × e^(a × GW i norr + b × GW i söder)</code>
<p>Så mycket sänkte en extra gigawatt vindkraft priset. Osäkerheten står inom parentes.</p>
<div class="scroll"><table><thead><tr><th>Elområde</th><th>1 GW i norr (SE1, SE2)</th><th>1 GW i söder (SE3, SE4)</th></tr></thead><tbody>${Z.map(z => `<tr><td>${z}</td><td>${coef(z, 'north')}</td><td>${coef(z, 'south')}</td></tr>`).join('')}</tbody></table></div>
<p><b>Exempel:</b> om elen i SE3 kostar 100 öre och parkerna i söder ger 1 GW blir priset ungefär ${nf(newPrice(100, 'SE3', 0, 1, sum.coef))} öre. Med 3 GW blir det ungefär ${nf(newPrice(100, 'SE3', 0, 3, sum.coef))} öre.</p>
<ul>
<li><b>Överföring mellan elområdena</b> ingår bara indirekt. Sambanden ovan bygger på hur priserna har påverkats med dagens elnät. Därför sänker vind i norr priset mycket i SE1 och SE2 men knappt alls i söder, dit elen ofta inte får plats i ledningarna. Vi räknar inte ut hur mycket el som faktiskt kan överföras varje timme.</li>
<li>För SE4 gav beräkningen en liten prishöjning av vindkraft i norr. Det saknar rimlig förklaring, så vi räknar med noll.</li>
<li>Är priset redan noll eller negativt lämnar vi det oförändrat.</li>
<li>Alla priser är spotpriser utan moms, energiskatt och nätavgift. Årstabellen är omräknad med årets genomsnittliga eurokurs, ${nf(sum.rate, 2)} kronor.</li>
</ul>

<h2>7. Så säker är prisberäkningen</h2>
<p>Modellen förklarar ${nf(Math.min(...Z.map(z => sum.coef[z].r2)) * 100)}–${nf(Math.max(...Z.map(z => sum.coef[z].r2)) * 100)} % av prisets svängningar. När den bara fick lära sig av varannan vecka och sedan gissa de andra veckorna förklarade den ${OOS} %.</p>
<p><b>Den stora osäkerheten är mängden.</b> Sverige har som mest haft ${nf(o.northMax, 1)} GW vindkraft i norr och ${nf(o.southMax, 1)} GW i söder samtidigt. Alla parker tillsammans ger flera gånger mer. Där fortsätter vi ett mönster som ingen har kunnat mäta. Riktningen är rimlig, men den exakta nivån går inte att veta. Sidan varnar när du hamnar utanför det uppmätta.</p>
<p>Det här räknar vi inte med:</p>
<ul>
<li>att parker stänger av när priset är lågt</li>
<li>att elanvändning och export ökar när elen blir billig</li>
<li>att vattenkraften sparar vatten, vilket kan sänka priset även när det inte blåser</li>
<li>hur mycket el ledningarna mellan elområdena och till grannländerna klarar, och att elnätet kan byggas ut. Med så mycket ny vindkraft blir det oftare fullt, så el från parkerna i norr hade ibland inte kommit fram</li>
<li>att färre parker byggs om priserna blir för låga</li>
</ul>
<p><b>10 % och 50 % är de parker som ligger bäst till.</b> Av 20 parker är 10 % två parker och 50 % tio, och de byggs fullt ut. Vi väljer dem som hade haft bäst resultat i öre per kWh om de byggts ensamma, med det stöd som är valt. Går ingen ihop blir det de som är närmast. Byter du stöd kan därför andra parker väljas, och då ändras även elpriset. Vilka de är ser du på kartan och i listan, där du också kan bocka i och ur parker själv.</p>

<h2>8. En vald dag</h2>
<p>När du väljer en dag hämtas vinden och elpriserna för just den dagen, och allt räknas om. Datumet står i sidans adress, så du kan länka till en viss dag. Produktionen visas då som medelvärde och dygnssumma. Tabellen ”Medelpris” visar dygnets medelpris om 10, 50 eller 100 % av parkerna hade byggts. För i dag gäller den hela dygnet, med vindprognosen för de timmar som är kvar. I dagväljaren är ”högsta pris” dygnets dyraste kvart i det valda elområdet, och ”medelvind” är dygnets medelvind på 150 meters höjd för de 26 nekade parkerna.</p>

<h2>9. Parker som pausades</h2>
<p>Från 2022 hade Svenska kraftnät i uppdrag att bygga ut stamnätet till havs, vilket skulle göra det billigare att ansluta havsvind. <a href="https://data.riksdagen.se/dokument/hda1dnr1641">Regeringen tog bort uppdraget 2023</a>. Bolagen får i stället betala hela anslutningen själva, ungefär 15–30 % av vad en park kostar.</p>
<p>Två parker med tillstånd har sedan stoppats av ett bolag som själv angav det saknade elnätet till havs som ett huvudskäl. De visas i lila. De ingår inte i de 26 och räknas bara med om du väljer det.</p>
<div class="scroll"><table><thead><tr><th>Park</th><th>Tillstånd</th><th>Pausad</th><th>Verk</th><th>MW</th><th>Plan, TWh/år</th><th>Modellen</th><th>Källor</th></tr></thead><tbody>${stopped.map(f => `<tr><td>${esc(f.name)}</td><td>${day(f.date)}</td><td>${day(f.paused.date)}</td><td>${f.turbines}</td><td>${nf(f.mw)}</td><td>${nf(f.twh[0], 1)}</td><td>${nf(sum.year[f.id], 1)}</td><td><a href="${esc(f.url)}">parken</a>, <a href="${esc(f.paused.url)}">pausen</a></td></tr>`).join('')}</tbody></table></div>
<ul>
<li><b>Kriegers Flak</b> fick tillstånd av den förra regeringen. Vattenfall kallade anslutningen den viktigaste förutsättningen för att bygga parken.</li>
<li><b>Vidar</b> fick tillstånd i juli 2026. Dagen efter sade Vattenfalls vd att kalkylen inte går ihop, för att det saknas ett stamnät till havs och för att elpriset är för lågt.</li>
<li><b>Kablarna är inte hela förklaringen.</b> Vid samma tillfälle sade vd:n att havsvind inte skulle bli lönsam ens om stödet till anslutningen kom tillbaka.</li>
<li><b>Parker vi inte har tagit med:</b> <a href="https://www.ox2.com/sv/sverige/projekt/galatea-galene">Galene bromsades 2026</a>, men OX2 hänvisar till ekonomin och det politiska stödet i stort. <a href="https://www.nyteknik.se/energi/vindkraftspark-far-ja-men-saftig-nota-kan-satta-stopp-for-satsningen/4348271">Vattenfall har varnat</a> för att även Kattegatt Syd, söder om Ringhals, kan pausas. Parken har tillstånd men <a href="https://www.svt.se/nyheter/inrikes/vattenfalls-vd-inte-lonsamt-att-satsa-pa-vindkraft-i-sverige">fanns i maj 2025 inte med</a> i Vattenfalls investeringsplan till 2029. Vi har inte sett något beslut om paus. <a href="https://www.eolus.com/en/projects/blekinge-offshore">Blekinge Offshore</a> drog tillbaka sin ansökan 2025 efter nej från Försvarsmakten.</li>
<li>Området för Kriegers Flak kommer från EMODnet, där det står under Danmark. Vi räknar med det högsta antalet verk, 50. Grannparkerna på den danska och tyska sidan skymmer en del vind, och det räknar vi inte med.</li>
</ul>

<h2>10. Hade det lönat sig?</h2>
<p>Under ”Räkna själv” jämför vi vad elen från varje park kostar med vad parken får betalt. Du kan välja mellan två prisstöd, och om staten ska betala kablarna:</p>
<ul>
<li><b>Samma stöd som ny kärnkraft.</b> Enligt regeringens förslag lånar staten ut ${nf(SUPPORT.loan * 100)} % av bygget till låg ränta. Staten garanterar också ett pris på ${SUPPORT.strike} öre/kWh i ${SUPPORT.years} år. Garantin betalar skillnaden mellan ${SUPPORT.strike} öre och årets medelpris i elområdet. Blir elen dyrare än så betalar bolaget till staten.</li>
<li><b>Minimipris.</b> Bolaget får samma lån, men staten fyller på upp till ${SUPPORT.strike} öre varje timme som elen är billigare. Bolaget behåller allt när den är dyrare. Det är vår jämförelse och inget som kärnkraften erbjuds. Det kostar staten mer.</li>
<li><b>Staten betalar kablarna.</b> Då försvinner transformatorstationen och kabeln till land ur bolagets kostnad. Det liknar det som var planerat innan uppdraget togs bort 2023.</li>
</ul>
<p><b>Kostnaden</b> kommer från Energistyrelsen i Danmark. Den beror på havsdjupet och avståndet till land. Ner till ${COST.maxDepth} meter räknar vi med att verken står på botten. Är det djupare måste de flyta, och ett flytande fundament kostar ungefär fem gånger så mycket. Drift ingår, liksom ${LIFE} års livslängd.</p>
<p><b>Avkastningen</b> ingår också i kostnaden. Utan stöd räknar vi med ${nf(SUPPORT.needWithout * 100, 1)} % per år utöver inflationen, med stöd ${nf(SUPPORT.need * 100)} %. Den lägre nivån är regeringens antagande för kärnkraft, eftersom staten tar över en del av risken.</p>
<p><b>Havsvind får inte hela ${SUPPORT.strike} öre med garantin.</b> Elen är billigare än vanligt när det blåser, och garantin följer årets medelpris. Kärnkraft påverkas inte på samma sätt.</p>
<p><b>Dyra timmar räknas med.</b> Parken säljer alltid till timmens pris, även när det är högre än ${SUPPORT.strike} öre. Kärnkraftens garanti är ändå inget rent minimipris: den jämför med hela årets medelpris. Är medelpriset över ${SUPPORT.strike} öre betalar bolaget mellanskillnaden till staten.</p>
<p><b>Med kärnkraftens garanti kan fler parker gå ihop när mer byggs.</b> Priset faller då för alla, och garantin fyller på. Med minimipris går i stället en mindre del av dem ihop, för då försvinner de dyra timmarna som bolaget annars tjänar på. I båda fallen betalar staten, och kostnaden per år växer snabbt.</p>
<p><b>”Tillsammans” eller ”En och en”.</b> Elpriset som parken får är inte priset som det var, utan priset sedan den nya vindkraften har sänkt det. Med ”Tillsammans” gör alla valda parker det. Med ”En och en” räknas varje park som om den byggs fullt ut och ingen av de andra finns. Då sänks priset bara av parkens egen el.</p>
<p><b>”Räkna bara med parkerna som går ihop”</b> väljer bland parkerna som byggs dem som går ihop, tillsammans eller var för sig. Byggs bara de valda blir elpriset ett annat, och då kan några av dem sluta gå ihop. Sajten skriver ut hur många. På kartan visar färgen resultatet i öre per kWh: grönt går ihop, orange går inte ihop. Valda parker har stark färg och hel kant, de andra är bleka med prickad kant.</p>
<p><b>Jämförelsen med kärnkraft</b> bygger på regeringens eget exempel, ${nf(NUCLEAR.capex)} miljoner kronor per MW och ett elpris på ${NUCLEAR.market} öre. Vår beräkning ger ${nf(nuclearEconomy(true).project * 100, 1)} % avkastning med stödet, och regeringen räknade med 4 %. De verkliga villkoren för det första avtalet är inte offentliga i alla delar.</p>
<p>Det här är det osäkraste på sajten:</p>
<ul>
<li>Vi använder det senaste årets elpriser för hela livslängden.</li>
<li>Många parker ligger nära gränsen. Blir bygget 10 % dyrare går betydligt färre ihop.</li>
<li>Kostnader för rivning, is, svår botten och elnätet på land ingår inte.</li>
<li>Staten får inte tillbaka något i beräkningen, men lägre elpriser är en vinst för dem som köper el. Den räknar vi inte in.</li>
</ul>
<p>Källor: <a href="https://www.regeringen.se/contentassets/06039e8504de48ad83de3829d101d6f9/finansiering-och-riskdelning-vid-investeringar-i-ny-karnkraft-prop.-202425150.pdf">regeringens proposition om kärnkraft</a>, <a href="https://ens.dk/en/analyses-and-statistics/technology-data-generation-electricity-and-district-heating">danska Energistyrelsens kostnadskatalog</a>, <a href="https://emodnet.ec.europa.eu/en/bathymetry">havsdjup från EMODnet</a> och <a href="https://lup.lub.lu.se/student-papers/record/9200319/file/9200432.pdf">en studie från Lunds universitet</a>.</p>

<h2>11. Alla nekade parker och källor</h2>
<div class="scroll"><table><thead><tr><th>Park</th><th>Verk</th><th>MW</th><th>MW per verk</th><th>Planerat, TWh/år</th><th>Modellen, TWh</th><th>Källa</th></tr></thead><tbody>${[...farms].sort((a, b) => a.name.localeCompare(b.name, 'sv')).map(f => `<tr><td>${esc(f.name)}</td><td>${f.turbines}</td><td>${nf(f.mw)}${f.basis === 'assumed' ? '*' : ''}</td><td>${nf(f.unit, f.unit % 1 ? 1 : 0)}</td><td>${[...new Set(f.twh)].map(x => nf(x, x % 1 ? 1 : 0)).join('–')}</td><td>${nf(sum.year[f.id], 1)}</td><td><a href="${esc(f.url)}">länk</a></td></tr>`).join('')}</tbody></table></div>
<p>* Antagen kapacitet. ”Modellen” gäller december 2025 – november 2026.</p>
<h2>12. Datakällor</h2>
<ul>
<li><a href="https://open-meteo.com/">Open-Meteo</a>: vind, nu och bakåt i tiden</li>
<li><a href="https://www.elprisetjustnu.se/">Elpriset just nu.se</a>: elpriser för dagen och valda dagar</li>
<li><a href="https://www.energy-charts.info/">Energy-Charts</a>: prishistorik samt tysk och finsk vindkraft</li>
<li><a href="https://opendata.esett.com/">eSett</a>: svensk elproduktion och elanvändning</li>
<li><a href="https://www.energidataservice.dk/">Energi Data Service</a>: dansk vindkraft</li>
<li><a href="https://emodnet.ec.europa.eu/en/human-activities">EMODnet</a>: parkernas områden</li>
<li><a href="https://www.regeringen.se/regeringens-politik/miljo-och-klimat/havsbaserad-vindkraft/">Regeringskansliet</a>: ansökningar och beslut</li>
<li>Natural Earth: kustlinjer</li>
</ul>
<p><a href="#">← Tillbaka till kartan</a></p>`
}
const OOS = '60–78'
