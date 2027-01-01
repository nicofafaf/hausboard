#!/usr/bin/env node
/**
 * Welle W7 P1: Store-Paket erzeugen.
 *
 * Erzeugt aus den Marken-Dateien und dem öffentlichen Demo-Raum `/demo`:
 *  - store/icon-1024.png            (1024×1024 App-Icon, #0b0d10 + Messing)
 *  - store/feature-grafik.png       (1024×500, dunkler Grund, Logo) 
 *  - store/screenshots/handy-1..3.png (1242×2688, Ansicht 414×896 mit Faktor 3)
 *  - store/screenshots/tv-1..3.png    (1920×1080, Ansicht 1280×720 mit Faktor 1,5)
 *
 * Aufruf: node scripts/w7-p1-generate.mjs
 * Braucht die gebaute App (.next) und Chromium (startTvCheck).
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const ROOT = process.cwd();
const STORE = path.join(ROOT, "store");
const SHOTS = path.join(STORE, "screenshots");

if (fs.existsSync("/tmp/chromedeps/root/usr/lib/x86_64-linux-gnu")) {
  const libs = "/tmp/chromedeps/root/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/root/lib/x86_64-linux-gnu";
  if (!String(process.env.LD_LIBRARY_PATH ?? "").includes("/tmp/chromedeps")) {
    process.env.LD_LIBRARY_PATH = process.env.LD_LIBRARY_PATH ? `${libs}:${process.env.LD_LIBRARY_PATH}` : libs;
  }
  if (!process.env.FONTCONFIG_PATH && fs.existsSync("/tmp/chromedeps/etc/fonts")) {
    process.env.FONTCONFIG_PATH = "/tmp/chromedeps/etc/fonts";
  }
}

fs.mkdirSync(SHOTS, { recursive: true });

// --- 1. App-Icon 1024×1024 aus der Marke -----------------------------------
const iconSvg = fs.readFileSync(path.join(ROOT, "public/brand/hausboard-app-icon.svg"));
await sharp(iconSvg, { density: 384 }).resize(1024, 1024, { fit: "contain", background: "#0b0d10" }).png().toFile(
  path.join(STORE, "icon-1024.png"),
);
console.log("geschrieben: store/icon-1024.png");

// --- 2. Feature-Grafik 1024×500 --------------------------------------------
// Dunkler Grund, Logo mittig (Marke + Wortmarke), darunter ein ruhiger Messingstrich.
const logoBreite = 768;
const logoHoehe = Math.round((logoBreite / 320) * 96);
const logoPng = await sharp(path.join(ROOT, "public/brand/w6/logo-mittel-dunkel.svg"), { density: 384 })
  .resize(logoBreite, logoHoehe)
  .png()
  .toBuffer();
const strich = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="2"><rect width="96" height="2" fill="#c9a227"/></svg>`,
);
const featureGrund = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500"><rect width="1024" height="500" fill="#0b0d10"/></svg>`,
);
await sharp(featureGrund)
  .composite([
    { input: logoPng, left: Math.round((1024 - logoBreite) / 2), top: 140 },
    { input: strich, left: Math.round((1024 - 96) / 2), top: 400 },
  ])
  .png()
  .toFile(path.join(STORE, "feature-grafik.png"));
console.log("geschrieben: store/feature-grafik.png");

// --- 3. Screenshots aus /demo ----------------------------------------------
const { base, cleanup } = await startTvCheck({ stateSpecs: {} });
const { chromium } = await import("playwright");
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

/** Scrollt ruhig zu einem Anker (mit etwas Luft oben) und misst Überlauf. */
async function position(page, anker) {
  await page.evaluate((sel) => {
    if (!sel) {
      window.scrollTo(0, 0);
      return;
    }
    const el = document.querySelector(sel);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 24;
      window.scrollTo(0, Math.max(0, y));
    }
  }, anker);
  await page.waitForTimeout(350);
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    ueberlauf: document.documentElement.scrollWidth > window.innerWidth + 1,
  }));
}

const plan = [
  { endung: "1", handy: null, tv: null },
  { endung: "2", handy: ".store__karte:nth-of-type(2)", tv: ".store__karte:nth-of-type(4)" },
  { endung: "3", handy: ".store__karte:nth-of-type(3)", tv: ".store__karte:last-of-type" },
];

try {
  for (const geraet of [
    { name: "handy", viewport: { width: 414, height: 896 }, scale: 3 },
    { name: "tv", viewport: { width: 1280, height: 720 }, scale: 1.5 },
  ]) {
    const ctx = await browser.newContext({
      viewport: geraet.viewport,
      deviceScaleFactor: geraet.scale,
      isMobile: geraet.name === "handy",
      hasTouch: geraet.name === "handy",
    });
    const page = await ctx.newPage();
    await page.goto(`${base}/demo`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-demo]", { timeout: 20000 });
    await page.waitForTimeout(500);
    for (const step of plan) {
      const anker = geraet.name === "handy" ? step.handy : step.tv;
      const m = await position(page, anker);
      if (m.ueberlauf) throw new Error(`Überlauf in ${geraet.name}-${step.endung}: ${m.scrollWidth} > ${m.innerWidth}`);
      const datei = path.join(SHOTS, `${geraet.name}-${step.endung}.png`);
      await page.screenshot({ path: datei });
      console.log(`geschrieben: store/screenshots/${geraet.name}-${step.endung}.png`);
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await cleanup();
}

// Kurzer Größennachweis.
for (const rel of [
  "store/icon-1024.png",
  "store/feature-grafik.png",
  "store/screenshots/handy-1.png",
  "store/screenshots/handy-2.png",
  "store/screenshots/handy-3.png",
  "store/screenshots/tv-1.png",
  "store/screenshots/tv-2.png",
  "store/screenshots/tv-3.png",
]) {
  const meta = await sharp(path.join(ROOT, rel)).metadata();
  console.log(`${rel}: ${meta.width}×${meta.height}`);
}
