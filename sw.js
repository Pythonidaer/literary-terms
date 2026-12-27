const CACHE_PREFIX = "literary-terms-";

const scoped = (path) => new URL(path, self.registration.scope).href;

const readPrecache = async () => {
  const response = await fetch(scoped("./precache.json"), { cache: "no-store" });
  if (!response.ok) throw new Error("Could not load precache list");
  return response.json();
};

const cacheNameFor = (version) => `${CACHE_PREFIX}${version}`;

const shouldCache = (request, response) => {
  if (!response || !(response.ok || response.type === "opaque")) return false;
  const url = new URL(request.url);
  return (
    url.origin === self.location.origin ||
    url.hostname === "fonts.googleapis.com" ||
    url.hostname === "fonts.gstatic.com"
  );
};

const navigationTarget = (request) => {
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return request;
  if (url.pathname.endsWith("/")) {
    return new Request(new URL("index.html", url), request);
  }
  return request;
};

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const { version, assets } = await readPrecache();
      const cache = await caches.open(cacheNameFor(version));
      await cache.addAll(assets.map((asset) => scoped(asset)));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      let current = null;
      try {
        const { version } = await readPrecache();
        current = cacheNameFor(version);
      } catch {
        current = null;
      }
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== current)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  event.respondWith(
    (async () => {
      const lookup = request.mode === "navigate" ? navigationTarget(request) : request;
      const cached = await caches.match(lookup, { ignoreSearch: true });

      const refresh = async () => {
        try {
          const response = await fetch(request);
          if (shouldCache(request, response)) {
            const { version } = await readPrecache();
            const cache = await caches.open(cacheNameFor(version));
            await cache.put(lookup, response.clone());
          }
          return response;
        } catch {
          return null;
        }
      };

      if (cached) {
        event.waitUntil(refresh());
        return cached;
      }

      const fresh = await refresh();
      if (fresh) return fresh;

      if (request.mode === "navigate") {
        const fallback = await caches.match(scoped("./offline.html"));
        if (fallback) return fallback;
      }

      return Response.error();
    })()
  );
});
