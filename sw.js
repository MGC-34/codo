/* Codo — service worker : réseau d'abord, cache en secours, pour fonctionner hors ligne. */
const CACHE = "codo-v1";
const CORE = [
  "./",
  "index.html",
  "css/app.css",
  "icon.svg",
  "manifest.webmanifest",
  "js/util.js",
  "js/highlight.js",
  "js/state.js",
  "js/courses/python.js",
  "js/courses/javascript.js",
  "js/courses/web.js",
  "js/courses/sql.js",
  "js/runtimes.js",
  "js/editor.js",
  "js/lesson.js",
  "js/playground.js",
  "js/app.js",
  "vendor/skulpt.min.js",
  "vendor/skulpt-stdlib.js",
  "vendor/sql-asm.js",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok && (new URL(req.url).origin === location.origin || req.url.startsWith("https://fonts."))) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("index.html")))
  );
});
