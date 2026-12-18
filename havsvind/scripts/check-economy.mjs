// Checks economy.js against two published results: the government's own nuclear calculation and a Lund University study of Swedish offshore wind.
import {NUCLEAR as N,SUPPORT as S,costPerKWh,returns,farmCost,nuclearEconomy} from '../public/economy.js'
const p=x=>(x*100).toFixed(1)+' %', extra=N.market*(N.capture-1)
console.log('Nuclear, cost at 7 % real: ',costPerKWh(N.capex,N.hours,N.om,.07,N.life,N.build,0).toFixed(0),'öre/kWh before tax (government: 110)')
const r=returns(N.capex,N.hours,N.om,y=>(y<S.years?S.strike:N.market)+extra,{loan:S.loan,life:N.life,build:N.build})
console.log('Nuclear, real return at 80 öre:',p(r.project),'(government: 4 %); owners',p(r.owners))
console.log('Nuclear, cost at 4 % real: ',costPerKWh(N.capex,N.hours,N.om,.04,N.life,N.build).toFixed(0),'öre/kWh')
for(const [n,depth,km,lund] of [['Kriegers Flak',28.2,32.1,31.6],['Kattegatt Syd',37.6,26.2,32.1],['Galene',48,20.7,32.5],['Poseidon',184,43.4,56.8]]){const c=farmCost({depth,km,floating:depth>70?1:0});console.log(n.padEnd(14),(c.farm+c.grid).toFixed(1),'MSEK/MW (Lund:',lund+'), of which connection',p(c.grid/(c.farm+c.grid)),'running',c.fixedOM.toFixed(2),'MSEK/MW a year +',c.variableOM.toFixed(1),'öre/kWh')}
for(const aid of [false,true])console.log('Nuclear on the site,',aid?'with':'without','support:',JSON.stringify(nuclearEconomy(aid)))
// the two ways of counting must agree: a farm paid exactly its cost must return exactly what was required
for(const [capex,hours,om,r] of [[26.1,4041,20,.04],[35.4,3700,21,.0657],[59,4100,39,.04]]){const c=costPerKWh(capex,hours,om,r),got=returns(capex,hours,om,()=>c).project;console.log('Required',p(r),'returned',p(got));if(Math.abs(got-r)>1e-4)throw Error('cost and return disagree')}
