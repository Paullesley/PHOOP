'use strict';
// Derive a distinct non-exportable local encryption key from the random login secret.
// Never store the sign-in secret in web storage or use its server-side digest as a key.
const tempoVault=(()=>{
 const bytes=s=>new TextEncoder().encode(s);
 function keyStore(id,op,value){
   return new Promise((resolve,reject)=>{
     const db=indexedDB.open('tempo.keys',1);
     db.onupgradeneeded=()=>db.result.createObjectStore('vault');
     db.onerror=()=>reject(db.error);
     db.onsuccess=()=>{
       const tx=db.result.transaction('vault',op==='get'?'readonly':'readwrite');
       const store=tx.objectStore('vault');
       const req=op==='put'?store.put(value,id):store[op](id);
       tx.oncomplete=()=>resolve(req.result);
       tx.onabort=()=>reject(tx.error);
       db.result.close();
     };
   });
 }
 async function unlock(id,secret) {
   const raw=await crypto.subtle.importKey('raw',bytes(secret),'HKDF',false,['deriveKey']);
   const key=await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt:bytes('tempo-log-v1/'+id),info:bytes(location.origin)},raw,
     {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
   await keyStore(id,'put',key);
 }
 async function encrypt(key,id,tag,plain) {
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const sealed=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:bytes(id+'/'+tag)},key,plain);
   const result=new Uint8Array(12+sealed.byteLength);
   result.set(iv);result.set(new Uint8Array(sealed),12);return result;
 }
 function decrypt(key,id,tag,blob) {
   return crypto.subtle.decrypt({name:'AES-GCM',iv:blob.slice(0,12),additionalData:bytes(id+'/'+tag)},key,blob.slice(12));
 }
 return {unlock,encrypt,decrypt,get:id=>keyStore(id,'get'),forget:id=>keyStore(id,'delete')};
})();
