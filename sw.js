const version='evopop-'+self.registration.scope+'-v3.1';
const local=['index.html','engine.js','audio.js','app.webmanifest','icon-180.png','icon-192.png','icon-512.png','icon-1024.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(version).then(cache=>cache.addAll(local))));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('evopop-'+self.registration.scope+'-')&&key!==version)await caches.delete(key);
 await self.clients.claim()
})()));
self.addEventListener('fetch',event=>{
 const u=new URL(event.request.url);
 if(event.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return;
 const name=u.pathname.slice(new URL(self.registration.scope).pathname.length)||'index.html';
 if(local.includes(name))event.respondWith(caches.open(version).then(async c=>(await c.match(name))||fetch(event.request)));
});

