const CACHE = "catalan-vocab-app-v23";
const PUBLIC = [
  "/manifest.webmanifest",
  "/fonts/story.woff2",
  ...[382, 383, 375, 379, 372, 380, 374, 378, 381, 370, 377].map((name) => "/story/" + name + "-night.webp"),
  "/story/walnut.webp",
  "/catala.webp",
  "/wordlist.csv",
  "/mark.svg",
  "/cat-dark-touch.png",
  "/cat-day.png",
  "/cat-night.png",
  "/icon.svg",
  "/icon-192.png",
  "/icon-512.png",
  "/apple-touch-icon.png"
];

// Cache the HTML with its matching Next.js chunks even on the first uncontrolled visit.
async function installShell() {
  const cache = await caches.open(CACHE);
  const page = await fetch("/", { cache: "reload" });
  if (!page.ok) throw new Error("Cannot fetch app shell");
  const html = await page.clone().text();
  const assets = new Set(PUBLIC);
  for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) assets.add(match[1]);
  await cache.addAll([...assets]);
  const styles = [...assets].filter((url) => url.includes(".css"));
  const fonts = new Set();
  for (const url of styles) {
    const css = await (await cache.match(url)).text();
    for (const match of css.matchAll(/url\(["']?([^"')]+\.woff2)["']?\)/g)) {
      const font = new URL(match[1], new URL(url, self.location.origin));
      if (font.origin === self.location.origin && font.pathname.includes("-latin-")) fonts.add(font.href);
    }
  }
  await cache.addAll([...fonts]);
  await cache.put("/", page);
  await self.skipWaiting();
}

self.addEventListener("install", (event) => event.waitUntil(installShell()));
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith("catalan-vocab-app-") && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })()
  )
);

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  const navigation = request.mode === "navigate" && url.pathname === "/";
  const chunk = url.pathname.startsWith("/_next/static/");
  if (!navigation && !chunk && !PUBLIC.includes(url.pathname)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const key = navigation ? "/" : request;
      const cached = await cache.match(key);
      // Each install caches the shell and its matching chunks together.
      // Let the browser update the worker without blocking the first paint.
      if (navigation && !url.search && cached) return cached;
      // The drawings and the local greeting font are refreshed together on install.
      if (cached && (chunk || url.pathname.startsWith("/story/") || url.pathname === "/fonts/story.woff2"))
        return cached;
      try {
        const response = await fetch(request);
        if (response.ok && !response.redirected) {
          try {
            await cache.put(key, response.clone());
          } catch {
            /* Storage may be full. */
          }
        }
        return response.ok ? response : cached || response;
      } catch {
        return cached || Response.error();
      }
    })()
  );
});
