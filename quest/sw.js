/* Chore Quest keeps its own worker and its own cache, deliberately separate
   from the shop-wide one: SHELL goes through cache.addAll, where a single 404
   rejects the whole thing, and a mistake here must not take offline down for
   every other game in the shop.
   Network first, cache as the fallback: cache-first meant a fix could ship and
   stay invisible to anyone who had opened the game once. */
const CACHE = "quest-v1";
const SHELL = ["./", "./index.html", "./game.js", "./icon.svg", "./manifest.webmanifest",
               "../core/app.css", "../core/engine.js", "../core/app.js", "../core/fun.js"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(
    fetch(e.request).then(r => {
      if (r && r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request).then(r => r || caches.match("./index.html")))
  );
});
