import {spawnSync} from 'node:child_process';

function run(command,args=[]){
 const env={...process.env,TEMPO_OWNER_DIGEST:'0'.repeat(64)};
 const result=spawnSync(command,args,{stdio:'inherit',shell:/\.cmd$/i.test(command),env});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status||1);
}
run(process.platform==='win32'?'py':'python3',['-m','unittest','test_capture.py','test_preview.py']);
for(const test of ['test_recovery.cjs','test_muscles.cjs','test_friends.cjs','test_online.cjs'])run(process.execPath,[test]);
run(process.execPath,['check.cjs']);
const npx=process.platform==='win32'?'npx.cmd':'npx';
run(npx,['--yes','--package=wrangler@4.177.0','--','node','cloud/test-runtime.mjs']);
