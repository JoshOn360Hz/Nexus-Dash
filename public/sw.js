const version = "nexus-v1";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      let c = await caches.open(version),
        page = await fetch("/", { cache: "reload" });
      let html = await page.clone().text();
      await c.addAll([
        "/brands/HA.png",
        "/brands/HB.png",
        "/brands/SB.jpg",
        "/brands/Protect.png",
        "/alpine.svg",
        "/dunes.svg",
        "/aurora.svg",
        "/tide.svg",
        "/eclipse.svg",
        "/silk.svg",
        ...Array.from(html.matchAll(/"([/]assets[/][^"]+)"/g), (m) => m[1]),
      ]);
      await c.put("/", page);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  let u = new URL(e.request.url);
  if (u.origin !== location.origin || u.pathname.startsWith("/api/")) return;
  e.respondWith(
    fetch(e.request).catch(() =>
      caches.match(e.request, { cacheName: version, ignoreSearch: true }),
    ),
  );
});
