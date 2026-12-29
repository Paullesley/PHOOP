import {googleAction,initGoogle,removeLink,revoke} from './google.mjs';
import {initLogs,dropLogs,syncAccount} from './storage.mjs';
import {DurableObject} from 'cloudflare:workers';
import files,{ownerDigest} from './bundle.mjs';
import circles from '../friends-core.js';
import {serve} from './routes.mjs';

export default {
  fetch(request,env) {
    return serve(request,files,env.CIRCLE.getByName('private-group'));
  }
};

const newCode=()=>crypto.randomUUID().replaceAll('-','').slice(0,16).toUpperCase();

// One serialized, bounded group for this deployment. No identity headers enter storage.
export class TempoCircle extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.sql=ctx.storage.sql;
    initLogs(this.sql);
    initGoogle(this.sql);
    this.sql.exec('CREATE TABLE IF NOT EXISTS circle (id INTEGER PRIMARY KEY, value TEXT NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS members (id TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, joined INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, member TEXT NOT NULL, expires INTEGER NOT NULL)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS passes (id TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, expires INTEGER NOT NULL)');
    // Changing the owner key also revokes previous owner sessions.
    const owner=this.sql.exec("SELECT digest FROM members WHERE id='owner'").toArray()[0];
    if(owner?.digest!==ownerDigest) {
      this.sql.exec("DELETE FROM sessions WHERE member='owner'");
      this.sql.exec("INSERT OR REPLACE INTO members VALUES ('owner',?,?)",ownerDigest,Date.now());
    }
  }
  signIn(keyDigest,inviteDigest,sessionDigest) {
    const now=Date.now(),sql=this.sql;
    return this.ctx.storage.transactionSync(()=>{
      sql.exec('DELETE FROM sessions WHERE expires<=?',now);
      sql.exec('DELETE FROM passes WHERE expires<=?',now);
      let id=sql.exec('SELECT id FROM members WHERE digest=?',keyDigest).toArray()[0]?.id;
      if(inviteDigest) {
        if(id || sql.exec('SELECT COUNT(*) AS n FROM members').one().n>=20) return false;
        if(!sql.exec('DELETE FROM passes WHERE digest=? RETURNING id',inviteDigest).toArray().length) return false;
        id=crypto.randomUUID();
        sql.exec('INSERT INTO members VALUES(?,?,?)',id,keyDigest,now);
          const stored=sql.exec('SELECT value FROM circle WHERE id=1').toArray()[0];
          const state=stored?JSON.parse(stored.value):circles.fresh();
          if(!state.people.some(p=>p.id==='owner'))state.people.push({id:'owner',name:'Owner'});
          if(!state.people.some(p=>p.id===id))state.people.push({id,name:'New member',pending:true});
          const existing=sql.exec("SELECT id FROM members WHERE id!='owner' AND id!=?",id).toArray().map(row=>row.id);
          for(const other of ['owner',...existing]){
            if(!state.edges.some(e=>(e.from===other&&e.to===id)||(e.from===id&&e.to===other)))state.edges.push({from:other,to:id,accepted:true});
          }
          sql.exec('INSERT OR REPLACE INTO circle VALUES(1,?)',JSON.stringify(state));
      }
      if(!id) return false;
      sql.exec('DELETE FROM sessions WHERE member=? AND digest NOT IN (SELECT digest FROM sessions WHERE member=? ORDER BY expires DESC LIMIT 4)',id,id);
      sql.exec('INSERT INTO sessions VALUES(?,?,?)',sessionDigest,id,now+7*86400000);
      return id;
    });
  }
  identity(digest) {
    return this.sql.exec('SELECT member FROM sessions WHERE digest=? AND expires>?',digest,Date.now()).toArray()[0]?.member||null;
  }
  sync(session,expected,options,payload) {
    const member=this.identity(session);
    if(!member||member!==expected)return null;
    return this.ctx.storage.transactionSync(()=>syncAccount(this.sql,member,options,payload));
  }
  google(session,expected,body,origin){
    return googleAction(this,session,expected,body,origin);
  }
  signOut(digest) { this.sql.exec('DELETE FROM sessions WHERE digest=?',digest); }
  async manage(session,action,target,digest) {
    if(this.identity(session)!=='owner') return null;
    const sql=this.sql,now=Date.now();
    sql.exec('DELETE FROM passes WHERE expires<=?',now);
    if(action==='issue') {
      if(sql.exec('SELECT (SELECT COUNT(*) FROM passes)+(SELECT COUNT(*) FROM members) AS n').one().n>=20)
        return {error:'This group has 20 places. Cancel an unused invite or remove a member.'};
      sql.exec('INSERT INTO passes VALUES (?,?,?)',crypto.randomUUID(),digest,now+86400000);
    } else if(action==='cancel') {
      sql.exec('DELETE FROM passes WHERE id=?',target);
    } else if(action==='remove' && target!=='owner') {
      sql.exec('DELETE FROM sessions WHERE member=?',target);
      sql.exec('DELETE FROM members WHERE id=?',target);
      dropLogs(sql,target);
      const token=removeLink(sql,target);
      if(token)this.ctx.waitUntil(revoke(this.env,target,token));
      if(this.people().some(m=>m.id===target)) await this.applyAction(target,{action:'removeProfile'});
    } else if(action!=='list') return {error:'Invalid action.'};
    const people=this.people();
    const members=sql.exec("SELECT id,joined FROM members WHERE id!='owner' ORDER BY joined").toArray()
      .map(m=>({...m,name:people.find(p=>p.id===m.id)?.name||''}));
    return {members,pending:sql.exec('SELECT id,expires FROM passes ORDER BY expires').toArray()};
  }
  people() {
    const row=this.sql.exec('SELECT value FROM circle WHERE id=1').toArray()[0];
    return row?JSON.parse(row.value).people:[];
  }
  async friends(session,expected,body) {
    const id=this.identity(session);
    return id&&id===expected?this.applyAction(id,body):null;
  }
  async applyAction(account,body) {
    // No awaits between the SQL read and write, even for simultaneous requests.
    const stored=this.sql.exec('SELECT value FROM circle WHERE id=1').toArray()[0];
    const state=stored?JSON.parse(stored.value):circles.fresh();
    const now=Date.now();
    const oldCount=state.codes.length+state.shares.length+(state.histories?.reduce((n,h)=>n+h.days.length,0)||0);
    if(body.action!=='view') {
      try { circles.change(state,account,body,now,newCode); }
      catch(e) { return {error:e.message}; }
    }
    const snapshot=circles.view(state,account,now);
    const newCount=state.codes.length+state.shares.length+(state.histories?.reduce((n,h)=>n+h.days.length,0)||0);
    if(body.action!=='view'||oldCount!==newCount) {
      this.sql.exec('INSERT OR REPLACE INTO circle VALUES(1,?)',JSON.stringify(state));
    }
    if(body.action!=='view'||!account) {
      const next=Math.min(...state.codes.map(v=>v.expires),...state.shares.map(v=>v.at+604800000));
      if(Number.isFinite(next)) await this.ctx.storage.setAlarm(next);
      else await this.ctx.storage.deleteAlarm();
    }
    return {snapshot};
  }
  async alarm() { await this.applyAction('',{action:'view'}); }
}
