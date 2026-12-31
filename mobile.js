'use strict';
const paths={
 Medal:'M5 3h5l2 4 2-4h5l-4 7M5 3l4 7M12 9a6 6 0 1 1 0 12 6 6 0 1 1 0-12M12 13v4',
 Friends:'M15 21v-2c0-5-13-5-13 0v2M8.5 12a4 4 0 1 1 0-8 4 4 0 1 1 0 8M16 4a4 4 0 0 1 0 8m2 3q4 1 4 5v1',
 Home:'M3 10 12 3l9 7v11h-6v-7H9v7H3z',
 Health:'M3 12h4l3-8 4 16 3-8h4 M3 6V3h3m12 0h3v3M3 18v3h3m12 0h3v-3',
 Journal:'M5 4a2 2 0 0 1 2-2h12v20H7a2 2 0 0 1-2-2z M9 2v20M12 7h4m-4 4h3',
 More:'M4 6h16M4 12h16M4 18h16',
 add:'M5 12h14M12 5v14',close:'M5 5l14 14M19 5 5 19',
 Sleep:'M20.5 14A9 9 0 0 1 10 3.5a9 9 0 1 0 10.5 10.5Z',
 Recovery:'M12 21 3.5 12.4c-6-7 3.2-13.2 8.5-6.7 5.3-6.5 14.5-.3 8.5 6.7Z M3 12h5l2-3 3 6 2-3h6',
 Strain:'M13 2 4 14h7l-1 8 10-13h-8z',
 Strength:'M4 6v12M7 4v16M17 4v16M20 6v12M7 12h10m-16 0h3m16 0h3',
 cardio:'M14 4a1.8 1.8 0 1 0 3.6 0 1.8 1.8 0 1 0-3.6 0M5 11l3-4 5 1 3 4h4m-7-4-4 6 5 2v5M9 14l-3 5H2',
 fork:'M4 3v5q0 4 6 2V3M7 3v18M19 3v18m0-18q-5 0-5 11h5',
 chart:'M3 3v18h18M6 15l5-6 4 3 6-8',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2',
 import:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 chevron:'m9 6 6 6-6 6',left:'m15 6-6 6 6 6',down:'m6 9 6 6 6-6',
 tick:'M4 12l5 5L20 6', sun:'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2'
};
const icon=(name,size=21)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[name]}"/></svg>`;
const arrow=icon('chevron',16),sheet=el('sheet'),modal=el('importer');
const button=(text,action,cls='')=>`<button type="button" class="${cls}" ${action}>${text}</button>`;
const link=(name,logo,action,extra='')=>button(`${icon(logo)}<span>${name}</span><small>${extra}</small>${arrow}`,action,'listrow');
const item=(name,value)=>`<div class="pair"><span>${name}</span><strong>${value}</strong></div>`;
const section=(name,content)=>`<h3>${name}</h3><section class="card">${content}</section>`;
const formatScore=(v,suffix='%')=>v==null?'—':num(v)+suffix;
const fields={energy:'Energy',stress:'Stress',focus:'Focus',mood:'Mood',soreness:'Soreness'};
const habits={late:'Late meal',caffeine:'Caffeine after 2 pm',alcohol:'Alcohol',creatine:'Creatine'};
const vitals=[RHR,NIGHT,BREATH,'oxygen',TEMP];
const sampleNote=()=>data.sample?'<p class="hint">Sample mode · Edits reset on reload. Choose Personal to keep your own entries.</p>':'';
const tempoMark=`<svg width="29" height="29" viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke-linecap="round" stroke-width="13"><path stroke="#ffcf96" d="M13 61L27 38"/><path stroke="#ff916e" d="M35 76L65 24"/><path stroke="#d0b5ff" d="M73 62L87 39"/></svg>`;
// Layered contours make a translucent rim without a WebGL dependency.
const orbitArt=(()=>{
 const lines=Array.from({length:12},(_,k)=>{
   const t=k/11;
   const pts=Array.from({length:121},(_,i)=>{
     const a=i*Math.PI/60;
     const radius=83+14*t+9*Math.sin(a*3+t*4)+5*Math.cos(5*a-t*5);
     return [(120+radius*Math.cos(a)).toFixed(1),(120+radius*Math.sin(a)).toFixed(1)].join(',');
   });
   return `<polygon points="${pts.join(' ')}" stroke-opacity="${.16+.35*t}"/>`;
 }).join('');
 return `<svg class="orbit-art" viewBox="0 0 240 240" aria-hidden="true"><defs>
 <linearGradient id="rim" x1="0" y1="0" x2=".65" y2="1">
 <stop stop-color="#5e4bff"/><stop offset=".24" stop-color="#86eaff"/><stop offset=".5" stop-color="#8461ff"/><stop offset=".77" stop-color="#ff8ce3"/><stop offset="1" stop-color="#ffba77"/></linearGradient>
 </defs><g fill="none" stroke="url(#rim)" stroke-width=".82">${lines}</g></svg>`;
})();
function dial(name,value,color,detail=''){
 const strain=name==='Strain',v=value==null?0:value/(strain?21:100);
 return button(`<span>${icon(name,17)}${strain?'Strain':'Sleep quality'}</span><b>${value==null?'—':strain?value.toFixed(1):value+'<small> / 100</small>'}</b><em>${detail}</em>
 <svg viewBox="0 0 44 44" aria-hidden="true" fill="none" stroke-width="5"><circle cx="22" cy="22" r="18" stroke="#ffffff18"/>
 <circle cx="22" cy="22" r="18" pathLength="100" stroke="currentColor" stroke-linecap="${v?'round':'butt'}" stroke-dasharray="${100*v} 100" transform="rotate(-90 22 22)"/></svg>`,`data-tab="${name}" style="--tone:${color}"`,'dial');
}
function weekly(r,sleep){
 const items=Array.from({length:7},(_,i)=>{
  const d=dateBefore(r.d,6-i),row=rows.find(x=>x.d===d);
  const v=!row?null:sleep?row.minutes:needsRating(row)?null:entry(d).trial?.pair?.score??recovery(row).score;
  return {d,v,label:finite(v)?sleep?duration(v):v+' / 100':'No reading'};
 });
 const max=sleep?Math.max(book.goal,...items.map(x=>x.v||0)):100;
 return `<section class="card weekly" style="--tone:${sleep?'#c7b5ff':'#ffb288'}"><div class="flex"><strong>${sleep?'Time asleep':'Recovery'}</strong><small>7 days</small></div>
 <output aria-live="polite">${shortDate(r.d)} · ${items[6].label}</output>
 <div class="bars">${items.map(({d,v,label},i)=>button(`<i style="height:${finite(v)?Math.max(3,72*v/max):0}px"></i>${new Date(d+'T12:00').toLocaleDateString('en',{weekday:'narrow'})}`,`data-point="${shortDate(d)} · ${label}" aria-label="${shortDate(d)}, ${label}" aria-pressed="${i===6}"`)).join('')}</div></section>`;
}
function activity(logo,color,title,info,value,action){
 return button(`<i style="color:${color}">${icon(logo,20)}</i><span>${title}<small>${info}</small></span><b>${value}</b>${arrow}`,action,'activity');
}
function activities(r){
 const workouts=(current().workouts||[]).map((w,i)=>({time:w.time,html:activity(w.type==='Strength'?'Strength':'cardio','#ffad80',esc(w.type),w.time+' · '+duration(w.mins),w.type==='Strength'&&w.sets.length?num(volume(w))+' kg':w.km?num(w.km)+' km':w.effort+'/10',`data-work="${i}"`)}));
 for(const i of reconcileSessions(r.d,r,current().workouts||[]).pending){
   const w=r.exercise[i];
   const logo=detectedSport(w.label)==='Strength'?'Strength':'cardio';
   workouts.push({time:clock(w.t),html:activity(logo,'#8be8d2',esc(w.label),clock(w.t)+' · Fitbit · Review',duration(Math.round((w.end-w.t)/minute)),`data-device="${i}"`)});
 }
 return workouts.sort((a,b)=>b.time.localeCompare(a.time)).map(w=>w.html).join('');
}
function baselineProgress(a,compact=false){
 const building=a.count<MIN_NIGHTS;
 const target=building?MIN_NIGHTS:MIN_RECENT;
 const nights=building?a.count:a.recentCount;
 const title=building?'Recovery baseline':'Recent nights';
 const detail=building?`Qualifying nights in the previous ${BASE_DAYS} days`:'Qualifying nights in the previous 7 days';
 const content=`<span class="baseline-head"><strong>${title}</strong><span>${nights} / ${target}</span></span>
   <span class="night-track" aria-hidden="true">${Array.from({length:target},(_,i)=>`<i class="${i<nights?'filled':''}"></i>`).join('')}</span>
   <small>${detail}</small>`;
 return compact?button(content,'data-tab="Recovery"','card baseline'):`<div class="baseline">${content}</div>`;
}
const homePanels={heart:'Heart rate',energy:'Active calories',steps:'Steps',recovery:'Recovery',scores:'Sleep and strain',detector:'Possible workouts',brief:'Morning briefing',vitals:'Vitals and stress',activity:'Activity feed',bedtime:'Bedtime'};
let reportDays=7,chartMeasure='load';
function dailyBrief(r,full=false){
 const estimate=recovery(r),locked=current().trial?.pair?.score;
 const score=needsRating(r)?null:locked??estimate.score;
 const g=trainingGuide(performanceDays(book,rows,r.d),score,current().restMode);
 const logged=loadScore(r.d).score;
 const isToday=r.d===day(Date.now());
 const title=current().restMode?'Take a rest day':needsRating(r)?'How do you feel this morning?':
   !finite(score)?(current().workouts?.length?'Check how your workout felt':'Start with a workout you know'):
   g.target&&logged>g.target[1]?'Give yourself time to recover':
   g.target&&logged>=g.target[0]?(isToday?'You’ve done enough for today':'You met your training target'):
   score<34?'Take it easy or rest':score<67?'Try a lighter session':'Train at your usual pace';
 const hint=current().restMode?'Training targets paused for this date.':needsRating(r)?'Check in before seeing your recovery estimate.':
   g.target?'Suggested strain '+g.target.join('–')+(logged!=null?' · Logged '+num(logged):' · No session logged'):
   score==null?'No recovery estimate yet. Go by how you feel.':'Log four training days to see a target.';
 const sleep=finite(r.minutes)?duration(r.minutes)+' asleep · '+(r.minutes>=book.goal?'Goal met':duration(book.goal-r.minutes)+' below goal'):'Sleep unavailable';
 const card=`<button class="card dayBrief" data-tab="${needsRating(r)&&!current().restMode?'Recovery':'Reports'}">
 <strong>${title} ${arrow}</strong><span>${hint}</span>
 ${g.target?'<small>Strain reflects workout time and effort.</small>':''}</button>`;
 if(!full)return card;
 return section('Daily guidance · Beta',`<h2>${title}</h2><p>${sleep}</p><p>${hint}</p>`+
 item('Recovery data',finite(score)?locked!=null?'Saved estimate':'Baseline ready':needsRating(r)?'Rating pending':'Limited')+
 item('Prior qualifying nights',estimate.count+' / 28')+
 item('Training days',g.sessions+' / 28')+
 item('Target history',g.sessions<4?'Learning':g.sessions<10?'Limited':'Established')+
 '<p>Optional range for a training day, based on typical logged effort × minutes, recovery and recent load. It is experimental. No workout is required.</p>'+
 (needsRating(r)?link('Morning check','Recovery','data-tab="Recovery"'):'')+
 button(current().restMode?'End rest mode':'Rest for this date','data-dayrest','pill'))+
 section('Training status',item('Logged load',g.status)+item('Acute · 7 days',g.week.active?num(g.week.load):'—')+
 item('Chronic · weekly average',g.typical?num(g.typical):'—')+
 '<p>Compare the last 7 days with the preceding 4 weeks. Each earlier week needs a workout. Above or below usual means a difference over 20%. Missing logs can lower totals.</p>');
}
function reportChart(days){
 const measures={load:'Load',sleep:'Sleep',steps:'Steps',energy:'Energy'};
 const span=Math.ceil(reportDays/10);
 const bins=[];
 for(let i=0;i<reportDays;i+=span){
  const a=periodStats(days,Math.min(span,reportDays-i),i);
  bins.unshift({i,value:chartMeasure==='load'&&!a.active?null:a[chartMeasure]});
 }
 const max=Math.max(1,...bins.map(x=>x.value||0)),date=todayRow().d;
 const tabs=Object.entries(measures).map(([k,v])=>button(v,`data-measure="${k}" aria-pressed="${chartMeasure===k}"`)).join('');
 const bars=bins.map(({i,value})=>{
  const d=shortDate(dateBefore(date,i)),label=d+' · '+(chartMeasure==='sleep'?duration(value):num(value));
  return `<button data-inspect aria-label="${label}" style="--bar:${finite(value)?100*value/max:0}%"></button>`;
 }).join('');
 return `<section class="card performance"><div class="periods">${tabs}</div><p>${chartMeasure==='load'?'Total logged load':'Median '+measures[chartMeasure].toLowerCase()} · ${span===1?'Daily':'Up to '+span+' days per bar, ending on the date shown'}</p><div class="historyBars">${bars}</div><div class="flex"><small>${shortDate(dateBefore(date,reportDays-1))}</small><small>${shortDate(date)}</small></div><output aria-live="polite">${bins.filter(b=>finite(b.value)).length} / ${bins.length} periods recorded · Tap to inspect</output></section>`;
}
function reports(r){
 const days=performanceDays(book,rows,r.d),a=periodStats(days,reportDays),b=periodStats(days,reportDays,reportDays);
 const compare=(name,x,y,fmt=num)=>item(name,fmt(x)+' / '+fmt(y));
 const lifts=[...a.lifts].filter(([key])=>b.lifts.has(key)).map(([key,v])=>compare(esc(key),v,b.lifts.get(key)));
 const timing=sleepTiming(rows,r.d),m=timing.mid;
 const time=m==null?'—':pad(Math.floor(m/60))+':'+pad(m%60);
 const rhythm=m==null?'Learning':m<180?'Earlier':m<300?'Middle':'Later';
 return dailyBrief(r,true)+section('Next steps',link('Training plan','Strength','data-tab="Programme"')+link('Data','Health','data-tab="Coverage"'))+`<h3>Performance report</h3><div class="periods">${[7,30,90,365].map(n=>button(n===365?'1Y':n+'D',`data-period="${n}" aria-pressed="${n===reportDays}"`)).join('')}</div>`+
 reportChart(days)+section('Current / previous '+reportDays+' days',
 compare('Workouts',a.sessions||null,b.sessions||null)+compare('Training time',a.minutes||null,b.minutes||null,duration)+
 compare('Session load',a.load||null,b.load||null)+compare('Median sleep',a.sleep,b.sleep,duration)+compare('Nights',a.nights,b.nights)+
 compare('Resting HR · bpm',a.pulse,b.pulse)+compare('HRV · ms',a.hrv,b.hrv)+
 compare('Median recovery',a.recovery,b.recovery)+compare('Saved scores',a.ratings,b.ratings)+
 '<p>Rolling periods ending on the selected date. Dashes mean no records. Only saved morning scores count. Tracker history may cover less than the selected period.</p>')+
 section('Strength progression',lifts.join('')||'<p>Repeat a lift at the same reps in both periods to compare your heaviest working sets in kg.</p>')+
 section('Sleep timing · Beta',item('Typical midpoint',time)+item('Timing tendency',rhythm)+item('Recorded nights',timing.count+' / 28')+
 '<p>Rough chronotype estimate from 14 or more consistent tracker nights. Before 03:00 is earlier, from 05:00 later. Alarms, shifts and travel can change this pattern.</p>')+
 discoveries(r)+section('Explore',link('Habit insights','Journal','data-tab="Insights"')+link('Daily readings','chart','data-tab="Trends"'));
}
function home(r){
 const estimate=recovery(r),hide=book.hiddenPanels||{};
 const rec=needsRating(r)?null:(current().trial?.pair?.score??estimate.score),load=loadScore(r.d),stress=current().check?.stress;
 const building=!data.sample&&!data.manual&&!current().trial?.pair&&(estimate.count<MIN_NIGHTS||estimate.recentCount<MIN_RECENT);
 const quality=sleepQuality(r,rows,book.goal);
 const feed=hide.activity?'':activities(r);
 const seen=vitals.filter(id=>finite(r[id])).length;

 const status=needsRating(r)?'Morning check-in':rec==null?'Recovery pending':rec>=67?'High recovery':rec>=34?'Moderate recovery':'Low recovery';
 const stressText=['','Very low','Low','Moderate','High','Very high'][stress]||'Log now';
 const gauge=`<svg viewBox="0 0 52 32" width="48" fill="none"><path d="M4 27a22 22 0 0 1 44 0" pathLength="100" stroke="#43515e" stroke-width="5" stroke-dasharray="18 2"/><path d="M4 27a22 22 0 0 1 44 0" pathLength="100" stroke="${stress>3?'#fbbb67':'#c8b1ff'}" stroke-width="5" stroke-dasharray="${('18 2 ').repeat(stress||0)}0 100"/><path d="M26 27v-13" stroke="white" stroke-linecap="round" stroke-width="2.6" transform="rotate(${(stress||0)*36-90} 26 27)"/></svg>`;
 return `${todayWidgets(r)}${hide.recovery&&!book.minimal?'':`<button class="summary-link" data-tab="Recovery">${orbitArt}
 <span>${icon('Recovery',18)} Recovery ${arrow}</span><b>${rec??'—'}</b>
 <strong>${status}</strong><small>Estimated readiness to train · ${data.sample?'Sample':'Beta'}</small></button>`}
 ${hide.scores&&!book.minimal?'':`<div class="dials">${dial('Sleep',quality.score,'#c5b4ff',finite(quality.score)?'Tempo estimate':!sleepFeatures(r)?'Tracker sleep needed':quality.count+' of 14 nights')}${dial('Strain',load.score,'#ffad80','Time and effort · 0–21')}</div>`}
 ${book.minimal?'':`
 ${hide.brief?'':dailyBrief(r)}
 <div id="workNotice">${workoutDrafts.banner()}</div>
 ${hide.activity?'':`<div class="subhead"><h2>${r.d===day(Date.now())?'Today’s activity':shortDate(r.d)+' activity'}</h2>${button(icon('add',16)+' Workout','data-work="new"','pill')}</div>
 <section class="card feed">${feed||(!r.sleep?link('Log sleep','Sleep','data-open="manualSleep"'):'<p>No workouts logged yet.</p>')}</section>`}
 ${reviewQueue(r)}
 ${hide.detector?'':sessionSuggestions(r)}
 ${tempoAccount&&!data.sample&&(data.manual||data.fitbit)?'<div id="fitHome"></div>':''}
 ${building?baselineProgress(estimate,true):''}
 <div id="personalNotice">${personalNotice(r)}</div>
 ${hide.vitals?'':`<div class="monitors">
 ${button(`<span>Vitals ${arrow}</span><div><strong>${seen}<small> / 5</small></strong><i class="healthicon">${icon('Health',26)}</i></div><small>Metrics recorded</small>`,'data-tab="Health"','panel')}
 ${button(`<span>Stress ${arrow}</span><div><strong>${stressText}</strong>${stress?gauge:icon('add')}</div><small>${stress?'Self-rated · '+stress+'/5':'Daily check-in'}</small>`,'data-tab="Journal"','panel')}
 </div>
 `}
 ${hide.bedtime?'':`<button class="card bedtime" data-open="plan"><div class="flex"><span>Tonight’s sleep</span>${arrow}</div>
 <div class="times"><div>${icon('Sleep',19)}<b>${plan(sleepPlan(r.d,rows,book).target)}</b><small>Bedtime</small></div><div class="dash"></div><div>${icon('sun',19)}<b>${book.wake}</b><small>Wake-up</small></div></div></button>`}
 <section class="card">${link("Energy & nutrition","fork",'data-tab="Nutrition"',finite(r.activeKcal)?num(r.activeKcal)+' active kcal':'')}${link("Reports","chart",'data-tab="Reports"')}${link("Customise home","Home","data-customise")}</section>
`}`;
}
function health(r){
 const prior=recent(r.d,8).slice(0,-1);
 return `<section class="card"><div class="flex"><h2>Health monitor</h2><small>Prior 7d median</small></div>`+[...vitals,'steps'].map(id=>{
 const med=median(prior.map(x=>x[id]));
 const series=recent(r.d).map(x=>x[id]),valid=series.filter(finite);
 const min=Math.min(...valid),span=Math.max(...valid)-min;
 const graph=valid.length>1?`<svg class="spark" viewBox="0 0 56 26" aria-hidden="true">${series.map((v,i)=>{
   const y=n=>22-18*(span?(n-min)/span:.5);
   return finite(v)&&finite(series[i-1])?`<path d="M${(i-1)*9+1} ${y(series[i-1])}L${i*9+1} ${y(v)}"/>`:'';
 }).join('')}</svg>`:'';
 return `<div class="vital">${heading(id)}${graph}<b>${num(r[id])} <small>${metrics[id][1]}</small></b><small>${num(med)}</small></div>`;
 }).join('')+`<p>Blood oxygen is the average during the main sleep session. A dash indicates missing data.</p></section>
 <section class="card">${link('Trends','chart','data-tab="Trends"') }${link('Training history','Strength','data-tab="Training"')}</section>`+plotCard(r);
}
function sleepIndex(r){
 const q=sleepQuality(r,rows,book.goal);
 const label='Sleep quality · Beta';
 if(q.score===null)return '<section class="card"><strong>'+label+'</strong><p>'+q.reason+'</p></section>';
 return `<details class="card sleepIndex"><summary>${label}<strong>${q.score} / 100</strong></summary>
 ${item('Time asleep vs goal',q.length+' / 60')}
 ${item('Sleep efficiency',q.continuity+' / 25')}
 ${item('Consistent timing',q.timing+' / 15')}
 <p>Based on ${q.count} earlier nights. You usually sleep through ${Math.round(q.usual*100)}% of the sleep period. This night’s midpoint was ${q.shift} min from your usual time.</p>
 <p>Experimental Tempo estimate. The first 30 minutes of timing variation have no penalty. Changing your sleep goal recalculates past scores.</p></details>`;
}
function sleepPlanner(r){
 const p=sleepPlan(r.d,rows,book),b=p.breaks;
 const extra=n=>n?'+'+duration(n):'No change';
 return `<section class="card nightPlan">
 <div class="flex"><h2>${r.d===day(Date.now())?'Tonight':'Next night'} · Beta</h2><strong>${duration(p.target)}</strong></div>
 ${item('Planned window',plan(p.target)+' – '+book.wake)}
 ${p.nap?item('Tracker nap',duration(p.nap))+'<p>Today’s nap offsets '+duration(p.napCredit)+' of the shortfall for tonight’s extra time only.</p>':''}
 ${item('Sleep debt · '+p.nights+'/7 nights',duration(p.debt))}
 ${item('Interruptions',b?b.count+' · '+duration(b.minutes)+' awake':'—')}
 <details><summary>Plan breakdown</summary>
 ${item('Saved goal',duration(book.goal))}
 ${item('Sleep debt',p.debt==null?'—':extra(p.catchUp))}
 <p>Each recorded night below your goal adds time. Longer nights reduce earlier shortfalls. Missing nights are skipped. The plan adds a quarter of the balance, up to 30 min.</p>
 ${item('Training',p.typical?extra(p.training):'—')}
 <p>${p.typical?'Your logged load was '+num(p.load)+' vs '+num(p.typical)+' on a typical training day.':'Log four earlier training days to compare effort × minutes.'} Above your 28-day median, the plan adds up to 20 min.</p>
 ${item('Fragmentation',b&&p.usual!=null?extra(p.interruption):'—')}
 <p>${!b?'Requires a continuous stage timeline without unclassified or restless periods.':p.usual==null?'Needs seven earlier staged nights in 28 days.':num(b.rate)+' interruptions per hour asleep, compared with your usual '+num(p.usual)+'.'} Extra interruptions add up to 10 min. Overlapping awakenings count once.</p>
 <p>This experimental planning window leaves your goal and sleep score unchanged.</p></details></section>`;
}
function sleepView(r){
 const manual=(!r.sleep||r.sleep.manual)?link(r.sleep?'Edit manual sleep':'Log sleep','Sleep','data-open="manualSleep"'):'';
 const tracked=r.sleep&&!r.sleep.manual;
 const summary=tracked?`<section class="card nightSummary">
 <div>Time asleep<strong>${duration(r.minutes)}</strong><small>${clock(r.sleep.start)} – ${clock(r.sleep.t)}</small></div>
 <div>Sleep goal<strong>${formatScore(goalPct(r))}</strong><small>${finite(r.minutes)?r.minutes>=book.goal?'Goal met':duration(book.goal-r.minutes)+' short':'Unavailable'}</small></div>
 </section>`+sleepIndex(r)+sleepCard(r.sleep):'';
 return (tracked?summary:sleepIndex(r))+sleepPlanner(r)+weekly(r,true)+section('Sleep goal',(tracked?'':item('Time asleep',duration(r.minutes))+(r.sleep?item('Sleep window',clock(r.sleep.start)+' – '+clock(r.sleep.t)):'')+item('Goal reached',formatScore(goalPct(r))))+manual+link('Schedule','clock','data-open="plan"',duration(book.goal))+'<p>The goal percentage compares time asleep with your target. Sleep quality also considers how well you slept through the night and your usual sleep schedule.</p>')+(data.manual?'':plotCard(r));
}
function needsRating(row){
 return !data.sample&&row.d===day(Date.now())&&!entry(row.d).trial;
}
const compareLink=()=>link('Is the score useful?','chart','data-tab="Validation"');
function recoveryView(r){
 const t=current().trial,live=r.d===day(Date.now())&&!data.sample;
 const a=recovery(r);
 const building=a.count<MIN_NIGHTS||a.recentCount<MIN_RECENT;
 const progress=building&&!data.manual?baselineProgress(a):'';
 const guide=data.manual?
   (tempoAccount?link('Fitbit settings','Health','data-fit="open"'):link('View data','import','data-tab="Coverage"')):'';
 const help=`<p>Wear your tracker overnight. A night counts with staged sleep, resting heart rate and enough HRV readings. The first estimate needs ${MIN_NIGHTS} earlier nights, including ${MIN_RECENT} in the last week.</p>`;
 if(needsRating(r)){
   return section('Morning check',`<h2>How recovered do you feel?</h2>
   <p>Rate yourself before checking any wearable scores. This answer tests Tempo and never enters the calculation.</p>
   <form id="morning"><fieldset><legend>1 depleted · 3 usual · 5 fully recovered</legend>
   <div class="ratings">${[1,2,3,4,5].map(n=>`<label><input name="rating" type="radio" value="${n}" required><span>${n}</span></label>`).join('')}</div></fieldset>
   <p>Save once per wake day. For a match, import within four hours of waking. This saves your rating, the first eligible score, sleep minutes and goal in your browser.</p>
   <button class="primary">Save morning rating</button></form>
   ${button(a.score==null?'Skip today’s rating':'Skip today and show estimate','data-skiptrial','skiptrial')}`)+
   (a.score==null?section('Recovery progress',progress+help+guide):'')+section('Personal test',muscleLink()+compareLink());
 }
 const plus=x=>Math.abs(x)<.05?'0':(x>0?'+':'')+num(x);
 const test=t?.pair;
 const paired=test?item('First saved estimate',test.score+' / 100')+'<p>The home dial uses this locked score. Details below reflect the current snapshot.</p>':'';
 const morning=t&&!t.skip?item('Your morning rating',t.rating+' / 5')+paired+
   (live&&!test?'<p>Waiting for eligible readings. Import the recovery snapshot within four hours of waking. Late entries stay out of the comparison.</p>':'')+
   (live&&t.whoop==null&&t.result==null?link('Add WHOOP score','add','data-open="whoop"'):'')+
   (t.whoop!=null?item('WHOOP',t.whoop+' / 100'):'')+
   (live&&test&&t.result==null?link('Log benchmark result','Strength','data-open="benchmark"'):'')+
   (t.result!=null?item('Benchmark',num(t.result)):''):t?.skip?'<p>Today was skipped and is excluded from the comparison.</p>':'';
 const details=a.score!=null?`<div class="big">${a.score}<small> / 100 · experimental</small></div>
   <p>${data.sample?'Simulated readings. ':''}Points relative to a starting value of 65. A higher score suggests better recovery. It cannot certify readiness to train.</p>
   ${item('HRV',plus(a.h))}${item('Resting heart rate',plus(a.r))}${item('Sleep vs goal',plus(a.sleep))}`:
   progress+`<p>${a.problem}</p>`+(building?help:'')+guide;
 return weekly(r,false)+(test?section('Personal test',morning+muscleLink()+compareLink()):'')+
   (test&&data.manual?'<p>Import the snapshot again for the individual readings.</p>':section('Tempo R2 · current estimate',details))+
   (!test?section('Personal test',morning+muscleLink()+compareLink()):'')+
   (test&&data.manual?'':
   section('Input quality',item('Prior qualifying nights',a.count+' / 28')+item('Last 7 nights',a.recentCount+' / 7')+
    item('HRV intervals this sleep',a.expected?num(a.windows)+' / '+num(a.expected):'—')+
    item('HRV · current / typical',num(a.hrv)+' / '+num(a.baseH)+' ms')+
    item('Resting HR · current / typical',num(a.rhr)+' / '+num(a.baseR)+' bpm')+
    item('Sleep · actual / goal',duration(a.minutes)+' / '+duration(a.goal))+
    '<p>Requires at least 14 prior nights, four in the past week, and HRV in half the five-minute intervals of each qualifying sleep. These are provisional rules.</p>'))+
   section('Method',`<p>Tempo compares log HRV and resting heart rate with your prior medians. A typical spread is 1.4826 times the median absolute deviation, with minimums of 0.10 log units and 3 bpm. Each spread adds 10 points for higher HRV or 8 for lower resting heart rate. The reverse subtracts points. Both changes stop at two spreads.</p>
   <p>Each 10% shortfall from your sleep goal costs 5 points. The result is rounded and limited to 0–100. A saved test uses the first eligible estimate even if the live inputs later change.</p>`);
}
function validationView(){
 if(data.sample)return section('Personal test','<p>Demo scores are excluded. Start a personal log and tap Recovery on waking to record how you feel before looking at scores.</p>'+button('Open personal log','data-open="personal"','primary'));
 const list=trialRows(book),rated=Object.values(book.days).filter(x=>x.trial?.version===REC_VERSION&&x.trial.rating).length;
 function report(label,field){
   const {all,both}=trialStats(list,field);
   const fmt=x=>x==null?'—':num(x)+'%';
   const numbers=(stats,paired=false)=>item('Matched days',stats.n)+
    (stats.n<10||stats.distinct<2?'<p>Waiting for 10 matched days with varied outcomes. This is a display minimum only.</p>':
     item('Tempo · ordering agreement',fmt(stats.tempo))+
     item(paired?'WHOOP':'Sleep duration',fmt(paired?stats.whoop:stats.sleep))+
     (field==='rating'?item('Tempo high when you felt low',stats.misses+' of '+stats.low)+(paired?item('WHOOP high when you felt low',stats.whoopMisses+' of '+stats.low):''):''));
   return section(label,numbers(all)+`<h3>Same days with WHOOP</h3>`+(both.n?numbers(both,true):'<p>No paired WHOOP scores yet.</p>'));
 }
 return sleepValidation(list)+section('Tempo R2 · all dates',item('Morning ratings',rated)+item('Matched to a score',list.length)+
  '<p>If you felt better on one day than another, which score ranked those days correctly? Equal ratings are excluded. Tied scores count half. Chance is about 50%. This measures ordering, not percent accuracy.</p>'+
  '<p>“High when you felt low” counts scores of 67 or above on days you rated 1 or 2 out of 5. Small samples can mislead. Look for repeatable differences across weeks.</p>')+
  report('Morning readiness','rating')+
  (book.benchmark?`<p>${esc(book.benchmark)}</p>`+report('Workout performance','result'):section('Workout performance','<p>After saving a matched morning, open Recovery again to record one consistent, higher-is-better benchmark. Use the same test and units each time.</p>'))+
  (list.length?section('Last 10 matched days',list.slice(-10).reverse().map(x=>item(shortDate(x.d)+' · '+x.rating+'/5',x.score+' pts · '+duration(x.minutes))).join('')):'');
}
function trialDialog(name){
 const t=current().trial;
 if(!t||t.skip||todayRow().d!==day(Date.now()))return;
 if(name==='whoop')show('WHOOP comparison',`<form id="whoop"><p>Use the actual same-morning score only if you rated yourself first. Enter it before your workout. Once saved it cannot be revised.</p>${qty('value','WHOOP recovery (0–100)','',100,0)}<button class="primary">Save WHOOP score</button></form>`);
 if(name==='benchmark'&&t.pair)show('Repeatable benchmark',`<form id="benchmark">
 <p>Only enter a result from after this morning’s saved estimate. Use your usual test under comparable conditions. Higher numbers must mean better performance.</p>
 ${book.benchmark?'<p>'+esc(book.benchmark)+'</p>':field('protocol','Fixed test and units','','required maxlength="100" placeholder="Same bike, 10 min at usual effort, watts"')}
 ${qty('value','Result','',1000000,0,.01)}
 <p>The test definition and today’s result are saved once for consistent comparisons.</p>
 <button class="primary">Save result</button></form>`);
}
function trialSubmit(id,x){
 if(todayRow().d!==day(Date.now())||data.sample)return;
 const t=current().trial;
 if(id==='morning'&&!t){
   writeDay({trial:{rating:Number(x.rating),at:Date.now(),version:REC_VERSION}});
   pairToday();
 }else if(id==='whoop'&&t&&!t.skip&&t.whoop==null&&t.result==null){
   writeDay({trial:{...t,whoop:Number(x.value),whoopAt:Date.now()}});
 }else if(id==='benchmark'&&t?.pair&&t.result==null){
   if(!book.benchmark&&!x.protocol?.trim())return;
   book.benchmark ||= x.protocol.trim();
   writeDay({trial:{...t,result:Number(x.value),resultAt:Date.now()}});
 }
 finishEdit();window.scrollTo(0,0);
}
function loadArc(score){
 const fraction=finite(score)?score/21:0;
 return `<div class="load-arc"><svg viewBox="0 0 300 148" aria-hidden="true">
 <defs><linearGradient id="heat"><stop stop-color="#ff9c56"/><stop offset=".5" stop-color="#ff6696"/><stop offset="1" stop-color="#c0a2ff"/></linearGradient></defs>
 ${Array.from({length:64},(_,i)=>`<path d="M150 7l.01 ${i%9===0?23:15}" transform="rotate(${i*170/63-85} 150 148)" stroke="${i<64*fraction?'url(#heat)':'#ffffff33'}" stroke-width="3.2" stroke-linecap="round"/>`).join('')}</svg>
 <div>${icon('Strain',23)}<b>${formatScore(score,'')}</b><small>out of 21</small></div></div>`;
}
function strainView(r){
 const a=loadScore(r.d);
 return section('Training strain',`${loadArc(a.score)}<p>Strain estimates how much work you did from the length and effort of your workouts. Imported activities need an effort rating before they count.</p>
 ${item('Session load',num(a.load))}${item('Last 7 days · total load',num(recent(r.d).reduce((n,x)=>n+loadScore(x.d).load,0)))}
 <p>Session load is minutes × perceived effort (1–10), summed for the day. Strain = 21 × (1 − exp(−load / 420)). This custom scale does not measure all-day cardiovascular strain.</p>`)+section('Sessions',muscleLink()+activities(r)+link('Log activity','add','data-work="new"')+link('View history','chart','data-tab="Training"'));
}
function training(r){
 const list=Object.keys(book.days).filter(d=>d<=r.d).sort().reverse().flatMap(d=>(entry(d).workouts||[]).map((w,i)=>({...w,d,i})));
 const week=list.filter(w=>Date.parse(r.d)-Date.parse(w.d)<7*86400000);
 return '<div id="workNotice">'+workoutDrafts.banner()+'</div>'+section('Last 7 days',muscleLink()+item('Workouts',week.length)+item('Strength volume',num(week.reduce((a,w)=>a+volume(w),0))+' kg')+item('Cardio time',duration(week.filter(w=>w.type!=='Strength').reduce((n,w)=>n+w.mins,0)))+item('Distance',num(week.reduce((a,w)=>a+(w.km||0),0))+' km')+link('Log activity','add','data-work="new"'))+
 section('Logged sessions',list.map(w=>activity(w.type==='Strength'?'Strength':'cardio', '#32b6ff',esc(w.type),shortDate(w.d)+' · '+duration(w.mins),w.type==='Strength'&&w.sets.length?num(volume(w))+' kg':pace(w)||w.effort+'/10',`data-work="${w.i}" data-day="${w.d}"`)).join('')||'<p>No entries yet.</p>');
}
function journal(r){
 const check=current().check||{};
 const ratings=Object.entries(fields).map(([k,name])=>`<fieldset><legend>${name}</legend><div class="ratings">${[1,2,3,4,5].map(n=>`<label><input type="radio" name="${k}" value="${n}" ${check[k]===n?'checked':''}><span>${n}</span></label>`).join('')}</div></fieldset>`).join('');
 const tags=Object.entries(habits).map(([k,name])=>`<label class="habit">${name}<select name="${k}">${['','Yes','No'].map(x=>`<option value="${x}" ${check[k]===x?'selected':''}>${x||'—'}</option>`).join('')}</select></label>`).join('');
 return sampleNote()+`<form id="journal"><section class="card"><div class="flex"><h2>Daily check-in</h2><small>1 low · 5 high</small></div>${ratings}</section>
 <section class="card"><h2>Habits</h2>${tags}<label>Notes<textarea maxlength="1200" name="notes" placeholder="What stood out today?">${esc(check.notes||'')}</textarea></label></section>
 <button class="primary">Save check-in</button></form>`+section('Daily log',link('Nutrition','fork','data-tab="Nutrition"',num(mealTotal('protein'))+' g protein')+link('Habit insights','chart','data-tab="Insights"'));
}
function insights(r){
 const days=performanceDays(book,rows,r.d);
 const outcome=(key,metric,name,unit)=>{
  const {yes,no,diff}=habitOutcome(days,key,metric);
  return item(name+' · '+yes+' yes / '+no+' no',diff==null?'—':(diff>0?'+':'')+num(diff)+unit);
 };
 return '<p>Next-day averages after Yes minus after No. Five matched days per group are required for each outcome. These patterns do not prove cause.</p>'+
  Object.entries(habits).map(([key,name])=>{
   const {Yes,No}=habitGroups(key,r.d);
   const avg=a=>num(a.reduce((x,y)=>x+y,0)/a.length);
   return section(name,outcome(key,'sleep','Sleep',' min')+outcome(key,'energy','Energy',' / 5')+
    outcome(key,'recovery','Saved recovery',' pts')+
    (Math.min(Yes.length,No.length)>=5?'<p>Energy after Yes: '+avg(Yes)+' / 5. After No: '+avg(No)+' / 5.</p>':''));
  }).join('');
}
function nutrition(){
 const r=todayRow(),e=energyReport(book,r.d),log=current().energyLog||{};
 const panel=section('Energy · '+shortDate(r.d),sampleNote()+
   link('Log food or drink','fork','data-meal="new"',num(mealTotal('kcal'))+' kcal logged')+
   item('Fitbit active energy',finite(r.activeKcal)?num(r.activeKcal)+' kcal':'—')+
   item('Lifting estimate',e.lifting?e.lifting.join('–')+' kcal':'—')+
   `<p>${r.energyConflict?'Overlapping or invalid Fitbit intervals. Reading withheld. ':''}Active energy covers received intervals only. Lifting may already be included. Never add these numbers together.</p>
   <details><summary>How lifting is estimated</summary><p>${e.mins} minutes of logged lifting · ${e.kg?num(e.kg)+' kg on '+shortDate(e.mass):'Add your weight below'}. Two adult scenarios use 3.5 and 6 METs minus resting energy. Long breaks can inflate both. These are examples, not measured limits.</p></details>
   <form id="energyForm">
   ${field('kg','Weight for this day (kg)',log.kg??'','type="number" min="1" max="600" step="0.01" inputmode="decimal"')}
   <label class="energy-check"><input name="complete" type="checkbox" ${log.complete?'checked':''}>All meals and drinks logged for this day</label>
   ${submit('Save daily check-in')}</form>`)+
   section('Personal baseline',item('Estimated daily burn',e.daily?num(e.daily)+' kcal':'Learning')+
   item('Complete days',e.complete+' / 28')+
   item('Weigh-ins · first / last week',e.first+' / '+e.last)+
   '<p>Uses the previous 28 days of complete food logs, with at least three weigh-ins in each end week. When median weights are within 1%, average intake approximates daily expenditure. Logging errors and fluid changes affect this estimate.</p>');
 return bodyPanel(r,e)+panel+section('Daily totals',item('Food energy',num(mealTotal('kcal'))+' kcal'))+section('Meals & drinks',(current().meals||[]).map((m,i)=>link(esc(m.food),'fork','data-meal="'+i+'"',num(m.kcal)+' kcal')).join('')+link('Add meal or drink','add','data-meal="new"'));
}
function more(){
 const source=data.sample?'Sample':data.manual?'Personal':data.fitbit?'Fitbit':'Imported';
 const account=tempoAccount?`<button class="listrow" data-sync="open"><span>Account sync</span><small data-sync-state>Checking…</small></button>
 ${globalThis.tempoKeyReminder?.()||''}${tempoAccount==='owner'?'<button class="listrow" data-group="list">Manage group</button>':''}
 <button class="listrow" data-group="logout">Sign out</button>`:'';
 const privacy=`<details class="privacy-options"><summary>Privacy and exports</summary>
 <p>${tempoAccount?'Manage encrypted backups in Account sync. Clearing this device does not delete your cloud copy.':'Personal entries stay in this browser. Clearing browser data can remove them.'} Exports are unencrypted.</p>
 ${data.sample?link('Start personal log','Journal','data-open="personal"'):link('Export personal log','import','data-open="export"')+link('Clear personal log','close','data-open="clear"')}</details>`;
 return section('Training',link('Training plan','Strength','data-tab="Programme"')+muscleLink()+
   link('Workout history','clock','data-tab="Training"')+link('Nutrition','fork','data-tab="Nutrition"')+
   link('Rest mode','Sleep','data-dayrest',current().restMode?'On':'Off'))+
 section('My data',link('Data','Health','data-tab="Coverage"',source)+link('Reports','chart','data-tab="Reports"')+
   link('Trends','chart','data-tab="Trends"')+link('Journal','Journal','data-tab="Journal"')+link('Habit insights','chart','data-tab="Insights"')+
   '<details class="updates"><summary>Updates</summary>'+personalUpdates()+'</details>')+
 section('Settings',link('Goals and preferences','Home','data-tab="Setup"')+link('Sleep schedule','Sleep','data-open="plan"')+
   link('Customise home','Home','data-customise')+(data.sample?link('Preview friend setup','Friends','data-preview-guide'):'')+account+privacy)+workoutDrafts.setting();
}
function dataView(r){
 const connect=tempoAccount?`<button class="primary connect-entry" data-fit="open">${icon('Health')} ${data.fitbit?'Manage Fitbit':'Connect Fitbit'} ${arrow}</button>`:
   '<p class="local-info">Fitbit connects in the signed-in app. This preview uses sample data or your local log.</p>';
 return connect+link('Live data diagnostics','Recovery','data-diagnostics')+link('Switch data','import','data-open="source"',data.sample?'Sample':data.manual?'Personal':data.fitbit?'Fitbit':'Imported')+
   coveragePage(r)+'<details class="advanced"><summary>Advanced</summary><p>Open a saved Tempo file or check individual readings.</p>'+
   button('Import snapshot','data-snapshot','pill')+lab()+'</details>';
}
const views={Coverage:dataView,Setup:welcomeView,Programme:programme,Reports:reports,Friends:friendsPage,Muscles:muscleView,Validation:validationView,Home:home,Health:health,Sleep:sleepView,Recovery:recoveryView,Strain:strainView,Journal:journal,Training:training,Nutrition:nutrition,Insights:insights,More:more,Trends:trends};
let back=[];
function render(){
 document.body.dataset.screen=tab;
 const r=todayRow(),date=r.d===day(Date.now())?'Today':shortDate(r.d);
 const head=tab==='Home'?'<em>'+tempoMark+'Tempo</em>':button(icon('left',22)+ ' Back','data-back','back');
 el('top').innerHTML=`${head}<div class="daynav">${button(icon('left',17),'data-move="-1" aria-label="Previous date" '+(pos===0?'disabled':''))}
 ${button(date,'data-open="dates"','date')}${button(icon('chevron',17),'data-move="1" aria-label="Next date" '+(pos===rows.length-1?'disabled':''))}</div>
 <button id="mode" data-open="source" class="${data.sample?'':'real'}">${data.sample?'Sample':data.manual?'Personal':data.fitbit?'Fitbit':'Imported'}</button>`;
 const active=['Coverage','Setup','Programme','Reports','Journal','Trends','Training','Nutrition','Insights','Muscles','Validation'].includes(tab)?'More':['Sleep','Recovery','Strain'].includes(tab)?'Home':tab;
 el('nav').innerHTML=['Home','Health','add','Friends','More'].map(n=>n==='add'?button(icon('add',21)+'<small>Add</small>','data-open="add" aria-label="Add a workout, meal or check-in"','plus'):button(icon(n,22)+(n==='Home'?'Today':n),`data-tab="${n}" aria-pressed="${n===active}"`,n===active?'selected':'')).join('');
 if(tab==='Friends')el('top').querySelector('.daynav').innerHTML='<span class="socialheading">Tempo</span>';
 else resetFriendView();
 el('main').innerHTML=(saveWarning?'<p role="alert">'+saveWarning+'</p>':'')+(tab==='Home'?'':`<h1>${({Coverage:'Data',Setup:'Goals and preferences',Programme:'Training plan',Training:'Workout history'}[tab]||tab)}</h1>`)+views[tab](r);
 globalThis.tempoSync?.paint();globalThis.tempoFit?.paint();
 globalThis.tempoAurora?.(tab);
}
function go(next,root=false){
 if(next==='Data lab'){
  go('Coverage',root);
  const advanced=el('main').querySelector('.advanced');
  advanced.open=true;advanced.scrollIntoView({block:'center'});
  return;
 }
 if(root||next==='Home')back=[];
 else if(next!==tab)back.push(tab);
 tab=next;render();window.scrollTo(0,0);
 globalThis.tempoFit?.apply();
}
function setData(next){
 const d=next.dates.map(x=>summary(next,x));
 rows=d;data=next;pos=d.length-1;fullDay=false;signal=HR;
 book=data.sample?demoBook(data.dates):personal;
 workoutDrafts.identify();
 muscleTab='map';
 rows.forEach(applySleep);
 pairToday();
 go(data.manual||data.sample?'Home':'Coverage',true);
}
function show(title,body){
 sheet.innerHTML=`<div class="flex"><h2>${title}</h2>${button(icon('close'),'data-dismiss aria-label="Close"')}</div>`+body;
 if(!sheet.open)sheet.showModal();
 sheet.scrollTop=0;
}
const field=(name,label,value='',attrs='')=>`<label>${label}<input name="${name}" value="${esc(value)}" ${attrs}></label>`;
const qty=(name,label,v,max=10000,min=0,step=1)=>field(name,label,v,`type="number" min="${min}" max="${max}" step="${step}" required inputmode="${step===1?'numeric':'decimal'}"`);
const submit=(label,edit=false)=>`<button class="primary">${label}</button>`+(edit?button('Delete entry','data-delete','danger'):'');
// Keep native selects, time and date controls so iOS can use system pickers.
let lastTick=-Infinity;
function tactile(ms=8){
 if(!navigator.vibrate||document.hidden||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const now=performance.now();
 if(now-lastTick<100)return;
 lastTick=now;
 try{navigator.vibrate(ms)}catch{}
}
document.addEventListener('change',e=>{
 if(e.target.matches('select,input:is([type=time],[type=date],[type=radio],[type=checkbox])'))tactile();
});
document.addEventListener('click',e=>{
 if(e.target.closest('[data-sport],[data-pos],[data-move],[data-set],[data-new-lift],[data-period],[data-effort-step],[data-rest],nav button'))tactile();
},true);
function listFeedback(list){
 let position=0,timer;
 list.addEventListener('scroll',()=>{
   clearTimeout(timer);
   timer=setTimeout(()=>{
     if(list.isConnected&&list.closest('dialog[open]')&&Math.abs(list.scrollTop-position)>36){
       position=list.scrollTop;tactile(5);
     }
   },135);
 },{passive:true});
}
function chooseDate(){
 const days=rows.map((r,i)=>{
   const date=new Date(r.d+'T12:00:00');
   const label=date.toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'short',year:'numeric'});
   return button('<span>'+date.toLocaleDateString('en-GB',{weekday:'short'})+'</span>'+date.toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})+(i===pos?icon('tick'):''),'data-pos="'+i+'" data-date="'+r.d+'" aria-label="'+label+'" aria-current="'+(i===pos?'date':'false')+'"','date-choice');
 }).reverse();
 show('Choose day','<div class="date-quick"><label>Jump to date<input type="date" id="jumpDay" value="'+rows[pos].d+'" min="'+rows[0].d+'" max="'+rows.at(-1).d+'"></label><button type="button" class="pill" data-pos="'+(rows.length-1)+'">Latest</button></div><small id="dayHint" role="status"></small><div class="choice-list">'+days.join('')+'</div>');
 const list=sheet.querySelector('.choice-list'),active=list.querySelector('[aria-current=date]');
 list.scrollTop=active.offsetTop-(list.clientHeight-active.offsetHeight)/2;
 el('jumpDay').onchange=e=>{
   const target=rows.findIndex(r=>r.d===e.target.value);
   if(target<0){el('dayHint').textContent='No entry for that date. Choose a listed day.';return}
   list.querySelector('[data-pos="'+target+'"]').click();
 };
 listFeedback(list);
}
function browseLifts(field){
 const picker=document.createElement('dialog');
 picker.className='lift-picker';
 picker.setAttribute('aria-label','Choose exercise');
 const favourites=new Set((book.gym?.favourites||'').split(',').map(n=>n.trim()).filter(Boolean));
 const names=Array.from(el('exerciseNames').options,o=>o.value).sort((a,b)=>
   Number(favourites.has(b))-Number(favourites.has(a))||a.localeCompare(b));
 picker.innerHTML='<div class="flex"><h2>Choose exercise</h2>'+button(icon('close'),'aria-label="Close exercises" data-end-picker')+'</div><input type="search" placeholder="Search or add an exercise" aria-label="Search exercises" maxlength="48" autocomplete="off"><small role="status"></small><div class="choice-list"></div>';
 document.body.append(picker);
 const search=picker.querySelector('input'),list=picker.querySelector('.choice-list');
 function paint(){
   const term=search.value.trim(),matched=names.filter(n=>n.toLowerCase().includes(term.toLowerCase()));
   picker.querySelector('small').textContent=matched.length+' exercises';
   const custom=term&&!names.some(n=>n.toLowerCase()===term.toLowerCase());
   list.innerHTML=matched.map(n=>button(esc(n)+(field.value===n?icon('tick'):''),'data-choice="'+esc(n)+'" aria-pressed="'+(field.value===n)+'"')).join('')+(custom?button('+ Use “'+esc(term)+'”','data-choice="'+esc(term)+'"'):'');
   list.scrollTop=0;
 }
 picker.addEventListener('click',e=>{
   const option=e.target.closest('[data-choice]');
   if(option){
     field.value=option.dataset.choice;
     field.dispatchEvent(new Event('input',{bubbles:true}));
     field.dispatchEvent(new Event('change',{bubbles:true}));
     tactile();picker.close();
   }else if(e.target.closest('[data-end-picker]'))picker.close();
 });
 picker.addEventListener('close',()=>picker.remove(),{once:true});
 search.oninput=paint;paint();picker.showModal();listFeedback(list);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-browse-lifts]');
 if(b)browseLifts(b.closest('.setrow').querySelector('[name=lift]'));
});
function sizePickers(){
 document.documentElement.style.setProperty('--visible-height',(window.visualViewport?.height||innerHeight)+'px');
}
sizePickers();
window.visualViewport?.addEventListener('resize',sizePickers);

function setLine(s={}){
 const choices=[['','Auto'],['0','0 · Failure'],['1','1'],['2','2'],['3','3'],['4','4+'],['warmup','Warm-up']];
 const opts=choices.map(([value,label])=>'<option value="'+value+'" '+(s.rir===value?'selected':'')+'>'+label+'</option>').join('');
 return '<div class="setrow">'+field('lift','Exercise',s.lift,'autocomplete="off" placeholder="Type or browse" maxlength="48" required pattern=".*\\S.*"')+
 qty('kg','kg',s.kg,1500,0,.01)+qty('reps','Reps',s.reps,1000,1)+
 '<label>RIR<select name="rir">'+opts+'</select></label>'+button(icon('close',17),'data-remove aria-label="Remove set"')+
 button(icon('down',19),'data-browse-lifts aria-label="Browse exercises" aria-haspopup="dialog"')+
 '<select class="setKind" aria-label="Set type" name="kind"><option value="">Standard set</option><option value="pair" '+(s.kind==='pair'?'selected':'')+'>Superset with previous</option><option value="drop" '+(s.kind==='drop'?'selected':'')+'>Drop set</option></select><small class="targetline"></small><small class="past-set"></small></div>';
}
const sports=['Strength','Running','Cycling','Walking','Swimming','Other cardio'];
function detectedSport(label){return fitSport(label);}
// Let the user resolve uncertain matches without replacing their original log.
function availableLogs(row,logs){
 const paired=new Set(reconcileSessions(row.d,row,logs).matches.values());
 return logs.flatMap((w,j)=>w.fitStart!=null||paired.has(j)?[]:[j]);
}
function reviewFitbit(index){
 const ex=todayRow().exercise[index];
 if(!ex||!(ex.end>ex.t))return;
 const logs=current().workouts||[];
 const choices=availableLogs(todayRow(),logs).map(j=>{
   const w=logs[j];
   return link('Link to '+esc(w.type),w.type==='Strength'?'Strength':'cardio','data-pair="'+j+'"',esc(w.time)+' · '+duration(w.mins));
 }).join('');
 const type=detectedSport(ex.label);
 const mins=Math.max(1,Math.round((ex.end-ex.t)/minute));
 const strength=type==='Strength';
 const plan=routineFor(book,todayRow().d,ex.t);
 const title=strength?'Strength training':type==='Other cardio'?ex.label:type;
 const options=sports.map(name=>`<option ${name===type?'selected':''}>${name}</option>`).join('');
 show(esc(title)+' detected',sampleNote()+`<form id="detected" data-device-index="${index}">
 <p class="fit-time">Fitbit · ${clock(ex.t)} – ${clock(ex.end)} · ${mins} min</p>
 ${choices?'<details class="advanced"><summary>Already logged this workout?</summary><p>Link it to one entry below to count it once. Your time, effort and sets will stay the same.</p>'+choices+'</details>':''}
 <label>Activity<select name="type">${options}</select></label>
 ${workoutAnalysis(ex)}
 <fieldset><legend>How hard was your workout?</legend>
 <div class="effort-grid">${Array.from({length:10},(_,i)=>`<label><input type="radio" name="effort" value="${i+1}" required><span>${i+1}</span></label>`).join('')}</div>
 <div class="flex"><small>Easy</small><small>Maximal</small></div></fieldset>
 <div class="set-hint">${routinePanel(plan)}
 ${plan?button('Review and edit prior sets','data-use-plan','pill'):''}
 <p>Confirming without sets logs duration and effort only.</p></div>
 <button class="primary" type="submit">Confirm workout</button>
 <button type="button" class="listrow" data-edit-fit>Edit exercises</button></form>`);
 const form=el('detected');
 form.reviewPlan=plan;
 form.deviceRecord=ex;
 form.originalLogs=logs.map(w=>JSON.stringify(w));
 const update=()=>{
   const lifting=form.elements.type.value==='Strength';
   form.querySelector('.set-hint').hidden=!lifting;
   form.querySelector('[data-edit-fit]').textContent=lifting?'Edit exercises':'Edit workout';
   if(!lifting&&form.elements.repeatExact)form.elements.repeatExact.checked=false;
 };
 form.elements.type.onchange=update;
 update();
}
function saveDetected(form,edit,usePlan=false,pair=null){
 const ex=todayRow().exercise[+form.dataset.deviceIndex];
 const logs=current().workouts||[];
 const match=reconcileSessions(todayRow().d,todayRow(),logs);
 if(!ex||ex!==form.deviceRecord||!match.pending.includes(+form.dataset.deviceIndex)){
   return show('Workout updated','<p>Check the latest activity list before confirming this session.</p>');
 }
 if(pair!==null){
   if(JSON.stringify(logs[pair])!==form.originalLogs[pair]||!availableLogs(todayRow(),logs).includes(pair))
     return reviewFitbit(+form.dataset.deviceIndex);
   updateList('workouts',pair,{...logs[pair],fitStart:ex.t,fitSport:fitSport(ex.label)});
   return finishEdit();
 }
 const w={type:form.elements.type.value,fitStart:ex.t,fitSport:fitSport(ex.label),time:clock(ex.t),
   mins:Math.max(1,Math.round((ex.end-ex.t)/minute)),effort:Number(form.elements.effort.value)||'',sets:[],km:0};
 if(w.type==='Strength'&&(usePlan||(!edit&&form.elements.repeatExact?.checked))){
   w.sets=form.reviewPlan?.sets||[];
 }
 if(edit)return workout('new',w);
 updateList('workouts','new',w);
 finishEdit();
}
function workout(id,imported,record){
 const w=record?.w||current().workouts?.[id]||imported||{type:'Strength',mins:45,effort:5,time:clock(Date.now()),sets:[]};
 const edit=id!=='new';
 const row=todayRow(),linked=edit?[...reconcileSessions(row.d,row,current().workouts||[]).matches].find(([,j])=>j===Number(id)):null;
 const options=sports.map(n=>`<option ${n===w.type?'selected':''}>${n}</option>`).join('');
 const fallback=!edit&&!imported?routineFor(book,todayRow().d,Date.parse(todayRow().d+'T00:00:00')):null;
 show((edit?'Edit':'Log')+' activity · '+shortDate(todayRow().d),sampleNote()+`<form id="workout" data-index="${id}">
 <small class="workStatus" role="status" data-draft-status></small>
 ${linked?workoutAnalysis(row.exercise[linked[0]],w):''}
 <div class="sport-head"><strong>Activity</strong><select aria-label="Activity" name="type">${options}</select></div>${sportTiles()}
 <div class="two">${field('time','Start',w.time,'type="time" required') }${qty('mins','Minutes',w.mins,1440,1)}</div>
 <div class="effort-step">${button('−','data-effort-step="-1" aria-label="Decrease effort"')}${qty('effort','Effort · 1–10',w.effort,10,1)}${button('+','data-effort-step="1" aria-label="Increase effort"')}</div>
 <div id="weights">
 ${fallback?button('Review '+esc(fallback.name)+' · '+shortDate(fallback.date),'data-restore-routine','pill'):''}
 <datalist id="exerciseNames">${[...new Set([...(book.gym?.favourites||'').split(',').map(x=>x.trim()).filter(Boolean),...suggestions,...Object.keys(book.targets||{})])].map(name=>'<option value="'+esc(name)+'"></option>').join('')}</datalist>
 <div class="flex lift-head"><strong>Exercises</strong>${button(icon('clock',16)+' Rest '+restLabel(book.gym?.rest||90),'data-rest','pill')}</div>
 <div id="coach" aria-live="polite"></div>
 <div id="sets">${(w.sets.length?w.sets:[{}]).map(s=>setLine(s)).join('')}</div>
 <div class="two set-tools">${button('Repeat set' ,'data-set','pill')}${button('+ Exercise','data-new-lift','pill')}</div><p id="previous"></p> <label class="habit">Performance comparison<select name="skipPerformance"><option value="no">Normal</option><option value="yes" ${w.skipPerformance?'selected':''}>Deload / skip</option></select></label>
 <details><summary>How to log working sets</summary><p>Skip planned light days or changes in equipment or technique. The working sets still count toward muscle load.</p>
 <p>RIR is how many more reps you could do. For comparisons, log 0–3 RIR or use Auto at effort 7 or higher. Choose Warm-up to exclude a set from recovery.</p></details>
</div>
 <div id="distance">${field('km','Distance in km (optional)',w.km||'','type="number" min="0" max="3000" step="0.01" inputmode="decimal"')}</div>
 ${submit('Finish workout',edit)}</form>`);
 el('workout').reviewPlan=fallback;
 workoutDrafts.bind(el('workout'),current().workouts?.[id],record);
 if(finite(w.fitStart)){
   el('workout').dataset.fitStart=w.fitStart;
   if(w.fitSport)el('workout').dataset.fitSport=w.fitSport;
 }
 toggleSport();
 if(imported&&!record)workoutDrafts.persist(el('workout'));
}
function toggleSport(){
 const sport=el('workout').elements.type.value;
 el('workout').querySelectorAll('[data-sport]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.sport===sport)));
 const strength=sport==='Strength';
 for(const [id,hidden] of [['weights',!strength],['distance',strength]]){
   el(id).hidden=hidden;
   el(id).querySelectorAll('input,select').forEach(n=>n.disabled=hidden);
 }
 updateVolume();
}
function updateVolume(){
 const sets=[...el('sets').children].map(div=>{const [lift,kg,reps]=div.querySelectorAll('input');return {lift:lift.value,kg:+kg.value,reps:+reps.value};});
 for(const div of el('sets').children){
   const name=div.querySelector('input').value.trim(),target=liftTargets(name,book);
   const prior=name&&previousLift(name,todayRow().d);
   div.querySelector('.past-set').textContent=prior?'Last · '+prior.sets.map(s=>s.kg+' kg × '+s.reps).join(', '):'';
   div.querySelector('.targetline').textContent=div.querySelector('select').value==='warmup'?'Warm-up excluded':name?(target?muscleCaption(target):'Assign after saving in Muscles → Exercises'):'';
 }
 const form=el('workout'),coach=el('coach');
 const restore=form.querySelector('[data-restore-routine]');
 if(restore)restore.hidden=[...el('sets').querySelectorAll('input,select')].some(n=>n.value);
 const inputRows=[...el('sets').children];
 const filled=sets.filter(s=>s.lift.trim());
 const idea=predictLift(book,todayRow().d,sets.map((s,i)=>({...s,rir:inputRows[i].querySelector('select').value})));
 coach.innerHTML=idea?button(`<small>${filled.length?'Up next':restore&&!restore.hidden?'Alternative opener':'Suggested opener'} · ${idea.confidence} · ${idea.count}/${idea.total} prior choices</small><strong>${esc(idea.lift)} ${icon('add',18)}</strong><span>${num(idea.kg)} kg × ${idea.reps} · Usually ${idea.sets} sets</span>`,'data-coach','coach-pick'):'<small>Log your usual exercises to teach Tempo your order.</small>';
 coach.hidden=form.dataset.index!=='new'||form.elements.skipPerformance.value==='yes';
 el('previous').textContent='Total volume · '+num(volume({sets}))+' kg';
}
function meal(id){
 const m=current().meals?.[id]||{food:'',kcal:0,protein:0,water:0};
 show('Meal or drink',sampleNote()+`<form id="meal" data-index="${id}">
 ${foodTools(m)}${recipeTools()}
 ${field('food','Name',m.food,'maxlength="70" required pattern=".*\\S.*"')}
 ${qty('kcal','Energy (kcal)',m.kcal)}${qty('protein','Protein (g)',m.protein,1000,0,.1)}${qty('water','Water (ml)',m.water)}
 ${Object.entries(macroFields).map(([k,label])=>optionalNumber(k,label+' (g)',m[k],10000)).join('')}
 ${submit('Save entry',id!=='new')}</form>`);
}
function openTool(name){
 if(name==='whoop'||name==='benchmark')return trialDialog(name);
 if(name==='source'){
   el('error').textContent='';modal.querySelector('details').open=false;modal.showModal();
 }else if(name==='personal'){
   globalThis.tempoFit?.pause();modal.close();savePersonalMode();setData(personalView());
 }else if(name==='add'){
   const sleep=(!todayRow().sleep||todayRow().sleep.manual)?link('Sleep','Sleep','data-open="manualSleep"'):'';
   show('Add to '+shortDate(todayRow().d),'<div class="quickChoices">'+link('Workout','Strength','data-work="new"')+link('Meal or drink','fork','data-meal="new"')+link('Check-in','Journal','data-tab="Journal"')+sleep+'</div>'+sampleNote()+(data.sample?link('Switch to personal log','import','data-open="personal"'):''));
 }else if(name==='manualSleep'){
   const s=current().sleep;
   show('Sleep · '+shortDate(todayRow().d),'<p>Choose the day you woke up. A later start time belongs to the previous evening.</p><form id="manualSleep">'+field('start','Bedtime',s?.start||plan(),'type="time" required')+field('end','Wake-up',s?.end||book.wake,'type="time" required')+qty('awake','Minutes awake',s?.awake??0,1440)+'<p role="alert" id="sleepError"></p>'+submit('Save sleep',!!s)+'</form>');
 }else if(name==='dates'){
   chooseDate();
 }else if(name==='plan'){
   show('Sleep schedule',sampleNote()+`<form id="plan">${qty('hours','Sleep goal in hours',book.goal/60,16,1,.25)}
   ${field('wake','Target wake-up',book.wake,'type="time" required')}<p>Tempo counts back from wake-up using your goal plus up to an hour for sleep debt, training and interruptions. Changing the goal updates past comparisons. No alarm is set.</p>${submit('Save schedule')}</form>`);
 }else if(name==='export'){
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(personal)],{type:'application/json'}));
   a.download='tempo-log-'+day(Date.now())+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
 }else if(name==='clear'){
   if(tempoAccount)return tempoSync.clearDevice();
  show('Clear your personal log?',`<p>All local workouts, meals, check-ins and settings will be erased. Delete your separate Friends profile in Friends to remove any shared weeks.</p>${button('Erase all entries','data-erase','danger')}`);
 }
}
function savePersonalMode(){try{localStorage.setItem(modeKey,'personal');}catch{}}
function updateList(key,index,value){
 const list=[...(current()[key]||[])];
 if(value&&tempoAccount)value.uid=list[Number(index)]?.uid||(value.fitStart!=null?'fit-'+value.fitStart+(value.fitSport?'-'+sports.indexOf(value.fitSport):''):value.uid||crypto.randomUUID());
 if(index==='new')list.push(value);
 else if(value)list[Number(index)]=value;
 else list.splice(Number(index),1);
 writeDay({[key]:list});
}
function finishEdit(){
 sheet.close();render();
 globalThis.tempoAutoShare?.schedule('edit');
}
document.addEventListener('submit',e=>{
 e.preventDefault();
 const f=e.target,v=new FormData(f),x=Object.fromEntries(v);
 if(f.dataset.social)return;
 if(['foodGoals','measurements'].includes(f.id)){
  const values=Object.fromEntries(Object.entries(x).filter(([,n])=>n!=='').map(([k,n])=>[k,Number(n)]));
  if(f.id==='foodGoals'){book.foodGoals=values;save();}else writeDay({measurements:values});
  render();return;
 }
 if(f.id==='circleGoal'){
  book.circleGoals={...book.circleGoals,[rankBy]:+x.goal};save();render();return;
 }
 if(f.id==='gymOptions'){
  book.gym={...book.gym,step:+x.step,rest:+x.rest,equipment:x.equipment.trim(),favourites:x.favourites.trim()};
  save();sheet.close();render();return;
 }
 if(f.id==='memberPlan'){
  book.preferences={nickname:x.nickname.trim(),focus:x.focus,days:+x.days,limit:+x.limit,reminder:x.reminder};
  save();sheet.close();render();return;
 }
 if(f.id==='dashboardPrefs'){
  book.minimal=v.has('minimal');
  book.widgetOrder=[...f.querySelectorAll('[data-widget]')].map(n=>n.dataset.widget);
  book.hiddenPanels=Object.fromEntries(Object.keys(homePanels).map(k=>[k,!v.has(k)]));
  save();sheet.close();go('Home');return;
 }
 if(f.id==='detected')return saveDetected(f,false);
 if(['assign','mcheck'].includes(f.id))return saveMuscleForm(f,x);
 if(['morning','whoop','benchmark'].includes(f.id))return trialSubmit(f.id,x);
 if(f.id==='energyForm'){
   writeDay({energyLog:{kg:x.kg?Number(x.kg):null,complete:x.complete==='on'}});
   render();return;
 }
 if(f.id==='journal'){
   for(const k of Object.keys(fields))if(x[k])x[k]=+x[k];
   writeDay({check:x});go('Home');return;
 }
 if(f.id==='manualSleep'){
   const sleep={start:x.start,end:x.end,awake:+x.awake};
   const {v}=sleepInterval(todayRow().d,sleep);
   if(!(v>0)){el('sleepError').textContent='Check the times and minutes awake. Sleep must be longer than zero.';return;}
   writeDay({sleep});applySleep(todayRow());
 }else if(f.id==='plan'){
   book.goal=Math.round(Number(x.hours)*60);book.wake=x.wake;save();
 }else if(f.id==='workout'){
   const weights=v.getAll('kg'),reps=v.getAll('reps'),rir=v.getAll('rir');
   const kinds=v.getAll('kind');
   const sets=v.getAll('lift').map((lift,i)=>({lift:lift.trim(),kg:+weights[i],reps:+reps[i],rir:rir[i],...(kinds[i]?{kind:kinds[i]}:{})}));
   const saved={...(f.dataset.fitStart?{fitStart:Number(f.dataset.fitStart),fitSport:f.dataset.fitSport||undefined}:{}),type:x.type,time:x.time,mins:+x.mins,effort:+x.effort,km:+x.km||0,sets,skipPerformance:x.skipPerformance==='yes'};
   if(workoutDrafts.duplicate(f,saved))return;
   if(f.dataset.index==='new'&&!data.sample)saved.uid=f.draft.id;
   updateList('workouts',f.dataset.index,saved);
   workoutDrafts.complete(f);
   finishEdit();
   if(f.dataset.index==='new')sessionReceipt(saved);
   return;
 }else if(f.id==='meal'){
   updateList('meals',f.dataset.index,{food:x.food.trim(),...(x.barcode?{barcode:x.barcode}:{}),kcal:+x.kcal,protein:+x.protein,water:+x.water,...(x.carbs?{carbs:+x.carbs}:{}),...(x.fat?{fat:+x.fat}:{})});
 }
 finishEdit();
 if(f.id==='meal'&&tab!=='Nutrition')go('Nutrition');
});
sheet.addEventListener('input',e=>{
 if(e.target.name==='type'&&e.target.form?.id==='workout')toggleSport();
 else if(e.target.closest('#sets')||e.target.name==='skipPerformance')updateVolume();
});
document.addEventListener('click',e=>{
 const muscleButton=e.target.closest('[data-muscle],[data-muscle-tab],[data-assign],[data-auto-lift],[data-split],[data-repeat]');
 if(muscleButton)return muscleClick(muscleButton);
 const b=e.target.closest('button');
 if(!b)return;
 const a=b.dataset;
 if(a.snapshot!==undefined){el('file').click();return;}
 if(a.previewGuide!==undefined){startWelcome(true);return;}
 if(workoutDrafts.click(b))return;
 if(a.combineFoods!==undefined){combineFoods();return;}
 if(gymAction(a))return;
 if(a.hideReceipt!==undefined){b.closest('.receipt').remove();return;}
 if(a.pilot){pilotAction(a.pilot);return;}
 if(widgetAction(a,b))return;
 if(a.diagnostics!==undefined){pulseDiagnostics();return;}
 if(a.customise!==undefined){openLayout();return;}
 if(a.dayrest!==undefined){writeDay({restMode:!current().restMode});render();return;}
 if(a.inspect!==undefined){b.closest('.performance').querySelector('output').textContent=b.getAttribute('aria-label');return;}
 if(a.period||a.measure){
  if(a.period)reportDays=Number(a.period);
  if(a.measure)chartMeasure=a.measure;
  render();el('main').querySelector(a.period?'[data-period][aria-pressed=true]':'[data-measure][aria-pressed=true]').focus({preventScroll:true});return;
 }
 if(a.rest!==undefined){restTimer(b);return;}
 if(a.sport){
   el('workout').elements.type.value=a.sport;
   toggleSport();

   return;
 }

 if(a.point){
   const chart=b.closest('.weekly');
   chart.querySelector('output').textContent=a.point;
   chart.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',String(btn===b)));
   return;
 }
 if(a.effortStep){
   const field=el('workout').elements.effort;
   field.value=clamp(Number(field.value)+Number(a.effortStep),1,10);
   return;
 }
 if(a.restoreRoutine!==undefined){
   const plan=el('workout').reviewPlan;
   if(plan&&![...el('sets').querySelectorAll('input,select')].some(n=>n.value)){
     el('sets').innerHTML=plan.sets.map(setLine).join('');
     el('workout').elements.effort.value='';
     updateVolume();
     el('workout').elements.effort.focus();
   }
   return;
 }
 if(a.coach!==undefined){
   const container=el('sets'),lines=[...container.children];
   const existing=lines.map(div=>({lift:div.querySelector('input').value,rir:div.querySelector('select').value}));
   const pick=predictLift(book,todayRow().d,existing);
   if(!pick)return;
   const empty=lines.find(div=>[...div.querySelectorAll('input,select')].every(n=>!n.value));
   if(empty)empty.remove();
   container.insertAdjacentHTML('beforeend',setLine(pick));
   updateVolume();container.lastElementChild.querySelector('[name=kg]').focus();return;
 }
 if(a.newLift!==undefined){
   el('sets').insertAdjacentHTML('beforeend',setLine());
   el('sets').lastElementChild.querySelector('input').focus();
   updateVolume();return;
 }
 if(a.skiptrial!==undefined&&needsRating(todayRow())){
   writeDay({trial:{skip:true,at:Date.now(),version:REC_VERSION}});render();return;
 }
 if(a.pending!==undefined){
   pos=+a.pending;render();reviewFitbit(+a.review);return;
 }
 if(a.pair!==undefined)return saveDetected(el('detected'),false,false,+a.pair);
 if(a.usePlan!==undefined)return saveDetected(el('detected'),true,true);
 if(a.editFit!==undefined)return saveDetected(el('detected'),true);
 if(a.dismiss!==undefined){sheet.close();return;}
 if(a.set!==undefined){
   const prev=el('sets').lastElementChild.querySelectorAll('input');
   el('sets').insertAdjacentHTML('beforeend',setLine({lift:prev[0].value,kg:prev[1].value,reps:prev[2].value,rir:el('sets').lastElementChild.querySelector('select').value}));
   el('sets').lastElementChild.querySelector('[name=reps]').focus();
   updateVolume();return;
 }
 if(a.remove!==undefined){
   b.closest('.setrow').classList.remove('confirm-set');
   if(el('sets').children.length>1)b.closest('.setrow').remove();
   else b.closest('.setrow').querySelectorAll('input,select').forEach(n=>n.value='');
   updateVolume();return;
 }
 if(a.delete!==undefined){
   if(b.textContent==='Delete entry'){b.textContent='Confirm deletion';return;}
   const f=b.closest('form');
   if(f.id==='manualSleep'){writeDay({sleep:null});applySleep(todayRow());finishEdit();return;}
   if(f.id==='workout')workoutDrafts.deleted(f);
   updateList(f.id==='meal'?'meals':'workouts',f.dataset.index,null);
   if(f.id==='workout')workoutDrafts.complete(f);
   finishEdit();return;
 }
 if(a.erase!==undefined){workoutDrafts.clear();personal=book=blank();save();finishEdit();setData(personalView());return;}
 if(a.tab||a.open||a.pos!=null)sheet.close();
 if(a.tab){if(a.tab==='Friends')resetFriendView();go(a.tab,!!b.closest('nav'));}
 else if(a.back!==undefined){tab=back.pop()||'Home';render();window.scrollTo(0,0);}
 else if(a.open)openTool(a.open);
 else if(a.work!=null){
   if(a.day){
     const i=rows.findIndex(r=>r.d===a.day);
     if(i===-1){show('Outside this snapshot','<p>Switch to Personal to edit older workouts.</p>');return;}
     pos=i;render();
   }
   workout(a.work);
 }else if(a.device!=null){
   reviewFitbit(+a.device);
 }else if(a.meal!=null)meal(a.meal);
 else if(a.move){pos=clamp(pos+Number(a.move),0,rows.length-1);render();}
 else if(a.signal){signal=a.signal;render();}
 else if(a.range){fullDay=!fullDay;render();}
 else if(a.pos!=null){pos=Number(a.pos);go('Home');}
});
modal.querySelector('.close').onclick=()=>modal.close();
el('choose').onclick=()=>el('file').click();
el('personal').onclick=()=>openTool('personal');
el('demo').onclick=()=>{try{if(tempoAccount)localStorage.setItem(modeKey,'sample');else localStorage.removeItem(modeKey);}catch{}setData(samples());modal.close();};
el('file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 try{
   if(file.size>240*1024*1024)throw Error('Try a shorter capture of one or two days.');
   const next=parseSnapshot(JSON.parse(await file.text()));
   globalThis.tempoFit?.pause();setData(next);savePersonalMode();modal.close();globalThis.tempoSync?.imported(file);
 }catch(err){if(!modal.open)modal.showModal();el('error').textContent=err.constructor===Error?err.message:'Cannot read this snapshot. Choose a valid Tempo JSON file.';}
 finally{e.target.value='';}
};
let startPersonal=!!tempoAccount;
try{startPersonal=tempoAccount?localStorage.getItem(modeKey)!=='sample':localStorage.getItem(modeKey)==='personal';}catch{}
setData(startPersonal?personalView():samples());
startWelcome();
function updateNotice(){
 const slot=el('personalNotice');
 if(slot&&!document.hidden&&!sheet.open&&book.preferences?.reminder)slot.innerHTML=personalNotice(todayRow());
}
setInterval(updateNotice,60000);
document.addEventListener('visibilitychange',updateNotice);

const sportGlyphs={
 Running:paths.cardio,
 Cycling:'M8 17a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0m15 0a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M5 17l4-9 5 9H5m9 0 3-9H9M6 5h4m9 12-3-13h4',
 Walking:'M13 5a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3M5 12l3-4 5-1-2 7 4 3 1 5M12 10l4 3h3M10 15l-2 4-4 2',
 Swimming:'M2 17q2-2 5 0t5 0 5 0 5 0M2 21q2-2 5 0t5 0 5 0 5 0M4 14l8-6-4-5-4 2M12 8l3 6m5-5a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 'Other cardio':paths.Health
};
Object.assign(paths,sportGlyphs);
function sportTiles(){
 const recent=[...new Set(Object.keys(book.days).filter(d=>d<=todayRow().d).sort().reverse().flatMap(d=>(entry(d).workouts||[]).map(w=>w.type)))].filter(t=>sports.includes(t)).slice(0,2);
 return '<div class="sport-grid">'+[...new Set([...recent,...sports])].map(t=>button(icon(t,24)+'<span>'+t+'</span>'+(recent.includes(t)?'<i aria-label="Recent">•</i>':''),'data-sport="'+t+'"')).join('')+'</div>';
}
function restLabel(seconds){return Math.floor(seconds/60)+':'+pad(seconds%60);}
function restTimer(b){
 const last=[...el('sets').querySelectorAll('[name=lift]')].reverse().find(x=>x.value.trim())?.value;
 const seconds=book.gym?.rest||(last&&liftTargets(last,book)?.assist.length?120:90);
 const until=Date.now()+seconds*1000;
 if(b.dataset.running){delete b.dataset.running;b.textContent='Rest '+restLabel(seconds);return;}
 b.dataset.running=String(until);
 const tick=()=>{
  if(!b.isConnected||!sheet.open||b.dataset.running!==String(until))return;
  const left=Math.ceil((until-Date.now())/1000);
  if(left<=0){b.textContent='Rest done';delete b.dataset.running;return;}
  b.textContent='Stop '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
  setTimeout(tick,500);
 };
 tick();
}
function sessionReceipt(w){
 tactile(18);
 const work=w.sets.filter(s=>s.rir!=='warmup');
 const muscles=[...new Set(work.map(s=>liftTargets(s.lift,book)).filter(Boolean).map(muscleCaption))];
 const best=new Map();
 for(const set of work){
  const k=set.lift.toLowerCase();
  if(!best.has(k)||set.kg>best.get(k).kg)best.set(k,set);
 }
 const history=Object.keys(book.days).filter(d=>d<todayRow().d).flatMap(d=>(entry(d).workouts||[]).flatMap(x=>x.sets||[]));
 const records=[...best.values()].filter(s=>{
  const past=history.filter(x=>x.rir!=='warmup'&&x.lift.toLowerCase()===s.lift.toLowerCase());
  return past.length&&past.every(x=>x.kg<s.kg);
 });
 const receipt=document.createElement('section');
 receipt.className='card receipt';
 receipt.setAttribute('role','status');
 receipt.innerHTML=`<div class="flex"><b>${data.sample?'Sample · ':''}${esc(w.type)} saved</b>${button(icon('close'),'data-hide-receipt aria-label="Dismiss summary"')}</div>
 <p>${duration(w.mins)} · Effort ${w.effort}/10 · Session load ${num(w.effort*w.mins)}</p>
 ${w.sets.length?`<strong>${num(volume(w))} kg · ${work.length} working sets</strong><p>${esc(muscles.join(' · '))}</p>${records.map(s=>'<p>New heaviest lift · '+esc(s.lift)+' '+num(s.kg)+' kg</p>').join('')}${button('Muscle recovery '+arrow,'data-tab="Muscles"','pill')}`:w.km?num(w.km)+' km':''}`;
 addSummary(receipt,w,records);
 el('main').prepend(receipt);
 window.scrollTo(0,0);
}
let swipeStart;
sheet.addEventListener('touchstart',e=>{
 const row=e.target.closest('.setrow'),touch=e.touches[0];
 swipeStart=row&&e.touches.length===1?{row,x:touch.clientX,y:touch.clientY}:null;
},{passive:true});
sheet.addEventListener('touchend',e=>{
 const t=e.changedTouches[0],start=swipeStart;swipeStart=null;
 if(!start||Math.abs(start.y-t.clientY)>35)return;
 if(start.x-t.clientX>65)start.row.classList.add('confirm-set');
 if(t.clientX-start.x>30)start.row.classList.remove('confirm-set');
},{passive:true});

function reviewQueue(r){
 if(r.d!==day(Date.now()))return '';
 const pending=[];
 rows.forEach((row,i)=>{
   // Today's sessions already have a Review action in the activity feed.
   if(row.d===r.d&&!book.hiddenPanels?.activity)return;
   if(row.d>r.d||Date.parse(r.d)-Date.parse(row.d)>7*86400000)return;
   reconcileSessions(row.d,row,entry(row.d).workouts||[]).pending.forEach(j=>{
     const ex=row.exercise[j];
     if(ex.end<=Date.now())
       pending.push({ex,i,j,date:row.d});
   });
 });
 const latest=pending.sort((a,b)=>b.ex.t-a.ex.t)[0];
 return latest?button(`<small>${pending.length} Fitbit workout${pending.length===1?'':'s'} to review</small><strong>${esc(latest.ex.label)} ${arrow}</strong><span>${shortDate(latest.date)} · ${clock(latest.ex.t)}</span>`,`data-pending="${latest.i}" data-review="${latest.j}"`,'coach-pick pending-review'):'';
}
function workoutAnalysis(ex,log){
 const m=ex.metrics||{},stats=[];
 const add=(name,value,unit,scale=1)=>{if(finite(value))stats.push(item(name,num(value/scale)+unit));};
 add('Active time',m.seconds,' min',60);
 add('Active energy',m.kcal,' kcal');
 add('Average heart rate',m.bpm,' bpm');
 add('Steps',m.steps,'');
 add('Distance',m.distance,' m',1000);
 add('Active zone minutes',m.zone,' min');
 const events=(m.events||[]).map(e=>item(e.type.toLowerCase().replace('_',' '),clock(e.t)));
 const splits=(m.splits||[]).map((s,i)=>item('Split '+(i+1),clock(s.t)+' – '+clock(s.end)+(finite(s.meters)?' · '+num(s.meters/1000)+' m':'')));
 return (stats.length||events.length||splits.length?'<details><summary>Google Health · Workout details</summary>'+stats.join('')+events.join('')+splits.join('')+'</details>':'')+pulsePanel(ex,log);
}
function pulsePanel(ex,log){
 const result=pulseReview(data.streams[HR]?.pts||[],ex.t,ex.end,ex.metrics?.events);
 if(!result)return '<p>Not enough continuous heart-rate data to estimate effort peaks.</p>';
 const {values,peaks,typical}=result;
 const valid=values.filter(finite),min=Math.min(...valid),span=Math.max(1,Math.max(...valid)-min);
 const path=values.map((v,i)=>finite(v)?(finite(values[i-1])?'L':'M')+(i*300/(values.length-1)).toFixed(1)+' '+(54-48*(v-min)/span).toFixed(1):'').join('');
 const lifting=(log?.type||fitSport(ex.label))==='Strength';
 const times=peaks.map(t=>clock(t)).join(' · ');
 return `<details class="pulse-review"><summary>Heart rate · ${peaks.length} possible effort peaks</summary>
 <p>${clock(ex.t)} – ${clock(ex.end)} · ${valid.length} of ${values.length} ten-second intervals</p>
 <svg viewBox="0 0 300 60" aria-hidden="true"><path d="${path}" stroke="#bfaaff" stroke-width="1.6" fill="none"/>${peaks.map(t=>`<circle cx="${(t-ex.t)/10000*300/(values.length-1)}" cy="4" r="2.5" fill="#ffba9b"/>`).join('')}</svg>
 <small>Median ${typical} bpm · Range ${min}–${Math.max(...valid)} bpm</small>
 ${lifting&&peaks.length?'<p>Experimental · '+peaks.length+' possible sets'+(log?.sets?.length?' · '+log.sets.length+' logged':'')+'</p>':''}
 <small>${times||'No clear peaks'}</small>
 <p>Looks for a rise and fall of at least 10 bpm within 30 seconds on each side, one minute apart. Peaks can miss sets or reflect other movement. They never count toward your training log.</p></details>`;
}
function routinePanel(plan){
 if(!plan)return '<p>No previous lifting routine yet. Add your exercises once to start learning.</p>';
 const groups=new Map();
 for(const s of plan.sets){
   if(!groups.has(s.lift))groups.set(s.lift,[]);
   groups.get(s.lift).push(num(s.kg)+' × '+s.reps+(s.rir==='warmup'?' (warm-up)':''));
 }
 return `<div class="routine-review"><small>${plan.predicted?'Likely routine':'Previous routine'} · ${shortDate(plan.date)} · ${esc(plan.evidence)}</small><h2>${esc(plan.name)}</h2>
 ${[...groups].map(([lift,lines])=>`<div><strong>${esc(lift)}</strong><small>kg × reps · ${lines.join(' · ')}</small></div>`).join('')}
 <p>From your log. Fitbit did not measure these lifts. RIR resets to Auto.</p>
 <label class="energy-check"><input type="checkbox" name="repeatExact">I did these exact sets, weights and reps</label></div>`;
}
