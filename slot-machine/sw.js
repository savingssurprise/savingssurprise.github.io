/* Keeps this one page working with no signal.

   Navigations go to the network first and fall back to the cache. Cache-first would
   be faster, but it also means a fix deployed today is invisible to anyone who opened
   the game yesterday until their cache happens to turn over - which is how a tester
   ends up swearing the change was never made. Freshness wins; the cache is the
   fallback, which is all it is needed for.

   Bump CACHE whenever this file changes, so the new worker installs. */
const CACHE = "slot-machine-v5";
const PAGES = ["./", "./index.html"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PAGES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  const navigating = e.request.mode === "navigate" ||
    (e.request.headers.get("accept") || "").includes("text/html");
  if (navigating){
    e.respondWith(
      fetch(e.request)
        .then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put("./index.html", copy)); return r; })
        .catch(() => caches.match("./index.html").then(r => r || caches.match("./")))
    );
    return;
  }
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
