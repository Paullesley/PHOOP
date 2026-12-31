'use strict';
// Persist only explicitly enabled Fitbit daily summaries. Never feed archived
// readings into the current recovery trial, automatic sharing or raw plots.
function collectHistory(log,history,source){
 if(!log.keepHistory||!source.fitbit||source.sample||!finite(source.captured))return false;
 const archive={...log.archive},today=day(source.captured);
 for(const r of history){
  if(r.d>today||r.conflict)continue;
  const summary={...archive[r.d]};
  const values={steps:r.steps,pulse:r[RHR],hrv:r[NIGHT],sleep:r.sleep?.main===true&&!r.sleep.manual?r.minutes:null};
  for(const [key,value] of Object.entries(values))if(finite(value)&&value>=0)summary[key]=value;
  if(Object.keys(summary).length)archive[r.d]=summary;
 }
 const next=Object.fromEntries(Object.keys(archive).sort().slice(-730).map(d=>[d,archive[d]]));
 if(JSON.stringify(next)===JSON.stringify(log.archive||{}))return false;
 log.archive=next;return true;
}
function coveragePage(r){
 const dates=Object.keys(book.archive||{}).sort(),days=performanceDays(book,rows,r.d).filter(x=>x.age<30);
 const count=k=>days.filter(x=>finite(x[k])).length+' / 30';
 const action=book.keepHistory?'Pause saving':'Save daily summaries';
 return section('Last 30 days',item('Current source',data.sample?'Sample':data.manual?'Manual':data.fitbit?'Fitbit':'Imported')+
 (globalThis.tempoFit&&!data.sample?'<div class="pair"><span>Fitbit</span><strong data-fit-status>Checking…</strong></div>':'')+
 (data.fitbit?item('Unavailable streams',Object.keys(data.errors||{}).length):'')+
 item('Snapshot',data.captured?esc(new Date(data.captured).toLocaleString()):'—')+
 item('Sleep',count('sleep'))+item('Steps',count('steps'))+item('Resting heart rate',count('pulse'))+item('Nightly HRV',count('hrv'))+
 '<p>Days with readings in the 30 days ending on the selected date. Includes available archived values. A recorded day may be incomplete.</p>')+
 section('Personal archive',item('Daily summaries',dates.length+' / 730')+(dates.length?'<p>'+dates[0]+' to '+dates.at(-1)+'</p>':'')+
 '<p>Keep up to 730 dates of Fitbit sleep minutes, steps, resting heart rate and HRV in your personal log for Reports. This includes earlier windows you load. Missing readings keep the last available value. Account sync, if enabled, includes this archive in your encrypted log. No raw traces or new Friends sharing.</p>'+
 (data.sample?'<p>Switch to personal mode to enable history.</p>':button(action,'data-pilot="history"','primary')+(dates.length?button('Clear archive','data-pilot="clear"','danger'):''))+
 '<p>Refresh runs while Tempo is open. Disconnecting Fitbit leaves your saved archive intact.</p>')+
 section('Personal testing',link('Accuracy and benchmarks','chart','data-tab="Validation"'));
}
function personalSetup(){
 const p=book.preferences||{};
 const select=(label,key,options)=>'<label>'+label+'<select name="'+key+'">'+options.map(x=>'<option '+(x===p[key]?'selected':'')+'>'+x+'</option>').join('')+'</select></label>';
 show('Your plan',sampleNote()+'<form id="memberPlan">'+field('nickname','First name (private)',p.nickname||'','maxlength="32"')+
 select('Training focus','focus',['Consistency','Strength','Muscle growth'])+
 qty('days','Training days per week',p.days||3,7,1)+qty('limit','Session time in minutes',p.limit||45,180,15)+
 field('reminder','Daily check-in reminder (optional)',p.reminder||'','type="time"')+
 '<p>Reminders appear on Home while Tempo is open. You can also add a recurring reminder to your calendar.</p>'+submit('Save preferences')+'</form>');
}
function welcomeView(){
 const p=book.preferences;
 const title=p?.nickname?'Your plan, '+esc(p.nickname):p?'Your weekly plan':'Make Tempo yours';
 const intro=p?esc(p.focus)+' · '+p.days+' days a week · '+p.limit+' min per session':'Choose a training goal and tell Tempo how much time you have. You can start without a tracker.';
 const from=data.sample?'Sample · Changes reset on reload':data.fitbit?'Fitbit · Personal log':'Personal log';
 return `<section class="card setupIntro"><small>${tempoMark}${from}</small><h2>${title}</h2><p>${intro}</p>
 ${button(p?'Edit preferences':'Set your goals','data-pilot="setup"','pill')}</section>`+
 section('Your routine',link('Sleep goal','Sleep','data-open="plan"',duration(book.goal))+
 link('Plan a workout','Strength','data-tab="Programme"')+link('Customise home','Home','data-customise')+
 (p?.reminder?link('Calendar reminder','clock','data-pilot="calendar"',esc(p.reminder)):'') )+
 section('Your data',(tempoAccount?link(data.fitbit?'Fitbit settings':'Connect Fitbit','Health','data-fit="open"'):'')+
 link('Data','chart','data-tab="Coverage"')+
 (data.sample?link('Use personal log','Journal','data-open="personal"'):'')+
 '<p>Daily archiving is optional. You choose which summaries to share with friends.</p>');
}
function personalNotice(r){
 if(data.sample||r.d!==day(Date.now()))return '';
 const p=book.preferences;
 if(!p)return '';
 return p.reminder&&clock(Date.now())>=p.reminder&&!current().check?
  link('Daily check-in due','Journal','data-tab="Journal"',esc(p.reminder)):'';
}
function exportReminder(){
 const time=book.preferences.reminder.replace(':','')+'00';
 const date=day(Date.now()).replaceAll('-','');
 const stamp=new Date().toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z');
 const file=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tempo//Check in//EN','BEGIN:VEVENT','UID:'+crypto.randomUUID()+'@tempo','DTSTAMP:'+stamp,'DTSTART:'+date+'T'+time,'DURATION:PT5M','RRULE:FREQ=DAILY','SUMMARY:Tempo check-in','BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M','DESCRIPTION:Tempo check-in','END:VALARM','END:VEVENT','END:VCALENDAR',''].join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([file],{type:'text/calendar'}));a.download='tempo-check-in.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
}
function liftTrends(log,date){
 const lifts=new Map();
 for(const d of Object.keys(log.days).filter(d=>d<date&&Date.parse(date)-Date.parse(d)<=90*86400000).sort()){
  for(const w of log.days[d].workouts||[]){
   if(w.skipPerformance||w.type!=='Strength')continue;
   for(const s of w.sets||[]){
    if(s.rir==='warmup'||!s.lift||!(s.kg>0&&s.reps>0))continue;
    const key=normalLift(s.lift)+' × '+s.reps;
    if(!lifts.has(key))lifts.set(key,new Map());
    const days=lifts.get(key);days.set(d,Math.max(days.get(d)||0,s.kg));
   }
  }
 }
 return [...lifts].filter(([,days])=>days.size>=4).map(([key,days])=>{
  const recent=[...days.values()].slice(-4),delta=recent[3]-recent[0];
  return {key,delta,recent,flat:recent.every(v=>v===recent[0])};
 });
}
function buildProgramme(log,date){
 const at=date===day(Date.now())?Date.now():Date.parse(date+'T00:00:00'),routine=routineFor(log,date,at);
 if(!routine||log.days[date]?.restMode)return null;
 const p=log.preferences||{},limit=p.limit||45,focus=p.focus||'Consistency';
 const groups=muscleReport(log,at-1).groups,held=new Set(),sets=[];
 const blocks=new Map();
 for(const s of routine.sets.filter(s=>s.rir!=='warmup')){
  if(!blocks.has(s.lift))blocks.set(s.lift,[]);
  blocks.get(s.lift).push(s);
 }
 const rank=block=>Math.min(...block.map(s=>focus==='Strength'?s.reps:Math.abs(s.reps-10)));
 const ordered=[...blocks.values()].sort((a,b)=>focus==='Consistency'?0:rank(a)-rank(b)).flat();
 for(const s of ordered){
  const primary=liftTargets(s.lift,log)?.primary||[];
  if(primary.some(k=>finite(groups[k]?.score)&&groups[k].score<40)){held.add(s.lift);continue;}
  if(sets.length<Math.floor((limit-5)/(focus==='Strength'?5:4)))sets.push(s);
 }
 return {...routine,sets,held:[...held],limit,focus};
}
function programme(r){
 const plan=buildProgramme(book,r.d),trends=liftTrends(book,r.d),p=book.preferences||{};
 const active=periodStats(performanceDays(book,rows,r.d),7).active;
 const overview=item('Active days · last 7',active+' / '+(p.days||3))+link('Training preferences','Strength','data-pilot="setup"');
 let body=current().restMode?'<p>Rest mode is on. Your plan is paused.</p>':'<p>Log a strength session with working sets first.</p>';
 if(plan){
  const list=new Map();
  for(const s of plan.sets){const key=s.lift+' · '+s.reps+' reps · '+s.kg+' kg';list.set(key,(list.get(key)||0)+1);}
  body='<h2>'+esc(plan.name)+'</h2><p>'+esc(plan.focus)+' · '+plan.limit+' min budget · Based on '+shortDate(plan.date)+'</p>'+
   [...list].map(([k,n])=>item(esc(k),n+'×')).join('')+
   (plan.held.length?'<p>Held back for low estimated muscle recovery: '+plan.held.map(esc).join(', ')+'.</p>':'')+
   programmeIdeas(plan,r)+'<p>Draft based on earlier working weights. Unmapped muscles have no recovery check. Review the weights, warm-up and actual time before logging.</p>'+
   (r.d!==day(Date.now())?'<p>Historical preview. Select today to start a workout.</p>':plan.sets.length?button('Review in workout log','data-pilot="draft"','primary'):'<p>No eligible working sets.</p>');
 }
 return section('Training week',overview)+section('Suggested session · Beta',body)+gymTools(r)+section('Four-session trends',
 '<p>Best working weight at the same reps across the last four logged dates in 90 days. Deloads excluded. A flat trend is a possible plateau.</p>'+
 (trends.map(t=>item(esc(t.key),t.flat?'Flat · '+t.recent[0]+' kg':(t.delta>0?'+':'')+num(t.delta)+' kg')+'<p>'+t.recent.map(num).join(' → ')+' kg</p>').join('')||'<p>Repeat the same lift and reps on four dates to compare.</p>'));
}
function discoveries(r){
 const days=performanceDays(book,rows,r.d).filter(x=>x.age<90),results=[];
 for(const [key,name] of Object.entries(habits))for(const [metric,label,unit] of [['sleep','sleep',' min'],['energy','energy',' / 5'],['recovery','recovery',' pts']]){
  const v=habitOutcome(days,key,metric);
  if(v.diff==null||Math.abs(v.diff)<.1)continue;
  results.push({count:Math.min(v.yes,v.no),html:item(esc(name)+' · '+label,(v.diff>0?'+':'')+num(v.diff)+unit)+
   '<p>'+v.yes+' yes and '+v.no+' no days</p>'});
 }
 return section('Personal patterns · 90 days',results.length?
  '<p>Next-day differences after Yes versus No, ordered by sample coverage. Associations can be coincidental.</p>'+results.sort((a,b)=>b.count-a.count).slice(0,3).map(x=>x.html).join(''):
  '<p>Log a habit and the following day’s sleep, energy or recovery at least five times each for Yes and No.</p>');
}
function sleepValidation(list){
 const matches=list.map(t=>({...t,quality:book.days[t.d].trial.pair.sleepS1})).filter(t=>finite(t.quality)&&finite(t.rating));
 const ready=matches.length>=10&&new Set(matches.map(t=>t.rating)).size>1;
 const fmt=key=>ready?num(agreement(matches,'rating',key))+'%':'—';
 return section('Sleep S1 · Personal test',item('Matched mornings',matches.length)+item('Sleep score agreement',fmt('quality'))+
 item('Duration agreement',fmt('minutes'))+'<p>Which better ranks your morning recovery ratings? Both use the same mornings and the first eligible estimates. Requires ten varied ratings. This cannot validate sleep stages or clinical accuracy.</p>');
}
function sharedUpdates(friends){
 const updates=friends.flatMap(f=>thisWeek(circleRows(f)).map(x=>({x,f})))
  .filter(({x})=>x.sessions>0||x.minutes>0||x.steps>0).sort((a,b)=>b.x.date.localeCompare(a.x.date)).slice(0,12);
 return updates.length?'<details class="card sharedUpdates"><summary>Recent shared activity</summary>'+
  updates.map(({x,f})=>item(esc(f.name)+' · '+shortDate(x.date),[x.sessions>0?num(x.sessions)+(x.sessions===1?' session':' sessions'):'',x.minutes>0?duration(x.minutes):'',x.steps>0?num(x.steps)+' steps':''].filter(Boolean).join(' · '))).join('')+
  '<p>Only visible summaries from the last seven days.</p></details>':'';
}
function foodLibrary(log){
 const foods=new Map();
 for(const d of Object.keys(log.days).sort().reverse())for(const m of [...(log.days[d].meals||[])].reverse()){
  const key=m.barcode||m.food.trim().toLowerCase();
  if(!foods.has(key))foods.set(key,m);
 }
 return [...foods.values()];
}
function foodTools(m){
 const foods=foodLibrary(book);
 return '<details class="foodTools"><summary>Saved foods & barcode</summary><label>Recent servings<select id="savedFoods"><option value="">Choose a food</option>'+
 foods.map((f,i)=>'<option value="'+i+'">'+esc(f.food)+' · '+num(f.kcal)+' kcal</option>').join('')+'</select></label>'+
 field('barcode','UPC or EAN (optional)',m.barcode||'','inputmode="numeric" maxlength="13" pattern="[0-9]{12,13}"')+
 button('Look up in my foods','data-pilot="lookup"','pill')+
 '<label>Scan a clear, horizontal barcode photo<input id="barcodePhoto" type="file" accept="image/*" capture="environment"></label><p id="foodResult" role="status">Photos stay on this device. For a new code enter one serving from the label, then save the meal.</p></details>';
}
function fillServing(m){
 const f=el('meal');
 for(const key of ['food','kcal','protein','water','barcode','carbs','fat'])f.elements[key].value=m[key]??'';
 el('foodResult').textContent='Serving loaded. Check the portion before saving.';
}
function lookupFood(){
 const code=el('meal').elements.barcode.value.trim();
 const found=foodLibrary(book).find(m=>code&&m.barcode===code);
 if(found)fillServing(found);
 else el('foodResult').textContent='No saved match. Check the code and enter the nutrition label.';
}
// EAN-13 and UPC-A share the same 95-module symbol. Decode horizontal scanlines locally.
function decodeRetail(bits){
 const left=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
 const right=left.map(s=>s.replace(/[01]/g,b=>b==='0'?'1':'0'));
 const even=right.map(s=>[...s].reverse().join(''));
 const parity=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
 if(bits.length!==95||!bits.startsWith('101')||bits.slice(45,50)!=='01010'||!bits.endsWith('101'))return '';
 let digits='',pattern='';
 for(let i=0;i<6;i++){
  const b=bits.slice(3+i*7,10+i*7);
  pattern+=left.includes(b)?'L':'G';
  digits+=Math.max(left.indexOf(b),even.indexOf(b));
 }
 for(let i=0;i<6;i++)digits+=right.indexOf(bits.slice(50+i*7,57+i*7));
 const code=parity.indexOf(pattern)+digits;
 if(!/^\d{13}$/.test(code)||[...code].reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0)%10)return '';
 return code.startsWith('0')?code.slice(1):code;
}
async function photoCode(file){
 if(!file||file.size>15000000)return '';
 const img=await createImageBitmap(file);
 const canvas=document.createElement('canvas');
 canvas.width=Math.min(img.width,1800);canvas.height=240;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 ctx.drawImage(img,0,0,canvas.width,240);img.close();
 for(let y=36;y<210;y+=6){
  const pixels=ctx.getImageData(0,y,canvas.width,1).data;
  const gray=Array.from({length:canvas.width},(_,i)=>pixels[i*4+1]);
  const threshold=(Math.min(...gray)+Math.max(...gray))/2;
  const edges=[];
  for(let i=1;i<gray.length;i++)if((gray[i]<threshold)!==(gray[i-1]<threshold))edges.push(i);
  for(let j=0;j+59<edges.length;j++){
   const a=edges[j],width=edges[j+59]-a;
   if(width<95||gray[a]>=threshold)continue;
   const bits=Array.from({length:95},(_,k)=>gray[Math.floor(a+(k+.5)*width/95)]<threshold?'1':'0').join('');
   const code=decodeRetail(bits)||decodeRetail([...bits].reverse().join(''));
   if(code)return code;
  }
 }
 return '';
}
document.addEventListener('change',async e=>{
 if(e.target.id==='savedFoods'&&e.target.value!=='')fillServing(foodLibrary(book)[Number(e.target.value)]);
 if(e.target.id!=='barcodePhoto')return;
 const input=e.target,code=await photoCode(input.files[0]).catch(()=>'');
 if(!input.isConnected)return;
 if(!code){el('foodResult').textContent='Could not read this photo. Enter the barcode manually.';return;}
 el('meal').elements.barcode.value=code;lookupFood();
});
function pilotAction(action){
 if(action==='setup')personalSetup();
 if(action==='calendar')exportReminder();
 if(action==='lookup')lookupFood();
 if(action==='draft'){
  if(todayRow().d!==day(Date.now()))return;
  const plan=buildProgramme(book,todayRow().d);
  if(!plan?.sets.length)return;
  workout('new',{type:'Strength',mins:plan.limit,time:clock(Date.now()),effort:'',sets:plan.sets});
 }
 if(action==='history'&&!data.sample){
  book.keepHistory=!book.keepHistory;
  if(data.fitbit)collectHistory(book,rows,data);
  save();render();
 }
 if(action==='clear')show('Clear daily summaries?', '<p>Stops archiving and removes saved daily summaries from this log, including synced copies on the next successful sync. Workouts and snapshots stay separate.</p>'+button('Clear daily summaries','data-pilot="confirmClear"','danger'));
 if(action==='confirmClear'&&!data.sample){book.keepHistory=false;delete book.archive;save();sheet.close();render();}
}

// Start once after an invitation is redeemed. Only the step number survives OAuth.
function startWelcome(preview=false){
 const key='tempo.welcome.'+tempoAccount;
 let step=0;
 if(!preview){
   if(!tempoAccount||data.sample)return;
   try{step=Number(sessionStorage.getItem(key))}catch{return}
   if(![1,2,3].includes(step))return;
   if(new URLSearchParams(location.search).get('fitbit')==='linked')step=3;
 }else step=1;
 const guide=document.createElement('dialog');
 guide.id='guide';guide.setAttribute('aria-labelledby','guideTitle');
 document.body.append(guide);
 function remember(n){
   if(!preview)try{if(n)sessionStorage.setItem(key,String(n));else sessionStorage.removeItem(key)}catch{}
 }
 function finish(share=false){
   remember(0);guide.close();guide.remove();
   if(share)go('Friends',true);
 }
 function draw(n){
   step=n;remember(n);
   const titles=['','What should friends call you?','Connect your Fitbit','Choose what to share'];
   const body=n===1?`<p>Your group will see this nickname. Your health data stays private.</p>
    <form id="nicknameStep">${field('name','Nickname','','required maxlength="30" autocomplete="nickname" placeholder="Your nickname"')}
    <p role="alert"></p>${submit('Continue')}</form>`:
    n===2?`<p>Bring in sleep, heart rate and workouts through Google Health. You can also log workouts by hand.</p>
    ${preview?button('Preview next step','data-next','primary'):button('Connect Fitbit','data-fit="open"','primary')}`:
    `<p>Sharing is off. To share, pick a friend, then choose <b>Share my week</b>. You’ll review the exact numbers before sending anything.</p>
    <p>If you skipped your nickname, add it in Friends first.</p>
    ${button('Keep my data private','data-private','primary')}${button(preview?'Finish preview':'Choose a friend','data-circle','guide-link')}`;
   guide.innerHTML=`<div class="steps" aria-hidden="true">${[1,2,3].map(i=>'<i class="'+(i<=n?'on':'')+'"></i>').join('')}</div>
     <small>${preview?'Preview · Nothing is saved':'Welcome to Tempo'} · ${n} of 3</small>
     <h2 id="guideTitle" tabindex="-1">${titles[n]}</h2>${body}
     ${button(n===3?'Skip':'Skip for now','data-next','guide-link')}`;
   if(!guide.open)guide.showModal();
   guide.querySelector('h2').focus({preventScroll:true});guide.scrollTop=0;
 }
 guide.addEventListener('submit',async e=>{
   e.preventDefault();e.stopPropagation();const form=e.target;
   const name=form.elements.name.value.trim();
   if(!name){form.querySelector('[role=alert]').textContent='Enter a nickname or skip this step.';return;}
   if(preview)return draw(2);
   guide.querySelectorAll('button').forEach(b=>b.disabled=true);
   try{
     await circleRequest({action:'create',name});
     if(guide.open)draw(2);
   }catch(err){
     form.querySelector('[role=alert]').textContent=err.message||'Could not save. Try again or skip.';
     guide.querySelectorAll('button').forEach(b=>b.disabled=false);
   }
 });
 guide.addEventListener('click',e=>{
   const b=e.target.closest('button');if(!b)return;
   if(b.hasAttribute('data-next'))step===3?finish():draw(step+1);
   if(b.hasAttribute('data-private'))finish();
   if(b.hasAttribute('data-circle'))finish(!preview);
 });
 guide.addEventListener('cancel',e=>{e.preventDefault();finish()});
 draw(step);
}
