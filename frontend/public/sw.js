// Keeps the field app opening without a network. Scope is /field only.
// The page sends the exact files it loaded; they are stored as one set, so
// the saved page never points at files that were not saved with it.
const CACHE = "field";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("message", (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(e.data.map((url) => new Request(url, { cache: url === "/field" ? "reload" : "default" })));
      const keep = new Set(e.data.map((url) => new URL(url, location.origin).href));
      for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
      e.source?.postMessage("ready-offline");
    })()
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  if (e.request.mode === "navigate") {
    // Weak signal can hang for minutes, so give up after 4 seconds and use the saved page.
    e.respondWith(
      fetch(e.request, { signal: AbortSignal.timeout(4000) }).catch(async () => (await caches.match("/field")) ?? Response.error())
    );
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit ?? fetch(e.request)));
});
