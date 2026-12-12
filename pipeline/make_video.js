// Fabrique une vidéo TikTok ZAHR 16:9 au style « morph » à partir d'un script JSON.
// Usage : node pipeline/make_video.js <spec.json> <dossier_travail> <sortie.mp4>
// Le dossier de travail doit contenir les captures (s_*.png, m_*.png, l_*.png).
// Voix : ElevenLabs (Charlie) — la clé est fournie par l'environnement (proxy), jamais écrite ici.
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const {chromium}=require('playwright');
const [specPath,work,outMp4]=process.argv.slice(2);
const spec=JSON.parse(fs.readFileSync(specPath,'utf8'));
const ROOT=__dirname;const VOICE_ID='IKne3meq5aSn9XLyUdCD';const VOICE_DELAY=.35;
const SFX={whoosh:'whoosh/fast',pop:'pop/soft',click:'click/mouse',success:'success/rise',impact:'boom/deep',braam:'braam/swell',riser:'rise/air'};
const sh=(cmd,args)=>{try{return execFileSync(cmd,args,{stdio:['ignore','pipe','pipe'],maxBuffer:1<<26}).toString()}catch(e){throw new Error(cmd+' a échoué :\n'+String(e.stderr||'').slice(-1500))}};
const id=path.basename(outMp4,'.mp4');const tmp=path.join(work,'tmp_'+id);fs.mkdirSync(tmp,{recursive:true});

async function voice(){
  const text=spec.voice;if(!text)return null;
  // voix déjà générée lors d'un essai précédent : on la réutilise (économise le quota)
  const vdir=path.join(work,'voices');fs.mkdirSync(vdir,{recursive:true});const vf=path.join(vdir,id+'.mp3'),af=path.join(vdir,id+'.json');
  if(fs.existsSync(vf)&&fs.existsSync(af)){const e=JSON.parse(fs.readFileSync(af)).character_end_times_seconds;return {file:vf,dur:e[e.length-1]}}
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
  return {file:f,dur:ends[ends.length-1]};
}
function sfx(){const d=path.join(work,'sfx');fs.mkdirSync(d,{recursive:true});
  for(const [k,v] of Object.entries(SFX)){const f=path.join(d,k+'.wav');if(!fs.existsSync(f))sh('earshot',['make','--sound',v,'-o',f])}return d}

(async()=>{
  const v=process.env.PREVIEW?null:await voice();
  if(!v)console.error('⚠ pas de voix : vidéo produite avec bruitages seuls');
  const duration=Math.max(10.4,Math.min(15,v?v.dur+VOICE_DELAY+2.2:12));
  const sfxDir=sfx();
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
  // audio : voix + bruitages → loudnorm -14 LUFS
  const inputs=[],filters=[];let n=0;
  if(v){inputs.push('-i',v.file);filters.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(VOICE_DELAY*1000)}:all=1,volume=1.0[a${n}]`);n++}
  for(const c of cues){if(c.t>=D)continue;inputs.push('-i',path.join(sfxDir,c.s+'.wav'));filters.push(`[${n}:a]aresample=44100,aformat=channel_layouts=stereo,adelay=${Math.round(c.t*1000)}:all=1,volume=${c.g}[a${n}]`);n++}
  const mix=filters.join(';')+';'+Array.from({length:n},(_,i)=>`[a${i}]`).join('')+`amix=inputs=${n}:normalize=0:duration=longest,atrim=0:${D.toFixed(3)},afade=t=out:st=${(D-.6).toFixed(3)}:d=0.6,loudnorm=I=-14:TP=-1.5:LRA=11[aout]`;
  const wav=path.join(tmp,'mix.wav');
  sh('ffmpeg',['-y',...inputs,'-filter_complex',mix,'-map','[aout]','-ar','44100','-ac','2',wav]);
  fs.mkdirSync(path.dirname(outMp4),{recursive:true});
  sh('ffmpeg',['-y','-framerate','60','-i',path.join(fr,'%04d.jpg'),'-i',wav,'-vf','tmix=frames=2,fps=30,format=yuv420p',
    '-c:v','libx264','-preset','slow','-crf','19','-profile:v','high','-movflags','+faststart','-c:a','aac','-b:a','192k','-shortest',outMp4]);
  // couverture JPG (début du 2e plan pleinement visible)
  sh('ffmpeg',['-y','-ss',String(Math.min(D-3,2.4)),'-i',outMp4,'-frames:v','1','-q:v','3',outMp4.replace(/\.mp4$/,'.jpg')]);
  fs.rmSync(tmp,{recursive:true,force:true});fs.rmSync(page,{force:true});
  console.log(JSON.stringify({out:outMp4,duration:D,voice:!!v,chars:spec.voice?.length||0}));
})().catch(e=>{console.error(e);process.exit(1)});
