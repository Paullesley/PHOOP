import {createHash,randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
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
if(!/^[a-z0-9][a-z0-9-]{0,62}$/i.test(workerName)||workerName.includes('--'))throw new Error('Worker name must contain letters, numbers and hyphens.');
const appUrl=(arg('app-url')||await ask('Deployed app URL (include https://)',existing.appUrl||'')).trim().replace(/\/+$/,'');
if(appUrl&&!/^https:\/\/[^/]+$/i.test(appUrl))throw new Error('App URL must be an HTTPS origin with no path.');
const windowsOwner=process.argv.includes('--windows-owner')||existing.windowsOwner===true;
const clientFile=arg('google-client-file');
if(existing.workerName&&existing.workerName!==workerName)throw new Error('This directory already belongs to a different Worker. Use a separate checkout.');
if(windowsOwner&&((!arg('worker')&&!existing.workerName)||!appUrl))throw new Error('Specify the original Worker name and URL for Windows setup.');
if(windowsOwner&&arg('owner-key'))throw new Error('Choose one source for the owner key.');
if(appUrl&&new URL(appUrl).origin!==appUrl)throw new Error('Use the exact HTTPS origin of the app.');
let web;
if(clientFile){
 try{
  web=JSON.parse(readFileSync(clientFile,'utf8').replace(/^\uFEFF/,'')).web;
 }catch{throw new Error('Cannot read the Google web client JSON.');}
 if(!appUrl||!web?.client_id||!web.client_secret||!web.redirect_uris?.includes(appUrl+'/fitbit/callback')){
  throw new Error('Select a Google web client with the configured Tempo callback.');
 }
}
let googleClientId=web?.client_id||arg('google-client-id');
let googleClientSecret=web?.client_secret||arg('google-client-secret');
if(!windowsOwner&&!clientFile){
 googleClientId ||= await ask('Google OAuth web client ID (leave blank to set later)',existing.googleClientId||'');
 googleClientSecret ||= await ask('Google OAuth client secret (leave blank to set later)');
}
googleClientId=(googleClientId||existing.googleClientId||'').trim();
if(googleClientSecret&&(!appUrl||!googleClientId))throw new Error('Provide the Worker URL and Google client ID before setting a secret.');
const ownerKey=arg('owner-key');
if(googleClientId&&!/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(googleClientId))throw new Error('Invalid Google OAuth web client ID.');
if(googleClientSecret&&!/^[A-Za-z0-9_-]{16,256}$/.test(googleClientSecret))throw new Error('Invalid Google OAuth client secret.');

const ownerFile='.tempo-owner.json';
const saved=existsSync(ownerFile)?JSON.parse(readFileSync(ownerFile,'utf8')):null;
let digest=saved?.digest;
if(windowsOwner){
 if(process.platform!=='win32')throw new Error('Use the original Windows profile.');
 const path=join(process.env.LOCALAPPDATA,'TempoAir','circle-owner.json');
 digest=JSON.parse(readFileSync(path,'utf8').replace(/^\uFEFF/,'')).digest;
}else if(ownerKey){
 if(!/^tempo_[a-f0-9]{48}$/.test(ownerKey))throw new Error('Invalid owner key format.');
 digest=createHash('sha256').update(ownerKey).digest('hex');
}else if(!saved){
 if(existing.workerName)throw new Error('Restore the existing owner digest before continuing.');
 const key='tempo_'+randomBytes(24).toString('hex');
 digest=createHash('sha256').update(key).digest('hex');
 console.log('\nSAVE THIS OWNER KEY NOW in a password manager:\n'+key+'\n');
 console.log('It is not written to disk. Losing it prevents owner sign-in and account recovery.\n');
}
if(!/^[a-f0-9]{64}$/.test(digest)||saved&&saved.digest!==digest)throw new Error('Invalid or mismatched owner digest. Setup stopped.');
if(!saved)writeFileSync(ownerFile,JSON.stringify({digest},null,2)+'\n',{flag:'wx',mode:0o600});
writeFileSync(configPath,JSON.stringify({workerName,appUrl,googleClientId,windowsOwner},null,2)+'\n');
console.log('Local deployment settings saved. Owner digest confirmed.');

if(googleClientId&&googleClientSecret&&appUrl){
 let googleConfig;
 if(windowsOwner){
  // Keep the original Windows-protected encryption key out of the project.
  const result=spawnSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',`
   $ErrorActionPreference='Stop'
   $path=Join-Path $env:LOCALAPPDATA 'TempoAir\\tempo-circle-google-box.dpapi'
   $key=Get-Content -LiteralPath $path | ConvertTo-SecureString
   [System.Net.NetworkCredential]::new('', $key).Password
  `],{encoding:'utf8',windowsHide:true});
  if(result.status!==0)throw new Error('Restore the original Windows Google encryption key before changing credentials.');
  googleConfig={box:result.stdout.trim()};
 }else if(existsSync('.tempo-google.json')){
  googleConfig=JSON.parse(readFileSync('.tempo-google.json','utf8'));
 }
 if(googleConfig&&!/^[A-Za-z0-9+/]{43}=$/.test(googleConfig.box||''))throw new Error('Invalid Google encryption key. Restore the original before continuing.');
 if(!googleConfig){
  const check=spawnSync(process.platform==='win32'?'npx.cmd':'npx',['--yes','wrangler@4.177.0','secret','list','--name',workerName,'--format','json'],{encoding:'utf8',shell:process.platform==='win32'});
  if(check.status!==0)throw new Error('Could not check existing Worker secrets. Deploy the Worker first.');
  if(JSON.parse(check.stdout).some(s=>s.name==='TEMPO_GOOGLE'))throw new Error('Restore the original .tempo-google.json before updating Google credentials.');
  googleConfig={box:randomBytes(32).toString('base64')};
  writeFileSync('.tempo-google.json',JSON.stringify(googleConfig,null,2)+'\n',{flag:'wx',mode:0o600});
 }
 const google=JSON.stringify({client_id:googleClientId,client_secret:googleClientSecret,redirect_uri:appUrl+'/fitbit/callback',box:googleConfig.box});
 const npx=process.platform==='win32'?'npx.cmd':'npx';
 const result=spawnSync(npx,['--yes','wrangler@4.177.0','secret','put','TEMPO_GOOGLE','--name',workerName],{input:google,stdio:['pipe','inherit','inherit'],encoding:'utf8',shell:/\.cmd$/i.test(npx)});
 if(result.status!==0)throw new Error('Cloudflare secret setup failed.');
 console.log('Google Worker secret configured.');
}
console.log('Setup complete.');
