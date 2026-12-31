'use strict';
// Shared rules for the local sample and the server. A real client receives only its own view.
const circles=(()=>{
 const limits={sessions:100,minutes:1440,volume:10000000,steps:500000,sleep:1440,recovery:100,strain:21};
 const fail=message=>{throw new Error(message);};
 const fresh=()=>({people:[],edges:[],shares:[],codes:[],autos:[],histories:[]});
 const autoList=s=>(s.autos??=[]);
 const historyList=s=>(s.histories??=[]);
 const historyDays=35;
 const peer=(s,id)=>s.people.find(p=>p.id===id);
 const between=(edge,a,b)=>(edge.from===a&&edge.to===b)||(edge.from===b&&edge.to===a);
 function validFields(fields){
   if(!Array.isArray(fields)||!fields.length||fields.length>Object.keys(limits).length)fail('Choose at least one stat.');
   const clean=[...new Set(fields)];
   if(clean.length!==fields.length||clean.some(k=>typeof k!=='string'||!Object.hasOwn(limits,k)))fail('Invalid summary field.');
   return clean;
 }
 function allowedPacket(packet,fields,now){
   const clean=validPacket(packet,now);
   const allowed=new Set(fields);
   if(clean.some(row=>Object.keys(row).some(k=>k!=='date'&&!allowed.has(k))))fail('Unselected summary field.');
   if(!clean.some(x=>Object.keys(x).length>1))fail('Choose a metric with data.');
   return clean;
 }
 function validHistory(packet,fields,now){
   if(!Array.isArray(packet)||!packet.length||packet.length>historyDays)fail('Expected up to '+historyDays+' dated summaries.');
   const allowed=new Set(fields),seen=new Set();
   const rows=packet.map(row=>{
     const stamp=Date.parse(row?.date);
     if(typeof row?.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row.date)||!Number.isFinite(stamp)||
       new Date(stamp).toISOString().slice(0,10)!==row.date||stamp>now+86400000||stamp<now-(historyDays+10)*86400000||
       seen.has(row.date))fail('Use recent, unique summary dates.');
     seen.add(row.date);
     const clean={date:row.date};
     for(const [key,value] of Object.entries(row)){
       if(key==='date')continue;
       if(!allowed.has(key)||!Number.isFinite(value)||value<0||value>limits[key]||
         !Number.isInteger(key==='strain'?value*10:value))fail('Unselected summary field.');
       clean[key]=value;
     }
     return clean;
   }).filter(r=>Object.keys(r).length>1).sort((a,b)=>a.date.localeCompare(b.date));
   if(!rows.length)fail('Choose a metric with data.');
   return rows;
 }
 function mergeHistory(existing,incoming,fields,now){
   const cutoff=now-historyDays*86400000,allowed=new Set(fields),byDate=new Map();
   for(const row of (existing||[])){
     const stamp=Date.parse(row.date);
     if(!Number.isFinite(stamp)||stamp<cutoff)continue;
     const clean={date:row.date};
     for(const [k,v] of Object.entries(row))if(k!=='date'&&allowed.has(k))clean[k]=v;
     if(Object.keys(clean).length>1)byDate.set(row.date,clean);
   }
   for(const row of (incoming||[])){
     const stamp=Date.parse(row.date);
     if(!Number.isFinite(stamp)||stamp<cutoff)continue;
     const clean={date:row.date};
     for(const [k,v] of Object.entries(row))if(k!=='date'&&allowed.has(k))clean[k]=v;
     if(Object.keys(clean).length>1)byDate.set(row.date,clean);
   }
   return [...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date)).slice(-historyDays);
 }
 function validPacket(packet,now){
   if(!Array.isArray(packet)||packet.length!==7)fail('Expected seven dated summaries.');
   let prev;
   return packet.map(row=>{
     const stamp=Date.parse(row?.date);
     if(typeof row?.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(row.date)||!Number.isFinite(stamp)||
       new Date(stamp).toISOString().slice(0,10)!==row.date||stamp>now+86400000||stamp<now-21*86400000||
       (prev!=null&&stamp-prev!==86400000))fail('Use a recent, consecutive week.');
     prev=stamp;
     const clean={date:row.date};
     for(const [key,value] of Object.entries(row)){
       if(key==='date')continue;
       if(!Object.hasOwn(limits,key)||!Number.isFinite(value)||value<0||value>limits[key]||
         !Number.isInteger(key==='strain'?value*10:value))fail('Invalid summary field.');
       clean[key]=value;
     }
     return clean;
   });
 }
 function nextExpiry(s){
   let next=Infinity;
   for(const code of s.codes)next=Math.min(next,code.expires);
   for(const share of s.shares)next=Math.min(next,share.at+7*86400000);
   for(const history of historyList(s)){
     for(const row of history.days)next=Math.min(next,Date.parse(row.date)+historyDays*86400000);
   }
   return next;
 }
 function prune(s,now){
   s.codes=s.codes.filter(x=>x.expires>now);
   s.shares=s.shares.filter(x=>x.at+7*86400000>now);
   const cutoff=now-historyDays*86400000;
   s.histories=historyList(s).map(h=>({...h,days:h.days.filter(d=>Date.parse(d.date)>cutoff)})).filter(h=>h.days.length);
   s.edges=s.edges.filter(e=>peer(s,e.from)&&peer(s,e.to));
 }
 function view(s,id,now){
   prune(s,now);
   const person=peer(s,id);
   if(!person)return null;
   const me={name:person.name,id,photo:person.photo,...(person.pending?{pending:true}:{})};
   const code=s.codes.find(x=>x.owner===id);
   const friends=[],incoming=[],outgoing=[];
   for(const e of s.edges){
     if(e.from!==id&&e.to!==id)continue;
     const other=e.from===id?e.to:e.from;
     const profile=peer(s,other);
     if(profile.pending)continue;
     const f={id:other,name:profile.name};
     if(!e.accepted)(e.to===id?incoming:outgoing).push(f);
     else{
       const received=s.shares.find(x=>x.from===other&&x.to===id);
       const sent=s.shares.find(x=>x.from===id&&x.to===other);
       const auto=autoList(s).find(x=>x.from===id&&x.to===other);
       const receivedHistory=historyList(s).find(x=>x.from===other&&x.to===id);
       const sentHistory=historyList(s).find(x=>x.from===id&&x.to===other);
       friends.push({...f,received,sent,photo:profile.photo,
         notes:(e.notes||[]).map(n=>({mine:n.from===id,text:n.text,at:n.at})),cheer:e.from===id?e.back:e.forward,cheered:e.from===id?e.forward:e.back,
         challenge:e.challenge,
         ...(auto?{auto:{fields:[...auto.fields],at:auto.at,...(auto.saveHistory?{saveHistory:true}:{})}}:{}),
         ...(receivedHistory?{receivedHistory:{at:receivedHistory.at,days:receivedHistory.days}}:{}),
         ...(sentHistory?{sentHistory:{at:sentHistory.at,fields:[...sentHistory.fields],count:sentHistory.days.length}}:{})});
     }
   }
   return {me,code,friends,incoming,outgoing};
 }
 function change(s,id,req,now,newCode){
   prune(s,now);
   const me=peer(s,id),target=req.target;
   const renameOwner=req.action==='renameOwner'&&id==='owner'&&me?.name==='Owner'&&!me.pending;
   if(req.action==='create'||renameOwner){
     const name=typeof req.name==='string'?req.name.trim():'';
     if(!name||name.length>30||/[<>\x00-\x1f]/.test(name))fail('Use a display name of 1–30 characters.');
     if(me&&!me.pending&&!renameOwner)fail('This account already has a Friends profile.');
     if(s.people.some(p=>p.id!==id&&!p.pending&&p.name.normalize('NFKC').toLowerCase()===name.normalize('NFKC').toLowerCase()))fail('Choose a different name for this group.');
     if(me){
       me.name=name;
       delete me.pending;
     }else{
       if(s.people.length>=60)fail('This private group is full.');
       s.people.push({id,name});
     }
     return;
   }
   if(!me)fail('This profile is unavailable. Refresh Friends.');
   if(req.action==='removeProfile'){
     s.people=s.people.filter(p=>p.id!==id);
     s.edges=s.edges.filter(e=>e.from!==id&&e.to!==id);
     s.shares=s.shares.filter(e=>e.from!==id&&e.to!==id);
     s.autos=autoList(s).filter(a=>a.from!==id&&a.to!==id);
     s.histories=historyList(s).filter(h=>h.from!==id&&h.to!==id);
     s.codes=s.codes.filter(e=>e.owner!==id);
     return;
   }
   if(me.pending)fail('Choose your display name first.');
   if(req.action==='photo'){
     if(req.photo===''){delete me.photo;return;}
     if(typeof req.photo!=='string'||req.photo.length>7500||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(req.photo))fail('Choose a smaller photo.');
     me.photo=req.photo;return;
   }
   if(req.action==='invite'||req.action==='invalidate'){
     s.codes=s.codes.filter(c=>c.owner!==id);
     if(req.action==='invite')s.codes.push({owner:id,value:newCode(),expires:now+86400000});
     return;
   }
   if(req.action==='request'){
     const value=String(req.code||'').toUpperCase().replace(/[\s-]/g,'');
     const code=s.codes.find(c=>c.value===value);
     if(!code||code.owner===id)fail('Check the invite code. It may have expired or been used.');
     if(s.edges.some(e=>between(e,id,code.owner)))fail('Already connected or awaiting approval.');
     s.edges.push({from:id,to:code.owner,accepted:false});
     s.codes=s.codes.filter(c=>c!==code);
     return;
   }
   const edge=s.edges.find(e=>between(e,id,target));
   if(!edge)fail('No active connection. Refresh Friends.');
   if(req.action==='disconnect'){
     s.edges=s.edges.filter(e=>e!==edge);
     s.shares=s.shares.filter(e=>!between(e,id,target));
     s.autos=autoList(s).filter(a=>!between(a,id,target));
     s.histories=historyList(s).filter(h=>!between(h,id,target));
     return;
   }
   if(peer(s,target)?.pending)fail('Wait for this member to choose a display name.');
   if(req.action==='accept'&&edge.to===id&&!edge.accepted){edge.accepted=true;return;}
   if(edge.accepted){
     if(req.action==='note'){
       const text=typeof req.text==='string'?req.text.trim():'';
       if(!text||text.length>160||/[<>\x00-\x1f]/.test(text))fail('Write a short message without brackets.');
       edge.notes=[...(edge.notes||[]),{text,from:id,at:now}].slice(-8);
       return;
     }
     if(req.action==='clearNotes'){edge.notes=(edge.notes||[]).filter(n=>n.from!==id);return;}
     if(req.action==='cheer'){
       const key=edge.from===id?'forward':'back';
       if(edge[key])delete edge[key];else edge[key]=now;
       return;
     }
     if(req.action==='challenge'){
       if(edge.challenge)fail('Finish your current challenge first.');
       const caps={sessions:7,steps:350000,minutes:3000};
       if(!Object.hasOwn(caps,req.metric)||typeof req.metric!=='string'||!Number.isInteger(req.goal)||req.goal<1||req.goal>caps[req.metric])fail('Choose a valid weekly goal.');
       edge.challenge={from:id,metric:req.metric,goal:req.goal};return;
     }
     if(req.action==='joinChallenge'){
       const c=edge.challenge;
       if(!c||c.from===id||c.start)fail('No invitation to accept.');
       const start=Date.parse(req.start);
       if(!Number.isFinite(start)||Math.abs(start-now)>36*3600000||new Date(start).toISOString().slice(0,10)!==req.start)fail('Check the date.');
       c.start=req.start;return;
     }
     if(req.action==='endChallenge'){delete edge.challenge;return;}
   }
   if(!edge.accepted||!['share','revoke','setAuto','stopAuto','autoSync','clearHistory'].includes(req.action))fail('Both people must accept first.');
   if(req.action==='clearHistory'){
     s.histories=historyList(s).filter(h=>h.from!==id||h.to!==target);
     s.autos=autoList(s).map(a=>a.from===id&&a.to===target?{from:a.from,to:a.to,fields:a.fields,at:a.at}:a);
     return;
   }
   if(req.action==='stopAuto'){
     s.autos=autoList(s).filter(a=>a.from!==id||a.to!==target);
     return;
   }
   if(req.action==='setAuto'){
     const fields=validFields(req.fields);
     const saveHistory=req.saveHistory===true;
     const packet=req.packet!=null?allowedPacket(req.packet,fields,now):null;
     const histPacket=saveHistory&&req.history!=null?validHistory(req.history,fields,now):null;
     s.autos=autoList(s).filter(a=>a.from!==id||a.to!==target);
     s.autos.push({from:id,to:target,fields,at:now,...(saveHistory?{saveHistory:true}:{})});
     if(packet){
       s.shares=s.shares.filter(e=>e.from!==id||e.to!==target);
       s.shares.push({from:id,to:target,at:now,packet});
     }
     if(saveHistory){
       const existing=historyList(s).find(h=>h.from===id&&h.to===target);
       const days=mergeHistory(existing?.days,histPacket||packet,fields,now);
       s.histories=historyList(s).filter(h=>h.from!==id||h.to!==target);
       if(days.length)s.histories.push({from:id,to:target,fields,at:now,days});
     }else{
       s.histories=historyList(s).filter(h=>h.from!==id||h.to!==target);
     }
     return;
   }
   if(req.action==='autoSync'){
     const rule=autoList(s).find(a=>a.from===id&&a.to===target);
     if(!rule)fail('Automatic sharing is off for this friend.');
     const packet=allowedPacket(req.packet,rule.fields,now);
     s.shares=s.shares.filter(e=>e.from!==id||e.to!==target);
     s.shares.push({from:id,to:target,at:now,packet});
     if(rule.saveHistory){
       const existing=historyList(s).find(h=>h.from===id&&h.to===target);
       const days=mergeHistory(existing?.days,packet,rule.fields,now);
       s.histories=historyList(s).filter(h=>h.from!==id||h.to!==target);
       if(days.length)s.histories.push({from:id,to:target,fields:rule.fields,at:now,days});
     }
     return;
   }
   let packet;
   if(req.action==='share'){
     packet=validPacket(req.packet,now);
     if(!packet.some(x=>Object.keys(x).length>1))fail('Choose a metric with data.');
   }
   if(req.action==='revoke'){
     s.autos=autoList(s).filter(a=>a.from!==id||a.to!==target);
     s.histories=historyList(s).filter(h=>h.from!==id||h.to!==target);
   }
   s.shares=s.shares.filter(e=>e.from!==id||e.to!==target);
   if(packet)s.shares.push({from:id,to:target,at:now,packet});
   if(packet&&req.saveHistory===true){
     const fields=[...new Set(packet.flatMap(r=>Object.keys(r).filter(k=>k!=='date')))];
     const histPacket=req.history!=null?validHistory(req.history,fields,now):packet;
     const existing=historyList(s).find(h=>h.from===id&&h.to===target);
     const days=mergeHistory(existing?.days,histPacket,fields,now);
     s.histories=historyList(s).filter(h=>h.from!==id||h.to!==target);
     if(days.length)s.histories.push({from:id,to:target,fields,at:now,days});
   }else if(packet&&req.saveHistory===false){
     s.histories=historyList(s).filter(h=>h.from!==id||h.to!==target);
   }
 }
 return {fresh,view,change,limits,nextExpiry};
})();
if(typeof module!=='undefined')module.exports=circles;
