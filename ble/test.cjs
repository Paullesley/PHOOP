const assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {pathToFileURL} = require('node:url');
const path = require('node:path');
const {heartRate,gapSummary} = require('./public/measurement.js');
const parse = (...bytes) => heartRate(new DataView(Uint8Array.from(bytes).buffer));
assert.equal(parse(1,0x54,0),84);
assert.equal(parse(1,0x65,0),101);
assert.equal(parse(1,3,1),259);
assert.equal(parse(0,90),90);
assert.equal(parse(30,90,1,0,2,0),90);
for(const invalid of [[],[1,20],[4,90],[0,0],[16,100],[8,120,1]]) assert.equal(parse(...invalid),null);
assert.deepEqual(gapSummary([{t:0},{t:900},{t:2000}]),{median:1000,longest:1100});

function fakeBluetooth(mode) {
  const ch = new EventTarget();
  const device = new EventTarget();
  window.disconnected = false;
  window.clockMs = 0;
  performance.now = () => window.clockMs;
  window.drop = () => device.dispatchEvent(new Event('gattserverdisconnected'));
  window.send = (t,bpm) => {
    window.clockMs = t;
    ch.value = new DataView(Uint8Array.from([1,bpm,0]).buffer);
    ch.dispatchEvent(new Event('characteristicvaluechanged'));
  };
  ch.startNotifications = async () => ch;
  device.gatt = {
    async connect(){return this},
    disconnect(){window.disconnected=true},
    async getPrimaryService(uuid) {
      if(!window.options.optionalServices.includes(uuid)) throw Error('service permission');
      if(uuid !== (mode === 'air' ? '4eee1c00-4133-479b-8663-02c84bdc14be':'0000180d-0000-1000-8000-00805f9b34fb')) throw Error('unknown');
      return {async getCharacteristic(id){
        if(id !== '00002a37-0000-1000-8000-00805f9b34fb') throw Error('wrong characteristic');
        return ch;
      }};
    }
  };
  Object.defineProperty(navigator,'bluetooth',{value: mode === 'unsupported' ? undefined : {
    requestDevice:async options => {
      window.options=options;
      if(mode === 'cancel') throw new DOMException('Cancelled','NotFoundError');
      return device;
    }
  }});
}

(async()=>{
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  const errors=[];
  try {
    for(const [mode,width] of [['air',390],['standard',320],['cancel',430],['unsupported',375]]){
      const p=await browser.newPage({viewport:{width,height:844}});
      p.setDefaultTimeout(3000);
      p.on('pageerror',e=>errors.push(e.message));
      await p.clock.setFixedTime(new Date(2026,11,28,8));
      await p.addInitScript(fakeBluetooth,mode);
      await p.goto(process.env.BLE_TEST_URL || pathToFileURL(path.resolve(__dirname,'public/index.html')).href);
      const read = id=>p.locator('#'+id).innerText();
      const snap = async name=>{
        if(!process.env.BLE_CAPTURE) return;
        await p.screenshot({path:path.join(process.env.BLE_CAPTURE,name+'.png'),fullPage:true});
      };
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(mode==='unsupported'){
        assert.equal(await read('state'),'Unsupported');
        assert.ok(await p.isDisabled('#action'));
        continue;
      }
      if(mode==='air') await snap('ready');
      if(mode==='standard'){
        await p.locator('summary').last().click();
        await p.click('#scan');
        assert.ok(await p.evaluate(()=>options.acceptAllDevices));
      } else await p.click('#action');
      if(mode==='cancel'){
        assert.equal(await read('state'),'No selection');
        continue;
      }
      assert.equal(await read('state'),'Listening');
      await p.evaluate(()=>{
        send(0,0);
        for(let i=0;i<45;i++) send(i*1000,Math.round(86+6*Math.sin(i/5)+2*Math.cos(i)));
      });
      assert.equal(await read('count'),'45');
      assert.equal(await read('state'),'Live');
      assert.equal(await p.locator('#bad').textContent(),'1');
      assert.equal(await read('median'),'1.00 s');
      assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await snap(mode);
      if(mode==='standard'){
        await p.evaluate(()=>{window.clockMs=51000});
        await p.getByText('Signal paused',{exact:true}).waitFor();
        assert.equal(await read('bpm'),'—');
        await p.evaluate(()=>drop());
        assert.equal(await read('state'),'Disconnected');
      }else{
        await p.evaluate(()=>{for(let i=45;i<=60;i++) send(i*1000,84)});
        assert.equal(await read('state'),'Complete');
        assert.equal(await read('count'),'60');
        assert.ok(await p.evaluate(()=>disconnected));
        await p.click('#action');
        await p.evaluate(()=>{send(0,84);Object.defineProperty(document,'hidden',{value:true});document.dispatchEvent(new Event('visibilitychange'));send(500,88)});
        assert.equal(await read('state'),'Interrupted');
        assert.equal(await read('count'),'1');
      }
      await p.close();
    }
    assert.deepEqual(errors,[]);
    console.log('BLE simulation passed: Air and standard, timing, cancellation, hidden tab, loss, malformed packets, unsupported browser.');
  }finally{await browser.close()}
})()
