/* EVANA LUXE — cache (service worker)
   - pictures (images folder, .webp .jpg .png ...)  : kept on the phone, shown at once (cache first)
   - style.css / .js files                          : shown at once, updated quietly in the background
   - products.json and the pages                    : always fresh from the internet (cache is only a backup if offline)
   If you REPLACE a picture but keep the same file name, change the number below (v1 -> v2) and push:
   every phone then forgets the old pictures. */
const VERSION = "v1";
const IMAGES = "evana-img-" + VERSION;
const FILES = "evana-files-" + VERSION;
const PAGES = "evana-pages-" + VERSION;

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
        const keep = [IMAGES, FILES, PAGES];
        for (const key of await caches.keys()) {
            if (key.startsWith("evana-") && !keep.includes(key)) await caches.delete(key);
        }
        await self.clients.claim();
    })());
});

async function cacheFirst(request, name) {
    const cache = await caches.open(name);
    const hit = await cache.match(request);
    if (hit) return hit;
    const response = await fetch(request);
    if (response && response.status === 200) cache.put(request, response.clone());
    return response;
}

async function staleWhileRevalidate(request, name) {
    const cache = await caches.open(name);
    const hit = await cache.match(request);
    const update = fetch(request).then((response) => {
        if (response && response.status === 200) cache.put(request, response.clone());
        return response;
    }).catch(() => hit);
    return hit || update;
}

async function networkFirst(request, name) {
    const cache = await caches.open(name);
    try {
        const response = await fetch(request);
        if (response && response.status === 200) cache.put(request, response.clone());
        return response;
    } catch (error) {
        const hit = await cache.match(request);
        if (hit) return hit;
        throw error;
    }
}

self.addEventListener("fetch", (event) => {
    const request = event.request;
    if (request.method !== "GET") return;
    const url = new URL(request.url);
    if (url.origin !== self.location.origin) return;      // Firebase, Cloudinary, Telegram... are never touched
    if (request.headers.has("range")) return;             // video parts

    const path = url.pathname.toLowerCase();
    if (/\.(webp|jpe?g|png|gif|svg|avif|ico)$/.test(path)) {
        event.respondWith(cacheFirst(request, IMAGES));
    } else if (/\.(css|js)$/.test(path) && !path.endsWith("/sw.js")) {
        event.respondWith(staleWhileRevalidate(request, FILES));
    } else if (path.endsWith(".json") || path.endsWith(".html") || path.endsWith("/")) {
        event.respondWith(networkFirst(request, PAGES));
    }
});
