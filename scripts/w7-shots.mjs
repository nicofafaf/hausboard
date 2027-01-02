#!/usr/bin/env node
/**
 * Welle W7 – Sichtprüfung: englische Ansichten am Handy (390×844) und TV mit
 * Foto-Testbild (1280×720), inklusive Überlauf-Messung.
 * Aufruf: node scripts/w7-shots.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { warteAufSprachmarke } from "./lib/sprachmarke.mjs";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "screenshots", "w7");
fs.mkdirSync(OUT, { recursive: true });

const report = [];
const problems = [];

async function measure(page, name) {
  const m = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      view: `${window.innerWidth}x${window.innerHeight}`,
      scrollWidth: doc.scrollWidth,
      innerWidth: window.innerWidth,
      ueberlaufX: doc.scrollWidth > window.innerWidth + 1,
    };
  });
  report.push({ name, ...m });
  if (m.ueberlaufX) problems.push(`${name}: waagerechter Überlauf ${m.scrollWidth} > ${m.innerWidth}`);
  return m;
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  return measure(page, name);
}

const { base, states, cleanup } = await startTvCheck({
  stateSpecs: { W7_ADMIN: "admin", W7_TV: "tv" },
});
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

try {
  const handyCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    storageState: states.W7_ADMIN,
  });
  await handyCtx.addCookies([
    { name: "hausboard.sprache", value: "en", domain: "127.0.0.1", path: "/", expires: Math.floor(Date.now() / 1000) + 3600 },
  ]);
  await handyCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      window.localStorage.setItem("hausboard.auftritt.tag.v1", new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date()));
    } catch {
      // Ohne Speicher bleibt der erste Besuch sichtbar.
    }
  });
  const handy = await handyCtx.newPage();

  for (const [name, route] of [
    ["en-start", "/"],
    ["en-einkauf", "/einkauf"],
    ["en-einstellungen", "/einstellungen"],
    ["en-heute", "/heute"],
  ]) {
    const res = await handy.goto(`${base}${route}`, { waitUntil: "domcontentloaded" });
    await warteAufSprachmarke(handy, "en");
    await handy.waitForTimeout(1200);
    const text = await handy.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 240));
    report.push({ name: `inhalt-${name}`, status: res?.status() ?? null, text });
    await shot(handy, `handy-${name}-390x844`);
  }
  await handyCtx.close();

  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: states.W7_TV });
  const tv = await tvCtx.newPage();
  await tv.goto(`${base}/tv`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tvh-root]", { timeout: 15000 });
  await tv.locator('[data-begr-geraet="tv"] [data-begr-schliessen]').first().click({ force: true }).catch(() => {});
  await tv.waitForTimeout(3200);
  const fotos = await tv.evaluate(() => ({
    anzahl: document.querySelectorAll("[data-tvh-foto-person]").length,
    personen: Array.from(document.querySelectorAll("[data-tvh-foto-person]")).map((el) => el.getAttribute("data-tvh-foto-person")),
    urlaub: document.querySelector("[data-tvh-urlaub]")?.textContent?.trim() ?? null,
  }));
  report.push({ name: "tv-fotos-und-urlaub", ...fotos });
  await shot(tv, "tv-urlaub-foto-1280x720");
  await tvCtx.close();
} finally {
  await browser.close();
  await cleanup();
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify({ report, problems }, null, 2));
console.log(JSON.stringify({ report, problems }, null, 2));
if (problems.length > 0) {
  console.error(`${problems.length} ÜBERLAUF/PROBLEM`);
  process.exit(1);
}
console.log("W7 Sichtprüfung: keine Überläufe.");
