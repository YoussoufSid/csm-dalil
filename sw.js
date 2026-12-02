// Service worker: يجلب أحدث نسخة أولاً متى توفّر الإنترنت، ويستعمل النسخة المحفوظة دون اتصال
const VERSION = "csm-v91";
// Separate namespace prevents V89 clients from deleting the new shell.
const CACHE = "csm-shell-"+VERSION.slice(4);
// Legacy cache pattern: ^csm-v[0-9]+$
const cacheVersion=k=>{const m=/^csm-(?:shell-)?v([0-9]+)$/.exec(k);return m?Number(m[1]):null};
const SHELL = [
  "./", "./index.html", "./app.js", "./firebase-config.js", "./manifest.webmanifest",
  "./logo.png","./mali-flag.svg","./lib/qrcode.js", "./mosque.jpg", "./gate.jpg",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png", "./icons/favicon.png"
];
const RUNTIME_HOSTS = ["www.gstatic.com", "fonts.googleapis.com", "fonts.gstatic.com", "unpkg.com", "cdn.jsdelivr.net"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(path=>new Request(path,{cache:"reload"})))).then(() => self.skipWaiting()));
});
// Older clients can delete the new cache during their legacy refresh.
// Rebuild missing public shell assets after the new page takes control.
let shellRepair=null;
function ensureShell(){
 if(!shellRepair)shellRepair=(async()=>{
  const c=await caches.open(CACHE);
  const missing=[];
  for(const path of SHELL)if(!await c.match(path))missing.push(new Request(path,{cache:"reload"}));
  if(missing.length)await c.addAll(missing);
 })().finally(()=>{shellRepair=null});
 return shellRepair;
}
self.addEventListener("message", e => {
 if(e.data==="skip"){self.skipWaiting();return}
 if(e.data==="ensure-shell")e.waitUntil(ensureShell().then(()=>{if(e.ports[0])e.ports[0].postMessage({version:VERSION,ready:true})}).catch(()=>{if(e.ports[0])e.ports[0].postMessage({version:VERSION,ready:false})}));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => cacheVersion(k)!==null && cacheVersion(k)<cacheVersion(CACHE)).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === self.location.origin;
  if (!same && !RUNTIME_HOSTS.includes(url.hostname)) return;
  if (same && !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
  if (same && url.pathname.endsWith("/version.json")) return; // فحص الإصدار يذهب للشبكة دائماً
  if (same) {
    // ملفات التطبيق: الشبكة أولاً (تصل التحديثات فوراً)، ثم المحفوظ عند انقطاع الاتصال
    e.respondWith(fetch(req, { cache: "no-cache" }).then(async res => {
      if (res && res.ok) { const cp = res.clone(); await caches.open(CACHE).then(c => c.put(req, cp)).catch(()=>{}); }
      return res;
    }).catch(async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(req, {ignoreSearch:true})) || (req.mode === "navigate" ? (await cache.match("./index.html")) || Response.error() : Response.error());
    }));
    return;
  }
  // المكتبات الخارجية: المحفوظ أولاً
  e.respondWith(caches.open(CACHE).then(async cache => {
    const hit = await cache.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res && (res.ok || res.type === "opaque")) cache.put(req, res.clone());
    return res;
  }));
});
