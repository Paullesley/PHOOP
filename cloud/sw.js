// Public resources only. Never intercept OAuth, API, invite or account-specific responses.
const cacheName='tempo-public-v4';
const assets=['/offline.html','/offline-workout.js','/account.css','/privacy.html','/tempo.webmanifest','/tempo-180.png','/tempo-192.png','/tempo-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets))));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('tempo-public-')&&key!==cacheName)await caches.delete(key);
 await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
 const req=e.request,url=new URL(req.url);
 if(req.method!=='GET'||url.origin!==location.origin||url.search)return;
 const page=req.mode==='navigate'&&url.pathname==='/';
 if(!page&&!assets.includes(url.pathname))return;
 e.respondWith((async()=>{
   try{
     const response=await fetch(req);
     if(!page&&response.ok&&!response.redirected){
       const cache=await caches.open(cacheName);
       await cache.put(url.pathname,response.clone()).catch(()=>{});
     }
     return response;
   }catch{
     return await caches.match(page?'/offline.html':url.pathname,{cacheName})||Response.error();
   }
 })());
});
