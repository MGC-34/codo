/* Codo — service worker : réseau d'abord, cache en secours, pour fonctionner hors ligne. */
const CACHE = "codo-v3";
const CORE = [
  "./",
  "index.html",
  "css/app.css",
  "icon.svg",
  "manifest.webmanifest",
  "manifest.en.webmanifest",
  "js/util.js",
  "js/config.js",
  "js/highlight.js",
  "js/state.js",
  "js/courses/python.js",
  "js/courses/javascript.js",
  "js/courses/web.js",
  "js/courses/sql.js",
  "js/courses/en/python.js",
  "js/courses/en/javascript.js",
  "js/courses/en/web.js",
  "js/courses/en/sql.js",
  "js/runtimes.js",
  "js/editor.js",
  "js/lesson.js",
  "js/playground.js",
  "js/online.js",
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
  // Seuls les fichiers de l'appli et les polices passent par le cache ; la ligue (Firebase) va directement au réseau.
  const url = new URL(req.url);
  if (url.origin !== location.origin && !url.hostname.startsWith("fonts.")) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req).then((hit) => hit || caches.match("index.html")))
  );
});
