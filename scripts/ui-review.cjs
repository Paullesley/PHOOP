const { chromium } = require('playwright');
const { pathToFileURL } = require('node:url');
const assert = require('node:assert/strict');
(async () => {
 const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
 try {
  for (const [width,height] of [[320,568],[375,812],[390,844],[430,932],[844,390],[768,1024],[1440,900]]) {
   const page = await browser.newPage({viewport:{width,height},reducedMotion:'reduce'});
   await page.clock.setFixedTime(new Date(2026,11,28,8));
   await page.goto(pathToFileURL(require('node:path').resolve('index.html')).href);
   await page.locator('.summary-link').waitFor();
   if(width===375) await page.addStyleTag({content:'body,button,small{font-size:18px!important}'});
   const issues = await page.evaluate(()=>Array.from(document.querySelectorAll('#top,main,nav,.panel,.dial,.activity')).filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className||el.id));
   assert.deepEqual(issues,[],String(width));
   assert.equal(await page.locator('.dial').first().evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
   await page.locator('.summary-link').click();
   await page.locator('[data-back]').waitFor();
   await page.close();
   console.log('Passed',width);
  }
 } finally {await browser.close()}
})();
