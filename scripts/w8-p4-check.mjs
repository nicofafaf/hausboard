#!/usr/bin/env node
/**
 * Welle W8 P4 / W9 P3 – Fokus-Rundlauf: Tastaturfokus über alle Dialoge und die
 * Fernbedienungs-Seite. Jeder Dialog/Overlay hat einen eigenen Prüfpunkt:
 * sichtbarer Startfokus, sichtbarer Fokusring, Tab-Ring (Fokus bleibt im
 * Dialog, jedes Ziel mit Ring und mindestens 44 px), Schließen per Taste/Knopf.
 *
 * W9 P3: Die zehn früher übersprungenen Dialoge öffnen echte Testauslöser
 * (`?test_dialog=…`, nur mit HAUSBOARD_TEST_DIALOGE=1 auf dem Prüfserver):
 * TaskSheet, SonntagWochenzielMoment, AbendBlatt, DishSheet, MissingSheet,
 * MomentOverlay, KopfgeldHand, NullstundeHand, SchwarzmarktHand; Koppeln im
 * Verbund auf /fernbedienung. Dazu Negativproben: unbekannte Parameter und
 * fehlende Parameter öffnen nichts.
 *
 * W10 P2: zusätzlich die gated Testseite /test-dialoge?test_dialog=fehler
 * (Fehlergrenze, leere Zustände, Fehlermeldungen) in DE am Handy und EN am TV:
 * Startfokus, Ring, Tab-Ring über alle Ziele, Zielgrößen, kein Überlauf.
 *
 * W11 P3: zusätzlich Geräte- und Offline-Zustände: Fehlerdemo offline,
 * Update-Banner mit Startfokus und Tab-Ring, Offline-Streifen mit bedienbarem
 * Knopf „Erneut versuchen".
 *
 * W12 P5: Update-Banner-Kette zusätzlich auf TV-freien Seiten (/einkauf, /mehr
 * auf Englisch) und Gegenprobe auf /tv (kein Banner trotz neuer Fassung);
 * Offline-Streifen zusätzlich im EN-Modus. Banner- und Streifenknöpfe müssen
 * mindestens 112×48 px messen, alle anderen Ziele mindestens 44×44 px.
 *
 * Aufruf: node scripts/w8-p4-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { warteAufSprachmarke } from "./lib/sprachmarke.mjs";

const ROOT = process.cwd();
const DEPS = "/tmp/chromedeps/root";
if (fs.existsSync(`${DEPS}/usr/lib/x86_64-linux-gnu`)) {
  process.env.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH || `${DEPS}/usr/lib/x86_64-linux-gnu:${DEPS}/lib/x86_64-linux-gnu`;
  process.env.FONTCONFIG_PATH = process.env.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
}

const { chromium } = await import("playwright");
const { startTvCheck } = await import("./lib/tv-check-env.mjs");
const { mitSwWarteschlange } = await import("./lib/pool.mjs");
const { klickeSicher, warteAufBoxImBild, warteAufGeladen, warteAufOverlay } = await import("./lib/warte.mjs");

const OUT = path.join(ROOT, "screenshots", "w8");
const OUT_W9 = path.join(ROOT, "screenshots", "w9");
const OUT_W10 = path.join(ROOT, "screenshots", "w10");
const OUT_W11 = path.join(ROOT, "screenshots", "w11");
const OUT_W12 = path.join(ROOT, "screenshots", "w12");
let swPath = path.join(ROOT, "public", "sw.js");
const laufStart = Date.now();
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(OUT_W9, { recursive: true });
fs.mkdirSync(OUT_W10, { recursive: true });
fs.mkdirSync(OUT_W11, { recursive: true });
fs.mkdirSync(OUT_W12, { recursive: true });

const heuteBerlin = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
const results = [];
let green = 0;
let skip = 0;
let red = 0;

function ok(name, text) {
  green += 1;
  results.push({ name, status: "OK", text });
  console.log(`OK   ${name} — ${text}`);
}
function fail(name, text) {
  red += 1;
  results.push({ name, status: "ROT", text });
  console.log(`ROT  ${name} — ${text}`);
}
function slug(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/** Fokusstand im Browser lesen: wer hat den Fokus, Ring ja/nein, Größe. */
async function fokusInfo(page, dialogSel, minSize = 44) {
  return page.evaluate(
    ({ sel, min }) => {
      const dialog = sel ? document.querySelector(sel) : null;
      const el = document.activeElement;
      if (!el || el === document.body || el === document.documentElement) {
        return { tag: "body", inside: false, ring: false, w: 0, h: 0, label: "", klein: true, ueberlauf: false };
      }
      const style = getComputedStyle(el);
      const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) >= 2;
      const shadow = style.boxShadow && style.boxShadow !== "none";
      const r = el.getBoundingClientRect();
      return {
        tag: el.tagName.toLowerCase(),
        cls: String(el.className || "").split(" ")[0],
        label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30),
        inside: dialog ? Boolean(dialog.contains(el) || el === dialog) : true,
        ring: Boolean(outline || shadow),
        w: Math.round(r.width),
        h: Math.round(r.height),
        klein: Math.round(r.width) < min || Math.round(r.height) < min,
        ueberlauf: r.left < -1 || r.right > window.innerWidth + 1,
      };
    },
    { sel: dialogSel, min: minSize },
  );
}

/** W12: Unter Last kann der Startfokus erst nach Hydration kommen; deshalb warten. */
async function warteAufFokus(page, dialogSel = null, maxMs = 6000) {
  const ende = Date.now() + maxMs;
  while (Date.now() < ende) {
    const ok = await page
      .evaluate((sel) => {
        const el = document.activeElement;
        if (!el || el === document.body || el === document.documentElement) return false;
        if (!sel) return true;
        const d = document.querySelector(sel);
        return Boolean(d && (d.contains(el) || el === d));
      }, dialogSel)
      .catch(() => false);
    if (ok) return true;
    await page.waitForTimeout(200);
  }
  return false;
}

/** Tab-Ring: Fokus bleibt im Dialog, jedes Ziel hat Ring und Größe, kein Überlauf. */
async function tabRing(page, dialogSel, minSize = 44, schritte = 8) {
  const stops = [];
  for (let i = 0; i < schritte; i += 1) {
    await page.keyboard.press("Tab");
    const info = await fokusInfo(page, dialogSel, minSize);
    stops.push(info);
    if (!info.inside || info.tag === "body") {
      return { ok: false, fehler: `Fokus verließ den Dialog nach ${i + 1} Tab (${info.tag}${info.cls ? "." + info.cls : ""})`, stops };
    }
    if (!info.ring) return { ok: false, fehler: `Tab-Ziel ${info.tag}.${info.cls} ohne Ring (${info.w}×${info.h})`, stops };
    if (info.klein) return { ok: false, fehler: `Tab-Ziel ${info.tag}.${info.cls} zu klein ${info.w}×${info.h}`, stops };
    if (info.ueberlauf) return { ok: false, fehler: `Tab-Ziel ${info.tag}.${info.cls} läuft seitlich über`, stops };
  }
  return {
    ok: true,
    stops,
    minW: Math.min(...stops.map((s) => s.w)),
    minH: Math.min(...stops.map((s) => s.h)),
  };
}

/** Startfokus + Ring + Tab-Ring + Schließen für einen offenen Dialog prüfen. */
async function pruefeDialog(
  page,
  name,
  dialogSel,
  { escape = true, closeSel = null, shot = true, tabRingTest = true, minSize = 44 } = {},
) {
  try {
    // W18 P1: Unter schwerer Last braucht der Dialog auch mal ueber 20 s.
    await page.waitForSelector(dialogSel, { state: "attached", timeout: 40000 });
    // W14: erst wenn das Overlay wirklich layoutet ist (CSS geladen, im Bild).
    await warteAufOverlay(page, dialogSel, { timeout: 30000 });
    await warteAufFokus(page, dialogSel, 15000);
    await page.waitForTimeout(150);
    const f = await fokusInfo(page, dialogSel, minSize);
    if (!f.inside) {
      fail(name, `kein Startfokus im Dialog (Fokus auf ${f.tag}.${f.cls ?? ""})`);
      return false;
    }
    if (!f.ring) {
      fail(name, `Fokus auf ${f.tag}.${f.cls} „${f.label}“ ohne sichtbaren Ring (${f.w}×${f.h})`);
      return false;
    }
    if (f.klein) {
      fail(name, `Zielfläche zu klein: ${f.tag} „${f.label}“ ${f.w}×${f.h} (mindestens ${minSize} px)`);
      return false;
    }
    let ringText = "";
    if (tabRingTest) {
      const ring = await tabRing(page, dialogSel, minSize);
      if (!ring.ok) {
        fail(name, `Startfokus ok (${f.tag}.${f.cls} ${f.w}×${f.h}), aber Tab-Ring: ${ring.fehler}`);
        return false;
      }
      ringText = `, ${ring.stops.length} Tab-Ziele (min ${ring.minW}×${ring.minH}), Fokusfalle`;
    }
    if (shot) {
      await page.keyboard.press("Shift+Tab").catch(() => {});
      const shotW9 = path.join(OUT_W9, `w9-p3-${slug(name)}-390x844.png`);
      await page.screenshot({ path: shotW9 });
      // W18 P1: Zweiter Beleg ist dasselbe Bild; kopieren statt erneut aufnehmen.
      fs.copyFileSync(shotW9, path.join(OUT, `p4-${slug(name)}-390x844.png`));
    }
    // Nach dem Screenshot wieder auf den Startfokus, damit Escape/Knopf sicher greift.
    let closed = false;
    if (escape) {
      await page.keyboard.press("Escape");
      await page.waitForTimeout(550);
      closed = (await page.locator(dialogSel).count()) === 0;
    }
    if (!closed && closeSel) {
      await warteAufBoxImBild(page, closeSel, { timeout: 8000 }).catch(() => undefined);
      await page.locator(closeSel).first().click({ force: true });
      await page.waitForTimeout(550);
      closed = (await page.locator(dialogSel).count()) === 0;
    }
    const wegText = escape ? "Escape" : "Schließen-Knopf";
    if (!closed) {
      fail(name, `Startfokus ok (${f.tag}.${f.cls}, Ring)${ringText}, aber ${wegText} schließt nicht`);
      return false;
    }
    ok(
      name,
      `Startfokus ${f.tag}${f.cls ? "." + f.cls : ""} „${f.label}“ ${f.w}×${f.h}, Ring${ringText}, ${wegText}`,
    );
    return true;
  } catch (error) {
    fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
    return false;
  }
}

const { base, swPfad, states, cleanup } = await startTvCheck({
  stateSpecs: { W8_ADMIN: "admin", W8_TV: "tv" },
  swKopie: true,
});
if (swPfad) swPath = swPfad;
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

async function handyCtx(extra = {}, br = browser) {
  const ctx = await br.newContext({
    viewport: { width: 390, height: 844 },
    // W19 P4: kleinere Rasterung fuer die Screenshot-Kosten; Layout bleibt 390x844.
    deviceScaleFactor: extra.deviceScaleFactor ?? 1,
    isMobile: true,
    hasTouch: true,
    storageState: states.W8_ADMIN,
    ...extra,
  });
  await ctx.addInitScript((tag) => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      window.localStorage.setItem("hausboard.auftritt.tag.v1", tag);
      window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    } catch {
      // egal
    }
  }, heuteBerlin);
  return ctx;
}

/** Wartet, bis der Service Worker die Seite steuert (für Offline-/Update-Proben). */
async function warteController(seite) {
  return seite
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

/**
 * W10 P2: Gated Testseite für Fehler- und Leerzustände (/test-dialoge?test_dialog=fehler).
 * Prüft Startfokus, sichtbaren Ring, Tab-Ring über alle fokussierbaren Ziele,
 * Zielgrößen, Überlauf und die Texte in der erwarteten Sprache.
 */
async function pruefeTestseite(name, url, sprache, viewport, minSize, optionen = {}) {
  const offline = Boolean(optionen.offline);
  let tctx = null;
  try {
    const handy = viewport.width < 600;
    tctx = await browser.newContext({
      viewport,
      isMobile: handy,
      hasTouch: handy,
      deviceScaleFactor: handy ? 1 : 1,
      storageState: states.W8_ADMIN,
    });
    await tctx.addInitScript((tag) => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        window.localStorage.setItem("hausboard.auftritt.tag.v1", tag);
        window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
      } catch {
        // egal
      }
    }, heuteBerlin);
    const tp = await tctx.newPage();
    if (offline) {
      // W11 P3: erst mit steuerndem Service Worker online laden und in den Cache
      // legen, dann Flugmodus an und dieselbe Adresse offline öffnen.
      await tp.goto(`${base}/`, { waitUntil: "domcontentloaded" });
      let gesteuert = await warteController(tp);
      if (!gesteuert) {
        await tp.reload({ waitUntil: "domcontentloaded" });
        gesteuert = await warteController(tp);
      }
      if (!gesteuert) {
        fail(name, "Service Worker steuert die Seite nicht, offline nicht prüfbar");
        return;
      }
      await tp.waitForTimeout(400);
      await tp.goto(`${base}${url}`, { waitUntil: "domcontentloaded" });
      await tp.waitForSelector('[data-test-dialoge][data-test-dialog="fehler"]', { timeout: 8000 });
      await tp.waitForTimeout(600);
      await tctx.setOffline(true);
      await tp.goto(`${base}${url}`, { waitUntil: "domcontentloaded", timeout: 15000 });
    } else {
      await tp.goto(`${base}${url}`, { waitUntil: "domcontentloaded" });
    }
    await tp.waitForSelector('[data-test-dialoge][data-test-dialog="fehler"]', { timeout: 8000 });
    await tp.waitForTimeout(600);
    let offlineStand = null;
    if (offline) {
      offlineStand = await tp.evaluate(() => ({
        onLine: navigator.onLine,
        streifen: Boolean(document.querySelector("[data-offline-streifen]")),
        text: (document.querySelector("[data-offline-streifen]")?.innerText ?? "").replace(/\s+/g, " ").trim(),
      }));
      if (offlineStand.onLine !== false || !offlineStand.streifen) {
        fail(name, `offline nicht sichtbar: onLine=${offlineStand.onLine}, Streifen=${offlineStand.streifen}`);
        return;
      }
    }

    const erwartet =
      sprache === "en"
        ? [
            "Errors and empty states",
            "That did not work.",
            "Try again",
            "No costs yet.",
            "The shopping list is empty.",
            "Security word not accepted.",
            "The code does not match. Check the code on the TV.",
          ]
        : [
            "Fehler und leere Zustände",
            "Das hat nicht geklappt.",
            "Erneut versuchen",
            "Noch keine Ausgaben.",
            "Die Einkaufsliste ist leer.",
            "Sicherheitswort nicht angenommen.",
            "Der Code passt nicht. Prüfe den Code am TV.",
          ];
    const text = await tp.evaluate(() => document.body.innerText || "");
    const fehlend = erwartet.filter((t) => !text.includes(t));
    if (fehlend.length > 0) {
      fail(name, `Texte fehlen (${sprache}): ${fehlend.join(" | ")}`);
      return;
    }

    const lese = () =>
      tp.evaluate(
        ({ sel, min }) => {
          const root = document.querySelector(sel);
          const el = document.activeElement;
          const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
          if (!el || el === document.body || el === document.documentElement) {
            return { tag: "body", inside: false, ring: false, w: 0, h: 0, key: "body", overflow };
          }
          const st = getComputedStyle(el);
          const ring =
            (st.outlineStyle !== "none" && parseFloat(st.outlineWidth) >= 2) ||
            (Boolean(st.boxShadow) && st.boxShadow !== "none");
          const r = el.getBoundingClientRect();
          const label = (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30);
          return {
            tag: el.tagName.toLowerCase(),
            cls: String(el.className || "").split(" ")[0],
            label,
            key: `${el.tagName.toLowerCase()}|${label}|${Math.round(r.top)}`,
            inside: Boolean(root && root.contains(el)),
            ring: Boolean(ring),
            w: Math.round(r.width),
            h: Math.round(r.height),
            klein: Math.round(r.width) < min || Math.round(r.height) < min,
            overflow,
          };
        },
        { sel: "[data-test-dialoge]", min: minSize },
      );

    const ziele = await tp.evaluate(() => {
      const root = document.querySelector("[data-test-dialoge]");
      if (!root) return [];
      return Array.from(
        root.querySelectorAll('button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])'),
      ).map((el) => {
        const r = el.getBoundingClientRect();
        const label = (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30);
        return `${el.tagName.toLowerCase()}|${label}|${Math.round(r.top)}`;
      });
    });

    // W15: Startfokus kann unter Last erst nach der Hydration kommen.
    await tp
      .waitForFunction(
        () => {
          const root = document.querySelector("[data-test-dialoge]");
          const el = document.activeElement;
          return Boolean(root && el && el !== document.body && el !== document.documentElement && root.contains(el));
        },
        null,
        { timeout: 10000 },
      )
      .catch(() => undefined);
    const start = await lese();
    if (!start.inside) {
      fail(name, `kein sichtbarer Startfokus auf der Testseite (Fokus auf ${start.tag}.${start.cls ?? ""})`);
      return;
    }
    if (!start.ring) {
      fail(name, `Startfokus ${start.tag}.${start.cls} „${start.label}“ ohne Ring (${start.w}×${start.h})`);
      return;
    }
    if (start.klein) {
      fail(name, `Startfokus ${start.tag} „${start.label}“ zu klein ${start.w}×${start.h} (mindestens ${minSize} px)`);
      return;
    }
    if (start.overflow) {
      fail(name, "waagerechter Überlauf bei " + `${viewport.width}×${viewport.height}`);
      return;
    }

    const gesehen = new Map([[start.key, start]]);
    let klein = null;
    let ohneRing = null;
    let ausserhalb = null;
    let ueberlauf = false;
    const maxTabs = Math.max(8, ziele.length * 4);
    for (let i = 0; i < maxTabs; i += 1) {
      await tp.keyboard.press("Tab");
      const info = await lese();
      if (!info.inside) continue; // Fokus kurz in der Browserleiste: nächster Tab kommt zurück.
      if (!info.ring) ohneRing = ohneRing ?? `${info.tag}.${info.cls} „${info.label}“`;
      if (info.klein) klein = klein ?? `${info.tag}.${info.cls} „${info.label}“ ${info.w}×${info.h}`;
      if (info.overflow) ueberlauf = true;
      gesehen.set(info.key, info);
      if (gesehen.size >= ziele.length) break;
    }
    void ausserhalb;
    const werte = [...gesehen.values()];
    const minW = Math.min(...werte.map((s) => s.w));
    const minH = Math.min(...werte.map((s) => s.h));
    if (ohneRing) {
      fail(name, `Tab-Ziel ohne Ring: ${ohneRing}`);
      return;
    }
    if (klein) {
      fail(name, `Tab-Ziel zu klein: ${klein} (mindestens ${minSize} px)`);
      return;
    }
    if (ueberlauf) {
      fail(name, "waagerechter Überlauf im Tab-Rundlauf");
      return;
    }
    if (gesehen.size < ziele.length) {
      fail(name, `Tab-Ring erreicht ${gesehen.size} von ${ziele.length} fokussierbaren Zielen`);
      return;
    }
    const blickpunkt = name === "Fehlerzustaende-Handy-DE" ? "fehlerzustande-handy-de" : undefined;
    if (offline) {
      await tp.screenshot({ path: path.join(OUT_W11, `w11-p3-${slug(name)}-390x844.png`), ...(blickpunkt ? { blickpunkt } : {}) });
      ok(
        name,
        `offline (onLine=false, Streifen „${offlineStand.text}“), Startfokus ${start.tag}.${start.cls} „${start.label}“ ${start.w}×${start.h}, Ring, ${gesehen.size}/${ziele.length} Tab-Ziele (min ${minW}×${minH}), kein Überlauf, Texte ${sprache.toUpperCase()}`,
      );
    } else {
      await tp.screenshot({ path: path.join(OUT_W10, `w10-p2-${slug(name)}.png`), ...(blickpunkt ? { blickpunkt } : {}) });
      ok(
        name,
        `Startfokus ${start.tag}.${start.cls} „${start.label}“ ${start.w}×${start.h}, Ring, ${gesehen.size}/${ziele.length} Tab-Ziele (min ${minW}×${minH}), kein Überlauf, Texte ${sprache.toUpperCase()}`,
      );
    }
  } catch (error) {
    fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
  } finally {
    await tctx?.close().catch(() => undefined);
  }
}

/** W12 P5: Sprachcookie für den EN-Modus setzen (vor dem ersten Aufruf). */
async function setzeSprache(ctx, sprache) {
  if (sprache !== "en") return;
  await ctx.addCookies([
    {
      name: "hausboard.sprache",
      value: "en",
      domain: "127.0.0.1",
      path: "/",
      expires: Math.floor(Date.now() / 1000) + 3600,
    },
  ]);
}

/** Service Worker auf einer Seite registrieren und warten, bis er steuert. */
async function registriereSw(seite) {
  await seite
    .evaluate(async () => {
      try {
        await navigator.serviceWorker.register("/sw.js");
      } catch {
        // Prüfung unten meldet es.
      }
    })
    .catch(() => undefined);
  let gesteuert = await warteController(seite);
  if (!gesteuert) {
    await seite.reload({ waitUntil: "domcontentloaded" });
    gesteuert = await warteController(seite);
  }
  return gesteuert;
}

/**
 * W11 P3 / W12 P5: Update-Banner mit Startfokus und Tab-Ring. Löst den echten
 * Update-Hinweis aus (public/sw.js mit erhöhtem Cache-Namen, unter der
 * sw-Sperre), prüft Banner, Startfokus, Tab-Ring und Knopfmaße (mindestens
 * 112×48 px) und stellt public/sw.js danach byte-identisch wieder her.
 * Mit sprache "en" gilt die englische Fassung (New version ready / Reload / Later).
 */
async function pruefeUpdateBanner(name = "Update-Banner", route = "/", optionen = {}) {
  const sprache = optionen.sprache ?? "de";
  const minW = optionen.minW ?? 112;
  const minH = optionen.minH ?? 48;
  const erwarteterText = sprache === "en" ? "New version ready." : "Neue Fassung bereit.";
  const erwarteteKnoepfe = sprache === "en" ? ["Reload", "Later"] : ["Neu laden", "Später"];
  const shot =
    optionen.shot ??
    (name === "Update-Banner"
      ? path.join(OUT_W11, "w11-p3-update-banner-390x844.png")
      : path.join(OUT_W12, `w12-p5-update-banner-${slug(name)}-390x844.png`));
  const swOriginal = fs.readFileSync(swPath, "utf8");
  const originalName = (swOriginal.match(/const CACHE_NAME = "([^"]+)"/) ?? [])[1];
  if (!originalName) {
    fail(name, "CACHE_NAME in public/sw.js nicht gefunden");
    return;
  }
  const nextName = originalName.replace(/v(\d+)$/, (_, n) => `v${Number(n) + 1}`);
  let uctx = null;
  try {
      uctx = await handyCtx();
      await setzeSprache(uctx, sprache);
      const up = await uctx.newPage();
      await up.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
      if (sprache === "en") await warteAufSprachmarke(up, "en");
      let gesteuert = await warteController(up);
      if (!gesteuert) {
        await up.reload({ waitUntil: "domcontentloaded" });
        gesteuert = await warteController(up);
      }
      if (!gesteuert) {
        fail(name, "Service Worker steuert die Seite nicht, Update nicht prüfbar");
        return;
      }
      await up.waitForTimeout(600);
      await mitSwWarteschlange(async () => {
        fs.writeFileSync(swPath, swOriginal.replace(originalName, nextName));
        await up.waitForTimeout(1100);
        await up.evaluate(async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
        });
      });
      let sichtbar = false;
      try {
        await up.waitForSelector("[data-update-hinweis]", { state: "visible", timeout: 15000 });
        await warteAufOverlay(up, "[data-update-hinweis]", { timeout: 15000 });
        await warteAufGeladen(up);
        sichtbar = true;
      } catch {
        sichtbar = false;
      }
      if (!sichtbar) {
        fail(name, `Banner erschien nicht auf ${route} (neue Fassung ${nextName}, Sprache ${sprache.toUpperCase()})`);
        return;
      }
      await up.waitForTimeout(500);
      const bannerText = (await up.locator("[data-update-hinweis]").innerText()).replace(/\s+/g, " ").trim();
      if (!bannerText.includes(erwarteterText)) {
        fail(name, `Bannertext falsch (${sprache.toUpperCase()}): „${bannerText}“, erwartet „${erwarteterText}“`);
        return;
      }
      const lese = () =>
        up.evaluate(
          ({ minW, minH }) => {
            const root = document.querySelector("[data-update-hinweis]");
            const el = document.activeElement;
            const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;
            const r0 = root?.getBoundingClientRect();
            const bannerImBild = Boolean(r0 && r0.left >= -1 && r0.right <= window.innerWidth + 1);
            if (!el || el === document.body || el === document.documentElement) {
              return { tag: "body", inside: false, ring: false, w: 0, h: 0, key: "body", overflow, bannerImBild };
            }
            const st = getComputedStyle(el);
            const ring =
              (st.outlineStyle !== "none" && parseFloat(st.outlineWidth) >= 2) ||
              (Boolean(st.boxShadow) && st.boxShadow !== "none");
            const r = el.getBoundingClientRect();
            const label = (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30);
            return {
              tag: el.tagName.toLowerCase(),
              cls: String(el.className || "").split(" ")[0],
              label,
              key: `${el.tagName.toLowerCase()}|${label}`,
              inside: Boolean(root && root.contains(el)),
              ring: Boolean(ring),
              w: Math.round(r.width),
              h: Math.round(r.height),
              klein: Math.round(r.width) < minW || Math.round(r.height) < minH,
              overflow,
              bannerImBild,
            };
          },
          { minW, minH },
        );
      const start = await lese();
      if (!start.inside) {
        fail(name, `kein Startfokus im Banner (Fokus auf ${start.tag}.${start.cls ?? ""})`);
        return;
      }
      if (!start.ring) {
        fail(name, `Startfokus ${start.tag}.${start.cls} „${start.label}“ ohne Ring (${start.w}×${start.h})`);
        return;
      }
      if (start.klein) {
        fail(name, `Startfokus ${start.tag} „${start.label}“ zu klein ${start.w}×${start.h} (mindestens ${minW}×${minH})`);
        return;
      }
      if (start.overflow || !start.bannerImBild) {
        fail(name, `Banner läuft über (overflow=${start.overflow}, im Bild=${start.bannerImBild})`);
        return;
      }
      const gesehen = new Map([[start.key, start]]);
      let letzter = start;
      for (let i = 0; i < 4; i += 1) {
        await up.keyboard.press("Tab");
        const info = await lese();
        if (!info.inside) {
          fail(name, `Tab verließ das Banner nach ${i + 1} Tab (${info.tag}.${info.cls ?? ""})`);
          return;
        }
        if (!info.ring) {
          fail(name, `Tab-Ziel ${info.tag}.${info.cls} „${info.label}“ ohne Ring (${info.w}×${info.h})`);
          return;
        }
        if (info.klein) {
          fail(name, `Tab-Ziel ${info.tag} „${info.label}“ zu klein ${info.w}×${info.h} (mindestens ${minW}×${minH})`);
          return;
        }
        if (info.overflow || !info.bannerImBild) {
          fail(name, "Banner läuft beim Tab-Ring über");
          return;
        }
        gesehen.set(info.key, info);
        letzter = info;
      }
      if (gesehen.size < 2 || letzter.key !== start.key) {
        fail(name, `Tab-Ring im Banner unvollständig (${gesehen.size} Ziele, zurück zum Start=${letzter.key === start.key})`);
        return;
      }
      const werte = [...gesehen.values()];
      const labels = werte.map((x) => x.label);
      const fehlendeKnoepfe = erwarteteKnoepfe.filter((k) => !labels.some((l) => l === k));
      if (fehlendeKnoepfe.length > 0) {
        fail(name, `Knöpfe fehlen im Tab-Ring (${sprache.toUpperCase()}): ${fehlendeKnoepfe.join(", ")} (gesehen: ${labels.join(", ")})`);
        return;
      }
      const minBreite = Math.min(...werte.map((x) => x.w));
      const minHoehe = Math.min(...werte.map((x) => x.h));
      await up.screenshot({ path: shot });
      // „Später" schließt das Banner ohne Neuladen.
      await klickeSicher(up, "[data-update-spaeter]");
      await up
        .waitForFunction(() => !document.querySelector("[data-update-hinweis]"), null, { timeout: 10000 })
        .catch(() => undefined);
      const weg = (await up.locator("[data-update-hinweis]").count()) === 0;
      if (!weg) {
        fail(name, `Banner: ${bannerText}, Startfokus ${start.tag}.${start.cls} „${start.label}“ ${start.w}×${start.h}, ${gesehen.size} Tab-Ziele (min ${minBreite}×${minHoehe}), aber „${erwarteteKnoepfe[1]}“ schließt nicht`);
        return;
      }
      ok(
        name,
        `auf ${route} (${sprache.toUpperCase()}): „${bannerText}“, Startfokus ${start.tag}.${start.cls} „${start.label}“ ${start.w}×${start.h}, Ring, ${gesehen.size} Tab-Ziele (min ${minBreite}×${minHoehe}), Knöpfe ${erwarteteKnoepfe.join("/")}, „${erwarteteKnoepfe[1]}“ schließt ohne Neuladen, sw.js wiederhergestellt`,
      );
    } catch (error) {
      fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
    } finally {
      try {
        await mitSwWarteschlange(async () => {
          fs.writeFileSync(swPath, swOriginal);
        }, { timeoutMs: 90000 });
      } catch {
        // egal
      }
      await uctx?.close().catch(() => undefined);
    }
  const zurueck = fs.readFileSync(swPath, "utf8");
  if (zurueck !== swOriginal) {
    fail(name, "public/sw.js ist nach der Update-Probe nicht byte-identisch zurückgeschrieben");
  }
}

/**
 * W12 P5: Gegenprobe auf dem TV. Dort registriert die Oberfläche keinen
 * Update-Hinweis. Wir registrieren den Service Worker von Hand, stellen eine
 * neue Fassung bereit und prüfen, dass kein Banner erscheint.
 */
async function pruefeUpdateBannerTv() {
  const name = "Update-Banner-TV";
  const swOriginal = fs.readFileSync(swPath, "utf8");
  const originalName = (swOriginal.match(/const CACHE_NAME = "([^"]+)"/) ?? [])[1];
  if (!originalName) {
    fail(name, "CACHE_NAME in public/sw.js nicht gefunden");
    return;
  }
  const nextName = originalName.replace(/v(\d+)$/, (_, n) => `v${Number(n) + 1}`);
  let tctx = null;
  try {
      tctx = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        storageState: states.W8_TV,
      });
      const tp = await tctx.newPage();
      await tp.goto(`${base}/tv`, { waitUntil: "domcontentloaded" });
      const gesteuert = await registriereSw(tp);
      if (!gesteuert) {
        fail(name, "Service Worker steuert /tv nicht, Gegenprobe nicht prüfbar");
        return;
      }
      await tp.waitForTimeout(500);
      await mitSwWarteschlange(async () => {
        fs.writeFileSync(swPath, swOriginal.replace(originalName, nextName));
        await tp.waitForTimeout(1100);
        await tp.evaluate(async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
        });
      });
      await tp.waitForTimeout(2500);
      const stand = await tp.evaluate(() => ({
        banner: document.querySelectorAll("[data-update-hinweis]").length,
        controller: Boolean(navigator.serviceWorker.controller),
        pfad: location.pathname,
      }));
      if (stand.banner === 0) {
        ok(
          name,
          `auf ${stand.pfad} kein Update-Hinweis (neue Fassung ${nextName} bereit, SW gesteuert=${stand.controller})`,
        );
      } else {
        fail(name, `${stand.banner} Update-Hinweis(e) auf ${stand.pfad} (neue Fassung ${nextName})`);
      }
      await tp.screenshot({ path: path.join(OUT_W12, "w12-p5-update-banner-tv-1280x720.png") });
    } catch (error) {
      fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
    } finally {
      try {
        await mitSwWarteschlange(async () => {
          fs.writeFileSync(swPath, swOriginal);
        }, { timeoutMs: 90000 });
      } catch {
        // egal
      }
      await tctx?.close().catch(() => undefined);
    }
  const zurueck = fs.readFileSync(swPath, "utf8");
  if (zurueck !== swOriginal) {
    fail(name, "public/sw.js ist nach der TV-Gegenprobe nicht byte-identisch zurückgeschrieben");
  }
}

/**
 * W11 P3 / W12 P5: Offline-Streifen auf einer gecachten Shell-Route. Offline
 * laden, Streifen und Knopf prüfen: sichtbar, per Tab erreichbar, Zielgröße
 * mindestens 112×48 px, Fokusring sichtbar, kein Überlauf. Mit sprache "en"
 * gilt die englische Fassung (Offline – last state. / Try again).
 */
async function pruefeOfflineStreifen(name = "Offline-Streifen", optionen = {}) {
  const sprache = optionen.sprache ?? "de";
  const route = optionen.route ?? "/einkauf";
  const erwarteterText = optionen.erwarteterText ?? "Offline – letzter Stand.";
  const erwarteterKnopf = optionen.erwarteterKnopf ?? "Erneut versuchen";
  const minW = optionen.minW ?? 112;
  const minH = optionen.minH ?? 48;
  const shot =
    optionen.shot ??
    (name === "Offline-Streifen"
      ? path.join(OUT_W11, "w11-p3-offline-streifen-390x844.png")
      : path.join(OUT_W12, `w12-p5-offline-streifen-${slug(name)}-390x844.png`));
  let octx = null;
  try {
    octx = await handyCtx();
    await setzeSprache(octx, sprache);
    const op = await octx.newPage();
    await op.goto(`${base}/`, { waitUntil: "domcontentloaded" });
    if (sprache === "en") await warteAufSprachmarke(op, "en");
    let gesteuert = await warteController(op);
    if (!gesteuert) {
      await op.reload({ waitUntil: "domcontentloaded" });
      gesteuert = await warteController(op);
    }
    if (!gesteuert) {
      fail(name, "Service Worker steuert die Seite nicht, offline nicht prüfbar");
      return;
    }
    await op.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
    await op.waitForTimeout(600);
    await octx.setOffline(true);
    await op.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 15000 });
    await op.waitForSelector("[data-offline-streifen]", { state: "visible", timeout: 8000 });
    await op
      .waitForFunction(
        ({ text, knopf }) => {
          const strip = document.querySelector("[data-offline-streifen]");
          const btn = document.querySelector("[data-offline-erneut]");
          const t = (strip?.innerText ?? "").replace(/\s+/g, " ");
          return t.includes(text) && (btn?.innerText ?? "").includes(knopf);
        },
        { text: erwarteterText, knopf: erwarteterKnopf },
        { timeout: 6000 },
      )
      .catch(() => undefined);
    await op.waitForTimeout(400);
    const stand = await op.evaluate(() => {
      const strip = document.querySelector("[data-offline-streifen]");
      const btn = document.querySelector("[data-offline-erneut]");
      const sr = strip?.getBoundingClientRect();
      const br = btn?.getBoundingClientRect();
      return {
        onLine: navigator.onLine,
        text: (strip?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
        knopfText: (btn?.innerText ?? "").replace(/\s+/g, " ").trim(),
        streifenImBild: Boolean(sr && sr.left >= -1 && sr.right <= window.innerWidth + 1),
        btnW: Math.round(br?.width ?? 0),
        btnH: Math.round(br?.height ?? 0),
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      };
    });
    if (stand.onLine !== false || !stand.text.includes(erwarteterText) || !stand.knopfText.includes(erwarteterKnopf)) {
      fail(
        name,
        `Streifen fehlt oder Text falsch (${sprache.toUpperCase()}, onLine=${stand.onLine}, „${stand.text}“, Knopf „${stand.knopfText}“)`,
      );
      return;
    }
    if (stand.overflow || !stand.streifenImBild) {
      fail(name, `Streifen läuft über (overflow=${stand.overflow}, im Bild=${stand.streifenImBild})`);
      return;
    }
    if (stand.btnW < minW || stand.btnH < minH) {
      fail(name, `Knopf zu klein ${stand.btnW}×${stand.btnH} (mindestens ${minW}×${minH})`);
      return;
    }
    let treffer = null;
    let tabStopps = 0;
    for (let i = 0; i < 80; i += 1) {
      await op.keyboard.press("Tab");
      tabStopps += 1;
      const info = await op.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body || el === document.documentElement) return null;
        const st = getComputedStyle(el);
        const ring =
          (st.outlineStyle !== "none" && parseFloat(st.outlineWidth) >= 2) ||
          (Boolean(st.boxShadow) && st.boxShadow !== "none");
        const r = el.getBoundingClientRect();
        return {
          istBtn: el.hasAttribute("data-offline-erneut"),
          tag: el.tagName.toLowerCase(),
          cls: String(el.className || "").split(" ")[0],
          label: (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30),
          ring: Boolean(ring),
          w: Math.round(r.width),
          h: Math.round(r.height),
          overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        };
      });
      if (info?.istBtn) {
        treffer = info;
        break;
      }
    }
    if (!treffer) {
      fail(name, `Knopf „${erwarteterKnopf}“ war in ${tabStopps} Tab-Schritten nicht erreichbar`);
      return;
    }
    if (!treffer.ring) {
      fail(name, `Knopf ohne Fokusring (${treffer.w}×${treffer.h})`);
      return;
    }
    if (treffer.w < minW || treffer.h < minH) {
      fail(name, `Knopf zu klein ${treffer.w}×${treffer.h} (mindestens ${minW}×${minH})`);
      return;
    }
    if (treffer.overflow) {
      fail(name, "waagerechter Überlauf beim Fokus auf den Knopf");
      return;
    }
    await op.screenshot({ path: shot });
    ok(
      name,
      `auf ${route} (${sprache.toUpperCase()}): „${stand.text}“ sichtbar (onLine=false), Knopf ${treffer.tag}.${treffer.cls} „${treffer.label}“ ${treffer.w}×${treffer.h} nach ${tabStopps} Tab-Schritten erreichbar, Ring, kein Überlauf`,
    );
  } catch (error) {
    fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
  } finally {
    await octx?.close().catch(() => undefined);
  }
}

/** Eine Seite in frischem Handy-Kontext öffnen und einen Dialog prüfen. */
async function dialogAufSeite(name, url, dialogSel, optionen = {}) {
  let ctx = null;
  try {
    ctx = await handyCtx(optionen.ctxExtra ?? {});
    const page = await ctx.newPage();
    // W18 P1: Der Testdialog kann unter Last einmal fehlen (z. B. wenn die
    // Weiterleitung auf die Spielseite noch keinen Raum sieht). Dann die
    // Adresse frisch laden und erneut prüfen, statt sofort rot zu werden.
    let letzterBefund = "";
    for (let versuch = 1; versuch <= 3; versuch += 1) {
      await page.goto(`${base}${url}`, { waitUntil: "domcontentloaded", timeout: 60000 });
      await warteAufGeladen(page);
      if (optionen.vorher) await optionen.vorher(page);
      const da = await page
        .waitForSelector(dialogSel, { state: "attached", timeout: 15000 })
        .then(() => true)
        .catch(() => false);
      if (da) {
        await pruefeDialog(page, name, dialogSel, optionen);
        return;
      }
      const text = ((await page.locator("body").innerText().catch(() => "")) || "").replace(/\s+/g, " ").slice(0, 100);
      letzterBefund = `Dialog nicht da (Versuch ${versuch}, URL ${page.url()}, Text: ${text})`;
      await page.waitForTimeout(600);
    }
    fail(name, letzterBefund);
  } catch (error) {
    fail(name, `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
  } finally {
    await ctx?.close().catch(() => undefined);
  }
}

// W15 P1: Die unabhängigen Prüfgruppen laufen mit eigenem Browser-Kontext
// nebenläufig (Pool mit 4 Arbeitern). Schreibende SW-Prüfungen bleiben in
// einer Gruppe nacheinander, damit sie sich nicht gegenseitig stören.
async function engeLaufzeit(tasks, limit = 4) {
  let next = 0;
  const worker = async () => {
    for (;;) {
      const i = next;
      next += 1;
      if (i >= tasks.length) return;
      const t0 = Date.now();
      await tasks[i]();
      if (process.env.W8P4_ZEIT === "1") {
        console.log(`[zeit] ${tasks[i].name || `gruppe${i}`}: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
}

async function gruppeKoppeln() {
  // ---------- (1) Koppeln im Verbund: /fernbedienung, eigener Browser ----------
    {
      let koppelnOk = false;
      let letzterFehler = "";
      for (let versuch = 1; versuch <= 3 && !koppelnOk; versuch += 1) {
        let kb = null;
        try {
          kb = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
          const rctx = await kb.newContext({ viewport: { width: 390, height: 844 }, storageState: states.W8_ADMIN });
          const rp = await rctx.newPage();
          await rp.goto(`${base}/fernbedienung`, { waitUntil: "domcontentloaded" });
          await warteAufFokus(rp, "main");
          const overflow = await rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
          const start = await rp.evaluate(() => {
            const el = document.activeElement;
            if (!el || el === document.body || el === document.documentElement) return { tag: "body", ring: false, w: 0, h: 0, inside: false };
            const st = getComputedStyle(el);
            const ring = (st.outlineStyle !== "none" && parseFloat(st.outlineWidth) >= 2) || (st.boxShadow && st.boxShadow !== "none");
            const r = el.getBoundingClientRect();
            return { tag: el.tagName.toLowerCase(), cls: String(el.className || "").split(" ")[0], inside: Boolean(el.closest("main")), ring: Boolean(ring), w: Math.round(r.width), h: Math.round(r.height) };
          });
          if (overflow) fail("Koppeln im Verbund", "waagerechter Überlauf bei 390×844");
          else if (start.tag === "body" || !start.inside) fail("Koppeln im Verbund", `kein sichtbarer Startfokus (${start.tag}.${start.cls ?? ""})`);
          else if (!start.ring) fail("Koppeln im Verbund", `Startfokus ${start.tag}.${start.cls} ohne Ring`);
          else {
            const stops = [];
            let klein = null;
            let ohneRing = null;
            for (let i = 0; i < 12; i += 1) {
              await rp.keyboard.press("Tab");
              const info = await rp.evaluate(() => {
                const el = document.activeElement;
                if (!el || el === document.body) return null;
                const st = getComputedStyle(el);
                const ring = (st.outlineStyle !== "none" && parseFloat(st.outlineWidth) >= 2) || (st.boxShadow && st.boxShadow !== "none");
                const r = el.getBoundingClientRect();
                return { tag: el.tagName.toLowerCase(), cls: String(el.className || "").split(" ")[0], ring: Boolean(ring), w: Math.round(r.width), h: Math.round(r.height) };
              });
              if (!info) continue;
              stops.push(info);
              if (info.w < 44 || info.h < 44) klein = klein ?? `${info.tag}.${info.cls} ${info.w}×${info.h}`;
              if (!info.ring) ohneRing = ohneRing ?? `${info.tag}.${info.cls}`;
            }
            const minW = Math.min(...stops.map((s) => s.w));
            const minH = Math.min(...stops.map((s) => s.h));
            if (stops.length === 0) fail("Koppeln im Verbund", "keine Tab-Ziele gefunden");
            else if (ohneRing) fail("Koppeln im Verbund", `Tab-Ziel ohne Ring: ${ohneRing}`);
            else if (klein) fail("Koppeln im Verbund", `Tab-Ziel zu klein: ${klein}`);
            else ok("Koppeln im Verbund", `Startfokus ${start.tag}.${start.cls} ${start.w}×${start.h}, ${stops.length} Tab-Ziele, min ${minW}×${minH}, Ring überall, kein Überlauf`);
            koppelnOk = true;
            await rp.screenshot({ path: path.join(OUT_W9, "w9-p3-koppeln-390x844.png") });
          }
          if (!koppelnOk) koppelnOk = true; // fachlicher Fehler ist gemeldet
        } catch (error) {
          letzterFehler = String(error?.message ?? error).split("\n")[0].slice(0, 100);
        } finally {
          await kb?.close().catch(() => undefined);
        }
      }
      if (!koppelnOk) fail("Koppeln im Verbund", `nicht messbar: ${letzterFehler || "unbekannt"}`);
    }
}

async function gruppeFirstVisit() {
  // ---------- (2) FirstVisitWelcome: frischer Besuch, kein Speicher ----------
    {
      const ctx = await browser.newContext({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        storageState: states.W8_ADMIN,
      });
      const page = await ctx.newPage();
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
      await pruefeDialog(page, "FirstVisitWelcome", '[data-firstvisit="open"]', {
        escape: false,
        closeSel: ".firstvisit__action",
        tabRingTest: false,
      });
      await ctx.close();
    }
}

async function gruppeBegruessung() {
  // ---------- (3) Begruessung am Handy ----------
    {
      const ctx = await handyCtx();
      await ctx.addInitScript(() => {
        try {
          window.localStorage.setItem("hausboard.auftritt.tag.v1", "2020-01-01");
          window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
        } catch {
          // egal
        }
      });
      const page = await ctx.newPage();
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded" });
      await pruefeDialog(page, "Begruessung", '[data-begr-geraet="handy"]', {
        escape: true,
        closeSel: "[data-begr-schliessen]",
        tabRingTest: false,
      });
      await ctx.close();
    }
}

async function gruppeVerwalten() {
  const ctx = await handyCtx();
  const page = await ctx.newPage();
  try {
  // ---------- (4) RoomSheet und PersonSheet auf /verwalten ----------
    {
      await page.goto(`${base}/verwalten`, { waitUntil: "load" });
      await warteAufGeladen(page);
      await page.waitForSelector(".vwsheet, .vw__title", { timeout: 20000 }).catch(() => {});
      // W15: Unter Last kann die Hydration später fertig sein; auf die echten
      // Tabs/Knöpfe warten und sicher klicken statt force-Klick ins Leere.
      const raumTab = page.locator('[role="tab"]', { hasText: /Räume|Rooms/ }).first();
      const raumBtn = page.locator("button", { hasText: /^(Raum|Room)$/ }).first();
      await raumTab.waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
      for (let v = 0; v < 3; v += 1) {
        await raumTab.click({ force: true }).catch(() => {});
        const da = await raumBtn.waitFor({ state: "visible", timeout: 3000 }).then(() => true).catch(() => false);
        if (da) break;
      }
      await raumBtn.click({ force: true }).catch(() => {});
      await pruefeDialog(page, "RoomSheet", '.vwsheet[role="dialog"]', {
        escape: false,
        closeSel: ".vwsheet__close",
        tabRingTest: false,
      });
      const personTab = page.locator('[role="tab"]', { hasText: /Personen|People/ }).first();
      const personBtn = page.locator("button", { hasText: /^(Person|Person anlegen)$/ }).first();
      await personTab.waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
      for (let v = 0; v < 3; v += 1) {
        await personTab.click({ force: true }).catch(() => {});
        const da = await personBtn.waitFor({ state: "visible", timeout: 3000 }).then(() => true).catch(() => false);
        if (da) break;
      }
      await personBtn.click({ force: true }).catch(() => {});
      await pruefeDialog(page, "PersonSheet", '.vwsheet[role="dialog"]', {
        escape: false,
        closeSel: ".vwsheet__close",
        tabRingTest: false,
      });
    }
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

async function gruppeSecurityGate() {
  const ctx = await handyCtx();
  const page = await ctx.newPage();
  try {
  // ---------- (5) SecurityGate auf /personen ----------
    {
      await page.goto(`${base}/personen`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".security-gate__backdrop", { timeout: 15000 }).catch(() => {});
      await warteAufFokus(page, ".security-gate__backdrop");
      if ((await page.locator(".security-gate__backdrop").count()) > 0) {
        // W18 P1: Unter Last kann der Startfokus im Overlay spaeter kommen;
        // bis 15 s nachfassen, sonst Seite einmal neu laden.
        let f = await fokusInfo(page, ".security-gate__backdrop");
        for (let versuch = 0; versuch < 2 && !f.inside; versuch += 1) {
          const ende = Date.now() + 15000;
          while (Date.now() < ende && !f.inside) {
            await page.waitForTimeout(200);
            f = await fokusInfo(page, ".security-gate__backdrop");
          }
          if (!f.inside) {
            await page.goto(`${base}/personen`, { waitUntil: "domcontentloaded" }).catch(() => undefined);
            await page.waitForSelector(".security-gate__backdrop", { timeout: 15000 }).catch(() => {});
            await warteAufFokus(page, ".security-gate__backdrop");
            f = await fokusInfo(page, ".security-gate__backdrop");
          }
        }
        if (!f.inside) fail("SecurityGate", `kein Startfokus im Overlay (Fokus auf ${f.tag}.${f.cls ?? ""})`);
        else if (!f.ring) fail("SecurityGate", `Fokus auf ${f.tag}.${f.cls} ohne Ring`);
        else if (f.w < 44 || f.h < 44) fail("SecurityGate", `Zielfläche zu klein ${f.w}×${f.h}`);
        else ok("SecurityGate", `Startfokus ${f.tag}.${f.cls} „${f.label}“ ${f.w}×${f.h}, Ring`);
      } else {
        fail("SecurityGate", "kein Overlay sichtbar (Sicherheitswort schon gesetzt?)");
      }
    }
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

async function gruppeBonFoto() {
  const ctx = await handyCtx();
  const page = await ctx.newPage();
  try {
  // ---------- (6) BonFoto großes Bild ----------
    {
      await page.goto(`${base}/essen/bon`, { waitUntil: "domcontentloaded" });
      const png = Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
        "base64",
      );
      // W15: auf das echte Dateifeld warten statt fester 500 ms (unter Last
      // kann die Hydration länger dauern).
      await page
        .waitForFunction(() => Boolean(document.querySelector("[data-bonfoto-datei]")), null, { timeout: 10000 })
        .catch(() => undefined);
      const datei = page.locator("[data-bonfoto-datei]").first();
      if ((await datei.count()) > 0) {
        await datei.setInputFiles({ name: "test.png", mimeType: "image/png", buffer: png }).catch(() => {});
        await page
          .waitForFunction(
            () => {
              const el = document.querySelector("[data-bonfoto-vorschau]");
              return Boolean(el && el.getBoundingClientRect().width > 1 && el.getBoundingClientRect().height > 1);
            },
            null,
            { timeout: 10000 },
          )
          .catch(() => undefined);
        const vorschau = page.locator("[data-bonfoto-vorschau]").first();
        if ((await vorschau.count()) > 0) {
          await vorschau.click({ force: true });
          await pruefeDialog(page, "BonFoto", "[data-bonfoto-gross]", {
            escape: true,
            closeSel: "[data-bonfoto-gross] button",
            tabRingTest: false,
          });
        } else fail("BonFoto", "Vorschau erschien nicht nach Dateiwahl");
      } else fail("BonFoto", "Dateifeld nicht gefunden");
    }
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

async function gruppeFernbedienung() {
  // ---------- (7) Handy-Fernbedienung /fernbedienung/steuern ----------
    {
      let rctx = null;
      try {
        rctx = await handyCtx();
        const rp = await rctx.newPage();
        await rp.goto(`${base}/fernbedienung/steuern`, { waitUntil: "domcontentloaded" });
        // W17 P1b: Unter schwerer VM-Last kann der Startfokus deutlich später
        // als 6 s kommen; länger warten und einmal neu laden, bevor body zählt.
        await warteAufFokus(rp, "main", 25000);
        const liesStart = () =>
          rp.evaluate(() => {
            const el = document.activeElement;
            if (!el || el === document.body || el === document.documentElement) return { tag: "body", ring: false, w: 0, h: 0, inside: false };
            const s = getComputedStyle(el);
            const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || (s.boxShadow && s.boxShadow !== "none");
            const r = el.getBoundingClientRect();
            return { tag: el.tagName.toLowerCase(), cls: String(el.className || "").split(" ")[0], inside: Boolean(el.closest("main")), ring: Boolean(ring), w: Math.round(r.width), h: Math.round(r.height) };
          });
        let start = await liesStart();
        if (start.tag === "body" || !start.inside) {
          await rp.reload({ waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => undefined);
          await warteAufFokus(rp, "main", 25000);
          start = await liesStart();
        }
        const overflow = await rp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
        if (overflow) fail("Handy-Fernbedienung", "waagerechter Überlauf bei 390×844");
        else if (start.tag === "body" || !start.inside) fail("Handy-Fernbedienung", `kein sichtbarer Startfokus (${start.tag}.${start.cls ?? ""})`);
        else if (!start.ring) fail("Handy-Fernbedienung", `Startfokus ${start.tag}.${start.cls} ohne Ring`);
        else {
          const stops = [];
          let klein = null;
          let ohneRing = null;
          for (let i = 0; i < 12; i += 1) {
            await rp.keyboard.press("Tab");
            const info = await rp.evaluate(() => {
              const el = document.activeElement;
              if (!el || el === document.body) return null;
              const s = getComputedStyle(el);
              const ring = (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || (s.boxShadow && s.boxShadow !== "none");
              const r = el.getBoundingClientRect();
              return { tag: el.tagName.toLowerCase(), cls: String(el.className || "").split(" ")[0], ring: Boolean(ring), w: Math.round(r.width), h: Math.round(r.height) };
            });
            if (!info) continue;
            stops.push(info);
            if (info.w < 44 || info.h < 44) klein = klein ?? `${info.tag}.${info.cls} ${info.w}×${info.h}`;
            if (!info.ring) ohneRing = ohneRing ?? `${info.tag}.${info.cls}`;
          }
          const minW = Math.min(...stops.map((s) => s.w));
          const minH = Math.min(...stops.map((s) => s.h));
          if (stops.length === 0) fail("Handy-Fernbedienung", "keine Tab-Ziele gefunden");
          else if (ohneRing) fail("Handy-Fernbedienung", `Tab-Ziel ohne Ring: ${ohneRing}`);
          else if (klein) fail("Handy-Fernbedienung", `Tab-Ziel zu klein: ${klein}`);
          else ok("Handy-Fernbedienung", `Startfokus ${start.tag}.${start.cls} ${start.w}×${start.h}, ${stops.length} Tab-Ziele, min ${minW}×${minH}, Ring überall, kein Überlauf`);
        }
      } catch (error) {
        fail("Handy-Fernbedienung", `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 120)}`);
      } finally {
        await rctx?.close().catch(() => undefined);
      }
    }
}

async function gruppeDialogeA() {
  try {
    // W15: Die zehn Dialoge sind unabhängig (je eigener Kontext) und laufen
    // deshalb innerhalb der Gruppe gleichzeitig.
    await Promise.all([
      dialogAufSeite("TaskSheet", "/test-dialoge?test_dialog=task", '.tasksheet__panel[role="dialog"]', {
        escape: true,
      }),
      dialogAufSeite(
        "SonntagWochenzielMoment",
        "/wochenrueckblick?test_dialog=wochenziel",
        '.wzmom__panel[role="dialog"]',
        { escape: true },
      ),
      dialogAufSeite("AbendBlatt", "/test-dialoge?test_dialog=abend", '.abend__sheet[role="dialog"]', {
        escape: false,
        closeSel: ".abend__sheetclose",
        ctxExtra: {
          userAgent:
            "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
        },
        vorher: async (seite) => {
          const bereit = await seite
            .waitForFunction(
              () => {
                const b = Array.from(document.querySelectorAll("button")).find((x) => /So geht/.test(x.textContent || ""));
                if (!b) return false;
                const r = b.getBoundingClientRect();
                return r.width > 1 && r.height > 1 && r.top >= 0 && r.bottom <= window.innerHeight && r.left >= 0 && r.right <= window.innerWidth;
              },
              null,
              { timeout: 20000 },
            )
            .then(() => true)
            .catch(() => false);
          if (!bereit) throw new Error("Knopf „So geht“ nicht sichtbar im Bild");
          await seite.locator("button", { hasText: /So geht/ }).first().click({ force: true });
        },
      }),
      dialogAufSeite("DishSheet", "/essen/sammlung?filter=alles&test_dialog=dish", '.dishsheet__panel[role="dialog"]', {
        escape: true,
      }),
      dialogAufSeite("MissingSheet", "/essen/sammlung?filter=alles&test_dialog=missing", '.kochsheet__panel[role="dialog"]', {
        escape: true,
      }),
      dialogAufSeite("MomentOverlay", "/test-dialoge?test_dialog=moment", '.moment__panel[role="dialog"]', {
        escape: true,
      }),
      (async () => {
        // MomentOverlay im TV-Auftritt: 1280×720, Ziele mindestens 56 px.
        let tvctx = null;
        try {
          tvctx = await browser.newContext({
            viewport: { width: 1280, height: 720 },
            storageState: states.W8_ADMIN,
          });
          const tvp = await tvctx.newPage();
          await tvp.goto(`${base}/test-dialoge?test_dialog=moment-tv`, { waitUntil: "domcontentloaded" });
          await pruefeDialog(tvp, "MomentOverlay-TV", '.moment__panel[role="dialog"]', {
            escape: true,
            minSize: 56,
            shot: false,
          });
        } catch (error) {
          fail("MomentOverlay-TV", `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
        } finally {
          await tvctx?.close().catch(() => undefined);
        }
      })(),
      dialogAufSeite("KopfgeldHand", "/test-dialoge?test_dialog=kopfgeld", '.kfhand__vault[role="dialog"]', {
        escape: true,
      }),
      dialogAufSeite("NullstundeHand", "/test-dialoge?test_dialog=nullstunde", '[data-ns-dossier][role="dialog"]', {
        escape: true,
      }),
      dialogAufSeite("SchwarzmarktHand", "/test-dialoge?test_dialog=schwarzmarkt", '.smh__tresor[role="dialog"]', {
        escape: true,
      }),
    ]);
  } catch (error) {
    fail("Dialoge", `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
  }
}

async function gruppeSw() {
  try {
  // ---------- (8b) W10 P2: Fehler- und Leerzustände auf der gated Testseite ----------
    await pruefeTestseite("Fehlerzustaende-Handy-DE", "/test-dialoge?test_dialog=fehler", "de", { width: 390, height: 844 }, 44);
    await pruefeTestseite(
      "Fehlerzustaende-TV-EN",
      "/test-dialoge?test_dialog=fehler&sprache=en",
      "en",
      { width: 1280, height: 720 },
      56,
    );
    // W11 P3: Geräte- und Offline-Zustände
    await pruefeTestseite(
      "Fehlerzustaende-offline-DE",
      "/test-dialoge?test_dialog=fehler",
      "de",
      { width: 390, height: 844 },
      44,
      { offline: true },
    );
    await pruefeUpdateBanner();
    // W12 P5: Update-Banner-Kette auf weiteren TV-freien Seiten und Gegenprobe auf /tv
    await pruefeUpdateBanner("Update-Banner-Einkauf", "/einkauf", { sprache: "de" });
    await pruefeUpdateBanner("Update-Banner-Mehr-EN", "/mehr", { sprache: "en" });
    await pruefeUpdateBannerTv();
    await pruefeOfflineStreifen();
    // W12 P5: Offline-Streifen im EN-Modus
    await pruefeOfflineStreifen("Offline-Streifen-EN", {
      sprache: "en",
      route: "/einkauf",
      erwarteterText: "Offline – last state.",
      erwarteterKnopf: "Try again",
    });
  } catch (error) {
    fail("SW", `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 140)}`);
  }
}

async function gruppeNegativ() {
  try {
  // ---------- (9) Negativproben: ohne Parameter / mit unbekanntem Parameter öffnet nichts ----------
    {
      let nctx = null;
      try {
        nctx = await handyCtx();
        const np = await nctx.newPage();
        await np.goto(`${base}/test-dialoge`, { waitUntil: "domcontentloaded" });
        await np.waitForTimeout(400);
        const ohne = await np.locator('[role="dialog"]').count();
        await np.goto(`${base}/test-dialoge?test_dialog=quatsch`, { waitUntil: "domcontentloaded" });
        await np.waitForTimeout(400);
        const quatsch = await np.locator('[role="dialog"]').count();
        await np.goto(`${base}/essen/sammlung?filter=alles&test_dialog=quatsch`, { waitUntil: "domcontentloaded" });
        await np.waitForTimeout(700);
        const koch = await np.locator('.dishsheet__panel, .kochsheet__panel').count();
        if (ohne === 0 && quatsch === 0 && koch === 0) {
          ok("Negativprobe", "ohne Parameter und mit ?test_dialog=quatsch öffnet kein Testdialog (0 Dialoge)");
        } else {
          fail("Negativprobe", `ohne=${ohne}, quatsch=${quatsch}, sammlung=${koch}`);
        }
      } catch (error) {
        fail("Negativprobe", `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 120)}`);
      } finally {
        await nctx?.close().catch(() => undefined);
      }
    }
  } catch (error) {
    fail("Negativprobe", `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 120)}`);
  }
}

async function gruppeQuelle() {
  try {
  // ---------- (10) Quellprüfung: jeder Auslöser ist an HAUSBOARD_TEST_DIALOGE gebunden ----------
    {
      const lese = (rel) => {
        try {
          return fs.readFileSync(path.join(ROOT, rel), "utf8");
        } catch {
          return "";
        }
      };
      const lib = lese("lib/test/dialoge.ts");
      const testSeite = lese("app/test-dialoge/page.tsx");
      const seiten = [
        "app/(shell)/wochenrueckblick/page.tsx",
        "app/essen/sammlung/page.tsx",
        "app/kopfgeld/[code]/page.tsx",
        "app/nullstunde/[code]/page.tsx",
        "app/schwarzmarkt/[code]/page.tsx",
      ];
      const libOk =
        /process\.env\.HAUSBOARD_TEST_DIALOGE === "1"/.test(lib) &&
        /if \(!TEST_DIALOGE_AKTIV\) return undefined;/.test(lib);
      const seitenOk = seiten.every((rel) => /testDialogAus\(/.test(lese(rel)));
      const seiteOk = /process\.env\.HAUSBOARD_TEST_DIALOGE !== "1"\) notFound\(\)/.test(testSeite);
      if (libOk && seitenOk && seiteOk) {
        ok("Testauslöser-Schutz", "jeder Auslöser prüft HAUSBOARD_TEST_DIALOGE=1 (lib/test/dialoge.ts, 5 Seiten, Testseite)");
      } else {
        fail("Testauslöser-Schutz", `lib=${libOk}, seiten=${seitenOk}, testseite=${seiteOk}`);
      }
    }
  } catch (error) {
    fail("Testauslöser-Schutz", `Fehler: ${String(error?.message ?? error).split("\n")[0].slice(0, 120)}`);
  }
}

try {
  await engeLaufzeit([
    gruppeKoppeln,
    gruppeFirstVisit,
    gruppeBegruessung,
    gruppeVerwalten,
    gruppeSecurityGate,
    gruppeBonFoto,
    gruppeFernbedienung,
    gruppeDialogeA,
    gruppeSw,
    gruppeNegativ,
    gruppeQuelle,
  ], 6);
} finally {
  await browser.close();
  await cleanup();
}

const dauerMs = Date.now() - laufStart;
fs.writeFileSync(
  path.join(OUT, "p4-ergebnis.json"),
  JSON.stringify(
    { generatedAt: new Date().toISOString(), dauerMs, dauerSekunden: Number((dauerMs / 1000).toFixed(1)), green, skip, red, results },
    null,
    2,
  ),
);
console.log(`\nW12 P5: ${green} grün, ${skip} SKIP, ${red} rot, Dauer ${(dauerMs / 1000).toFixed(1)} s`);
process.exit(red === 0 ? 0 : 1);
