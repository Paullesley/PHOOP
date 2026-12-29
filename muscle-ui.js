'use strict';
let muscleTab='map';
const muscleLink=()=>link('Muscle recovery','Strength','data-tab="Muscles"');
const muscleTime=d=>Math.min(Date.now(),Date.parse(d+'T23:59:59'));
const muscleColor=s=>s==null?'#35434f':s<50?'#ff887a':s<80?'#ffd177':'#49dfad';
const labelAge=g=>!g.last?'No sets':g.age<1?'Under 1h':g.age<48?Math.floor(g.age)+'h ago':Math.floor(g.age/24)+'d ago';
const namesOf=ids=>ids.map(k=>muscleNames[k]).join(' · ');
const muscleCaption=targets=>targets?namesOf(targets.primary)+(targets.assist.length?' + '+namesOf(targets.assist):''):'Needs muscle assignment';
function bodyMap(report,front){
 // Left-side contours mirrored about the figure's midline.
 const zones=front?{
   front:'M48 47Q30 46 28 72L37 70 50 51Z',
   chest:'M62 52Q51 48 46 56L37 72Q50 83 62 74Z',
   biceps:'M25 77L36 73Q37 89 29 100L20 104Q17 93 25 77Z',
   forearms:'M19 106L29 102 13 142 6 140Q11 111 19 106Z',
   core:'M38 78L49 81 62 77V92L50 93 50 82 48 82 49 116 53 135 44 121 45 103ZM51 95L62 94V106L51 106ZM51 108H62V120L52 119ZM52 121L62 122V142L55 135Z',
   adductors:'M48 136L63 147 59 187 54 162Z',
   quads:'M43 125Q31 149 37 178L40 199 53 201 58 190Q56 162 43 125Z',
   calves:'M41 209L53 208 49 255 42 257Q34 227 41 209Z'
 }:{
   traps:'M55 39L63 38V78L48 60 38 49Z',
   rear:'M38 50Q28 56 29 73L38 69 43 58Z',
   back:'M45 61L62 81 60 92 39 76Z',
   lats:'M38 79L57 95 55 105 46 119Z',
   triceps:'M24 78L35 72Q37 89 30 102L21 104Q18 91 24 78Z',
   forearms:'M20 106L30 105 13 142 6 140Q11 112 20 106Z',
   lumbar:'M62 94L58 96 55 111 46 124 62 131Z',
   glutes:'M45 127Q37 134 36 154 52 161 62 152V134Z',
   hams:'M36 157Q48 163 61 156L54 200 41 201Z',
   calves:'M41 207L53 207Q59 226 50 239L48 255 43 255Q33 225 41 207Z'
 };
 zones.side='M36 50Q20 52 20 80L27 74Q28 59 36 50Z';
 const neutral='<path d="M51 18Q51 3 64 3T77 18L75 28 71 35H57L53 28Z"/><path d="M57 34L55 42 45 47 64 52 83 47 73 42 71 34Z"/>';
 const half='<path d="M6 142L13 144 15 156 11 154 8 164 2 159ZM42 257L50 257 51 271 34 271 34 267ZM41 202H53V206H41Z"/>'+
 Object.entries(zones).map(([k,path])=>{
   const score=report.groups[k].score;
   return `<path d="${path}" data-muscle="${k}" fill="${muscleColor(score)}"><title>${muscleNames[k]} · ${score??'No recent sets'}</title></path>`;
 }).join('');
 return `<svg viewBox="0 0 128 275" role="img" aria-label="${front?'Front':'Back'} muscle estimates, listed below" stroke="#172029" fill="#44525f" stroke-width="1.2" stroke-linejoin="round">${neutral}${half}<g transform="translate(128 0) scale(-1 1)">${half}</g></svg>`;
}
function learnedView(report){
 const {learned,next,total,ignored}=report.split;
 const cycle=learned.map((c,i)=>`<button class="splitday splitbutton" data-split="${i}"><span class="flex"><b>${c.label}</b><small>${c.days.length} days</small>${arrow}</span><span class="splitnames">${namesOf(c.main)}</span><span class="flex"><small>Typically every ${num(c.interval)} days</small><small>Last ${shortDate(c.days.at(-1))}</small></span></button>`).join('');
 return section('Patterns · last 8 weeks',`<div class="big">${total-ignored} <small>mapped strength sessions</small></div>
 ${next?`<h2>${next.from} → ${next.to}</h2><p>${next.to} followed ${next.from} in ${next.hits} of ${next.total} previous transitions. This describes your routine, not a training recommendation.</p>`:'<p>Log repeat sessions on separate days. Tempo looks for similar combinations of directly trained muscles, regardless of weekday.</p>'}
 ${ignored?`<p>${ignored} sessions excluded until all exercises are assigned.</p>`:''}`)+
 (cycle?section('Recurring sessions',cycle):'<p>No repeated patterns yet. A single day is never treated as your whole split.</p>')+
 section('How the split learns','<p>Tempo compares the share of working sets for each target muscle. It groups similar sessions and shows their median interval. A next-session hint needs two recurring types and the same transition at least twice in two thirds or more of observed cases.</p>');
}
function muscleView(r){
 const report=muscleReport(book,muscleTime(r.d));
 const sorted=Object.values(report.groups).sort((a,b)=>(a.score??101)-(b.score??101));
 const tabs=[['map','Recovery'],['split','My split'],['lifts','Exercises']].map(([key,text])=>button(text,'data-muscle-tab="'+key+'"',muscleTab===key?'active':'')).join('');
 let html=`<div class="seg muscle-tabs">${tabs}</div>`;
 if(report.unmapped.length&&muscleTab!=='lifts')html+=button(`${report.unmapped.length} unassigned · Review exercises ${arrow}`,'data-muscle-tab="lifts"','unassigned');
 if(muscleTab==='split')return html+learnedView(report);
 if(muscleTab==='lifts'){
   const assigned=report.lifts.filter(x=>x.targets);
   const line=x=>button(`<span>${esc(x.name)}<small>${muscleCaption(x.targets)}</small></span>${arrow}`,'data-assign="'+report.lifts.indexOf(x)+'"','listrow liftline');
   return html+'<p>Tap an exercise to set its main and supporting muscles. Changes apply to all logged sets with this name.</p>'+
   (report.unmapped.length?section('Needs assignment',report.unmapped.map(line).join('')):'')+
   section('Assigned · last 90 days',assigned.map(line).join('')||'<p>No assigned working sets yet.</p>')+link('Log strength workout','add','data-work="new"');
 }
 const summary=sorted.filter(g=>g.score!=null);
 const line=g=>button(`<span>${muscleNames[g.key]}<small>${labelAge(g)}</small></span><span class="rail"><i style="width:${g.score??0}%;background:${muscleColor(g.score)}"></i></span>${g.performance.penalty?'<small class="downshift">−'+g.performance.penalty+'</small>':''}<b style="color:${g.score==null?'#8995a0':muscleColor(g.score)}">${g.score??'—'}</b>${arrow}`,'data-muscle="'+g.key+'"','musclerow');
 return html+`<section class="card anatomy"><div class="flex"><h2>Estimated recovery</h2><small>${data.sample?'Sample · ':''}0–100</small></div>
 <div class="figures">${bodyMap(report,true)}${bodyMap(report,false)}</div>
 <div class="key">${[['0–45',20],['50–75',55],['80–95',90],['No log',null]].map(([t,s])=>`<span><i style="background:${muscleColor(s)}"></i>${t}</span>`).join('')}</div>
 <p>${summary.length?'Tap a muscle for its recent sets and a check-in. Higher scores mean less estimated fatigue.':'Log a strength workout with named exercises to start. Grey means no mapped work in the past seven days.'}</p></section>`+
 (summary.length?section('Trained · last 7 days',summary.map(line).join('')):'')+
 `<details class="card muscle-method"><summary>Other muscles · ${sorted.length-summary.length}</summary>${sorted.filter(g=>g.score==null).map(line).join('')}</details>
 <details class="card muscle-method"><summary>How this estimate works</summary><p>Only logged strength work counts. Each direct set counts once and a supporting set counts half. Warm-ups are excluded. Effort scales the set by reps in reserve, or session effort when omitted.</p>
 <p>Each contribution halves every 20 hours at first. Earlier check-ins and repeated performance drops can adjust this separately per muscle. The base index is 100 × exp(−remaining load / 6), rounded to five points and limited to 95. No mapped sets for seven days means no estimate.</p>
 <p>A clear drop in a majority of comparable sets can subtract up to 10 points from the main muscles. It fades over 48 hours. Tap a muscle to see which sets counted.</p>
 <p>These settings are experimental. Heart rate, sleep and soreness cannot establish local tissue recovery. The score cannot clear you to lift or assess an injury.</p></details>`+
 link('Log strength workout','add','data-work="new"');
}
function performancePanel(g){
 const {latest,signal,penalty}=g.performance;
 if(!g.recent.length)return '';
 const test=penalty?signal:latest;
 const label=penalty?'Below usual':!test?'Supporting work only':test.skip?'Session skipped':test.drop==null?'No comparison yet':test.drop?'Earlier drop':'No consistent drop';
 const note=penalty?'This is a temporary adjustment. A weaker lift can have many causes.':
  !test?'Only direct work is used for performance comparisons.':test.skip?'The session still adds training load.':
  !test.tests.length?'Log a loaded working set at 0–3 RIR, or use Auto with effort 7 or higher.':
  test.drop==null?'Tempo needs three similar earlier days. Use the same exercise name, order and effort.':
  'The latest comparison adds no current deduction.';
 const format=(kg,reps)=>num(kg)+' kg × '+num(reps);
 const rows=(test?.tests||[]).map(t=>{
   const s=t.set,compared=finite(t.drop);
   const base=compared?format(t.usualKg,t.usualReps)+' · '+t.count+' days':
    t.reason==='building history'?t.count+' of 3 prior days':'Different targets';
   return `<div class="perfline"><span>${esc(s.name)} · set ${s.ordinal}</span><b class="${t.drop?'downshift':''}">${format(s.kg,s.reps)}</b><small>${compared?'Usual · ':''}${base}</small></div>`;
 }).join('');
 return `<div class="perfbox"><div class="flex"><h2>Gym performance</h2><strong class="${penalty?'downshift':''}">${penalty?'−'+penalty+' pts':'No change'}</strong></div>
 <p>${label}${test?' · '+shortDate(test.d):''}</p>
 ${penalty?item('Before → after',g.base+' → '+g.score):''}
 ${rows}<p>${note}</p>
 ${penalty&&latest!==signal?'<p>A newer session had no usable comparison. The earlier adjustment is still fading.</p>':''}
 <details class="muscle-method"><summary>How sets are compared</summary>
 <p>Tempo matches the first three working sets by exercise, set number, lift order and effort. It compares reps at the same weight or weight at the same reps with up to six earlier days. A trade between reps and weight is skipped when there is no direct match.</p>
 <p>A drop needs at least two reps or 5% less weight, and more when your results vary. The majority of matched sets must drop. Mark planned easier sessions as Deload / skip.</p></details></div>`;
}
function gapPanel(g){
 const {short,long,extraHours}=g.performance;
 if(!short.n&&!long.n)return '';
 return `<details class="muscle-method gap-panel"><summary>Performance by rest interval</summary>
 ${item('6 to under 48 h',short.drops+' drops / '+short.n+' days')}
 ${item('48 to 168 h',long.drops+' drops / '+long.n+' days')}
 <p>${extraHours?'Repeated drops after shorter breaks added 4 hours to the load half-life.':'No performance change to the half-life yet.'} Tempo needs at least three earlier days per interval. It looks for drops on at least two thirds of short breaks and at most one third of longer breaks.</p></details>`;
}
function muscleDetail(key){
 const row=todayRow(),g=muscleReport(book,muscleTime(row.d)).groups[key],speed=g.speed;
 const check=current().muscles?.[key],canCheck=row.d===day(Date.now())&&g.age>=6&&g.age<=96&&g.last&&!check;
 show(muscleNames[key],`<div class="big" style="color:${muscleColor(g.score)||'white'}">${g.score??'—'} <small>/ 100 estimated · ${labelAge(g)}</small></div>
 ${g.recent.length?item('Main / supporting sets · 7d',g.direct+' / '+g.indirect):'<p>No mapped working sets for this muscle in the past seven days.</p>'}
 ${performancePanel(g)}
 ${item('Load half-life',speed.half+' h · '+(speed.tuned||g.performance.extraHours?'adapted':'default'))}
 ${gapPanel(g)}
 <p>${speed.n} prior check-ins over ${speed.distinct} sessions. Personal ratings can also adjust the half-life after four check-in days across two sessions.</p>
 ${check?item('How you felt',check.feel+' / 5'):canCheck?`<form id="mcheck" data-key="${key}"><fieldset><legend>How recovered does this muscle feel?</legend><small>1 very fatigued · 5 fully recovered</small><div class="ratings">${[1,2,3,4,5].map(n=>`<label><input required name="feel" type="radio" value="${n}"><span>${n}</span></label>`).join('')}</div></fieldset>
 <p>One rating per muscle today. Changes can affect future days only.</p><button class="primary">Save check-in</button></form>`:'<p>Check in on today’s date, 6–96 hours after training this muscle.</p>'}
 ${g.recent.length?'<h3>Recent work</h3>':''}
 ${g.recent.slice().reverse().map(e=>`<div class="splitday"><b>${shortDate(e.d)} · ${esc([...e.names].join(', '))}</b><p>${e.direct} direct · ${e.indirect} supporting · ${num(e.dose)} weighted sets</p></div>`).join('')}`);
}
function assignExercise(index){
 const x=muscleReport(book,muscleTime(todayRow().d)).lifts[index];
 if(!x)return;
 const choices=muscleKeys.map(k=>{
   const choices=[['','None'],['primary','Main'],['assist','Support']];
   return `<label class="habit">${muscleNames[k]}<select name="${k}">${choices.map(([role,label])=>`<option value="${role}" ${x.targets?.[role]?.includes(k)?'selected':''}>${label}</option>`).join('')}</select></label>`;
 }).join('');
 show('Assign muscles',`<p>${esc(x.name)} · Select at least one main muscle. This updates all past and future uses of this exercise name.</p><form id="assign"><input type="hidden" name="exercise" value="${esc(x.key)}">${choices}<p role="alert" id="assignError"></p><button class="primary">Save assignment</button>${Object.hasOwn(book.targets||{},x.key)?button('Reset to automatic','data-auto-lift','skiptrial'):''}</form>`);
}
function saveMuscleForm(f,x){
 if(f.id==='mcheck'){
   const key=f.dataset.key,at=Date.now();
   if(todayRow().d!==day(at)||current().muscles?.[key])return;
   writeDay({muscles:{...current().muscles,[key]:{feel:Number(x.feel),at}}});
 }else{
   const map={primary:muscleKeys.filter(k=>x[k]==='primary'),assist:muscleKeys.filter(k=>x[k]==='assist')};
   if(!map.primary.length){el('assignError').textContent='Choose a main muscle first.';return;}
   book.targets={...book.targets,[x.exercise]:map};save();
 }
 finishEdit();
}
function splitDetail(index,repeat){
 const report=muscleReport(book,muscleTime(todayRow().d));
 const c=report.split.learned[index];
 if(!c)return;
 const w=entry(c.last.d).workouts[c.last.i];
 if(repeat){
   workout('new',{...w,time:clock(Date.now()),skipPerformance:false});
   return;
 }
 const grouped=new Map();
 for(const s of w.sets)grouped.set(s.lift,1+(grouped.get(s.lift)||0));
 const description=[...grouped].map(([name,n])=>item(esc(name),n+' sets')).join('');
 show(c.label,`<h3>Current muscle estimates</h3>`+c.main.map(m=>item(muscleNames[m],report.groups[m].score==null?'—':report.groups[m].score+' / 100')).join('')+
   '<h3>Last logged · '+shortDate(c.last.d)+'</h3>'+description+
   '<p>Copy the last session to '+shortDate(todayRow().d)+'. Edit the sets and effort before saving.</p>'+
   button('Use as template','data-repeat="'+index+'"','primary'));
}
function muscleClick(b){
 const a=b.dataset;
 if(a.muscleTab){muscleTab=a.muscleTab;render();window.scrollTo(0,0);}
 else if(a.muscle)muscleDetail(a.muscle);
 else if(a.assign!=null)assignExercise(a.assign);
 else if(a.split!=null)splitDetail(a.split,false);
 else if(a.repeat!=null)splitDetail(a.repeat,true);
 else if(a.autoLift!==undefined){
   delete book.targets[el('assign').elements.exercise.value];save();finishEdit();
 }
}
