'use strict';
const onlineFriends=document.documentElement.dataset.friends==='online';
const friendsPilot=onlineFriends||document.documentElement.dataset.friends==='pilot';
const sharingFields={
 sessions:['Workouts','sessions'],minutes:['Training time','min'],volume:['Strength volume','kg'],
 steps:['Steps','steps'],sleep:['Sleep','min',true],recovery:['Recovery','pts',true],strain:['Strain','pts',true]
};
const shareKeys=Object.keys(sharingFields);
let friendState,friendId='',friendError='',socialBusy=false,friendEpoch=0,friendMetric='sessions',friendRange='7d',sandboxFriends;
let autoSnapshot,autoProfile=null,autoCheckedAt=0,autoBusy=false,autoAuthStop=false,autoTimer,autoPendingReason='';
const autoMemoKey=()=>tempoAccount?accountKey('tempo.autoShare.v1'):'';
function readAutoMemo(){try{return JSON.parse(localStorage.getItem(autoMemoKey())||'{}')||{};}catch{return {};}}
function writeAutoMemo(memo){try{localStorage.setItem(autoMemoKey(),JSON.stringify(memo));}catch{}}
function rememberAutoSig(target,fields,packet){
 if(!onlineFriends||!tempoAccount||data.sample)return;
 const memo=readAutoMemo();
 memo[target]=JSON.stringify({fields,packet});
 writeAutoMemo(memo);
}
function cacheFriendSnapshot(next){
 if(!onlineFriends||data.sample)return;
 autoSnapshot=next;autoProfile=!!next;autoCheckedAt=Date.now();
}
function resetFriendView(){
 friendState=undefined;friendId='';friendError='';friendRange='7d';weekDraft=null;friendEpoch++;
}
function dateBefore(date,i){
 const x=new Date(date+'T12:00:00');x.setDate(x.getDate()-i);return day(x);
}
function sampleFriends(){
 const db=circles.fresh(),now=Date.now();
 for(const [id,name] of [['me','You'],['max','Max'],['sofia','Sofia'],['sam','Sam'],['kai','Kai']])db.people.push({id,name});
 db.edges.push({from:'me',to:'max',accepted:true},{from:'sofia',to:'me',accepted:true},{from:'sam',to:'me',accepted:false});
 db.codes.push({owner:'kai',value:'TEMPOTEST',expires:now+86400000});
 const dates=Array.from({length:7},(_,i)=>dateBefore(day(now),6-i));
 db.shares.push({from:'max',to:'me',at:now,packet:dates.map((date,i)=>({date,sessions:[1,1,0,1,0,1,1][i],
   minutes:[35,55,0,62,0,48,58][i],volume:[4800,5920,0,7300,0,6300,7870][i],
   steps:[7600,9800,6300,11400,7450,8800,12120][i],strain:[7,12,0,15,0,11,14][i]}))},
   {from:'sofia',to:'me',at:now,packet:dates.map((date,i)=>({date,sessions:[0,1,1,0,1,1,0][i],
   steps:[10530,9000,11400,14900,15050,13600,15800][i],recovery:[56,82,68,49,63,76,88][i],sleep:[430,477,444,398,465,487,511][i]}))});
 return db;
}
function manualInterval(date,w){
 const start=Date.parse(date+'T'+w.time);
 if(!finite(start)||!finite(w.mins)||w.mins<=0)return null;
 return [start,start+w.mins*minute];
}
function matchesFitbit(date,ex,w){
 if(w.fitStart!=null)return w.fitStart===ex.t;
 const interval=manualInterval(date,w);
 if(!interval)return false;
 const [start,end]=interval;
 const overlap=Math.min(end,ex.end)-Math.max(start,ex.t);
 return overlap>0&&overlap>=.5*Math.min(end-start,ex.end-ex.t);
}
function unmatchedFitbitWorkouts(date,row,manual){
 const list=(row?.exercise||[]).filter(ex=>finite(ex.t)&&finite(ex.end)&&ex.end>ex.t);
 if(!list.length)return [];
 return list.filter(ex=>!manual.some(w=>matchesFitbit(date,ex,w)))
   .map(ex=>({mins:Math.max(1,Math.round((ex.end-ex.t)/minute)),label:ex.label,t:ex.t,end:ex.end}));
}
function summaryForDate(date){
 const r=rows.find(x=>x.d===date),log=entry(date);
 const workouts=log.workouts||[],extra=unmatchedFitbitWorkouts(date,r,workouts),record={date};
 if(workouts.length||extra.length){
   record.sessions=workouts.length+extra.length;
   record.minutes=workouts.reduce((a,w)=>a+w.mins,0)+extra.reduce((a,w)=>a+w.mins,0);
 }
 if(workouts.length){
   record.volume=Math.round(workouts.reduce((a,w)=>a+volume(w),0));
   record.strain=loadScore(date).score;
 }
 if(finite(r?.steps))record.steps=r.steps;
 if(finite(r?.minutes))record.sleep=Math.round(r.minutes);
 const rec=log.trial?.pair?.score??(r&&!needsRating(r)?recovery(r).score:null);
 if(finite(rec))record.recovery=rec;
 return record;
}
function summariesForSharing(count=7){
 const today=day(Date.now());
 return Array.from({length:count},(_,i)=>summaryForDate(dateBefore(today,count-1-i)));
}
const weekForSharing=()=>summariesForSharing(7);
function onlySelected(packet,keys){
 return packet.map(row=>Object.fromEntries([['date',row.date],...keys.filter(k=>shareKeys.includes(k)&&finite(row[k])).map(k=>[k,row[k]])]));
}
const sharedKeys=packet=>shareKeys.filter(k=>packet.some(d=>finite(d[k])));
const otherFriend=()=>friendState?.friends.find(f=>f.id===friendId);
const initials=name=>esc(name.split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase());
const avatar=f=>`<span class="portrait">${initials(f.name)}</span>`;
const socialButton=(label,act,target='',cls='pill')=>button(label,`data-social-action="${act}" data-target="${esc(target)}"`,cls);
const socialLink=(label,act,target)=>socialButton('<span>'+label+'</span>'+arrow,act,target,'listrow');
const socialAlert=msg=>`<p class="social-error" role="alert">${esc(msg)}</p>`;
const weekRange=packet=>shortDate(packet[0].date)+' – '+shortDate(packet[packet.length-1].date);
function updatedLabel(at){
 const d=day(at),today=day(Date.now());
 if(d===today)return 'Updated '+clock(at);
 if(d===dateBefore(today,1))return 'Updated yesterday';
 return 'Updated '+shortDate(d);
}
const metricValue=(k,n)=>k==='sleep'?duration(Math.round(n)):num(n);
const dailyValues=(packet,k)=>packet.map(x=>x[k]).filter(finite);
function weekStat(packet,k){
 const values=dailyValues(packet,k),sum=values.reduce((a,b)=>a+b,0);
 return metricValue(k,sharingFields[k][2]?sum/values.length:sum);
}
function weekTiles(packet){
 return `<div class="fstats">${sharedKeys(packet).slice(0,3).map(k=>`<div><b>${weekStat(packet,k)}</b><small>${sharingFields[k][2]?'Avg ':''}${({sessions:'Workouts',minutes:'Minutes',volume:'Kg lifted'})[k]||sharingFields[k][0]}</small></div>`).join('')}</div>`;
}
function friendCard(f){
 const packet=f.received?.packet;
 const hist=f.receivedHistory;
 const subtitle=packet?weekRange(packet)+' · '+updatedLabel(f.received.at):hist?.days?.length?'30-day history · '+updatedLabel(hist.at):'No shared week yet';
 const preview=packet||hist?.days?.slice(-7);
 return socialButton(`<span class="flex">${avatar(f)}<span class="fwho"><b>${esc(f.name)}</b><small>${subtitle}</small></span>${arrow}</span>
 ${preview?weekTiles(preview):''}`,'select',f.id,'card friendcard');
}
function socialForm(action,inside){
 return `<form data-social="${action}">${inside}<p class="social-error" role="alert"></p></form>`;
}
function friendsPage(){
 if(!friendsPilot&&!data.sample)return section('Private sharing','<p>You opened the offline app. Run <b>npm run friends</b> on your PC and open the address it prints to connect separate browser profiles. Your existing log stays here.</p><p>Switch to Sample to explore Friends with fictional profiles.</p>'+socialButton('View sample friends','sample','','primary'));
 if(friendState===undefined){
   if(data.sample){
     sandboxFriends??=sampleFriends();
     friendState=circles.view(sandboxFriends,'me',Date.now());
   }else if(!friendError&&!socialBusy)queueMicrotask(()=>friendsRequest('view'));
 }
 if(friendError&&friendState===undefined)return socialAlert(friendError)+socialButton('Retry','view');
 if(friendState===undefined)return '<p>Loading your group…</p>';
 if(!friendState)return section(onlineFriends?'Private group':'Private pilot',socialForm('create',`<h2>Create a Friends profile</h2>
 <p>Use a nickname. The group owner and people you connect with can see it. Sharing is off until you choose specific stats and a recipient.</p>
 ${field('name','Display name','','required maxlength="30" autocomplete="off"')}
 ${onlineFriends?'<p>Use your private sign-in key on another device to access this profile. Account sync is separate from sharing. The group administrator controls storage.</p>':field('join','Group code from the host','','required maxlength="25" autocomplete="off"')}
 ${onlineFriends?'':'<p>This browser holds the key to your profile. Use your own browser profile. Clearing cookies loses access. The server operator controls the group storage. Pilot testing only. Use test data.</p>'}
 <button class="primary">Create profile</button>`));
 const state=friendState,f=otherFriend();
 const status=data.sample?`<div class="socialdemo">Sample · Fictional friends only${friendsPilot?socialButton(onlineFriends?'My friends':'Open pilot','personal','','') :''}</div>`:'';
 const heading=status+(friendError?socialAlert(friendError):'');
 if(state.me.pending)return heading+socialForm('create','<h2>Choose your display name</h2><p>You joined through the group invite. Your profile is already connected to the owner and existing group members. Sharing stays off until you choose stats.</p><label>Display name<input name="name" maxlength="30" required autocomplete="off"></label><button class="primary">Save name</button>');
 if(f)return heading+friendDetail(f);
 const request=(p,incoming)=>`<div class="friendrequest">${avatar(p)}<b>${esc(p.name)}</b>
 ${incoming?socialButton('Accept','accept',p.id):''}${socialButton(incoming?'Decline':'Cancel','disconnect',p.id,'ftext')}</div>`;
 return heading+`<div class="flex friendtoolbar">${socialButton(avatar(state.me)+'<span>'+esc(state.me.name)+'</span>','account','','selfbutton')}
 ${socialButton(icon('add',17)+' Add friend','inviteMenu')}</div>`+
 (state.incoming.length?section('Requests',state.incoming.map(f=>request(f,true)).join('')):'')+
 (state.outgoing.length?section('Awaiting approval',state.outgoing.map(f=>request(f,false)).join('')):'')+
 `<div class="flex"><h3>Shared weeks · ${state.friends.length} friends</h3>${socialButton('Refresh','view','','ftext')}</div>`+
 (state.friends.map(friendCard).join('')||'<section class="card"><h2>Start your group</h2><p>Create an invite or enter a friend’s code. You both choose what to share after approval.</p></section>')+
 `<p class="hint">${state.friends.some(x=>x.auto)?'Auto-sharing updates when you open or use Tempo. Only selected fields are sent.':'Only shared days count. Choose a friend to share once or turn on automatic sharing.'}</p>`;
}
function weekChart(packet){
 const keys=sharedKeys(packet),k=keys.includes(friendMetric)?friendMetric:keys[0];
 const [label,unit,average]=sharingFields[k],values=dailyValues(packet,k),max=Math.max(1,...values);
 return `<div class="fchips">${keys.map(x=>socialButton(sharingFields[x][0],'metric',x,k===x?'active':'')).join('')}</div>
 <div class="big">${weekStat(packet,k)} <small>${k==='sleep'?'':unit} · ${average?'average':'total'}</small></div>
 <div class="fchart">${packet.map(v=>`<div><small>${finite(v[k])?metricValue(k,v[k]):'—'}</small>
 <div><i style="height:${finite(v[k])?Math.max(2,100*v[k]/max):0}%"></i></div><small>${v.date.slice(-2)}</small></div>`).join('')}</div>
 <p>${label} · ${values.length} of 7 dates reported. A dash means no shared reading.</p>`;
}
function monthChart(days){
 const today=day(Date.now()),byDate=new Map(days.map(r=>[r.date,r]));
 const list=Array.from({length:30},(_,i)=>{const date=dateBefore(today,29-i);return byDate.get(date)||{date};});
 const keys=sharedKeys(days),k=keys.includes(friendMetric)?friendMetric:keys[0];
 const [label,unit,average]=sharingFields[k],values=dailyValues(list,k),max=Math.max(1,...values);
 return `<div class="fchips">${keys.map(x=>socialButton(sharingFields[x][0],'metric',x,k===x?'active':'')).join('')}</div>
 <div class="big">${weekStat(list,k)} <small>${k==='sleep'?'':unit} · ${average?'average':'total'}</small></div>
 <div class="fchart fchart-30">${list.map(v=>`<div title="${shortDate(v.date)}: ${finite(v[k])?metricValue(k,v[k]):'—'}"><div><i style="height:${finite(v[k])?Math.max(3,100*v[k]/max):0}%"></i></div></div>`).join('')}</div>
 <div class="faxis"><small>${shortDate(list[0].date)}</small><small>${shortDate(list[29].date)}</small></div>
 <p>${label} · ${values.length} of 30 dates reported. Empty bars mean no shared reading.</p>`;
}
function friendDetail(f){
 const packet=f.received?.packet;
 const hist=f.receivedHistory;
 const showMonth=!!hist?.days?.length&&(friendRange==='30d'||!packet);
 const sent=f.sent?.packet;
 const auto=f.auto;
 const labels=list=>list.map(k=>sharingFields[k][0]).join(', ');
 const histLine=f.sentHistory?`<p>Saved history · ${f.sentHistory.count} day${f.sentHistory.count===1?'':'s'} (up to 35 kept · ${esc(labels(f.sentHistory.fields))})</p>${socialLink('Clear saved history','clearHistory',f.id)}`:'';
 const sharingBody=auto?
   `<p><span class="fauto">Auto-sharing</span> ${esc(labels(auto.fields))}</p>`+
   (sent?`<p>${weekRange(sent)} · ${updatedLabel(f.sent.at)}</p>`:'<p>No active week yet. Updates automatically when you have data.</p>')+
   histLine+
   socialLink('Change fields','compose',f.id)+
   socialLink('Pause auto-sharing','stopAuto',f.id)+
   socialLink('Stop sharing','revoke',f.id):
   sent?`<p>${weekRange(sent)} · ${esc(labels(sharedKeys(sent)))}</p>${histLine}${socialLink('Review or turn on auto-share','compose',f.id)}${socialLink('Stop sharing','revoke',f.id)}`:
   histLine?histLine+socialLink('Share my week','compose',f.id):'<p>Nothing shared. A connection on its own gives no access to your stats.</p>'+socialLink('Share my week','compose',f.id);
 const rangeToggle=packet&&hist?.days?.length?`<div class="frange">${socialButton('7 days','range','7d',!showMonth?'active':'')}${socialButton('30 days','range','30d',showMonth?'active':'')}</div>`:'';
 const headDate=showMonth?weekRange(hist.days)+' · '+updatedLabel(hist.at):packet?weekRange(packet)+' · '+updatedLabel(f.received.at):'No shared stats yet';
 const body=showMonth?rangeToggle+monthChart(hist.days)+'<small>'+updatedLabel(hist.at)+' · keeps up to 35 days</small>':
   packet?rangeToggle+weekChart(packet)+'<small>'+updatedLabel(f.received.at)+' · expires '+shortDate(day(f.received.at+7*86400000))+'</small>':
   '<p>Each person chooses when and what to share.</p>';
 return socialButton(icon('left',16)+' All friends','list','','ftext')+
 `<section class="card"><div class="flex">${avatar(f)}<div class="fwho"><h2>${esc(f.name)}</h2><small>${headDate}</small></div>${socialButton('Refresh','view','','ftext')}</div>
 ${body}</section>`+
 section('What you share',sharingBody)+
 socialButton('Remove friend','remove',f.id,'danger');
}
function inviteMenu(){
 const code=friendState.code;
 show('Add a friend',`<p>${tempoAccount==='owner'&&!data.sample?'For someone new to Tempo, use More → Manage group first. ':''}Exchange a one-use code privately. The person who created the invite must approve the connection. Check the name before accepting.</p>
 ${code?`<div class="invitevalue">${esc(code.value)}</div><p>Valid until ${shortDate(day(code.expires))} at ${clock(code.expires)}.</p><div class="flex">${socialButton('Copy code','copy')}${socialButton('Cancel invite','invalidate')}</div>`:socialButton('Create invite code','invite','','primary')}
 <h3>Use a friend’s invite</h3>
 ${data.sample?'<p>Demo only. Enter <b>TEMPOTEST</b> once to request Kai. Sample codes cannot connect devices.</p>':''}
 ${socialForm('request',field('code','Friend code','','maxlength="32" required autocomplete="off"')+'<p>Sending a request reveals your display name to the inviter.</p><button class="primary">Send request</button>')}`);
}
let weekDraft;
function composeWeek(){
 const f=otherFriend();
 const existing=f.auto?.fields||[];
 const hadHistory=!!(f.auto?.saveHistory||f.sentHistory);
 weekDraft={id:f.id,name:f.name,packet:weekForSharing(),month:summariesForSharing(30),auto:!!f.auto,saveHistory:hadHistory};
 const options=sharedKeys(weekDraft.packet);
 const choices=[...new Set([...options,...existing])].filter(k=>shareKeys.includes(k));
 show('Share with '+esc(f.name),`<p>${weekRange(weekDraft.packet)}. Choose individual stats for this friend. Only available stats are listed unless already selected.</p>
 ${choices.length?socialForm('selectMetrics',choices.map(k=>`<label class="sharecheck"><input type="checkbox" name="metric" value="${k}"${existing.includes(k)?' checked':''}>${sharingFields[k][0]}<small>${options.includes(k)?weekStat(weekDraft.packet,k)+' '+(k==='sleep'?'':sharingFields[k][1]):'No data yet'}</small></label>`).join('')+
 `<label class="shareauto"><input type="checkbox" name="auto" value="yes"${f.auto?' checked':''}>Keep updating automatically when I open Tempo</label>`+
 `<label class="shareauto"><input type="checkbox" name="saveHistory" value="yes"${hadHistory?' checked':''}>Save 30-day history for this friend (keeps up to 35 days)</label>`+
 '<button class="primary">Preview week</button>'):'<p>No readings this week. Log an activity or import your own snapshot first.</p>'}
 <p>Workouts and training time include Fitbit exercises (matching manual logs count once). Volume uses logged sets. Strain includes confirmed workouts. Missing days stay blank.</p>`);
}
function previewWeek(keys,auto=false,saveHistory=false){
 const packet=onlySelected(weekDraft.packet,keys);
 const history=saveHistory?onlySelected(weekDraft.month,keys).filter(x=>Object.keys(x).length>1):null;
 weekDraft.selected=packet;weekDraft.history=history;weekDraft.keys=keys;weekDraft.auto=auto;weekDraft.saveHistory=saveHistory;
 const hasData=packet.some(x=>Object.keys(x).length>1);
 const fieldList=keys.map(k=>sharingFields[k][0]).join(', ');
 const historyNote=saveHistory?` Up to 35 days of daily summaries for <b>${esc(fieldList)}</b> will be saved for this friend (${history.length} day${history.length===1?'':'s'} ready now).`:'';
 const intro=auto?
   `<p><b>${esc(weekDraft.name)}</b> will see these dated values now, and Tempo will automatically refresh <b>${esc(fieldList)}</b> when you open or update Tempo while signed in.${historyNote}</p>`:
   `<p><b>${esc(weekDraft.name)}</b> will see these dated values for seven days. This replaces anything you shared with them earlier.${historyNote}</p>`;
 const label=auto?(otherFriend()?.auto?'Update auto-share for ':'Turn on auto-share with '):'Share with ';
 show(auto?'Review automatic sharing':'Review before sharing',intro+
 keys.map(k=>`<h3>${sharingFields[k][0]} · ${sharingFields[k][1]}</h3><div class="fpreview">${packet.map(x=>`<span>${shortDate(x.date)}<b>${finite(x[k])?num(x[k]):'—'}</b></span>`).join('')}</div>`).join('')+
 `<p>${data.sample?'This is a local simulation.':'These summaries go to your group server for this friend. The server operator controls storage.'} ${auto?'You can pause automatic updates or stop sharing at any time. ':''}${saveHistory?'You can clear saved history (up to 35 days kept) anytime. ':''}No raw readings, routes or journal entries are included. Copies already saved by another person cannot be recalled.</p>`+
 (hasData||auto?socialButton(label+esc(weekDraft.name),'confirmShare',weekDraft.id,'primary'):'')+socialButton('Change selection','compose',weekDraft.id,'skiptrial'));
}
async function friendsRequest(action,params={}){
 if(socialBusy||tab!=='Friends')return;
 const epoch=friendEpoch;
 socialBusy=true;friendError='';
 const req={action,...params};
 try{
   let next;
   if(data.sample){
     if(action!=='view')circles.change(sandboxFriends,'me',req,Date.now(),()=> 'SAMPLE'+Math.floor(Math.random()*10000));
     next=circles.view(sandboxFriends,'me',Date.now());
   }else{
     if(!friendsPilot)throw Error('Start the private pilot first.');
     const res=await fetch('/friends',{method:'POST',credentials:'same-origin',cache:'no-store',
       headers:{'Content-Type':'application/json','X-Tempo':'friends',...(onlineFriends?{'X-Tempo-Account':tempoAccount}:{})},body:JSON.stringify(req),signal:AbortSignal.timeout(10000)});
     if(onlineFriends&&(res.redirected||!res.headers.get('content-type')?.includes('application/json')||res.status===401))throw Error('Reload to sign in again.');
     const result=await res.json();
     if(!res.ok)throw Error(result.error||'Refresh and retry.');
     next=result.snapshot;
   }
   if(epoch!==friendEpoch||tab!=='Friends')return false;
   cacheFriendSnapshot(next);
   friendState=next;weekDraft=null;
   if(!friendState?.friends.some(x=>x.id===friendId))friendId='';
   sheet.close();render();
   if(action==='invite'||action==='invalidate')inviteMenu();
   return true;
 }catch(e){
   if(onlineFriends&&e.name==='TypeError')e=new Error('Check your connection and reload to sign in again.');
   if(epoch!==friendEpoch)return;
   if(sheet.open){
     let p=sheet.querySelector('.social-error');
     if(!p){p=document.createElement('p');p.className='social-error';sheet.append(p);}
     p.textContent=e.message;p.scrollIntoView({block:'nearest'});
   }else{friendError=e.message;render();}
 }finally{
   socialBusy=false;
   if(epoch!==friendEpoch&&tab==='Friends'&&friendState===undefined)render();
 }
}
document.addEventListener('submit',e=>{
 const form=e.target;
 if(!form.dataset.social)return;
 e.preventDefault();
 const values=new FormData(form);
 if(form.dataset.social==='selectMetrics'){
   const keys=values.getAll('metric');
   const auto=values.get('auto')==='yes';
   const saveHistory=values.get('saveHistory')==='yes';
   if(!keys.length){form.querySelector('.social-error').textContent='Choose at least one stat.';return;}
   previewWeek(keys,auto,saveHistory);
 }else friendsRequest(form.dataset.social,Object.fromEntries(values));
});
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-social-action]');
 if(!b||socialBusy||tab!=='Friends')return;
 const a=b.dataset.socialAction,id=b.dataset.target;
 if(a==='sample'){el('demo').click();go('Friends',true);return;}
 if(a==='personal'){openTool('personal');go('Friends',true);return;}
 if(a==='inviteMenu'){inviteMenu();return;}
 if(a==='select'||a==='list'){friendId=id;friendMetric='sessions';friendRange='7d';render();window.scrollTo(0,0);return;}
 if(a==='metric'){friendMetric=id;render();return;}
 if(a==='range'){friendRange=id;render();return;}
 if(a==='account'){
   show('Friends profile',`<h2>${esc(friendState.me.name)}</h2><p>${data.sample?'This fictional profile resets on reload.':(onlineFriends?'Use your private sign-in key to return to this profile.':'This profile belongs to this browser.')+' The group server stores your nickname, connections, invites and explicitly shared summaries. Deleting this profile removes those records, including both directions of sharing. Your local log is separate.'}</p>${data.sample?'':socialButton('Delete Friends profile','deletePrompt','','danger')}`);
   return;
 }
 if(a==='deletePrompt'){
   show('Delete this profile?',socialButton('Delete profile and shares','removeProfile','','danger'));return;
 }
 if(a==='copy'){
   try{await navigator.clipboard.writeText(friendState.code.value);b.textContent='Copied';}
   catch{b.textContent='Select code above';}
   return;
 }
 if(a==='remove'){
   show('Remove '+esc(otherFriend().name)+'?',`<p>Both shared weeks will be removed. To reconnect, exchange another invitation.</p>${socialButton('Remove friend','disconnect',id,'danger')}`);return;
 }
 if(a==='compose'){composeWeek();return;}
 if(a==='confirmShare'){
   if(id===weekDraft?.id&&id===otherFriend()?.id){
     const {auto,keys,selected,saveHistory,history}=weekDraft;
     const histPayload=saveHistory?{saveHistory:true,...(history?.length?{history}:{})}:{saveHistory:false};
     if(auto){
       const hasData=selected.some(x=>Object.keys(x).length>1);
       const ok=await friendsRequest('setAuto',{target:id,fields:keys,...histPayload,...(hasData?{packet:selected}:{})});
       if(ok&&hasData)rememberAutoSig(id,keys,selected);
     }else await friendsRequest('share',{target:id,packet:selected,...histPayload});
   }
   return;
 }
 await friendsRequest(a,{target:id});
});
globalThis.tempoAutoShare=(()=>{
 async function postFriends(req){
   const res=await fetch('/friends',{method:'POST',credentials:'same-origin',cache:'no-store',
     headers:{'Content-Type':'application/json','X-Tempo':'friends','X-Tempo-Account':tempoAccount},
     body:JSON.stringify(req),signal:AbortSignal.timeout(10000)});
   if(res.status===401||res.redirected){autoAuthStop=true;return undefined;}
   if(!res.ok)return undefined;
   const result=await res.json();
   return result.snapshot;
 }
 async function run(reason=''){
   if(!onlineFriends||!tempoAccount||!data||data.sample||autoBusy||autoAuthStop||document.hidden)return;
   if(autoProfile===false&&reason!=='open'&&Date.now()-autoCheckedAt<900000)return;
   autoBusy=true;
   try{
     if(autoSnapshot===undefined||Date.now()-autoCheckedAt>=(reason==='reopen'?30000:900000)){
       const snap=await postFriends({action:'view'});
       if(autoAuthStop)return;
       if(snap!==undefined){
         autoSnapshot=snap;autoProfile=!!snap;autoCheckedAt=Date.now();
       }
     }
     const enabled=(autoSnapshot?.friends||[]).filter(f=>f.auto);
     if(!enabled.length)return;
     const waitingForFitbit=!data.fitbit&&globalThis.tempoFit?.isSyncing?.();
     const week=weekForSharing();
     const memo=readAutoMemo();
     let memoDirty=false;
     for(const f of enabled){
       if(waitingForFitbit&&f.auto.fields.some(k=>k==='steps'||k==='sleep'))continue;
       const packet=onlySelected(week,f.auto.fields);
       if(!packet.some(r=>Object.keys(r).length>1))continue;
       const localKey=JSON.stringify({fields:f.auto.fields,packet});
       const prevLocal=memo[f.id];
       const sig=JSON.stringify(packet);
       const stale=!f.sent||Date.now()-f.sent.at>=6*86400000;
       // Prevent another device with unchanged/older local data from overwriting a fresher share.
       if(!stale&&reason!=='edit'&&(!prevLocal||prevLocal===localKey)){
         if(!prevLocal){memo[f.id]=localKey;memoDirty=true;}
         continue;
       }
       if(!stale&&JSON.stringify(f.sent.packet)===sig){
         if(prevLocal!==localKey){memo[f.id]=localKey;memoDirty=true;}
         continue;
       }
       const next=await postFriends({action:'autoSync',target:f.id,packet});
       if(autoAuthStop)return;
       if(next){
         memo[f.id]=localKey;memoDirty=true;
         autoSnapshot=next;autoCheckedAt=Date.now();
         if(tab==='Friends'&&!sheet.open&&!socialBusy){friendState=next;render();}
       }
     }
     if(memoDirty)writeAutoMemo(memo);
   }catch{}
   finally{autoBusy=false;}
 }
 function schedule(reason=''){
   if(!onlineFriends||!tempoAccount||!data||data.sample||autoAuthStop)return;
   // Never let a focus/visibility event downgrade a queued local edit reason.
   if(reason==='edit'||autoPendingReason!=='edit')autoPendingReason=reason||autoPendingReason;
   clearTimeout(autoTimer);
   const nextReason=autoPendingReason;
   autoTimer=setTimeout(()=>{autoPendingReason='';run(nextReason);},nextReason==='open'?1500:2500);
 }
 if(onlineFriends){
   const reopen=()=>{if(!document.hidden)schedule('reopen');};
   document.addEventListener('visibilitychange',reopen);
   addEventListener('pageshow',e=>{if(e.persisted)reopen();});
   addEventListener('online',reopen);
   addEventListener('focus',()=>{if(!document.hidden)schedule('open');});
   addEventListener('load',()=>{if(!document.hidden)schedule('open');},{once:true});
 }
 return {schedule,run};
})();
