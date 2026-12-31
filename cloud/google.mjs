// Internal Worker code. Never put this module in the static file list.
const groups={
 sleep:['sleep'],
 activity_and_fitness:['steps','exercise','distance','active-energy-burned','active-zone-minutes','daily-vo2-max'],
 health_metrics_and_measurements:['heart-rate','heart-rate-variability','oxygen-saturation','respiratory-rate-sleep-summary','daily-resting-heart-rate','daily-heart-rate-variability','daily-oxygen-saturation','daily-respiratory-rate','daily-sleep-temperature-derivations','daily-heart-rate-zones']
};
const scope=g=>'https://www.googleapis.com/auth/googlehealth.'+g+'.readonly';
const enc=s=>new TextEncoder().encode(s);
const base=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const random=()=>base(crypto.getRandomValues(new Uint8Array(32)));
const sha=async s=>base(await crypto.subtle.digest('SHA-256',enc(s)));
const fail=(error,status=400)=>({error,status});
const expired=()=>fail('Reconnect Fitbit to continue.',428);
// Null means Google did not specify a deadline. Zero marks revocation.
const needsConsent=link=>link.expires!=null&&link.expires<=Date.now();
function expiresAt(token,previous=null){
 const seconds=token.refresh_token_expires_in;
 if(seconds==null)return previous;
 const end=Date.now()+Math.floor(Number(seconds)*1000);
 return Number.isSafeInteger(end)&&Number(seconds)>=0&&end<=8640000000000000?end:0;
}
const endpoint='https://health.googleapis.com/v4/users/me/';
const outbound=(url,options)=>fetch(url,{...options,redirect:'error',signal:AbortSignal.timeout(25000)});
async function seal(key,id,obj){
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc(id)},key,enc(JSON.stringify(obj)));
 const blob=new Uint8Array(12+cipher.byteLength);blob.set(iv);blob.set(new Uint8Array(cipher),12);return blob.buffer;
}
async function open(key,id,blob){
 return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:blob.slice(0,12),additionalData:enc(id)},key,blob.slice(12))));
}
export function initGoogle(sql){
 sql.exec('CREATE TABLE IF NOT EXISTS oauth_state (member TEXT PRIMARY KEY, session TEXT, nonce TEXT, expires INTEGER, verifier BLOB)');
 sql.exec('CREATE TABLE IF NOT EXISTS google_link (member TEXT PRIMARY KEY, subject TEXT UNIQUE, grant_id TEXT, expires INTEGER, token BLOB)');
}
export function removeLink(sql,id){
 sql.exec('DELETE FROM oauth_state WHERE member=?',id);
 return sql.exec('DELETE FROM google_link WHERE member=? RETURNING token',id).toArray()[0]?.token;
}
async function config(env){
 const c=JSON.parse(env.TEMPO_GOOGLE);
 const box=await crypto.subtle.importKey('raw',Uint8Array.from(atob(c.box),v=>v.charCodeAt(0)),'AES-GCM',false,['encrypt','decrypt']);
 return {...c,box};
}
export async function revoke(env,id,blob){
 if(!blob)return true;
 try{
   const grant=await open((await config(env)).box,id,blob);
   const r=await outbound('https://oauth2.googleapis.com/revoke',{method:'POST',body:new URLSearchParams({token:grant.refresh_token})});
   return r.ok;
 }catch{return false;}
}
async function exchange(c,fields){
 // Return only known error categories. Never forward provider messages or credentials.
 let r,x;
 try{
   r=await outbound('https://oauth2.googleapis.com/token',{method:'POST',
     headers:{'Content-Type':'application/x-www-form-urlencoded'},
     body:new URLSearchParams({client_id:c.client_id,client_secret:c.client_secret,...fields})});
   x=await r.json();
 }catch{return {failure:'exchange_unavailable'};}
 if(!r.ok||!x?.access_token){
   if(x?.error==='invalid_grant')return {invalid:true,failure:'grant'};
   if(['invalid_client','unauthorized_client','redirect_uri_mismatch'].includes(x?.error))return {failure:'client'};
   if(r.status===429||r.status>=500)return {failure:'exchange_unavailable'};
   return {failure:'exchange_rejected'};
 }
 return {...x,until:Date.now()+1000*(x.expires_in||3600)};
}
export function pointURL(kind,{start,end,cursor}){
 if(!Object.values(groups).some(a=>a.includes(kind)))return null;
 const valid=/^\d{4}-\d\d-\d\dT00:00:00[+-]\d\d:\d\d$/;
 const recent=kind==='heart-rate'&&[start,end].every(s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s))
  &&Date.parse(end)-Date.parse(start)<=900000;
 if(!recent&&(!valid.test(start)||!valid.test(end)))return null;
 const a=Date.parse(start),b=Date.parse(end);
 if(!(b>a&&b-a<=32*86400000)||typeof cursor!=='string'||cursor.length>5000)return null;
 const daily=kind.startsWith('daily-'),exercise=kind==='exercise';
 const field=daily?'date':exercise?'interval.civil_start_time':kind==='sleep'?'interval.end_time':
   ['steps','distance','active-energy-burned','active-zone-minutes'].includes(kind)?'interval.start_time':'sample_time.physical_time';
 const label=kind.replaceAll('-','_')+'.'+field;
 const format=x=>daily||exercise?x.slice(0,10):new Date(x).toISOString();
 const query=new URLSearchParams({filter:label+' >= "'+format(start)+'" AND '+label+' < "'+format(end)+'"',
   dataSourceFamily:'users/me/dataSourceFamilies/google-wearables',pageSize:kind==='sleep'||exercise?'25':'5000'});
 if(cursor)query.set('pageToken',cursor);
 return endpoint+'dataTypes/'+kind+'/dataPoints:reconcile?'+query;
}
export async function googleAction(store,session,expected,body,origin) {
 const {sql}=store,env=store.env;
 const id=store.identity(session);
 if(!id||id!==expected)return fail('Sign in to Tempo again.',401);
 const row=()=>sql.exec('SELECT * FROM google_link WHERE member=?',id).toArray()[0];
 const action=body.action;
 if(action==='disconnect')return {revoked:await revoke(env,id,removeLink(sql,id))};
 if(!env.TEMPO_GOOGLE)return action==='status'?{configured:false}:fail('The group owner needs to finish Google setup.',503);
 const c=await config(env);
 if(c.redirect_uri!==origin+'/fitbit/callback')return fail('Use the registered Tempo address.',403);
 const link=row();
 if(action==='status')return {configured:true,connected:!!link,reconnect:!!link&&needsConsent(link),expires:link?.expires};
 if(action==='begin'){
   const state=random(),verifier=random();
   const encrypted=await seal(c.box,id+'/state',verifier),challenge=await sha(verifier);
   sql.exec('DELETE FROM oauth_state WHERE ABS(expires)<=?',Date.now());
   sql.exec('INSERT OR REPLACE INTO oauth_state VALUES (?,?,?,?,?)',id,session,state,Date.now()+600000,encrypted);
   const query=new URLSearchParams({client_id:c.client_id,redirect_uri:c.redirect_uri,response_type:'code',access_type:'offline',
     state,scope:Object.keys(groups).map(scope).join(' '),prompt:'consent select_account',code_challenge:challenge,code_challenge_method:'S256'});
   return {url:'https://accounts.google.com/o/oauth2/v2/auth?'+query};
 }
 if(action==='callback'){
   const state=sql.exec('UPDATE oauth_state SET expires=-expires WHERE member=? AND session=? AND nonce=? AND expires>? RETURNING verifier',id,session,body.state,Date.now()).toArray()[0];
   if(!state||!body.code)return {result:'cancelled'};
   const code_verifier=await open(c.box,id+'/state',state.verifier);
   const token=await exchange(c,{code:body.code,grant_type:'authorization_code',code_verifier,redirect_uri:c.redirect_uri});
   if(!token.access_token)return {result:token.failure};
   if(!token.refresh_token)return {result:'offline_access'};
   const allowed=Object.keys(groups).filter(g=>token.scope?.split(' ').includes(scope(g)));
   if(!allowed.length)return {result:'permissions'};
   let uid;
   try{
     const user=await outbound(endpoint+'identity',{headers:{Authorization:'Bearer '+token.access_token}});
     if(user.status===403)return {result:'health_access'};
     if(user.status===429||user.status>=500)return {result:'health_unavailable'};
     const profile=await user.json();
     if(!user.ok){
       const details=profile?.error?.details;
       if(user.status===400&&Array.isArray(details)&&details.some(d=>d?.reason==='ACCOUNT_NOT_LINKED'))
         return {result:'profile'};
       return {result:'identity'};
     }
     uid=profile?.healthUserId;
   }catch{return {result:'health_unavailable'};}
   if(!uid)return {result:'identity'};
   const subject=await sha('google-health/'+uid);
   const encrypted=await seal(c.box,id,{...token,allowed});
   const expires=expiresAt(token);
   if(store.identity(session)!==id||!sql.exec('DELETE FROM oauth_state WHERE member=? AND nonce=? AND session=? RETURNING member',id,body.state,session).toArray().length)return {result:'cancelled'};
   if((link&&link.subject!==subject)||sql.exec('SELECT member FROM google_link WHERE subject=? AND member!=?',subject,id).toArray().length)
     return {result:'different'};
   sql.exec('INSERT OR REPLACE INTO google_link VALUES(?,?,?,?,?)',id,subject,random(),expires,encrypted);
   return {result:'linked'};
 }
 if(action!=='page')return fail('Unsupported request.');
 if(!link||needsConsent(link))return expired();
 const url=pointURL(body.kind,body);
 if(!url)return fail('Invalid stream or dates.');
 let t=await open(c.box,id,link.token);
 if(!t.allowed.some(g=>groups[g].includes(body.kind)))return fail('Permission not granted.',403);
 const valid=()=>store.identity(session)===id&&row()?.grant_id===link.grant_id;
 if(t.until<Date.now()+60000){
   store.refreshes??=new Map();
   if(!store.refreshes.has(link.grant_id)){
     const refresh=exchange(c,{grant_type:'refresh_token',refresh_token:t.refresh_token}).then(async updated=>{
       if(!updated.access_token){
         if(updated.invalid)sql.exec('UPDATE google_link SET expires=0 WHERE member=? AND grant_id=?',id,link.grant_id);
         return null;
       }
       const next={...t,...updated};
       const blob=await seal(c.box,id,next);
       sql.exec('UPDATE google_link SET token=?, expires=? WHERE member=? AND grant_id=?',blob,expiresAt(updated,link.expires),id,link.grant_id);
       return next;
     }).finally(()=>store.refreshes.delete(link.grant_id));
     store.refreshes.set(link.grant_id,refresh);
   }
   t=await store.refreshes.get(link.grant_id);
   if(!t)return row()?.expires===0?expired():fail('Google unavailable.',503);
 }
 if(!valid())return expired();
 const result=await outbound(url,{headers:{Authorization:'Bearer '+t.access_token}});
 if(!valid())return expired();
 if(result.status===401){
   sql.exec('UPDATE google_link SET expires=0 WHERE member=? AND grant_id=?',id,link.grant_id);
   return expired();
 }
 if(!result.ok)return fail('Google HTTP '+result.status,result.status);
 return {stream:result.body};
}
