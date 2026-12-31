const security={
  'Cache-Control':'private, no-store',
  'Referrer-Policy':'no-referrer',
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Content-Security-Policy':"default-src 'none'; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; manifest-src 'self'; worker-src 'self'; font-src 'self'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'",
  'Cross-Origin-Resource-Policy':'same-origin',
  'X-Robots-Tag':'noindex, nofollow'
};
const fail=(status,error)=>Response.json({error},{status,headers:security});
const cookieName='__Host-tempo';
const cookie=(value,age)=>cookieName+'='+value+'; Max-Age='+age+'; Path=/; Secure; HttpOnly; SameSite=Lax';
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
const secret=()=>hex(crypto.getRandomValues(new Uint8Array(24)));
const hash=async s=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
function asset(files,path,account) {
  let content=files[path];
  const ext=path.split('.').pop();
  if(path==='/index.html') {
    content=content.replace('<html lang="en">','<html lang="en" data-friends="online" data-account="'+account+'">');
  }
  if(ext==='woff2'||ext==='png') content=Uint8Array.from(atob(content),ch=>ch.charCodeAt(0));
  const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',css:'text/css; charset=utf-8',woff2:'font/woff2',png:'image/png',webmanifest:'application/manifest+json'}[ext];
  return new Response(content,{headers:{...security,'Content-Type':mime}});
}
export async function serve(request,files,group) {
  try {
    const url=new URL(request.url),headers=request.headers;
    const path=url.pathname==='/'?'/index.html':url.pathname;
    const match=headers.get('cookie')?.match(/(?:^|;\s*)__Host-tempo=([a-f0-9]{48})(?:;|$)/);
    const session=match?await hash(match[1]):null;
    if(request.method==='GET'&&Object.hasOwn(files,path)) {
      if(['/sw.js','/offline.html','/offline-workout.js','/tempo.webmanifest','/tempo-180.png','/tempo-192.png','/tempo-512.png','/account.js','/vault.js','/privacy.html','/account.css','/login.html'].includes(path))return asset(files,path);
      const account=session&&await group.identity(session);
      if(!account) return path==='/index.html'?asset(files,'/login.html'):fail(401,'Sign in first.');
      return asset(files,path,account);
    }
    if(request.method==='GET'&&path==='/fitbit/callback'){
      const expected=session&&await group.identity(session);
      let result='cancelled';
      try{
        if(expected){
          const body={action:'callback',code:url.searchParams.get('code')||'',state:url.searchParams.get('state')||''};
          const reply=await group.google(session,expected,body,url.origin);
          result=reply.result||'retry';
        }
      }catch{result='retry';}
      return new Response(null,{status:303,headers:{...security,Location:'/?fitbit='+encodeURIComponent(result)}});
    }
    if(request.method==='POST'&&path==='/fitbit'){
      const id=headers.get('x-tempo-account');
      if(!session||!id)return fail(401,'Sign in again.');
      if(headers.get('origin')!==url.origin||headers.get('x-tempo')!=='fitbit'||headers.get('content-type')!=='application/json')
        return fail(403,'Open Tempo from the original site.');
      const size=Number(headers.get('content-length'));
      if(!(size>0&&size<=8192))return fail(413,'Invalid request size.');
      const body=await request.json().catch(()=>null);
      if(!['status','begin','disconnect','page'].includes(body?.action))return fail(400,'Unsupported operation.');
      const reply=await group.google(session,id,body,url.origin);
      if(reply.error)return fail(reply.status,reply.error);
      if(reply.stream)return new Response(reply.stream,{headers:{...security,'Content-Type':'application/json'}});
      return Response.json(reply,{headers:security});
    }
    if(request.method==='POST'&&path==='/sync'){
      const expected=headers.get('x-tempo-account');
      if(!session||!expected)return fail(401,'Sign in again.');
      if(headers.get('origin')!==url.origin||headers.get('x-tempo')!=='sync'||headers.get('content-type')!=='application/octet-stream')
        return fail(403,'Use the original Tempo site.');
      const op=headers.get('x-operation'),length=Number(headers.get('content-length')||0);
      if(length>2097152||(!length&&request.body&&['write','append'].includes(op)))return fail(413,'Sync request too large.');
      const options={op,rev:Number(headers.get('x-revision')),file:headers.get('x-file')||'',part:Number(headers.get('x-part'))};
      if(!Number.isSafeInteger(options.rev)||!Number.isSafeInteger(options.part))return fail(400,'Invalid revision.');
      const result=await group.sync(session,expected,options,length?await request.arrayBuffer():new ArrayBuffer(0));
      if(!result)return fail(401,'Reload and sign in again.');
      if(result.error)return fail(result.status,result.error);
      if(result.payload)return new Response(result.payload,{headers:{...security,'Content-Type':'application/octet-stream'}});
      return Response.json(result,{headers:security});
    }
    if(request.method!=='POST'||!['/session','/friends','/group'].includes(path))return fail(404,'Unavailable.');
    if(headers.get('origin')!==url.origin||headers.get('x-tempo')!==(path==='/friends'?'friends':'account')||
      headers.get('content-type')!=='application/json')return fail(403,'Open Tempo from the original site.');
    const length=Number(headers.get('content-length'));
    const maxBody=path==='/friends'?16384:8192;
    if(!(length>0&&length<=maxBody))return fail(413,'Invalid request size.');
    const body=await request.json().catch(()=>null);
    if(typeof body?.action!=='string')return fail(400,'Invalid request.');
    const respond=(data,cookieValue)=>Response.json(data,{headers:{...security,...(cookieValue?{'Set-Cookie':cookieValue}:{})}});
    if(path==='/session') {
      if(body.action==='logout') {
        if(session)await group.signOut(session);
        return respond({ok:true},cookie('',0));
      }
      const join=body.action==='join';
      if(!join&&body.action!=='login')return fail(400,'Invalid action.');
      const value=String(body.key||'').trim();
      const denied=()=>fail(401,'Check your key or invitation. Invitations expire after 24 hours and work once.');
      if(!(join?/^join_[a-f0-9]{48}$/:/^tempo_[a-f0-9]{48}$/).test(value))return denied();
      const key=join?'tempo_'+secret():value;
      const token=secret();
      const ok=await group.signIn(await hash(key),join?await hash(value):null,await hash(token));
      if(!ok)return denied();
      if(session)await group.signOut(session);
      return respond(join?{key,account:ok}:{account:ok},cookie(token,604800));
    }
    const expected=headers.get('x-tempo-account');
    if(!session||!expected)return fail(401,'Sign in again.');
    if(path==='/group') {
      if(expected!=='owner')return fail(403,'Owner access required.');
      const invite=body.action==='issue'?'join_'+secret():null;
      const info=await group.manage(session,body.action,String(body.target||''),invite?await hash(invite):null);
      if(!info)return fail(403,'Owner access required.');
      if(info.error)return fail(400,info.error);
      return respond({...info,invite});
    }
    const result=await group.friends(session,expected,body);
    if(!result)return fail(401,'Reload to sign in again.');
    return Response.json(result,{status:result.error?400:200,headers:security});
  } catch {
    return fail(503,'Private group unavailable. Try again later.');
  }
}
