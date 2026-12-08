// Service worker: saves the app's files on the phone so it works offline.
//
// How it works ("network first"):
//   - When you're online, it fetches the newest version and saves a copy.
//   - When you're offline, it uses the saved copy instead.
// So you always get updates when online, and the game still opens offline.

const CACHE_NAME = "noughts-and-crosses-v2";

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

// When the app is first installed, save all the files.
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES_TO_SAVE))
  );
  self.skipWaiting();
});

// Delete saved files from older versions of the app.
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          // Only this game's old caches, so other apps in the repo (like car-checks) keep theirs
          .filter((name) => name.startsWith("noughts-and-crosses-") && name !== CACHE_NAME).map((name) => caches.delete(name))
      )
    )
  );
  self.clients.claim();
});

// Every time the app asks for a file: try the internet first, fall back to the saved copy.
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
