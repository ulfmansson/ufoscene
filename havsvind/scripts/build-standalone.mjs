// Bundles public/ into one file that opens without a server: havsvind.html, or the path given
import fs from 'node:fs'
const r=f=>fs.readFileSync(new URL('../public/'+f,import.meta.url),'utf8'), safe=s=>s.replace(/<\/script/gi,'<\\/script')
const data={};for(const n of ['farms','land','summary','year'])data[`data/${n}.json`]=JSON.parse(r(`data/${n}.json`))
const js=r('model.js').replace(/^export /gm,'')+'\n'+r('metod.js').replace(/^export /gm,'')+'\n'+r('app.js').replace(/^import .*\n/gm,'').replace('const get = async u => {','const DATA = JSON.parse(document.getElementById("data").textContent)\nconst get = async u => { if (DATA[u]) return DATA[u];')
const html=r('index.html').replace('<link rel="stylesheet" href="style.css">',()=>`<style>\n${r('style.css')}</style>`).replace('<script type="module" src="app.js"></script>',()=>`<script type="application/json" id="data">${safe(JSON.stringify(data))}</script>\n<script type="module">\n${safe(js)}</script>`)
fs.writeFileSync(process.argv[2]??new URL('../havsvind.html',import.meta.url),html);console.log(html.length,'bytes')
