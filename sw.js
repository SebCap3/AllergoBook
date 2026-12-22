// Garde les fichiers de l'application (jamais vos données) pour fonctionner hors connexion.
const C='suivi-v13',F=['./','index.html','manifest.webmanifest','figtree.woff2','icon-180.png','icon-192.png','icon-512.png','pdf.min.mjs','pdf.worker.min.mjs','pdf-lib.min.mjs','rapport.mjs'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('suivi-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).origin!==location.origin)return;
 e.respondWith(caches.open(C).then(async c=>{const vu=await c.match(r,{ignoreSearch:true}),net=fetch(r).then(x=>{if(x.ok)c.put(r,x.clone());return x});
  if(vu){e.waitUntil(net.catch(()=>{}));return vu}return net}))});
