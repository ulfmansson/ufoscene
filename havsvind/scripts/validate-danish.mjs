// Checks the output model against real hourly production from the large Danish offshore farms in DK2.
// usage, in the work folder after fetch-market.py: node validate-danish.mjs emodnet.json
import fs from 'node:fs'; import {execFileSync} from 'node:child_process'; import {turbineWinds,powerShare,OTHER_LOSSES} from '../public/model.js'
const J=f=>JSON.parse(fs.readFileSync(f)); const em=J(process.argv[2]).features.filter(f=>f.properties.country==='Denmark')
// name match, turbines, MW each, rotor m, hub m
const T=[[/Kriegers Flak K2-K3/i,72,8.4,167,107,2],[/R.dsand (2|II)/i,90,2.3,93,68.5,1],[/Nysted|R.dsand (1|I$)/i,72,2.3,82.4,69,1]]
const ins=(p,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
const F=[];for(const [re,n,u,rot,hub] of T){const f=em.filter(f=>re.test(f.properties.name));if(!f.length){console.log('missing',re);continue}console.log(f.map(x=>x.properties.name))
 const rs=f.slice(0,re.source.includes('Krieg')?9:1).flatMap(x=>(x.geometry.type==='Polygon'?[x.geometry.coordinates]:x.geometry.coordinates).map(p=>p[0])),all=rs.flat(),c=[0,1].map(k=>(Math.min(...all.map(p=>p[k]))+Math.max(...all.map(p=>p[k])))/2),cs=Math.cos(c[1]*Math.PI/180)
 let pts=[],lo=.1,hi=5;for(let i=0;i<40;i++){const d=(lo+hi)/2/111.2,o=[];for(let y=Math.min(...all.map(p=>p[1]));y<=Math.max(...all.map(p=>p[1]));y+=d)for(let x=Math.min(...all.map(p=>p[0]));x<=Math.max(...all.map(p=>p[0]));x+=d/cs)if(rs.some(r=>ins([x,y],r)))o.push([x,y]);if(o.length>=n){lo=(lo+hi)/2;pts=o}else hi=(lo+hi)/2}
 pts=pts.slice(0,n);const unit=15*(rot/240)**2 // makes the wake code use the real rotor size
 F.push({pts,c,unit,turbines:pts.length,mw:n*u,hub,k:((u*1e6/(Math.PI*rot*rot/4))/331.6)**(1/3)})}
const save='mkt/dkwind.json';let W=fs.existsSync(save)?J(save):null
if(!W){W=F.map(f=>JSON.parse(execFileSync('curl',['-sS','-m','90',`https://historical-forecast-api.open-meteo.com/v1/forecast?latitude=${f.c[1]}&longitude=${f.c[0]}&start_date=2025-12-01&end_date=2026-11-30&hourly=wind_speed_80m,wind_speed_120m,wind_direction_120m&wind_speed_unit=ms&timezone=GMT`],{maxBuffer:1e8})).hourly);fs.writeFileSync(save,JSON.stringify(W))}
const act=new Map(),pr=new Map();for(const r of J('mkt/dk.json').records)if(r.PriceArea==='DK2')act.set(Date.parse(r.HourUTC+'Z')/36e5,r.OffshoreWindGe100MW_MWh??0)
for(const r of J('mkt/rows.json'))pr.set(r.h,r.P.SE4)
const t0=Date.parse(W[0].time[0]+'Z')/36e5,cap=F.reduce((s,f)=>s+f.mw,0),X=[]
for(let i=0;i<W[0].time.length;i++){const a=act.get(t0+i);if(a===undefined)continue;let g=0;F.forEach((f,j)=>{const w=W[j],al=Math.log(w.wind_speed_120m[i]/w.wind_speed_80m[i])/Math.log(1.5)||0,v=w.wind_speed_80m[i]*(f.hub/80)**al;const q=turbineWinds(f,v/f.k,w.wind_direction_120m[i]);let s=0;for(const x of q)s+=powerShare(x);g+=s/f.turbines*f.mw});X.push([g/cap*(1-OTHER_LOSSES),a/cap,pr.get(t0+i)])}
const m=(a,k)=>a.reduce((s,x)=>s+x[k],0)/a.length,R=(n,a)=>{const p=m(a,0),q=m(a,1);let c=0,u=0,v=0;for(const x of a){c+=(x[0]-p)*(x[1]-q);u+=(x[0]-p)**2;v+=(x[1]-q)**2}console.log(n.padEnd(26),a.length,'h model CF',p.toFixed(3),'actual CF',q.toFixed(3),'model/actual',(p/q).toFixed(2),'corr',(c/Math.sqrt(u*v)).toFixed(2))}
console.log('capacity',cap);R('all hours',X);R('price above 10 €/MWh',X.filter(x=>x[2]>10));R('price 10 or lower',X.filter(x=>x[2]<=10))
for(let b=0;b<10;b+=2)R(`model ${b*10}-${b*10+20}%, price>10`,X.filter(x=>x[2]>10&&x[0]>=b/10&&x[0]<(b+2)/10))
