/* Finance Pro service worker: offline app shell + last-viewed pages. Hand-written, no build step. */
// One cache generation per deploy: the page registers /sw.js?v=<build id>, so every deploy installs a fresh worker.
const VERSION = new URL(self.location.href).searchParams.get("v") || "v3";
const SHELL = `shell-${VERSION}`;
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const PRECACHE = ["/offline", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/apple-touch-icon.png"];
const MAX_PAGES = 30;

self.addEventListener("install", (e) => {
  // Take over right away: navigations are network-first, so a newer worker is never risky.
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![SHELL, PAGES, ASSETS].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function trim(cacheName, max) {
  const c = await caches.open(cacheName);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return; // never cache API / MCP

  // Immutable build assets + icons: cache-first
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || /\.(png|svg|woff2?|ico)$/.test(url.pathname)) {
    e.respondWith(
      caches.open(ASSETS).then(async (c) => {
        const hit = await c.match(req);
        if (hit) return hit;
        const res = await fetch(req);
        if (res.ok) c.put(req, res.clone());
        return res;
      }),
    );
    return;
  }

  // Page navigations (and RSC requests): network-first, fall back to last-viewed copy, then /offline.
  // The response is handed to the page immediately (so it streams); the offline copy is written in the
  // background. Awaiting cache.put first made every tab wait for the whole page to download.
  // Prefetches are not stored: they'd evict real pages and cost a cache write per link on screen.
  const isNav = req.mode === "navigate";
  const isRsc = req.headers.get("RSC") === "1";
  const isPrefetch = req.headers.get("Next-Router-Prefetch") === "1" || req.headers.get("Purpose") === "prefetch";
  if (isNav || isRsc) {
    e.respondWith(
      (async () => {
        try {
          const res = await fetch(req);
          if (res.ok && !res.redirected && url.pathname !== "/login" && !isPrefetch) {
            const copy = res.clone();
            e.waitUntil(caches.open(PAGES).then((c) => c.put(req, copy)).then(() => trim(PAGES, MAX_PAGES)).catch(() => {}));
          }
          return res;
        } catch {
          const c = await caches.open(PAGES);
          const hit = (await c.match(req)) || (isNav ? await c.match(req, { ignoreSearch: true }) : undefined);
          if (hit) return hit;
          if (isNav) return (await caches.match("/offline")) || new Response("Offline", { status: 503 });
          return new Response("", { status: 503 });
        }
      })(),
    );
  }
});

self.addEventListener("message", (e) => {
  if (e.data === "clear-pages") caches.delete(PAGES); // called on logout
});
