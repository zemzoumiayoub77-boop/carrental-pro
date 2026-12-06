/* Hidaya Gestion — service worker: Web Push notifications only (no offline cache). */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Hidaya Prestige Car", body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(data.title || "Hidaya Prestige Car", {
        body: data.body || "",
        icon: "/pwa/icon-192.png",
        badge: "/pwa/icon-192.png",
        tag: data.tag,
        renotify: !!data.tag,
        data: { url: data.url || "/fr/admin" },
      }),
      // Open admin tabs refresh their data (new request appears without reloading).
      self.clients
        .matchAll({ type: "window" })
        .then((windows) => windows.forEach((w) => w.postMessage({ type: "push", title: data.title, body: data.body, url: data.url }))),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/fr/admin", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of windows) {
        if (new URL(w.url).origin === self.location.origin && "focus" in w) {
          await w.focus();
          return w.navigate(url);
        }
      }
      return self.clients.openWindow(url);
    })(),
  );
});
