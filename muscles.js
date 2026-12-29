'use strict';
// Working hypotheses, not measurements of tissue repair. One key per diagram region.
const muscleNames={
 chest:'Chest',front:'Front delts',side:'Side delts',rear:'Rear delts',triceps:'Triceps',
 biceps:'Biceps',forearms:'Forearms',lats:'Lats',back:'Upper back',traps:'Traps',lumbar:'Lower back',
 core:'Core',glutes:'Glutes',quads:'Quads',hams:'Hamstrings',calves:'Calves',adductors:'Adductors'
};
const muscleKeys=Object.keys(muscleNames);
const normalLift=s=>s.toLowerCase().trim().replace(/[-_/]+/g,' ').replace(/\s+/g,' ');
const movements=new Map(),suggestions=[];
function register(names,primary,assist=''){
 const targets={primary:primary.split(' '),assist:assist?assist.split(' '):[]};
 const aliases=names.split('|');
 suggestions.push(aliases[0]);
 for(const name of aliases)movements.set(normalLift(name),targets);
}
register('Bench press|bench|flat bench|flat bench press|chest press|flat press|db press','chest','front triceps');
register('Incline bench press|incline bench|incline press|incline chest press','chest','front triceps');
register('Decline bench press|decline press|decline bench','chest','triceps front');
register('Push-up|push ups|pushups|pushup|press ups','chest','triceps front core');
register('Chest fly|fly|flyes|flies|flys|chest flyes|chest flies|pec deck|pec fly|crossover|crossovers|incline fly','chest','front');
register('Dip|dips|chest dips','chest triceps','front');
register('Close grip bench press|close grip bench|cgbp|tricep dips|triceps dips','triceps','chest front');
register('Overhead press|military press|shoulder press|ohp|arnold press|overhead shoulder press','front','side triceps');
register('Lateral raise|lateral raises|side raise|side raises|side lateral raise|side lateral raises','side','traps');
register('Front raise|front raises','front');
register('Rear delt fly|rear delt flyes|rear delt raises|reverse fly|reverse flyes|reverse pec deck|reverse flies','rear','back');
register('Face pull|face pulls','rear back','traps');
register('Triceps pushdown|triceps pushdowns|tricep pushdown|tricep pushdowns|pushdown|pushdowns|pressdowns|pressdown|tricep pulldown','triceps');
register('Triceps extension|tricep extension|tricep extensions|triceps extensions|overhead extension|overhead tricep extension|overhead triceps extension|skullcrusher|skullcrushers|skull crusher|skull crushers|tricep kickback','triceps');
register('Pull-up|pull ups|pullup|pullups|chin up|chin ups|chinups|chinup','lats','biceps back forearms');
register('Lat pulldown|lat pulldowns|lat pull down|lat pull downs|pulldown|pulldowns','lats','biceps back');
register('Straight arm pulldown|pullover|pullovers','lats');
register('Row|rows|bent over row|bent over rows|t bar row|chest supported row|one arm row|low row|pendlay row|horizontal row','back lats','rear biceps forearms');
register('Upright row|upright rows','side traps','biceps');
register('Shrug|shrugs','traps','forearms');
register('Biceps curl|bicep curl|bicep curls|biceps curls|curl|curls|preacher curl|preacher curls|incline curl|incline curls|ez bar curl|ez bar curls|concentration curl','biceps','forearms');
register('Hammer curl|hammer curls|reverse curl|reverse curls','biceps forearms');
register('Wrist curl|wrist curls|farmer carry|farmers walk','forearms');
register('Squat|squats|back squat|back squats|goblet squat','quads glutes','lumbar adductors core');
register('Front squat|front squats|hack squat|hack squats|belt squat|leg press|pendulum squat','quads','glutes adductors');
register('Bulgarian split squat|bulgarian split squats|bss|split squat|split squats|lunge|lunges|reverse lunge|reverse lunges|walking lunges|step up|step ups','quads glutes','adductors');
register('Leg extension|leg extensions|quad extension','quads');
register('Deadlift|deadlifts|conventional deadlift|trap bar deadlift|sumo deadlift','glutes lumbar','hams quads traps forearms');
register('Romanian deadlift|romanian deadlifts|rdl|rdls|stiff leg deadlift|good morning|good mornings','hams glutes','lumbar');
register('Leg curl|leg curls|hamstring curl|hamstring curls|lying leg curl|lying leg curls|nordic curl','hams');
register('Hip thrust|hip thrusts|glute bridge|glute bridges|glute kickback|hip abduction|abductor','glutes');
register('Hip adduction|adductor|adductors','adductors');
register('Calf raise|calf raises|calf press|calves','calves');
register('Back extension|back extensions|hyperextension|hyperextensions','lumbar','hams glutes');
register('Plank|side plank|crunch|crunches|ab crunch|sit up|sit ups|leg raise|leg raises|hanging leg raises|ab wheel|ab rollout|russian twists','core');
function liftTargets(lift,log){
 const key=normalLift(lift);
 if(Object.hasOwn(log.targets||{},key))return log.targets[key];
 // Exact matches after ignoring equipment, never infer from a bare substring like "curl".
 const simple=key.replace(/\b(dumbbells?|db|barbell|bb|smith machine|smith|machine|cables?|seated|standing|rope|single arm|single leg|weighted|assisted|wide grip|neutral grip|plate loaded|bodyweight)\b/g,' ').replace(/\s+/g,' ').trim();
 return movements.get(key)||movements.get(simple)||null;
}
const HOUR=3600000;
const SET_FACTOR={'0':1.3,'1':1.15,'2':1,'3':.8,'4':.55,warmup:0};
function strengthLog(log,at,days=90){
 const sessions=[],lifts=new Map();
 for(const [d,record] of Object.entries(log.days)){
   for(const [i,w] of (record.workouts||[]).entries()){
     if(w.type!=='Strength')continue;
     const start=Date.parse(d+'T'+w.time);
     if(!finite(start)||start>at||at-start>24*days*HOUR)continue;
     const session={start,d,i,end:Math.min(at,start+w.mins*minute),groups:{},unmapped:0};
     for(const set of w.sets){
       const weight=Object.hasOwn(SET_FACTOR,set.rir)?SET_FACTOR[set.rir]:clamp(.2+.1*w.effort,.3,1.2);
       if(!weight)continue;
       const targets=liftTargets(set.lift,log),key=normalLift(set.lift);
       if(!lifts.has(key))lifts.set(key,{key,name:set.lift,targets,count:0});
       lifts.get(key).count++;
       if(!targets){session.unmapped++;continue;}
       for(const role of ['primary','assist']){
         for(const m of targets[role]){
           const g=session.groups[m]??={direct:0,indirect:0,dose:0,names:new Set()};
           const direct=role==='primary';
           g[direct?'direct':'indirect']++;
           g.dose+=weight*(direct?1:.5);
           g.names.add(set.lift);
         }
       }
     }
     if(session.unmapped||Object.keys(session.groups).length)sessions.push(session);
   }
 }
 sessions.sort((a,b)=>a.start-b.start);
 return {sessions,lifts:[...lifts.values()]};
}
function splitName(profile){
 const main=muscleKeys.filter(m=>profile[m]>=.35*Math.max(...Object.values(profile))).sort((a,b)=>profile[b]-profile[a]);
 const has=s=>s.split(' ').some(k=>main.includes(k));
 const legs=has('quads hams glutes calves adductors'),push=has('chest front side triceps'),pull=has('back lats traps rear biceps');
 if(main.length===1)return muscleNames[main[0]];
 if(legs&&(push||pull))return 'Full body';
 if(legs)return has('quads')?'Legs':has('hams glutes')?'Posterior chain':'Lower body';
 if(main.every(m=>['biceps','triceps','forearms'].includes(m)))return 'Arms';
 if(main.every(m=>['front','rear','side','traps'].includes(m)))return 'Shoulders';
 if(push&&pull)return 'Upper body';
 if(push)return 'Push';
 if(pull)return 'Pull';
 return muscleNames[main[0]];
}
function learnSplit(sessions,at){
 const clusters=[],order=[];
 for(const session of sessions){
   if(at-session.start>56*24*HOUR)continue;
   if(session.unmapped){order.push(null);continue;}
   const vec=muscleKeys.map(m=>session.groups[m]?.direct||0);
   const size=Math.hypot(...vec);
   if(!size)continue;
   const unit=vec.map(x=>x/size);
   let best=null,threshold=.70;
   for(const c of clusters){
     const similarity=unit.reduce((n,x,i)=>n+x*c.sum[i],0)/Math.hypot(...c.sum);
     if(similarity>threshold){threshold=similarity;best=c;}
   }
   if(!best){
     best={sum:unit.map(()=>0),days:[],count:0};
     clusters.push(best);
   }
   best.count++;
   best.last=session;
   best.sum=best.sum.map((x,i)=>x+unit[i]);
   if(!best.days.includes(session.d))best.days.push(session.d);
   order.push(best);
 }
 const learned=clusters.filter(c=>c.days.length>=2);
 for(const c of clusters){
   const profile=Object.fromEntries(muscleKeys.map((m,i)=>[m,c.sum[i]]));
   c.name=splitName(profile);
   c.main=muscleKeys.filter(m=>profile[m]>0).sort((a,b)=>profile[b]-profile[a]);
   c.interval=median(c.days.slice(1).map((d,i)=>(Date.parse(d)-Date.parse(c.days[i]))/86400000));
 }
 // Distinguish, for instance, two different lower-body days.
 for(const c of learned){
   const peers=learned.filter(x=>x.name===c.name);
   c.label=c.name+(peers.length>1?' '+(peers.indexOf(c)+1):'');
 }
 const last=order.at(-1);
 const followers=order.slice(0,-1).flatMap((c,i)=>c===last&&order[i+1]?[order[i+1]]:[]);
 const counts=learned.map(c=>({c,n:followers.filter(x=>x===c).length})).sort((a,b)=>b.n-a.n);
 const first=counts[0];
 const next=learned.length>1&&learned.includes(last)&&first.n>=2&&first.n/followers.length>=2/3?
   {from:last.label,to:first.c.label,hits:first.n,total:followers.length}:null;
 return {learned,next,total:order.length,ignored:order.filter(x=>!x).length};
}
function indexAt(events,at,half){
 const remaining=events.reduce((n,e)=>{
   const hours=(at-e.end)/HOUR;
   return hours<0||hours>168?n:n+e.dose*2**(-hours/half);
 },0);
 return 100*Math.exp(-remaining/6);
}
// Tune only from earlier dates, never from a same-day rating or from spacing between workouts.
function muscleSpeed(log,key,events,at){
 const observations=[];
 for(const [d,dayLog] of Object.entries(log.days)){
   const check=dayLog.muscles?.[key];
   if(!check||d>=day(at)||check.at>=at||at-check.at>56*24*HOUR)continue;
   const prev=events.filter(e=>e.end<=check.at).at(-1);
   const gap=prev?(check.at-prev.end)/HOUR:Infinity;
   if(gap>=6&&gap<=96)observations.push({...check,session:prev.end});
 }
 const n=observations.length,distinct=new Set(observations.map(x=>x.session)).size;
 const tuned=n>=4&&distinct>=2;
 let half=20;
 if(tuned){
   const loss=h=>observations.reduce((sum,x)=>sum+Math.abs(indexAt(events,x.at,h)-(x.feel-1)*25),0)+2*Math.abs(h-20);
   for(const h of [16,24,12,28,32])if(loss(h)<loss(half))half=h;
 }
 return {n,distinct,tuned,half};
}
function muscleReport(log,at){
 const {sessions,lifts}=strengthLog(log,at);
 const evidence=performanceHistory(log,at);
 const split=learnSplit(sessions,at);
 const groups={};
 for(const key of muscleKeys){
   const events=sessions.filter(s=>s.groups[key]).map(s=>({...s.groups[key],end:s.end,d:s.d}));
   const recent=events.filter(e=>at-e.end<=168*HOUR);
   const speed=muscleSpeed(log,key,events,at);
   const performance=performanceFor(evidence[key],events,at);
   speed.half+=performance.extraHours;
   const base=recent.length?Math.min(95,Math.round(indexAt(recent,at,speed.half)/5)*5):null;
   const score=base==null?null:Math.max(0,base-performance.penalty);
   const last=events.at(-1);
   groups[key]={key,recent,score,base,performance,speed,last,age:last?(at-last.end)/HOUR:null,
    direct:recent.reduce((n,e)=>n+e.direct,0),indirect:recent.reduce((n,e)=>n+e.indirect,0)};
 }
 return {at,groups,lifts,split,unmapped:lifts.filter(x=>!x.targets)};
}

// Compare only like-for-like strength sets. Performance is evidence about readiness,
// separate from the work performed. The coefficients are provisional app settings.
function comparableLiftSets(workout){
 const attempts=new Map(),ordered=new Map(),sets=[];
 if(workout.skipPerformance)return [];
 let work=0;
 for(const set of workout.sets){
   if(set.rir==='warmup')continue;
   const lift=normalLift(set.lift);
   if(!ordered.has(lift))ordered.set(lift,ordered.size);
   const ordinal=(attempts.get(lift)||0)+1;
   attempts.set(lift,ordinal);
   const before=work++;
   if(ordinal>3||!set.kg||set.kg<0||!set.reps||/\b(assisted|assistance|banded|bodyweight)\b/.test(lift))continue;
   const effort=set.rir==null||set.rir===''?(workout.effort>=7?'effort'+workout.effort:null):
    ['0','1','2','3'].includes(String(set.rir))?'rir'+set.rir:null;
   if(!effort)continue;
   const key=JSON.stringify([lift,ordinal,ordered.get(lift),effort]);
   // Cache comparisons separately for different equipment names, even if both
   // variants have the same primary and supporting muscles.
   sets.push({key,lift,name:set.lift,ordinal,before,kg:set.kg,reps:set.reps,effort});
 }
 return sets;
}
function compareLiftSet(set,history){
 const sameLoad=history.filter(p=>p.kg===set.kg);
 const sameReps=history.filter(p=>p.reps===set.reps);
 let mode,refs;
 if(sameLoad.length>=3){mode='reps';refs=sameLoad;}
 else if(sameReps.length>=3){mode='kg';refs=sameReps;}
 else if(history.length>=3&&history.every(p=>set.kg<p.kg&&set.reps<p.reps)){
   mode='both';refs=history;
 }else return {set,count:history.length,reason:history.length>=3?'different prescription':'building history'};
 const usualKg=median(refs.map(x=>x.kg)),usualReps=median(refs.map(x=>x.reps));
 const kgGap=usualKg-set.kg,repGap=usualReps-set.reps;
 const kgLimit=Math.max(.05*usualKg,2.5*median(refs.map(x=>Math.abs(x.kg-usualKg))));
 const repLimit=Math.max(2,2.5*median(refs.map(x=>Math.abs(x.reps-usualReps))));
 const downKg=mode!=='reps'&&kgGap+1e-8>=kgLimit;
 const downReps=mode!=='kg'&&repGap>=repLimit;
 const largeDrop=(downKg&&kgGap>=.1*usualKg)||(downReps&&repGap>=3);
 const drop=largeDrop?10:(downKg||downReps?5:0);
 return {set,mode,count:refs.length,usualKg,usualReps,drop,kgLimit,repLimit};
}
function performanceHistory(log,at){
 const history=new Map(),out=Object.fromEntries(muscleKeys.map(k=>[k,[]]));
 // Extra history is solely for establishing the baselines of earlier sessions.
 const sessions=strengthLog(log,at,120).sessions;
 for(const session of sessions){
   const {start,end,d,i}=session;
   const w=log.days[d].workouts[i];
   const perMuscle=new Map();
   for(const s of comparableLiftSets(w)){
     const targets=liftTargets(s.name,log);
     if(!targets)continue;
     const past=(history.get(s.key)||[]).filter(x=>start-x.start<=56*24*HOUR);
     // Earlier dates only. Two workouts on the same day never create two reference days.
     const refs=past.filter(x=>x.d<d&&Math.abs(x.before-s.before)<=1).slice(-6);
     const result=compareLiftSet(s,refs);
     if(!past.some(x=>x.d===d))past.push({...s,d,start});
     history.set(s.key,past);
     for(const key of targets.primary){
       if(!perMuscle.has(key))perMuscle.set(key,[]);
       perMuscle.get(key).push(result);
     }
   }
   for(const key of Object.keys(session.groups)){
     if(!session.groups[key].direct)continue;
     const tests=perMuscle.get(key)||[];
     const valid=tests.filter(x=>finite(x.drop));
     // A single bad set cannot stack with other lifts into an unlimited penalty.
     const below=valid.filter(x=>x.drop>0);
     const drop=!valid.length?null:below.length>valid.length/2?median(below.map(x=>x.drop)):0;
     out[key].push({d,start,end,tests,drop,skip:!!w.skipPerformance});
   }
 }
 return out;
}
function performanceFor(history,events,at){
 const latest=history.at(-1);
 // Current performance modifies only the post-workout estimate. A later
 // comparable day supersedes it. Unrated days supply no new evidence.
 const signal=history.filter(t=>t.drop!=null&&at-t.end<48*HOUR).at(-1);
 const penalty=signal?5*Math.round(signal.drop*2**(-(at-signal.end)/(24*HOUR))/5):0;
 const early=[],later=[],seen=new Set();
 for(const t of history){
   if(t.drop==null||t.d>=day(at)||at-t.start>56*24*HOUR||seen.has(t.d))continue;
   const prev=events.filter(e=>e.end<t.start).at(-1);
   if(!prev)continue;
   const gap=(t.start-prev.end)/HOUR;
   if(gap<6||gap>168)continue;
   seen.add(t.d);
   (gap<48?early:later).push(t);
 }
 const results=xs=>({n:xs.length,drops:xs.filter(t=>t.drop>=5).length});
 const short=results(early),long=results(later);
 const slower=short.n>=3&&long.n>=3&&short.drops/short.n>=2/3&&long.drops/long.n<=1/3;
 return {latest,signal,penalty,short,long,extraHours:slower?4:0};
}
