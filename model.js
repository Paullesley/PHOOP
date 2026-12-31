'use strict';
// The local log is available before optional account sync. Snapshots stay separate.
const tempoAccount=globalThis.document?.documentElement?.dataset?.account||'';
const accountKey=key=>tempoAccount?key+'.'+tempoAccount:key;
const logKey=accountKey('tempo.personal.v1'), modeKey=accountKey('tempo.mode'), finite=Number.isFinite;
const blank=()=>({goal:510,wake:'07:00',days:{}});
let personal=blank(),book,saveWarning='';
try{
 const raw=localStorage.getItem(logKey);
 if(raw)personal=JSON.parse(raw);
 if(tempoAccount)for(const record of Object.values(personal.days)){
   for(const name of ['meals','workouts'])(record[name]||[]).forEach((item,i)=>{item.uid||='legacy-'+i;});
 }
}catch{saveWarning='Storage unavailable. Your entries will last until this page closes.';}
function save(){
 if(data.sample)return;
 try{localStorage.setItem(logKey,JSON.stringify(personal));saveWarning='';}
 catch{saveWarning='Unable to save in this browser. Export your log before you close this page.';}
 globalThis.tempoSync?.changed();
}
function personalView(){
 const dates=Array.from({length:28},(_,i)=>{
   const d=new Date();d.setDate(d.getDate()-27+i);return day(d);
 });
 return {manual:true,streams:{},dates:[...new Set([...Object.keys(personal.days),...dates])].sort(),errors:{}};
}
function demoBook(dates){
 const b=blank();
 dates.forEach((d,i)=>{
   const template=[
     [['Bench press',80,4],['Shoulder press',24,3],['Triceps pushdown',20,3],['Lateral raise',8,3]],
     [['Row',55,4],['Lat pulldown',55,3],['Hammer curl',12,3],['Face pull',20,2]],
     [['Squat',85,4],['RDL',78,3],['Leg curl',30,3],['Calf raise',50,3]]
   ][i%4];
   const workouts=i%4===3&&i%8===7?[]:[template?
    {type:'Strength',time:'07:20',mins:38,effort:8,sets:template.flatMap(([lift,kg,n])=>Array.from({length:n},(_,j)=>({lift,kg,reps:10-j-(lift==='Bench press'&&i===dates.length-1?2:0),rir:j===n-1?'1':'2'})))}:
    {type:'Running',time:'08:00',mins:25+i,effort:6,km:5,sets:[]}];
   b.days[d]={workouts,check:{stress:1+(i%3),energy:3+i%3,focus:4,mood:4,soreness:2,caffeine:i%2?'Yes':'No',late:i%3?'No':'Yes',alcohol:'No',creatine:'Yes',notes:''},
    meals:[{food:'Oats and yogurt',kcal:480,protein:32,water:350},{food:'Chicken and rice',kcal:620,protein:50,water:550}]};
 });
 return b;
}
const todayRow=()=>rows[pos], entry=d=>book.days[d]||{}, current=()=>entry(todayRow().d);
function writeDay(update){
 book.days[todayRow().d]={...current(),...update};
 save();
}
function applySleep(row){
 if(row.sleep&&!row.sleep.manual)return;
 const record=entry(row.d).sleep;
 if(!record){row.sleep=undefined;row.minutes=undefined;return;}
 const {start,t,v}=sleepInterval(row.d,record);
 row.sleep={manual:true,start,t,v,stages:[]};row.minutes=v;
}
function sleepInterval(date,record){
 const t=Date.parse(date+'T'+record.end);
 const begin=new Date(date+'T'+record.start);
 if(+begin>t)begin.setDate(begin.getDate()-1);
 return {start:+begin,t,v:Math.round((t-begin)/minute)-record.awake};
}
function recent(date,n=7){
 return rows.filter(r=>r.d<=date&&Date.parse(date)-Date.parse(r.d)<n*86400000);
}
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const goalPct=r=>finite(r.minutes)?Math.min(100,Math.round(100*r.minutes/book.goal)):null;
// All windows end on the selected wake date. Unlogged days supply no measurements.
function performanceDays(log,history,date){
 const byDate=new Map(history.map(r=>[r.d,r]));
 return [...new Set([...byDate.keys(),...Object.keys(log.days),...Object.keys(log.archive||{})])].sort()
 .filter(d=>d<=date).map(d=>{
  const record=log.days[d]||{},row=byDate.get(d),work=record.workouts||[];
  const load=work.reduce((n,w)=>n+w.mins*w.effort,0);
  return {d,age:(Date.parse(date)-Date.parse(d))/86400000,load,work,
   sleep:finite(row?.minutes)?row.minutes:log.archive?.[d]?.sleep,energy:record.check?.energy,steps:row?.steps??log.archive?.[d]?.steps,
   pulse:row?.[RHR]??log.archive?.[d]?.pulse,hrv:row?.[NIGHT]??log.archive?.[d]?.hrv,
   recovery:record.trial?.pair?.score,check:record.check};
 });
}
function periodStats(days,width,offset=0){
 const list=days.filter(x=>x.age>=offset&&x.age<offset+width);
 const sessions=list.flatMap(x=>x.work);
 const total=fn=>sessions.reduce((n,w)=>n+fn(w),0);
 const lifts=new Map();
 for(const w of sessions)for(const s of w.sets||[]){
  if(!s.lift||!(s.kg>0&&s.reps>0)||s.rir==='warmup')continue;
  const key=s.lift.trim().toLowerCase()+' × '+s.reps;
  lifts.set(key,Math.max(lifts.get(key)||0,s.kg));
 }
 const values=k=>list.map(x=>x[k]).filter(finite);
 return {sessions:sessions.length,active:list.filter(x=>x.work.length).length,
  load:total(w=>w.mins*w.effort),minutes:total(w=>w.mins),lifts,
  sleep:median(values('sleep')),nights:values('sleep').length,
  recovery:median(values('recovery')),ratings:values('recovery').length,
  energy:median(values('energy')),steps:median(values('steps')),pulse:median(values('pulse')),hrv:median(values('hrv'))};
}
function trainingGuide(days,score,rest){
 const week=periodStats(days,7),prior=periodStats(days,28,7);
 const baseline=offset=>[0,1,2,3].every(i=>days.some(x=>x.age>=offset+i*7&&x.age<offset+i*7+7&&x.load>0));
 const typical=baseline(7)?prior.load/4:null;
 const recent=days.filter(x=>x.age>0&&x.age<=28&&x.load>0);
 const ratio=typical&&week.active?week.load/typical:null;
 const status=rest?'Rest mode':ratio==null?'Building history':ratio>1.2?'Above usual load':ratio<.8?'Below usual load':'Near usual load';
 const base=median(recent.map(x=>x.load));
 const yesterday=recent.at(-1);
 // Today's completed sessions can change progress but never move the target.
 const heavy=baseline(8)&&periodStats(days,7,1).load>1.2*periodStats(days,28,8).load/4;
 const factor=(score>=67?1:score>=34?.8:.5)*(heavy?.8:1)*
  (yesterday?.age===1&&yesterday.load>base*1.25?.85:1);
 const strain=x=>Math.round(210*(1-Math.exp(-x/420)))/10;
 const target=!rest&&finite(score)&&recent.length>=4?[strain(base*factor*.8),strain(base*factor*1.1)]:null;
 return {week,prior,typical,status,target,sessions:recent.length};
}
function habitOutcome(days,key,metric){
 const map=new Map(days.map(x=>[x.age,x])),yes=[],no=[];
 for(const x of days){
  const v=map.get(x.age-1)?.[metric],answer=x.check?.[key];
  if(finite(v)&&['Yes','No'].includes(answer))(answer==='Yes'?yes:no).push(v);
 }
 const mean=a=>a.reduce((n,v)=>n+v,0)/a.length;
 return {yes:yes.length,no:no.length,diff:Math.min(yes.length,no.length)>=5?mean(yes)-mean(no):null};
}
function sleepTiming(history,date){
 const nights=history.filter(h=>h.d<=date&&Date.parse(date)-Date.parse(h.d)<28*86400000)
  .map(sleepFeatures).filter(Boolean);
 // Centre around local midnight rather than splitting 23:59 and 00:01.
 const times=nights.map(x=>x.midpoint>=720?x.midpoint-1440:x.midpoint);
 const center=median(times),spread=median(times.map(t=>Math.abs(t-center)));
 return {count:times.length,mid:times.length>=14&&spread<=90?(Math.round(center)+1440)%1440:null,spread};
}
function loadScore(date){
 const sessions=entry(date).workouts||[];
 const load=sessions.reduce((sum,w)=>sum+w.mins*w.effort,0);
 return {load,score:sessions.length?Math.round(210*(1-Math.exp(-load/420)))/10:null};
}
function plan(target=book.goal){
 const [hour,min]=book.wake.split(':').map(Number),t=(hour*60+min-target+1440)%1440;
 return pad(Math.floor(t/60))+':'+pad(t%60);
}
function mealTotal(key){return (current().meals||[]).reduce((sum,m)=>sum+(m[key]||0),0);}
const volume=w=>w.sets.reduce((n,s)=>n+s.reps*s.kg,0);
function pace(w){
 if(!w.km)return '';
 const sec=Math.round(w.mins*60/w.km);
 return Math.floor(sec/60)+':'+pad(sec%60)+' /km';
}
function previousLift(name,date){
 const norm=n=>n.trim().toLowerCase();
 for(const d of Object.keys(book.days).filter(d=>d<date).sort().reverse()){
   const sets=(entry(d).workouts||[]).flatMap(w=>w.sets).filter(s=>norm(s.lift)===norm(name));
   if(sets.length)return {d,sets};
 }
}
function habitGroups(key,date){
 const groups={Yes:[],No:[]};
 for(const d of Object.keys(book.days).filter(d=>d<date)){
   const a=entry(d).check?.[key],next=new Date(d+'T12:00:00');
   next.setDate(next.getDate()+1);
   const energy=entry(day(next)).check?.energy;
   if(groups[a]&&energy)groups[a].push(energy);
 }
 return groups;
}

// All inputs belong to the active account. No cross-account or global model cache.
function energyReport(log,date){
 const dates=Object.keys(log.days).filter(d=>d<=date).sort().reverse();
 const mass=dates.find(d=>finite(log.days[d].energyLog?.kg));
 const kg=mass?log.days[mass].energyLog.kg:null;
 const start=Date.parse(date);
 const days=Array.from({length:28},(_,i)=>log.days[new Date(start-(28-i)*86400000).toISOString().slice(0,10)]||{});
 const complete=days.filter(d=>d.energyLog?.complete&&d.meals?.some(m=>m.kcal>0));
 const weights=week=>week.map(d=>d.energyLog?.kg).filter(finite);
 const first=weights(days.slice(0,7)),last=weights(days.slice(-7));
 const stable=first.length>=3&&last.length>=3&&Math.abs(median(first)-median(last))<=median(first)*.01;
 const daily=stable&&complete.length===28?Math.round(complete.reduce((a,d)=>a+d.meals.reduce((v,m)=>v+(m.kcal||0),0),0)/28):null;
 const mins=(log.days[date]?.workouts||[]).filter(w=>w.type==='Strength').reduce((n,w)=>n+w.mins,0);
 // Adult Compendium 02054 and 02050. Subtract one resting MET for net energy.
 const lifting=kg&&mins?[3.5,6].map(m=>Math.round((m-1)*kg*mins/60)):null;
 return {mass,kg,mins,lifting,daily,complete:complete.length,first:first.length,last:last.length};
}
function predictLift(log,date,sets){
 const key=s=>s.trim().toLowerCase().replace(/\s+/g,' ');
 const order=list=>[...new Set(list.filter(s=>s.rir!=='warmup'&&s.lift?.trim()).map(s=>key(s.lift)))];
 const used=order(sets),last=used.at(-1);
 const history=Object.keys(log.days).filter(d=>d<date).sort().reverse()
  .flatMap(d=>(log.days[d].workouts||[]).filter(w=>w.type==='Strength'&&!w.skipPerformance&&order(w.sets).length)
   .map(w=>({d,sets:w.sets.filter(s=>s.rir!=='warmup'),seq:order(w.sets)}))).slice(0,40);
 const votes=new Map();
 history.forEach(({d,seq},i)=>{
   const pos=last?seq.indexOf(last):-1;
   if(last&&pos<0)return;
   const next=seq[pos+1];
   if(!next||used.includes(next))return;
   const vote=votes.get(next)||{score:0,count:0};
   const weekday=new Date(date).getUTCDay()===new Date(d).getUTCDay();
   vote.score+=(weekday?2:1)*Math.pow(.95,i);vote.count++;
   votes.set(next,vote);
 });
 const win=[...votes].sort((a,b)=>b[1].score-a[1].score)[0];
 if(!win)return null;
 const matches=history.map(h=>h.sets.filter(s=>key(s.lift)===win[0])).filter(a=>a.length).slice(0,5);
 const first=matches.map(a=>a[0]);
 const typical=median(first.map(s=>s.kg));
 const example=first.slice().sort((a,b)=>Math.abs(a.kg-typical)-Math.abs(b.kg-typical))[0];
 const total=[...votes.values()].reduce((sum,v)=>sum+v.count,0),count=win[1].count;
 const confidence=count>=5&&count/total>=.75?'Strong pattern':count>=3&&count/total>=.5?'Moderate pattern':'Learning';
 return {lift:example.lift,kg:example.kg,reps:example.reps,sets:Math.round(median(matches.map(a=>a.length))),count,total,confidence};
}

// Retrospective candidates only. Use minute medians so sampling density doesn't weight the baseline.
function detectSessions(points,row,log,now){
 const bins=new Map(),d=row.d;
 const sleep=row.sleep;
 for(const p of points){
  if(p.d!==d||!finite(p.v)||p.v<=0||p.t>now||sleep&&p.t>=sleep.start&&p.t<sleep.t)continue;
  const t=Math.floor(p.t/minute)*minute;
  if(!bins.has(t))bins.set(t,[]);
  bins.get(t).push(p.v);
 }
 const samples=[...bins].map(([t,vs])=>({t,v:median(vs)})).sort((a,b)=>a.t-b.t);
 const resting=row[RHR];
 if(samples.length<6||(!finite(resting)&&samples.length<30))return [];
 const floor=finite(resting)?resting+10:samples.map(p=>p.v).sort((a,b)=>a-b)[Math.floor(samples.length*.25)];
 const past=Object.keys(log.days).filter(k=>k<d&&Date.parse(d)-Date.parse(k)<=42*86400000)
  .flatMap(k=>(log.days[k].workouts||[]).map(w=>({...w,t:Date.parse(k+'T'+w.time)})));
 const occupied=[...(row.exercise||[]),...(log.days[d]?.workouts||[]).map(w=>{
  const t=Date.parse(d+'T'+w.time);return {t,end:t+w.mins*minute};
 })];
 const candidates=[];
 let group=[];
 function finish(){
  if(group.length<5)return;
  const t=group[0].t,end=group.at(-1).t+minute,mins=(end-t)/minute;
  if(now-end<3*minute||mins>240||group.length/mins<.55||occupied.some(w=>w.t<end&&w.end>t))return;
  if((log.days[d]?.ignoredEfforts||[]).some(start=>Math.abs(start-t)<5*minute))return;
  const hour=ms=>new Date(ms).getHours()*60+new Date(ms).getMinutes();
  const similar=past.filter(w=>Math.abs(hour(w.t)-hour(t))<=90&&Math.abs(w.mins-mins)<=Math.max(10,mins*.5));
  const strength=similar.length>=3&&similar.filter(w=>w.type==='Strength').length/similar.length>=.75;
  candidates.push({t,end,mins,strength,similar:similar.length,floor:Math.round(floor),high:group.length});
 }
 let prev;
 for(const p of samples){
  if(prev&&p.t-prev>minute||group.length&&p.t-group.at(-1).t>3*minute){finish();group=[];}
  if(p.v>=floor+25)group.push(p);
  prev=p.t;
 }
 if(group.length&&now-group.at(-1).t>=4*minute)finish();
 return candidates;
}
// A review uses only earlier personal workouts. Never convert pulse peaks to sets.
function routineFor(log,date,start){
 const split=learnSplit(strengthLog(log,start-1).sessions,start);
 const cluster=split.learned.find(c=>c.label===split.next?.to);
 const history=Object.keys(log.days).filter(d=>d<date&&Date.parse(date)-Date.parse(d)<=56*86400000).sort().reverse()
   .flatMap(d=>(log.days[d].workouts||[]).filter(w=>w.type==='Strength'&&!w.skipPerformance&&w.sets?.some(s=>s.rir!=='warmup')).map(w=>({d,w})));
 const matched=cluster?history.filter(h=>cluster.days.includes(h.d)):[];
 const choice=matched[0]||history[0];
 if(!choice)return null;
 const sets=choice.w.sets.map(({lift,kg,reps,rir})=>({lift,kg,reps,rir:rir==='warmup'?'warmup':''}));
 return {date:choice.d,sets,name:matched.length?cluster.label:'Last lifting session',predicted:!!matched.length,
  evidence:matched.length?split.next.hits+' of '+split.next.total+' similar transitions':'History only'};
}
function pulseReview(points,start,end,events=[]){
 const width=10000,n=Math.floor((end-start)/width);
 if(n<12||n>8640)return null;
 const bins=Array.from({length:n},()=>[]);
 for(const p of points){
   const i=Math.floor((p.t-start)/width);
   if(i>=0&&i<n&&finite(p.v)&&p.v>0)bins[i].push(p.v);
 }
 let paused=false,event=0;
 const values=bins.map((bin,i)=>{
  while(event<events.length&&events[event].t<=start+i*width)paused=events[event++].type.endsWith('PAUSE');
  return paused?null:median(bin);
 }),seen=values.filter(finite);
 if(seen.length<n*.8)return null;
 const peaks=[];
 for(let i=3;i<n-3;i++){
   const local=values.slice(i-3,i+4);
   if(!local.every(finite)||values[i]!==Math.max(...local))continue;
   if(values[i]-Math.max(Math.min(...local.slice(0,3)),Math.min(...local.slice(4)))<10)continue;
   if(!peaks.length||i-peaks.at(-1)>=6)peaks.push(i);
 }
 return {peaks:peaks.map(i=>start+i*width),values,typical:Math.round(median(seen))};
}
