'use strict';
// Scratch records stay out of the account log, sharing and training estimates.
const workoutDrafts=(()=>{
 const prefix='tempo.work.v1.'+(tempoAccount||'local')+'.',marker='tempo.work.active';
 let undo=null;
 const makeId=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16)).join('-');
 const device='tempo.work.device';
 function enabled(){try{return localStorage.getItem(device)===prefix;}catch{return false;}}
 function setting(){
  if(!tempoAccount||data.sample)return '';
  return section('Offline workouts',button(enabled()?'Disable offline launch':'Enable offline launch','data-offline-launch','pill')+
   '<p>Personal devices only. After closing Tempo, anyone using this browser offline can add drafts for you, but cannot see your log. Sign out to disable. Requires the app to have loaded online first.</p><small role="status" id="launchStatus"></small>');
 }
 function identify(){
  try{
   if(tempoAccount&&!enabled())localStorage.removeItem(device);
   if(data.sample)sessionStorage.setItem(marker,'sample');
   else if(tempoAccount)sessionStorage.setItem(marker,prefix);
   else sessionStorage.removeItem(marker);
  }catch{}
 }
 function detach(){try{sessionStorage.removeItem(marker);if(enabled())localStorage.removeItem(device);}catch{}}
 function list(){
  if(data.sample)return [];
  const found=[];
  try{
   for(const k of Object.keys(localStorage).filter(k=>k.startsWith(prefix))){
    try{
     const d=JSON.parse(localStorage.getItem(k));
     if(!d||k!==prefix+d.id||!/^[a-z0-9-]{1,64}$/i.test(d.id)||!/^\d{4}-\d\d-\d\d$/.test(d.date)||!Array.isArray(d.w.sets)||!sports.includes(d.w.type))continue;
     if(!d.original&&entry(d.date).workouts?.some(w=>w.uid===d.id))continue;
     found.push(d);
    }catch{}
   }
  }catch{}
  return found.sort((a,b)=>b.at-a.at);
 }
 function remove(id){try{localStorage.removeItem(prefix+id);}catch{}}
 function clear(){
  detach();
  try{localStorage.removeItem(probeKey);}catch{}
  undo=null;
  try{for(const key of Object.keys(localStorage))if(key.startsWith(prefix))localStorage.removeItem(key);}catch{}
 }
 function bind(f,original,record){
  f.draft={id:record?.id||makeId(),date:todayRow().d,original:original||null};
  f.querySelector('[data-draft-status]').textContent=data.sample?'Sample · Drafts off':record?'Resumed · Saved on this device':'Autosave on this device';
 }
 function persist(f){
  if(!f?.draft||data.sample||!sheet.open||!f.isConnected)return;
  const status=f.querySelector('[data-draft-status]'),get=k=>f.elements[k].value;
  const sets=[...f.querySelectorAll('.setrow')].map(row=>Object.fromEntries([...row.querySelectorAll('[name]')].map(x=>[x.name,x.value])));
  const w={type:get('type'),time:get('time'),mins:get('mins'),effort:get('effort'),km:get('km'),sets,skipPerformance:get('skipPerformance')==='yes'};
  if(f.dataset.fitStart)w.fitStart=Number(f.dataset.fitStart);
  if(f.dataset.fitSport)w.fitSport=f.dataset.fitSport;
  const record={...f.draft,at:Date.now(),w};
  try{
   localStorage.setItem(prefix+record.id,JSON.stringify(record));
   status.textContent='Saved here · '+clock(record.at)+(navigator.onLine?'':' · Offline');
  }catch{status.textContent='Draft not saved. Check available storage before closing.';}
 }
 function banner(){
  if(data.sample)return '';
  const n=list().length;
  return (navigator.onLine?'':'<p role="status">Offline · Workouts stay on this device until sync is available.</p>')+
   (n?link(n===1?'Resume workout':n+' workout drafts','Strength','data-drafts','On device'):'')+
   (undo&&undo.until>Date.now()?button('Workout deleted · Undo','data-undo-work','pill'):'');
 }
 function paint(){if(el('workNotice'))el('workNotice').innerHTML=banner();}
 function showList(){
  show('Workout drafts','<p>Only on this device. Review before logging. Discard removes an unfinished copy.</p>'+list().map(d=>
   '<section class="card">'+link(esc(d.w.type)+' · '+esc(d.date),'Strength','data-resume="'+d.id+'"',esc(d.w.time))+
   button('Discard draft','data-drop="'+d.id+'"','ftext')+'</section>').join(''));
 }
 function resume(id){
  const record=list().find(d=>d.id===id);if(!record)return;
  const {date,w,original}=record;
  const i=original?(entry(date).workouts||[]).findIndex(v=>JSON.stringify(v)===JSON.stringify(original)):-1;
  if(original&&i<0)return show('Original changed','<p>The saved workout changed on another device or was removed. Review this draft as a new entry to avoid overwriting it.</p>'+button('Review as new','data-copy-draft="'+id+'"','primary'));
  if(!rows.some(x=>x.d===date)){
   const row=summary(data,date);applySleep(row);rows.push(row);rows.sort((a,b)=>a.d.localeCompare(b.d));
  }
  pos=rows.findIndex(x=>x.d===date);go('Home',true);workout(i<0?'new':i,w,record);
 }
 function click(b){
  const a=b.dataset;
  if(a.offlineLaunch!==undefined){
   try{
    if(enabled())localStorage.removeItem(device);
    else if(tempoAccount&&!data.sample&&navigator.serviceWorker?.controller)localStorage.setItem(device,prefix);
    else throw Error();
    render();
    el('launchStatus').textContent=enabled()?'Offline launch enabled here.':'Offline launch disabled.';
   }catch{el('launchStatus').textContent='Reload online and check that browser storage is available.';}
  }else if(a.drafts!==undefined)showList();
  else if(a.resume)resume(a.resume);
  else if(a.copyDraft){
   const d=list().find(r=>r.id===a.copyDraft);if(!d)return true;
   d.original=null;localStorage.setItem(prefix+d.id,JSON.stringify(d));resume(d.id);
  }else if(a.drop)show('Discard workout draft?',button('Discard','data-confirm-drop="'+a.drop+'"','danger')+button('Cancel','data-drafts','pill'));
  else if(a.confirmDrop){remove(a.confirmDrop);sheet.close();paint();}
  else if(a.undoWork!==undefined&&undo&&!data.sample){
   const {date,work,index,until}=undo;undo=null;
   const list=[...(entry(date).workouts||[])];
   if(until>Date.now()&&!list.some(x=>x.uid&&x.uid===work.uid)){
    list.splice(index,0,work);book.days[date]={...entry(date),workouts:list};save();render();globalThis.tempoAutoShare?.schedule('edit');
   }else paint();
  }else return false;
  return true;
 }
 function deleted(f){
  if(data.sample)return;
  const index=Number(f.dataset.index),work=current().workouts[index];
  undo={date:todayRow().d,work,index,until:Date.now()+30000};
  setTimeout(()=>{if(undo&&undo.until<=Date.now()){undo=null;paint();}},30100);
 }
 function complete(f){
  if(f.draft&&!data.sample&&!saveWarning)remove(f.draft.id);
  f.draft=null;
 }
 function duplicate(f,w){
  if(f.dataset.index!=='new')return false;
  const same=(current().workouts||[]).find(v=>w.fitStart&&v.fitStart===w.fitStart&&(!w.fitSport||!v.fitSport||w.fitSport===v.fitSport)||v.type===w.type&&v.time===w.time&&v.mins===w.mins&&JSON.stringify(v.sets)===JSON.stringify(w.sets));
  if(!same)return false;
  const sig=JSON.stringify(w);
  if(f.confirmedDuplicate===sig&&!w.fitStart)return false;
  f.confirmedDuplicate=sig;
  const status=f.querySelector('[data-draft-status]');
  status.textContent=w.fitStart?'Already logged from Fitbit. Check your history.':'Matching activity found. Tap Finish again to log another.';
  status.scrollIntoView({block:'center'});return true;
 }
 for(const name of ['input','change'])document.addEventListener(name,e=>{if(e.target.form?.id==='workout')persist(e.target.form);});
 window.addEventListener('click',e=>{
  const f=e.composedPath().find(n=>n.id==='workout');
  if(f&&e.composedPath().some(n=>n.matches?.('button[type=button]:not([data-delete]):not([data-rest])')))persist(f);
 });
 for(const name of ['online','offline'])addEventListener(name,paint);
 el('sheet').addEventListener('close',paint);
 addEventListener('storage',e=>{if(e.key?.startsWith(prefix))paint();});
 return {bind,persist,complete,deleted,clear,click,duplicate,banner,identify,detach,setting};
})();
