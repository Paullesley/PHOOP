'use strict';
// A three-way merge from the last acknowledged version, never from device clocks.
const mergeLogs=(()=>{
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const object=x=>x!=null&&typeof x==='object'&&!Array.isArray(x);
 function merge(base,local,remote,preference){
   const conflicts=[];
   function walk(old,mine,theirs,path){
     if(same(mine,theirs)||same(old,mine))return theirs;
     if(same(old,theirs))return mine;
     if(['meals','workouts'].includes(path.at(-1))&&[old,mine,theirs].every(x=>x===undefined||Array.isArray(x))){
       const index=items=>Object.fromEntries((items||[]).map((v,i)=>[v.uid||'legacy-'+i,v]));
       return Object.values(walk(index(old),index(mine),index(theirs),[...path,'items']));
     }
     // Keep an individual session, meal, test or sleep interval internally consistent.
     const atom=path.at(-2)==='items'||['sleep','trial','check','energyLog'].includes(path.at(-1))||path.at(-2)==='targets';
     if(!atom&&object(mine)&&object(theirs)&&(object(old)||old===undefined)){
       const pairs=[];
       for(const k of new Set([...Object.keys(theirs),...Object.keys(mine)])){
         const get=x=>x&&Object.hasOwn(x,k)?x[k]:undefined;
         const item=walk(get(old),get(mine),get(theirs),[...path,k]);
         if(item!==undefined)pairs.push([k,item]);
       }
       return Object.fromEntries(pairs);
     }
     conflicts.push({label:path.filter(x=>x!=='days'&&x!=='items').slice(0,2).join(' · '),mine,theirs});
     return preference==='local'?mine:theirs;
   }
   let value=walk(base,local,remote,[]);
   if(value?.archive&&Object.keys(value.archive).length>730){
     const dates=Object.keys(value.archive).sort().slice(-730);
     value={...value,archive:Object.fromEntries(dates.map(d=>[d,value.archive[d]]))};
   }
   return {value,conflicts};
 }
 return merge;
})();
if(typeof module!=='undefined')module.exports=mergeLogs;

// Accept only Tempo's exported manual-log shape. Never merge arbitrary JSON into the UI.
function exportedBook(text) {
 const check=x=>{if(!x)throw Error('Choose a valid Tempo personal log export.');};
 const object=x=>x&&typeof x==='object'&&!Array.isArray(x);
 const time=x=>typeof x==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
 const n=x=>Number.isFinite(x)&&x>=0;
 const str=x=>typeof x==='string';
 const log=JSON.parse(text,(key,value)=>{
   check(!['__proto__','prototype','constructor'].includes(key));return value;
 });
 check(object(log)&&object(log.days)&&time(log.wake)&&n(log.goal)&&log.goal>=60&&log.goal<=960);
 if(log.benchmark!==undefined)check(str(log.benchmark));
 if(log.keepHistory!==undefined)check(typeof log.keepHistory==='boolean');
 if(log.archive!==undefined){
  check(object(log.archive)&&Object.keys(log.archive).length<=730);
  for(const [date,values] of Object.entries(log.archive)){
   check(/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&object(values));
   for(const [key,value] of Object.entries(values))check(['sleep','steps','pulse','hrv'].includes(key)&&n(value));
  }
 }
 if(log.circleGoals!==undefined)check(object(log.circleGoals)&&Object.entries(log.circleGoals).every(([k,v])=>Number.isInteger(v)&&v>0&&v<=({sessions:7,minutes:3000,steps:350000})[k]));
 if(log.gym!==undefined){
  const g=log.gym;
  check(object(g)&&n(g.step)&&g.step>=.25&&g.step<=20&&n(g.rest)&&g.rest>=15&&g.rest<=600&&str(g.equipment)&&g.equipment.length<=100&&str(g.favourites)&&g.favourites.length<=300);
 }
 if(log.foodGoals!==undefined)check(object(log.foodGoals)&&Object.entries(log.foodGoals).every(([k,v])=>['water','fat','protein','carbs','weight'].includes(k)&&n(v)&&v<=10000));
 if(log.preferences!==undefined){
  const p=log.preferences;
  check(object(p)&&str(p.nickname)&&p.nickname.length<=32&&['Consistency','Strength','Muscle growth'].includes(p.focus));
  check(Number.isInteger(p.days)&&p.days>=1&&p.days<=7&&Number.isInteger(p.limit)&&p.limit>=15&&p.limit<=180&&(p.reminder===''||time(p.reminder)));
 }
 if(log.minimal!==undefined)check(typeof log.minimal==='boolean');
 if(log.widgetOrder!==undefined)check(Array.isArray(log.widgetOrder)&&log.widgetOrder.length===3&&new Set(log.widgetOrder).size===3&&log.widgetOrder.every(k=>['heart','energy','steps'].includes(k)));
 if(log.hiddenPanels!==undefined)check(object(log.hiddenPanels)&&Object.entries(log.hiddenPanels).every(([key,value])=>['brief','vitals','activity','bedtime','heart','energy','steps','recovery','scores','detector'].includes(key)&&typeof value==='boolean'));
 if(log.targets!==undefined){
   check(object(log.targets));
   for(const map of Object.values(log.targets))check(object(map)&&[map.primary,map.assist].every(a=>Array.isArray(a)&&a.every(k=>muscleKeys.includes(k))));
 }
 for(const [date,d] of Object.entries(log.days)){
   check(/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().startsWith(date)&&object(d));
   if(d.energyLog!==undefined)check(object(d.energyLog)&&(d.energyLog.kg==null||n(d.energyLog.kg)&&d.energyLog.kg<=600)&&typeof d.energyLog.complete==='boolean');
   if(d.measurements!==undefined)check(object(d.measurements)&&Object.entries(d.measurements).every(([k,v])=>['waist','hips','chest'].includes(k)&&n(v)&&v<=400));
   if(d.ignoredEfforts!==undefined)check(Array.isArray(d.ignoredEfforts)&&d.ignoredEfforts.every(n));
   if(d.restMode!==undefined)check(typeof d.restMode==='boolean');
   if(d.sleep!==undefined)check(object(d.sleep)&&time(d.sleep.start)&&time(d.sleep.end)&&n(d.sleep.awake));
   if(d.check!==undefined){
     check(object(d.check));
     for(const [k,v] of Object.entries(d.check))check(k==='notes'?str(v):Object.hasOwn(habits,k)?['Yes','No',''].includes(v):Object.hasOwn(fields,k)&&n(v)&&v<=5);
   }
   if(d.trial!==undefined){
     const t=d.trial;
     check(object(t)&&str(t.version)&&n(t.at));
     for(const [k,v] of Object.entries(t)){
       if(k==='version')continue;
       check(k==='pair'?object(v)&&['at','score','minutes','goal'].every(k=>n(v[k])):k==='skip'?v===true:n(v));
     }
   }
   if(d.muscles!==undefined){
     check(object(d.muscles));
     for(const [key,v] of Object.entries(d.muscles))check(muscleKeys.includes(key)&&object(v)&&n(v.at)&&n(v.feel));
   }
   for(const k of ['meals','workouts']){
     if(d[k]===undefined)continue;
     check(Array.isArray(d[k]));
     const ids=new Set();
     for(const [i,x] of d[k].entries()){
       check(object(x));
       if(x.uid!==undefined)check(str(x.uid)&&/^[a-z0-9-]{1,64}$/i.test(x.uid)&&!ids.has(x.uid));
       x.uid||='legacy-'+i;
       ids.add(x.uid);
       if(k==='meals'){check([x.carbs,x.fat].every(v=>v===undefined||n(v)&&v<=10000)&&str(x.food)&&[x.water,x.kcal,x.protein].every(n)&&(x.barcode===undefined||str(x.barcode)&&/^\d{12,13}$/.test(x.barcode)));continue;}
       check(sports.includes(x.type)&&time(x.time)&&n(x.mins)&&n(x.effort)&&Array.isArray(x.sets)&&(x.km===undefined||n(x.km)));
       for(const t of x.sets)check(object(t)&&str(t.lift)&&n(t.kg)&&n(t.reps)&&(t.kind===undefined||['pair','drop'].includes(t.kind))&&(!t.rir||['0','1','2','3','4','warmup'].includes(t.rir)));
     }
   }
 }
 return log;
}
