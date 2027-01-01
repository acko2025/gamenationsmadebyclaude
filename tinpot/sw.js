// Offline copy of Tinpot Eleven. Network first, so updates arrive as soon as you are online. Only touches its own caches.
const V='tinpot-1',CORE=['./','index.html','style.css','data.js','engine.js','art.js','view.js','modes.js','ui.js','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('tinpot-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!(u.origin===location.origin||/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)))return;e.respondWith(caches.open(V).then(async c=>{try{const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}catch(x){return(await c.match(e.request,{ignoreSearch:true}))||Response.error()}}))});
