// Deterministic workouts. Tests model behavior only, not the biology of recovery.
const vm=require('node:vm'),assert=require('node:assert/strict'),fs=require('node:fs');
const files=['data.js','model.js','muscles.js'];
vm.runInNewContext(files.map(f=>fs.readFileSync(f,'utf8')).join('\n')+`
const at=Date.parse('2026-12-21T14:00:00');
const strength=(names,rir='2')=>({type:'Strength',time:'11:00',effort:8,mins:60,
 sets:names.map(lift=>({lift,kg:30,reps:10,rir}))});
function logDays(records){
 const b=blank();
 records.forEach(([ago,workout,feel])=>{
   const t=at-ago*24*HOUR;
   b.days[day(t)]={workouts:workout?[workout]:[],muscles:feel?{chest:{feel,at:t}}:{}};
 });
 return b;
}
const bench=strength(['Bench press','Incline DB press']);
const pull=strength(['Row','Pull ups','Hammer curls']);
const leg=strength(['Squat','RDL','Leg curl']);
const exercise=(names,rir)=>muscleReport(logDays([[0,strength(names,rir)]]),at);
const result=muscleReport(logDays([[0,bench]]),at);
assert.equal(result.groups.chest.direct,2);
assert.equal(result.groups.triceps.indirect,2);
assert.equal(result.groups.triceps.recent[0].dose,1);
assert.ok(result.groups.triceps.score>result.groups.chest.score);
assert.equal(result.groups.quads.score,null);
assert.equal(result.split.learned.length,0);
assert.equal(exercise(['Bench'],'warmup').groups.chest.score,null);
assert.ok(exercise(['Bench'],'0').groups.chest.score<exercise(['Bench'],'4').groups.chest.score);
assert.equal(exercise(['Bench'],'').groups.chest.recent[0].dose,1);
assert.equal(exercise(['Mystery sled']).unmapped.length,1);
const custom=logDays([[0,strength(['Mystery sled'])]]);
custom.targets={'mystery sled':{primary:['quads'],assist:['glutes']}};
assert.equal(muscleReport(custom,at).groups.quads.direct,1);
assert.equal(muscleReport(logDays([[0,{...bench,time:'19:30'}]]),at).groups.chest.score,null);
assert.equal(muscleReport(logDays([[8,bench]]),at).groups.chest.score,null);
assert.ok(muscleReport(logDays([[2,bench]]),at).groups.chest.score>result.groups.chest.score);
assert.ok(muscleReport(logDays([[1,bench],[0,bench]]),at).groups.chest.score<result.groups.chest.score);
const push=strength(['Bench press','Triceps extension','Lateral raises']);
const rotation=logDays([[11,push],[10,pull],[8,leg],[7,strength(['Chest press','Triceps pushdown','Lateral raise'])],[5,pull],[3,leg],[0,push]]);
const pattern=muscleReport(rotation,at).split;
assert.equal(pattern.learned.length,3);
assert.equal(pattern.next.from,'Push');assert.equal(pattern.next.to,'Pull');assert.equal(pattern.next.hits,2);
assert.equal(muscleReport(logDays([[7,push],[6,pull],[4,push],[3,leg],[0,push]]),at).split.next,null);
const upper=strength(['Bench','Row','OHP','Lat pulldown']);
assert.equal(muscleReport(logDays([[3,upper],[0,upper]]),at).split.learned[0].label,'Upper body');
assert.equal(muscleReport(logDays([[60,leg],[0,leg]]),at).split.learned.length,0);
const full=strength(['Bench','Squat','Row']);
assert.equal(muscleReport(logDays([[3,full],[0,full]]),at).split.learned[0].label,'Full body');
const unclassified=logDays([[5,push],[4,pull],[3,push],[2,strength(['Unknown'])],[1,pull],[0,push]]);
assert.equal(muscleReport(unclassified,at).split.next,null);
const repeated=strength(Array(7).fill('Bench'));
function feedback(feel){
 return logDays([[15,repeated],[14,null,feel],[11,repeated],[10,null,feel],
 [7,repeated],[6,null,feel],[3,repeated],[2,null,feel],[1,repeated],[0,null,1]]);
}
const slow=feedback(1),fast=feedback(5);
const chest=b=>muscleReport(b,at).groups.chest;
assert.equal(chest(slow).speed.n,4);
assert.ok(chest(slow).speed.half>20);
assert.ok(chest(fast).speed.half<20);
assert.ok(chest(slow).score<chest(fast).score);
assert.equal(muscleReport(slow,at).groups.triceps.speed.tuned,false);
delete slow.days[day(at-2*24*HOUR)];
assert.equal(chest(slow).speed.half,20);
assert.equal(chest(slow).speed.tuned,false);
// Same lift, effort, exercise position and set number across past dates.
const press=(kg=80,reps=[10,9,8],rir='2')=>({...strength([]),sets:reps.map(n=>({lift:'Bench press',kg,reps:n,rir}))});
const usual=[[12,press()],[8,press()],[4,press()]];
const compare=w=>chest(logDays([...usual,[0,w]])).performance;
assert.equal(compare(press()).penalty,0);
assert.equal(compare(press(80,[8,7,6])).penalty,5);
assert.equal(compare(press(76)).penalty,5);
assert.equal(compare(press(72)).penalty,10);
assert.equal(compare(press(70,[6,5,4])).penalty,10);
assert.equal(compare(press(80,[9,8,7])).penalty,0);
assert.equal(compare(press(80,[10,9,5])).penalty,0);
assert.equal(compare(press(90,[8,7,6])).penalty,0);
assert.equal(compare(press(70,[12,11,10])).penalty,0);
assert.equal(compare(press(80,[7,6,5],'3')).penalty,0);
assert.equal(compare(press(80,[7,6,5],'4')).penalty,0);
assert.equal(compare(press(0)).penalty,0);
assert.equal(compare({...press(65),skipPerformance:true}).penalty,0);
assert.equal(compare({...press(),sets:[...pull.sets,...press(70).sets]}).penalty,0);
assert.equal(compare({...press(),sets:[...press(35,[15],'warmup').sets,...press(70).sets]}).penalty,10);
assert.equal(compare({...press(),sets:press(45).sets.map(s=>({...s,lift:'DB bench press'}))}).penalty,0);
const slump=logDays([...usual,[0,press(72)]]);
const low=muscleReport(slump,at).groups;
assert.equal(low.chest.base-low.chest.score,10);
assert.equal(low.triceps.performance.penalty,0);
assert.equal(low.front.performance.penalty,0);
assert.equal(muscleReport(slump,at+24*HOUR).groups.chest.performance.penalty,5);
assert.equal(muscleReport(slump,at+48*HOUR).groups.chest.performance.penalty,0);
assert.equal(chest(logDays([...usual.slice(1),[0,press(72)]])).performance.penalty,0);
assert.equal(chest(logDays([...usual.slice(1),[-1,press()],[0,press(72)]])).performance.penalty,0);
const sameDay=logDays([...usual.slice(1),[0,press(72)]]);
sameDay.days[day(at-4*24*HOUR)].workouts.push(press());
assert.equal(chest(sameDay).performance.penalty,0);
const varied=logDays([[13,press(64)],[8,press(80)],[4,press(88)],[0,press(73)]]);
assert.equal(chest(varied).performance.penalty,0);
const autoLog=logDays([13,8,4,0].map(n=>[n,press(n?80:72,[10],'')]));
assert.equal(chest(autoLog).performance.penalty,10);
autoLog.days[day(at)].workouts[0].effort=6;
assert.equal(chest(autoLog).performance.penalty,0);
// Repeated short-rest deficits affect future estimates only when a longer-rest comparison exists.
const series=[[38,press()],[33,press()],[28,press()],[23,press()],[22,press(70)],
 [17,press()],[16,press(70)],[11,press()],[10,press(70)],[5,press()],[1,press()]];
const adaptive=chest(logDays(series));
assert.equal(adaptive.performance.short.drops,3);
assert.equal(adaptive.performance.long.drops,0);
assert.equal(adaptive.speed.half,24);
assert.equal(chest(logDays(series.filter(([n])=>n!==10))).speed.half,20);
assert.equal(chest(logDays(series.map(([n])=>[n,press()]))).speed.half,20);
for(const t of movements.values())for(const k of [...t.primary,...t.assist])assert.ok(muscleKeys.includes(k),k);
console.log('Muscle scoring, chronological patterns, exercise mapping and personalized feedback passed');
`,{console,assert});
