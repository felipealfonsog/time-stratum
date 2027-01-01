const CACHE='time-stratum-v0.4.1';
const RELEASE='assets/v0.4.1/';
const SHELL=['./','index.html',...['style.css','app.js','clock.js','wake.js','web-time.js'].map(x=>RELEASE+x),'assets/icon.svg','assets/icon-192.png','assets/icon-512.png','manifest.webmanifest'];
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(SHELL.map(path=>new Request(new URL(path,self.registration.scope),{cache:'reload'})));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  await Promise.all((await caches.keys()).filter(k=>k.startsWith('time-stratum-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==self.location.origin||u.pathname.includes('/api/'))return;
  const scope=new URL(self.registration.scope);
  if(!u.pathname.startsWith(scope.pathname))return;
  const key=u.pathname.slice(scope.pathname.length);
  if(e.request.mode==='navigate'){
    e.respondWith(fetch(e.request,{cache:'no-store'}).catch(async()=>await (await caches.open(CACHE)).match('index.html')||Response.error()));
  }else if(key.startsWith(RELEASE)||SHELL.includes(key)){
    e.respondWith((async()=>await (await caches.open(CACHE)).match(e.request)||fetch(e.request,{cache:'reload'}))());
  }
});
