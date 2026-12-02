// Brisic service worker: lets the app open without data and play songs saved for offline.
// - /offline (the saved-songs page) and its scripts are cached when the worker installs.
// - Page loads fall back to /offline when there is no connection.
// - Built scripts and styles (/_next/static, content-hashed) are cached on first use.
const SHELL = "brisic-shell-v1";

async function cacheOfflinePage() {
  const cache = await caches.open(SHELL);
  const res = await fetch("/offline", { cache: "no-store" });
  if (!res.ok) return;
  const html = await res.clone().text();
  await cache.put("/offline", res);
  const assets = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map((m) => m[1]);
  await Promise.all([...new Set(assets)].map((u) => cache.add(u).catch(() => {})));
  await Promise.all(["/manifest.webmanifest", "/assets/logo-b-glow.png"].map((u) => cache.add(u).catch(() => {})));
}

self.addEventListener("install", (e) => {
  e.waitUntil(cacheOfflinePage().catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("brisic-shell-") && k !== SHELL).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/")) {
    e.respondWith((async () => {
      const cache = await caches.open(SHELL);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone()).catch(() => {});
      return res;
    })());
    return;
  }

  if (req.mode === "navigate") {
    e.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (url.pathname === "/offline" && res.ok) (await caches.open(SHELL)).put("/offline", res.clone()).catch(() => {});
        return res;
      } catch {
        return (await caches.match("/offline")) || new Response("You're offline.", { status: 503, headers: { "Content-Type": "text/plain" } });
      }
    })());
  }
});
