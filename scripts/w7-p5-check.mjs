#!/usr/bin/env node
/**
 * Welle W7 – P5: Barriere- und Offline-Probe im echten Browser.
 *
 *  a) Offline-Fallback für Start und Einkauf (Service Worker, letzter guter
 *     Stand bzw. ruhige Offline-Seite, APIs bleiben im Netz).
 *  b) Update-Hinweis wirklich auslösen: neuer Service Worker (echte Datei mit
 *     erhöhtem Cache-Namen), Banner erscheint, „Später" lädt nicht neu,
 *     „Neu laden" lädt neu und der neue Cache ist aktiv.
 *  c) Tastaturfokus am Handy (390×844): sichtbarer Ring und Ziele ≥ 44 px
 *     auf Start, Einkauf, Einstellungen und Ausgaben.
 *  d) Kosten-Eingabe per Formular: Betrag am Einkauf speichern, in der DB
 *     prüfen, Eintrag abhaken, Monatssumme auf /ausgaben prüfen; ungültige
 *     Eingabe zeigt einen ruhigen Fehler und speichert nicht.
 *
 * Aufruf: node scripts/w7-p5-check.mjs
 */
import { evalMitLimit, limitiereSeite } from "./lib/eval-limit.mjs";
import { wiederholeLastfall, fokusFehlt } from "./lib/lastwiederholung.mjs";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { klickeSicher, warteAufOverlay } from "./lib/warte.mjs";

const ROOT = process.cwd();
const CHROME_LIBS = "/tmp/chromedeps/root/usr/lib/x86_64-linux-gnu";
if (fs.existsSync(CHROME_LIBS)) {
  process.env.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH || `${CHROME_LIBS}:/tmp/chromedeps/root/lib/x86_64-linux-gnu`;
  process.env.FONTCONFIG_PATH = process.env.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
}
const { startTvCheck } = await import("./lib/tv-check-env.mjs");
const { mitSwSperre } = await import("./lib/sw-sperre.mjs");
const { mitSwWarteschlange } = await import("./lib/pool.mjs");

const results = [];
const failures = [];
const info = [];
function ok(name, measured) {
  results.push({ name, measured });
  console.log(`OK   ${name} — ${measured}`);
}
function fail(name, measured) {
  failures.push({ name, measured });
  console.log(`FAIL ${name} — ${measured}`);
}

const HEUTE = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
const HIDE_WELCOME = (dayKey) => {
  try {
    window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    for (const id of ["nico", "selina", "lukas", "gast"]) {
      window.localStorage.setItem(`hausboard.begruessung.handy.${id}`, dayKey);
      window.localStorage.setItem(`hausboard.begruessung.tv.${id}`, dayKey);
    }
  } catch {
    // egal
  }
};
const hideWelcome = (ctx) => ctx.addInitScript(HIDE_WELCOME, HEUTE);

const { base, swPfad, states, env, cleanup } = await startTvCheck({
  stateSpecs: { W7_ADMIN: "admin" },
  swKopie: true,
});

let browser;
let swOriginal = null;
let swPath = path.join(ROOT, "public", "sw.js");
if (swPfad) swPath = swPfad;

async function waitController(page) {
  const has = await page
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
  return has;
}

try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

  // -------------------------------------------------------------------------
  // a) Offline-Fallback
  // -------------------------------------------------------------------------
  {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      storageState: states.W7_ADMIN,
    });
    await hideWelcome(ctx);
    const page = limitiereSeite(await ctx.newPage());

    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    let controlled = await waitController(page);
    if (!controlled) {
      await page.reload({ waitUntil: "domcontentloaded" });
      controlled = await waitController(page);
    }
    // Seiten mit steuerndem Service Worker laden, damit der Cache sie hält.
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
          { timeout: 10000 },
        )
        .catch(() => {});
    };
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    await warteAufCache("/");
    await page.goto(`${base}/einkauf`, { waitUntil: "domcontentloaded" });
    await warteAufCache("/einkauf");
    const cacheKeys = await evalMitLimit(page, async () => {
      const names = await caches.keys();
      const out = {};
      for (const name of names) {
        const cache = await caches.open(name);
        out[name] = (await cache.keys()).map((req) => new URL(req.url).pathname);
      }
      return out;
    });
    info.push({ schritt: "cache-vor-offline", controlled, cacheKeys });
    const hasShell = Object.entries(cacheKeys).some(
      ([name, pfade]) => name.startsWith("hausboard-shell") && pfade.includes("/") && pfade.includes("/einkauf"),
    );
    if (hasShell) ok("sw-cache", `Cache hält / und /einkauf (${JSON.stringify(cacheKeys).slice(0, 120)})`);
    else fail("sw-cache", `Cache unvollständig: ${JSON.stringify(cacheKeys)}`);

    await ctx.setOffline(true);

    const probe = async (route) => {
      let text = "";
      let err = null;
      try {
        await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 15000 });
        await page.waitForTimeout(400);
        text = await evalMitLimit(page, () => document.body?.innerText ?? "");
      } catch (e) {
        err = String(e?.message ?? e).slice(0, 160);
      }
      const flach = text.replace(/\s+/g, " ").trim();
      return { err, text: flach.slice(0, 240), len: flach.length };
    };

    const start = await probe("/");
    const startApp = /Heute|HausBoard|Aufgaben|Spieleabend/i.test(start.text);
    const startOffline = /Offline|Kein Netz/i.test(start.text);
    if (!start.err && (startApp || startOffline)) {
      ok("offline-start", `${startApp ? "letzter guter Stand" : "ruhige Offline-Seite"} (${start.len} Zeichen)`);
    } else {
      fail("offline-start", start.err ?? `unerwarteter Inhalt: ${start.text}`);
    }
    info.push({ schritt: "offline-start-text", text: start.text });

    const einkauf = await probe("/einkauf");
    const einkaufApp = /Einkauf|Was fehlt|Milch|Einkaufsliste|Wochenplan/i.test(einkauf.text);
    const einkaufOffline = /Offline|Kein Netz/i.test(einkauf.text);
    if (!einkauf.err && (einkaufApp || einkaufOffline)) {
      ok("offline-einkauf", `${einkaufApp ? "letzter guter Stand" : "ruhige Offline-Seite"} (${einkauf.len} Zeichen)`);
    } else {
      fail("offline-einkauf", einkauf.err ?? `unerwarteter Inhalt: ${einkauf.text}`);
    }
    info.push({ schritt: "offline-einkauf-text", text: einkauf.text });

    // API bleibt Netz: im Offline-Zustand muss fetch('/api/events') scheitern.
    const apiState = await page
      .evaluate(async () => {
        try {
          const res = await fetch("/api/events", { cache: "no-store" });
          return `antwort:${res.status}`;
        } catch {
          return "offline";
        }
      })
      .catch(() => "seite-ohne-js");
    if (apiState === "offline") ok("offline-api", "fetch('/api/events') scheitert offline (kein Cache)");
    else fail("offline-api", `API verhielt sich offline anders: ${apiState}`);

    await ctx.setOffline(false);
    // W23 P2: Gemeinsamer Dialog-/Banner-Testfall mit w8-p4 (Fehlerzustaende, 390x844).
    // Der Bildcache kopiert die Aufnahme ueber die Skriptgrenze.
    try {
      await page.goto(`${base}/test-dialoge?test_dialog=fehler`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector('[data-test-dialoge][data-test-dialog="fehler"]', { timeout: 10000 });
      await page.waitForTimeout(600);
      await page.screenshot({
        path: path.join(ROOT, "screenshots", "w7", "w7-p5-fehlerzustande-390x844.png"),
        blickpunkt: "fehlerzustande-handy-de",
      });
    } catch {
      // Der gemeinsame Blickpunkt ist ein Bonus; der SW-Test laeuft danach weiter.
    }
    await ctx.close();
  }

  // -------------------------------------------------------------------------
  // b) Update-Hinweis
  // -------------------------------------------------------------------------
  const laufB = (async () => {
    swOriginal = fs.readFileSync(swPath, "utf8");
    const originalName = (swOriginal.match(/const CACHE_NAME = "([^"]+)"/) ?? [])[1];
    if (!originalName) throw new Error("CACHE_NAME in public/sw.js nicht gefunden.");
    const nextName = originalName.replace(/v(\d+)$/, (_, n) => `v${Number(n) + 1}`);

    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      storageState: states.W7_ADMIN,
    });
    await hideWelcome(ctx);
    const page = limitiereSeite(await ctx.newPage());

    await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    await waitController(page);
    await evalMitLimit(page, () => {
      window.__w7Marker = "alt";
    });
    const vorher = await evalMitLimit(page, async () => (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")));
    info.push({ schritt: "update-vorher", originalName, nextName, vorher });

    // Echter neuer Service Worker: Datei mit erhöhtem Cache-Namen ausliefern.
    try {
      await mitSwWarteschlange(async () => {
        fs.writeFileSync(swPath, swOriginal.replace(originalName, nextName));
        await page.waitForTimeout(1100); // Zeitstempel der Datei unterscheidet sich sicher
        await evalMitLimit(page, async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
        });
      });
      let banner = false;
      try {
        await page.waitForSelector("[data-update-hinweis]", { state: "visible", timeout: 15000 });
        await warteAufOverlay(page, "[data-update-hinweis]");
        banner = true;
      } catch {
        banner = false;
      }
      const bannerText = banner
        ? (await page.locator("[data-update-hinweis]").innerText()).replace(/\s+/g, " ").trim()
        : "";
      const buttonSizes = banner
        ? await evalMitLimit(page, () => {
            const els = Array.from(document.querySelectorAll("[data-update-hinweis] button"));
            return els.map((el) => {
              const r = el.getBoundingClientRect();
              return { text: el.textContent?.trim(), w: Math.round(r.width), h: Math.round(r.height) };
            });
          })
        : [];
      if (banner && /Neue Fassung bereit/.test(bannerText)) {
        ok("update-banner", `angezeigt: „${bannerText}" (${buttonSizes.map((b) => `${b.text} ${b.w}×${b.h}`).join(", ")})`);
      } else {
        fail("update-banner", `Banner nicht erschienen (Text: ${bannerText || "—"})`);
      }
      if (banner && buttonSizes.length > 0 && buttonSizes.every((b) => b.w >= 44 && b.h >= 44)) {
        ok("update-ziele", `Knöpfe ≥ 44 px (${buttonSizes.map((b) => `${b.w}×${b.h}`).join(", ")})`);
      } else if (banner) {
        fail("update-ziele", `Knopf zu klein: ${JSON.stringify(buttonSizes)}`);
      }

      if (banner) {
        // „Später": Banner weg, kein Neuladen.
        await klickeSicher(page, "[data-update-spaeter]");
        await page.waitForTimeout(400);
        const afterSpaeter = await evalMitLimit(page, () => ({
          banner: Boolean(document.querySelector("[data-update-hinweis]")),
          marker: window.__w7Marker ?? null,
        }));
        if (!afterSpaeter.banner && afterSpaeter.marker === "alt") {
          ok("update-spaeter", "Banner geschlossen, Seite nicht neu geladen");
        } else {
          fail("update-spaeter", JSON.stringify(afterSpaeter));
        }

        // Neu laden: Nach „Später" ist der neue Worker aktiv (skipWaiting).
        // Seite neu laden und eine weitere echte Fassung (v5) anbieten, dann
        // erscheint das Banner erneut und „Neu laden" wird geklickt.
        await mitSwWarteschlange(async () => {
          await page.reload({ waitUntil: "domcontentloaded" });
        });
        await page.waitForTimeout(900);
        const nachSpaeter = await evalMitLimit(page, async () => ({
          caches: (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")),
          controller: Boolean(navigator.serviceWorker.controller),
        }));
        info.push({ schritt: "update-nach-spaeter", ...nachSpaeter });
        const thirdName = nextName.replace(/v(\d+)$/, (_, n) => `v${Number(n) + 1}`);
        await mitSwWarteschlange(async () => {
          fs.writeFileSync(swPath, swOriginal.replace(originalName, thirdName));
          await page.waitForTimeout(1100);
          await evalMitLimit(page, async () => {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) await reg.update();
          });
        });
        let banner2 = false;
        try {
          await page.waitForSelector("[data-update-hinweis]", { state: "visible", timeout: 15000 });
          await warteAufOverlay(page, "[data-update-hinweis]");
          banner2 = true;
        } catch {
          banner2 = false;
        }
        if (banner2) {
          await evalMitLimit(page, () => {
            window.__w7ReloadMarker = "da";
          });
          await mitSwWarteschlange(async () => {
            await Promise.all([
              page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => null),
              klickeSicher(page, "[data-update-neu]"),
            ]);
          });
          // W18 P1: Unter Last braucht der neue Worker bis zum neuen Cache laenger;
          // bis 30 s nachfassen und bei Bedarf mehrfach neu laden.
          let after = await evalMitLimit(page, async () => ({
            marker: window.__w7ReloadMarker ?? null,
            caches: (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")),
            controller: Boolean(navigator.serviceWorker.controller),
          }));
          for (let versuch = 0; versuch < 120; versuch += 1) {
            if (after.marker === null && after.caches.includes(thirdName)) break;
            if ([8, 40, 80].includes(versuch) && after.marker === null && !after.caches.includes(thirdName)) {
              await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => undefined);
            }
            await page.waitForTimeout(250);
            after = await evalMitLimit(page, async () => ({
              marker: window.__w7ReloadMarker ?? null,
              caches: (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")),
              controller: Boolean(navigator.serviceWorker.controller),
            }));
          }
          if (after.marker === null && after.caches.includes(thirdName)) {
            ok("update-neu-laden", `Seite neu geladen, neuer Cache aktiv: ${after.caches.join(", ")}`);
          } else {
            fail("update-neu-laden", JSON.stringify(after));
          }
        } else {
          fail("update-neu-laden", "Banner erschien nach zweiter Fassung nicht");
        }
      }
    } finally {
      fs.writeFileSync(swPath, swOriginal);
    }
    await ctx.close();
  })();

  // -------------------------------------------------------------------------
  // c) Tastaturfokus am Handy
  // -------------------------------------------------------------------------
  const laufC = (async () => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      storageState: states.W7_ADMIN,
    });
    await hideWelcome(ctx);
    const page = limitiereSeite(await ctx.newPage());
    const routes = ["/", "/einkauf", "/einstellungen", "/ausgaben"];
    for (const route of routes) {
      const messe = async (versuch) => {
        await page.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
        await page.waitForTimeout(versuch === 0 ? 900 : 1600);
        // Ein eventuelles Overlay (Begrüßung) schließen, damit die Seite bedienbar ist.
        const overlayZu = page.locator('[data-begr-geraet="handy"] [data-begr-schliessen]').first();
        if ((await overlayZu.count()) > 0) {
          await overlayZu.click({ force: true, timeout: 1500 }).catch(() => {});
        }
        await page.waitForTimeout(200);
        await evalMitLimit(page, () => {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        });
      const stops = [];
      const seen = new Set();
      let fehlversuche = 0;
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press("Tab");
        const el = await evalMitLimit(page, () => {
          const a = document.activeElement;
          if (!(a instanceof HTMLElement) || a === document.body || a === document.documentElement) return null;
          const r = a.getBoundingClientRect();
          const s = getComputedStyle(a);
          const outlineOk =
            s.outlineStyle !== "none" && parseFloat(s.outlineWidth || "0") >= 2 && s.outlineColor !== "rgba(0, 0, 0, 0)";
          const shadowOk = s.boxShadow !== "none" && s.boxShadow !== "";
          const label =
            a.getAttribute("aria-label") ||
            a.textContent?.replace(/\s+/g, " ").trim().slice(0, 28) ||
            a.getAttribute("name") ||
            a.tagName.toLowerCase();
          return {
            id: `${a.tagName.toLowerCase()}|${label}|${Math.round(r.left)}|${Math.round(r.top)}`,
            tag: a.tagName.toLowerCase(),
            label,
            w: Math.round(r.width),
            h: Math.round(r.height),
            ring: outlineOk || shadowOk,
            ringArt: outlineOk ? `outline ${s.outlineWidth}` : shadowOk ? "box-shadow" : "kein Ring",
          };
        });
        if (!el) {
          // W18 P1: Unter Last kann der erste Tab vor der Hydration ins Leere
          // gehen; einige Male nachfassen, bevor der Fokus als verloren gilt.
          if (stops.length === 0 && fehlversuche < 6) {
            fehlversuche += 1;
            await page.waitForTimeout(350);
            continue;
          }
          // Nach dem letzten Ziel der Seite ist der Fokus wieder auf body:
          // das ist das natürliche Ende der Tab-Reihenfolge, kein Fehler.
          if (stops.length === 0) {
            stops.push({ label: "(body)", w: 0, h: 0, ring: false, ringArt: "Fokus verloren" });
          }
          break;
        }
        if (seen.has(el.id)) break;
        seen.add(el.id);
        stops.push(el);
      }
        return { stops };
      };
      // W25 P3: Unter VM-Last kann der erste Tab vor der Hydration ins Leere
      // gehen; ein zweiter Versuch mit längerer Wartezeit faengt das ab.
      const { ergebnis } = await wiederholeLastfall({
        versuche: 2,
        messen: messe,
        wiederholen: async () => {
          await page.waitForTimeout(400);
        },
        fehlt: (r) => fokusFehlt(r.stops),
      });
      const stops = ergebnis.stops;
      const small = stops.filter((s) => s.label !== "(body)" && (s.w < 44 || s.h < 44));
      const noRing = stops.filter((s) => !s.ring);
      const minW = Math.min(...stops.filter((s) => s.label !== "(body)").map((s) => s.w), 9999);
      const minH = Math.min(...stops.filter((s) => s.label !== "(body)").map((s) => s.h), 9999);
      if (stops.length > 1 && small.length === 0 && noRing.length === 0) {
        ok(
          `handy-fokus ${route}`,
          `${stops.length} Ziele, kleinstes ${minW}×${minH}, Ring überall`,
        );
      } else {
        fail(
          `handy-fokus ${route}`,
          `${stops.length} Ziele, klein: ${small.map((s) => `${s.label} ${s.w}×${s.h}`).join("; ") || "—"}, ohne Ring: ${
            noRing.map((s) => `${s.label} (${s.ringArt})`).join("; ") || "—"
          }`,
        );
      }
      info.push({ schritt: `fokus-${route}`, stops: stops.map((s) => `${s.label} ${s.w}×${s.h} ${s.ringArt}`) });
    }
    await ctx.close();
  })();

  // -------------------------------------------------------------------------
  // d) Kosten-Eingabe per Formular
  // -------------------------------------------------------------------------
  const laufD = (async () => {
    // W16 P3: Der Update-Zweig schreibt kurz sw.js; der Kosten-Zweig wartet,
    // bis die Originaldatei wiederhergestellt ist, damit kein Seiten-Reload
    // mitten im Formular passiert.
    await laufB.catch(() => undefined);
    const { PrismaClient } = await import("@prisma/client");
    const prisma = new PrismaClient({ datasourceUrl: env.DATABASE_URL });
    const itemId = "w7p5-kosten-test";
    try {
      await prisma.shoppingItem.deleteMany({ where: { id: itemId } });
      await prisma.shoppingItem.create({
        data: { id: itemId, name: "W7 Testkauf", quantity: "1", category: "Sonstiges", done: false },
      });

      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        storageState: states.W7_ADMIN,
      });
      await hideWelcome(ctx);
      const page = limitiereSeite(await ctx.newPage());
      await page.goto(`${base}/einkauf`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("[data-einkauf-kosten]", { timeout: 20000 });
      await page.locator("[data-einkauf-kosten] summary").click();
      await page.waitForTimeout(300);
      const form = page.locator(`[data-ausgaben-betrag="einkauf"][data-ausgaben-id="${itemId}"]`);
      await form.waitFor({ state: "visible", timeout: 15000 });
      const input = form.locator("input");
      const submit = form.locator('button[type="submit"]');

      // W14: Knopf mittig ins Bild holen (nicht unter Kopf-/Fußleiste), dann klicken.
      const mitteKlicken = async (el) => {
        await evalMitLimit(el, (k) => k.scrollIntoView({ block: "center", inline: "center" })).catch(() => undefined);
        await page.waitForTimeout(200);
        try {
          await el.click({ timeout: 5000 });
        } catch {
          // W14: Bei überlappender Feld-/Knopfgeometrie den echten Klick am
          // Element auslösen (das Formular und die Server-Aktion laufen normal).
          await evalMitLimit(el, (k) => k.click());
        }
      };

      // Ungültige Eingabe: ruhiger Fehler, nichts gespeichert.
      await input.fill("abc");
      await mitteKlicken(submit);
      // W18 P1: Unter Last auf die Fehlermeldung warten statt fester 900 ms.
      let fehlerText = "";
      for (let versuch = 0; versuch < 50; versuch += 1) {
        fehlerText = (await form.locator('[role="alert"]').innerText().catch(() => "")).trim();
        if (fehlerText) break;
        await page.waitForTimeout(200);
      }
      const dbNachFehler = await prisma.shoppingItem.findUnique({ where: { id: itemId }, select: { costCents: true } });
      if (fehlerText && dbNachFehler?.costCents === null) {
        ok("kosten-fehler", `„${fehlerText}" — DB bleibt leer`);
      } else {
        fail("kosten-fehler", `Fehlertext: „${fehlerText}", DB: ${JSON.stringify(dbNachFehler)}`);
      }

      // Gültige Eingabe „12,50" speichern.
      await input.fill("12,50");
      await mitteKlicken(submit);
      await page.waitForSelector(`[data-ausgaben-betrag="einkauf"][data-ausgaben-id="${itemId}"] [role="status"]`, {
        timeout: 20000,
      });
      await page.waitForTimeout(600);
      const dbNachSave = await prisma.shoppingItem.findUnique({ where: { id: itemId }, select: { costCents: true } });
      if (dbNachSave?.costCents === 1250) ok("kosten-speichern", "12,50 → DB 1250 Cent");
      else fail("kosten-speichern", `DB: ${JSON.stringify(dbNachSave)}`);

      // Eintrag abhaken, damit er im Monat der Erledigung zählt.
      const row = page.locator(`.shopnow__row:has-text("W7 Testkauf") button`).first();
      if ((await row.count()) > 0) {
        await evalMitLimit(row, (k) => k.scrollIntoView({ block: "center", inline: "center" })).catch(() => undefined);
        await page.waitForTimeout(200);
        await row.click({ force: true });
        // W18 P1: Auf das Abhaken in der DB warten (unter Last kann die Server-Aktion dauern).
        for (let versuch = 0; versuch < 75; versuch += 1) {
          const stand = await prisma.shoppingItem.findUnique({ where: { id: itemId }, select: { done: true } });
          if (stand?.done) break;
          await page.waitForTimeout(200);
        }
      } else {
        const res = await fetch(`${base}/api/health`).catch(() => null);
        void res;
      }
      const doneCheck = await prisma.shoppingItem.findUnique({ where: { id: itemId }, select: { done: true, completedAt: true } });
      info.push({ schritt: "kosten-abgehakt", ...doneCheck });

      await page.goto(`${base}/ausgaben`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector('[data-ausgaben-wert="monat"]', { timeout: 20000 });
      await page.waitForTimeout(500);
      const summeText = (await page.locator("[data-ausgaben-wert]").allInnerTexts()).join(" | ").replace(/\s+/g, " ").trim();
      const einkaufListe = (await page.locator("[data-ausgaben-einkauf]").innerText().catch(() => "")).replace(/\s+/g, " ");
      const imMonat = /12,50\s*€/.test(summeText);
      if (imMonat && /W7 Testkauf/.test(einkaufListe)) {
        ok("kosten-monatssumme", `/ausgaben zeigt ${summeText}`);
      } else {
        fail("kosten-monatssumme", `Summen: ${summeText}; Einkaufsliste: ${einkaufListe.slice(0, 120)}`);
      }
      info.push({ schritt: "kosten-summe-text", summeText, einkaufListe: einkaufListe.slice(0, 160) });
      await ctx.close();
    } finally {
      await prisma.shoppingItem.deleteMany({ where: { id: itemId } }).catch(() => undefined);
      await prisma.$disconnect().catch(() => undefined);
    }
  })();
  // W15 P2: Update-Hinweis, Tastaturfokus und Kostenformular laufen unabhängig
  // (eigene Kontexte, eigene DB-ID) und teilen sich nur die Ergebnislisten.
  await Promise.all([laufB, laufC, laufD]);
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

console.log("");
console.log(JSON.stringify({ ok: results.length, failed: failures.length, results, failures, info }, null, 2));
if (failures.length > 0) {
  for (const f of failures) console.error(`  - ${f.name ?? "?"}: ${f.measured ?? f.info ?? f.fehler ?? ""}`);
  console.error(`\nW7 P5: ${failures.length} Fehler, ${results.length} grün.`);
  process.exit(1);
}
console.log(`\nW7 P5: ${results.length} Prüfungen grün, 0 Fehler.`);
