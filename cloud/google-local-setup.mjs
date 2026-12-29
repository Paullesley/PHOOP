// One-use fallback for browsers without file download support. Loopback only.
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const path='/'+randomBytes(24).toString('hex');
const redirect='https://YOUR_APP_URL/fitbit/callback';
const config=fileURLToPath(new URL('connect-google.ps1',import.meta.url));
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
   return res.end('<title>Tempo local setup</title><h1>Tempo Circle Web</h1><p>Store Google settings in the tempo Worker secret on Cloudflare. This page closes after one submission.</p><form method="post" autocomplete="off"><label>Client ID<input name="id" type="password" required autocomplete="off"></label><br><label>Client secret<input type="password" name="key" required autocomplete="new-password"></label><br><button>Install for Tempo Circle</button></form>');
 }
 if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/x-www-form-urlencoded'||!(Number(req.headers['content-length'])<=2048))return finish(403,'Denied '+[req.method==='POST',req.headers.origin===origin,req.headers['content-type']==='application/x-www-form-urlencoded',Number(req.headers['content-length'])<=2048].join('-'));
 let raw='';for await(const part of req)raw+=part;
 const params=new URLSearchParams(raw);
 const web={client_id:params.get('id'),client_secret:params.get('key'),redirect_uris:[redirect]};
 if(used||!/^000000000000-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(web.client_id)||!/^GOCSPX-[a-zA-Z0-9_-]{16,120}$/.test(web.client_secret))return finish(400,'Incorrect client format');
 used=true;server.close();
 const child=spawn('pwsh.exe',['-NoProfile','-File',config,'-FromStdin',...(validate?['-ValidateOnly']:[])],{stdio:['pipe','ignore','ignore'],windowsHide:true,timeout:95000});
 child.stdin.on('error',()=>{});child.stdin.end(JSON.stringify({web}));
 child.once('error',()=>console.log('PowerShell startup failed'));
 child.once('close',code=>{
   const result=code===0?(validate?'Validated':'Installed'):'Setup failed';
   console.log(result);finish(code===0?200:500,result);
 });
});
server.listen(0,'127.0.0.1',()=>{
 origin='http://127.0.0.1:'+server.address().port;
 if(validate){
   fetch(origin+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({id:'000000000000-fixture.apps.googleusercontent.com',key:'GOCSPX-syntheticfixturetest'})}).then(async r=>{if(!r.ok)process.exitCode=1;await r.text()});
 }else console.log(origin+path);
 setTimeout(()=>server.close(),360000).unref();
});
