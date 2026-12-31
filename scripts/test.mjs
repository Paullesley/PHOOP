import {spawnSync} from 'node:child_process';

function run(command,args=[]){
 const result=spawnSync(command,args,{stdio:'inherit',shell:/\.cmd$/i.test(command)});
 if(result.error)throw result.error;
 if(result.status!==0)process.exit(result.status||1);
}
run(process.platform==='win32'?'py':'python3',['-m','unittest','test_capture.py','test_preview.py']);
for(const test of ['test_recovery.cjs','test_muscles.cjs','test_friends.cjs'])run(process.execPath,[test]);
run(process.execPath,['test_personal.cjs']);
run(process.execPath,['test_pilot.cjs']);
run(process.execPath,['test_drafts.cjs']);
run(process.execPath,['check.cjs']);
// npm puts our pinned Wrangler on PATH. The runtime suite runs test_online.cjs.
run(process.execPath,['cloud/test-runtime.mjs']);
