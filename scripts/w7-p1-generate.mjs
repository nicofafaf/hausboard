#!/usr/bin/env node
/**
 * Welle W7 P1 / W8 P2: Store-Paket erzeugen.
 *
 * Erzeugt aus den Marken-Dateien und dem öffentlichen Demo-Raum `/demo`:
 *  - store/icon-1024.png               (1024×1024 App-Icon, #0b0d10 + Messing)
 *  - store/feature-grafik.png          (1024×500, dunkler Grund, Logo)
 *  - store/screenshots/handy-1..3.png     (1242×2688, Deutsch, Ansicht 414×896 mit Faktor 3)
 *  - store/screenshots/handy-en-1..3.png  (1242×2688, English)
 *  - store/screenshots/tv-1..3.png        (1920×1080, Deutsch, im dunklen Rahmen)
 *  - store/screenshots/tv-en-1..3.png     (1920×1080, English, im dunklen Rahmen)
 *
 * Aufruf: node scripts/w7-p1-generate.mjs [--out <verzeichnis>]
 * Das Ausgabeverzeichnis lässt sich auch über die Umgebungsvariable STORE_OUT
 * setzen (Standard: store/). Der Prüflauf (scripts/w9-p4-check.mjs) erzeugt in
 * ein temporäres Verzeichnis und vergleicht, ohne store/ zu überschreiben.
 * Braucht die gebaute App (.next) und Chromium (startTvCheck).
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { warteAufSprachmarke } from "./lib/sprachmarke.mjs";

const ROOT = process.cwd();
function ausgabeVerzeichnis(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--out" && argv[i + 1]) return path.resolve(ROOT, argv[i + 1]);
    if (argv[i].startsWith("--out=")) return path.resolve(ROOT, argv[i].slice("--out=".length));
  }
  if (process.env.STORE_OUT) return path.resolve(ROOT, process.env.STORE_OUT);
  return path.join(ROOT, "store");
}
const STORE = ausgabeVerzeichnis(process.argv.slice(2));
const storeRelRoh = path.relative(ROOT, STORE) || ".";
const STORE_REL = storeRelRoh.startsWith("..") ? STORE : storeRelRoh;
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
const zielPfad = (rel) => path.join(STORE, rel);

// --- 1. App-Icon 1024×1024 aus der Marke -----------------------------------
const iconSvg = fs.readFileSync(path.join(ROOT, "public/brand/hausboard-app-icon.svg"));
await sharp(iconSvg, { density: 384 }).resize(1024, 1024, { fit: "contain", background: "#0b0d10" }).png().toFile(
  zielPfad("icon-1024.png"),
);
console.log(`geschrieben: ${STORE_REL}/icon-1024.png`);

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
  .toFile(zielPfad("feature-grafik.png"));
console.log(`geschrieben: ${STORE_REL}/feature-grafik.png`);

// --- 3. Screenshots aus /demo ----------------------------------------------
const { base, cleanup } = await startTvCheck({ stateSpecs: {} });
const { chromium } = await import("playwright");
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

/** Wartet, bis Schriften geladen und alle sichtbaren Bilder fertig sind. */
async function warteAufInhalt(page) {
  await page
    .evaluate(async () => {
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const bilder = Array.from(document.querySelectorAll("img"));
      await Promise.all(
        bilder.map(
          (img) =>
            img.complete && img.naturalWidth > 0
              ? Promise.resolve()
              : new Promise((resolve) => {
                  img.addEventListener("load", resolve, { once: true });
                  img.addEventListener("error", resolve, { once: true });
                  setTimeout(resolve, 3000);
                }),
        ),
      );
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    })
    .catch(() => undefined);
}

/** Scrollt ruhig zu einem Anker (mit etwas Luft oben) und misst Überlauf. */
async function position(page, anker) {
  await page.evaluate((sel) => {
    if (!sel) {
      window.scrollTo(0, 0);
      return;
    }
    const el = document.querySelector(sel);
    if (el) {
      const karte = el.closest(".store__karte") ?? el;
      const y = karte.getBoundingClientRect().top + window.scrollY - 24;
      window.scrollTo(0, Math.max(0, y));
    }
  }, anker);
  await page.waitForTimeout(350);
  await warteAufInhalt(page);
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    ueberlauf: document.documentElement.scrollWidth > window.innerWidth + 1,
  }));
}

const SPRACHEN = [
  { code: "de", zusatz: "" },
  { code: "en", zusatz: "-en" },
];

// Drei ruhige Stationen: oben, Fotos, Kosten im Monat.
const STATIONEN = [null, "[data-demo-fotos]", "[data-demo-kosten]"];

const RAHMEN_BREITE = 1680;
const RAHMEN_HOEHE = 945;

/** Setzt den TV-Screenshot in einen dunklen 1920×1080-Rahmen mit Untertitel. */
async function rahmen(page, innerBuffer, sprache) {
  const label = sprache === "en" ? "HausBoard on TV" : "HausBoard am Fernseher";
  const daten = innerBuffer.toString("base64");
  await page.setContent(
    `<!doctype html><html><head><style>
      *{box-sizing:border-box;margin:0;padding:0}
      html,body{width:1920px;height:1080px;background:#0b0d10;color:#f2efe9;font-family:"Inter Tight","Inter",ui-sans-serif,system-ui,sans-serif}
      .b{position:relative;width:1920px;height:1080px;background:#0b0d10}
      .r{position:absolute;left:120px;top:46px;width:${RAHMEN_BREITE}px;height:${RAHMEN_HOEHE}px;border:2px solid rgba(201,162,39,0.55);border-radius:16px;overflow:hidden;background:#0b0d10}
      .r img{display:block;width:100%;height:100%;object-fit:cover}
      .u{position:absolute;left:0;right:0;top:1016px;text-align:center;color:#9aa3ad;font-size:26px;letter-spacing:0.04em}
    </style></head><body><div class="b"><div class="r"><img alt="" src="data:image/png;base64,${daten}"></div><div class="u">${label}</div></div></body></html>`,
    { waitUntil: "load" },
  );
  await page.waitForTimeout(150);
  return page.screenshot({ type: "png", animations: "disabled" });
}

// W14 P1: Feste Tageszeit (12:00 Berlin) für reproduzierbare Store-Bilder.
// Ohne feste Uhr schaltet die App ab 21:00 Berlin in den Nachtstand
// (data-nacht=1, Filter brightness(0.84) saturate(0.88)) und jedes Bild
// weicht je nach Tageszeit vom committeten Stand ab.
const FESTE_ZEIT = "2027-01-15T11:00:00Z";
async function pinneTageszeit(ctx) {
  await ctx.addInitScript((iso) => {
    try {
      const fest = new Date(iso).getTime();
      const OrigDate = Date;
      function FakeDate(...args) {
        if (!(this instanceof FakeDate)) return new OrigDate(fest).toString();
        return args.length === 0 ? new OrigDate(fest) : new OrigDate(...args);
      }
      FakeDate.prototype = OrigDate.prototype;
      FakeDate.now = () => fest;
      FakeDate.parse = OrigDate.parse;
      FakeDate.UTC = OrigDate.UTC;
      window.Date = FakeDate;
    } catch {
      // ohne Kunstgriff gilt die echte Uhr
    }
  }, FESTE_ZEIT);
}

try {
  // --- Handy: 414×896 mit Faktor 3 = 1242×2688 ---
  for (const sprache of SPRACHEN) {
    const ctx = await browser.newContext({
      viewport: { width: 414, height: 896 },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true,
    });
    await ctx.addCookies([
      { name: "hausboard.sprache", value: sprache.code, domain: "127.0.0.1", path: "/", expires: Math.floor(Date.now() / 1000) + 3600 },
    ]);
    await pinneTageszeit(ctx);
    const page = await ctx.newPage();
    await page.goto(`${base}/demo`, { waitUntil: "load" });
    await warteAufSprachmarke(page, sprache.code);
    await page.waitForSelector("[data-demo]", { timeout: 20000 });
    await warteAufInhalt(page);
    await page.waitForTimeout(600);
    for (let i = 0; i < STATIONEN.length; i += 1) {
      const m = await position(page, STATIONEN[i]);
      if (m.ueberlauf) throw new Error(`Überlauf in handy${sprache.zusatz}-${i + 1}: ${m.scrollWidth} > ${m.innerWidth}`);
      const name = `handy${sprache.zusatz}-${i + 1}.png`;
      await page.screenshot({ path: path.join(SHOTS, name), animations: "disabled" });
      console.log(`geschrieben: ${STORE_REL}/screenshots/${name}`);
    }
    await ctx.close();
  }

  // --- TV: Inhalt 1680×945 im dunklen Rahmen, Ausgabe 1920×1080 ---
  for (const sprache of SPRACHEN) {
    const ctx = await browser.newContext({
      viewport: { width: RAHMEN_BREITE, height: RAHMEN_HOEHE },
      deviceScaleFactor: 1,
    });
    await ctx.addCookies([
      { name: "hausboard.sprache", value: sprache.code, domain: "127.0.0.1", path: "/", expires: Math.floor(Date.now() / 1000) + 3600 },
    ]);
    await pinneTageszeit(ctx);
    const page = await ctx.newPage();
    await page.goto(`${base}/demo`, { waitUntil: "load" });
    await warteAufSprachmarke(page, sprache.code);
    await page.waitForSelector("[data-demo]", { timeout: 20000 });
    await warteAufInhalt(page);
    await page.waitForTimeout(600);
    const rahmenPage = await ctx.newPage();
    await rahmenPage.setViewportSize({ width: 1920, height: 1080 });
    for (let i = 0; i < STATIONEN.length; i += 1) {
      const m = await position(page, STATIONEN[i]);
      if (m.ueberlauf) throw new Error(`Überlauf in tv${sprache.zusatz}-${i + 1}: ${m.scrollWidth} > ${m.innerWidth}`);
      const innen = await page.screenshot({ type: "png", animations: "disabled" });
      const aussen = await rahmen(rahmenPage, innen, sprache.code);
      const name = `tv${sprache.zusatz}-${i + 1}.png`;
      fs.writeFileSync(path.join(SHOTS, name), aussen);
      console.log(`geschrieben: ${STORE_REL}/screenshots/${name}`);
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
  "store/screenshots/handy-en-1.png",
  "store/screenshots/handy-en-2.png",
  "store/screenshots/handy-en-3.png",
  "store/screenshots/tv-1.png",
  "store/screenshots/tv-2.png",
  "store/screenshots/tv-3.png",
  "store/screenshots/tv-en-1.png",
  "store/screenshots/tv-en-2.png",
  "store/screenshots/tv-en-3.png",
]) {
  const relOhneStore = rel.replace(/^store\//, "");
  const ziel = path.join(STORE, relOhneStore);
  if (!fs.existsSync(ziel)) continue;
  const meta = await sharp(ziel).metadata();
  console.log(`${STORE_REL}/${relOhneStore}: ${meta.width}×${meta.height}`);
}
