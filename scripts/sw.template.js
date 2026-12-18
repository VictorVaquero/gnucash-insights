// Built into /dashboard/sw.js by the offline-shell plugin in vite.config.ts. Caches only the app
// itself; the figures are saved by src/services/offlineCache.ts.
/* global __FILES__ */
const CACHE = "cashpy-shell-__VERSION__";
const FILES = __FILES__;
const INDEX = "/dashboard/index.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("cashpy-shell-") && key !== CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith("/dashboard/") || url.pathname.includes("/api/")) return;
  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(INDEX, { ignoreVary: true })));
    return;
  }
  // Module scripts send an Origin header the precache request did not have, hence ignoreVary.
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((saved) => saved || fetch(request)),
  );
});
