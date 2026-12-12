// Sert le moteur 3D (ce dossier) et le dossier de travail (captures, scripts) sous /work/.
// Usage : WORK=/chemin node serve.js [port]
const http=require('http'),fs=require('fs'),path=require('path');
const T={'.html':'text/html','.js':'text/javascript','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.glb':'model/gltf-binary'};
const WORK=process.env.WORK||'/tmp/zahr-work',PORT=+process.argv[2]||8123;
http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);
  const p=u.startsWith('/work/')?path.join(WORK,u.slice(6)):path.join(__dirname,u);
  fs.readFile(p,(e,d)=>{if(e){s.writeHead(404);return s.end()}s.writeHead(200,{'content-type':T[path.extname(p)]||'application/octet-stream'});s.end(d)})}).listen(PORT);
