// Images tests du moteur 3D : WORK=<dossier> node still.js <spec.json> <t1,t2,...> [échelle] [dossier_sortie]
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const {spawn}=require('child_process');
(async()=>{const [spec,times,s='0.5',out='.']=process.argv.slice(2);
 const srv=spawn('node',[path.join(__dirname,'serve.js'),'8124'],{env:process.env,stdio:'ignore'});await new Promise(r=>setTimeout(r,500));
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
 const p=await b.newPage({viewport:{width:1920,height:1080}});p.on('pageerror',e=>console.log('PAGEERR',e.message.slice(0,300)));p.on('console',m=>{if(m.type()=='error')console.log('ERR',m.text().slice(0,200))});
 const sp=JSON.parse(fs.readFileSync(spec,'utf8'));if(sp.beats&&sp.beats.every(b=>b.say)&&!sp.timing){let t=0;sp.timing=sp.beats.map(b=>{const r=t;t+=b.say.length/14+.25;return r});sp.duration=Math.max(10.4,t+1.4)}
 await p.addInitScript('window.SPEC='+JSON.stringify(sp));
 await p.goto('http://localhost:8124/'+({immo:'immo.html',villa:'villa.html',motion:'motion.html'}[sp.engine]||'scene.html')+'?s='+s);await p.waitForFunction('window.ready',null,{timeout:300000});
 console.log('durée',await p.evaluate('DURATION'));
 for(const t of times.split(',')){const t0=Date.now();await p.evaluate(`renderAt(${t})`);await p.screenshot({path:path.join(out,`st_${t}.jpg`),type:'jpeg',quality:85});console.log(t,Date.now()-t0,'ms')}
 await b.close();srv.kill()})();
