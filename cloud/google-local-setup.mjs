// One-use local validation page. The npm setup command writes Worker secrets cross-platform.
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';

const path='/'+randomBytes(24).toString('hex');
const redirect=process.env.TEMPO_APP_URL ? new URL('/fitbit/callback',process.env.TEMPO_APP_URL).href : '';
const validate=process.argv.includes('--validate');
let used=false,origin;
const server=createServer(async(req,res)=>{
 res.setHeader('Content-Security-Policy',"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
 res.setHeader('Referrer-Policy','same-origin');
 res.setHeader('Cache-Control','no-store');
 const finish=(n,s)=>{res.writeHead(n,{'Content-Type':'text/plain'});res.end(s)};
 if(used||req.url!==path||'http://'+req.headers.host!==origin)return finish(404,'Unavailable');
 if(req.method==='GET'){
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});
  return res.end('<title>Tempo setup</title><h1>Tempo Google setup</h1><p>Run <code>npm run setup</code> in the project instead. This page only validates the redirect format.</p>');
 }
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/x-www-form-urlencoded'||Number(req.headers['content-length'])>2048)return finish(403,'Denied');
 let raw='';for await(const part of req)raw+=part;
 const params=new URLSearchParams(raw);
 const ok=/^[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(params.get('id'))&&/^GOCSPX-[A-Za-z0-9_-]{16,120}$/.test(params.get('key'))&&redirect;
 if(used||!ok)return finish(400,'Incorrect client format or missing TEMPO_APP_URL');
 used=true;server.close();finish(200,'Validated');
});
server.listen(0,'127.0.0.1',()=>{
 origin='http://127.0.0.1:'+server.address().port;
 if(validate){
  fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id:'fixture.apps.googleusercontent.com',key:'GOCSPX-syntheticfixturetest'})}).then(async r=>{if(!r.ok)process.exitCode=1;await r.text();server.close();});
 }else console.log(origin+path);
 setTimeout(()=>server.close(),360000).unref();
});
