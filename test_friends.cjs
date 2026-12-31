'use strict';
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),os=require('node:os');
const {makeServer,diskStore}=require('./friends-server.cjs');
const rules=require('./friends-core.js');
function coreTest(){
 { const legacy=rules.fresh();
 legacy.people.push({id:'owner',name:'Owner'},{id:'friend',name:'Morgan'});
 legacy.edges.push({from:'owner',to:'friend',accepted:true});
 const rename=(id,name)=>rules.change(legacy,id,{action:'renameOwner',name},Date.now());
 assert.throws(()=>rename('friend','Alex'));
 assert.throws(()=>rename('owner','Morgan'));
 rename('owner','Taylor');
 const note=text=>rules.change(legacy,'owner',{action:'note',target:'friend',text},Date.now());
 assert.throws(()=>note('<bad>'));
 note('👏');
 const notes=()=>rules.view(legacy,'friend',Date.now()).friends[0].notes;
 assert.equal(notes()[0].mine,false);
 rules.change(legacy,'owner',{action:'clearNotes',target:'friend'},Date.now());
 assert.deepEqual(notes(),[]);
 assert.equal(rules.view(legacy,'friend',Date.now()).friends[0].name,'Taylor'); }
 const d=rules.fresh(),now=Date.now();
 const apply=(id,action,params={},at=now)=>rules.change(d,id,{action,...params},at,()=>'ONEUSE');
 const people=['ann','bob','cat'];
 people.forEach(id=>apply(id,'create',{name:id}));
 apply('ann','invite');
 assert.throws(()=>apply('bob','request',{code:'ONEUSE'},now+86400001));
 apply('ann','invite');
 apply('bob','request',{code:'ONEUSE'});
 assert.throws(()=>apply('cat','request',{code:'ONEUSE'}));
 assert.throws(()=>apply('bob','accept',{target:'ann'}));
 const packet=Array.from({length:7},(_,i)=>({date:new Date(now-(6-i)*86400000).toISOString().slice(0,10),steps:3000+i}));
 assert.throws(()=>apply('bob','share',{target:'ann',packet}));
 apply('ann','accept',{target:'bob'});
 assert.throws(()=>apply('ann','share',{target:'cat',packet}));
 assert.throws(()=>apply('ann','share',{target:'bob',packet:packet.map(v=>({...v,notes:'private'}))}));
 apply('ann','share',{target:'bob',packet});
 assert.equal(rules.view(d,'cat',now).friends.length,0);
 assert.equal(rules.view(d,'bob',now).friends[0].sent,undefined);
 assert.equal(rules.view(d,'bob',now).friends[0].received.packet.length,7);
 assert.equal(rules.view(d,'bob',now+7*86400000).friends[0].received,undefined);
 apply('ann','share',{target:'bob',packet});
 apply('bob','share',{target:'ann',packet});
 apply('ann','revoke',{target:'bob'});
 assert.equal(d.shares.length,1);assert.equal(d.shares[0].from,'bob');
 // Automatic sharing rules: opt-in, sender-only visibility, strict field allowlist, persistence and cleanup.
 const autoPacket=packet.map(v=>({date:v.date,steps:v.steps}));
 assert.throws(()=>apply('ann','autoSync',{target:'bob',packet:autoPacket}));
 assert.throws(()=>apply('ann','setAuto',{target:'bob',fields:['steps'],packet:packet.map(v=>({...v,volume:100}))}));
 assert.throws(()=>apply('ann','setAuto',{target:'bob',fields:['notes']}));
 apply('ann','setAuto',{target:'bob',fields:['steps'],packet:autoPacket});
 assert.deepEqual(rules.view(d,'ann',now).friends[0].auto.fields,['steps']);
 assert.equal(rules.view(d,'bob',now).friends[0].auto,undefined);
 assert.equal(rules.view(d,'bob',now).friends[0].received.packet[6].steps,3006);
 assert.throws(()=>apply('ann','autoSync',{target:'bob',packet:packet.map(v=>({date:v.date,steps:3100,sleep:420}))}));
 apply('ann','autoSync',{target:'bob',packet:packet.map(v=>({date:v.date,steps:3100}))});
 assert.equal(rules.view(d,'bob',now).friends[0].received.packet[6].steps,3100);
 // Rule survives after a 7-day share expires, and refreshes the window automatically.
 const later=now+8*86400000;
 const laterPacket=Array.from({length:7},(_,i)=>({date:new Date(later-(6-i)*86400000).toISOString().slice(0,10),steps:4000+i}));
 assert.equal(rules.view(d,'bob',later).friends[0].received,undefined);
 assert.deepEqual(rules.view(d,'ann',later).friends[0].auto.fields,['steps']);
 apply('ann','autoSync',{target:'bob',packet:laterPacket},later);
 assert.equal(rules.view(d,'bob',later).friends[0].received.packet[6].steps,4006);
 // Pause stops auto updates while keeping current share until revoke/expiry.
 apply('ann','stopAuto',{target:'bob'},later);
 assert.equal(rules.view(d,'ann',later).friends[0].auto,undefined);
 assert.equal(rules.view(d,'bob',later).friends[0].received.packet[6].steps,4006);
 // Re-enable then revoke removes both rule and share.
 apply('ann','setAuto',{target:'bob',fields:['steps'],packet:laterPacket},later);
 apply('ann','revoke',{target:'bob'},later);
 assert.equal(rules.view(d,'ann',later).friends[0].auto,undefined);
 assert.equal(rules.view(d,'bob',later).friends[0].received,undefined);
 // Legacy state without `autos` property works without crashing.
 const legacy={people:d.people,edges:d.edges,shares:d.shares,codes:d.codes};
 assert.equal(rules.view(legacy,'ann',later).friends[0].auto,undefined);
 // Saved 30-day history: opt-in, strict field allowlist, rolls forward with autoSync, strips unchecked fields, clears cleanly.
 const month=Array.from({length:30},(_,i)=>({date:new Date(later-(29-i)*86400000).toISOString().slice(0,10),steps:2000+i}));
 assert.throws(()=>apply('ann','setAuto',{target:'bob',fields:['steps'],saveHistory:true,packet:laterPacket,history:month.map(v=>({...v,sleep:420}))},later));
 apply('ann','setAuto',{target:'bob',fields:['steps'],saveHistory:true,packet:laterPacket,history:month},later);
 assert.equal(rules.view(d,'bob',later).friends[0].receivedHistory.days.length,30);
 assert.equal(rules.view(d,'ann',later).friends[0].sentHistory.count,30);
 assert.equal(rules.view(d,'bob',later).friends[0].sentHistory,undefined);
 // History stays visible past 7-day share expiry, up to 35 days.
 const day10=later+10*86400000;
 assert.equal(rules.view(d,'bob',day10).friends[0].received,undefined);
 assert.equal(rules.view(d,'bob',day10).friends[0].receivedHistory.days.length,25);
 assert.equal(rules.nextExpiry(d),Date.parse(month[5].date)+35*86400000);
 // Switching fields strips previously saved fields from history immediately.
 const sleepWeek=Array.from({length:7},(_,i)=>({date:new Date(later-(6-i)*86400000).toISOString().slice(0,10),sleep:450}));
 apply('ann','setAuto',{target:'bob',fields:['sleep'],saveHistory:true,packet:sleepWeek},later);
 assert.ok(rules.view(d,'bob',later).friends[0].receivedHistory.days.every(r=>r.steps===undefined&&r.sleep===450));
 // clearHistory removes saved history without removing auto rule or current week.
 apply('ann','clearHistory',{target:'bob'},later);
 assert.equal(rules.view(d,'bob',later).friends[0].receivedHistory,undefined);
 assert.equal(rules.view(d,'ann',later).friends[0].auto.saveHistory,undefined);
 assert.ok(rules.view(d,'bob',later).friends[0].received);
 // Save history again, then disconnect removes everything.
 apply('ann','setAuto',{target:'bob',fields:['steps'],saveHistory:true,packet:laterPacket,history:month},later);
 assert.equal(d.autos.length,1);
 assert.equal(d.histories.length,1);
 apply('ann','disconnect',{target:'bob'},later);
 assert.equal(d.shares.length,0);assert.equal(d.edges.length,0);assert.equal(d.autos.length,0);assert.equal(d.histories.length,0);
 apply('cat','removeProfile',{},later);assert.equal(d.people.length,2);
 console.log('Rules passed: approvals, limited fields, auto-sharing, 30-day history, expiry, revocation, deletion.');
}
async function main(){
 coreTest();
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'tempo-friends-'));
 const join='PILOTTEST',store=diskStore(folder);
 const server=makeServer({store,join});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url='http://127.0.0.1:'+server.address().port+'/';
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
 const errors=[];
 const click=(p,key)=>p.click('[data-social-action="'+key+'"]');
 const openFriends=async p=>p.click('[data-tab="Friends"]');
 const shot=async(p,name)=>{
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name);
   if(process.env.PREVIEW_DIR)await p.screenshot({path:path.join(process.env.PREVIEW_DIR,name+'.png')});
 };
 async function person(name,width){
   const p=await browser.newPage({viewport:{width,height:844}});
   p.setDefaultTimeout(15000);
   p.on('pageerror',e=>errors.push(String(e)));
   await p.goto(url);await openFriends(p);
   if(name==='Taylor'){
     await shot(p,'Friends');
     await p.locator('.friendcard').first().click();await shot(p,'FriendWeek');
     await click(p,'list');
   }
   await click(p,'personal');
   await p.fill('[name=name]',name);await p.fill('[name=join]',join);
   await p.click('form[data-social=create] .primary');
   await p.waitForSelector('.selfbutton');
   return p;
 }
 try{
   const a=await person('Taylor',390),b=await person('Rae',320);
   await click(a,'account');
   await a.setInputFiles('#portraitFile','cloud/tempo-180.png');
   await a.waitForSelector('.selfbutton img');
   await click(a,'inviteMenu');await click(a,'invite');
   const code=await a.locator('.invitevalue').textContent();
   await a.click('[data-dismiss]');
   await click(b,'inviteMenu');await b.fill('[name=code]',code);
   await b.click('form[data-social=request] .primary');
   await b.waitForSelector('.friendrequest');await click(a,'view');await click(a,'accept');
   await a.waitForSelector('.friendcard');
   await click(a,'select');
   await click(a,'cheer');
   await a.getByText('Cheered',{exact:true}).waitFor();
   await click(a,'propose');
   await a.click('form[data-social=challenge] .primary');
   await a.getByText(/Invitation sent/).waitFor();
   await click(b,'view');
   await b.getByText(/Cheered you/).waitFor();
   await b.waitForSelector('.friendcard img');
   await click(b,'select');
   await click(b,'joinChallenge');
   await b.getByText(/In progress/).waitFor();
   assert.equal(await b.locator('.fchart').count(),0);
   await click(a,'view');
   await a.getByText(/In progress/).waitFor();
   await click(a,'endChallenge');
   await a.waitForSelector('[data-social-action=propose]');
   await click(b,'list');
   await click(a,'list');
   await a.click('nav [data-tab=Home]');await a.click('[data-work=new]');
   await a.fill('[name=lift]','Bench press');await a.fill('[name=kg]','80');await a.fill('[name=reps]','8');
   await a.click('#workout .primary');
   // Verify #8: overlapping Fitbit workout counts once; separate Fitbit workout counts too.
   const sharedCheck=await a.evaluate(()=>{
     const d=day(Date.now()),w=entry(d).workouts[0];
     const start=Date.parse(d+'T'+w.time);
     const row=rows.find(x=>x.d===d);
     row.exercise=[
       {t:start+5*minute,end:start+50*minute,d,label:'Weights'}, // overlaps manual 45m workout
       {t:start+4*3600000,end:start+4*3600000+30*minute,d,label:'Run'} // separate 30m workout
     ];
     const wk=weekForSharing()[6];
     row.exercise=[];
     return {sessions:wk.sessions,minutes:wk.minutes,volume:wk.volume,strain:wk.strain};
   });
   assert.equal(sharedCheck.sessions,2);
   assert.equal(sharedCheck.minutes,75);
   assert.equal(sharedCheck.volume,640);
   await openFriends(a);
   await click(a,'select');await click(a,'compose');
   assert.equal(await a.locator('.sharecheck input:checked').count(),0);
   await a.check('[value="volume"]');await a.check('[value="minutes"]');
   await a.click('form[data-social=selectMetrics] .primary');
   await shot(a,'WeekConsent');await click(a,'confirmShare');await a.waitForSelector('[data-social-action=revoke]');
   await click(b,'view');
   await b.locator('.friendcard').filter({hasText:'Updated '}).waitFor();
   assert.match(await b.locator('.friendcard').textContent(),/Updated /);
   await click(b,'select');await b.waitForSelector('.fchart');
   await click(b,'metric');await shot(b,'PilotWeek');
   assert.equal(await b.locator('.fchips button').count(),2);
   const saved=diskStore(folder).load();
   assert.equal(saved.shares.length,1);
   assert.deepEqual(Object.keys(saved.shares[0].packet[6]).sort(),['date','minutes','volume']);
   assert.equal(saved.shares[0].packet[6].volume,640);
   assert(!fs.readFileSync(path.join(folder,'friends.bin')).includes('Taylor'));
   await a.reload();await openFriends(a);await click(a,'select');await click(a,'revoke');
   await a.waitForSelector('[data-social-action=revoke]',{state:'detached'});
   await click(b,'view');await b.waitForSelector('.fchart',{state:'detached'});
   await click(a,'remove');await click(a,'disconnect');await a.waitForSelector('.friendcard',{state:'detached'});
   await click(b,'view');await b.waitForSelector('.friendcard',{state:'detached'});
   await click(a,'account');await click(a,'deletePrompt');await click(a,'removeProfile');
   await a.waitForSelector('form[data-social=create]');
   assert.equal(store.load().people.length,1);
   assert.deepEqual(errors,[]);
   console.log('Separate mobile browser profiles passed: connect, consent, private summaries, reload, revoke, remove, delete.');
 }finally{
   await browser.close();server.close();
   for(const name of ['key.bin','friends.bin'])if(fs.existsSync(path.join(folder,name)))fs.unlinkSync(path.join(folder,name));
   fs.rmdirSync(folder);
 }
}
main().catch(e=>{console.error(e);process.exitCode=1;});
