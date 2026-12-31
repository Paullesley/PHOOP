// Run with Node and Playwright. Set CHROME_PATH for a local Chromium install.
const { chromium }=require('playwright');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{});
 try{
  const errors=[];
  for(const width of [1300,390,320]){
   const page=await browser.newPage({viewport:{width,height:844}});
   page.on('pageerror',e=>errors.push(String(e)));
   page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())});
   await page.clock.setFixedTime(new Date(2026,11,28,8,0));
   await page.goto(pathToFileURL(path.resolve('index.html')).href);
   page.setDefaultTimeout(2500);
   const fits=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+width);
   await fits();
   assert.doesNotMatch(await page.locator('#importer').textContent(),/capture\.py|LOCALAPPDATA|Google Cloud/);
   if(process.env.PREVIEW_DIR&&width>320)await page.screenshot({path:path.join(process.env.PREVIEW_DIR,'tempo'+width+'.png'),fullPage:false});
   assert.equal(await page.locator('.dial b').first().textContent(),'94 / 100');
   await page.click('.dial[data-tab=Sleep]');
   assert.equal(await page.locator('.sleepIndex summary strong').innerText(),'94 / 100');
   await page.click('nav [data-tab=Home]');
   await page.click('.dayBrief');await fits();
   for(const n of [30,90,365,7]){
    await page.click('[data-period="'+n+'"]');
    await page.click('[data-inspect]');
    await fits();
   }
   await page.click('[data-dayrest]');
   assert.match(await page.locator('main').innerText(),/Training targets paused/);
   await page.click('[data-dayrest]');
   await page.click('nav [data-tab="Home"]');
   for(const hidden of [true,false]){
    await page.click('[data-customise]');
    await page.click('#dashboardPrefs [name="brief"]');
    await page.click('#dashboardPrefs .primary');
    assert.equal(await page.locator('.dayBrief').count(),hidden?0:1);
   }
   await page.click('nav [data-tab="Friends"]');await fits();
   assert.equal(await page.locator('.friendcard').count(),2);
   await page.click('[data-social-action="accept"]');
   assert.equal(await page.locator('.friendcard').count(),3);
   await page.click('nav [data-tab="Home"]');
   await page.click('[data-move="-1"]');
   await page.click('[data-tab="Sleep"]');
   await fits();
   assert.equal(await page.locator('.nightRow').count(),4);
   await page.click('.nightPlan summary');
   assert.match(await page.locator('.nightPlan').innerText(),/Fragmentation/);
   await fits();
   await page.click('.nightPlan summary');
   const night=await page.evaluate(()=>{
    const startTime='2026-12-27T22:00:00Z',endTime='2026-12-28T06:00:00Z';
    const sleep={interval:{startTime,endTime},summary:{minutesAsleep:'470',minutesToFallAsleep:'0'},
     stages:[{type:'RESTLESS',startTime,endTime:'2026-12-27T22:10:00Z'},
      {type:'ASLEEP',startTime:'2026-12-27T22:10:00Z',endTime}],
     shortAwakenings:[{startTime:'2026-12-28T05:59:00Z',endTime}]};
    const s=parseSnapshot({format:'tempo-air-v1',captured:endTime,streams:{sleep:[{sleep}]}}).streams.sleep.pts[0];
    return [sleepCard(s),sleepCard({...s,brief:[],stages:[]})];
   });
   assert.match(night[0],/Restless.*10m.*Brief awakenings.*1m.*98%.*Time to fall asleep.*0m/);
   assert.match(night[1],/Stage breakdown unavailable/);
   await page.click('[data-range]');
   assert.ok((await page.locator('main').textContent()).includes('Daytime signals'));
   await page.click('[data-range]');
   await page.click('[data-signal="heart-rate-variability"]');
   await page.hover('#trace');
   await page.waitForSelector('#tip',{state:'visible'});
   await page.click('[data-signal="oxygen-saturation"]');
   await page.click('nav [data-tab="More"]');
   await page.click('[data-tab="Trends"]');
   await fits();await page.click('[data-pos="0"]');
   await page.click('nav [data-tab="More"]');
   await page.click('[data-tab="Coverage"]');await fits();
   await page.locator('summary').first().click();
   const load=async v=>page.setInputFiles('#file',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(v))});
   await page.click('#mode');await load({});
   await page.waitForSelector('#error:not(:empty)');
   const sample=t=>({heartRate:{sampleTime:{physicalTime:'2026-12-27T13:00:'+t+'Z'},beatsPerMinute:'62'},dataSource:{device:{displayName:'<img src=x>'}}});
   await load({format:'tempo-air-v1',captured:'2026-12-28T10:00:00Z',streams:{
    'heart-rate':['00','02','02','04','14'].map(sample),
    'sleep':[], 'daily-resting-heart-rate':[{dailyRestingHeartRate:{date:{year:2026,month:12,day:27},beatsPerMinute:'49'}}]
   },errors:{steps:'Google HTTP 403'}});
   await page.waitForSelector('#mode.real');
   await page.locator('summary').first().click();await fits();
   const lab=await page.locator('main').textContent();
   for(const term of ['2 s','Largest gap 10 s','1 duplicate','Google HTTP 403','No records'])assert.ok(lab.includes(term),term);
   assert.equal(await page.locator('img').count(),0);
   await page.click('nav [data-tab="Health"]');await fits();
   assert.ok((await page.locator('main').textContent()).includes('49 bpm'));
   await page.click('#mode');await page.click('#demo');
   const shot=async name=>{
    await fits();
    if(process.env.PREVIEW_DIR&&width===390)await page.screenshot({path:path.join(process.env.PREVIEW_DIR,name+'.png')});
   };
   await page.click('[data-tab="Recovery"]');await shot('Recovery');
   await page.click('[data-tab="Muscles"]');await shot('Muscles');
   await page.click('.figures [data-muscle="chest"]');
   assert.match(await page.locator('#sheet').textContent(),/Bench press/);
   await shot('Performance');
   assert.match(await page.locator('#sheet').textContent(),/−5 pts/);
   assert.match(await page.locator('#sheet').textContent(),/Usual · 80 kg × 10/);
   await page.click('[data-dismiss]');
   await page.click('button[data-muscle="lats"]');await shot('Lats');
   await page.check('#mcheck input[value="4"]');await page.click('#mcheck .primary');
   await page.click('button[data-muscle="lats"]');
   assert.match(await page.locator('#sheet').textContent(),/4 \/ 5/);
   await page.click('[data-dismiss]');
   await page.click('[data-muscle-tab="split"]');await shot('Split');
   assert.match(await page.locator('main').textContent(),/Push → Pull/);
   await page.click('[data-split="1"]');await shot('Routine');
   await page.click('[data-repeat="1"]');
   assert.equal(await page.inputValue('[name=lift] >> nth=0'),'Row');
   assert.equal(await page.locator('#workout').getAttribute('data-index'),'new');
   await page.click('[data-dismiss]');
   await page.click('[data-back]');
   await page.click('[data-back]');
   await page.click('[data-tab="Strain"]');await shot('Strain');
   await page.click('nav [data-tab="More"]');await page.click('main [data-tab="Journal"]');await shot('Journal');
   await page.click('[data-tab="Insights"]');await shot('Insights');
   await page.click('nav [data-tab="Home"]');
   await page.click('[data-work="0"]');await shot('Strength');
   await page.selectOption('[name=skipPerformance]','yes');await page.click('#workout .primary');
   await page.click('nav [data-tab="More"]');await page.click('[data-tab="Muscles"]');
   await page.click('[data-muscle-tab="map"]');
   await page.click('button[data-muscle="chest"]');
   assert.match(await page.locator('#sheet').textContent(),/Session skipped/);
   await page.click('[data-dismiss]');
   await page.click('#mode');await page.click('#personal');
   assert.equal(await page.locator('#mode').textContent(),'Personal');
   assert.equal(await page.locator('.dial b').first().textContent(),'—');
   await page.click('[data-open="add"]');await page.click('#sheet [data-open="manualSleep"]');
   await page.fill('[name=start]','23:00');await page.fill('[name=end]','07:00');
   await page.fill('[name=awake]','500');await page.click('#manualSleep .primary');
   await page.waitForSelector('#sleepError:not(:empty)');
   await page.fill('[name=awake]','10');await page.click('#manualSleep .primary');
   assert.equal(await page.locator('.dial b').first().textContent(),'—');
   assert.match(await page.locator('.dial').first().innerText(),/Tracker sleep needed/);
   await page.click('[data-open="add"]');await page.click('#sheet [data-work="new"]');
   await page.fill('[name=lift]','Bench press');await page.fill('[name=kg]','72.5');
   await page.selectOption('[name=rir]','1');
   await page.fill('[name=reps]','10');await page.click('[data-set]');
   await page.click('#workout .primary');await page.waitForSelector('[data-work="0"]');
   assert.match(await page.locator('.feed').textContent(),/1,450 kg/);
   await page.click('[data-work="new"]');await page.selectOption('[name=type]','Running');
   await page.fill('[name=km]','5');await page.fill('[name=mins]','25');
   await page.click('#workout .primary');
   await page.click('nav [data-tab="More"]');await page.click('[data-tab="Training"]');
   assert.match(await page.locator('main').textContent(),/5:00 \/km/);
   await page.click('nav [data-tab="More"]');await page.click('main [data-tab="Journal"]');await page.check('[name=stress][value="3"]');
   await page.fill('[name=notes]','Today');await page.click('#journal .primary');
   await page.click('[data-open="add"]');await page.click('#sheet [data-meal="new"]');
   await page.fill('[name=food]','Soup');await page.fill('[name=protein]','20');await page.click('#meal .primary');
   assert.match(await page.locator('main').textContent(),/20 g/);
   await page.click('nav [data-tab="Home"]');
   await page.click('[data-open="plan"]');await page.fill('[name=hours]','8');
   await page.click('#plan .primary');
   await page.reload();await page.waitForSelector('#mode.real');await shot('Personal');
   const saved=await page.locator('main').textContent();
   for(const term of ['1,450 kg','5 km','Moderate','Tracker sleep needed'])assert.ok(saved.includes(term),term);
   await page.click('.dial[data-tab=Sleep]');
   for(const term of ['23:00','7h 50m','98%'])assert.ok((await page.locator('main').textContent()).includes(term),term);
   await page.click('nav [data-tab=Home]');
   await page.click('[data-work="1"]');await page.click('[data-delete]');await page.click('[data-delete]');
   assert.ok(!(await page.locator('main').textContent()).includes('5 km'));
   await page.click('#mode');await page.click('#demo');await page.reload();
   assert.equal(await page.locator('#mode').textContent(),'Sample');
   await page.click('#mode');await page.click('#personal');
   assert.match(await page.locator('main').textContent(),/1,450 kg/);
   await page.click('nav [data-tab="More"]');await page.click('[data-tab="Muscles"]');
   await page.click('button[data-muscle="chest"]');
   assert.match(await page.locator('#sheet').textContent(),/2.3 weighted sets/);
   await page.click('[data-dismiss]');await page.click('[data-muscle-tab="lifts"]');
   await page.click('[data-assign="0"]');
   await page.selectOption('#assign [name=chest]','');
   await page.selectOption('#assign [name=triceps]','primary');
   await page.click('#assign .primary');
   await page.reload();await page.click('nav [data-tab="More"]');await page.click('[data-tab="Muscles"]');
   await page.click('button[data-muscle="triceps"]');
   assert.match(await page.locator('#sheet').textContent(),/2 direct/);
   await page.click('[data-dismiss]');await page.click('nav [data-tab="Home"]');
   await page.click('[data-tab="Recovery"]');await shot('Morning');
   await page.check('[name=rating][value="4"]');await page.click('#morning .primary');
   const streams={sleep:[],'heart-rate-variability':[],'daily-resting-heart-rate':[],'daily-heart-rate-variability':[]};
   for(let i=0;i<=14;i++){
    const date=new Date(2026,11,28-i,7),endTime=date.toISOString(),startTime=new Date(+date-8*3600000).toISOString();
    const d={year:2026,month:12,day:28-i};
    streams.sleep.push({sleep:{interval:{startTime,endTime},metadata:{mainSleep:true},
     stages:[{type:'LIGHT',startTime,endTime}],summary:{minutesAsleep:'465'}}});
    streams['daily-resting-heart-rate'].push({dailyRestingHeartRate:{date:d,beatsPerMinute:'57'}});
    streams['daily-heart-rate-variability'].push({dailyHeartRateVariability:{date:d,averageHeartRateVariabilityMilliseconds:50}});
    for(let j=1;j<=96;j++)streams['heart-rate-variability'].push({heartRateVariability:{
     sampleTime:{physicalTime:new Date(+date-j*300000).toISOString()},rootMeanSquareOfSuccessiveDifferencesMilliseconds:50}});
   }
   await page.click('#mode');
   await load({format:'tempo-air-v1',captured:new Date(2026,11,28,7,30).toISOString(),streams});
   await page.waitForSelector('details');await page.click('nav [data-tab="Home"]');
   await page.click('[data-tab="Recovery"]');await shot('Matched');
   assert.match(await page.locator('main').textContent(),/First saved estimate/);
   await page.click('[data-open="whoop"]');await page.fill('[name=value]','71');await page.click('#whoop .primary');
   await page.click('[data-open="benchmark"]');await page.fill('[name=protocol]','10 min bike watts');
   await page.fill('[name=value]','155');await page.click('#benchmark .primary');
   await page.click('[data-tab="Validation"]');await shot('Validation');
   assert.match(await page.locator('main').textContent(),/Matched to a score1/);
   await page.reload();await page.click('[data-tab="Recovery"]');
   const savedTrial=await page.locator('main').textContent();
   for(const term of ['4 / 5','71 / 100','155','First saved estimate'])assert.ok(savedTrial.includes(term),term);
   await page.close();
   console.log('Passed',width);
  }
  assert.deepEqual(errors,[]);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
