'use strict';
// All comparisons use earlier dates from this log. Comparable working sets only.
function liftLedger(log,date){
 const ledger=new Map();
 for(const d of Object.keys(log.days).filter(d=>d<date).sort()){
  for(const w of log.days[d].workouts||[]){
   if(w.type!=='Strength'||w.skipPerformance)continue;
   for(const s of w.sets||[]){
    if(s.rir==='warmup'||s.kind==='drop'||!s.lift||!s.reps)continue;
    const key=normalLift(s.lift);
    if(!ledger.has(key))ledger.set(key,{name:s.lift,dates:new Map()});
    const days=ledger.get(key).dates;
    if(!days.has(d))days.set(d,[]);
    days.get(d).push({...s,d,effort:w.effort,estimate:s.kg>0&&s.reps<=10?s.kg*(s.reps===1?1:1+s.reps/30):null});
   }
  }
 }
 return ledger;
}
function nextWorkingSet(days,step=2.5){
 const groups=[...days.values()].slice(-3);
 const last=groups.at(-1)?.[0];
 if(!last)return null;
 const easy=s=>s.rir!==''&&s.rir!=null?+s.rir>=2:s.effort>0&&s.effort<=7;
 const same=groups.length===3&&groups.every(group=>group.filter(s=>s.kg===last.kg&&s.reps>=last.reps&&easy(s)).length>=2);
 const add=same&&last.kg>0&&step<=last.kg*.05&&last.kg+step<=1500;
 return {kg:last.kg+(add?step:0),reps:Math.min(1000,last.reps+(same&&!add?1:0)),advanced:same};
}
function gymTools(r){
 const settings=book.gym||{},at=r.d===day(Date.now())?Date.now():Date.parse(r.d+'T23:59:59');
 const report=muscleReport(book,at),clusters=report.split.learned;
 const ledger=liftLedger(book,r.d),days=book.preferences?.days||3;
 const start=Math.max(0,clusters.findIndex(c=>c.label===report.split.next?.to));
 let slot=0;
 const calendar=Array.from({length:7},(_,i)=>{
  const d=dateBefore(r.d,-i),scheduled=Math.floor((i+1)*days/7)!==Math.floor(i*days/7);
  const label=scheduled?clusters[(start+slot++)%Math.max(1,clusters.length)]?.label||'Training':'Open';
  return item(shortDate(d),entry(d).restMode?'Rest':entry(d).workouts?.length?'Logged':esc(label));
 }).join('');
 const muscleRows=Object.values(report.groups).filter(g=>g.direct||g.indirect).sort((a,b)=>b.direct-a.direct);
 const low=muscleRows.filter(g=>finite(g.score)&&g.score<40);
 const volumeRows=muscleRows.map(g=>item(muscleNames[g.key],g.direct+' direct · '+g.indirect+' assisting')).join('');
 const liftCards=[...ledger.values()].map(({name,dates})=>{
  const best=[...dates.values()].map(group=>group.reduce((a,b)=>(b.estimate||b.kg)>(a.estimate||a.kg)?b:a));
  const next=nextWorkingSet(dates,settings.step);
  const max=Math.max(...best.map(x=>x.kg));
  return '<details><summary>'+esc(name)+'</summary>'+item('Heaviest',num(max)+' kg')+
   item(next.advanced?'Optional progression':'Repeat',num(next.kg)+' kg × '+next.reps)+
   best.slice(-8).reverse().map(s=>item(shortDate(s.d),num(s.kg)+' × '+s.reps+(s.estimate?' · ~'+num(s.estimate)+' kg':' '))).join('')+'</details>';
 }).join('');
 const sessions=Object.keys(book.days).filter(d=>d<=r.d).sort().reverse().flatMap(d=>(entry(d).workouts||[]).map((w,i)=>({d,w,i}))).filter(x=>x.w.type==='Strength'&&x.w.sets.length).slice(0,8);
 return section('Next seven days','<p>Suggested rotation from your repeated sessions and weekly goal. Select a different date to move the window.</p>'+calendar)+
 section('Weekly muscle balance',volumeRows||'<p>Log working sets to compare muscle groups.</p>')+
 section('Training options',button('Equipment, load step & rest','data-gym="options"','pill')+
 (low.length>=2?'<p>Several muscles have low recovery estimates. Consider a lighter session. Mark it as a deload in the log.</p>':'')+
 '<p>Use the set menu to pair a superset with the previous exercise or mark a drop set.</p>')+
 section('Exercise history', '<p>Through yesterday. Estimated one-rep max uses the Epley formula for 2–10 reps. Optional increases require two comparable sets with effort in reserve on three dates.</p>'+ (liftCards||'<p>No earlier working sets.</p>'))+
 section('Reuse a session',sessions.map(({d,w,i})=>link(esc(w.sets[0].lift)+' · '+shortDate(d),'Strength','data-template="'+d+':'+i+'"',w.sets.length+' sets')).join('')||'<p>Completed lifts become reusable templates.</p>');
}
function gymAction(a){
 if(a.gym==='options'){
  const g=book.gym||{};
  show('Training options',sampleNote()+'<form id="gymOptions">'+qty('step','Smallest weight increase (kg)',g.step||2.5,20,.25,.25)+
   qty('rest','Default rest in seconds',g.rest||90,600,15)+field('equipment','Available equipment',g.equipment||'','maxlength="100" placeholder="Dumbbells, bench…"')+
   field('favourites','Favourite exercises, comma separated',g.favourites||'','maxlength="300"')+
   '<p>Favourites appear first in the exercise list. Use equipment notes when choosing alternatives.</p>'+submit('Save training options')+'</form>');
 }else if(a.template){
  const [d,i]=a.template.split(':'),w=entry(d).workouts?.[i];
  if(w)workout('new',{...w,fitStart:undefined,time:clock(Date.now()),effort:''});
 }else return false;
 return true;
}
function programmeIdeas(plan,r){
 const ledger=liftLedger(book,r.d),settings=book.gym||{};
 return '<details><summary>Progressions & alternatives</summary><p>'+esc(settings.equipment||'Check available equipment before changing exercises.')+'</p>'+
 [...new Set(plan.sets.map(s=>s.lift))].map(name=>{
  const past=ledger.get(normalLift(name)),target=liftTargets(name,book);
  const next=past&&nextWorkingSet(past.dates,settings.step);
  const options=suggestions.filter(x=>normalLift(x)!==normalLift(name)&&target?.primary.some(k=>liftTargets(x,book)?.primary.includes(k))).slice(0,3);
  return item(esc(name),next?num(next.kg)+' kg × '+next.reps:'—')+(options.length?'<p>Alternatives · '+options.map(esc).join(', ')+'</p>':'');
 }).join('')+'</details>';
}
