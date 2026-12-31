'use strict';
// A public, write-only capture surface. Never retrieve a prior draft or log here.
(()=>{
 let prefix;
 function destination(){
  return sessionStorage.getItem('tempo.work.active')||localStorage.getItem('tempo.work.device');
 }
 try{prefix=destination();}catch{}
 if(!prefix||!/^tempo\.work\.v1\.[a-zA-Z0-9_-]+\.$/.test(prefix))return;
 const form=document.querySelector('#quick'),status=document.querySelector('#saved');
 const now=new Date(),local=new Date(+now-now.getTimezoneOffset()*60000).toISOString();
 const id=crypto.randomUUID(),date=local.slice(0,10);
 if(typeof BroadcastChannel==='function')new BroadcastChannel('tempo.signin').onmessage=()=>{
  sessionStorage.removeItem('tempo.work.active'); form.reset(); form.hidden=true; prefix=null;
 };
 form.hidden=false;form.elements.time.value=local.slice(11,16);
 const rows=form.querySelector('section');
 function capture(){
  if(!prefix)return;
  const values=new FormData(form),w=Object.fromEntries(values);
  w.sets=[...rows.querySelectorAll('fieldset')].map(row=>Object.fromEntries([...row.querySelectorAll('input')].map(i=>[i.name,i.value])));
  delete w.lift;delete w.kg;delete w.reps;
  try{
   if(destination()!==prefix)throw Error();
   localStorage.setItem(prefix+id,JSON.stringify({id,date,w,at:Date.now()}));
   status.textContent='Draft saved on this device. Reconnect and choose Resume workout to finish.';
   return true;
  }catch{status.textContent='Could not save. Keep this page open and copy your entries.';return false;}
 }
 form.addEventListener('input',()=>{
  rows.hidden=form.elements.type.value!=='Strength';
  for(const field of rows.querySelectorAll('fieldset'))field.disabled=rows.hidden;
  capture();
 });
 document.querySelector('#addSet').onclick=()=>{
  const next=rows.querySelector('fieldset:last-of-type').cloneNode(true);
  rows.append(next);capture();next.querySelector('input').focus();
 };
 form.onsubmit=e=>{e.preventDefault();if(capture()){form.hidden=true;status.focus();}};
})();
