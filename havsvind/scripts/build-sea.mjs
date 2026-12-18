// Adds depth and distance to the mainland to farms.json, for the cost estimate. Run after build-farms.mjs.
// usage: node build-sea.mjs <cache.json>   (the cache holds "lon,lat": depth in metres; missing points are fetched from EMODnet, gently)
import fs from 'node:fs'; import {seaOf} from '../public/economy.js'
const P=new URL('../public/data/',import.meta.url), J=f=>JSON.parse(fs.readFileSync(f)), data=J(new URL('farms.json',P)), {farms}=data, cf=process.argv[2], cache=fs.existsSync(cf)?J(cf):{}
const pick=f=>{const k=Math.max(1,Math.floor(f.pts.length/12));return f.pts.filter((_,i)=>i%k===0)}, todo=farms.flatMap(pick).filter(p=>!(p in cache))
for(const p of todo){const r=await fetch(`https://rest.emodnet-bathymetry.eu/depth_sample?geom=POINT(${p[0]}%20${p[1]})`);cache[p]=r.status===204?null:-(await r.json()).avg}
fs.writeFileSync(cf,JSON.stringify(cache))
const main=J(new URL('land.json',P)).find(l=>l.c==='SE').rings.sort((a,b)=>b.length-a.length)[0] // the mainland
const km=p=>{const k=111.195,c=Math.cos(p[1]*Math.PI/180)*k;return Math.min(...main.map((a,i)=>{const b=main[(i+1)%main.length],x=(a[0]-p[0])*c,y=(a[1]-p[1])*k,dx=(b[0]-a[0])*c,dy=(b[1]-a[1])*k,t=Math.max(0,Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x+t*dx,y+t*dy)}))}
for(const f of farms){f.sea={km:Math.round(km(f.c)),d:f.pts.map(p=>cache[p]).filter(x=>x!=null).map(Math.round)};console.log(f.id.padEnd(20),f.sea.d.length,'points',JSON.stringify(seaOf(f)))}
fs.writeFileSync(new URL('farms.json',P),JSON.stringify(data))
