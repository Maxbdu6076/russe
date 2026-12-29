/* Fonctionnement hors connexion.
   Les pages (index.html, app.html) : on essaie d'abord le réseau pour avoir la dernière version,
   puis on retombe sur la copie gardée sur l'appareil si le réseau est absent ou lent.
   Les autres fichiers (icônes…) : copie locale d'abord, mise à jour en arrière-plan. */
const VERSION = "ru-v7";
const FILES = ["./", "index.html", "app.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === "navigate" || /\.html$|version\.json$/.test(new URL(req.url).pathname);
  e.respondWith(
    caches.open(VERSION).then(async (cache) => {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (isPage) {
        try {
          const res = await Promise.race([
            fetch(req),
            new Promise((_, no) => setTimeout(() => no(new Error("lent")), 4000)),
          ]);
          if (res && res.ok) cache.put(req, res.clone());
          return res;
        } catch (err) {
          return hit || fetch(req);
        }
      }
      const net = fetch(req)
        .then((res) => { if (res && res.ok) cache.put(req, res.clone()); return res; })
        .catch(() => hit);
      return hit || net;
    })
  );
});
