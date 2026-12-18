// Bundles public/ into one file that opens without a server.
// usage: node build-standalone.mjs [out] [page]   page: index (default, havsvind.html) or calculation (calculation.html)
import fs from 'node:fs'
const PAGES={index:{html:'index.html',js:'app.js',modules:['model','economy','metod','windpage'],data:['farms','land','summary','year','days'],text:[]},
 calculation:{html:'calculation.html',js:'calculation.js',modules:['model','economy'],data:['farms','summary','year','days'],text:['model.js','economy.js']}} // text: shown on the page as source code
const page=process.argv[3]??'index', P=PAGES[page]; if(!P)throw Error('no such page: '+page)
const r=f=>fs.readFileSync(new URL('../public/'+f,import.meta.url),'utf8'), safe=s=>s.replace(/<\/script/gi,'<\\/script'), plain=s=>s.replace(/^import .*\n/gm,'').replace(/^export /gm,'')
const data={};for(const n of P.data)data[`data/${n}.json`]=JSON.parse(r(`data/${n}.json`));for(const f of P.text)data[f]=r(f)
const swap=(s,a,b)=>{if(s.split(a).length!==2)throw Error('expected once: '+a);return s.replace(a,()=>b)}
const js=[...P.modules.map(m=>r(m+'.js')),swap(r(P.js),'const get = async u => {','const DATA = JSON.parse(document.getElementById("data").textContent)\nconst get = async u => { if (DATA[u]) return DATA[u];')].map(plain).join('\n')
const html=swap(swap(r(P.html),'<link rel="stylesheet" href="style.css">',`<style>\n${r('style.css')}</style>`),`<script type="module" src="${P.js}"></script>`,`<script type="application/json" id="data">${safe(JSON.stringify(data))}</script>\n<script type="module">\n${safe(js)}</script>`)
fs.writeFileSync(process.argv[2]??new URL(`../${page==='index'?'havsvind':page}.html`,import.meta.url),html);console.log(html.length,'bytes')
