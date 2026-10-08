const CACHE_PREFIX = "tech-zoo-";
const CACHE_NAME = `${CACHE_PREFIX}v4`;
const SHELL_FILES = [
  "./",
  "index.html",
  "style.css",
  "script.js",
  "modernizr-custom.js",
  "manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);

      await Promise.all(SHELL_FILES.map(async (file) => {
        const url = new URL(file, self.registration.scope).href;
        const response = await fetch(url, { cache: "reload" });

        if (!response.ok) {
          throw new Error(`failed to precache ${url}: ${response.status}`);
        }

        await cache.put(url, response);
      }));

      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(event.request);

        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(event.request, response.clone());
        }

        return response;
      } catch (error) {
        const cached = await caches.match(event.request, { ignoreSearch: true });
        if (cached) {
          return cached;
        }

        if (event.request.mode === "navigate") {
          const fallbackUrl = new URL("./", self.registration.scope).href;
          const fallback = await caches.match(fallbackUrl);
          if (fallback) {
            return fallback;
          }
        }

        throw error;
      }
    })()
  );
});
