// Synthetic UI smoke test. Optionally set TEST_URL to a local preview server.
const {chromium}=require('playwright'),assert=require('node:assert/strict');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 for(const width of [390,393,320]){
 const page=await browser.newPage({viewport:{width,height:width===393?852:844},reducedMotion:'reduce',hasTouch:true,isMobile:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
 await page.clock.setFixedTime(new Date(2026,11,28,8));
 await page.goto(process.env.TEST_URL||require("node:url").pathToFileURL(path.resolve("index.html")).href);
 const tap=s=>page.locator(s).first().click();
 async function snap(n){
   const issues=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('#main,.dial,.listrow,dialog[open]')].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.className||e.nodeName));
   assert.deepEqual(issues,[],n);
   if(process.env.PREVIEW_DIR&&width===390)await page.screenshot({path:path.join(process.env.PREVIEW_DIR,'ease-'+n+'.png')});
 }
 assert.equal(await page.innerText('#mode'),'Sample');
 assert.deepEqual(await page.locator('nav button').allTextContents(),['Today','Health','Add','Friends','More']);
 const add=await page.locator('nav .plus').boundingBox();
 assert.ok(Math.abs(add.x+add.width/2-width/2)<1,'Add should be centred');
 await snap('Today');assert.doesNotMatch(await page.innerText('main'),/7h 50m/);
 assert.equal(await page.innerText('.dial[data-tab=Sleep] b'),'94 / 100');
 assert.doesNotMatch(await page.innerText('main'),/Set your goals/);
 await tap('.dial[data-tab=Sleep]');assert.equal(await page.innerText('.sleepIndex strong'),'94 / 100');
 await tap('nav [data-tab=More]');await snap('More');
 assert.deepEqual(await page.locator('main>h3').allTextContents(),['Training','My data','Settings']);
 for(const route of ['Programme','Muscles','Training']){
   await tap('main [data-tab='+route+']');
   assert.equal(await page.innerText('nav [aria-pressed=true]'),'More');
   if(route==='Programme')await snap('Training');
   await tap('[data-back]');
   assert.equal(await page.innerText('main h1'),'More');
 }
 await tap('[data-preview-guide]');await snap('Nickname');
 for(const n of [2,3]){await tap('#guide [data-next]');await snap('Step'+n);}
 await tap('#guide [data-private]');await tap('main [data-tab=Coverage]');await snap('Data');
 assert.equal(await page.isVisible('[data-snapshot]'),false);
 await tap('main .advanced>summary');assert.ok(await page.isVisible('[data-snapshot]'));
 await tap('nav [data-tab=Friends]');await page.waitForSelector('.friendcard');await snap('Friends');
 assert.ok(await page.evaluate(()=>document.querySelector('.friendcard').compareDocumentPosition(document.querySelector('.highlights'))&4));
 await tap('nav [data-tab=Home]');await tap('nav .plus');await snap('Add');
 await tap('#sheet [data-work=new]');await tap('[data-browse-lifts]');await page.fill('.lift-picker input','bench');await snap('Picker');await tap('[data-choice]');
 assert.match(await page.inputValue('[name=lift]'),/bench/i);await tap('[data-dismiss]');
 await tap('[data-open=dates]');await snap('Dates');await tap('[data-dismiss]');
 const summary=await page.evaluate(()=>{
  const d=todayRow().d,t=Date.parse(d+'T06:00');
  const ride={t:t+30*minute,end:t+45*minute,label:'Cycling'};
  writeDay({workouts:[{type:'Strength',time:'06:00',mins:60,effort:5,sets:[]}]});
  todayRow().exercise=[ride,{...ride},{t,end:t+60*minute,label:'Weights'}];render();
  return [summaryForDate(d).sessions,summaryForDate(d).minutes,document.querySelectorAll('[data-device],[data-pending]').length,document.querySelector('[data-device]').innerText];
 });
 assert.deepEqual(summary.slice(0,3),[2,75,1]);assert.match(summary[3],/Cycling/);
 await tap('[data-device]');await page.check('[name=effort][value="6"]');await tap('#detected .primary');
 assert.equal(await page.locator('[data-device],[data-pending]').count(),0);
 assert.deepEqual(await page.evaluate(()=>[current().workouts.length,summaryForDate(todayRow().d).sessions]),[2,2]);
 await page.evaluate(()=>{
   const t=Date.parse(todayRow().d+'T06:00');
   todayRow().exercise=[{t,end:t+58*minute,label:'Workout'}];
   render();
 });
 await tap('[data-device]');await tap('#detected .advanced summary');await snap('Link');await tap('[data-pair="0"]');
 assert.deepEqual(await page.evaluate(()=>{
   const a=current().workouts[0],summary=summaryForDate(todayRow().d);
   return [a.type,a.effort,a.mins,a.fitSport,summary.sessions,summary.minutes,document.querySelectorAll('[data-device],[data-pending]').length];
 }),['Strength',5,60,'Other cardio',2,75,0]);
 await tap('#mode');await tap('#personal');
 assert.doesNotMatch(await page.innerText('main'),/Set your goals/);
 await snap('Empty');
 assert.deepEqual(errors,[]);console.log('New navigation, scoring, deduplication and sharing totals passed',width);await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
