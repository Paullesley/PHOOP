// With the pinned Wrangler on PATH, test the actual Worker runtime on loopback.
// Each test config is generated in a new temporary directory, never in the deploy config.
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync,mkdtempSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,delimiter,join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {createServer} from 'node:net';
import {createHash,randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync} from 'node:fs';
import {run} from '../test_online.cjs';
const dir=mkdtempSync(join(tmpdir(),'tempo-cloud-test-'));
const tool=process.env.PATH.split(delimiter).map(p=>resolve(p,'../wrangler/wrangler-dist/cli.js')).find(p=>existsSync(p));
if(!tool) throw Error('Run with Wrangler on PATH.');
const key='tempo_'+randomBytes(24).toString('hex');
const digest=createHash('sha256').update(key).digest('hex');
process.env.TEMPO_OWNER_DIGEST=digest;
process.env.TEMPO_TEST_DIR=dir;
await import('./build.mjs');
for(const f of ['worker.mjs','routes.mjs','storage.mjs','google.mjs']){
  let src=readFileSync('cloud/'+f,'utf8');
  if(f==='google.mjs')src=src.replace('=>fetch(url,','=>mockGoogle(url,')+'\n'+readFileSync('cloud/google-fixture.mjs','utf8');
  writeFileSync(join(dir,f),src.replace('../friends-core.js','./friends-core.js'));
}
writeFileSync(join(dir,'friends-core.js'),readFileSync('friends-core.js'));
const config=readFileSync('wrangler.toml','utf8').replaceAll('\r','').replace('[build]\ncommand = "node cloud/build.mjs"','')
 .replace('cloud/worker.mjs','worker.mjs');
async function withServer(fn) {
  const configPath=join(dir,'wrangler.toml');
  writeFileSync(configPath,config);
  const probe=createServer().listen(0,'127.0.0.1');
  await once(probe,'listening');
  const port=probe.address().port;
  probe.close();
  const url='http://127.0.0.1:'+port;
  const mock={client_id:'local.apps.googleusercontent.com',client_secret:'fictional',box:Buffer.alloc(32,11).toString('base64'),redirect_uri:url+'/fitbit/callback'};
  writeFileSync(join(dir,'.dev.vars'),"TEMPO_GOOGLE='"+JSON.stringify(mock)+"'\n");
  const child=spawn(process.execPath,[tool,'dev','--local','--ip','127.0.0.1','--port',String(port),'--config',configPath,'--persist-to',join(dir,'storage')],{cwd:dir,stdio:['ignore','pipe','pipe'],windowsHide:true});
  let output='';
  for(const stream of [child.stdout,child.stderr]) stream.on('data',d=>output+=d);
  try {
    let res;
    for(let i=0;i<100&&!res&&child.exitCode===null;i++) {
      await delay(200);
      res=await fetch(url,{headers:{'cf-access-authenticated-user-email':'fake@example.com'}}).catch(()=>null);
    }
    assert.ok(res,output);
    const html=await res.text();
    assert.ok(html.includes('id="entry"'),html.slice(0,180)+output);
    async function act(route,action,fields={},session='',id='',status=200,overrides={}) {
      const resp=await fetch(url+'/'+route,{method:'POST',headers:{Origin:url,'Content-Type':'application/json','X-Tempo':route==='fitbit'?'fitbit':route==='friends'?'friends':'account','X-Tempo-Account':id,Cookie:session,...overrides},body:JSON.stringify({action,...fields})});
      const data=await resp.json();
      assert.equal(resp.status,status,(data.error||'Unexpected status')+'\n'+output.slice(-750));
      return {...data,session:resp.headers.get('set-cookie')?.split(';')[0]};
    }
    await fn(act,url);
  } finally {
    if(child.exitCode===null) {child.kill();await once(child,'exit');}
  }
}
let owner,member,memberID,expired;
await withServer(async (act,url)=>{
  for(const name of ['/capture.py','/README.md','/cloud/bundle.mjs'])assert.equal((await fetch(url+name)).status,404);
  assert.equal((await fetch(url+'/data.js')).status,401);
  await act('friends','view',{},'','owner',401);
  await act('session','login',{key:'tempo_'+'0'.repeat(48)},'','',401);
  await act('session','login',{key},'','',403,{Origin:'https://example.com'});
  owner=(await act('session','login',{key})).session;
  const issue=async ()=>(await act('group','issue',{},owner,'owner')).invite;
  const invite=await issue();
  const joined=await act('session','join',{key:invite});
  member=joined.session;
  assert.equal((await act('friends','view',{},owner,'owner')).snapshot.me.pending,true);
  await act('friends','create',{name:'Owner'},owner,'owner');
  await act('session','join',{key:invite},'','',401);
  await act('group','issue',{},member,'owner',403);
  await act('friends','view',{},member,'owner',401);
  const page=await fetch(url,{headers:{Cookie:member}});
  memberID=(await page.text()).match(/data-account="([^"]+)"/)[1];
  assert.equal((await act('friends','view',{},member,memberID)).snapshot.me.pending,true);
  assert.equal((await act('friends','view',{},owner,'owner')).snapshot.friends.length,0);
  await act('friends','setAuto',{target:memberID,fields:['steps']},owner,'owner',400);
  await act('friends','create',{name:'One'},member,memberID);
  assert.equal((await act('friends','view',{},owner,'owner')).snapshot.friends.length,1);
  assert.equal((await act('friends','view',{},member,memberID)).snapshot.friends.length,1);
  // Deleting a Friends profile keeps the login, but future joins must skip it.
  const previous=await act('session','join',{key:await issue()});
  await act('friends','create',{name:'Previous'},previous.session,previous.account);
  await act('friends','removeProfile',{},previous.session,previous.account);
  const newcomer=await act('session','join',{key:await issue()});
  const named=await act('friends','create',{name:'Newcomer'},newcomer.session,newcomer.account);
  assert.deepEqual(named.snapshot.friends.map(f=>f.name).sort(),['One','Owner']);
  for(const user of [previous,newcomer])await act('group','remove',{target:user.account},owner,'owner');
  const google=(action,params={},status=200)=>act('fitbit',action,params,member,memberID,status);
  assert.equal((await google('status')).configured,true);
  await act('fitbit','begin',{},member,'owner',401);
  await google('callback',{},400);
  for(const [code,reason] of Object.entries({
    'bad-client':'client','bad-code':'grant','no-refresh':'offline_access',
    offline:'exchange_unavailable',busy:'exchange_unavailable',other:'exchange_rejected',
    unlinked:'profile',forbidden:'health_access',down:'health_unavailable',unknown:'identity'
  })){
    const nonce=new URL((await google('begin')).url).searchParams.get('state');
    const res=await fetch(url+'/fitbit/callback?code='+code+'&state='+nonce,{headers:{Cookie:member},redirect:'manual'});
    assert.equal(res.status,303);
    assert.equal(res.headers.get('location'),'/?fitbit='+reason);
    assert.equal(await res.text(),'');
    assert.equal((await google('status')).connected,false);
  }
  console.log('Google callback errors passed: ten simulated failures, safe redirects, no account linked.');
  const begin=await google('begin');
  const authorization=new URL(begin.url);
  const query=authorization.searchParams;
  assert.equal(authorization.origin,'https://accounts.google.com');
  assert.equal(query.get('code_challenge_method'),'S256');
  assert.ok(!begin.url.includes('fictional'));
  const callback=async (session,state,code='valid')=>{
    const res=await fetch(url+'/fitbit/callback?code='+code+'&state='+state,{headers:{Cookie:session},redirect:'manual'});
    return res.headers.get('location');
  };
  const state=query.get('state');
  assert.match(await callback(owner,state),/cancelled/);
  assert.match(await callback(member,'invalid'),/cancelled/);
  assert.match(await callback(member,state),/linked/);
  assert.match(await callback(member,state),/cancelled/);
  assert.equal((await google('status')).connected,true);
  const args={kind:'sleep',start:'2026-01-01T00:00:00+02:00',end:'2026-01-02T00:00:00+02:00',cursor:''};
  assert.deepEqual((await google('page',args)).dataPoints,[]);
  assert.equal((await google('status')).expires,null);
  const renewal=new URL((await google('begin')).url).searchParams.get('state');
  assert.match(await callback(member,renewal,'long'),/linked/);
  await google('page',args);
  assert.ok((await google('status')).expires>Date.now()+28*86400000);
  await google('page',{...args,kind:'other'},400);
  const again=await act('fitbit','begin',{},owner,'owner');
  assert.match(await callback(owner,new URL(again.url).searchParams.get('state')),/different/);
  assert.equal((await act('fitbit','status',{},owner,'owner')).connected,false);
  const packet=Array.from({length:7},(_,i)=>({date:new Date(Date.now()-(6-i)*86400000).toISOString().slice(0,10),steps:1700+i}));
  await act('friends','share',{target:memberID,packet},owner,'owner');
  expired=await issue();
});
const storage=join(dir,'storage');
const dbFile=readdirSync(storage,{recursive:true}).find(p=>p.endsWith('.sqlite')&&!p.includes('metadata'));
const db=new DatabaseSync(join(storage,dbFile));
assert.equal(db.prepare('UPDATE passes SET expires=0').run().changes,1);
assert.equal(db.prepare('SELECT count(*) AS n FROM google_link').get().n,1);
assert.ok(!db.prepare('SELECT token FROM google_link').get().token.toString().includes('fixture-private-refresh'));
assert.equal(db.prepare('UPDATE google_link SET expires=0').run().changes,1);
db.close();
await withServer(async (act,url)=>{
  await act('session','join',{key:expired},'','',401);
  assert.equal((await act('friends','view',{},member,memberID)).snapshot.friends[0].received.packet[6].steps,1706);
  await act('fitbit','page',{},member,memberID,428);
  assert.equal((await act('fitbit','disconnect',{},member,memberID)).revoked,true);
  assert.equal((await act('fitbit','status',{},member,memberID)).connected,false);
  console.log('Simulated Google connection passed: session binding, callback replay, duplicate account, refresh, sleep request, expiry and revocation.');
  await act('group','remove',{target:memberID},owner,'owner');
  await act('friends','view',{},member,memberID,401);
  assert.equal((await act('friends','view',{},owner,'owner')).snapshot.friends.length,0);
  await act('session','logout',{},owner);
  await act('group','list',{},owner,'owner',403);
  console.log('Runtime passed: invite expiry, replay denial, permissions, sharing, persistence, revocation and logout.');
  await run(url,key);
});
