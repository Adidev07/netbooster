const CACHE='netbooster-shell-v3';
const FILES=['./','style.css','app.js','dashboard.js','advanced.js','insights.js','measurement.js','meter.js','tools-core.js','diagnostics.js','favicon.svg','manifest.webmanifest','app-icon.svg','methodology/','india/'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('netbooster-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',event=>{
  const url=new URL(event.request.url),base=new URL(self.registration.scope);
  // Never handle remote measurements, diagnostics, query-bearing requests or APIs.
  if(event.request.method!=='GET'||url.origin!==base.origin||!url.pathname.startsWith(base.pathname)||url.search||url.pathname.includes('/api/'))return;
  if(!FILES.some(file=>new URL(file,base).pathname===url.pathname))return;
  event.respondWith(fetch(event.request).then(response=>{
    if(response.ok){const copy=response.clone();event.waitUntil(caches.open(CACHE).then(c=>c.put(event.request,copy)));}return response;
  }).catch(async()=>{const cached=await caches.match(event.request);return cached||new Response('Offline: this page is not cached.',{status:503});}));
});
