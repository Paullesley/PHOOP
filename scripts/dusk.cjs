const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 page.setDefaultTimeout(2500);
 page.on('pageerror',console.error);
 await page.clock.setFixedTime(new Date(2026,11,28,8));
 await page.goto(require('url').pathToFileURL(require('path').resolve('index.html')).href);
 const snap=async name=>{
  await page.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
  await page.screenshot({path:'docs/aurora/'+name+'.png'});
 };
 await snap('Today');
 assert.equal(await page.locator('canvas.plasma').count(),1);
 for(const name of ['Health','More','Muscles','Training','Journal','Sleep','Recovery','Strain']){
   await page.evaluate(n=>go(n,true),name);
   await snap(name);
 }
 await page.click('nav [data-tab="Home"]');
 for(const name of ['Sleep','Recovery','Friends']){
  await page.click('[data-tab="'+name+'"]');
  if(name==='Friends'){
   await snap('Friends');
   await page.locator('.friendcard').first().click();
   await snap('Profile');
   await page.click('[data-social-action=list]');
   await page.click('[data-target="Awards"]');
   await snap('Awards');
   await page.click('[data-target="Compete"]');
   await page.waitForSelector('.ranking');
   assert.equal(await page.locator('.ranking').count(),3);
   const excluded=await page.evaluate(()=>league([
    {name:'HiddenStats',received:{packet:[{date:day(Date.now()),steps:700}]}},
    {name:'OldStats',received:{packet:[{date:dateBefore(day(Date.now()),7),sessions:3}]}}
   ]));
   const [month,week]=excluded.split('</details>');
   assert.doesNotMatch(month,/HiddenStats/);
   assert.match(month,/OldStats/);
   assert.doesNotMatch(week.split('</section>')[0],/HiddenStats|OldStats/);
  }
  else{
   assert.equal(await page.locator('.bars button').count(),7);
   await page.locator('.bars button').first().click();
   assert.equal(await page.locator('.bars button').first().getAttribute('aria-pressed'),'true');
  }
  await snap(name==='Friends'?'Compete':name);
  await page.click('nav [data-tab="Home"]');
 }
 await page.click('[data-work="new"]');
 await page.click('[data-effort-step="1"]');
 assert.equal(await page.inputValue('#workout [name=effort]'),'6');
 await page.locator('#sheet').evaluate(s=>s.scrollTop=0);
 await snap('Log');
 await page.click('[data-rest]');
 assert.match(await page.innerText('[data-rest]'),/Stop/);
 await page.click('[data-rest]');
 for(const width of [320,375,390,430]){
  await page.setViewportSize({width,height:844});
  assert.equal(await page.locator('.setrow').first().evaluate(row=>{
   const boxes=Array.from(row.querySelectorAll('input,select,button'),el=>el.getBoundingClientRect());
   return boxes.every((a,i)=>boxes.slice(i+1).every(b=>a.right<=b.left||b.right<=a.left||a.bottom<=b.top||b.bottom<=a.top));
  }),true);
 }
 await page.click('[data-sport=Running]');
 assert.equal(await page.locator('#distance').isVisible(),true);
 assert.equal(await page.locator('[data-sport]:visible').count(),6);
 await page.click('[data-sport=Strength]');
 await page.click('[data-new-lift]');
 assert.equal(await page.locator('.setrow').count(),2);
 await page.locator('[data-remove]').last().click();
 await page.setViewportSize({width:390,height:844});
 await page.fill('[name=lift]','Bench press');await page.fill('[name=kg]','75');await page.fill('[name=reps]','8');
 await page.click('[data-set]');
 await page.click('#workout .primary');
 await page.waitForSelector('.receipt');
 assert.match(await page.innerText('.receipt'),/1,200 kg/);
 await snap('Summary');
 }finally{await browser.close()}
})();

