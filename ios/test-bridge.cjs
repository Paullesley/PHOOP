// Windows-only fixtures also run on macOS with Playwright and CHROME_PATH.
const {chromium}=require('playwright');
const {readFileSync}=require('node:fs');
const {resolve}=require('node:path');
const assert=require('node:assert/strict');
const root=resolve(__dirname,'..');
const origin='https://tempo-circle.paullesley123.workers.dev';
const load=f=>readFileSync(resolve(root,f),'utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try {
  for(const width of [390,320]){
   const p=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   await p.clock.install({time:new Date(2026,11,28,8)});
   await p.clock.pauseAt(new Date(2026,11,28,8,0,5));
   p.setDefaultTimeout(3500);
   await p.route('**/*',route=>{
     const url=new URL(route.request().url());
     if(url.origin!==origin)return route.abort();
     const file=url.pathname==='/'?'index.html':url.pathname.slice(1);
     if(!/^[a-z0-9./-]+$/i.test(file)||file.includes('..'))return route.abort();
     let body=load(file);
     if(file==='index.html')body=body.replace('<html lang="en">','<html lang="en" data-account="fixture">');
     // Simulate the deployed panel without the pending broad scan button.
     if(file==='daily-tools.js'&&width===390)body=body.split('\n').filter(l=>!l.includes('bleScan')).join('\n');
     return route.fulfill({body,contentType:file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html'});
   });
   await p.addInitScript(()=>{
    Object.defineProperty(navigator,'bluetooth',{value:undefined});
    window.commands=[];
    window.webkit={messageHandlers:{tempoPulse:{async postMessage(command){
     commands.push(command);
     if(command==='stop'){
      if(window.rejectStop)throw Error('interrupted');
      return {active:false,message:'Disconnected.'};
     }
     return {active:true,count:65,background:39,median:1.05,longest:1.2,bpm:82,received:Date.now()-(window.lag||0),message:'Live via iPhone Bluetooth'};
    }}}};
   });
   const shot=async name=>{
    if(process.env.BLE_CAPTURE)await p.screenshot({path:resolve(process.env.BLE_CAPTURE,name+width+'.png')});
   };
   await p.goto(origin);
   await p.evaluate(()=>{data.sample=false;data.fitbit=true;render()});
   await p.click('.metric-heart');
   await shot('before');
   await p.click('[data-dismiss]');
   await p.evaluate(load('ios/Tempo/Native.js'));
   await p.click('.metric-heart');
   await shot('ready');
   await p.click('#bleConnect');
   await p.waitForSelector('#bleMetrics:visible');
   assert.match(await p.innerText('#bleMetrics'),/39 in background/);
   assert.ok(await p.isHidden('#bleScan'));
   assert.ok(await p.evaluate(()=>document.querySelector('#blePanel').scrollWidth<=document.querySelector('#blePanel').clientWidth));
   await shot('after');
   await p.click('[data-dismiss]');
   assert.match(await p.innerText('.metric-heart'),/82/);
   await p.evaluate(()=>{
    Object.defineProperty(document,'hidden',{value:true,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
   });
   await p.clock.runFor(6000);
   assert.deepEqual(await p.evaluate(()=>commands),['connect']);
   await p.evaluate(()=>{
    window.lag=6200;
    Object.defineProperty(document,'hidden',{value:false,configurable:true});
    document.dispatchEvent(new Event('visibilitychange'));
   });
   assert.equal(await p.locator('[data-live]').count(),0);
   await p.evaluate(()=>window.lag=0);
   await p.clock.runFor(800);
   assert.equal(await p.locator('[data-live]').count(),1);
   await p.evaluate(()=>{pos--;render();pulseDiagnostics()});
   assert.equal(await p.locator('#bleValue').count(),0);
   await p.evaluate(()=>window.rejectStop=true);
   await p.click('#bleConnect');
   assert.ok(await p.isEnabled('#bleConnect'));
   await p.evaluate(()=>window.rejectStop=false);
   await p.click('#bleConnect');
   assert.equal(await p.evaluate(()=>liveHeart.state().active),false);
   assert.deepEqual(errors,[]);
   await p.close();
   console.log('Passed native bridge fixture',width);
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
