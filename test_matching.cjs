// Exercise pairs are synthetic. No account or network needed.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('friends.js','utf8');
const run=vm.runInNewContext(source.slice(source.indexOf('function manualInterval'),source.indexOf('function summaryForDate'))+';reconcileSessions',{finite:Number.isFinite,minute:60000});
const date='2026-12-29',t=Date.parse(date+'T18:00');
const lift={type:'Strength',time:'18:00',mins:60};
const session=(label,start,minutes)=>({label,t:t+start*60000,end:t+(start+minutes)*60000});
const weights=session('Weights',5,45),cycle=session('Cycling',30,15);
function check(exercise,logs,expected){
 const result=run(date,{exercise},logs);
 assert.deepEqual([...result.pending],expected);
}
check([weights,cycle],[lift],[1]);
check([weights,session('Weight training',5,55)],[],[1]);
check([weights,session('Weight training',5,55)],[{...lift,fitStart:weights.t,fitSport:'Strength'}],[]);
check([weights,weights,cycle,cycle],[lift],[2]);
check([weights,cycle,cycle],[],[0,1]);
check([session('Strength training',-45,60)],[lift],[0]);
check([session('Other',10,35)],[lift],[0]);
check([weights,session('Weight lifting',0,60)],[lift],[0]);
check([weights,cycle],[lift,{type:'Cycling',fitStart:cycle.t}],[]);
check([session('Running',0,60),session('Cycling',0,60)],[{...lift,fitStart:t,fitSport:'Running'}],[1]);
check([session('Cycling',0,60),session('Weights',0,60)],[{...lift,fitStart:t}],[0]);
console.log('Workout matching passed: imports, repeats, overlapping sports, one-to-one pairing and legacy confirmations.');
