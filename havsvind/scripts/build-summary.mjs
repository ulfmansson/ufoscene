// Runs the past year through every farm and writes summary.json (totals, price coefficients, day index)
// and year.json (compact hourly data, so the site can recalculate the year for any choice of farms).
// usage, in the work folder: node build-summary.mjs wind.json[,more.json] mkt/rows.json coef.json fx.json [extra price folder]
import fs from 'node:fs'; import {farmMW} from '../public/model.js'
const P=new URL('../public/data/',import.meta.url), J=f=>JSON.parse(fs.readFileSync(f)), [,,wf,rf,cf,xf,extra]=process.argv
const {farms}=J(new URL('farms.json',P)), refused=farms.filter(f=>!f.paused), winds=wf.split(',').map(J), rows=J(rf), coef=J(cf), fx=J(xf).rates, Z=['SE1','SE2','SE3','SE4']
coef.SE4.north=0 // the fit gives a small price RISE in SE4 from wind in the north, which has no physical reason
const groups=[['arkona','skane','triton'],['baltic-beta','cirrus','neptunus'],['erik-segersall','skidbladner'],['najaderna','olof-skotkonung']]
const mid=f=>(f.twh[0]+f.twh[1])/2, drop=new Map()
for(const g of groups){const s=g.map(i=>farms.find(f=>f.id===i)).sort((a,b)=>mid(b)-mid(a));s.slice(1).forEach(f=>drop.set(f.id,s[0].id))}
const H0=w=>Date.parse(Object.values(w)[0].t0+'Z')/36e5, wind=winds[0], t0=H0(wind), n=Object.values(wind)[0].a.length, year={}, mw={}
for(const f of farms){const w=wind[f.id];mw[f.id]=w.a.map((a,i)=>farmMW(f,(a+w.b[i])/2,w.d[i]));year[f.id]=+(mw[f.id].reduce((s,x)=>s+x,0)/1e6).toFixed(2)}
// --- every third hour, output as 0-250 and price as 0.1 EUR/MWh
const R=rows.filter(r=>r.h>=t0&&r.h<t0+n&&(r.h-t0)%3===0), b64=b=>Buffer.from(b.buffer).toString('base64')
const pack={n:R.length,cf:Object.fromEntries(farms.map(f=>[f.id,b64(Uint8Array.from(R,r=>Math.round(mw[f.id][r.h-t0]/f.mw*250)))])),price:Object.fromEntries(Z.map(z=>[z,b64(Int16Array.from(R,r=>Math.round(r.P[z]*10)))]))}
fs.writeFileSync(new URL('year.json',P),JSON.stringify(pack))
for(const z of Z){const a=rows.reduce((s,r)=>s+r.P[z],0)/rows.length,b=R.reduce((s,r)=>s+r.P[z],0)/R.length;console.log(z,'year mean all hours',a.toFixed(2),'every third',b.toFixed(2))}
// --- day index: highest price (öre/kWh, quarter hours) and mean wind at 150 m over the 26 refused farms, Swedish dates
const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm'}), day=h=>fmt.format(h*36e5), D={}
for(const w of winds){const h0=H0(w),m=Object.values(w)[0].a.length;for(let i=0;i<m;i++){const d=D[day(h0+i)]??={w:[],p:{}};d.w.push(refused.reduce((s,f)=>s+(w[f.id].a[i]+w[f.id].b[i])/2,0)/refused.length)}}
const dirs=['mkt',...(extra?[extra]:[])];for(const dir of dirs)for(const f of fs.readdirSync(dir)){const m=f.match(/^(?:price|recent)_(SE\d)/);if(!m)continue;const d=J(`${dir}/${f}`);d.unix_seconds.forEach((t,i)=>{const k=D[day(t/3600)];if(k&&d.price[i]!=null)k.p[m[1]]=Math.max(k.p[m[1]]??-1e9,d.price[i])})}
const rate=d=>{const k=Object.keys(fx).filter(x=>x<d).sort().at(-1);return fx[k].SEK} // elprisetjustnu uses the previous day's ECB rate
const days=Object.keys(D).sort().filter(d=>D[d].w.length>=23&&Z.every(z=>z in D[d].p)).map(d=>[d,...Z.map(z=>Math.round(D[d].p[z]*rate(d)/10)),+(D[d].w.reduce((a,b)=>a+b,0)/D[d].w.length).toFixed(1)])
const av=a=>a.reduce((s,x)=>s+x,0)/a.length, mx=k=>+Math.max(...rows.map(k)).toFixed(1)
const observed={northMax:mx(r=>r.wN),southMax:mx(r=>r.wS),totalMax:mx(r=>r.wN+r.wS),northMean:+av(rows.map(r=>r.wN)).toFixed(1),southMean:+av(rows.map(r=>r.wS)).toFixed(1),loadMean:+av(rows.map(r=>r.L)).toFixed(1)}
const keep=refused.filter(f=>!drop.has(f.id)), tot={twh:+keep.reduce((s,f)=>s+year[f.id],0).toFixed(1),stated:keep.reduce((s,f)=>s+mid(f),0),count:keep.length}
fs.writeFileSync(new URL('summary.json',P),JSON.stringify({period:['2025-12-01','2026-11-30'],rate:+av(Object.values(fx).map(r=>r.SEK)).toFixed(3),year,overlap:Object.fromEntries(drop),groups,coef,observed,tot,days}))
console.log(observed,tot,'days',days.length,days[0],days.at(-1));console.log(farms.map(f=>`${f.id} ${year[f.id]}/${f.twh.join('-')}`).join('  '))
