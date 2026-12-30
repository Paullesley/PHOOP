import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

// Only the owner-key digest goes into the Worker. Never commit an owner key.
let digest;
if(process.env.TEMPO_OWNER_DIGEST){
  digest=process.env.TEMPO_OWNER_DIGEST;
}else{
  const ownerFile=process.env.TEMPO_OWNER_FILE||join(process.cwd(),'.tempo-owner.json');
  const {digest:stored}=JSON.parse(readFileSync(ownerFile,'utf8').replace(/^\uFEFF/,''));
  digest=stored;
}
if(!/^[0-9a-f]{64}$/.test(digest)) throw Error('Missing Tempo owner key digest.');
const files = {};
for (const file of [
  'index.html','style.css','mobile.css','muscles.css','friends.css',
  'data.js','model.js','recovery.js','app.js','muscles.js','muscle-ui.js',
  'friends-core.js','friends.js','aurora.js','mobile.js'
]) {
  files['/'+file] = readFileSync(new URL('../'+file,import.meta.url),'utf8');
}
for(const name of ['login.html','account.css','account.js','vault.js','merge.js','sync.js','fitbit.js','privacy.html']) files['/'+name]=readFileSync(new URL('./'+name,import.meta.url),'utf8');
files['/index.html'] = files['/index.html']
  .replace('</head>','<link rel="stylesheet" href="/account.css"><script defer src="/vault.js"></script><script defer src="/merge.js"></script><script defer src="/sync.js"></script><script defer src="/account.js"></script><script defer src="/fitbit.js"></script></head>')
  .replace("default-src 'none';","default-src 'none'; connect-src 'self';")
  .replace('<button class="primary" id="personal">Start personal log</button>','<button class="primary" data-fit="open">Connect or refresh Fitbit</button><button id="personal">Use personal log only</button>')
  .replace('For recovery, rate your morning before looking at any scores. Sync the Air in Google Health and run','For recovery, check in before viewing scores. For optional manual imports, run')
  .replace('It stays in this browser, separate from the sample.','Manage private sync under More → Account sync. Samples never sync.')
  .replace('The dashboard reads it in memory. Reload to clear the snapshot. Personal logs remain.','Imports open in memory. Save a copy to your account from More → Account sync.')
  .replace(/<a href="README.md".*?<\/a>/,'the setup guide on your PC');
for(const file of ['tempo.webmanifest','offline.html','sw.js'])
  files['/'+file]=readFileSync(new URL(file,import.meta.url),'utf8');
for(const size of [180,192,512]){
  const path='/tempo-'+size+'.png';
  files[path]=readFileSync(new URL('.'+path,import.meta.url),'base64');
}
for(const path of ['/index.html','/login.html']){
  files[path]=files[path].replace('</head>','<link rel="manifest" href="/tempo.webmanifest"><link rel="apple-touch-icon" href="/tempo-180.png"><link rel="icon" href="/tempo-192.png"></head>')
    .replace('img-src data:;', "img-src 'self' data:; manifest-src 'self'; worker-src 'self';");
}
if (process.env.TEMPO_FONT_DIR) {
  for (const [alias,name] of [
    ['Proxima Nova Regular','ProximaNova-Regular'],
    ['Proxima Nova Semibold','ProximaNova-Semibold'],
    ['Proxima Nova Bold','ProximaNova-Bold'],
    ['DINPro Bold','DINPro-Bold']
  ]) {
    const path='/'+name+'.woff2';
    const binary=readFileSync(join(process.env.TEMPO_FONT_DIR,name+'.woff2'));
    if(binary.toString('ascii',0,4)!=='wOF2') throw Error('Expected WOFF2 for '+name);
    files[path]=binary.toString('base64');
    const prefix='local("'+alias+'")';
    if(!files['/mobile.css'].includes(prefix)) throw Error('Missing font entry for '+alias);
    files['/mobile.css']=files['/mobile.css'].replace(prefix,'url("'+path+'") format("woff2"),'+prefix);
  }
}
const output=process.env.TEMPO_TEST_DIR?join(process.env.TEMPO_TEST_DIR,'bundle.mjs'):new URL('bundle.mjs',import.meta.url);
writeFileSync(output,'export const ownerDigest='+JSON.stringify(digest)+';\nexport default '+JSON.stringify(files)+';\n');
console.log('Tempo web files: '+Object.keys(files).join(' '));
