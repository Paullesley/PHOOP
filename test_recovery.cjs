// Offline, deterministic fixtures. These check the implementation, not predictive validity.
const fs=require('node:fs'), vm=require('node:vm'),assert=require('node:assert/strict');
const context={assert,console};
vm.runInNewContext(['data.js','model.js','recovery.js'].map(p=>fs.readFileSync(p,'utf8')).join('\n')+`
const d=samples(), all=d.dates.map(k=>summary(d,k)), row=all.at(-1);
const score=(target=row,history=all)=>estimateRecovery(target,history,510);
const v=score();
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
