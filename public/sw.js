/* HausBoard-Service-Worker: macht die App installierbar, hält die Shell
   offline bereit und bereitet Push vor. */
const CACHE_NAME = "hausboard-shell-v4";

/* W6 P2 / W9 P2: Start und Einkauf sind die Kernseiten. Alle Shell-Seiten
   (Navigationen außer den immer frischen Pfaden) werden mit demselben
   Netz-zuerst-Muster gehalten: letzter guter Stand, sonst ruhige Offline-Seite. */
const SHELL_PATHS = ["/", "/einkauf"];

const OFFLINE_HTML = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#0b0d10">
<title>HausBoard</title>
<style>
  html, body { margin: 0; min-height: 100%; background: #0b0d10; color: #f2efe9; }
  body { display: flex; align-items: center; justify-content: center; min-height: 100vh;
    font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; padding: 24px; box-sizing: border-box; }
  main { max-width: 28rem; text-align: center; }
  h1 { font-family: "Iowan Old Style", "Palatino Linotype", Georgia, serif; font-weight: 400; font-size: 2rem; margin: 0 0 12px; }
  p { color: #9aa3ad; font-size: 1.125rem; line-height: 1.5; margin: 0 0 24px; }
  a { display: inline-flex; align-items: center; justify-content: center; min-height: 48px; padding: 0 24px;
    border-radius: 16px; background: #c9a227; color: #0b0d10; text-decoration: none; font-size: 1.125rem; font-weight: 600; }
</style>
</head>
<body>
<main>
<h1>Offline</h1>
<p>Kein Netz. Sobald die Verbindung zurück ist, lädt HausBoard den aktuellen Stand.</p>
<a href="/">Erneut versuchen</a>
</main>
</body>
</html>`;

function normalisierePfad(pathname) {
  if (!pathname) return "/";
  if (pathname.length > 1 && pathname.endsWith("/")) return pathname.slice(0, -1);
  return pathname || "/";
}

/* W10 P4: Umleitungs-Aliasse. Next antwortet auf diese Pfade mit einer
   Umleitung (im Service Worker als opake Antwort, daher nicht cachebar).
   Online landet der letzte gute Stand unter dem Zielpfad; offline liefert
   der Alias genau diesen Stand aus, statt auf die ruhige Offline-Seite zu
   fallen. Die Ziele entsprechen den Weiterleitungen in app/(shell)/. */
const ALIAS_ZIELE = {
  "/heute": "/",
  "/rueckblick": "/verlauf",
  "/verwaltung": "/verwalten",
  "/zuruecksetzen": "/einstellungen",
};

function istImmerFrisch(pathname) {
  const p = normalisierePfad(pathname);
  return (
    p === "/verbinden" ||
    p === "/activity" ||
    p.startsWith("/activity/") ||
    p.startsWith("/tv") ||
    p.startsWith("/spiele/") ||
    p === "/dev" ||
    p.startsWith("/dev/") ||
    p.startsWith("/api/")
  );
}

/* W9 P2: Jede Shell-Seite außer den immer frischen Pfaden darf offline als
   letzter guter Stand erscheinen. */
function istShellPfad(pathname) {
  return !istImmerFrisch(pathname);
}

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

/* Start und Einkauf: erst Netz, dann letzter guter Stand aus dem Cache,
   sonst die ruhige Offline-Seite. Nie ein alter Stand ohne Hinweis.
   Activity, Lobby, Verbinden, TV, Spiele und alle APIs gehen immer direkt
   ins Netz – nie aus einem Cache. */
async function shellAntwort(request) {
  const url = new URL(request.url);
  const key = normalisierePfad(url.pathname);
  try {
    const antwort = await fetch(request);
    if (antwort && antwort.ok) {
      try {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(key, antwort.clone());
      } catch {
        // Ohne Cache bleibt die Antwort trotzdem gültig.
      }
    }
    return antwort;
  } catch {
    try {
      const cache = await caches.open(CACHE_NAME);
      const alt = await cache.match(key, { ignoreVary: true });
      if (alt) return alt;
      const ziel = ALIAS_ZIELE[key];
      if (ziel) {
        const zielStand = await cache.match(ziel, { ignoreVary: true });
        if (zielStand) return zielStand;
      }
    } catch {
      // Kein Cache verfügbar.
    }
    return new Response(OFFLINE_HTML, {
      status: 200,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}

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
  if (istImmerFrisch(url.pathname)) {
    event.respondWith(fetch(request, { cache: "no-store" }));
    return;
  }
  // W9 P2: Gebündelte statische Dateien (JS, CSS, Icons) kommen zuerst aus dem
  // Cache, damit ein offline geladener Stand auch ohne Browser-Cache vollständig ist.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      (async () => {
        try {
          const cache = await caches.open(CACHE_NAME);
          const treffer = await cache.match(request, { ignoreVary: true });
          if (treffer) return treffer;
          const antwort = await fetch(request);
          if (antwort && antwort.ok) {
            try {
              await cache.put(request, antwort.clone());
            } catch {
              // Ohne Cache bleibt die Antwort trotzdem gültig.
            }
          }
          return antwort;
        } catch {
          return fetch(request);
        }
      })(),
    );
    return;
  }
  if (request.mode === "navigate" && istShellPfad(url.pathname)) {
    event.respondWith(shellAntwort(request));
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
