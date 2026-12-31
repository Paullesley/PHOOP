'use strict';
function recipeTools(){
 const foods=foodLibrary(book);
 if(!foods.length)return '';
 return '<details><summary>Build a meal from saved foods</summary><p>Select one serving of each ingredient. Name the combined serving to reuse it from Saved foods.</p>'+
 foods.map((m,i)=>'<label class="habit"><input type="checkbox" data-ingredient="'+i+'">'+esc(m.food)+' · '+num(m.kcal)+' kcal</label>').join('')+
 button('Combine servings','data-combine-foods','pill')+'<p role="status" id="combined"></p></details>';
}
function combineFoods(){
 const foods=foodLibrary(book),parts=[...document.querySelectorAll('[data-ingredient]:checked')].map(n=>foods[n.dataset.ingredient]);
 if(!parts.length){el('combined').textContent='Choose a serving first.';return;}
 const meal={food:parts.map(m=>m.food).join(' + ').slice(0,70)};
 for(const key of ['kcal','protein','water','carbs','fat']){
  if(parts.every(m=>finite(m[key])))meal[key]=Math.round(parts.reduce((sum,m)=>sum+m[key],0)*10)/10;
 }
 fillServing(meal);
 el('combined').textContent='Review the combined values below. Missing nutrients stay blank.';
}
// Leave the screen edges to system navigation and scrolling controls to the browser.
let dateTouch;
document.addEventListener('touchstart',e=>{
 const t=e.touches[0];
 dateTouch=e.touches.length===1&&t.clientX>32&&t.clientX<innerWidth-32&&
  e.target.closest('main')&&!e.target.closest('button,a,input,select,details,form,canvas,svg')&&
  !e.composedPath().some(n=>n.scrollWidth>n.clientWidth+2&&getComputedStyle(n).overflowX.match(/scroll|auto/))?t:null;
},{passive:true});
document.addEventListener('touchend',e=>{
 const start=dateTouch;dateTouch=null;
 if(!start||e.touches.length||document.querySelector('dialog[open]'))return;
 const t=e.changedTouches[0],dx=t.clientX-start.clientX;
 if(Math.abs(dx)>80&&Math.abs(t.clientY-start.clientY)<32)
  document.querySelector(dx<0?'[data-move="1"]':'[data-move="-1"]')?.click();
},{passive:true});
function friendNotes(f){
 const notes=f.notes||[];
 return section('Notes',notes.map(n=>item(n.mine?'You':esc(f.name),esc(n.text))).join('')+
 socialButton('Send note or emoji','note',f.id)+(notes.some(n=>n.mine)?socialButton('Remove my notes','clearNotes',f.id):''));
}
function monthBoard(friends){
 const end=day(Date.now()),start=dateBefore(end,29);
 const people=[{name:'You',days:summariesForSharing(30)},...friends.map(f=>({name:f.name,days:[...(f.receivedHistory?.days||[]),...(f.received?.packet||[])]}))];
 const result=people.map(p=>{
  const days=[...new Map(p.days.filter(d=>d.date>=start&&d.date<=end).map(d=>[d.date,d])).values()];
  const recent=days.filter(d=>d.date>=dateBefore(end,6)),prior=days.filter(d=>d.date<dateBefore(end,6)&&d.date>=dateBefore(end,13));
  const diff=[recent,prior].every(a=>dailyValues(a,rankBy).length===7)?scoreFor(recent,rankBy)-scoreFor(prior,rankBy):null;
  return {name:p.name,total:scoreFor(days,rankBy),count:dailyValues(days,rankBy).length,diff};
 }).filter(x=>finite(x.total)).sort((a,b)=>b.total-a.total);
 const best=result.filter(x=>x.diff>0).sort((a,b)=>b.diff-a.diff)[0];
 return '<details class="card"><summary>Last 30 days · '+contestLabels[rankBy]+'</summary><p>Totals include available days only. Coverage varies by person.</p>'+
 result.map(x=>item(esc(x.name),num(x.total)+' · '+x.count+'/30 days')).join('')+
 (best?item('Largest weekly increase',esc(best.name)+' +'+num(best.diff))+'<small>Requires two complete weeks.</small>':'')+'</details>';
}
const optionalNumber=(key,label,value,max,step=.1)=>field(key,label,value??'','type="number" inputmode="decimal" min="0" max="'+max+'" step="'+step+'"');
const macroFields={carbs:'Carbs',fat:'Fat'};
function bodyPanel(r,e){
 const g=book.foodGoals||{},ms=current().meals||[];
 const totals=Object.entries({...macroFields,protein:'Protein',water:'Water'}).map(([k,label])=>{
  const unit=k==='water'?' ml':' g',known=ms.filter(m=>finite(m[k]));
  return item(label,(known.length?num(known.reduce((a,m)=>a+m[k],0)):'—')+(g[k]?' / '+num(g[k]):'')+unit+(known.length<ms.length?' · partial':''));
 }).join('');
 const points=Object.keys(book.days).filter(d=>d<=r.d&&finite(entry(d).energyLog?.kg)&&entry(d).energyLog.kg>0).sort().slice(-12).map(d=>[d,entry(d).energyLog.kg]);
 const max=Math.max(1,...points.map(p=>p[1]));
 const trend=points.map(([d,v])=>item(shortDate(d),'<meter aria-label="Weight in kg" value="'+v+'" max="'+max+'"></meter> '+num(v)+' kg')).reverse().join('');
 const balance=e.daily&&current().energyLog?.complete?num(mealTotal('kcal')-e.daily)+' kcal':'—';
 return section('Nutrition targets',totals+item('Intake minus estimated burn',balance)+
 '<details><summary>My daily goals</summary><form id="foodGoals">'+
 ['protein','carbs','fat','water'].map(k=>optionalNumber(k,k==='water'?'Water (ml)':k+' (g)',g[k],10000)).join('')+
 optionalNumber('weight','Target weight (kg)',g.weight,600)+submit('Save goals')+'</form></details>')+
 section('Body measurements',item('Weight goal',g.weight?num(g.weight)+' kg':'—')+
 '<details><summary>Latest weigh-ins</summary>'+(trend||'<p>Add a weight in your daily check-in.</p>')+'</details>'+
 '<form id="measurements">'+['waist','hips','chest'].map(k=>optionalNumber(k,k+' (cm)',current().measurements?.[k],400)).join('')+submit('Save measurements')+'</form>');
}
function addSummary(receipt,w,records){
 if(records.length)receipt.classList.add('recordWin');
 receipt.insertAdjacentHTML('beforeend',button('Share summary','data-share-result','pill'));
 receipt.querySelector('[data-share-result]').onclick=()=>{
  const text=(data.sample?'Sample · ':'')+'Tempo · '+w.type+' · '+w.mins+' min'+records.map(s=>' · New best '+s.lift+' '+s.kg+' kg').join('');
  show('Workout summary','<p>'+esc(text)+'</p>'+(navigator.share?button('Choose recipient','data-native-share','pill'):'<small>Select and copy this summary to share.</small>'));
  sheet.querySelector('[data-native-share]')?.addEventListener('click',()=>navigator.share({text}).catch(()=>{}));
 };
}
function personalUpdates(){
 const notes=(data.sample?null:friendState||autoSnapshot)?.friends||[];
 return section('Updates',personalNotice(todayRow())+'<div id="workNotice">'+workoutDrafts.banner()+'</div>'+
 notes.filter(f=>f.notes?.at(-1)?.mine===false||f.cheer).map(f=>link(esc(f.name),'Friends','data-tab="Friends"',f.notes?.at(-1)?.mine===false?'Friend note':'Cheer')).join('')+
 '<small>Updates appear when you open Tempo and refresh Friends.</small>');
}
