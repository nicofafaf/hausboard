#!/usr/bin/env node
/**
 * Welle W4 – Sichtprüfung: Screenshots in 390×844 (Handy) und 1280×720 (TV)
 * der neuen Auftritte, inklusive Überlauf-Messung (scrollWidth gegen Fenster).
 * Aufruf: node scripts/w4-shots.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "screenshots", "w4");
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

const { base, states, cleanup } = await startTvCheck({
  stateSpecs: { W4_ADMIN: "admin", W4_TV: "tv" },
});
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

try {
  // ---------- Handy 390×844 ----------
  const handyCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    storageState: states.W4_ADMIN,
  });
  await handyCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // Ohne Speicher bleibt der erste Besuch sichtbar.
    }
  });
  const handy = await handyCtx.newPage();

  await handy.goto(`${base}/`, { waitUntil: "domcontentloaded" });
  await handy.waitForSelector("[data-begr]", { timeout: 30000 }).catch(() => {});
  const begrText = await handy.locator("[data-begr-text]").first().textContent().catch(() => null);
  report.push({ name: "handy-begruessung-text", text: begrText, tageszeit: await handy.getAttribute("[data-begr]", "data-begr-tageszeit").catch(() => null) });
  await handy.waitForTimeout(500);
  await shot(handy, "handy-start-begruessung-390x844");
  await handy.locator('[data-begr-geraet="handy"] [data-begr-schliessen]').first().click({ force: true }).catch(() => {});
  await handy.waitForTimeout(400);
  await shot(handy, "handy-start-390x844");
  // Neu laden: Begrüßung darf nicht wieder kommen (einmal pro Tag).
  await handy.reload({ waitUntil: "domcontentloaded" });
  await handy.waitForTimeout(800);
  const nochmal = await handy.locator("[data-begr]").count();
  report.push({ name: "handy-begruessung-wiederholt", anzahl: nochmal });

  await handy.goto(`${base}/wochenrueckblick`, { waitUntil: "domcontentloaded" });
  await handy.waitForTimeout(800);
  await shot(handy, "wochenrueckblick-390x844");

  await handy.goto(`${base}/fernbedienung/steuern`, { waitUntil: "domcontentloaded" });
  await handy.waitForSelector("[data-tvrc-pad]", { timeout: 15000 }).catch(() => {});
  await handy.waitForTimeout(500);
  const pad = await handy.locator("[data-tvrc-feedback]").count();
  report.push({ name: "fernbedienung-steuerflaeche", elemente: pad });
  await shot(handy, "fernbedienung-390x844");
  await handyCtx.close();

  // ---------- TV 1280×720 ----------
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: states.W4_TV });
  const tv = await tvCtx.newPage();

  await tv.goto(`${base}/tv`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  await tv.waitForSelector("[data-begr]", { timeout: 8000 }).catch(() => {});
  await tv.waitForTimeout(500);
  await shot(tv, "tv-start-begruessung-1280x720");
  await tv.locator('[data-begr-geraet="tv"] [data-begr-schliessen]').first().click({ force: true }).catch(() => {});
  await tv.waitForTimeout(500);
  await shot(tv, "tv-start-1280x720");
  const tvTexts = await tv.evaluate(() => ({
    ansage: document.querySelector("[data-tvh-ansage]")?.textContent?.trim() ?? null,
    ansageArt: document.querySelector("[data-tvh-ansage]")?.getAttribute("data-tvh-ansage-art") ?? null,
    ansageFont: document.querySelector(".tvd__ansage") ? parseFloat(getComputedStyle(document.querySelector(".tvd__ansage")).fontSize) : 0,
    tagesessen: document.querySelector("[data-tvh-tagesessen]")?.textContent?.trim() ?? null,
    zuhause: document.querySelectorAll("[data-tvh-home]").length,
  }));
  report.push({ name: "tv-start-inhalte", ...tvTexts });

  // Folie „Heute im Haus“ direkt ansehen (Index 2).
  await tv.evaluate(() => {
    const el = document.querySelector("[data-tvh-slide-index]");
    return el?.getAttribute("data-tvh-slide-index");
  });
  await tv.waitForTimeout(1500);
  await tv.screenshot({ path: path.join(OUT, "tv-start-folie-1280x720.png") });

  await tv.goto(`${base}/tv/haus`, { waitUntil: "domcontentloaded" });
  await tv.waitForTimeout(2500);
  await shot(tv, "tv-haus-1280x720");

  await tv.goto(`${base}/wochenrueckblick`, { waitUntil: "domcontentloaded" });
  await tv.waitForTimeout(800);
  await shot(tv, "wochenrueckblick-1280x720");
  await tvCtx.close();
} finally {
  await browser.close();
  await cleanup();
}

console.log(JSON.stringify({ report, problems }, null, 2));
if (problems.length > 0) {
  console.error(`\n${problems.length} ÜBERLAUF/PROBLEM:`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log("\nW4 Sichtprüfung: keine Überläufe.");
