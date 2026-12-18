// Builds public/data/farms.json and land.json from raw downloads.
// usage: node build-farms.mjs <emodnet.json> <naturalearth.json>
import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath} from 'node:url'
const out=path.join(path.dirname(fileURLToPath(import.meta.url)),'../public/data')
const em=JSON.parse(fs.readFileSync(process.argv[2])).features.filter(f=>f.properties.country==='Sweden'||f.properties.name==='Kriegers Flak II') // EMODnet files Sweden's Kriegers Flak under Denmark
const ne=JSON.parse(fs.readFileSync(process.argv[3])).features
const SVT='https://www.svt.se/nyheter/inrikes/regeringen-sager-nej-till-13-havsbaserade-vindkraftsparker'
const D1='2023-07-27',D2='2024-03-21',D3='2024-11-04',D4='2026-07-16'
// id, name, EMODnet name, decision, zone(likely), price group, turbines, MW, MW basis, claimed TWh [lo,hi], source
const F=[
['stora-middelgrund','Stora Middelgrund',null,D1,'SE3/SE4','S',50,750,'assumed',[3,3],'https://www.regeringen.se/regeringsuppdrag/2023/07/ansokan-om-andring-av-tillstand-enligt-lagen-19921140-om-sveriges-ekonomiska-zon-for-vindkraftsparken-stora-middelgrund/'],
['langgrund','Långgrund',null,D2,'SE3','S',167,2500,'stated',[12.5,12.5],'https://www.sveavindoffshore.se/langgrund'],
['arkona','Arkona','Arkona vindkraftpark',D3,'SE4','S',70,1200,'stated',[5.5,5.5],SVT],
['aurora','Aurora','Aurora',D3,'SE3/SE4','S',370,5550,'assumed',[24,24],SVT],
['baltic-beta','Baltic Offshore Beta','Baltic Offshore Beta',D3,'SE3/SE4','S',127,2540,'assumed',[10.5,10.5],SVT],
['baltic-delta-north','Baltic Offshore Delta North','Baltic Offshore Delta North',D3,'SE3','S',105,2100,'stated',[8,8],'https://www.statkraft.se/media/news-and-stories/archive/2024/statkraft-ansoker-om-tillstand-for-21-gw-havsbaserad-vindkraft-utanfor-stockholm/'],
['cirrus','Cirrus','Cirrus',D3,'SE4','S',133,2550,'stated',[10,10],SVT],
['dyning','Dyning','Dyning',D3,'SE3','S',166,2490,'assumed',[10,10],SVT],
['erik-segersall','Erik Segersäll','Erik Segersäll Vindkraftpark',D3,'SE3','S',225,4500,'assumed',[19.5,19.5],SVT],
['neptunus','Neptunus','Neptunus',D3,'SE4','S',207,3105,'assumed',[13,15],SVT],
['pleione','Pleione','Pleione',D3,'SE3','S',70,1050,'assumed',[5,5],SVT],
['skidbladner','Skidbladner','Skidbladner',D3,'SE3','S',147,2940,'assumed',[11.7,11.7],SVT],
['skane','Skåne Havsvindpark','Skåne havsvindpark',D3,'SE4','S',125,1500,'stated',[7,7],SVT],
['sodra-victoria','Södra Victoria','Södra Victoria',D3,'SE4','S',100,1500,'assumed',[6,8],SVT],
['triton','Triton','Triton',D3,'SE4','S',129,1935,'assumed',[7.5,7.5],SVT],
['lambda-north','Bothnia Offshore Lambda North','Bothnia Offshore Lambda',D4,'SE2','N',74,1500,'stated',[5.9,5.9],'https://zephyr.no/en-se/projects/lambda-north/'],
['sigma','Bothnia Offshore Sigma','Bothnia Offshore Sigma',D4,'SE2','N',143,2740,'stated',[13.6,13.6],'https://www.ymparisto.fi/sv/medverka/miljokonsekvensbedomning/vindkraftparken-bothnia-offshore-sigma-bottenhavet-sveriges-ekonomiska-zon'],
['eystrasalt','Eystrasalt Offshore','Eystrasalt',D4,'SE2','N',256,3900,'stated',[15,15],'https://www.skybornrenewables.com/articles/newsroom/skyborn_submits_application_for_eystrasalt'],
['gretas-klackar-1','Gretas Klackar 1','Gretas Klackar',D4,'SE2','N',103,1545,'assumed',[7.5,7.5],'https://www.sveavindoffshore.se/gretas-klackar-1'],
['gavle-ost','Gävle Öst Havsvindpark','Gävle Öst Havsvindpark',D4,'SE3','S',324,4860,'stated',[15,15],'https://www.ymparisto.fi/sites/default/files/documents/beslutsdokument-gavle-ost-havsvindpark_0_0.pdf'],
['mareld','Mareld','Mareld',D4,'SE3','S',165,2500,'stated',[12,12],'https://www.lansstyrelsen.se/download/18.17c5f1d19e49ebfbb698ea/1779440127480/L%C3%A4nsstyrelsens%20f%C3%B6rslag%20till%20beslut%20f%C3%B6r%20Mareld.pdf'],
['najaderna','Najaderna','Najaderna',D4,'SE3','S',67,1000,'stated',[4,5],'https://eolus.com/en/projects/najaderna-vindkraftpark'],
['olof-skotkonung','Olof Skötkonung','Olof Skötkonung',D4,'SE3','S',70,1400,'stated',[5.5,5.5],'https://www.offshorewind.biz/2025/10/01/deep-wind-offshore-moves-forward-with-1-4-gw-swedish-project'],
['polargrund','Polargrund Offshore','Polargrund Offshore',D4,'SE1','N',120,3000,'stated',[9,10],'https://offshorewind.biz/2024/06/03/skyborn-files-for-permit-for-3-gw-offshore-wind-farm-in-sweden'],
['sylen','Sylen','Sylen',D4,'SE2','N',347,6940,'assumed',[29,29],'https://www.sveavindoffshore.se/sylen'],
['vastvind','Västvind','Västvind',D4,'SE3','S',50,1000,'stated',[4,4.5],'https://eolus.com/en/projects/vastvind-vindkraftpark'],
]
// Had a permit, but paused by the developer, which gave the missing state-paid offshore grid as a main reason. Same columns
// (the date is that of the permit), then: paused on, reason shown on the site, its source.
const PAUSED=[
['kriegers-flak','Kriegers Flak','Kriegers Flak II','2022-05-19','SE4','S',50,650,'stated',[2.7,2.7],'https://projekt.vattenfall.se/vindprojekt/projekt/hav/kriegers-flak','2024-09-02','Det viktigaste skälet var att staten inte längre betalar elnätet till havs.','https://www.svt.se/nyheter/inrikes/vattenfall-pausar-vindkraftprojekt'],
['vidar','Vidar','Vidar','2026-07-16','SE3','S',75,2000,'stated',[7.8,7.8],'https://www.offshorewind.biz/2026/07/24/sweden-greenlights-two-rejects-11-offshore-wind-farms-over-defence-concerns-vattenfall-halts-approved-project','2026-07-17','Vattenfall gav två huvudskäl: det saknas ett stamnät till havs, och elpriset är för lågt.','https://www.oedigital.com/news/541305-vattenfall-drops-planned-vidar-offshore-wind-project-in-sweden'],
]
const APPROVED=[['Galene','Galene'],['Kattegatt Syd','Kattegatt Syd'],['Poseidon','Poseidon'],['Fyrskeppet Offshore','Vindkraftpark Fyrskeppet']]
// --- geometry helpers (local km plane)
const R=111.195, proj=(lat0)=>([x,y])=>[x*R*Math.cos(lat0*Math.PI/180),y*R], un=(lat0)=>([x,y])=>[x/(R*Math.cos(lat0*Math.PI/180)),y/R]
const area=r=>Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2)
const inside=(p,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[i],b=r[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c}return c}
const clipLat=(r,min)=>{const o=[];for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length];const ia=a[1]>=min,ib=b[1]>=min;if(ia)o.push(a);if(ia!==ib){const t=(min-a[1])/(b[1]-a[1]);o.push([a[0]+t*(b[0]-a[0]),min])}}return o}
const rnd=(v,n=4)=>+v.toFixed(n)
const rings=n=>{const f=em.find(f=>f.properties.name===n);if(!f)throw Error('missing '+n);const g=f.geometry;return (g.type==='Polygon'?[g.coordinates]:g.coordinates).map(p=>p[0].slice(0,-1).map(([x,y])=>[x,y]))}
// Långgrund: digitised from the developer's overview map, affine fit on town markers
function langgrund(){
 const c=[[500,142,17.4936,58.9475],[522,177,17.5515,58.8955],[138,328,16.40,58.6667],[74,333,16.1809,58.6617],[125,454,16.3223,58.4814],[202,82,16.5888,59.0577],[81,118,16.2072,58.9959],[633,114,17.9053,58.9846]]
 const solve=(k)=>{const A=[[0,0,0,0],[0,0,0,0],[0,0,0,0]];for(const r of c){const v=[r[0],r[1],1,r[k]];for(let i=0;i<3;i++)for(let j=0;j<4;j++)A[i][j]+=v[i]*v[j]}
  for(let i=0;i<3;i++){const d=A[i][i];A[i]=A[i].map(x=>x/d);for(let m=0;m<3;m++)if(m!==i){const f=A[m][i];A[m]=A[m].map((x,j)=>x-f*A[i][j])}}return A.map(r=>r[3])}
 const a=solve(2),b=solve(3),T=([x,y])=>[a[0]*x+a[1]*y+a[2],b[0]*x+b[1]*y+b[2]]
 console.log('Långgrund control residuals km',c.map(r=>{const p=T(r);return rnd(Math.hypot((p[0]-r[2])*57.7,(p[1]-r[3])*R),1)}).join(' '))
 return [[[549,312],[567,297],[611,316],[624,345],[626,364],[609,366],[580,356],[540,345]],[[488,363],[508,374],[499,405],[480,424],[460,405]],[[425,422],[443,423],[480,440],[473,468],[455,491],[428,467],[420,437]]].map(r=>r.map(T))
}
const dm=(d,m)=>d+m/60
const SMG=[[39.174,2.118],[39.54,3.678],[39.588,4.908],[39.69,5.346],[37.872,6.738],[37.644,7.758],[36.45,8.664],[36.222,9.684],[34.59,10.92],[34.026,10.5],[33.63,10.8],[32.46,9.93],[32.124,8.496],[31.572,8.13],[31.374,8.28],[31.332,8.1]].map(([a,b])=>[dm(12,b),dm(56,a)])
function layout(rs,n){ // staggered grid filling the area with exactly n positions (illustrative)
 const lat0=rs.flat().reduce((s,p)=>s+p[1],0)/rs.flat().length,P=proj(lat0),U=un(lat0),rk=rs.map(r=>r.map(P))
 const xs=rk.flat().map(p=>p[0]),ys=rk.flat().map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys)
 const grid=(d,ox=0,oy=0)=>{const o=[];let k=0;for(let y=y0+oy*d;y<=y1;y+=d*.866,k++)for(let x=x0+(k%2?d/2:0)+ox*d-d;x<=x1;x+=d)if(rk.some(r=>inside([x,y],r)))o.push([x,y]);return o}
 let lo=.2,hi=12;for(let i=0;i<40;i++){const m=(lo+hi)/2;grid(m).length>=n?lo=m:hi=m}
 let best=null;for(let d=lo*1.03;d>lo*.8&&!best;d*=.995)for(let a=0;a<1&&!best;a+=.2)for(let b=0;b<1;b+=.2){const g=grid(d,a,b);if(g.length>=n){best={d,g};break}}
 const g=best.g;const c=[g.reduce((s,p)=>s+p[0],0)/g.length,g.reduce((s,p)=>s+p[1],0)/g.length]
 while(g.length>n){let w=0,m=-1;g.forEach((p,i)=>{const e=Math.hypot(p[0]-c[0],p[1]-c[1]);if(e>m){m=e;w=i}});g.splice(w,1)}
 return {spacing:rnd(best.d,2),pts:g.map(U).map(p=>[rnd(p[0]),rnd(p[1])]),c:U(c).map(v=>rnd(v)),km2:rnd(rk.reduce((s,r)=>s+area(r),0),0)}
}
const farms=[...F,...PAUSED].map(([id,name,src,date,zone,group,n,mw,basis,twh,url,stopped,why,whyUrl])=>{
 let rs=id==='langgrund'?langgrund():id==='stora-middelgrund'?[SMG]:rings(src), geo=id==='langgrund'?'digitised':id==='stora-middelgrund'?'decision':'emodnet'
 if(id==='lambda-north'){const r=rs[0],A=area(r.map(proj(61.6)));let lo=61.47,hi=61.74;for(let i=0;i<30;i++){const m=(lo+hi)/2;area(clipLat(r,m).map(proj(61.6)))/A>74/172?lo=m:hi=m}rs=[clipLat(r,lo)];geo='clipped'}
 const l=layout(rs,n)
 return {id,name,date,zone,group,turbines:n,mw,unit:rnd(mw/n,2),basis,twh,url,geo,km2:l.km2,spacing:l.spacing,c:l.c,rings:rs.map(r=>r.map(p=>p.map(v=>rnd(v)))),pts:l.pts,...(stopped&&{paused:{date:stopped,why,url:whyUrl}})}
})
// overlaps
const ov=[];for(const a of farms)for(const b of farms)if(a.id!==b.id){const k=a.pts.filter(p=>b.rings.some(r=>inside(p,r))).length;if(k)ov.push(`${a.name} in ${b.name}: ${k}/${a.turbines}`)}
console.log('overlaps',ov)
for(const f of farms)console.log(f.id.padEnd(20),f.zone.padEnd(8),String(f.turbines).padStart(4),String(f.mw).padStart(5),'MW',f.unit,'km2',f.km2,'spacing',f.spacing,'c',f.c.join(','))
const no=farms.filter(f=>!f.paused);console.log('refused total',no.reduce((s,f)=>s+f.turbines,0),'turbines',no.reduce((s,f)=>s+f.mw,0),'MW; claimed TWh',no.reduce((s,f)=>s+(f.twh[0]+f.twh[1])/2,0))
fs.writeFileSync(out+'/farms.json',JSON.stringify({farms,approved:APPROVED.map(([name,s])=>({name,rings:rings(s).map(r=>r.map(p=>p.map(v=>rnd(v))))}))}))
// land, clipped to the Baltic/Nordic box and simplified
const B=[-12,46,50,74],keep=(r)=>{const b=r.reduce((b,p)=>[Math.min(b[0],p[0]),Math.min(b[1],p[1]),Math.max(b[2],p[0]),Math.max(b[3],p[1])],[999,999,-999,-999]);return b[2]>B[0]&&b[0]<B[2]&&b[3]>B[1]&&b[1]<B[3]}
const clip=(r)=>{for(const [ax,v,s] of [[0,B[0],1],[0,B[2],-1],[1,B[1],1],[1,B[3],-1]]){const o=[];for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],ia=s*(a[ax]-v)>=0,ib=s*(b[ax]-v)>=0;if(ia)o.push(a);if(ia!==ib){const t=(v-a[ax])/(b[ax]-a[ax]);o.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])])}}r=o}return r}
const land=[];for(const f of ne){const g=f.geometry,ps=g.type==='Polygon'?[g.coordinates]:g.coordinates;const rs=[];for(const p of ps)for(const r of p.slice(0,1))if(keep(r)){const c=clip(r).map(q=>q.map(v=>rnd(v,3)));if(c.length>3)rs.push(c)}if(rs.length)land.push({c:f.properties.ISO_A2_EH||f.properties.ADM0_A3,rings:rs})}
fs.writeFileSync(out+'/land.json',JSON.stringify(land));console.log('land',land.map(l=>l.c).join(' '),fs.statSync(out+'/land.json').size)
