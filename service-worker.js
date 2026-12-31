"use strict";

const CACHE_NAME = "yearly-progress-tracker-v2";
const TRACKER_URL = new URL("tracker.html", self.registration.scope).href;
const APP_SHELL_URLS = [
  TRACKER_URL,
  new URL("manifest.webmanifest", self.registration.scope).href,
  new URL("icons/tracker-192.png", self.registration.scope).href,
  new URL("icons/tracker-512.png", self.registration.scope).href,
  new URL("icons/tracker.svg", self.registration.scope).href,
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_URLS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith("yearly-progress-tracker-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;

  const requestUrl = new URL(request.url);
  const trackerPath = new URL(TRACKER_URL).pathname;
  if (request.mode === "navigate" && requestUrl.pathname === trackerPath) {
    event.respondWith(
      fetch(request)
        .then(async (response) => {
          if (response.ok) {
            try {
              const cache = await caches.open(CACHE_NAME);
              await cache.put(TRACKER_URL, response.clone());
            } catch (error) {
              console.error("Could not update the offline tracker cache:", error);
            }
          }
          return response;
        })
        .catch(async (error) => {
          const cached = await caches.match(TRACKER_URL);
          if (cached) return cached;
          throw error;
        }),
    );
    return;
  }

  if (APP_SHELL_URLS.includes(request.url)) {
    event.respondWith(
      caches.match(request).then((cached) => cached || fetch(request)),
    );
  }
});
