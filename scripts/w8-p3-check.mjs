#!/usr/bin/env node
/**
 * Welle W8 – P3: Echte Uhrzeit- und Offline-Runde.
 *
 * Prüft im echten Browser (Harness mit DB, Build, Server, Chromium):
 *  (a) Nachtmodus über die Uhrzeitgrenze im laufenden Browser: gefälschte Uhr
 *      (Playwright page.clock), 20:58:30 → 21:00:30 und 06:58:30 → 07:00:30
 *      (Europe/Berlin), App und TV, ohne Neuladen.
 *  (b) Offline-Fallback mit Flugmodus-Simulation auf Android- und iPhone-
 *      Emulation: Service Worker hält / und /einkauf, offline kommt der letzte
 *      gute Stand, /api bleibt im Netz, online geht es wieder.
 *  (c) Update-Hinweis in emulierter installierter PWA (display-mode: standalone):
 *      echter neuer Service Worker, Banner „Neue Fassung bereit.", „Später"
 *      lädt nicht neu, „Neu laden" lädt neu und aktiviert den neuen Cache.
 *
 * Aufruf: node scripts/w8-p3-check.mjs
 * Exit 1, wenn ein Fall rot ist.
 */
import { evalMitLimit, limitiereSeite } from "./lib/eval-limit.mjs";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const DEPS = "/tmp/chromedeps/root";
if (fs.existsSync(`${DEPS}/usr/lib/x86_64-linux-gnu`)) {
  process.env.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH || `${DEPS}/usr/lib/x86_64-linux-gnu:${DEPS}/lib/x86_64-linux-gnu`;
  process.env.FONTCONFIG_PATH = process.env.FONTCONFIG_PATH || `${DEPS}/etc/fonts`;
}

const { chromium, devices } = await import("playwright");
const { startTvCheck } = await import("./lib/tv-check-env.mjs");
const { mitSwSperre } = await import("./lib/sw-sperre.mjs");
const { mitSwWarteschlange } = await import("./lib/pool.mjs");
const { klickeSicher, warteAufOverlay } = await import("./lib/warte.mjs");

const results = [];
function pruefe(name, ok, info) {
  results.push({ name, ok: Boolean(ok), info });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${info ? ` · ${info}` : ""}`);
}

const { base, swPfad, states, cleanup } = await startTvCheck({
  stateSpecs: { W8_ADMIN: "admin", W8_TV: "tv" },
  swKopie: true,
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

let swPath = path.join(ROOT, "public", "sw.js");
if (swPfad) swPath = swPfad;
let swOriginal = null;
let browser;

function deviceOptions(name) {
  const d = devices[name];
  if (!d) return { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  const { defaultBrowserType: _ignored, ...rest } = d;
  return rest;
}

async function waitController(page) {
  return page
    .evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      await navigator.serviceWorker.ready;
      if (navigator.serviceWorker.controller) return true;
      await new Promise((resolve) => {
        const t = setTimeout(resolve, 5000);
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

try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

  // -------------------------------------------------------------------------
  // (a) Uhrzeitgrenze im laufenden Browser (gefälschte Uhr, kein Neuladen)
  // -------------------------------------------------------------------------
  const APP_TARGETS = [
    { name: "App", pfad: "/", state: states.W8_ADMIN, handy: true },
    { name: "TV", pfad: "/tv", state: states.W8_TV, handy: false },
  ];
  const KREUZUNGEN = [
    {
      label: "20:58:30→21:00:30",
      start: "2027-01-15T19:58:30Z",
      ende: "2027-01-15T20:00:30Z",
      vorher: "0",
      nachher: "1",
      nachFilter: "brightness",
    },
    {
      label: "06:58:30→07:00:30",
      start: "2027-01-16T05:58:30Z",
      ende: "2027-01-16T06:00:30Z",
      vorher: "1",
      nachher: "0",
      nachFilter: "none",
    },
  ];
  for (const ziel of APP_TARGETS) {
    for (const kreuz of KREUZUNGEN) {
      const ctx = await browser.newContext({
        viewport: ziel.handy ? { width: 390, height: 844 } : { width: 1280, height: 720 },
        storageState: ziel.state,
        reducedMotion: "reduce",
        locale: "de-DE",
      });
      if (ziel.handy) await ctx.addInitScript(HIDE_ON_START, "2027-01-15");
      // W16: Im Testmodus ist der Nachtmodus auf Tag gepinnt; die Zeit-Simulation
      // schaltet mit "auto" explizit auf die Uhrzeit-Logik um.
      await ctx.addInitScript(() => {
        try {
          window.localStorage.setItem("hausboard.test.nacht", "auto");
        } catch {
          // egal
        }
      });
      const page = limitiereSeite(await ctx.newPage());
      try {
        await page.clock.install({ time: new Date(kreuz.start) });
        await page.goto(`${base}${ziel.pfad}`, { waitUntil: "domcontentloaded" });
        await page.waitForFunction(() => document.documentElement.hasAttribute("data-nacht"), null, { timeout: 20000, polling: 100 });
        await page.waitForTimeout(250);
        const vor = await evalMitLimit(page, () => ({
          attr: document.documentElement.getAttribute("data-nacht"),
          filter: getComputedStyle(document.body).filter,
          zeit: new Date().toISOString(),
        }));
        // 2 Minuten in die Zukunft, ohne Neuladen; der 60-s-Takt des NachtModus feuert.
        await page.clock.fastForward("02:00");
        await page.waitForTimeout(400);
        const nach = await evalMitLimit(page, () => ({
          attr: document.documentElement.getAttribute("data-nacht"),
          filter: getComputedStyle(document.body).filter,
          zeit: new Date().toISOString(),
        }));
        const filterOk =
          kreuz.nachFilter === "brightness" ? /brightness\(/.test(nach.filter) : nach.filter === "none";
        const vorOk = vor.attr === kreuz.vorher && (kreuz.vorher === "1" ? /brightness\(/.test(vor.filter) : vor.filter === "none");
        // Die gefälschte Uhr läuft nach install() in Echtzeit weiter: der Start
        // darf unter VM-Last bis 30 s nach dem Sollwert liegen (die Zustände
        // data-nacht und Filter werden weiter exakt geprüft).
        const nahe = (ist, soll) => Math.abs(Date.parse(ist) - Date.parse(soll)) <= 30000;
        const ok = vorOk && nach.attr === kreuz.nachher && filterOk && nahe(vor.zeit, kreuz.start) && nahe(nach.zeit, kreuz.ende);
        pruefe(
          `Uhrzeit ${ziel.name} ${kreuz.label}`,
          ok,
          `vorher data-nacht=${vor.attr} (${vor.filter}), nachher=${nach.attr} (${nach.filter}), Uhr ${vor.zeit} → ${nach.zeit} ohne Neuladen`,
        );
      } catch (error) {
        pruefe(`Uhrzeit ${ziel.name} ${kreuz.label}`, false, String(error?.message ?? error).slice(0, 160));
      }
      await ctx.close().catch(() => undefined);
    }
  }

  // -------------------------------------------------------------------------
  // (b) Offline-Fallback (Flugmodus-Simulation) auf Android und iPhone
  // -------------------------------------------------------------------------
  const GERAETE = [
    { name: "Android (Pixel 7)", device: "Pixel 7" },
    { name: "iPhone (iPhone 13)", device: "iPhone 13" },
  ];
  for (const geraet of GERAETE) {
    const ctx = await browser.newContext({
      ...deviceOptions(geraet.device),
      storageState: states.W8_ADMIN,
      locale: "de-DE",
    });
    await ctx.addInitScript(HIDE_ON_START, HEUTE);
    const page = limitiereSeite(await ctx.newPage());
    try {
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
      let controlled = await waitController(page);
      if (!controlled) {
        await page.reload({ waitUntil: "domcontentloaded" });
        controlled = await waitController(page);
      }
      // Mit steuerndem Service Worker beide Seiten laden, damit der Cache sie hält.
      // Nicht auf "networkidle" warten: SSE (/api/events) hält eine Verbindung
      // offen. Stattdessen warten, bis der Service Worker die Seite im Cache hat.
      const warteAufCache = async (route) => {
        await page
          .waitForFunction(
            async (r) => {
              const names = (await caches.keys()).filter((n) => n.startsWith("hausboard-shell"));
              for (const name of names) {
                const cache = await caches.open(name);
                if (await cache.match(r)) return true;
              }
              return false;
            },
            route,
            { timeout: 20000, polling: 100 },
          )
          .catch(() => {});
      };
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
      await warteAufCache("/");
      await page.goto(`${base}/einkauf`, { waitUntil: "domcontentloaded" });
      await warteAufCache("/einkauf");

      await ctx.setOffline(true);

      const probe = async (route) => {
        await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 15000 });
        await page.waitForTimeout(450);
        return evalMitLimit(page, () => {
          const text = (document.body?.innerText ?? "").replace(/\s+/g, " ").trim();
          return {
            text: text.slice(0, 200),
            len: text.length,
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth,
            titel: document.title,
          };
        });
      };

      const start = await probe("/");
      const einkauf = await probe("/einkauf");
      const api = await evalMitLimit(page, async () => {
        try {
          const res = await fetch("/api/events", { cache: "no-store" });
          return `antwort:${res.status}`;
        } catch {
          return "offline";
        }
      });
      const startOk = /Heute|HausBoard|Aufgaben|Spieleabend|Offline|Kein Netz/i.test(start.text) && start.scrollWidth <= start.innerWidth + 1;
      const einkaufOk = /Einkauf|Was fehlt|Milch|Einkaufsliste|Obst|Offline|Kein Netz/i.test(einkauf.text) && einkauf.scrollWidth <= einkauf.innerWidth + 1;
      const startArt = /Offline|Kein Netz/i.test(start.text) && !/Heute sind/.test(start.text) ? "ruhige Offline-Seite" : "letzter guter Stand";
      const einkaufArt = /Offline|Kein Netz/i.test(einkauf.text) && !/Was fehlt/.test(einkauf.text) ? "ruhige Offline-Seite" : "letzter guter Stand";
      pruefe(
        `Offline ${geraet.name} /`,
        controlled && startOk,
        `${startArt}, ${start.len} Zeichen, Breite ${start.scrollWidth}/${start.innerWidth}`,
      );
      pruefe(
        `Offline ${geraet.name} /einkauf`,
        einkaufOk,
        `${einkaufArt}, ${einkauf.len} Zeichen, Breite ${einkauf.scrollWidth}/${einkauf.innerWidth}`,
      );
      pruefe(`Offline ${geraet.name} /api bleibt im Netz`, api === "offline", `fetch('/api/events') → ${api}`);

      await ctx.setOffline(false);
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
      // W18 P1: Unter Last kann die Seite nach setOffline(false) noch
      // „Wird geladen…“ zeigen; bis 15 s auf echten Inhalt warten.
      let online = { text: "", status: "ok" };
      for (let versuch = 0; versuch < 75; versuch += 1) {
        online = await evalMitLimit(page, () => ({
          text: (document.body?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 120),
          status: "ok",
        }));
        if (/Heute|HausBoard|Aufgaben|Spieleabend/i.test(online.text) && !/Wird geladen|Kein Netz/i.test(online.text)) break;
        await page.waitForTimeout(200);
      }
      const onlineOk = /Heute|HausBoard|Aufgaben|Spieleabend/i.test(online.text) && !/Kein Netz/i.test(online.text);
      pruefe(
        `Online wieder da ${geraet.name}`,
        onlineOk,
        `nach setOffline(false): „${online.text.slice(0, 70)}…"`,
      );
    } catch (error) {
      pruefe(`Offline ${geraet.name}`, false, String(error?.message ?? error).slice(0, 160));
    }
    await ctx.close().catch(() => undefined);
  }

  // -------------------------------------------------------------------------
  // (c) Update-Hinweis in emulierter installierter PWA (standalone)
  // -------------------------------------------------------------------------
  {
    swOriginal = fs.readFileSync(swPath, "utf8");
    const originalName = (swOriginal.match(/const CACHE_NAME = "([^"]+)"/) ?? [])[1];
    if (!originalName) throw new Error("CACHE_NAME in public/sw.js nicht gefunden.");
    const bump = (name, plus) =>
      name.replace(/v(\d+)$/, (_, n) => `v${Number(n) + plus}`);

    const ctx = await browser.newContext({
      ...deviceOptions("Pixel 7"),
      storageState: states.W8_ADMIN,
      locale: "de-DE",
    });
    await ctx.addInitScript(HIDE_ON_START, HEUTE);
    await ctx.addInitScript(() => {
      // Installierte PWA: display-mode: standalone meldet sich als erfüllt.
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
    const page = limitiereSeite(await ctx.newPage());
    const nextName = bump(originalName, 1);
    try {
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
      let controlled = await waitController(page);
      if (!controlled) {
        await page.reload({ waitUntil: "domcontentloaded" });
        controlled = await waitController(page);
      }
      const standalone = await evalMitLimit(page, () => window.matchMedia("(display-mode: standalone)").matches);
      pruefe("PWA-Emulation standalone aktiv", controlled && standalone === true, `controller=${controlled}, standalone=${standalone}`);

      await evalMitLimit(page, () => {
        window.__w8Marker = "alt";
      });
      await mitSwWarteschlange(async () => {
        fs.writeFileSync(swPath, swOriginal.replace(originalName, nextName));
        await page.waitForTimeout(1100);
        await evalMitLimit(page, async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
        });
      });
      let banner = false;
      for (let versuch = 0; versuch < 3 && !banner; versuch += 1) {
        try {
          await page.waitForSelector("[data-update-hinweis]", { state: "visible", timeout: versuch === 0 ? 8000 : 6000 });
          banner = true;
        } catch {
          // W14: SW-Update unter Last erneut anstoßen und noch einmal warten.
          await evalMitLimit(page, async () => {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) await reg.update();
          }).catch(() => undefined);
        }
      }
      const bannerText = banner
        ? (await page.locator("[data-update-hinweis]").innerText()).replace(/\s+/g, " ").trim()
        : "";
      const knoepfe = banner
        ? await evalMitLimit(page, () =>
            Array.from(document.querySelectorAll("[data-update-hinweis] button")).map((el) => {
              const r = el.getBoundingClientRect();
              return { text: el.textContent?.trim(), w: Math.round(r.width), h: Math.round(r.height) };
            }),
          )
        : [];
      const knoepfeOk = knoepfe.length >= 2 && knoepfe.every((b) => b.w >= 44 && b.h >= 44);
      pruefe(
        "Update-Hinweis in installierter PWA",
        banner && /Neue Fassung bereit/.test(bannerText),
        `Banner: „${bannerText}\"`,
      );
      pruefe(
        "Update-Knöpfe ≥ 44×44",
        knoepfeOk,
        knoepfe.map((b) => `${b.text} ${b.w}×${b.h}`).join(", ") || "keine Knöpfe",
      );

      if (banner) {
        await klickeSicher(page, "[data-update-spaeter]");
        await page.waitForTimeout(400);
        const nachSpaeter = await evalMitLimit(page, () => ({
          banner: Boolean(document.querySelector("[data-update-hinweis]")),
          marker: window.__w8Marker ?? null,
        }));
        pruefe(
          "Später schließt ohne Neuladen",
          !nachSpaeter.banner && nachSpaeter.marker === "alt",
          `Banner=${nachSpaeter.banner}, Marker=${nachSpaeter.marker}`,
        );

        // Zweite neue Fassung anbieten, dann „Neu laden\" klicken.
        const thirdName = bump(originalName, 2);
        await mitSwWarteschlange(async () => {
          await page.reload({ waitUntil: "domcontentloaded" });
        });
        await page.waitForTimeout(900);
        await mitSwWarteschlange(async () => {
          fs.writeFileSync(swPath, swOriginal.replace(originalName, thirdName));
          await page.waitForTimeout(1100);
          await evalMitLimit(page, async () => {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) await reg.update();
          });
        });
        let banner2 = false;
        for (let versuch = 0; versuch < 3 && !banner2; versuch += 1) {
          try {
            await page.waitForSelector("[data-update-hinweis]", { state: "visible", timeout: versuch === 0 ? 8000 : 6000 });
            banner2 = true;
          } catch {
            await evalMitLimit(page, async () => {
              const reg = await navigator.serviceWorker.getRegistration();
              if (reg) await reg.update();
            }).catch(() => undefined);
          }
        }
        pruefe("Zweites Update-Banner erscheint", banner2, `sichtbar=${banner2}, neue Fassung ${thirdName}`);
        if (banner2) {
          await evalMitLimit(page, () => {
            window.__w8ReloadMarker = "da";
          });
          await mitSwWarteschlange(async () => {
            await Promise.all([
              page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => null),
              klickeSicher(page, "[data-update-neu]"),
            ]);
          });
          // W18 P1: Unter Last braucht der neue Service Worker nach dem Neuladen
          // laenger, bis er den neuen Cache angelegt hat; bis 30 s nachfassen.
          let nach = await evalMitLimit(page, async () => ({
            marker: window.__w8ReloadMarker ?? null,
            caches: (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")),
            controller: Boolean(navigator.serviceWorker.controller),
          }));
          for (let versuch = 0; versuch < 120; versuch += 1) {
            if (nach.marker === null && nach.caches.includes(thirdName)) break;
            if ([8, 40, 80].includes(versuch) && nach.marker === null && !nach.caches.includes(thirdName)) {
              await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => undefined);
            }
            await page.waitForTimeout(250);
            nach = await evalMitLimit(page, async () => ({
              marker: window.__w8ReloadMarker ?? null,
              caches: (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")),
              controller: Boolean(navigator.serviceWorker.controller),
            }));
          }
          pruefe(
            "Neu laden lädt neu und aktiviert den neuen Cache",
            nach.marker === null && nach.caches.includes(thirdName),
            `Marker=${nach.marker ?? "weg"}, Caches=${nach.caches.join(", ") || "keine"}, controller=${nach.controller}`,
          );
        }
      }
    } catch (error) {
      pruefe("Update-Hinweis in installierter PWA", false, String(error?.message ?? error).slice(0, 160));
    } finally {
      if (swOriginal) fs.writeFileSync(swPath, swOriginal);
    }
    await ctx.close().catch(() => undefined);
  }
} finally {
  if (swOriginal) {
    try {
      await mitSwSperre(async () => {
        fs.writeFileSync(swPath, swOriginal);
      });
    } catch {
      // egal
    }
  }
  await browser?.close().catch(() => undefined);
  await cleanup();
}

const rot = results.filter((r) => !r.ok);
console.log(`\nW8 P3: ${results.length - rot.length} grün, ${rot.length} rot.`);
if (rot.length > 0) {
  for (const r of rot) console.error(`  - ${r.name}: ${r.info}`);
  process.exit(1);
}
