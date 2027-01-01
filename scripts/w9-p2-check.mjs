#!/usr/bin/env node
/**
 * Welle W9 – P2: Echte Sichtprüfung (ohne echtes Gerät).
 *
 * Prüft im echten Browser (Harness mit DB, Build, Server, Chromium):
 *  (a) Update-Hinweis in emulierter installierter PWA (display-mode: standalone):
 *      echter neuer Service Worker (erhöhter Cache-Name), Banner
 *      „Neue Fassung bereit.", Knöpfe ≥ 44×44, „Später" ohne Neuladen,
 *      „Neu laden" lädt neu und aktiviert den neuen Cache.
 *  (b) Flugmodus-Simulation (ctx.setOffline) für ALLE erreichbaren Shell-Routen
 *      unter app/(shell)/: online einmal laden, dann offline jede Route:
 *      letzter guter Stand oder ruhige Offline-Seite, keine Browser-
 *      Fehlerseite, kein Überlauf; ruhiger Offline-Streifen sichtbar; eine nie
 *      besuchte Shell-Route zeigt die ruhige Offline-Seite; /api bleibt im Netz.
 *  (c) Nach Reconnect (ctx.setOffline(false)): navigator.onLine true, Streifen
 *      verschwindet ohne Neuladen, /api/events antwortet wieder 200, Seite neu
 *      geladen zeigt den aktuellen Stand.
 *
 * Protokoll: docs/pwa-pruefung-ergebnis.md
 * Aufruf: node scripts/w9-p2-check.mjs
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DEPS = "/tmp/chromedeps/root";
if (fs.existsSync(`${DEPS}/usr/lib/x86_64-linux-gnu`)) {
  process.env.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH || `${DEPS}/usr/lib/x86_64-linux-gnu:${DEPS}/lib/x86_64-linux-gnu`;
  process.env.FONTCONFIG_PATH =
    process.env.FONTCONFIG_PATH || (fs.existsSync("/tmp/chromedeps/etc/fonts") ? "/tmp/chromedeps/etc/fonts" : `${DEPS}/etc/fonts`);
}

const { chromium } = await import("playwright");
const { startTvCheck } = await import("./lib/tv-check-env.mjs");

const startedAt = Date.now();
const results = [];
const details = {};
function pruefe(name, ok, info) {
  results.push({ name, ok: Boolean(ok), info: String(info ?? "") });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${info ? ` · ${info}` : ""}`);
}

/** Alle erreichbaren Shell-Seiten (app/(shell)/…/page.tsx, ohne /dev und ohne [game]). */
const SHELL_ROUTES = [
  "/",
  "/activity-begriffe",
  "/alltag",
  "/ausgaben",
  "/bereich/charaktere",
  "/bereich/einkauf",
  "/bereich/einstellungen",
  "/bereich/haushalt",
  "/bereich/muell",
  "/bereich/spiele",
  "/bereich/spiele/einzelspiel",
  "/bereich/verwaltung",
  "/bestaetigen",
  "/einkauf",
  "/einstellungen",
  "/figur",
  "/gast-info",
  "/haushalt",
  "/heute",
  "/kalender",
  "/konto",
  "/mehr",
  "/meine",
  "/muell",
  "/papierkorb",
  "/personen",
  "/rueckblick",
  "/tage",
  "/verwalten",
  "/verwaltung",
  "/vorlagen",
  "/woche",
  "/woche/pack",
  "/woche/zug",
  "/wochenrueckblick",
  "/zuruecksetzen",
];
// Nur offline getestet, nie vorher online besucht: muss die ruhige Offline-Seite zeigen.
const UNBESUCHT = "/papierkorb";

const { base, states, cleanup } = await startTvCheck({
  stateSpecs: { W9_ADMIN: "admin" },
});

const HEUTE = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
const HIDE_ON_START = (dayKey) => {
  try {
    window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    window.localStorage.setItem("hausboard.auftritt.tag.v1", dayKey);
    for (const id of ["nico", "selina", "lukas", "gast"]) {
      window.localStorage.setItem(`hausboard.begruessung.handy.${id}`, dayKey);
      window.localStorage.setItem(`hausboard.begruessung.tv.${id}`, dayKey);
    }
  } catch {
    // egal
  }
};

const swPath = path.join(ROOT, "public", "sw.js");
let swOriginal = null;
let browser;

const handyOptions = {
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 2.625,
  isMobile: true,
  hasTouch: true,
  locale: "de-DE",
};

async function waitController(page) {
  return page
    .evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      await navigator.serviceWorker.ready;
      if (navigator.serviceWorker.controller) return true;
      await new Promise((resolve) => {
        const t = setTimeout(resolve, 6000);
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => {
            clearTimeout(t);
            resolve();
          },
          { once: true },
        );
      });
      return Boolean(navigator.serviceWorker.controller);
    })
    .catch(() => false);
}

async function ensureController(page) {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  let controlled = await waitController(page);
  if (!controlled) {
    await page.reload({ waitUntil: "domcontentloaded" });
    controlled = await waitController(page);
  }
  if (controlled) {
    // Eine Navigation mit steuerndem Service Worker, damit der Cache sicher gefüllt ist.
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(500);
  }
  return controlled;
}

const schlaf = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Liest den Seitentext; wartet, wenn eine Umleitung den Kontext neu aufbaut. */
async function leseTextSicher(page) {
  for (let versuch = 0; versuch < 4; versuch += 1) {
    try {
      return await leseText(page);
    } catch (error) {
      if (!/Execution context was destroyed|Cannot find context|navigation/i.test(String(error?.message ?? error))) throw error;
      await schlaf(350);
      await page.waitForLoadState("domcontentloaded", { timeout: 8000 }).catch(() => undefined);
    }
  }
  return null;
}

const leseText = (page) =>
  page.evaluate(() => {
    const text = (document.body?.innerText ?? "").replace(/\s+/g, " ").trim();
    return {
      text: text.slice(0, 240),
      len: text.length,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      titel: document.title,
      offstreif: Boolean(document.querySelector("[data-offline-streifen]")),
      onLine: navigator.onLine,
      url: location.pathname,
    };
  });

function istBrowserFehler(text) {
  return /This site can.t be reached|ERR_INTERNET_DISCONNECTED|ERR_FAILED|Nicht erreichbar|Diese Seite kann nicht|Error 404|404 This page/i.test(text);
}

function istRuhigeOfflineSeite(text) {
  return /^Offline\b/.test(text) && /Kein Netz/i.test(text);
}

try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

  // -------------------------------------------------------------------------
  // (a) Update-Hinweis in emulierter installierter PWA (standalone)
  // -------------------------------------------------------------------------
  {
    swOriginal = fs.readFileSync(swPath, "utf8");
    const originalName = (swOriginal.match(/const CACHE_NAME = "([^"]+)"/) ?? [])[1];
    if (!originalName) throw new Error("CACHE_NAME in public/sw.js nicht gefunden.");
    const bump = (name, plus) => name.replace(/v(\d+)$/, (_, n) => `v${Number(n) + plus}`);
    const nextName = bump(originalName, 1);
    const thirdName = bump(originalName, 2);

    const ctx = await browser.newContext({ ...handyOptions, storageState: states.W9_ADMIN });
    await ctx.addInitScript(HIDE_ON_START, HEUTE);
    await ctx.addInitScript(() => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = (query) => {
        if (typeof query === "string" && query.includes("display-mode: standalone")) {
          return {
            matches: true,
            media: query,
            onchange: null,
            addListener() {},
            removeListener() {},
            addEventListener() {},
            removeEventListener() {},
            dispatchEvent() {
              return false;
            },
          };
        }
        return original(query);
      };
      try {
        Object.defineProperty(navigator, "standalone", { get: () => true, configurable: true });
      } catch {
        // egal
      }
    });
    const page = await ctx.newPage();
    try {
      const controlled = await ensureController(page);
      const standalone = await page.evaluate(() => window.matchMedia("(display-mode: standalone)").matches);
      await page.waitForTimeout(900);
      const cacheVorher = await page.evaluate(async () => (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")));
      pruefe(
        "PWA-Emulation standalone aktiv",
        controlled && standalone === true && cacheVorher.includes(originalName),
        `controller=${controlled}, standalone=${standalone}, Cache=${cacheVorher.join(",") || "keine"}`,
      );

      await page.evaluate(() => {
        window.__w9Marker = "alt";
      });
      fs.writeFileSync(swPath, swOriginal.replace(originalName, nextName));
      await page.waitForTimeout(1100);
      await page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await reg.update();
      });
      let banner = false;
      try {
        await page.waitForSelector("[data-update-hinweis]", { state: "visible", timeout: 15000 });
        banner = true;
      } catch {
        banner = false;
      }
      const bannerText = banner
        ? (await page.locator("[data-update-hinweis]").innerText()).replace(/\s+/g, " ").trim()
        : "";
      const knoepfe = banner
        ? await page.evaluate(() =>
            Array.from(document.querySelectorAll("[data-update-hinweis] button")).map((el) => {
              const r = el.getBoundingClientRect();
              return { text: el.textContent?.trim(), w: Math.round(r.width), h: Math.round(r.height) };
            }),
          )
        : [];
      details.update = { originalName, nextName, thirdName, bannerText, knoepfe };
      pruefe(
        "Update-Banner in installierter PWA",
        banner && /Neue Fassung bereit/.test(bannerText),
        `Banner: „${bannerText}“ (neue Fassung ${nextName})`,
      );
      pruefe(
        "Update-Knöpfe ≥ 44×44",
        knoepfe.length >= 2 && knoepfe.every((b) => b.w >= 44 && b.h >= 44),
        knoepfe.map((b) => `${b.text} ${b.w}×${b.h}`).join(", ") || "keine Knöpfe",
      );

      if (banner) {
        await page.click("[data-update-spaeter]");
        await page.waitForTimeout(400);
        const nachSpaeter = await page.evaluate(() => ({
          banner: Boolean(document.querySelector("[data-update-hinweis]")),
          marker: window.__w9Marker ?? null,
          onLine: navigator.onLine,
        }));
        details.update.spaeter = nachSpaeter;
        pruefe(
          "Später schließt das Banner ohne Neuladen",
          !nachSpaeter.banner && nachSpaeter.marker === "alt" && nachSpaeter.onLine === true,
          `Banner=${nachSpaeter.banner}, Marker=${nachSpaeter.marker}, onLine=${nachSpaeter.onLine}`,
        );

        // Zweite neue Fassung anbieten, dann „Neu laden“.
        await page.reload({ waitUntil: "domcontentloaded" });
        await page.waitForTimeout(900);
        fs.writeFileSync(swPath, swOriginal.replace(originalName, thirdName));
        await page.waitForTimeout(1100);
        await page.evaluate(async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
        });
        let banner2 = false;
        try {
          await page.waitForSelector("[data-update-hinweis]", { state: "visible", timeout: 15000 });
          banner2 = true;
        } catch {
          banner2 = false;
        }
        pruefe("Zweites Update-Banner erscheint", banner2, `sichtbar=${banner2}, neue Fassung ${thirdName}`);
        if (banner2) {
          await page.evaluate(() => {
            window.__w9ReloadMarker = "da";
          });
          await Promise.all([
            page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => null),
            page.click("[data-update-neu]"),
          ]);
          await page.waitForTimeout(1600);
          let nach = await page.evaluate(async () => ({
            marker: window.__w9ReloadMarker ?? null,
            caches: (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")),
            controller: Boolean(navigator.serviceWorker.controller),
          }));
          // Der neue Worker kann direkt nach dem Neuladen aktiv werden und den
          // alten Cache räumen; ein weiterer Aufruf füllt seinen Cache wieder.
          for (let versuch = 0; versuch < 3 && nach.marker === null && !nach.caches.includes(thirdName); versuch += 1) {
            await page.waitForTimeout(900);
            await page.reload({ waitUntil: "domcontentloaded" });
            await page.waitForTimeout(1600);
            nach = await page.evaluate(async () => ({
              marker: window.__w9ReloadMarker ?? null,
              caches: (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")),
              controller: Boolean(navigator.serviceWorker.controller),
            }));
          }
          details.update.neuLaden = nach;
          pruefe(
            "Neu laden lädt neu und aktiviert den neuen Cache",
            nach.marker === null && nach.caches.includes(thirdName) && nach.controller === true,
            `Marker=${nach.marker ?? "weg"}, Caches=${nach.caches.join(",") || "keine"}, controller=${nach.controller}`,
          );
        }
      }
    } catch (error) {
      pruefe("Update-Hinweis in installierter PWA", false, String(error?.message ?? error).slice(0, 180));
    } finally {
      if (swOriginal) fs.writeFileSync(swPath, swOriginal);
    }
    await ctx.close().catch(() => undefined);
  }

  // -------------------------------------------------------------------------
  // (b) Flugmodus-Simulation offline für alle Shell-Routen
  // -------------------------------------------------------------------------
  {
    const ctx = await browser.newContext({ ...handyOptions, storageState: states.W9_ADMIN });
    await ctx.addInitScript(HIDE_ON_START, HEUTE);
    const page = await ctx.newPage();
    try {
      const controlled = await ensureController(page);
      const shellCache = await page.evaluate(async () => {
        const names = (await caches.keys()).filter((n) => n.startsWith("hausboard-shell"));
        return names;
      });

      // Online: jede Shell-Route einmal laden, damit der letzte gute Stand im Cache liegt.
      const online = {};
      for (const route of SHELL_ROUTES) {
        let status = 0;
        let info = null;
        let err = null;
        try {
          const res = await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 20000 });
          status = res?.status() ?? 0;
          await page.waitForTimeout(420);
          info = await leseTextSicher(page);
          if (info && info.len < 20) {
            await page.waitForTimeout(900);
            info = await leseTextSicher(page);
          }
        } catch (e) {
          err = String(e?.message ?? e).slice(0, 120);
        }
        online[route] = {
          status,
          len: info?.len ?? 0,
          titel: info?.titel ?? "",
          url: info?.url ?? "",
          err,
        };
      }
      const onlineFehler = SHELL_ROUTES.filter((r) => online[r].err || online[r].status >= 400 || online[r].len < 20);
      const shellsImCache = await page.evaluate(async () => {
        const names = (await caches.keys()).filter((n) => n.startsWith("hausboard-shell"));
        const pfade = new Set();
        for (const name of names) {
          const cache = await caches.open(name);
          for (const req of await cache.keys()) {
            try {
              pfade.add(new URL(req.url).pathname);
            } catch {
              // egal
            }
          }
        }
        return [...pfade];
      });
      details.offline = { cacheVorher: shellCache, shellsImCache: shellsImCache.length, online: {} };

      pruefe(
        "Online: alle Shell-Routen laden",
        controlled && onlineFehler.length === 0,
        `${SHELL_ROUTES.length - onlineFehler.length}/${SHELL_ROUTES.length} Routen mit Inhalt${
          onlineFehler.length ? ` (Fehler: ${onlineFehler.join(", ")})` : ""
        }; Cache hält ${shellsImCache.length} Pfade`,
      );

      // Offline: Flugmodus-Simulation.
      await ctx.setOffline(true);
      const offline = {};
      let okCount = 0;
      let letzterStand = 0;
      let offlineSeite = 0;
      const offlineFehler = [];
      for (const route of SHELL_ROUTES) {
        let info = null;
        let err = null;
        try {
          await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 15000 });
          await page.waitForTimeout(300);
          info = await leseTextSicher(page);
        } catch (e) {
          err = String(e?.message ?? e).slice(0, 140);
        }
        const art = !info || err ? "Fehler" : istRuhigeOfflineSeite(info.text) ? "ruhige Offline-Seite" : "letzter guter Stand";
        // Letzter guter Stand: mindestens 40 Zeichen Seite (nicht leer, keine
        // Browser-Fehlerseite). Bei Umleitungs-Aliassen kann der Stand die
        // Ladefläche der Zielseite sein; das zählt als brauchbarer Stand.
        const textOk = Boolean(info) && info.len >= 40 && !istBrowserFehler(info.text);
        const breiteOk = Boolean(info) && info.scrollWidth <= info.innerWidth + 1;
        // Die ruhige Offline-Seite bringt ihre eigene Meldung mit; der ruhige
        // Streifen über dem letzten guten Stand muss dort sichtbar sein.
        const streifenOk = art === "ruhige Offline-Seite" ? true : Boolean(info?.offstreif);
        const ok = !err && textOk && breiteOk && streifenOk;
        if (ok) okCount += 1;
        if (art === "letzter guter Stand") letzterStand += 1;
        if (art === "ruhige Offline-Seite") offlineSeite += 1;
        if (!ok) offlineFehler.push(`${route}: ${err ?? `len=${info?.len}, breite=${info?.scrollWidth}/${info?.innerWidth}, streifen=${info?.offstreif}, art=${art}`}`);
        offline[route] = {
          art,
          len: info?.len ?? 0,
          breite: info ? `${info.scrollWidth}/${info.innerWidth}` : "—",
          streifen: Boolean(info?.offstreif),
          titel: info?.titel ?? "",
          text: info?.text?.slice(0, 70) ?? "",
          fehler: err,
        };
      }
      details.offline.online = online;
      details.offline.offline = offline;
      details.offline.cacheNach = shellsImCache.length;
      details.offline.okCount = okCount;
      details.offline.letzterStand = letzterStand;
      details.offline.offlineSeite = offlineSeite;
      pruefe(
        "Offline: alle Shell-Routen liefern letzten Stand oder ruhige Offline-Seite",
        okCount === SHELL_ROUTES.length,
        `${okCount}/${SHELL_ROUTES.length} grün (${letzterStand} letzter guter Stand, ${offlineSeite} ruhige Offline-Seite, Streifen überall)${
          offlineFehler.length ? `; rot: ${offlineFehler.slice(0, 4).join(" | ")}` : ""
        }`,
      );

      // Eine nie besuchte Shell-Route offline → ruhige Offline-Seite.
      const unbesuchtCtx = await browser.newContext({ ...handyOptions, storageState: states.W9_ADMIN });
      await unbesuchtCtx.addInitScript(HIDE_ON_START, HEUTE);
      const uPage = await unbesuchtCtx.newPage();
      try {
        const uControlled = await ensureController(uPage);
        const cachePfade = await uPage.evaluate(async () => {
          const names = (await caches.keys()).filter((n) => n.startsWith("hausboard-shell"));
          const out = [];
          for (const name of names) {
            const cache = await caches.open(name);
            for (const req of await cache.keys()) out.push(new URL(req.url).pathname);
          }
          return out;
        });
        await unbesuchtCtx.setOffline(true);
        await uPage.goto(`${base}${UNBESUCHT}`, { waitUntil: "domcontentloaded", timeout: 15000 });
        await uPage.waitForTimeout(300);
        const uInfo = await leseTextSicher(uPage);
        const warImCache = cachePfade.includes(UNBESUCHT);
        details.offline.unbesucht = { route: UNBESUCHT, warImCache, len: uInfo.len, breite: `${uInfo.scrollWidth}/${uInfo.innerWidth}`, text: uInfo.text.slice(0, 90) };
        pruefe(
          "Offline: nie besuchte Shell-Route zeigt die ruhige Offline-Seite",
          uControlled && !warImCache && istRuhigeOfflineSeite(uInfo.text) && uInfo.scrollWidth <= uInfo.innerWidth + 1,
          `${UNBESUCHT}: „${uInfo.text.slice(0, 60)}…“, ${uInfo.len} Zeichen, Breite ${uInfo.scrollWidth}/${uInfo.innerWidth}, im Cache vorher=${warImCache}`,
        );
      } catch (error) {
        pruefe("Offline: nie besuchte Shell-Route zeigt die ruhige Offline-Seite", false, String(error?.message ?? error).slice(0, 160));
      }
      await unbesuchtCtx.close().catch(() => undefined);

      // API bleibt im Netz (kein Cache): offline muss fetch('/api/events') scheitern.
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => undefined);
      const apiOffline = await page
        .evaluate(async () => {
          try {
            const res = await fetch("/api/events", { cache: "no-store" });
            return `antwort:${res.status}`;
          } catch {
            return "offline";
          }
        })
        .catch(() => "seite-ohne-js");
      details.offline.apiOffline = apiOffline;
      pruefe("Offline: /api bleibt im Netz", apiOffline === "offline", `fetch('/api/events') → ${apiOffline}`);

      // ---------------------------------------------------------------------
      // (c) Reconnect
      // ---------------------------------------------------------------------
      const vorReconnect = await leseText(page);
      await ctx.setOffline(false);
      await page.waitForTimeout(900);
      const nachReconnect = await page.evaluate(async () => {
        let api = "";
        try {
          const res = await fetch("/api/events", { cache: "no-store" });
          api = `antwort:${res.status}`;
        } catch {
          api = "fehler";
        }
        const strip = document.querySelector("[data-offline-streifen]");
        return {
          onLine: navigator.onLine,
          streifen: Boolean(strip),
          api,
          text: (document.body?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 120),
        };
      });
      details.reconnect = { vorReconnect: { onLine: vorReconnect.onLine, streifen: vorReconnect.offstreif }, nachReconnect };
      pruefe(
        "Reconnect: Streifen verschwindet ohne Neuladen, onLine true",
        nachReconnect.onLine === true && nachReconnect.streifen === false,
        `onLine=${nachReconnect.onLine}, Streifen=${nachReconnect.streifen}`,
      );
      pruefe(
        "Reconnect: /api/events antwortet wieder 200",
        nachReconnect.api === "antwort:200",
        `fetch('/api/events') → ${nachReconnect.api}`,
      );

      await page.goto(`${base}/einkauf`, { waitUntil: "domcontentloaded", timeout: 15000 });
      await page.waitForTimeout(600);
      const frisch = await page.evaluate(() => {
        const text = (document.body?.innerText ?? "").replace(/\s+/g, " ").trim();
        return {
          len: text.length,
          streifen: Boolean(document.querySelector("[data-offline-streifen]")),
          hatListe: /Einkauf/i.test(text),
          titel: document.title,
        };
      });
      const onlineEinkauf = online["/einkauf"];
      details.reconnect.einkauf = { frisch, onlineLen: onlineEinkauf.len };
      pruefe(
        "Reconnect: Seite neu geladen zeigt den aktuellen Stand",
        frisch.streifen === false && frisch.hatListe && frisch.len >= 40 && !/^Offline/.test(frisch.text ?? ""),
        `/einkauf: ${frisch.len} Zeichen (online vorher ${onlineEinkauf.len}), Streifen=${frisch.streifen}`,
      );
    } catch (error) {
      pruefe("Offline-Runde", false, String(error?.message ?? error).slice(0, 180));
    }
    await ctx.close().catch(() => undefined);
  }
} finally {
  if (swOriginal) {
    try {
      fs.writeFileSync(swPath, swOriginal);
    } catch {
      // egal
    }
  }
  await browser?.close().catch(() => undefined);
  await cleanup();
}

const dauer = ((Date.now() - startedAt) / 1000).toFixed(1);
details.dauerSekunden = Number(dauer);
const rot = results.filter((r) => !r.ok);
console.log("");
console.log(JSON.stringify({ ok: results.length - rot.length, rot: rot.length, dauerSekunden: Number(dauer), results, details }, null, 2));
console.log(`\nW9 P2: ${results.length - rot.length}/${results.length} grün, ${rot.length} rot, ${dauer} s.`);
if (rot.length > 0) {
  for (const r of rot) console.error(`  - ${r.name}: ${r.info}`);
  process.exit(1);
}
