'use strict';
// Count only internal interruptions in a continuous, staged sleep record.
function sleepBreaks(s,minutes){
 const stages=[...(s.stages||[])].sort((a,b)=>a[1]-b[1]);
 let cursor=s.start,first,last;
 const wakes=[];
 for(const [type,a,b] of stages){
  if(a!==cursor||!(b>a))return null;
  cursor=b;
  if(['DEEP','LIGHT','REM','ASLEEP'].includes(type)){
   first??=a;
   last=b;
  }else if(type==='AWAKE')wakes.push([a,b]);
  else return null;
 }
 if(cursor!==s.t||first==null)return null;
 for(const [,a,b] of s.brief||[])if(a>=first&&b<=last&&b>a)wakes.push([a,b]);
 let end=first,count=0,awake=0;
 for(const [a,b] of wakes.sort((x,y)=>x[0]-y[0])){
  if(a<=first||b>=last)continue;
  if(a>end)count++;
  awake+=Math.max(0,b-Math.max(end,a));
  end=Math.max(end,b);
 }
 return {count,minutes:Math.round(awake/minute),rate:60*count/minutes};
}
// Planning heuristics only. The saved goal stays fixed so adjustments never compound.
function sleepPlan(date,history,log){
 const goal=log.goal,week=new Map(),rates=[],loads=[];
 const age=d=>(Date.parse(date)-Date.parse(d))/86400000;
 let breaks=null;
 for(const r of history){
  const days=age(r.d);
  if(!(days>=0&&days<=28))continue;
  const valid=sleepFeatures(r);
  if(days<7&&(valid||(r.sleep?.manual&&finite(r.minutes)&&r.minutes>0&&r.minutes<1440)))
   week.set(r.d,r.minutes);
  if(!valid)continue;
  const events=sleepBreaks(r.sleep,r.minutes);
  if(!days)breaks=events;
  else if(events)rates.push(events.rate);
 }
 let debt=week.size?0:null;
 for(const d of [...week.keys()].sort())debt=Math.max(0,debt+goal-week.get(d));
 let load=0;
 for(const [d,record] of Object.entries(log.days)){
  if(!(age(d)>=0&&age(d)<=28))continue;
  const value=(record.workouts||[]).reduce((n,w)=>n+(w.mins>0&&w.effort>0?w.mins*w.effort:0),0);
  if(d===date)load=value;
  else if(value>0)loads.push(value);
 }
 const typical=loads.length>=4?median(loads):null;
 const usual=rates.length>=7?median(rates):null;
 const training=typical?Math.round(20*clamp(load/typical-1,0,1)):0;
 const interruption=breaks&&usual!=null?Math.round(10*clamp(breaks.rate-usual,0,1)):0;
 const nap=history.find(r=>r.d===date)?.napMinutes||0;
 const napCredit=Math.min(nap,debt||0);
 const catchUp=Math.min(30,Math.round(((debt||0)-napCredit)/4));
 return {debt,nights:week.size,breaks,usual,typical,load,training,interruption,catchUp,nap,napCredit,
  target:goal+catchUp+training+interruption};
}
// S1 is an experimental index, not a fitted prediction of sleep quality.
function sleepFeatures(row){
 const s=row.sleep;
 if(!s||s.manual||s.main!==true||row.conflict||!finite(row.minutes))return null;
 const span=(s.t-s.start)/minute;
 if(!finite(span)||span<180||span>=1440||row.minutes<=0||row.minutes>span+1)return null;
 const mid=new Date((s.start+s.t)/2);
 if(!finite(mid.getTime()))return null;
 return {efficiency:Math.min(1,row.minutes/span),midpoint:mid.getHours()*60+mid.getMinutes()};
}
function sleepQuality(row,history,goal){
 const current=sleepFeatures(row);
 const prior=new Map();
 for(const h of history){
  const age=(Date.parse(row.d)-Date.parse(h.d))/86400000;
  const values=age>0&&age<=28?sleepFeatures(h):null;
  if(values)prior.set(h.d,values);
 }
 const count=prior.size;
 if(!current||!finite(goal)||goal<=0)return {score:null,count,reason:'Needs a tracker record marked as main sleep, with valid times and no conflicting readings.'};
 if(count<14)return {score:null,count,reason:'Building your baseline · '+count+' of 14 earlier nights in the last 28 days.'};
 const nights=[...prior.values()];
 // Choose a typical clock time without splitting midnight into opposite extremes.
 const distance=(a,b)=>Math.min(Math.abs(a-b),1440-Math.abs(a-b));
 const times=nights.map(n=>n.midpoint).sort((a,b)=>a-b);
 const cost=t=>times.reduce((sum,x)=>sum+distance(x,t),0);
 const center=times.reduce((best,t)=>cost(t)<cost(best)?t:best);
 const shift=distance(current.midpoint,center);
 const usual=median(nights.map(n=>n.efficiency));
 const length=Math.round(60*clamp(row.minutes/goal,0,1));
 const continuity=Math.round(25*current.efficiency*clamp(1+current.efficiency-usual,0,1));
 const timing=Math.round(15*clamp(1-Math.max(0,shift-30)/180,0,1));
 return {score:length+continuity+timing,count,length,continuity,timing,shift,usual};
}
// Version the model and its inclusion rules together. Never train on a check-in.
const REC_VERSION='R2', BASE_DAYS=28, MIN_NIGHTS=14, MIN_RECENT=4, MORNING=4*60*minute;
function nightProblem(r){
 const s=r.sleep;
 if(r.conflict)return 'Conflicting sleep or heart records. Check More → Data → Advanced.';
 if(!s||s.manual||s.main===false||!s.stages?.length)return 'Needs a staged main sleep from your tracker.';
 const span=(s.t-s.start)/minute;
 if(!finite(span)||span<180||span>=1440||!(r.minutes>0&&r.minutes<=span+1))
   return 'The sleep session is too short or inconsistent.';
 if(![r[NIGHT],r[RHR]].every(x=>finite(x)&&x>0))return 'Missing nightly HRV or resting heart rate.';
 if(!(r.expected>0&&r.windows>=r.expected/2))return 'Fewer than half the five-minute intervals contain HRV readings.';
 return '';
}
function scaledChange(value,history,floor){
 const center=median(history);
 const spread=Math.max(floor,1.4826*median(history.map(x=>Math.abs(x-center))));
 return clamp((value-center)/spread,-2,2);
}
function estimateRecovery(row,all,goal){
 const history=all.filter(x=>x.d<row.d&&Date.parse(row.d)-Date.parse(x.d)<=BASE_DAYS*86400000&&!nightProblem(x));
 const count=history.length;
 const recentCount=history.filter(x=>Date.parse(row.d)-Date.parse(x.d)<=7*86400000).length;
 const hs=history.map(x=>Math.log(x[NIGHT])),rs=history.map(x=>x[RHR]);
 const info={count,recentCount,baseH:count?Math.exp(median(hs)):null,baseR:median(rs),
  hrv:row[NIGHT],rhr:row[RHR],windows:row.windows,expected:row.expected,minutes:row.minutes,goal,score:null};
 const problem=nightProblem(row)||(count<MIN_NIGHTS?'Building your baseline. At least 14 qualifying prior nights are needed.':
   recentCount<MIN_RECENT?'Needs four qualifying nights in the past seven days.':'');
 if(problem)return {...info,problem};
 const h=10*scaledChange(Math.log(row[NIGHT]),hs,.10);
 const r=-8*scaledChange(row[RHR],rs,3);
 const sleep=-50*clamp(1-row.minutes/goal,0,1);
 return {...info,h,r,sleep,score:Math.round(clamp(65+h+r+sleep,0,100))};
}
function recovery(row){
 return estimateRecovery(row,rows,book.goal);
}
// The same wake date, morning capture and a pre-reveal check are required.
// Late imports are useful for browsing but never substituted into the trial.
function lockPair(trial,row,estimate,captured,now){
 if(!trial||trial.version!==REC_VERSION||trial.skip||trial.pair||!finite(estimate.score))return false;
 const wake=row.sleep?.t;
 if(![wake,trial.at,captured,now].every(t=>finite(t)&&day(t)===row.d))return false;
 if(Math.min(trial.at,captured)<wake||Math.max(trial.at,captured)>now||now-wake>MORNING)return false;
 trial.pair={at:now,score:estimate.score,minutes:row.minutes,goal:estimate.goal};
 return true;
}
function pairToday(){
 if(data.sample||data.manual)return;
 const row=rows.find(x=>x.d===day(Date.now()));
 const trial=row&&entry(row.d).trial;
 if(trial&&lockPair(trial,row,recovery(row),data.captured,Date.now())){
  const s1=sleepQuality(row,rows,book.goal).score;
  if(finite(s1))trial.pair.sleepS1=s1;
  save();
 }
}
function trialRows(log){
 return Object.entries(log.days).filter(([d,x])=>x.trial?.version===REC_VERSION&&x.trial.pair&&!x.trial.skip)
 .sort(([a],[b])=>a.localeCompare(b)).map(([d,{trial:t}])=>({d,score:t.pair.score,minutes:t.pair.minutes,
   rating:t.rating,whoop:t.whoop,result:t.result}));
}
// Rank agreement is scale-independent. Outcomes tied on the same rating are uninformative.
// Rows, not the many correlated pairs, are the sampling units.
function agreement(list,outcome,predictor){
 let n=0,credit=0;
 for(let i=1;i<list.length;i++){
   for(let j=0;j<i;j++){
     const a=list[i],b=list[j];
     const y=a[outcome]-b[outcome],x=a[predictor]-b[predictor];
     if(!finite(x)||!finite(y)||!y)continue;
     n++;
     credit+=x===0 ? 0.5 : Math.sign(x)===Math.sign(y) ? 1 : 0;
   }
 }
 return n?100*credit/n:null;
}
function trialStats(list,outcome){
 const matched=list.filter(t=>finite(t[outcome]));
 const both=matched.filter(t=>finite(t.whoop));
 function compare(days){
   const low=days.filter(t=>t.rating<=2);
   return {n:days.length,distinct:new Set(days.map(t=>t[outcome])).size,
     tempo:agreement(days,outcome,'score'),sleep:agreement(days,outcome,'minutes'),
     whoop:agreement(days,outcome,'whoop'),low:low.length,
     misses:low.filter(t=>t.score>=67).length,whoopMisses:low.filter(t=>t.whoop>=67).length};
 }
 return {all:compare(matched),both:compare(both)};
}
