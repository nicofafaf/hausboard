#!/usr/bin/env node
/**
 * Welle W6 – Sichtprüfung: Screenshots in 390×844 (Handy) und 1280×720 (TV)
 * der neuen Auftritte, inklusive Überlauf-Messung (scrollWidth gegen Fenster),
 * Startauftritt-Dauer und Nachtmodus.
 * Aufruf: node scripts/w6-shots.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "screenshots", "w6");
fs.mkdirSync(OUT, { recursive: true });

const report = [];
const problems = [];

async function measure(page, name) {
  const m = await page.evaluate(() => {
    const doc = document.documentElement;
    const wide = [];
    for (const el of Array.from(document.querySelectorAll("body *"))) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > window.innerWidth + 1 || r.left < -1) {
        const style = getComputedStyle(el);
        if (style.position === "fixed" || style.visibility === "hidden" || style.opacity === "0") continue;
        if (el.closest(".wplan__tage, [data-wochenplan], .shopnow, .vpakete, .buehne, .bp__stage")) continue;
        wide.push(`${el.tagName.toLowerCase()}.${String(el.className).split(" ")[0]}(${Math.round(r.left)}..${Math.round(r.right)})`);
      }
      if (wide.length >= 6) break;
    }
    return {
      view: `${window.innerWidth}x${window.innerHeight}`,
      scrollWidth: doc.scrollWidth,
      scrollHeight: doc.scrollHeight,
      innerWidth: window.innerWidth,
      innerHeight: window.innerHeight,
      ueberlaufX: doc.scrollWidth > window.innerWidth + 1,
      ueberlaufY: doc.scrollHeight > window.innerHeight + 1,
      breite: wide,
    };
  });
  report.push({ name, ...m });
  if (m.ueberlaufX) problems.push(`${name}: waagerechter Überlauf ${m.scrollWidth} > ${m.innerWidth} (${m.breite.join(", ")})`);
  return m;
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  return measure(page, name);
}

const { base, states, env, cleanup } = await startTvCheck({
  stateSpecs: { W6_ADMIN: "admin", W6_TV: "tv" },
});
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

try {
  // ---------- Handy 390×844 ----------
  const handyCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    storageState: states.W6_ADMIN,
  });
  await handyCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // Ohne Speicher bleibt der erste Besuch sichtbar.
    }
  });
  const handy = await handyCtx.newPage();

  // Startauftritt: erscheint beim ersten Öffnen der Sitzung, verschwindet binnen 1,5 s.
  await handy.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await handy.waitForSelector("[data-w6-auftritt]", { timeout: 3000 }).catch(() => {});
  const auftrittDa = await handy.locator("[data-w6-auftritt]").count();
  const t0 = Date.now();
  if (auftrittDa > 0) await handy.screenshot({ path: path.join(OUT, "handy-startauftritt-390x844.png") });
  await handy.waitForFunction(() => !document.querySelector("[data-w6-auftritt]"), null, { timeout: 2500 }).catch(() => {});
  const auftrittWeg = await handy.evaluate(() => !document.querySelector("[data-w6-auftritt]"));
  const auftrittMs = Date.now() - t0;
  const sichtbar = await handy.evaluate(() => Boolean(document.querySelector("[data-begr]")));
  report.push({ name: "handy-startauftritt", da: auftrittDa, weg: auftrittWeg, msBisWeg: auftrittMs, startSichtbar: sichtbar });
  if (auftrittDa > 0 && (!auftrittWeg || auftrittMs > 1500)) problems.push(`startauftritt: nicht binnen 1,5 s weg (${auftrittMs} ms)`);
  await handy.locator('[data-begr-geraet="handy"] [data-begr-schliessen]').first().click({ force: true }).catch(() => {});
  await handy.waitForTimeout(500);
  const handyStart = await handy.evaluate(() => ({
    auftrittJetzt: Boolean(document.querySelector("[data-w6-auftritt]")),
  }));
  report.push({ name: "handy-start-nach-herz", ...handyStart });
  await shot(handy, "handy-start-390x844");

  const routes = [
    ["demo", "/demo", "[data-demo]"],
    ["datenschutz", "/datenschutz", "main"],
    ["mehr", "/mehr", "main"],
    ["einstellungen", "/einstellungen", "[data-klang-schalter]"],
    ["ausgaben", "/ausgaben", "main"],
    ["konto", "/konto", "main"],
    ["einkauf", "/einkauf", ".shopnow"],
    ["wochenrueckblick", "/wochenrueckblick", "main"],
  ];
  for (const [name, route, sel] of routes) {
    const res = await handy.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
    if (sel) await handy.waitForSelector(sel, { timeout: 5000 }).catch(() => {});
    await handy.waitForTimeout(700);
    report.push({ name: `handy-route-${name}`, status: res?.status() ?? null });
    await shot(handy, `handy-${name}-390x844`);
  }

  // Nachtmodus sichtbar: Attribut setzen (Uhrzeit der Prüfung ist Tag).
  await handy.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await handy.waitForTimeout(900);
  await handy.locator('[data-begr-geraet="handy"] [data-begr-schliessen]').first().click({ force: true }).catch(() => {});
  const tagAttr = await handy.getAttribute("html", "data-nacht");
  await handy.evaluate(() => document.documentElement.setAttribute("data-nacht", "1"));
  await handy.waitForTimeout(800);
  const nachtFilter = await handy.evaluate(() => getComputedStyle(document.body).filter);
  report.push({ name: "nachtmodus", tagAttr, nachtFilter });
  await shot(handy, "handy-start-nacht-390x844");
  await handyCtx.close();

  // Reduzierte Bewegung: kein Startauftritt, Startseite sofort da.
  const ruhigCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
    storageState: states.W6_ADMIN,
  });
  await ruhigCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // egal
    }
  });
  const ruhig = await ruhigCtx.newPage();
  await ruhig.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await ruhig.waitForTimeout(250);
  const ruhigInfo = await ruhig.evaluate(() => ({
    auftritt: Boolean(document.querySelector("[data-w6-auftritt]")),
    startSichtbar: Boolean(document.querySelector("[data-hstart-root], main")),
  }));
  report.push({ name: "startauftritt-reduziert", ...ruhigInfo });
  if (ruhigInfo.auftritt) problems.push("startauftritt: erscheint trotz reduzierter Bewegung");
  await ruhigCtx.close();

  // ---------- TV 1280×720 ----------
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: states.W6_TV });
  const tv = await tvCtx.newPage();

  await tv.goto(`${base}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tvt-root]", { timeout: 15000, state: "attached" }).catch(() => {});
  await tv.locator('[data-begr-geraet="tv"] [data-begr-schliessen]').first().click({ force: true }).catch(() => {});
  await tv.waitForTimeout(900);
  report.push({ name: "tv-uebersicht-url", url: tv.url() });
  const uebersicht = await tv.evaluate(() => ({
    karten: Array.from(document.querySelectorAll("[data-tvt-card]")).map((el) => el.getAttribute("data-tvt-card")),
    neu: document.querySelectorAll("[data-tvt-neu] [data-tvt-card]").length,
    fokus: document.activeElement?.getAttribute("data-tvt-card") ?? document.activeElement?.tagName ?? null,
    scrollY: document.documentElement.scrollHeight > window.innerHeight + 1,
  }));
  report.push({ name: "tv-uebersicht", ...uebersicht });
  await shot(tv, "tv-uebersicht-1280x720");

  const tvRoutes = [
    ["tv-start", "/tv", "[data-tvh-root]"],
    ["tv-einkauf", "/tv/einkauf", "[data-tv-einkauf]"],
    ["tv-timer", "/tv/timer", "[data-tv-timer]"],
    ["tv-kochrad", "/tv/essen/rad", "[data-kochrad]"],
    ["tv-ziele", "/tv/ziele", "[data-tv-wochenziele]"],
  ];
  for (const [name, route, sel] of tvRoutes) {
    const res = await tv.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
    if (sel) await tv.waitForSelector(sel, { timeout: 15000 }).catch(() => {});
    await tv.locator('[data-begr-geraet="tv"] [data-begr-schliessen]').first().click({ force: true }).catch(() => {});
    await tv.waitForTimeout(1100);
    const focus = await tv.evaluate(() => {
      const a = document.activeElement;
      return a ? `${a.tagName.toLowerCase()}${a.getAttribute("data-tv-timer-toggle") !== null ? "[toggle]" : ""}` : null;
    });
    report.push({ name: `route-${name}`, status: res?.status() ?? null, focustag: focus });
    await shot(tv, `${name}-1280x720`);
  }
  await tvCtx.close();
} finally {
  await browser.close();
  await cleanup();
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify({ report, problems }, null, 2));
console.log(JSON.stringify({ report, problems }, null, 2));
if (problems.length > 0) {
  console.error(`\n${problems.length} ÜBERLAUF/PROBLEM:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log("\nW6 Sichtprüfung: keine Überläufe.");
