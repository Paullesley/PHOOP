'use strict';
globalThis.tempoSync=(()=>{
 const id=tempoAccount,prefKey=accountKey('tempo.sync.v1');
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const clone=x=>JSON.parse(JSON.stringify(x));
 const zipped=stream=>new Response(stream.pipeThrough(new CompressionStream('gzip'))).blob();
 const unzip=blob=>new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).json();
 const on=()=>pref?.mode==='on';
 const dateText=t=>new Date(t).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 let restore;
 let state,pref,key,message='Checking…',error='',queue=Promise.resolve(),pendingFile,conflict,version=0,working=false,again;
 try{
   pref=JSON.parse(localStorage.getItem(prefKey));
   if(pref?.base&&(!localStorage.getItem(logKey)||saveWarning))pref=null;
 }catch{}
 function remember(value){
   localStorage.setItem(prefKey,JSON.stringify(value));pref=clone(value);
 }
 function paint(){
   for(const tag of document.querySelectorAll('[data-sync-state]'))tag.textContent=error?'Needs attention':message;
   let notice=el('syncNotice');
   if(!data.sample&&tab==='Home'&&(error||conflict||(!pref&&state&&(!state.enabled||!same(personal,blank()))))){
     if(!notice){
       notice=document.createElement('button');notice.id='syncNotice';notice.dataset.sync='open';
       el('main').append(notice);
     }
     notice.textContent=error?'Account sync · '+error:conflict?'Review changes from another device':'Sync your log across devices →';
   }else notice?.remove();
 }
 function status(text){message=text;paint();}
 async function api(op,{payload,file='',part=0,rev=state?.rev||0}={}){
   const res=await fetch('/sync',{method:'POST',credentials:'same-origin',cache:'no-store',
     headers:{'Content-Type':'application/octet-stream','X-Tempo':'sync','X-Tempo-Account':id,
       'X-Operation':op,'X-Revision':String(rev),'X-File':file,'X-Part':String(part)},
     body:payload,signal:AbortSignal.timeout(30000)});
   if(!res.ok){
     const body=await res.json().catch(()=>({}));
     throw Object.assign(new Error(body.error||'Could not sync. Try again.'),{status:res.status});
   }
   return op==='get'||op==='read'?res.arrayBuffer():res.json();
 }
 function requireKey(){
   if(!key)throw Error('Sign in again to unlock sync.');
   if(!globalThis.CompressionStream||!globalThis.DecompressionStream)throw Error('Update your browser to use encrypted sync.');
 }
 function serialize(fn){
   queue=queue.then(async()=>{
     working=true;error='';paint();
     try{await fn();return true;}
     catch(e){
       error=e.status===401?'Sign in again to sync.':e.name==='QuotaExceededError'?'Device storage full. Export a backup.':
         e.name==='OperationError'?'Cannot unlock the saved copy. Sign in again.':
         e instanceof TypeError||e.name==='TimeoutError'?'Offline or unavailable. Retrying when connected.':e.message;
       return false;
     }finally{working=false;paint();}
   });
   return queue;
 }
 function changed(){
   version++;
   if(on()){
     status('Changes pending');
     clearTimeout(again);again=setTimeout(()=>run(),180);
   }
 }
 function busyEditing(){
   return (sheet.open&&!sheet.querySelector('[data-vault-panel]'))||modal.open||
    !!document.querySelector('#main form:focus-within')||tab==='Journal';
 }
 function update(log){
   const d=todayRow()?.d;
   localStorage.setItem(logKey,JSON.stringify(log));
   personal=log;
   if(data.sample)return;
   book=personal;
   if(data.manual)data=personalView();
   else data.dates=[...new Set([...data.dates,...Object.keys(personal.days)])].sort();
   rows=data.dates.map(date=>summary(data,date));rows.forEach(applySleep);
   pos=rows.findIndex(x=>x.d===d);if(pos<0)pos=rows.length-1;
   pairToday();
   if(tab!=='Friends')render();
   globalThis.tempoAutoShare?.schedule('sync');
 }
 async function reconcile(consent=false,preference=''){
   status('Checking…');
   for(let attempt=0;attempt<4;attempt++){
     try{
       state=await api('state');
       if(!consent&&on()&&(!state.enabled||state.reset!==pref.reset)){
         remember({mode:'paused'});conflict=null;
         status('Cloud log reset');return;
       }
       if(saveWarning&& !pref)throw Error('Check browser storage before syncing. Your account copy was left unchanged.');
       if(!consent&&!on()){
         if(pref||!state.enabled||!same(personal,blank())){
           status(pref?'Paused':state.enabled?'Review and merge':'Off');return;
         }
         // Fresh device with no user entries. Restore an already enabled account.
         consent=true;
       }
       requireKey();
       if(!consent&&state.rev===pref.rev&&same(personal,pref.base)){
         conflict=null;status('Synced');return;
       }
       const base=pref?.reset===state.reset&&pref?.base?pref.base:blank();
       const remote=state.enabled?(pref?.rev===state.rev&&pref.base?pref.base:
         await unzip(new Blob([await tempoVault.decrypt(key,id,'log/'+state.rev,await api('read'))]))):blank();
       if(!remote?.days||!remote.wake||!remote.goal)throw Error('Could not read saved log.');
       const start=version,local=clone(personal);
       const choice=conflict?.rev===state.rev&&conflict?.version===version?preference:'';
       const merged=mergeLogs(base,local,remote,choice);
       if(merged.conflicts.length&&!choice){
         conflict={items:merged.conflicts,rev:state.rev,version};
         status('Review changes');return;
       }
       conflict=null;
       const value=merged.value;
       if(!same(value,local)&&busyEditing()){status('Finish editing to refresh');return;}
       const upload=!state.enabled||!same(remote,value);
       if(upload){
         const bytes=await (await zipped(new Blob([JSON.stringify(value)]).stream())).arrayBuffer();
         if(bytes.byteLength+28>2097152)throw Error('Log over 2 MiB compressed. Export a backup.');
         const payload=await tempoVault.encrypt(key,id,'log/'+(state.rev+1),bytes);
         if(start!==version)continue;
         const result=await api('write',{payload});
         state={...state,...result,enabled:1};
       }
       if(start!==version||(!same(local,value)&&busyEditing())){
         // Retain new edits while the prior upload was in flight.
         if(upload)remember({mode:'on',base:local,reset:state.reset,auto:pref?.auto});
         if(busyEditing()){status('Finish editing to refresh');return;}
         continue;
       }
       const confirmed=clone(value);
       if(!same(value,local))update(value);
       remember({mode:'on',base:confirmed,rev:state.rev,reset:state.reset,auto:pref?.auto});
       status('Synced');
       if(!same(personal,confirmed))changed();
       return;
     }catch(e){if(e.status!==409)throw e;}
   }
   throw Error('Another device is updating. Try again.');
 }
 function run(consent=false,choice=''){
   return serialize(()=>reconcile(consent,choice)).then(ok=>{refreshPanel();return ok;});
 }
 async function upload(){
   requireKey();
   if(!pendingFile||!on()||!state.enabled)throw Error('Enable sync first.');
   const original=pendingFile;
   state=await api('state');
   if(!state.enabled||state.reset!==pref.reset)throw Error('Account changed. Sync your log before saving this file.');
   status('Compressing…');
   const blob=await zipped(original.stream());
   if(blob.size>24*1024*1024)throw Error('Snapshot over 24 MiB compressed. Use a shorter capture.');
   const file=crypto.randomUUID().replaceAll('-',''),size=524288;
   await api('begin',{file});
   try{
     let part=0;
     for(let offset=0;offset<blob.size;offset+=size,part++){
       status('Saving '+Math.floor(offset*100/blob.size)+'%');
       const payload=await tempoVault.encrypt(key,id,file+'/'+part,await blob.slice(offset,offset+size).arrayBuffer());
       await api('append',{file,part,payload});
     }
     await api('finish',{file,part});
   }catch(e){await api('delete',{file}).catch(()=>{});throw e;}
   if(original===pendingFile)pendingFile=null;
   state=await api('state');status('Synced');
 }
 async function loadFile(file){
   requireKey();
   const info=state.files.find(x=>x.file===file);
   const parts=[];
   for(let part=0;part<info.parts;part++){
     status('Opening '+Math.floor(100*part/info.parts)+'%');
     parts.push(await tempoVault.decrypt(key,id,file+'/'+part,await api('get',{file,part})));
   }
   const next=parseSnapshot(await unzip(new Blob(parts)));
   next.dates=[...new Set([...next.dates,...Object.keys(personal.days)])].sort();
   globalThis.tempoFit?.pause();sheet.close();setData(next);savePersonalMode();status('Synced');
 }
 const action=(label,op,cls='listrow',file='')=>button(label,'data-sync="'+op+'" data-file="'+file+'"',cls);
 const label=x=>x===undefined?'Deleted':esc(JSON.stringify(x).slice(0,200));
 function panel(){
   const enabled=on(),files=state?.files||[];
   let content='<div data-vault-panel><p class="sync-line" data-sync-state>'+esc(message)+'</p>';
   if(error)content+='<p role="alert" class="group-problem">'+esc(error)+'</p>';
   if(!key||error.includes('Sign in again'))content+='<a class="listrow" href="/login.html">Sign in again with your private key</a>';
   if(conflict){
     content+='<h3>Both devices made changes</h3><p>Choose which version to keep for these conflicts. Other changes are combined.</p>'+
       conflict.items.map(c=>'<div class="sync-diff"><b>'+esc(c.label)+'</b><p>This device · '+label(c.mine)+'</p><p>Account · '+label(c.theirs)+'</p></div>').join('')+
       action('Keep device changes','local','primary')+action('Keep account changes','remote');
   }else if(!enabled){
     content+='<p>Sync workouts, sets, sleep, meals, weight, food log completion, journal notes, habits, muscle check-ins, recovery tests and settings to your personal account. This device encrypts the log before sending it to Cloudflare. Sign in with the same key to restore it.</p>'+
       '<p>Existing entries are merged. Your group owner manages the service. Friends only see summaries you separately approve. Fitbit files have their own controls.</p>'+
       (key?action(state?.enabled?'Merge and turn on sync':'Turn on sync','enable','primary'):'')+action('Keep on this device','pause');
   }else{
     content+='<p>Workouts, meals, sleep, journal, recovery history and settings sync privately. Friends only see summaries you choose to share.</p>'+
       (state?.saved?'<p>Last saved · '+dateText(state.saved)+'</p>':'')+
       action('Sync now','now','primary')+action('Pause on this device','pause');
   }
   if(error&&!enabled)content+=action('Retry','now');
   if(enabled){
     const used=files.reduce((n,f)=>n+f.size,0);
     content+='<h3>Fitbit snapshots</h3><p>'+ (used/1048576).toFixed(2)+' of 24 MiB used after compression. Files may include detailed health readings and location. Copies are encrypted on this device and saved in your Cloudflare account until you remove them.</p>'+
       (pendingFile?action('Save current Fitbit file','upload','primary'):'')+
       action(pref.auto?'Stop saving future imports':'Also save future imports from this device','auto')+
       (files.length?files.map(f=>'<div class="sync-file">'+action('Open · '+dateText(f.created)+' · '+Math.ceil(f.size/1024)+' KiB','get','listrow',f.file)+action('Remove','askFile','ftext',f.file)+'</div>').join(''):'<p>Use Data source → Import snapshot to open a file.</p>');
   }
   if(!conflict&&!data.sample)content+=action('Import a personal log export','pick')+'<input type="file" accept=".json,application/json" id="restoreLog" hidden>';
   if(state?.enabled)content+=action('Delete synced log and files','askErase','danger');
   show('Account sync',content+'</div>');paint();
 }
 function refreshPanel(){
   if(sheet.open&&sheet.querySelector('[data-vault-panel]')&&!sheet.querySelector('[data-confirm-sync]'))panel();
 }
 function imported(file){
   pendingFile=file;
   if(on()&&pref.auto)serialize(upload).then(ok=>{if(!ok)panel();});
   else if(on())panel();
 }
 document.addEventListener('change',async e=>{
   if(e.target.id!=='restoreLog'||!e.target.files[0])return;
   const file=e.target.files[0];
   try{
     if(file.size>5*1024*1024)throw Error('Choose a personal log under 5 MiB.');
     const input=exportedBook(await file.text());
     // A backup can restore readings, never consent to future collection.
     delete input.keepHistory;
     const preview=mergeLogs(blank(),personal,input);
     restore={input,original:clone(personal)};
     const count=Object.keys(input.days).length;
     show('Import personal log','<p>'+count+' log dates and '+Object.keys(input.archive||{}).length+' archived health summaries. Only the latest 730 archive dates are retained. Your current archive setting stays unchanged. New entries will be merged into this device’s log.'+
       (on()?' These changes will also sync to your account.':' Sync is off.')+'</p>'+
       (preview.conflicts.length?'<p>Conflicts · '+preview.conflicts.map(c=>esc(c.label)).join(', ')+'</p>'+
       action('Merge and keep current conflicts','keepCurrent','primary')+action('Merge and use imported conflicts','useImport'):
       action('Merge log','useImport','primary')));
   }catch(e){show('Cannot import','<p>'+esc(e instanceof SyntaxError?'Choose a Tempo personal log export.':e.message)+'</p>');}
 });
 function clearDevice(){
   show('Clear this device?', '<p>Remove this browser’s log and settings and pause sync. The account copy and any shared summaries stay available. Unsynced edits will be lost.</p>'+action('Clear this device','localClear','danger'));
 }
 document.addEventListener('click',async e=>{
   const btn=e.target.closest('[data-sync]');
   if(!btn||btn.disabled)return;
   const op=btn.dataset.sync,file=btn.dataset.file;
   if(op==='pick'){el('restoreLog').click();return;}
   if(op==='keepCurrent'||op==='useImport'){
     if(!restore||!same(restore.original,personal))return show('Log changed','<p>Choose the export again to review the latest changes.</p>');
     const result=mergeLogs(blank(),personal,restore.input,op==='keepCurrent'?'local':'remote');
     try{update(result.value);restore=null;changed();sheet.close();if(on())run();else panel();}
     catch{show('Cannot import','<p>Could not save this export on this device. Check your available storage.</p>');}
     return;
   }
   if(op==='open'){panel();if(!working&&!conflict)run();return;}
   if(op==='askErase'||op==='askFile'){
     const all=op==='askErase';
     show(all?'Delete synced data?':'Delete this file?','<div data-confirm-sync><p>'+(all?'Delete your encrypted log and all Fitbit files from the account. Local logs and shared weeks remain. Sync will pause.':'This removes this Fitbit file from your account on every device.')+'</p>'+
       action('Delete permanently',all?'erase':'delete','danger',file)+'</div>');return;
   }
   btn.disabled=true;
   if(['enable','now','local','remote'].includes(op)){
     await run(op!=='now',op==='local'||op==='remote'?op:'');btn.disabled=false;return;
   }
   const ok=await serialize(async()=>{
     if(op==='localClear'){
       workoutDrafts.clear();
       remember({mode:'paused'});localStorage.removeItem(logKey);
       personal=blank();pendingFile=null;conflict=null;status('Paused');sheet.close();
       setData(personalView());return;
     }
     if(op==='pause'){
       remember({...pref,mode:'paused',auto:false});conflict=null;status('Paused');sheet.close();
     }
     if(op==='auto')remember({...pref,auto:!pref.auto});
     if(op==='upload')await upload();
     if(op==='get')await loadFile(file);
     if(op==='delete'){await api('delete',{file});state=await api('state');}
     if(op==='erase'){
       await api('erase');remember({mode:'paused'});conflict=null;status('Paused');state=await api('state');
     }
   });
   if(!ok||sheet.open)panel();
 });
 async function beforeLogout(){
   await queue;
   if(on()&&(!same(personal,pref.base)||conflict)){
     const ok=await run();
     if(!ok||conflict||!same(personal,pref?.base))return confirm('Changes have not synced. Sign out and leave them on this device?');
   }
   return true;
 }
 const check=()=>{if(!working&&!document.hidden&&!busyEditing()&&(on()||!pref)&&!conflict)run();};
 addEventListener('storage',e=>{
   if(e.key!==prefKey||!e.newValue)return;
   const other=JSON.parse(e.newValue);
   if(other.mode==='paused'){
     pref=other;conflict=null;status('Paused');refreshPanel();
   }else if(on()&&other.rev!==pref.rev)check();
 });
 addEventListener('online',check);
 addEventListener('focus',check);
 document.addEventListener('visibilitychange',check);
 sheet.addEventListener('close',()=>{if(message.startsWith('Finish editing'))check();});
 setInterval(check,90000);
 serialize(async()=>{key=await tempoVault.get(id).catch(()=>null);await reconcile();}).then(refreshPanel);
 return {paint,changed,beforeLogout,clearDevice,imported};
})();
