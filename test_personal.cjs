const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 page.setDefaultTimeout(4000);
 await page.clock.setFixedTime(new Date(2026,11,28,8));
 await page.goto(require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href);
 const detection=await page.evaluate(()=>{
   const d=todayRow().d,t=Date.parse(d+'T06:00'),row={d,[RHR]:60};
   const pts=Array.from({length:8},(_,i)=>({d,t:t+i*minute,v:110}));
   const hits=(r,log=blank(),points=pts)=>detectSessions(points,r,log,Date.now()).length;
   return [hits(row),hits({...row,[RHR]:90}),hits({...row,exercise:[{t,end:t+8*minute}]}),
    hits(row,{days:{[d]:{workouts:[{time:'06:00',mins:8}]}}}),hits(row,blank(),pts.filter((_,i)=>i!==3)),
    hits(row,{days:{[d]:{ignoredEfforts:[t]}}})];
 });
 assert.deepEqual(detection,[1,0,0,0,0,0]);
 const out=await page.evaluate(()=>{
  const today='2026-12-28';
  function history(lift,kg,kcal){
   const log=blank();
   for(let i=1;i<=28;i++)log.days[dateBefore(today,i)]={energyLog:{kg,complete:true},meals:[{kcal}],workouts:[{type:'Strength',sets:[{lift,kg,reps:8},{lift:'Curl',kg:10,reps:9}]}]};
   return log;
  }
  const a=history('Bench',80,2500),b=history('Row',65,2200);
  const report=log=>energyReport(log,today).daily;
  const result=[report(a),report(b),predictLift(a,today,[]).lift,predictLift(b,today,[]).lift,predictLift(a,today,[{lift:'Bench'}]).lift,predictLift(blank(),today,[])];
  a.days[dateBefore(today,1)].energyLog.complete=false;
  result.push(report(a));
  for(let i=1;i<=7;i++)b.days[dateBefore(today,i)].energyLog.kg=71;
  result.push(report(b));
  const point={activeEnergyBurned:{interval:{startTime:today+'T08:00:00',endTime:today+'T08:01:00'},kcal:5}};
  const calc=pts=>summary(parseSnapshot({format:'tempo-air-v1',captured:new Date().toISOString(),streams:{'active-energy-burned':pts}}),today);
  return [...result,calc([point]).activeKcal,calc([point,point]).energyConflict];
 });
 assert.deepEqual(out,[2500,2200,'Bench','Row','Curl',null,null,null,5,true]);
 await page.click('[data-tab=Nutrition]');
 await page.fill('#energyForm input[name=kg]','80');
 await page.check('#energyForm [name=complete]');
 await page.click('#energyForm .primary');
 assert.ok(await page.isChecked('#energyForm [name=complete]'));
 assert.match(await page.innerText('main'),/127–253 kcal/);
 if(process.env.TEMPO_PREVIEWS)await page.screenshot({path:'docs/aurora/Energy.png'});
 await page.click('nav [data-tab=Home]');
 await page.click('[data-work=new]');
 const count=await page.evaluate(()=>current().workouts.length);
 await page.click('[data-coach]');
 assert.ok(await page.inputValue('[name=lift]'));
 assert.equal(await page.evaluate(()=>current().workouts.length),count);
 await page.locator('#coach').scrollIntoViewIfNeeded();
 if(process.env.TEMPO_PREVIEWS)await page.screenshot({path:'docs/aurora/Coach.png'});
 await page.click('[data-dismiss]');
 await page.click('[data-work=new]');
 await page.click('[data-restore-routine]');
 assert.ok(await page.locator('.setrow').count()>1);
 assert.equal(await page.inputValue('#workout [name=effort]'),'');
 await page.click('[data-dismiss]');
 const pulse=await page.evaluate(()=>{
   const t=Date.now()-3600000,end=t+1800000;
   const pts=Array.from({length:180},(_,i)=>({t:t+i*10000,v:100+Math.max(0,20-8*Math.abs(i%12-6))}));
   const iso=ms=>new Date(ms).toISOString();
   const exercise={displayName:'Weight training',interval:{startTime:iso(t),endTime:iso(end)},activeDuration:'1740s',
    metricsSummary:{caloriesKcal:123,distanceMillimeters:'50000',steps:0,averageHeartRateBeatsPerMinute:110},
    exerciseEvents:[{eventType:'PAUSE',eventTime:iso(t+40000)},{eventType:'RESUME',eventTime:iso(t+100000)}]};
   const parsed=parseSnapshot({format:'tempo-air-v1',captured:iso(end),streams:{exercise:[{exercise}]}});
   data.streams[HR]={pts};todayRow().exercise=parsed.streams.exercise.pts;
   writeDay({workouts:[]});render();
   return [pulseReview(pts,t,end).peaks.length,pulseReview(pts.slice(0,50),t,end)];
 });
 assert.deepEqual(pulse,[15,null]);
 assert.deepEqual(await page.evaluate(()=>{
   const log=blank(),date='2026-12-28';
   for(let i=1;i<=5;i++)log.days[dateBefore(date,i)]={workouts:[{type:'Strength',sets:[{lift:'Bench',kg:55,reps:8}]}]};
   const prior=predictLift(log,date,[]);
   for(const d of Object.values(log.days))d.workouts[0].sets[0].lift='Squat';
   return [prior.confidence,predictLift(log,date,[]).lift,predictLift(blank(),date,[])];
 }),['Strong pattern','Squat',null]);
 await page.click('[data-device]');
 assert.match(await page.textContent('#detected'),/123 kcal/);
 assert.match(await page.textContent('#detected'),/14 possible sets/);
 await page.click('.pulse-review summary');
 if(process.env.TEMPO_PREVIEWS)await page.screenshot({path:'docs/aurora/Review.png'});
 assert.equal(await page.isChecked('[name=repeatExact]'),false);
 await page.click('[data-use-plan]');
 assert.ok(await page.locator('.setrow').count()>1);
 await page.click('[data-dismiss]');
 assert.equal(await page.evaluate(()=>current().workouts.length),0);
 await page.click('[data-device]');
 await page.check('[name=repeatExact]');
 await page.check('#detected [value="8"]');
 await page.click('#detected .primary');
 assert.ok(await page.evaluate(()=>current().workouts.length===1&&current().workouts[0].sets.length>1));
 assert.equal(await page.locator('[data-device],[data-pending]').count(),0);
 console.log('Post-workout review, pulse gaps, opt-in sets and duplicate checks passed');
 console.log('Personal histories, missing data, Fitbit energy, lifting range and editable suggestions passed');
 }finally{await browser.close()}
})();
