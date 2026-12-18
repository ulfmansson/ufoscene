// Does the output ever reach zero? Five earlier years of reanalysis wind (ERA5, 100 m) for the same farms. Adds "years" to days.json; run after build-days.mjs.
// usage: node check-years.mjs <folder for the downloaded years>   (one request a minute, to stay within Open-Meteo's free limit)
import fs from 'node:fs'; import {farmMW} from '../public/model.js'
const P=new URL('../public/data/',import.meta.url), J=f=>JSON.parse(fs.readFileSync(f)), days=J(new URL('days.json',P)), ids=days.region.flatMap(r=>r.ids), F=J(new URL('farms.json',P)).farms.filter(f=>ids.includes(f.id)), cap=days.cap, wait=()=>new Promise(r=>setTimeout(r,62e3)), TO_HUB=1.04 // 100 to 150 m
days.years=[]
for(const y of [2020,2021,2022,2023,2024]){const c=`${process.argv[2]}/era_${y}.json`;let d
 if(fs.existsSync(c))d=J(c);else{const u=`https://archive-api.open-meteo.com/v1/archive?latitude=${F.map(f=>f.c[1])}&longitude=${F.map(f=>f.c[0])}&hourly=wind_speed_100m,wind_direction_100m&start_date=${y}-01-01&end_date=${y}-12-31&wind_speed_unit=ms&models=era5`
  for(let t=0;!d;t++){const r=await fetch(u);if(r.ok)d=await r.json();else{if(t>4)throw Error(y+' '+r.status);await wait()}}
  fs.writeFileSync(c,JSON.stringify(d));await wait()}
 const n=d[0].hourly.time.length,tot=Array.from({length:n},(_,i)=>F.reduce((s,f,j)=>s+farmMW(f,d[j].hourly.wind_speed_100m[i]*TO_HUB,d[j].hourly.wind_direction_100m[i]),0)),lo=tot.indexOf(Math.min(...tot)),day=[];for(let i=0;i<n;i+=24)day.push([d[0].hourly.time[i].slice(0,10),Math.round(tot.slice(i,i+24).reduce((a,b)=>a+b)/1000)]);day.sort((a,b)=>a[1]-b[1])
 days.years.push({y,cf:+(tot.reduce((a,b)=>a+b)/n/cap*100).toFixed(1),lowAt:d[0].hourly.time[lo].slice(0,10),lowMW:Math.round(tot[lo]),zero:tot.filter(x=>x<=0).length,under:+(tot.filter(x=>x<.05*cap).length/n*100).toFixed(1),low:day[0],high:day.at(-1)})}
fs.writeFileSync(new URL('days.json',P),JSON.stringify(days));console.table(days.years)
