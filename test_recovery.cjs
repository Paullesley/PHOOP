// Offline, deterministic fixtures. These check the implementation, not predictive validity.
const fs=require('node:fs'), vm=require('node:vm'),assert=require('node:assert/strict');
const context={assert,console};
vm.runInNewContext(['data.js','model.js','recovery.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n')+`
const d=samples(), all=d.dates.map(k=>summary(d,k)), row=all.at(-1);
const score=(target=row,history=all)=>estimateRecovery(target,history,510);
const v=score();
const quality=(target=row,history=all)=>sleepQuality(target,history,510);
const q=quality();
const reportLog={days:{}};
for(let i=1;i<=36;i++){
 const d=new Date(Date.parse(row.d)-i*86400000).toISOString().slice(0,10);
 reportLog.days[d]={workouts:[{mins:40,effort:5,sets:[]}],check:{energy:i%2?4:2,late:i%2?'No':'Yes'}};
}
const ledger=performanceDays(reportLog,all,row.d);
const guide=trainingGuide(ledger,80,false);
assert.equal(guide.typical,1400);
assert.equal(guide.week.load,1200);
assert.equal(guide.target.length,2);
assert.equal(trainingGuide(ledger,null,false).target,null);
assert.equal(trainingGuide(ledger,80,true).target,null);
assert.equal(trainingGuide([],80,false).target,null);
{
 const other=performanceDays({days:{[row.d]:{workouts:[{mins:100,effort:10}]}}},[],row.d);
 assert.equal(trainingGuide(other,80,false).target,null);
 assert.deepEqual(trainingGuide([...ledger.filter(x=>x.age),...other],80,false).target,guide.target);
}
assert.equal(habitOutcome(ledger,'late','energy').diff,2);
assert.equal(habitOutcome(ledger.slice(-5),'late','energy').diff,null);
assert.equal(periodStats(ledger,30).sessions,29);
assert.equal(sleepTiming([],row.d).mid,null);
assert.ok(finite(sleepTiming(all,row.d).mid));
const events={start:0,t:60*minute,stages:[['AWAKE',0,minute],['LIGHT',minute,30*minute],
 ['AWAKE',30*minute,32*minute],['DEEP',32*minute,59*minute],['AWAKE',59*minute,60*minute]],
 brief:[['BRIEF',31*minute,33*minute],['BRIEF',40*minute,41*minute]]};
assert.deepEqual(sleepBreaks(events,56),{count:2,minutes:4,rate:120/56});
assert.equal(sleepBreaks({...events,stages:events.stages.slice(1)},56),null);
const date='2026-12-28',manual=(day,minutes)=>({d:'2026-12-'+day,minutes,sleep:{manual:true}});
const week=[manual(21,100),manual(22,600),manual(24,360),manual(28,510),manual(29,200)];
const logs={goal:480,days:{}},session=mins=>({workouts:[{mins,effort:5}]});
assert.equal(sleepPlan(date,[],logs).debt,null);
assert.equal(sleepPlan(date,week,logs).debt,90);
assert.equal(sleepPlan(date,week,logs).nights,3);
for(const day of [20,21,22,23])logs.days['2026-12-'+day]=session(30);
logs.days[date]=session(90);
logs.days['2026-12-29']=session(200);
assert.equal(sleepPlan(date,week,logs).training,20);
assert.equal(sleepPlan(date,week,logs).target,523);
const main={main:true,start:0,t:360*minute,v:360,d:date};
const nap={main:false,start:Date.parse(date+'T13:00'),t:Date.parse(date+'T13:30'),v:30,d:date};
const napRow=summary({streams:{sleep:{pts:[main,nap,nap]}}},date);
assert.equal(napRow.napMinutes,30);
assert.equal(sleepPlan(date,[napRow],logs).catchUp,23);
assert.equal(sleepPlan(date,week,{goal:420,days:{}}).target,420);
assert.equal(sleepPlan(date,week,{goal:480,days:{}}).training,0);
const calm=all.slice(-9,-1).map(h=>({...h,sleep:{...h.sleep,stages:[['LIGHT',h.sleep.start,h.sleep.t]]}}));
const interrupted=sleepPlan(row.d,[...calm,row],{goal:510,days:{}});
assert.equal(interrupted.usual,0);
assert.ok(interrupted.interruption>0&&interrupted.interruption<=10);
assert.equal(q.count,28);
assert.equal(q.score,q.length+q.continuity+q.timing);
assert.ok(q.score>0&&q.score<=100);
assert.equal(quality(row,all.slice(-14)).score,null);
assert.equal(quality(row,all.concat({...row,d:'2099-01-01'})).score,q.score);
assert.equal(quality({...row,minutes:NaN}).score,null);
assert.equal(quality({...row,conflict:true}).score,null);
assert.equal(quality({...row,sleep:{...row.sleep,manual:true}}).score,null);
assert.equal(quality({...row,sleep:{...row.sleep,main:undefined}}).score,null);
assert.ok(quality({...row,minutes:300}).score<q.score);
assert.equal(quality({...row,[NIGHT]:0,[RHR]:0}).score,q.score);
const shifted={...row.sleep,start:row.sleep.start+240*minute,t:row.sleep.t+240*minute};
assert.ok(quality({...row,sleep:shifted}).timing<q.timing);
assert.equal(v.count,28);
assert.ok(v.score>0&&v.score<=100);
assert.equal(score(row,all.slice(-14)).score,null);
assert.ok(finite(score(row,all.slice(-15)).score));
assert.equal(score(row,all.slice(0,-7)).score,null);
assert.equal(score(row,all.concat({...row,d:'2099-01-01',[NIGHT]:300})).score,v.score);
for(const change of [{[NIGHT]:NaN},{[RHR]:0},{conflict:true},{windows:1},{sleep:null},
  {sleep:{...row.sleep,manual:true}},{sleep:{...row.sleep,stages:[]}}, {minutes:1500}]){
 assert.equal(score({...row,...change}).score,null);
}
assert.ok(score({...row,minutes:300}).score<v.score);
assert.ok(score({...row,[RHR]:row[RHR]+5}).score<v.score);
assert.ok(score({...row,[NIGHT]:row[NIGHT]/2}).score<v.score);
assert.equal(score({...row,[NIGHT]:9000}).h,20);
const flat=all.map(r=>({...r,[NIGHT]:50,[RHR]:60}));
assert.equal(estimateRecovery(flat.at(-1),flat,470).score,65);
const t=row.sleep.t, trial={at:t+minute,rating:5,version:REC_VERSION};
assert.equal(lockPair({...trial,skip:true},row,v,t,t+2*minute),false);
assert.equal(lockPair({...trial},row,v,t,t+MORNING+1),false);
assert.equal(lockPair({...trial},row,v,t-1,t+2*minute),false);
assert.equal(lockPair(trial,row,v,t,t+2*minute),true);
assert.equal(lockPair(trial,row,{score:0},t,t+3*minute),false);
assert.equal(trial.pair.score,v.score);
const test=[{rating:5,score:90,minutes:440,whoop:20,result:100},
 {rating:3,score:70,minutes:440,result:120},{rating:1,score:68,minutes:440,whoop:90}];
const results=trialStats(test,'rating');
assert.equal(results.all.tempo,100);assert.equal(results.all.sleep,50);
assert.equal(results.both.n,2);assert.equal(results.both.whoop,0);
assert.equal(results.all.misses,1);assert.equal(results.both.whoopMisses,1);
assert.equal(trialStats(test,'result').all.tempo,0);
assert.equal(trialStats(test,'result').both.tempo,null);
assert.equal(agreement([{a:3,b:1},{a:3,b:2}],'a','b'),null);
assert.equal(trialRows({days:{a:{trial},b:{trial:{...trial,version:'old'}}}}).length,1);
console.log('Recovery model, quality gates, time ordering, lock and comparison checks passed.');
`,context);
