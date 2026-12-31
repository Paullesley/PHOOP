const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 const p=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 p.setDefaultTimeout(3000);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.clock.setFixedTime(new Date(2026,11,28,8));
 await p.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
 await p.click('#mode');await p.click('#personal');
 const type=async(name,value)=>p.fill('#workout [name='+name+']',value);
 const start=()=>p.locator('[data-work=new]').first().click();
 const resume=async()=>{await p.click('[data-drafts]');await p.click('[data-resume]');};
 await start();await type('lift','Bench press');await type('kg','82.5');await type('reps','6');
 const tiles=p.locator('#workout [data-sport]');
 const order=await tiles.allTextContents(),origin=await tiles.first().boundingBox();
 for(const sport of ['Running','Cycling','Walking','Swimming','Other cardio','Strength']){
  await p.click('[data-sport="'+sport+'"]');
  assert.equal(await p.locator('#workout [data-sport]:visible').count(),order.length);
  assert.deepEqual(await tiles.allTextContents(),order);
  assert.deepEqual(await tiles.first().boundingBox(),origin);
  assert.equal(await p.locator('[data-sport][aria-pressed=true]').getAttribute('data-sport'),sport);
  assert.equal(await p.isVisible('#weights'),sport==='Strength');
 }
 assert.equal(await p.inputValue('[name=lift]'),'Bench press');
 await p.click('[data-set]');await p.reload();await resume();
 assert.equal(await p.locator('[name=reps]').count(),2);
 await p.locator('[name=kind]').last().selectOption('drop');await p.locator('[name=reps]').last().fill('5');
 await p.reload();await resume();
 assert.deepEqual(await p.locator('[name=reps]').evaluateAll(nodes=>nodes.map(n=>n.value)),['6','5']);
 await p.click('#workout .primary');
 assert.equal(await p.locator('[data-drafts]').count(),0);
 await p.click('[data-work="0"]');await p.locator('[name=kg]').first().fill('85');
 await p.reload();await resume();await p.click('#workout .primary');
 assert.equal(await p.evaluate(()=>current().workouts.length),1);
 assert.equal(await p.evaluate(()=>current().workouts[0].sets[0].kg),85);
 await p.click('[data-work="0"]');await p.click('[data-delete]');await p.click('[data-delete]');await p.click('[data-undo-work]');
 assert.equal(await p.evaluate(()=>current().workouts.length),1);
 await start();await p.click('[data-sport=Running]');await type('km','4.2');await p.reload();await resume();
 assert.equal(await p.inputValue('[name=km]'),'4.2');await p.click('#workout .primary');
 await start();await p.click('[data-sport=Running]');await type('km','4.2');await p.click('#workout .primary');
 assert.match(await p.locator('[data-draft-status]').innerText(),/Matching/);
 assert.equal(await p.evaluate(()=>current().workouts.length),2);
 assert.equal(await p.evaluate(()=>current().workouts[0].sets[1].kind),'drop');
 await p.click('[data-dismiss]');await p.click('nav [data-tab=More]');await p.click('main [data-tab=Programme]');await p.click('[data-gym=options]');
 await p.fill('[name=rest]','120');await p.click('#gymOptions .primary');
 await p.evaluate(()=>go('Nutrition'));
 await p.evaluate(()=>document.querySelector('#foodGoals').closest('details').open=true);
 await p.fill('#foodGoals [name=water]','2100');await p.click('#foodGoals .primary');
 await p.fill('#measurements [name=waist]','81');await p.click('#measurements .primary');
 await p.reload();
 assert.deepEqual(await p.evaluate(()=>[book.gym.rest,book.foodGoals.water,current().measurements.waist]),[120,2100,81]);
 assert.deepEqual(await p.evaluate(()=>{
  const set={kg:80,reps:6,rir:'2'},days=new Map([1,2,3].map(i=>[i,[set,set]]));
  const next=nextWorkingSet(days);days.delete(1);
  return [next.kg,nextWorkingSet(days).advanced];
 }),[82.5,false]);
 assert.deepEqual(errors,[]);
 console.log('Workout draft reload, edit, undo, sport switching and duplicate checks passed.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
