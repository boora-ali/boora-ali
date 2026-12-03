// Bump on any caching-behaviour change: activate() deletes every other cache.
const CACHE_NAME = "bora-ali-pwa-v3-calm";
const APP_SHELL = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/offline.html",
  "/bora-ali-mark.svg",
  "/favicon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match("/index.html");
        return cached ?? caches.match("/offline.html");
      })
    );
    return;
  }

  // Cache-first only for content-hashed build output and the app shell.
  // Everything else (tiles proxy, R2 proxy, sitemap, ...) goes straight to network.
  const isHashedAsset = url.pathname.startsWith("/assets/");
  const isShell = APP_SHELL.includes(url.pathname);
  if (!isHashedAsset && !isShell) return;

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;

      return fetch(request)
        .then((response) => {
          // Never persist a script served with a wrong MIME type (e.g. .mjs as
          // application/octet-stream) — it would be replayed forever.
          const type = response.headers.get("Content-Type") ?? "";
          const badScript =
            /\.(m?js)$/.test(url.pathname) && !type.includes("javascript");
          if (response.ok && !badScript) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          if (request.destination === "image") {
            const img = await caches.match("/bora-ali-mark.svg");
            return img ?? new Response("", { status: 503 });
          }
          const offline = await caches.match("/offline.html");
          return offline ?? new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain" } });
        });
    })
  );
});
