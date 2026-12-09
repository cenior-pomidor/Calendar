import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
const files = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  ...["assets", "fonts", "icons"].flatMap((dir) =>
    readdirSync("dist/" + dir).map((f) => "/" + dir + "/" + f),
  ),
];
const version = createHash("sha256")
  .update(
    files.map((f) => (f === "/" ? "" : readFileSync("dist" + f))).join(""),
  )
  .digest("hex")
  .slice(0, 12);
writeFileSync(
  "dist/sw.js",
  `const CACHE='work-calendar-${version}',FILES=${JSON.stringify(files)};
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(FILES))));
self.addEventListener('activate',event=>event.waitUntil(Promise.all([caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('work-calendar-')&&k!==CACHE).map(k=>caches.delete(k)))),self.clients.claim()])));
self.addEventListener('message',e=>{if(e.data?.type==='SKIP_WAITING')self.skipWaiting();});
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(url.origin!==location.origin||url.pathname.startsWith('/api/')||event.request.method!=='GET')return;if(event.request.mode==='navigate'){event.respondWith(caches.match('/index.html').then(hit=>hit||fetch(event.request)));return;}event.respondWith(caches.match(event.request).then(hit=>hit||fetch(event.request)));});
self.addEventListener('push',event=>{let payload={title:'Рабочий календарь',body:'Откройте календарь',url:'/'};try{Object.assign(payload,event.data.json());}catch{}event.waitUntil(self.registration.showNotification(payload.title,{body:payload.body,icon:'/icons/icon-192.png',badge:'/icons/icon-192.png',tag:payload.tag,data:{url:payload.url},actions:[{action:'open',title:'Открыть календарь'}]}));});
self.addEventListener('notificationclick',event=>{event.notification.close();const url=new URL(event.notification.data?.url||'/',self.location.origin);if(url.origin!==self.location.origin)return;event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async clients=>{for(const client of clients){if(new URL(client.url).origin===url.origin){await client.navigate(url.href);return client.focus();}}return self.clients.openWindow(url.href);}));});
`,
);
console.log("PWA shell cached:", version, files.length, "resources");
