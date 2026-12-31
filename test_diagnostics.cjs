const {chromium}=require('playwright'),assert=require('node:assert/strict');
(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH});
try{
const p=await browser.newPage({viewport:{width:320,height:740},reducedMotion:'reduce'});
p.setDefaultTimeout(3000);
await p.clock.install({time:new Date(2026,11,28,8)});
await p.goto(require('node:url').pathToFileURL(require('node:path').resolve('index.html')).href);
const open=()=>p.evaluate(()=>{
 data.sample=false;data.fitbit=true;
 window.tempoFit={samplePulse:async()=>[{d:todayRow().d,t:Date.now()-3000,v:74}]};
 pulseDiagnostics();
});
await open();
assert.deepEqual(await p.evaluate(()=>{
 const check=at=>({kind:'check',at,added:1});
 return timingReport([check(1000),check(601000),{kind:'away'},check(1301000),check(1901000)]).intervals;
}),[600,600]);
await p.selectOption('#probeDuration','60');
await p.click('[data-probe]');
await p.clock.runFor(11000);
await p.reload();await open();
assert.match(await p.innerText('#probeHead'),/Paused.*60 min/);
assert.match(await p.innerText('#pulseStats'),/2 \/ 2/);
await p.click('[data-probe]');
await p.clock.runFor(11000);
assert.match(await p.innerText('#pulseStats'),/4 \/ 4/);
await p.click('[data-probe]');
p.once('dialog',d=>d.accept());await p.click('[data-delete-probe]');
assert.equal(await p.evaluate(()=>localStorage.getItem(probeKey)),null);
await p.click('[data-probe]');
await p.clock.runFor(901000);
assert.match(await p.innerText('#probeHead'),/Complete.*15 min/);
const checks=await p.evaluate(()=>JSON.parse(localStorage.getItem(probeKey)).events.filter(e=>e.kind==='check').length);
assert.ok(checks>=89&&checks<=91,'Unexpected number of checks '+checks);
console.log('Timed completion, gaps, reload, resume and clear passed');
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
