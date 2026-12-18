// Checks economy.js against two published results: the government's own nuclear calculation and a Lund University study of Swedish offshore wind.
import {NUCLEAR as N,SUPPORT as S,costPerKWh,returns,farmCost,nuclearEconomy,farmEconomy,income} from '../public/economy.js'
const p=x=>(x*100).toFixed(1)+' %', extra=N.market*(N.capture-1)
console.log('Nuclear, cost at 7 % real: ',costPerKWh(N.capex,N.hours,N.om,.07,N.life,N.build,0).toFixed(0),'öre/kWh before tax (government: 110)')
const r=returns(N.capex,N.hours,N.om,y=>(y<S.years?S.strike:N.market)+extra,{loan:S.loan,life:N.life,build:N.build})
console.log('Nuclear, real return at 80 öre:',p(r.project),'(government: 4 %); owners',p(r.owners))
console.log('Nuclear, cost at 4 % real: ',costPerKWh(N.capex,N.hours,N.om,.04,N.life,N.build).toFixed(0),'öre/kWh')
for(const [n,depth,km,lund] of [['Kriegers Flak',28.2,32.1,31.6],['Kattegatt Syd',37.6,26.2,32.1],['Galene',48,20.7,32.5],['Poseidon',184,43.4,56.8]]){const c=farmCost({depth,km,floating:depth>70?1:0});console.log(n.padEnd(14),(c.farm+c.grid).toFixed(1),'MSEK/MW (Lund:',lund+'), of which connection',p(c.grid/(c.farm+c.grid)),'running',c.fixedOM.toFixed(2),'MSEK/MW a year +',c.variableOM.toFixed(1),'öre/kWh')}
for(const aid of [false,true])console.log('Nuclear on the site,',aid?'with':'without','support:',JSON.stringify(nuclearEconomy(aid)))
// the two ways of counting must agree: a farm paid exactly its cost must return exactly what was required
for(const [capex,hours,om,r] of [[26.1,4041,20,.04],[35.4,3700,21,.0657],[59,4100,39,.04]]){const c=costPerKWh(capex,hours,om,r),got=returns(capex,hours,om,()=>c).project;console.log('Required',p(r),'returned',p(got));if(Math.abs(got-r)>1e-4)throw Error('cost and return disagree')}
// the minimum price: never below 80 öre or the farm's own price, the state pays exactly the difference, and the terms otherwise match the nuclear ones
{const {mostProfitable}=await import('../public/economy.js'),{readFileSync}=await import('node:fs'),{unpackYear,yearSeries}=await import('../public/model.js'),read=n=>JSON.parse(readFileSync(new URL(`../public/data/${n}.json`,import.meta.url)))
const sum=read('summary'),year=unpackYear(read('year')),farms=read('farms').farms.filter(f=>!f.paused&&!sum.overlap[f.id])
const alone=f=>farmEconomy(f,{...income(f,year,yearSeries(year,[f],1,sum.coef),sum.rate),twh:sum.year[f.id]},{aid:1,cables:true}).margin
for(const q of [.1,.5,1]){const built=mostProfitable(farms,q,alone),P=yearSeries(year,built,1,sum.coef),n=[0,0],cost=[0,0] // the farms chosen on nuclear terms, judged on both
for(const f of built){const i=income(f,year,P,sum.rate),twh=sum.year[f.id],[a,m]=[1,2].map(aid=>farmEconomy(f,{...i,twh},{aid,cables:true}))
if(m.price<S.strike-1e-9||m.price<i.got||Math.abs(m.state-(m.price-i.got)*twh/100)>1e-9||m.cost!==a.cost||Math.abs(a.price-i.got-S.strike+i.avg)>1e-9)throw Error('minimum price: '+f.id)
;[a,m].forEach((e,k)=>{n[k]+=e.win;cost[k]+=e.state})}
console.log(`Built ${q*100} % (${built.length} farms): nuclear terms ${n[0]} farms, ${cost[0].toFixed(1)} bn SEK a year; minimum price ${n[1]} farms, ${cost[1].toFixed(1)} bn SEK a year`)}}
// the share built: the right number of farms, the best ones first, and a smaller share is always part of a larger one
{const {mostProfitable}=await import('../public/economy.js'),list=Array.from({length:20},(_,i)=>({id:i})),m=f=>(f.id*7)%20,ids=q=>mostProfitable(list,q,m).map(f=>f.id)
if([0,.02,.1,.5,1].map(q=>ids(q).length).join()!=='0,1,2,10,20')throw Error('share: count')
if(Math.min(...ids(.5).map(id=>m({id})))<=Math.max(...list.filter(f=>!ids(.5).includes(f.id)).map(m)))throw Error('share: not the best farms')
if(!ids(.1).every(id=>ids(.5).includes(id)))throw Error('share: 10 % is not part of 50 %')
console.log('Share built: the best farms first')}
