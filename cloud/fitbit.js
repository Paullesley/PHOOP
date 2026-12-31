'use strict';
// Read on demand. Google stays the source of record between app visits.
globalThis.tempoFit=(()=>{
 const pref=accountKey('tempo.fit.paused');
 const ret=new URL(location.href).searchParams.get('fitbit');
 if(ret)history.replaceState(null,'',location.pathname);
 let state,working=false,note='',progress='',epoch=0,last=0,waiting=null;
 let checkedAt=0,historyDate='',checkFailed=false;
 let paused=false;
 try{paused=localStorage.getItem(pref)==='yes';}catch{}
 const notice={
   cancelled:'Connection cancelled or expired. Try again in the same browser.',
   retry:'Tempo could not finish linking your account. Try again once. If it repeats, tell the group owner that the callback failed.',
   client:'Google rejected Tempo’s app credentials or redirect address. Ask the group owner to check the Google web client settings.',
   grant:'Google rejected the one-time code. Start again in one tab and complete sign-in promptly. If it repeats, tell the group owner.',
   exchange_unavailable:'Tempo could not complete the exchange with Google. Wait a few minutes, then connect again.',
   exchange_rejected:'Google declined the token request. Ask the group owner to check the Google authorization settings.',
   offline_access:'Google did not return a refresh token for automatic sync. Try connecting again and approve access. If it repeats, tell the group owner.',
   profile:'Your Google account has no linked Google Health profile. Finish setup or migrate your Fitbit account in the Google Health app, then reconnect with that same account.',
   health_access:'Google Health denied the profile check. Ask the group owner to check the Health API and access permissions.',
   health_unavailable:'Tempo could not reach Google Health to check your profile. Try again later.',
   identity:'Google Health could not verify your profile. Check the account in the Google Health app and reconnect.',
   different:'This Google Health account is already linked elsewhere, or you selected a different account. Use your original account.',
   permissions:'Grant at least one read permission to continue.'
 };
 const panelOpen=()=>sheet.open&&sheet.querySelector('[data-fit-panel]');
 function timestamp(time){
   const date=day(time);
   return (date===day(Date.now())?'':shortDate(date)+' · ')+clock(time);
 }
 function connection(){
   if(checkFailed)return 'Check connection';
   if(!state)return 'Checking…';
   if(!state.configured)return 'Setup needed';
   if(state.reconnect)return 'Reconnect';
   if(!state.connected)return 'Connect';
   if(historyDate)return 'History · '+shortDate(historyDate);
   if(paused)return 'Paused';
   return 'Connected';
 }
 function syncTime(){
   if(historyDate)return 'Automatic sync paused';
   if(data.fitbit&&data.hasReadings)return 'Last sync '+timestamp(data.captured);
   if(checkedAt)return 'Last checked '+timestamp(checkedAt);
   return '';
 }
 function paint(){
   const text=progress||connection();
   document.querySelectorAll('[data-fit-status]').forEach(x=>x.textContent=text);
   const home=el('fitHome');
   if(!home)return;
   const invite=state?.configured&&!state.connected&&!checkFailed&&!note;
   if(invite&&!Object.keys(personal.days).length){
     home.innerHTML=act(`<span class="pair-art" aria-hidden="true">${icon('Health',32)}</span>
       <strong>Connect your Fitbit</strong><small>Bring sleep, heart rate and workouts into Tempo.</small>
       <span class="pair-link">Set up with Google ${arrow}</span>`,'open','fit-welcome');
     return;
   }
   const detail=progress||note||syncTime();
   const label=invite?'Connect Fitbit':state?.reconnect?'Reconnect Fitbit':'Fitbit';
   const subtitle=detail||(invite?'Set up with Google':connection());
   const tone=note||state?.reconnect||checkFailed?'warning':state?.connected&&!paused?'ready':'';
   home.innerHTML=act(`<i aria-hidden="true"></i><b>${label}</b><span>${esc(subtitle)}</span>${arrow}`,'open','fit-line '+tone);
 }
 const act=(label,k,cls='listrow')=>button(label,'data-fit="'+k+'"',cls);
 function panel(){
   let body='<div data-fit-panel><p class="fitstatus" data-fit-status></p>'+(note?'<p role="alert">'+esc(note)+'</p>':'');
   if(state?.connected&&syncTime())body+='<p>'+esc(syncTime())+'</p>';
   if(!state)body+=act('Retry','open');
   else if(!state.configured)body+='<p>Your group needs a Google Health web client before you can connect your tracker. No billing setup is needed in Tempo. Manual imports remain available under More → Data.</p>';
   else if(!state.connected||state.reconnect)body+=
     (!state.connected&&!note?'<p>First, finish setup in the Google Health mobile app. Use the same personal Google account here.</p>':'')+
     '<p>Tempo reads activity, exercise, sleep stages, heart rate, HRV, oxygen, breathing and temperature through Google Health for your dashboard, trends and recovery estimates. It checks your Google Health identifier to keep accounts separate.</p>'+
     '<p>Tempo’s Cloudflare server stores encrypted authorization tokens and passes your readings to this browser. Recovery tests can save scores and sleep totals in your log. Optional Account sync stores that log encrypted. Only summaries you confirm go to friends.</p>'+
     '<p>Read only. Google may request a new connection after seven days while the app is in testing. You can disconnect here at any time.</p>'+
     act(state.reconnect?'Reconnect with Google':'Agree and connect with Google','begin','primary');
   else body+='<p>Sync your tracker in the Google Health app first. Tempo checks for readings on open, when you return and every 15 minutes while active. '+(state.expires?'Google access expires '+esc(new Date(state.expires).toLocaleDateString())+'.':'Google has not specified an expiry date.')+'</p>'+
     act(paused?'Resume automatic sync':'Refresh now','refresh','primary')+
     '<p>Daily readings and recovery history cover 29 days. Minute activity and oxygen cover 7 days. The detailed heart rate chart covers 2 days. Choose an earlier end date to look further back.</p>'+
     '<label>Through date<input type="date" id="fitDate" value="'+day(Date.now())+'" max="'+day(Date.now())+'"></label>'+act('Load selected history','history')+
     (paused?'':act('Pause on this device','pause'));
   if(state?.connected&&!state.reconnect)body+=act('Renew Google access','begin');
   if(state?.connected)body+=act('Disconnect Fitbit','disconnect','danger');
   body+='<a class="listrow" href="/privacy.html" target="_blank" rel="noopener">Data use and deletion</a></div>';
   show('Fitbit',body);paint();
 }
 async function api(action,extra={}){
   const res=await fetch('/fitbit',{method:'POST',credentials:'same-origin',cache:'no-store',
     headers:{'Content-Type':'application/json','X-Tempo':'fitbit','X-Tempo-Account':tempoAccount},
     body:JSON.stringify({action,...extra}),signal:AbortSignal.timeout(35000)});
   const body=await res.json();
   if(!res.ok)throw Object.assign(Error(body.error||'Google Health is unavailable.'),{status:res.status});
   return body;
 }
 function boundary(end,delta){
   const d=new Date(end+'T00:00:00');d.setDate(d.getDate()+delta);
   const z=-d.getTimezoneOffset();
   return day(d)+'T00:00:00'+(z>=0?'+':'-')+pad(Math.floor(Math.abs(z)/60))+':'+pad(Math.abs(z)%60);
 }
 const delay=ms=>new Promise(ok=>setTimeout(ok,ms));
 async function stream(kind,through,run){
   const n=kind===HR?2:kind===HRV?30:kind.startsWith('daily-')||kind==='sleep'||kind==='exercise'?29:7;
   const args={kind,start:boundary(through,1-n),end:boundary(through,1),cursor:''};
   const points=[],seen=new Set();
   do{
     let page;
     for(let i=0;i<3;i++){
       if(run!==epoch)throw Error('Stopped');
       try{page=await api('page',args);break;}
       catch(e){
         if(![429,500,502,503,504].includes(e.status)||i===2)throw e;
         await delay(1200*(2**i));
       }
     }
     if(page.dataPoints)points.push(...page.dataPoints);
     args.cursor=page.nextPageToken||'';
     if(seen.has(args.cursor)||seen.size>80)throw Error('Pagination interrupted');
     seen.add(args.cursor);
     if(args.cursor)await delay(410);
   }while(args.cursor);
   return points;
 }
 function apply(){
   if(!waiting)return;
   if(data.sample){waiting=null;return;}
   if(sheet.open||modal.open||tab==='Journal'||tab==='Friends'||document.querySelector('main form:focus-within'))return;
   const {next,through,history}=waiting;
   waiting=null;
   if(!history&&(data.sample||(!data.manual&&!data.fitbit)||paused))return;
   const selected=history?through:todayRow()?.d;
   data=next;book=personal;
   data.dates=[...new Set([...personalView().dates,...data.dates,through])].sort();
   rows=data.dates.map(d=>summary(data,d));rows.forEach(applySleep);
   if(personal.keepHistory&&collectHistory(personal,rows,next))save();
   pos=rows.findIndex(r=>r.d===selected);if(pos<0)pos=rows.length-1;
   pairToday();render();
   if(!history)globalThis.tempoAutoShare?.schedule('fitbit');
   if(history)go('Home',true);
 }
 function pause(value=true){
   paused=value;epoch++;waiting=null;progress='';historyDate='';note='';checkedAt=0;
   try{localStorage.setItem(pref,value?'yes':'no');}catch{}
   paint();
 }
 async function sync(through=day(Date.now()),history=false){
   if(working||!state?.connected||state.reconnect)return;
   working=true;const run=++epoch;last=Date.now();note='';
   const capture={format:'tempo-air-v1',streams:{},errors:{}};
   const order=[...new Set(['sleep',RHR,NIGHT,HRV,'steps','exercise',...Object.keys(types).filter(k=>k!==HR),HR])];
   try{
     for(const [i,kind] of order.entries()){
       if(run!==epoch)return;
       progress='Syncing '+(i+1)+' / '+order.length;paint();
       try{capture.streams[kind]=await stream(kind,through,run);}
       catch(e){
         if(run!==epoch)return;
         if(e.status===428){state.reconnect=true;throw e;}
         if(![400,403,404,429,500,502,503,504].includes(e.status))throw e;
         capture.errors[kind]=e.message;
       }
       if(i<order.length-1)await delay(410);
     }
     if(run!==epoch)return;
     if(!Object.keys(capture.streams).length)throw Error('No streams available. Check your Google permissions.');
     capture.captured=new Date().toISOString();
     const next=parseSnapshot(capture);
     next.fitbit=true;
     next.historical=history;
     const missing=Object.keys(next.errors).length;
     const hasData=Object.values(next.streams).some(x=>x.pts.length);
     next.hasReadings=hasData;
     checkedAt=next.captured;
     historyDate=history?through:'';
     note=missing?missing+' streams unavailable. See More → Data.':!hasData?'Waiting for readings. Sync in Google Health.':'';
     if(hasData||!data.fitbit||history)waiting={next,through,history};
   }catch(e){if(run===epoch)note=e.status?e.message:'Sync interrupted. Try again.';}
   finally{working=false;progress='';paint();apply();if(panelOpen())panel();}
 }
 async function check(open=false,reopen=false){
   try{
     state=await api('status');
     if(checkFailed)note='';
     checkFailed=false;
     if(!state.connected){
       historyDate='';checkedAt=0;waiting=null;
       if(data.fitbit)setData(personalView());
     }
     if(open){panel();return;}
     const wait=reopen?30000:900000;
     if(state.connected&&!state.reconnect&&!paused&&!data.sample&&(data.manual||data.fitbit)&&Date.now()-last>=wait)await sync();
   }catch{checkFailed=true;note='Could not check the Fitbit connection.';if(open)panel();}
   paint();
 }
 document.addEventListener('click',async e=>{
   const b=e.target.closest('[data-fit]');
   if(!b||b.disabled)return;
   const k=b.dataset.fit;
   b.disabled=true;
   try{
     if(k==='open'){modal.close();await check(true);}
     if(k==='begin'){
       const result=await api('begin');
       if(new URL(result.url).origin!=='https://accounts.google.com')throw Error();
       location.assign(result.url);
     }
     if(k==='pause'){pause();sheet.close();setData(personalView());}
     if(k==='disconnect')show('Disconnect Fitbit?', '<p>This removes the Google connection on all devices and clears live readings here. Saved logs, snapshots and shared summaries have separate deletion controls.</p>'+act('Disconnect and revoke','confirm','danger'));
     if(k==='confirm'){
       const reply=await api('disconnect');pause();state={configured:true,connected:false};sheet.close();
       if(data.fitbit)setData(personalView());
       paint();
       if(!reply.revoked)show('Connection removed','<p>Also remove Tempo under <a href="https://myaccount.google.com/connections" target="_blank" rel="noopener">Google connections</a>. Google could not confirm revocation.</p>');
     }
     if(k==='refresh'||k==='history'){
       if(working)return;
       const through=k==='history'?el('fitDate').value:day(Date.now());
       if(!through||through>day(Date.now()))return;
       sheet.close();pause(k==='history');
       if(data.sample||!data.fitbit){savePersonalMode();setData(personalView());}
       await sync(through,k==='history');
     }
   }catch{note='Unable to complete that step. Check your connection and try again.';panel();}
   finally{b.disabled=false;}
 });
 sheet.addEventListener('close',apply);modal.addEventListener('close',apply);
 const auto=(reopen=false)=>{
   if(document.hidden||working||sheet.open&&sheet.querySelector('#probeControls[data-running]'))return;
   if(checkFailed||!state){check();return;}
   if(!paused&&state.connected&&!state.reconnect){
     apply();
     if(Date.now()-last>=(reopen?30000:900000))check(false,reopen);
   }
 };
 setInterval(()=>auto(false),60000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)auto(true);});
 addEventListener('online',()=>auto(true));
 addEventListener('pageshow',e=>{if(e.persisted)auto(true);});
 if(ret==='linked'){pause(false);savePersonalMode();if(data.sample)setData(personalView());}
 else if(ret)note=Object.hasOwn(notice,ret)?notice[ret]:notice.retry;
 check(!!note);
 async function samplePulse(){
   if(!state?.connected||state.reconnect||paused||data.sample||data.historical||!data.fitbit)throw Error('Connect Fitbit and refresh today first.');
   const now=Date.now(),run=epoch;
   const response=await api('page',{kind:HR,start:new Date(now-900000).toISOString(),end:new Date(now).toISOString(),cursor:''});
   if(epoch!==run||response.nextPageToken)throw Error('Sync changed. Restart the test.');
   return parseSnapshot({format:'tempo-air-v1',captured:new Date(now).toISOString(),streams:{[HR]:response.dataPoints||[]}}).streams[HR].pts;
 }
 return {paint,pause,apply,samplePulse,isSyncing:()=>working||!!waiting,isHistory:()=>!!historyDate||!!data?.historical};
})();
