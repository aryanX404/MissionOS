// MissionOS service worker: keeps the app shell (HTML, JS, CSS, icons,
// fonts) so the app opens without a connection. Data isn't cached here: the
// app keeps today's plan in localStorage and queues ticks made offline
// (src/utils/cache.js, src/utils/outbox.js).
//
// Pages: network first (so a new version shows at once), cached copy offline.
// Hashed build files (/assets/*), icons and fonts: cache first.
// Bump VERSION to drop old caches.

const VERSION = "v3";
const SHELL = `missionos-shell-${VERSION}`;
const RUNTIME = `missionos-runtime-${VERSION}`;
const PRECACHE = ["/", "/index.html", "/manifest.webmanifest", "/favicon.svg", "/icons/icon-192.png", "/icons/icon-512.png"];

// In development this worker only shows reminders and caches nothing.
const DEV = new URL(self.location.href).searchParams.has("dev");

self.addEventListener("install", (event) => {
  event.waitUntil(
    (DEV ? Promise.resolve() : caches.open(SHELL).then((cache) => cache.addAll(PRECACHE))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== SHELL && k !== RUNTIME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Class reminders, sent by the server (server/services/classReminders.js):
// { title, body, tag, url }
self.addEventListener("push", (event) => {
  const { title = "MissionOS", body = "", tag, url = "/" } = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      data: { url },
      vibrate: [120, 60, 120],
    }),
  );
});

// Tapping it opens the page in the MissionOS tab that's already open, or a new one.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const [open] = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (!open) return self.clients.openWindow(url);
      await open.focus();
      // navigate() only works for pages this worker controls.
      return open.navigate(url).catch(() => self.clients.openWindow(url));
    })(),
  );
});

const isFont = (url) => url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com";

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (DEV || request.method !== "GET") return;
  const url = new URL(request.url);

  // Every route of the app is index.html (a single-page app).
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL).then((cache) => cache.put("/index.html", copy));
          return response;
        })
        .catch(() => caches.match("/index.html")),
    );
    return;
  }

  const sameOrigin = url.origin === self.location.origin;
  if ((sameOrigin && (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/"))) || isFont(url)) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((response) => {
            if (response.ok || response.type === "opaque") {
              const copy = response.clone();
              caches.open(RUNTIME).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
  // Everything else (the API) goes to the network as usual.
});
