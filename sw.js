/* SurpriseGames offline support: keep a copy of the games after the first visit.
   Always try the network first so fixes arrive; fall back to the saved copy when offline. */
const CACHE = "ss-v10";
/* Every path here must exist: cache.addAll() rejects as a whole if one 404s, which would
   silently kill offline support for every game. testmode.js is a development file that is
   stripped from the release, so it must never be listed. */
const SHELL = ["./core/app.css", "./core/app.js", "./core/fun.js", "./core/engine.js",
               "./core/maplayout.js",
               "./core/spotengine.js", "./core/spotitems.js", "./core/spoticons.js",
               "./roulette/", "./roulette/game.js", "./slots/", "./slots/game.js", "./jar/", "./jar/game.js"];
self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(fetch(req).then(r => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then(x => x.put(req, c)); } return r; })
    .catch(() => caches.match(req, { ignoreSearch: true })));
});
