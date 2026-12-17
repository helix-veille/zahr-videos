// Fabrique une vidéo TikTok ZAHR 16:9 à partir d'un script JSON : moteur « morph » (engine.html) ou 3D (3d/scene.html, "engine":"3d").
// Usage : node pipeline/make_video.js <spec.json> <dossier_travail> <sortie.mp4>
// Le dossier de travail doit contenir les captures (s_*.png, m_*.png, l_*.png).
// Voix : ElevenLabs (Charlie) — la clé est fournie par l'environnement (proxy), jamais écrite ici.
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const {chromium}=require('playwright');
const [specPath,work,outMp4]=process.argv.slice(2);
const spec=JSON.parse(fs.readFileSync(specPath,'utf8'));
const ROOT=__dirname;const VOICE_ID='IKne3meq5aSn9XLyUdCD';const IS3D=['3d','immo','villa','motion'].includes(spec.engine);const PAGE3D={immo:'immo.html',villa:'villa.html',motion:'motion.html'}[spec.engine]||'scene.html';const VILLA=spec.engine==='villa';
// voix découpée par plan : chaque plan porte sa phrase (« say ») ; le texte complet est leur suite
if(!VILLA&&!spec.voice&&spec.beats&&spec.beats.some(b=>b.say))spec.voice=spec.beats.map(b=>b.say||'').filter(Boolean).join(' ');const VOICE_DELAY=IS3D?.15:.35;
const SFX={whoosh:'whoosh/fast',pop:'pop/soft',click:'click/mouse',success:'success/rise',impact:'boom/deep',braam:'braam/swell',riser:'rise/air'};
const sh=(cmd,args)=>{try{return execFileSync(cmd,args,{stdio:['ignore','pipe','pipe'],maxBuffer:1<<26}).toString()}catch(e){throw new Error(cmd+' a échoué :\n'+String(e.stderr||'').slice(-1500))}};
const id=path.basename(outMp4,'.mp4');const tmp=path.join(work,'tmp_'+id);fs.mkdirSync(tmp,{recursive:true});

async function voice(){
  const text=spec.voice;if(!text)return null;
  // voix déjà générée lors d'un essai précédent : on la réutilise (économise le quota)
  const vdir=path.join(work,'voices');fs.mkdirSync(vdir,{recursive:true});const vf=path.join(vdir,id+'.mp3'),af=path.join(vdir,id+'.json');
  if(fs.existsSync(vf)&&fs.existsSync(af)){const al=JSON.parse(fs.readFileSync(af));const e=al.character_end_times_seconds;return {file:vf,dur:e[e.length-1],al}}
  const body=path.join(tmp,'tts.json'),resp=path.join(tmp,'tts_resp.json');
  fs.writeFileSync(body,JSON.stringify({text,model_id:'eleven_multilingual_v2',voice_settings:{stability:.45,similarity_boost:.8,style:.25,use_speaker_boost:true}}));
  // curl passe par le proxy de l'environnement, qui ajoute la clé ElevenLabs
  const code=sh('curl',['-sS','-o',resp,'-w','%{http_code}','-X','POST',`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}/with-timestamps?output_format=mp3_44100_128`,
    '-H','Content-Type: application/json','-H','xi-api-key: fourni-par-le-proxy','--data-binary','@'+body]).trim();
  if(code!=='200'){console.error('ElevenLabs',code,fs.existsSync(resp)?fs.readFileSync(resp,'utf8').slice(0,300):'');return null}
  const d=JSON.parse(fs.readFileSync(resp,'utf8'));
  const f=vf;fs.writeFileSync(f,Buffer.from(d.audio_base64,'base64'));
  fs.writeFileSync(af,JSON.stringify(d.alignment));
  const ends=d.alignment.character_end_times_seconds;
  // compteur de caractères du mois (offre gratuite : 10 000 / mois)
  const uf=path.join(ROOT,'usage.json');const u=fs.existsSync(uf)?JSON.parse(fs.readFileSync(uf)):{};const m=new Date().toISOString().slice(0,7);
  u[m]=(u[m]||0)+text.length;fs.writeFileSync(uf,JSON.stringify(u,null,1)+'\n');
  return {file:f,dur:ends[ends.length-1],al:d.alignment};
}
// une phrase = un fichier : chaque phrase est posée au début de son plan (synchro parfaite, plans de durée libre)
function ttsPhrase(text){
  const vdir=path.join(work,'voices');fs.mkdirSync(vdir,{recursive:true});
  const h=require('crypto').createHash('md5').update(VOICE_ID+text).digest('hex').slice(0,12),vf=path.join(vdir,'p_'+h+'.mp3');
  if(!fs.existsSync(vf)){
    const body=path.join(tmp,'tts_'+h+'.json'),resp=path.join(tmp,'tts_'+h+'_r.json');
    fs.writeFileSync(body,JSON.stringify({text,model_id:'eleven_multilingual_v2',voice_settings:{stability:.5,similarity_boost:.8,style:.2,use_speaker_boost:true}}));
    const code=sh('curl',['-sS','-o',resp,'-w','%{http_code}','-X','POST',`https://api.elevenlabs.io/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
      '-H','Content-Type: application/json','-H','xi-api-key: fourni-par-le-proxy','--data-binary','@'+body]).trim();
    if(code!=='200'){console.error('ElevenLabs',code,fs.existsSync(resp)?fs.readFileSync(resp,'utf8').slice(0,300):'');return null}
    fs.renameSync(resp,vf);
    const uf=path.join(ROOT,'usage.json');const u=fs.existsSync(uf)?JSON.parse(fs.readFileSync(uf)):{};const m=new Date().toISOString().slice(0,7);
    u[m]=(u[m]||0)+text.length;fs.writeFileSync(uf,JSON.stringify(u,null,1)+'\n');
  }
  const dur=+sh('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',vf]).trim();
  return {file:vf,dur};
}
function sfx(){const d=path.join(work,'sfx');fs.mkdirSync(d,{recursive:true});
  for(const [k,v] of Object.entries(SFX)){const f=path.join(d,k+'.wav');if(!fs.existsSync(f))sh('earshot',['make','--sound',v,'-o',f])}return d}

(async()=>{
  const IMAGE_LED=VILLA||(IS3D&&spec.beats&&spec.beats.every(b=>b.dur));
  if(IMAGE_LED){ // plans à durée fixe ; une phrase ne déborde jamais de son plan
    const clips=[];let t=0;spec.timing=[];
    for(const b of spec.beats){const d0=b.dur||3.5;let c=null;
      if(b.say&&!process.env.PREVIEW){c=ttsPhrase(b.say);if(c)clips.push({file:c.file,t:t+(b.sayAt??.25)})}
      const d=Math.max(d0,c?c.dur+(b.sayAt??.25)+.35:0);spec.timing.push(+t.toFixed(3));t+=d}
    if(!VILLA){spec.endAt=+t.toFixed(3);if(spec.endSay&&!process.env.PREVIEW){const c=ttsPhrase(spec.endSay);if(c)clips.push({file:c.file,t:t+.3})}t+=3.6}
    const duration=+t.toFixed(3);const sfxDir=sfx();
    const r=await render3d(duration);
    const mus=path.join(tmp,'music.wav');sh('python3',[path.join(ROOT,'music.py'),mus,String(r.D),JSON.stringify({cuts:spec.timing.slice(1),reveal:r.reveal??-1,end:r.endT??-1})]);
    return finish(r,clips.length?clips:null,sfxDir,mus);
  }
  const v=process.env.PREVIEW?null:await voice();
  if(!v)console.error('⚠ pas de voix : vidéo produite avec bruitages seuls');
  let duration=Math.max(10.4,Math.min(15,v?v.dur+VOICE_DELAY+(IS3D?2.6:2.2):12.5));
  // synchro image/voix : chaque plan commence quand sa phrase commence
  if(v&&v.al&&spec.beats&&spec.beats.every(b=>b.say)){const st=v.al.character_start_times_seconds;let off=0;
    spec.timing=spec.beats.map((b,i)=>{const t=i?Math.max(0,st[Math.min(off,st.length-1)]+VOICE_DELAY-.12):0;off+=b.say.length+1;return +t.toFixed(3)});
    if(spec.engine==='immo')duration=Math.max(10.4,Math.min(15,v.dur+VOICE_DELAY+1.6));}
  else if(spec.beats&&spec.beats.every(b=>b.say)&&process.env.PREVIEW){let t=0;spec.timing=spec.beats.map(b=>{const r=t;t+=b.say.length/14;return +r.toFixed(2)});duration=Math.max(10.4,t+1.6)}
  const sfxDir=sfx();
  if(IS3D)return finish(await render3d(duration),v,sfxDir);
  // page : moteur + script injecté, dans le dossier des captures
  const html=fs.readFileSync(path.join(ROOT,'engine.html'),'utf8').replace('<script>',`<script>window.SPEC=${JSON.stringify({...spec,duration}).replace(/</g,'\\u003c')};</script><script>`);
  const page=path.join(work,`page_${id}.html`);fs.writeFileSync(page,html);
  const b=await chromium.launch();const p=await b.newPage({viewport:{width:1920,height:1080}});
  const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.resolve(page));await p.evaluate(()=>window.ready);await p.waitForTimeout(300);
  if(errs.length)throw new Error('Erreur page : '+errs.join(' | '));
  const D=await p.evaluate(()=>DURATION);const cues=await p.evaluate(()=>cues());
  if(process.env.PREVIEW){for(let t=.3;t<D;t+=+process.env.PREVIEW){await p.evaluate(t=>render(t),t);await p.screenshot({path:path.join(work,`pv_${id}_${t.toFixed(1)}.jpg`),type:'jpeg',quality:60})}await b.close();console.log('preview',D);return}
  const fr=path.join(tmp,'fr');fs.mkdirSync(fr,{recursive:true});const fps=60,N=Math.round(D*fps);
  for(let i=0;i<N;i++){await p.evaluate(t=>render(t),i/fps);await p.screenshot({path:path.join(fr,String(i).padStart(4,'0')+'.jpg'),type:'jpeg',quality:88})}
  await b.close();
  await finish({D,cues,fr,fps:60},v,sfxDir);fs.rmSync(page,{force:true});
})().catch(e=>{console.error(e);process.exit(1)});

// rendu 3D : serveur local + 3 navigateurs en parallèle (WebGL logiciel), 30 i/s
async function render3d(duration){
  const {spawn}=require('child_process');const port=8130+Math.floor(Math.random()*50);
  const srv=spawn('node',[path.join(ROOT,'3d','serve.js'),String(port)],{env:{...process.env,WORK:path.resolve(work)},stdio:'ignore'});
  await new Promise(r=>setTimeout(r,600));
  const fps=30,N=Math.round(duration*fps),fr=path.join(tmp,'fr');fs.mkdirSync(fr,{recursive:true});
  const SPEC=JSON.stringify({...spec,duration});let D,cues,meta={};
  const worker=async(a,z)=>{const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
    const p=await b.newPage({viewport:{width:1920,height:1080}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
    await p.addInitScript(`window.SPEC=${SPEC}`);await p.goto(`http://localhost:${port}/${PAGE3D}?s=${process.env.S3D||1}`);
    await p.waitForFunction('window.ready',null,{timeout:300000});if(errs.length)throw new Error('Erreur page 3D : '+errs.join(' | '));
    D=await p.evaluate('DURATION');cues=await p.evaluate('cues()');meta=await p.evaluate('window.META||{}');
    if(process.env.PREVIEW){for(let t=0;t<D;t+=+process.env.PREVIEW){await p.evaluate(`renderAt(${t})`);await p.screenshot({path:path.join(work,`pv_${id}_${t.toFixed(1)}.jpg`),type:'jpeg',quality:60})}}
    else for(let i=a;i<z;i++){const f=path.join(fr,String(i).padStart(4,'0')+'.jpg');if(fs.existsSync(f))continue;await p.evaluate(`renderAt(${i/fps})`);await p.screenshot({path:f,type:'jpeg',quality:92})}
    await b.close()};
  try{if(process.env.PREVIEW)await worker(0,0);else{const K=3,step=Math.ceil(N/K);await Promise.all(Array.from({length:K},(_,k)=>worker(k*step,Math.min(N,(k+1)*step))))}}
  finally{srv.kill()}
  if(process.env.PREVIEW){console.log('preview',D);process.exit(0)}
  return {D,cues,fr,fps,reveal:meta.reveal,endT:meta.end};
}

async function finish({D,cues,fr,fps},v,sfxDir,music){
  // audio : voix + bruitages → loudnorm -14 LUFS
  const inputs=[],filters=[];let n=0;
  if(Array.isArray(v))for(const c of v){inputs.push('-i',c.file);filters.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(c.t*1000)}:all=1,volume=1.15[a${n}]`);n++}
  else if(v){inputs.push('-i',v.file);filters.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(VOICE_DELAY*1000)}:all=1,volume=1.0[a${n}]`);n++}
  if(music){inputs.push('-i',music);filters.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,volume=0.55[a${n}]`);n++}
  for(const c of cues){if(c.t>=D)continue;inputs.push('-i',path.join(sfxDir,c.s+'.wav'));filters.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(c.t*1000)}:all=1,volume=${c.g}[a${n}]`);n++}
  const mix=filters.join(';')+';'+Array.from({length:n},(_,i)=>`[a${i}]`).join('')+`amix=inputs=${n}:normalize=0:duration=longest,atrim=0:${D.toFixed(3)},afade=t=out:st=${(D-.6).toFixed(3)}:d=0.6,loudnorm=I=-14:TP=-1.5:LRA=11[aout]`;
  const wav=path.join(tmp,'mix.wav');
  sh('ffmpeg',['-y',...inputs,'-filter_complex',mix,'-map','[aout]','-ar','44100','-ac','2',wav]);
  fs.mkdirSync(path.dirname(outMp4),{recursive:true});
  sh('ffmpeg',['-y','-framerate',String(fps),'-i',path.join(fr,'%04d.jpg'),'-i',wav,'-vf',fps===60?'tmix=frames=2,fps=30,format=yuv420p':'format=yuv420p',
    '-c:v','libx264','-preset','slow','-crf','20','-maxrate','8M','-bufsize','16M','-profile:v','high','-movflags','+faststart','-c:a','aac','-b:a','192k','-shortest',outMp4]);
  // couverture JPG
  sh('ffmpeg',['-y','-ss',String(IS3D?0.9:Math.min(D-3,2.4)),'-i',outMp4,'-frames:v','1','-q:v','3',outMp4.replace(/\.mp4$/,'.jpg')]);
  fs.rmSync(tmp,{recursive:true,force:true});
  console.log(JSON.stringify({out:outMp4,duration:D,voice:!!v,chars:spec.voice?.length||(spec.beats||[]).reduce((a,b)=>a+(b.say||'').length,0)}));
}
