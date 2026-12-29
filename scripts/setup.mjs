import {createHash,randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import readline from 'node:readline/promises';
import {stdin as input,stdout as output} from 'node:process';

function arg(name){
 const prefix='--'+name+'=';
 const item=process.argv.find(v=>v.startsWith(prefix));
 return item?item.slice(prefix.length):undefined;
}
async function ask(question,defaultValue=''){
 if(!input.isTTY)return defaultValue;
 const rl=readline.createInterface({input,output});
 const answer=await rl.question(defaultValue?`${question} [${defaultValue}]: `:`${question}: `);
 rl.close();
 return answer.trim()||defaultValue;
}
const configPath='.tempo.config.json';
let existing={};
if(existsSync(configPath))existing=JSON.parse(readFileSync(configPath,'utf8'));
const workerName=arg('worker')||await ask('Worker name',existing.workerName||'tempo');
if(!/^[a-z0-9-]{1,63}$/i.test(workerName)||workerName.includes('--'))throw new Error('Worker name must contain letters, numbers and hyphens.');
const appUrl=(arg('app-url')||await ask('Deployed app URL (include https://)',existing.appUrl||'')).trim().replace(/\/+$/,'');
if(appUrl&&!/^https:\/\/[^/]+$/i.test(appUrl))throw new Error('App URL must be an HTTPS origin with no path.');
const googleClientId=(arg('google-client-id')||await ask('Google OAuth web client ID (leave blank to set later)',existing.googleClientId||'')).trim();
const googleClientSecret=arg('google-client-secret')||await ask('Google OAuth client secret (leave blank to set later)','');
const ownerKey=arg('owner-key');
if(googleClientId&&!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(googleClientId))throw new Error('Invalid Google OAuth web client ID.');
if(googleClientSecret&&!/^[A-Za-z0-9_-]{16,256}$/.test(googleClientSecret))throw new Error('Invalid Google OAuth client secret.');

const wrangler=readFileSync('wrangler.toml','utf8').replace(/^name\s*=.*$/m,`name = "${workerName}"`);
writeFileSync('wrangler.toml',wrangler);
writeFileSync(configPath,JSON.stringify({workerName,appUrl,googleClientId},null,2)+'\n');

let owner;
if(ownerKey){
 owner=createHash('sha256').update(ownerKey).digest('hex');
 writeFileSync('.tempo-owner.json',JSON.stringify({digest:owner},null,2)+'\n');
 console.log('Imported the supplied owner key digest. The key itself was not written to disk.');
}else if(existsSync('.tempo-owner.json')){
 owner=JSON.parse(readFileSync('.tempo-owner.json','utf8')).digest;
 console.log('Keeping the existing owner-key digest.');
}else{
 const key='tempo_'+randomBytes(24).toString('hex');
 owner=createHash('sha256').update(key).digest('hex');
 writeFileSync('.tempo-owner.json',JSON.stringify({digest:owner},null,2)+'\n');
 console.log('\nSAVE THIS OWNER KEY NOW in a password manager:\n'+key+'\n');
 console.log('It is not written to disk. Losing it prevents owner sign-in and account recovery.\n');
}

if(googleClientId&&googleClientSecret&&appUrl){
 let googleConfig;
 if(existsSync('.tempo-google.json')){
  googleConfig=JSON.parse(readFileSync('.tempo-google.json','utf8'));
  if(!/^[A-Za-z0-9+/]{43}=$/.test(googleConfig.box||''))googleConfig=null;
 }
 if(!googleConfig){
  googleConfig={box:randomBytes(32).toString('base64')};
  writeFileSync('.tempo-google.json',JSON.stringify(googleConfig,null,2)+'\n');
 }
 const google=JSON.stringify({client_id:googleClientId,client_secret:googleClientSecret,redirect_uri:appUrl+'/fitbit/callback',box:googleConfig.box});
 const npx=process.platform==='win32'?'npx.cmd':'npx';
 const result=spawnSync(npx,['--yes','wrangler@4.177.0','secret','put','TEMPO_GOOGLE','--name',workerName],{input:google,stdio:['pipe','inherit','inherit'],encoding:'utf8',shell:/\.cmd$/i.test(npx)});
 if(result.status!==0)throw new Error('Cloudflare secret setup failed.');
 console.log('Google Worker secret configured.');
}
console.log('Setup complete.');
