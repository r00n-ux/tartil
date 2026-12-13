/* Tartîl service worker: the app shell works offline; CDN and ONNX runtime files are kept once fetched.
   The model and the Quran reference are cached by the Tilawa engine itself (Cache API "tilawa-models"). */
const SHELL = "tartil-shell-1f19b24ed976";
const RUNTIME = "tartil-runtime-v1";
const FILES = [
 "./",
 "./app-5M5WIYVG.js",
 "./apple-touch-icon.png",
 "./icon-192.png",
 "./icon-512.png",
 "./index.html",
 "./manifest.webmanifest",
 "./maskable-512.png",
 "./mushaf-1405-5AU63U5X.js",
 "./mushaf-1421-QT2YPG5S.js",
 "./styles-f5876c93.css",
 "./web-IDACI262.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("tartil-shell-") && k !== SHELL) await caches.delete(k);
    await self.clients.claim();
  })());
});

const RUNTIME_HOSTS = ["cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // Pages: network first (to pick up updates), the cached shell when offline.
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(async () => (await caches.match("./index.html", { ignoreSearch: true })) ?? (await caches.match("./"))));
    return;
  }

  // Same-origin shell files: cache first.
  if (url.origin === self.location.origin) {
    event.respondWith(caches.match(req, { ignoreSearch: true }).then((hit) => hit ?? fetch(req)));
    return;
  }

  // ONNX Runtime's .wasm from tilawa.dev, onnxruntime-web from jsDelivr, the Quran font: versioned, kept once fetched.
  const runtime = RUNTIME_HOSTS.includes(url.hostname) || (url.hostname === "tilawa.dev" && url.pathname.includes("/runtime/"));
  if (runtime) {
    event.respondWith((async () => {
      const cache = await caches.open(RUNTIME);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok && (res.type === "cors" || res.type === "basic")) await cache.put(req, res.clone());
      return res;
    })());
  }
  // Everything else (model, reference: cached by the engine) goes to the network untouched.
});
