import {existsSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

if(!existsSync('.tempo-owner.json'))throw new Error('Run npm run setup first.');
const confirm=process.argv.find(v=>v.startsWith('--confirm-new-deployment='))?.split('=',2)[1];
const config=existsSync('.tempo.config.json')?JSON.parse(readFileSync('.tempo.config.json','utf8')):{workerName:'tempo'};
if(!confirm||confirm!==config.workerName)throw new Error('Refusing to deploy: pass --confirm-new-deployment=<exact-worker-name> to create a new deployment. Never deploy PHOOP to an existing live Worker by accident.');
const npx=process.platform==='win32'?'npx.cmd':'npx';
const build=spawnSync(process.execPath,['cloud/build.mjs'],{stdio:'inherit'});
if(build.status!==0)process.exit(build.status||1);
const deploy=spawnSync(npx,['--yes','wrangler@4.177.0','deploy','--name',config.workerName],{stdio:'inherit',shell:/\.cmd$/i.test(npx)});
process.exit(deploy.status||0);
