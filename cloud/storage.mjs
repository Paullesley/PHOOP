// One private namespace per authenticated account. Client encryption keeps raw
// content out of the database. The only plaintext metadata is used for sync.
const MB=1024*1024;
const unavailable={status:404,error:'This copy is no longer on the account.'};
const stale={status:409,error:'Account changed. Refresh and try again.'};
export function initLogs(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS logs (member TEXT PRIMARY KEY, rev INTEGER, reset INTEGER, saved INTEGER, payload BLOB)');
  sql.exec('CREATE TABLE IF NOT EXISTS captures (member TEXT, file TEXT, created INTEGER, parts INTEGER, size INTEGER, ready INTEGER, PRIMARY KEY(member,file))');
  sql.exec('CREATE TABLE IF NOT EXISTS chunks (member TEXT, file TEXT, part INTEGER, payload BLOB, PRIMARY KEY(member,file,part))');
}
function dropFile(sql,id,file) {
  sql.exec('DELETE FROM chunks WHERE member=? AND file=?',id,file);
  sql.exec('DELETE FROM captures WHERE member=? AND file=?',id,file);
}
export function dropLogs(sql,id) {
  sql.exec('DELETE FROM chunks WHERE member=?',id);
  sql.exec('DELETE FROM captures WHERE member=?',id);
  sql.exec('DELETE FROM logs WHERE member=?',id);
}
export function syncAccount(sql,id,{op,rev,file,part},payload) {
  const now=Date.now();
  const one=(q,...args)=>sql.exec(q,id,...args).toArray()[0];
  const current=one('SELECT rev,reset,saved,payload IS NOT NULL AS enabled FROM logs WHERE member=?')||{rev:0,reset:0,saved:0,enabled:0};
  const info=()=>({...current,files:sql.exec('SELECT file,created,parts,size FROM captures WHERE member=? AND ready=1 ORDER BY created DESC',id).toArray()});
  if(op==='state')return info();
  if(op==='read'){
    if(rev!==current.rev)return stale;
    return current.enabled?one('SELECT payload FROM logs WHERE member=?'):unavailable;
  }
  if(op==='write'||op==='erase'){
    if(rev!==current.rev)return stale;
    if(op==='erase')dropLogs(sql,id);
    else if(payload.byteLength<29||payload.byteLength>2*MB)return {status:413,error:'Personal log exceeds 2 MiB compressed. Export a backup.'};
    const reset=op==='erase'?rev+1:current.reset;
    sql.exec('INSERT OR REPLACE INTO logs VALUES (?,?,?,?,?)',id,rev+1,reset,now,op==='erase'?null:payload);
    return {rev:rev+1,reset,saved:now};
  }
  if(!current.enabled||!/^[a-f0-9]{32}$/.test(file))return unavailable;
  const capture=one('SELECT * FROM captures WHERE member=? AND file=?',file);
  if(op==='begin'){
    if(capture||rev!==current.rev)return stale;
    for(const old of sql.exec('SELECT file FROM captures WHERE member=? AND ready=0 AND created<?',id,now-3600000).toArray())dropFile(sql,id,old.file);
    if(one('SELECT COUNT(*) AS n FROM captures WHERE member=?').n>=128)return {status:413,error:'Remove an old snapshot before uploading another.'};
    sql.exec('INSERT INTO captures VALUES (?,?,?,0,0,0)',id,file,now);
    return {ok:true};
  }
  if(!capture)return unavailable;
  if(op==='delete'){dropFile(sql,id,file);return {ok:true};}
  if(op==='get'&&capture.ready)return one('SELECT payload FROM chunks WHERE member=? AND file=? AND part=?',file,part)||unavailable;
  if(capture.ready||part!==capture.parts)return stale;
  if(op==='finish'&&part>0){
    sql.exec('UPDATE captures SET ready=1 WHERE member=? AND file=?',id,file);
    return {ok:true};
  }
  if(op==='append'&&payload.byteLength>=29&&payload.byteLength<=512*1024+28&&part<64){
    if(one('SELECT SUM(size) AS n FROM captures WHERE member=?').n+payload.byteLength>24*MB)
      return {status:413,error:'Your 24 MiB compressed snapshot space is full. Remove an older file or use a shorter capture.'};
    sql.exec('INSERT INTO chunks VALUES(?,?,?,?)',id,file,part,payload);
    sql.exec('UPDATE captures SET parts=parts+1,size=size+? WHERE member=? AND file=?',payload.byteLength,id,file);
    return {ok:true};
  }
  return {status:400,error:'Invalid sync operation.'};
}
