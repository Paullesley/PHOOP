'use strict';
// Version the model and its inclusion rules together. Never train on a check-in.
const REC_VERSION='R2', BASE_DAYS=28, MIN_NIGHTS=14, MIN_RECENT=4, MORNING=4*60*minute;
function nightProblem(r){
 const s=r.sleep;
 if(r.conflict)return 'Conflicting sleep or heart records. Check the source in Data lab.';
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
 if(trial&&lockPair(trial,row,recovery(row),data.captured,Date.now()))save();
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
