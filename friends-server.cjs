'use strict';
// Private pilot. Loopback only. For remote access terminate HTTPS at a trusted proxy.
const http=require('node:http'),crypto=require('node:crypto'),fs=require('node:fs');
const path=require('node:path'),os=require('node:os'),rules=require('./friends-core.js');
const random=()=>crypto.randomBytes(32).toString('hex');
const hash=str=>crypto.createHash('sha256').update(str).digest('hex');
const groupCode=()=>crypto.randomBytes(8).toString('hex').toUpperCase();
const assets=new Set(('index.html style.css mobile.css muscles.css data.js model.js recovery.js app.js muscles.js muscle-ui.js personal-tools.js training-tools.js daily-tools.js workout-drafts.js mobile.js friends-core.js friends.js aurora.js friends.css README.md live-heart.js ble/public/measurement.js').split(' '));
function diskStore(dir){
 fs.mkdirSync(dir,{recursive:true,mode:0o700});
 const keyfile=path.join(dir,'key.bin'),file=path.join(dir,'friends.bin');
 if(!fs.existsSync(keyfile)){
   if(fs.existsSync(file))throw Error('Missing key. Restore the original key before starting.');
   fs.writeFileSync(keyfile,crypto.randomBytes(32),{mode:0o600,flag:'wx'});
 }
 const key=fs.readFileSync(keyfile);
 return {
   load(){
     if(!fs.existsSync(file))return rules.fresh();
     const data=fs.readFileSync(file);
     const dec=crypto.createDecipheriv('aes-256-gcm',key,data.subarray(0,12));
     dec.setAuthTag(data.subarray(12,28));
     return JSON.parse(Buffer.concat([dec.update(data.subarray(28)),dec.final()]).toString('utf8'));
   },
   save(state){
     const iv=crypto.randomBytes(12),enc=crypto.createCipheriv('aes-256-gcm',key,iv);
     const payload=Buffer.concat([enc.update(JSON.stringify(state),'utf8'),enc.final()]);
     fs.writeFileSync(file+'.new',Buffer.concat([iv,enc.getAuthTag(),payload]),{mode:0o600});
     fs.renameSync(file+'.new',file);
   }
 };
}
function makeServer({store,join,origin}){
 let state=store.load();
 const secure=!!origin;
 if(secure&&(new URL(origin).protocol!=='https:'||new URL(origin).origin!==origin))throw Error('TEMPO_ORIGIN must be an HTTPS origin without a path.');
 const cookie=secure?'__Host-tempo':'tempoPilot';
 const clean=()=>{
   const copy=structuredClone(state);
   rules.view(copy,'',Date.now());
   const histLen=s=>s.histories?.reduce((n,h)=>n+h.days.length,0)||0;
   if(copy.codes.length!==state.codes.length||copy.shares.length!==state.shares.length||histLen(copy)!==histLen(state)){store.save(copy);state=copy;}
 };
 clean();
 const timer=setInterval(()=>{try{clean();}catch{console.error('Could not persist expiry cleanup.');}},60000);
 timer.unref();
 const server=http.createServer(async(req,res)=>{
   const site=origin||'http://127.0.0.1:'+server.address().port;
   res.setHeader('Cache-Control','no-store');
   res.setHeader('Referrer-Policy','no-referrer');
   res.setHeader('X-Content-Type-Options','nosniff');
   res.setHeader('X-Frame-Options','DENY');
   const json=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
   if(req.headers.host!==new URL(site).host)return json(403,{error:'Use the configured address.'});
   if(req.method==='GET'){
     const name=req.url==='/'?'index.html':req.url.slice(1);
     if(!assets.has(name))return json(404,{});
     const mime={'.html':'text/html','.md':'text/plain','.css':'text/css','.js':'text/javascript'}[path.extname(name)];
     let content=fs.readFileSync(path.join(__dirname,name),'utf8');
     if(name==='index.html')content=content.replace('<html lang="en">','<html lang="en" data-friends="pilot">')
       .replace("default-src 'none';","default-src 'none'; connect-src 'self';");
     res.writeHead(200,{'Content-Type':mime+'; charset=utf-8'});res.end(content);return;
   }
   if(req.method!=='POST'||req.url!=='/friends'||req.headers.origin!==site||
      req.headers['content-type']!=='application/json'||req.headers['x-tempo']!=='friends')return json(403,{error:'Open Friends from the original site.'});
   if(!(Number(req.headers['content-length'])>0&&Number(req.headers['content-length'])<=16384))return json(400,{error:'Invalid request size.'});
   let body;
   try{
     const chunks=[];
     for await(const piece of req)chunks.push(piece);
     body=JSON.parse(Buffer.concat(chunks).toString('utf8'));
     if(!body||typeof body.action!=='string')throw Error();
   }catch{return json(400,{error:'Invalid request.'});}
   const token=(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookie+'='))?.slice(cookie.length+1);
   const who=token&&state.people.find(p=>p.auth===hash(token));
   const creating=body.action==='create',now=Date.now();
   if(creating&&(who||body.join!==join))return json(403,{error:'Check the private group code or refresh your profile.'});
   const session=creating?random():null;
   const id=who?.id||(creating?random().slice(0,24):'');
   const next=structuredClone(state);
   if(body.action!=='view'){
     try{rules.change(next,id,body,now,groupCode);}
     catch(e){return json(400,{error:e.message});}
     if(creating)next.people.find(p=>p.id===id).auth=hash(session);
   }
   const snapshot=rules.view(next,id,now);
   const histLen=s=>s.histories?.reduce((n,h)=>n+h.days.length,0)||0;
   if(body.action!=='view'||next.codes.length!==state.codes.length||next.shares.length!==state.shares.length||histLen(next)!==histLen(state)){
     try{store.save(next);state=next;}catch{return json(500,{error:'Could not save changes.'});}
   }
   if(creating||body.action==='removeProfile')res.setHeader('Set-Cookie',
     cookie+'='+(session||'')+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+(creating?31536000:0)+(secure?'; Secure':''));
   json(200,{snapshot});
 });
 server.on('close',()=>clearInterval(timer));
 return server;
}
if(require.main===module){
 const port=Number(process.env.TEMPO_PORT||8771),origin=process.env.TEMPO_ORIGIN,join=groupCode();
 const home=path.join(process.env.LOCALAPPDATA||os.homedir(),'TempoAir','friends');
 const server=makeServer({store:diskStore(home),origin,join});
 server.listen(port,'127.0.0.1',()=>{
   console.log('Tempo Friends private pilot. Open '+(origin||'http://127.0.0.1:'+port)+'/');
   console.log('Group code for new browser profiles (changes on restart): '+join);
   console.log('Use separate browser profiles for testing. Ctrl+C stops the server.');
 });
}
module.exports={makeServer,diskStore};
