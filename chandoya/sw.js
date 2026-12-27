// Keeps the whole app on the phone so it works without internet.
const V='ch-v1';
const FILES=['./','index.html','d3.js','lib/three.min.js','lib/OrbitControls.js','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('ch-')&&k!==V).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// Own files: newest from the internet when there is one, saved copy otherwise. Fonts: saved copy first.
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;const own=new URL(q.url).origin===location.origin;
 const keep=r=>{if(r&&(r.ok||r.type==='opaque')){const c=r.clone();caches.open(V).then(x=>x.put(q,c))}return r};
 e.respondWith(own?fetch(q).then(keep).catch(()=>caches.match(q,{ignoreSearch:true})):caches.match(q).then(r=>r||fetch(q).then(keep)))});
