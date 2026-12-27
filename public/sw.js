/* HausBoard-Service-Worker: macht die App installierbar und bereitet Push vor. */
const CACHE_NAME = "hausboard-shell-v2";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

/* Kein Caching: Die App rechnet serverseitig, ein alter Stand wäre schlimmer
   als eine ehrliche Netzwerkfehlermeldung. Activity, Lobby, Verbinden und alle
   APIs gehen immer direkt ins Netz – nie aus einem Cache. */
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  const fresh =
    url.pathname === "/verbinden" ||
    url.pathname.startsWith("/activity") ||
    url.pathname.startsWith("/tv/lobby") ||
    url.pathname.startsWith("/tv/activity") ||
    url.pathname.startsWith("/spiele/") ||
    url.pathname.startsWith("/api/");
  if (fresh) {
    event.respondWith(fetch(request, { cache: "no-store" }));
  }
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = {};
  }
  const title = payload.title || "HausBoard";
  const body = payload.body || "Es gibt etwas Neues im Haushalt.";
  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      tag: payload.tag || "hausboard",
      data: { url: payload.url || "/" },
    }),
  );
});

/* iOS/Chrome können ein Abo erneuern. Dann sofort wieder anmelden. */
self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const old = event.oldSubscription;
      const key = old && old.options && old.options.applicationServerKey;
      if (!key) return;
      try {
        const fresh = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: key,
        });
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(fresh.toJSON()),
        });
      } catch {
        // Beim nächsten Öffnen fragt die App erneut.
      }
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || "/";
  event.waitUntil(
    (async () => {
      const targetUrl = new URL(target, self.location.origin);
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        const clientUrl = new URL(client.url);
        const samePage =
          clientUrl.origin === targetUrl.origin &&
          (targetUrl.pathname === "/" ||
            clientUrl.pathname === targetUrl.pathname ||
            clientUrl.pathname.startsWith(targetUrl.pathname + "/"));
        if (samePage && "focus" in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(target);
      return undefined;
    })(),
  );
});
