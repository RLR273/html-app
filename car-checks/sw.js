// Service worker: saves the app's files on the phone so it works offline.
// "Network first": online, it fetches the newest version and keeps a copy;
// offline, it uses the saved copy. Your dates are in localStorage, not here.

const CACHE_NAME = "car-checks-v2";

const FILES_TO_SAVE = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/app.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES_TO_SAVE)));
  self.skipWaiting();
});

// Delete saved files from older versions of this app (only ones starting "car-checks-",
// so the noughts and crosses game's saved files are left alone).
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) => name.startsWith("car-checks-") && name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() =>
        caches.match(event.request, { ignoreSearch: true }).then(
          (saved) => saved || caches.match("./index.html")
        )
      )
  );
});
