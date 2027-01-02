const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {resolve}=require('node:path');
function fakeBLE(){
 const device=new EventTarget(),ch=new EventTarget();
 window.sendPulse=v=>{
  ch.value=new DataView(new Uint8Array([1,v,0]).buffer);
  ch.dispatchEvent(new Event('characteristicvaluechanged'));
 };
 window.dropPulse=()=>device.dispatchEvent(new Event('gattserverdisconnected'));
 ch.startNotifications=async()=>ch;
 device.gatt={
  connect:async()=>device.gatt,disconnect:()=>{window.dropped=true},
  async getPrimaryService(id){
   if(!options.optionalServices.includes(id)||id!==(window.standard?'0000180d-0000-1000-8000-00805f9b34fb':'4eee1c00-4133-479b-8663-02c84bdc14be'))throw Error('unknown');
   return {async getCharacteristic(uuid){
    if(!uuid.startsWith('00002a37'))throw Error('wrong characteristic');
    return ch;
   }};
  }
 };
 Object.defineProperty(navigator,'bluetooth',{value:{requestDevice:async config=>{
  window.options=config;
  if(window.cancelPicker)throw new DOMException('Cancelled','NotFoundError');
  return device;
 }}});
}
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROME_PATH});
 try{
  for(const width of [390,320]){
   const p=await b.newPage({viewport:{width,height:844},reducedMotion:'reduce'});
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.setDefaultTimeout(3000);
   await p.addInitScript(fakeBLE);
   await p.clock.install({time:new Date(2026,11,28,8)});
   await p.clock.pauseAt(new Date(2026,11,28,8,0,5));
   await p.goto(pathToFileURL(resolve('index.html')).href);
   const shot=async name=>{if(process.env.BLE_CAPTURE)await p.screenshot({path:resolve(process.env.BLE_CAPTURE,name+width+'.png')})};
   await p.click('.metric-heart');
   assert.equal(await p.locator('#blePanel').count(),0);
   await p.click('[data-dismiss]');
   await p.evaluate(standard=>{
    window.standard=standard;
    data.sample=false;data.fitbit=true;
    latestProbe.set(data,{t:Date.now()-120000,d:todayRow().d,v:71});
    window.before=JSON.stringify([book,data.streams,localStorage]);
    render();
   },width===320);
   await p.click('.metric-heart');
   await shot('ready');
   await p.click('#bleConnect');
   assert.ok(await p.evaluate(()=>options.filters.length && !options.acceptAllDevices));
   assert.ok(await p.isHidden('#bleScan'));
   await p.evaluate(()=>sendPulse(82));
   await p.clock.runFor(1050);
   await p.evaluate(()=>sendPulse(86));
   assert.match(await p.innerText('#bleMetrics'),/1.05s/);
   assert.match(await p.innerText('#pulseStats'),/71 bpm/);
   await shot('panel');
   await p.click('[data-dismiss]');
   await shot('home');
   assert.match(await p.innerText('.metric-heart'),/86\s*bpm\s*Live/);
   await p.click('[data-expand-metrics]');
   await p.evaluate(()=>sendPulse(88));
   assert.equal(await p.isVisible('#metricDetails'),true);
   assert.match(await p.innerText('#heartDetail'),/88 bpm/);
   await p.click('[data-expand-metrics]');
   assert.ok(await p.evaluate(()=>JSON.stringify([book,data.streams,localStorage])===window.before));
   await p.click('.metric-heart');
   await p.click('[data-timer-toggle]');
   assert.ok(await p.isVisible('[data-elapsed]'));
   await p.evaluate(()=>sendPulse(90));
   await shot('timer');
   await p.clock.runFor(5100);
   assert.doesNotMatch(await p.innerText('.metric-heart'),/Live|90/);
   assert.match(await p.innerText('.metric-heart'),/71/);
   await p.evaluate(()=>sendPulse(95));
   assert.match(await p.innerText('.metric-heart'),/95/);
   assert.equal(await p.evaluate(()=>todayWidgets({...todayRow(),d:'2026-12-27'}).includes('Live · Bluetooth')),false);
   await p.evaluate(()=>dropPulse());
   assert.equal(await p.locator('[data-live]').count(),0);
   await p.click('.metric-heart');
   await p.evaluate(()=>window.cancelPicker=true);
   await p.click('#bleConnect');
   assert.match(await p.innerText('#bleState'),/No band/);
   assert.ok(await p.isVisible('#bleScan'));
   await p.evaluate(()=>window.cancelPicker=false);
   await p.click('#bleScan');
   assert.ok(await p.evaluate(()=>options.acceptAllDevices && !options.filters && options.optionalServices.length===2));
   await p.evaluate(()=>sendPulse(83));
   assert.equal(await p.innerText('#bleValue'),'83 bpm');
   await p.evaluate(()=>{sendPulse(83);Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'));sendPulse(100)});
   assert.equal(await p.evaluate(()=>liveHeart.state().active),false);
   assert.equal(await p.innerText('#bleValue'),'—');
   assert.deepEqual(errors,[]);
   console.log('Passed live header, timer, source isolation, fallback, cancellation and app switch at',width);
   await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
