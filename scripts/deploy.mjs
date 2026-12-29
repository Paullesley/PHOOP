import {existsSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';

if(!existsSync('.tempo-owner.json'))throw new Error('Run npm run setup first.');
const config=JSON.parse(readFileSync('.tempo.config.json','utf8'));
if(!/^[a-z0-9][a-z0-9-]{0,62}$/i.test(config.workerName))throw new Error('Invalid Worker name.');
const update=process.argv.includes('--confirm-update='+config.workerName);
const create=process.argv.includes('--confirm-new-deployment='+config.workerName);
if(!update&&(config.windowsOwner||!create)){
 throw new Error('Confirm the exact Worker name with --confirm-update=<name> for updates or --confirm-new-deployment=<name> for new groups.');
}
if(process.env.TEMPO_OWNER_DIGEST||process.env.TEMPO_OWNER_FILE||process.env.TEMPO_TEST_DIR){
 throw new Error('Clear test owner overrides before deploying.');
}
const npx=process.platform==='win32'?'npx.cmd':'npx';
const build=spawnSync(process.execPath,['cloud/build.mjs'],{stdio:'inherit'});
if(build.status!==0)process.exit(build.status||1);
const deploy=spawnSync(npx,['--yes','wrangler@4.177.0','deploy','--name',config.workerName],{stdio:'inherit',shell:/\.cmd$/i.test(npx)});
process.exit(deploy.status||0);
