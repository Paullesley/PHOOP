'use strict';
(()=>{
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
 const entry=document.querySelector('#entry');
 const account=document.documentElement.dataset.account;
 if(!account)try{sessionStorage.removeItem('tempo.work.active');localStorage.removeItem('tempo.work.device');}catch{}
 async function post(path,action,fields={}) {
   const res=await fetch(path,{method:'POST',cache:'no-store',credentials:'same-origin',
     headers:{'Content-Type':'application/json','X-Tempo':'account',...(account?{'X-Tempo-Account':account}:{})},
     body:JSON.stringify({action,...fields})});
   const data=await res.json();
   if(!res.ok)throw Error(data.error||'Try again.');
   return data;
 }
 async function copy(button,field){
   try{await navigator.clipboard.writeText(field.value);button.textContent='Copied';}
   catch{field.focus();field.select();button.textContent='Select and copy above';}
 }
 const savedFor=id=>'tempo.keySaved.'+id;
 function saved(id){try{return localStorage.getItem(savedFor(id))==='yes'}catch{return false}}
 function markSaved(id){try{localStorage.setItem(savedFor(id),'yes')}catch{}}
 const openApp=()=>location.replace('/');
 addEventListener('pageshow',event=>{if(event.persisted)openApp();});
 if(entry) {
   const key=entry.querySelector('input'),submit=entry.querySelector('button');
   const invite=location.hash.slice(1);
   if(location.hash)history.replaceState(null,'',location.pathname);
   if(/^join_[a-f0-9]{48}$/.test(invite))key.value=invite;
   function mode(){
     const join=key.value.trim().startsWith('join_');
     entry.querySelector('h1').textContent=join?'Join the group':'Welcome back';
     entry.querySelector('p').textContent=join?'Create your personal key. No stats are shared when you join.':'Use the private Tempo key saved in your password manager.';
     submit.textContent=join?'Join Tempo':'Sign in';
   }
   mode();
   key.addEventListener('input',mode);
   entry.addEventListener('submit',async event=>{
     event.preventDefault();
     if(submit.disabled)return;
     submit.disabled=true;
     const error=entry.querySelector('[role=alert]');
     error.textContent='';
     try{
       const value=key.value.trim();
       const result=await post('/session',value.startsWith('join_')?'join':'login',{key:value});
       await tempoVault.unlock(result.account,result.key||value).catch(()=>{});
       key.value='';
       if(!result.key)return openApp();
       const save=document.querySelector('#saveKey'),field=save.querySelector('textarea');
       entry.hidden=true;save.hidden=false;
       field.value=result.key;
       save.querySelector('.copyKey').onclick=e=>copy(e.target,field);
       const confirm=save.querySelector('#savedCheck'),open=save.querySelector('.enter');
       confirm.onchange=()=>{open.disabled=!confirm.checked};
       open.onclick=()=>{if(!confirm.checked)return;markSaved(result.account);field.value='';
         try{sessionStorage.setItem('tempo.welcome.'+result.account,'1')}catch{}
         openApp();};
     }catch(e){error.textContent=e.message;submit.disabled=false;}
   });
   return;
 }
 if(!account)return;
 globalThis.tempoKeyReminder=()=>'<button class="listrow" data-group="backup">Sign-in key <small>'+(saved(account)?'Saved · confirmed':'Check your backup')+'</small></button>';
 // Do not apply an invitation to someone who already has a session.
 if(location.hash)history.replaceState(null,'',location.pathname);
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('tempo.signin'):null;
 if(channel)channel.onmessage=()=>{sessionStorage.removeItem("tempo.work.active");openApp();};
 async function manage(action,target) {
   const data=await post('/group',action,{target});
   const memberRows=data.members.map(m=>'<div class="group-member"><span>'+esc(m.name||'Member · '+m.id.slice(0,6))+
     '<br><small>Joined '+new Date(m.joined).toLocaleDateString()+'</small></span><button data-group="prompt" data-member="'+m.id+'">Remove</button></div>').join('');
   const pending=data.pending.map((p,i)=>'<div class="group-member"><span>Invite '+(i+1)+'<br><small>Expires '+new Date(p.expires).toLocaleString()+'</small></span><button data-group="cancel" data-member="'+p.id+'">Cancel</button></div>').join('');
   show('Manage group','<p>Invite one person per link. Each link works once within 24 hours. Joiners are automatically connected to the owner and existing group members. Sharing stays opt-in.</p>'+
    (data.invite?'<label>Send this link privately now. It only appears here once.</label><textarea class="group-code" aria-label="Invitation link" readonly rows="4"></textarea><button class="primary" data-group="copy">Copy invite link</button>':
    '<button class="primary" data-group="issue">Create invite link</button>')+
    (pending?'<h3>Pending invitations</h3>'+pending:'')+
    '<h3>Members · '+(data.members.length+1)+'</h3><p>You · Owner</p>'+memberRows+'<p class="group-problem" role="alert"></p>');
   if(data.invite)sheet.querySelector('textarea').value=location.origin+'/#'+data.invite;
 }
 document.addEventListener('click',async event=>{
   const button=event.target.closest('[data-group]');
   if(!button||button.disabled)return;
   const {group,member}=button.dataset;
   if(group==='backup'){
     show('Keep your key safe','<p>Save your personal key as the password for '+esc(location.host)+' in your password manager. Check that you can retrieve it before signing out. Never share it with friends.</p><p>'+
       (account==='owner'?'Use the key saved at setup. If you originally used Windows protected storage, open My Tempo key.cmd on the original PC.':'Only you received the key when you joined. If lost, export your log before ending this session. A new invitation cannot unlock old backups.')+
       '</p><p>This confirmation stays on this device. Tempo cannot check your password manager.</p><button class="primary" data-group="saved">I saved my key in a password manager</button>');
     return;
   }
   if(group==='saved'){markSaved(account);sheet.close();render();return;}
   if(group==='copy')return copy(button,sheet.querySelector('textarea'));
   if(group==='prompt'){
     const name=button.parentNode.querySelector('span').firstChild.textContent;
     show('Remove member?','<p>Removing '+esc(name)+' signs them out on all devices and deletes their profile, connections, shared weeks, synced log and saved Fitbit files. Their local log stays on their device.</p><button class="danger" data-group="remove" data-member="'+member+'">Remove from group</button><p class="group-problem" role="alert"></p>');
     return;
   }
   button.disabled=true;
   try{
     if(group==='logout'){
       if(!await tempoSync.beforeLogout())return;
       await post('/session','logout');
       workoutDrafts.detach();
       await tempoVault.forget(account).catch(()=>{});
       channel?.postMessage('logout');
       openApp();return;
     }
     await manage(group,member);
   }catch(e){
     const p=sheet.querySelector('.group-problem');
     if(sheet.open&&p)p.textContent=e.message;
     else show('Account','<p>'+esc(e.message)+'</p>');
   }finally{button.disabled=false;}
 });
})();
