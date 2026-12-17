// Captures fraîches des réalisations ZAHR (bureau 1440x900 + mobile iPhone 13).
// Usage : node pipeline/capture.js <dossier_sortie>   — en cas d'échec, l'image du kit (pipeline/assets) reste utilisée.
const {chromium,devices}=require('playwright');const fs=require('fs');const path=require('path');
const out=process.argv[2]||'pipeline/assets';fs.mkdirSync(out,{recursive:true});
const URLS=[['zahr','https://zahr.fr/'],['restaurant','https://zahr.fr/exemples/restaurant.html'],['mode','https://zahr.fr/exemples/mode/'],
 ['hotel','https://zahr.fr/exemples/hotel.html'],['spa','https://zahr.fr/exemples/spa.html'],['shining','https://zahr.fr/d/shining-cars-v7p2/']];
// Une capture n'est gardée que si la page a tout chargé (sinon l'image du kit reste en place).
let failed=0;function watch(p){p.on('requestfailed',r=>{if(['image','media','script','stylesheet'].includes(r.resourceType()))failed++})}
async function prep(p,u){failed=0;await p.goto(u,{waitUntil:'networkidle',timeout:30000});await p.waitForTimeout(4000);
 try{await p.getByRole('button',{name:'Refuser'}).first().click({timeout:3000})}catch(e){}
 try{await p.getByText('Entrer sans le son').first().click({timeout:2000})}catch(e){}
 await p.waitForTimeout(3000)}
(async()=>{const b=await chromium.launch();
 const d=await b.newPage({viewport:{width:1440,height:900}});
 watch(d);for(const [n,u] of URLS){try{await prep(d,u);if(failed){console.log('incomplet (kit gardé)',n,failed);continue}await d.screenshot({path:path.join(out,`s_${n}.png`)});
   // capture longue (défilement) pour les plans « grand écran »
   await d.screenshot({path:path.join(out,`l_${n}.png`),clip:{x:0,y:0,width:1440,height:Math.min(2700,await d.evaluate(()=>document.documentElement.scrollHeight))},fullPage:true});
   console.log('ok',n)}catch(e){console.log('fail',n,e.message.slice(0,80))}}
 const c=await b.newContext({...devices['iPhone 13']});const m=await c.newPage();watch(m);
 for(const [n,u] of URLS){try{await prep(m,u);if(failed){console.log('incomplet mobile (kit gardé)',n,failed);continue}await m.screenshot({path:path.join(out,`m_${n}.png`)});console.log('ok mobile',n)}catch(e){console.log('fail mobile',n,e.message.slice(0,80))}}
 await b.close()})();
