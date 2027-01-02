'use strict';
const metricKeys=['heart','energy','steps'];
function metricOrder(){
 return [...new Set([...(book.widgetOrder||[]),...metricKeys])].filter(k=>metricKeys.includes(k));
}
function metricVisible(k){return !(book.hiddenPanels?.[k]??(k==='steps'))}
const latestProbe=new WeakMap();
const pulseAge=t=>{const sec=Math.max(0,Math.floor((Date.now()-t)/1000));return sec<60?sec+'s':sec<3600?Math.floor(sec/60)+'m':Math.floor(sec/3600)+'h'};
function lastPulse(r){
 const p=data.streams[HR]?.pts?.findLast(p=>p.d===r.d&&p.t<=Date.now()&&finite(p.v)&&p.v>0);
 const probe=latestProbe.get(data);
 return probe?.d===r.d&&(!p||probe.t>p.t)?probe:p;
}
function zoneFor(r,p){
 const zones=data.streams['daily-heart-rate-zones']?.pts.find(x=>x.d===r.d)?.zones;
 const z=zones?.find(z=>z&&p&&p.v>=Number(z.minBeatsPerMinute)&&p.v<=Number(z.maxBeatsPerMinute));
 return ['LIGHT','MODERATE','VIGOROUS','PEAK'].includes(z?.heartRateZoneType)?z.heartRateZoneType:'';
}
let workoutStart=0;
function bluetoothDay(r){
 return r.d===day(Date.now())&&!data.sample&&!data.historical&&(data.fitbit||data.manual);
}
function headerPulse(r){
 const stream=liveHeart.state(),today=r.d===day(Date.now());
 const connected=bluetoothDay(r)&&stream.active;
 const point=connected&&stream.point;
 const last=point||lastPulse(r);
 const age=last?(today?pulseAge(last.t)+' ago':clock(last.t)):'No reading';
 return {last,zone:zoneFor(r,last),live:!!point,hint:point?'Live · Bluetooth':age,
  detail:point?point.v+' bpm · Bluetooth':last?last.v+' bpm · '+clock(last.t):'No reading'};
}
function refreshHeart(){
 const r=todayRow();
 if(!r)return;
 if(liveHeart.state().active&&(data.sample||data.historical||!(data.fitbit||data.manual))){
  liveHeart.stop();return;
 }
 const tile=document.querySelector('.metric-heart');
 if(tile){
  const {last,zone,live,hint,detail}=headerPulse(r);
  const label=tile.querySelector('small[data-heart-label]');
  tile.querySelector('[data-heart-value]').textContent=last?num(last.v):'—';
  tile.dataset.zone=zone;
  tile.setAttribute('aria-label','Heart rate '+(last?.v??'Unavailable')+' bpm '+hint);
  label.textContent=hint;
  label.toggleAttribute('data-live',live);
  if(!live&&last&&r.d===day(Date.now()))label.dataset.age=last.t;
  else delete label.dataset.age;
  el('heartDetail').textContent=detail;
  el('heartZone').textContent=zone||'Unavailable';
 }
 if(el('blePanel'))paintBluetooth(r);
}
window.addEventListener('tempo-heart',refreshHeart);
function bluetoothPanel(r){
 if(!bluetoothDay(r))return '';
 if(!liveHeart.state().supported)return '<details><summary>Live Bluetooth heart rate</summary><p>Open this Tempo site in Bluefy on iPhone or Chrome or Edge on Windows. Sign in there, then tap today’s heart rate.</p></details>';
 return '<section id="blePanel"><div class="flex"><strong>Bluetooth heart rate</strong><b id="bleValue"></b></div>'+
  '<p role="status" id="bleState"></p><div id="bleMetrics" hidden></div>'+
  button('Connect Fitbit Air','id="bleConnect"','primary')+
  button('Show all nearby devices','id="bleScan"','pill')+
  '<p>Visible in this tab only. Changing apps or locking your screen disconnects the band. Live readings aren’t saved or shared.</p></section>';
}
function paintBluetooth(r){
 const {active,point,message,points,count}=liveHeart.state();
 const label=point?point.v+' bpm':'—';
 el('bleValue').textContent=label;
 if(el('bleState').textContent!==message)el('bleState').textContent=message;
 const action=el('bleConnect');
 action.textContent=active?'Disconnect Bluetooth':'Connect Fitbit Air';
 action.disabled=!active&&!bluetoothDay(r);
 el('bleScan').hidden=active||!bluetoothDay(r);
 const metrics=el('bleMetrics');
 metrics.hidden=!count;
 if(!count){metrics.textContent='';return;}
 const {median}=gapSummary(points);
 const zone=point&&zoneFor(r,point);
 metrics.textContent=[zone,count+' readings',median!=null?'Median gap '+(median/1000).toFixed(2)+'s':''].filter(Boolean).join(' · ');
}
function todayWidgets(r){
 const {last,zone,live,hint:heartHint,detail}=headerPulse(r),today=r.d===day(Date.now());
 const active=today&&(workoutStart||r.exercise?.find(w=>w.t<=Date.now()&&w.end>Date.now())?.t);
 const values={
  heart:[last?.v,'bpm',heartHint,'data-diagnostics','Recovery'],
  energy:[r.activeKcal,'kcal',r.energyConflict?'Overlap':'Active','data-tab="Nutrition"','Strain'],
  steps:[r.steps,'','Steps','data-tab="Health"','Walking']
 };
 const order=active?['heart','timer']:book.minimal?['heart','energy']:metricOrder().filter(metricVisible);
 const tiles=order.map(k=>{
  if(k==='timer')return button('<strong data-elapsed="'+active+'">'+elapsed(active)+'</strong><small>Workout</small>','data-diagnostics','metricTile');
  const [value,unit,hint,route,symbol]=values[k];
  const display=finite(value)?num(value):'—';
  const attrs=k==='heart'?'data-heart-label '+(live?'data-live':last&&today?'data-age="'+last.t+'"':''):'';
  return button('<strong>'+icon(symbol,16)+(k==='heart'?'<span data-heart-value>'+display+'</span>':display)+' <small>'+unit+'</small></strong><small '+attrs+'>'+hint+'</small>',route+' aria-label="'+homePanels[k]+' '+(value??'Unavailable')+' '+unit+' '+hint+'" data-zone="'+(k==='heart'?zone:'')+'"','metricTile metric-'+k);
 });
 if(!tiles.length)return '';
 const details=(order.includes('heart')?item('Heart rate','<span id="heartDetail">'+detail+'</span>')+
  item('Personal zone','<span id="heartZone">'+(zone||'Unavailable')+'</span>'):'')+
  (order.includes('energy')?item('Active calories',finite(r.activeKcal)?num(r.activeKcal)+' kcal':'Unavailable'):'')+
  (order.includes('steps')?item('Steps',finite(r.steps)?num(r.steps):'Unavailable'):'');
 return '<div class="metricRow"><div class="metricBar">'+tiles.join('')+
  button(icon('down',17),'data-expand-metrics aria-expanded="false" aria-controls="metricDetails" aria-label="Reading details"','metricChevron')+
  '</div><div id="metricDetails" hidden>'+details+
  '<div class="flex">'+button('Diagnostics','data-diagnostics','pill')+button('Customise','data-layout','pill')+'</div></div></div>';
}
function elapsed(t){
 const sec=Math.max(0,Math.floor((Date.now()-t)/1000));
 return Math.floor(sec/60)+':'+pad(sec%60);
}
// Local timing history only. No BPM values, Google payloads or credentials are persisted.
const probeKey=accountKey('tempo.pulseTiming.v1');
function timingReport(events){
 const checks=events.filter(e=>e.kind==='check'),batches=[],intervals=[];
 let previous=null;
 for(const e of events){
  if(e.kind!=='check'){previous=null;continue;}
  if(!e.added||e.baseline)continue;
  const gap=previous?Math.round((e.at-previous)/1000):null;
  if(gap!==null)intervals.push(gap);
  batches.push({...e,gap});previous=e.at;
 }
 const ages=checks.map(e=>e.age).filter(finite);
 return {checks,batches,intervals,ages,total:checks.reduce((a,e)=>a+e.added,0)};
}
function pulseDiagnostics(){
 const source=data,r=todayRow(),today=r.d===day(Date.now());
 const allowed=today&&!!globalThis.tempoFit?.samplePulse&&source.fitbit&&!source.historical&&!source.sample;
 const stamp=t=>clock(t)+':'+pad(new Date(t).getSeconds());
 const span=s=>s==null?'—':Math.floor(s/60)+'m '+pad(Math.floor(s%60))+'s';
 let run=null,storage=true;
 if(!source.sample)try{
  const saved=JSON.parse(localStorage.getItem(probeKey));
  if(saved&&Array.isArray(saved.events)&&[15,30,60].includes(saved.minutes))run=saved;
 }catch{storage=false;}
 show('Live data diagnostics',sampleNote()+bluetoothPanel(r)+
  (today?button(workoutStart?'Stop workout timer':'Start workout timer','data-timer-toggle','pill')+'<p>Timer only. No workout is logged.</p>':'')+
  '<h3>Google Health sync test</h3><div id="probeHead"></div><p id="pulseNote" role="status"></p>'+
  '<div id="probeControls"></div><div id="pulseStats"></div>'+
  '<details id="batchReport"><summary>Sync timeline</summary><div></div></details>'+
  '<p>Checks every 10 seconds while visible. Time away is paused. The first check and checks after gaps establish a baseline. Batches show when Tempo first saw newer readings, not the exact Fitbit sync time.</p>'+
  '<p>Timing results stay in this browser for your account until cleared. Only the latest test is kept.</p>'+
  link('Heart rate history','Health','data-tab="Health"'));
 if(el('blePanel')){
  paintBluetooth(r);
  el('bleScan').onclick=()=>{if(bluetoothDay(r))liveHeart.connect(true);};
  el('bleConnect').onclick=()=>{
   if(liveHeart.state().active)liveHeart.stop();
   else if(bluetoothDay(r))liveHeart.connect();
  };
 }
 const stats=el('pulseStats'),note=el('pulseNote'),controls=el('probeControls'),head=el('probeHead'),timeline=el('batchReport');
 let active=false,away=false,last=0,next=0,busy=false,generation=0,tick,baseline=true;
 const valid=()=>stats.isConnected&&sheet.open&&source===data;
 function persist(){
  if(!run||source.sample)return;
  try{localStorage.setItem(probeKey,JSON.stringify(run));storage=true;}
  catch{storage=false;}
 }
 function buttons(){
  controls.toggleAttribute('data-running',active);
  const clear=button('Clear test','data-delete-probe','pill');
  controls.innerHTML=(active?
   button('Stop test','data-probe','primary')+button('Mark Google Health refresh','data-mark-sync','pill'):
   (allowed?(run&&!run.done?button('Resume test','data-probe','primary'):(!run?
    '<label>Test duration<select id="probeDuration">'+[15,30,60].map(n=>'<option value="'+n+'">'+n+' minutes</option>').join('')+'</select></label>'+
    button('Start test','data-probe','primary'):'')):'<p>Open today with Fitbit connected and synced for a timing test.</p>')+
    (run?clear:''));
 }
 function paint(){
  const p=lastPulse(r),report=timingReport(run?.events||[]),{checks,batches,ages,intervals}=report;
  const response=checks.at(-1);
  head.innerHTML=(run?'<strong>'+(run.done?'Complete':away?'Away':active?'Measuring':'Paused')+' · '+span(run.ms/1000)+' / '+Number(run.minutes)+' min</strong><progress aria-label="Observed time" value="'+Number(run.ms)+'" max="'+run.minutes*60000+'"></progress>':'')+
   (storage?'':'<p role="alert">Storage unavailable. Keep Tempo open or results may be lost.</p>');
  stats.innerHTML=item('Latest pulse',p?p.v+' bpm':'—')+item('Personal zone',zoneFor(r,p)||'—')+
   item('Reading time',p?stamp(p.t):'—')+item('Reading age',p?span((Date.now()-p.t)/1000):'—')+
   item('Last response',response?pulseAge(response.at)+' ago · '+Number(response.ms)+' ms':'—')+
   item('Checks / new samples',checks.length+' / '+report.total)+
   item('Observed batches',batches.length)+item('Median batch interval',span(median(intervals)))+
   item('Fastest / slowest gap',intervals.length?span(Math.min(...intervals))+' / '+span(Math.max(...intervals)):'—')+
   item('Median reading age',span(median(ages)))+item('Freshest at receipt',ages.length?span(Math.min(...ages)):'—')+
   item('Checks within 30s',ages.length?ages.filter(s=>s<=30).length+' / '+ages.length:'—');
  timeline.hidden=!run;
  const labels={away:'Left Tempo',back:'Returned',pause:'Paused',resume:'Resumed',gap:'Interrupted',manual:'Manual refresh marked',error:'Request failed'};
  const entries=(run?.events||[]).filter(e=>e.kind!=='check'||e.added||e.baseline);
  if(timeline.dataset.size!==String(entries.length)){
   timeline.dataset.size=entries.length;
   const byTime=new Map(batches.map(b=>[b.at,b]));
   timeline.querySelector('div').innerHTML=entries.slice().reverse().map(e=>{
    const gap=byTime.get(e.at)?.gap;
    return item(stamp(e.at),e.kind==='check'?(e.baseline?'Baseline · ':'')+'+'+Number(e.added)+' samples'+(gap!=null?' · '+span(gap):''):esc(labels[e.kind]||'Event'));
   }).join('')||'<p>Waiting for the first check.</p>';
  }
 }
 function event(kind){run.events.push({kind,at:Date.now()});baseline=true;persist();}
 function stop(kind,message){
  active=false;away=false;generation++;busy=false;
  if(kind)event(kind);else persist();
  buttons();note.textContent=message;paint();
 }
 async function poll(){
  const id=generation,sent=Date.now();
  busy=true;next=next&&sent-next<2000?next+10000:sent+10000;
  try{
   const pts=await tempoFit.samplePulse();
   if(id!==generation||!active||!valid()||document.hidden)return;
   const at=Date.now(),seen=new Set();
   let newest=run.watermark;
   for(const p of pts){
    if(!finite(p.v)||p.v<=0||p.t>at)continue;
    if(p.t>run.watermark)seen.add(p.t);
    if(p.t>=newest){latestProbe.set(source,p);newest=p.t;}
   }
   run.watermark=newest;
   run.events.push({kind:'check',at,ms:at-sent,added:seen.size,baseline,age:newest?Math.floor((at-newest)/1000):null});
   note.textContent=baseline?'Baseline checked.':seen.size?'New readings received.':'No newer reading yet.';
   baseline=false;persist();paint();
   const bar=document.querySelector('.metricRow');
   if(tab==='Home'&&bar)bar.outerHTML=todayWidgets(r);
  }catch(e){
   if(id===generation)stop('error',e.status===429?'Rate limited. Resume later.':'Check your connection and refresh Fitbit, then resume.');
  }finally{if(id===generation)busy=false;}
 }
 function step(){
  if(!valid()){dispose();return;}
  if(active&&!away&&!document.hidden){
   const now=Date.now(),delta=now-last;last=now;
   if(delta>15000||delta<0){generation++;busy=false;event('gap');next=0;}
   else run.ms=Math.min(run.minutes*60000,run.ms+delta);
   if(run.ms>=run.minutes*60000){run.done=true;stop(null,'Test complete. Clear this result to start another test.');return;}
   if(!busy&&now>=next)poll();
  }
  paint();
 }
 function leave(){
  if(!active||away)return;
  away=true;generation++;busy=false;event('away');
 }
 function visibility(){
  if(document.hidden)return leave();
  if(active&&away&&valid()){
   away=false;last=Date.now();next=0;event('back');step();
  }
 }
 function dispose(){
  if(active)stop('pause','Paused.');
  clearInterval(tick);
  document.removeEventListener('visibilitychange',visibility);
  window.removeEventListener('pagehide',leave);
  window.removeEventListener('pageshow',visibility);
  sheet.removeEventListener('close',dispose);
 }
 controls.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.hasAttribute('data-delete-probe')){
   if(!confirm('Clear this test and its timeline?'))return;
   try{localStorage.removeItem(probeKey);}catch{note.textContent='Unable to clear browser storage.';return;}
   run=null;buttons();paint();note.textContent='';return;
  }
  if(b.hasAttribute('data-mark-sync')){
   event('manual');note.textContent='Refresh marked. The next check starts a new baseline.';paint();return;
  }
  if(active)return stop('pause','Test paused. Resume whenever you are ready.');
  if(!allowed||run?.done)return;
  if(!run)run={minutes:Number(el('probeDuration').value),ms:0,events:[],watermark:lastPulse(r)?.t||0};
  else event('resume');
  active=true;baseline=true;last=Date.now();next=0;persist();buttons();step();
 };
 const timer=sheet.querySelector('[data-timer-toggle]');
 if(timer)timer.onclick=()=>{workoutStart=workoutStart?0:Date.now();sheet.close();go('Home',true);};
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',leave);window.addEventListener('pageshow',visibility);
 sheet.addEventListener('close',dispose);
 buttons();paint();tick=setInterval(step,1000);
}
setInterval(()=>{
 if(document.hidden)return;
 if(liveHeart.state().active&&todayRow()&&(!bluetoothDay(todayRow())||document.querySelector('[data-live]')&&!liveHeart.state().point))refreshHeart();
 document.querySelectorAll('[data-age]').forEach(n=>n.textContent=pulseAge(+n.dataset.age)+' ago');
 document.querySelectorAll('[data-elapsed]').forEach(n=>n.textContent=elapsed(+n.dataset.elapsed));
},1000);
addEventListener('scroll',()=>document.body.classList.toggle('compactTop',scrollY>60),{passive:true});
let hold,suppressTap=false;
document.addEventListener('pointerdown',e=>{
 clearTimeout(hold);suppressTap=false;
 if(e.target.closest('.metricRow,.summary-link,.dial,.dayBrief,.monitors')&&tab==='Home'&&e.button===0)
  hold=setTimeout(()=>{suppressTap=true;tactile(15);openLayout();},600);
});
for(const event of ['pointerup','pointercancel','pointermove'])document.addEventListener(event,()=>clearTimeout(hold));
document.addEventListener('click',e=>{if(suppressTap&&e.isTrusted&&!e.target.closest('dialog')){suppressTap=false;e.preventDefault();e.stopImmediatePropagation();}},true);
function openLayout(){
 const panels=Object.keys(homePanels).filter(k=>!metricKeys.includes(k));
 show('Customise home',sampleNote()+'<form id="dashboardPrefs">'+widgetEditor()+panels.map(k=>
  '<label class="habit">'+homePanels[k]+'<input type="checkbox" name="'+k+'" '+(book.hiddenPanels?.[k]?'':'checked')+'></label>').join('')+submit('Save layout')+'</form>');
}
function widgetEditor(){
 return '<label class="habit">Minimal mode<input type="checkbox" name="minimal" '+(book.minimal?'checked':'')+'></label><p>Show only heart rate, active calories and the three scores.</p><h3>Quick readings</h3><p>Choose what to show. Move a reading to first place to change the order.</p>'+metricOrder().map(k=>
  '<div class="flex" data-widget="'+k+'"><label class="habit">'+homePanels[k]+'<input type="checkbox" name="'+k+'" '+(metricVisible(k)?'checked':'')+'></label>'+
  button('Move first','data-first="'+k+'" aria-label="Move '+homePanels[k]+' first"','pill')+'</div>').join('')+'<h3>Daily sections</h3>';
}
function sessionSuggestions(r){
 if(data.sample||data.manual)return '';
 const sessions=detectSessions(data.streams[HR]?.pts||[],r,book,Date.now());
 return sessions.map(s=>section(s.strength?'Possible strength session':'Possible workout',
  '<strong>'+clock(s.t)+' – '+clock(s.end)+' · '+s.mins+' min</strong><p>Tempo estimate · '+s.high+' minutes at least 25 bpm above your estimated baseline of '+s.floor+' bpm. '+s.similar+' similar workouts by time and duration. Other activity can look similar.</p>'+
  button('Review','data-effort-review="'+s.t+'"','pill')+button('Dismiss','data-ignore-effort="'+s.t+'"','pill'))).join('');
}
function closeReadings(){
 const toggle=document.querySelector('.metricChevron[aria-expanded=true]');
 if(!toggle)return;
 toggle.setAttribute('aria-expanded','false');
 el('metricDetails').hidden=true;
 return toggle;
}
document.addEventListener('click',e=>{
 if(!e.target.closest('.metricChevron'))closeReadings();
},true);
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!document.querySelector('dialog[open]'))closeReadings()?.focus();
});
function widgetAction(a,b){
 if(a.layout!==undefined){openLayout();return true;}
 if(a.expandMetrics!==undefined){
  const panel=el('metricDetails');
  panel.hidden=!panel.hidden;
  b.setAttribute('aria-expanded',String(!panel.hidden));
  tactile();return true;
 }
 if(a.first){
  const row=b.closest('[data-widget]');
  row.parentElement.querySelector('[data-widget]').before(row);b.focus();return true;
 }
 if(!a.effortReview&&!a.ignoreEffort)return false;
 const s=detectSessions(data.streams[HR]?.pts||[],todayRow(),book,Date.now()).find(x=>x.t===Number(a.effortReview||a.ignoreEffort));
 if(!s){render();return true;}
 if(a.ignoreEffort){
  writeDay({ignoredEfforts:[...(current().ignoredEfforts||[]),s.t]});render();
 }else{
  workout('new',{type:s.strength?'Strength':'Other cardio',time:clock(s.t),mins:s.mins,effort:'',sets:[]});
  el('workout').querySelector('.sport-head').insertAdjacentHTML('beforebegin','<p>Tempo estimate · Check activity, time and effort before saving.</p>'+pulsePanel({...s,label:s.strength?'Strength':'Workout'}));
 }
 return true;
}
function recipeTools(){
 const foods=foodLibrary(book);
 if(!foods.length)return '';
 return '<details><summary>Build a meal from saved foods</summary><p>Select one serving of each ingredient. Name the combined serving to reuse it from Saved foods.</p>'+
 foods.map((m,i)=>'<label class="habit"><input type="checkbox" data-ingredient="'+i+'">'+esc(m.food)+' · '+num(m.kcal)+' kcal</label>').join('')+
 button('Combine servings','data-combine-foods','pill')+'<p role="status" id="combined"></p></details>';
}
function combineFoods(){
 const foods=foodLibrary(book),parts=[...document.querySelectorAll('[data-ingredient]:checked')].map(n=>foods[n.dataset.ingredient]);
 if(!parts.length){el('combined').textContent='Choose a serving first.';return;}
 const meal={food:parts.map(m=>m.food).join(' + ').slice(0,70)};
 for(const key of ['kcal','protein','water','carbs','fat']){
  if(parts.every(m=>finite(m[key])))meal[key]=Math.round(parts.reduce((sum,m)=>sum+m[key],0)*10)/10;
 }
 fillServing(meal);
 el('combined').textContent='Review the combined values below. Missing nutrients stay blank.';
}
// Leave the screen edges to system navigation and scrolling controls to the browser.
let dateTouch;
document.addEventListener('touchstart',e=>{
 const t=e.touches[0];
 dateTouch=e.touches.length===1&&t.clientX>32&&t.clientX<innerWidth-32&&
  e.target.closest('main')&&!e.target.closest('button,a,input,select,details,form,canvas,svg')&&
  !e.composedPath().some(n=>n.scrollWidth>n.clientWidth+2&&getComputedStyle(n).overflowX.match(/scroll|auto/))?t:null;
},{passive:true});
document.addEventListener('touchend',e=>{
 const start=dateTouch;dateTouch=null;
 if(!start||e.touches.length||document.querySelector('dialog[open]'))return;
 const t=e.changedTouches[0],dx=t.clientX-start.clientX;
 if(Math.abs(dx)>80&&Math.abs(t.clientY-start.clientY)<32)
  document.querySelector(dx<0?'[data-move="1"]':'[data-move="-1"]')?.click();
},{passive:true});
function friendNotes(f){
 const notes=f.notes||[];
 return section('Notes',notes.map(n=>item(n.mine?'You':esc(f.name),esc(n.text))).join('')+
 socialButton('Send note or emoji','note',f.id)+(notes.some(n=>n.mine)?socialButton('Remove my notes','clearNotes',f.id):''));
}
function monthBoard(friends){
 const end=day(Date.now()),start=dateBefore(end,29);
 const people=[{name:'You',days:summariesForSharing(30)},...friends.map(f=>({name:f.name,days:[...(f.receivedHistory?.days||[]),...(f.received?.packet||[])]}))];
 const result=people.map(p=>{
  const days=[...new Map(p.days.filter(d=>d.date>=start&&d.date<=end).map(d=>[d.date,d])).values()];
  const recent=days.filter(d=>d.date>=dateBefore(end,6)),prior=days.filter(d=>d.date<dateBefore(end,6)&&d.date>=dateBefore(end,13));
  const diff=[recent,prior].every(a=>dailyValues(a,rankBy).length===7)?scoreFor(recent,rankBy)-scoreFor(prior,rankBy):null;
  return {name:p.name,total:scoreFor(days,rankBy),count:dailyValues(days,rankBy).length,diff};
 }).filter(x=>finite(x.total)).sort((a,b)=>b.total-a.total);
 const best=result.filter(x=>x.diff>0).sort((a,b)=>b.diff-a.diff)[0];
 return '<details class="card"><summary>Last 30 days · '+contestLabels[rankBy]+'</summary><p>Totals include available days only. Coverage varies by person.</p>'+
 result.map(x=>item(esc(x.name),num(x.total)+' · '+x.count+'/30 days')).join('')+
 (best?item('Largest weekly increase',esc(best.name)+' +'+num(best.diff))+'<small>Requires two complete weeks.</small>':'')+'</details>';
}
const optionalNumber=(key,label,value,max,step=.1)=>field(key,label,value??'','type="number" inputmode="decimal" min="0" max="'+max+'" step="'+step+'"');
const macroFields={carbs:'Carbs',fat:'Fat'};
function bodyPanel(r,e){
 const g=book.foodGoals||{},ms=current().meals||[];
 const totals=Object.entries({...macroFields,protein:'Protein',water:'Water'}).map(([k,label])=>{
  const unit=k==='water'?' ml':' g',known=ms.filter(m=>finite(m[k]));
  return item(label,(known.length?num(known.reduce((a,m)=>a+m[k],0)):'—')+(g[k]?' / '+num(g[k]):'')+unit+(known.length<ms.length?' · partial':''));
 }).join('');
 const points=Object.keys(book.days).filter(d=>d<=r.d&&finite(entry(d).energyLog?.kg)&&entry(d).energyLog.kg>0).sort().slice(-12).map(d=>[d,entry(d).energyLog.kg]);
 const max=Math.max(1,...points.map(p=>p[1]));
 const trend=points.map(([d,v])=>item(shortDate(d),'<meter aria-label="Weight in kg" value="'+v+'" max="'+max+'"></meter> '+num(v)+' kg')).reverse().join('');
 const balance=e.daily&&current().energyLog?.complete?num(mealTotal('kcal')-e.daily)+' kcal':'—';
 return section('Nutrition targets',totals+item('Intake minus estimated burn',balance)+
 '<details><summary>My daily goals</summary><form id="foodGoals">'+
 ['protein','carbs','fat','water'].map(k=>optionalNumber(k,k==='water'?'Water (ml)':k+' (g)',g[k],10000)).join('')+
 optionalNumber('weight','Target weight (kg)',g.weight,600)+submit('Save goals')+'</form></details>')+
 section('Body measurements',item('Weight goal',g.weight?num(g.weight)+' kg':'—')+
 '<details><summary>Latest weigh-ins</summary>'+(trend||'<p>Add a weight in your daily check-in.</p>')+'</details>'+
 '<form id="measurements">'+['waist','hips','chest'].map(k=>optionalNumber(k,k+' (cm)',current().measurements?.[k],400)).join('')+submit('Save measurements')+'</form>');
}
function addSummary(receipt,w,records){
 if(records.length)receipt.classList.add('recordWin');
 receipt.insertAdjacentHTML('beforeend',button('Share summary','data-share-result','pill'));
 receipt.querySelector('[data-share-result]').onclick=()=>{
  const text=(data.sample?'Sample · ':'')+'Tempo · '+w.type+' · '+w.mins+' min'+records.map(s=>' · New best '+s.lift+' '+s.kg+' kg').join('');
  show('Workout summary','<p>'+esc(text)+'</p>'+(navigator.share?button('Choose recipient','data-native-share','pill'):'<small>Select and copy this summary to share.</small>'));
  sheet.querySelector('[data-native-share]')?.addEventListener('click',()=>navigator.share({text}).catch(()=>{}));
 };
}
function personalUpdates(){
 const notes=(data.sample?null:friendState||autoSnapshot)?.friends||[];
 return section('Updates',personalNotice(todayRow())+'<div id="workNotice">'+workoutDrafts.banner()+'</div>'+
 notes.filter(f=>f.notes?.at(-1)?.mine===false||f.cheer).map(f=>link(esc(f.name),'Friends','data-tab="Friends"',f.notes?.at(-1)?.mine===false?'Friend note':'Cheer')).join('')+
 '<small>Updates appear when you open Tempo and refresh Friends.</small>');
}
