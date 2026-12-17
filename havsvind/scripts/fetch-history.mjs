// One year of hourly wind at every farm, at 120/180 m, from Open-Meteo's archived forecasts.
// usage: node fetch-history.mjs <out.json> <start> <end>
import fs from 'node:fs'; import {execFileSync} from 'node:child_process'
const {farms}=JSON.parse(fs.readFileSync(new URL('../public/data/farms.json',import.meta.url)))
const [,,out,start,end]=process.argv, res=fs.existsSync(out)?JSON.parse(fs.readFileSync(out)):{}
for(const f of farms){ if(res[f.id])continue
 const u=`https://historical-forecast-api.open-meteo.com/v1/forecast?latitude=${f.c[1]}&longitude=${f.c[0]}&start_date=${start}&end_date=${end}&hourly=wind_speed_120m,wind_speed_180m,wind_direction_120m&wind_speed_unit=ms&timezone=GMT`
 for(let k=0;k<5;k++){const d=JSON.parse(execFileSync('curl',['-sS','-m','90',u],{maxBuffer:1e8}));if(d.hourly){res[f.id]={t0:d.hourly.time[0],a:d.hourly.wind_speed_120m,b:d.hourly.wind_speed_180m,d:d.hourly.wind_direction_120m};break}console.log(f.id,d.reason);execFileSync('sleep',['30'])}
 fs.writeFileSync(out,JSON.stringify(res));execFileSync('sleep',['2'])
}
console.log(Object.keys(res).length,'farms;',Object.values(res).map(r=>r.a.filter(x=>x==null).length).join(' '),'missing')
