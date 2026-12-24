#!/usr/bin/env node
/**
 * Runde 60, Teil B – Asset-Welle 2: die restlichen sieben hochkanten
 * Kartenmotive und der Abschnitt „Karten“ auf /dev/kunst mit 14 Motiven.
 *
 * Prüft:
 * 1. Alle sieben neuen SVG-Dateien liegen unter public/art/karten, haben
 *    viewBox 0 0 768 1024, kein <text>, kein <image>, kein http, Körnung und
 *    sind kleiner als 90 KB.
 * 2. /dev/kunst antwortet ohne Login mit 307 und als Admin mit 200; der
 *    Abschnitt „Karten“ zeigt alle 14 Motive, jedes zweimal (768 × 1024 und
 *    384 × 512) mit Dateiname und Größe.
 * 3. Playwright-Screenshots bei 1920 × 1080 und 390 × 844 in screenshots/runde-60b.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     node scripts/runde-60b-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const ROOT = process.cwd();
const ART = path.join(ROOT, "public", "art", "karten");
const OUT = path.join(ROOT, "screenshots", "runde-60b");
const NEU = ["personen", "tv", "spiele", "familieparty", "muell", "verlauf", "mehr"];
const ALLE = ["start", "heute", "woche", "essen", "kisten", "einkauf", "haus", ...NEU];
const LIMIT = 90 * 1024;

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  files: [],
  seite: null,
  screenshots: [],
  failures: [],
};
const fail = (key, detail) => {
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 600));
};

function cookiesFromState(file) {
  if (!fs.existsSync(file)) return "";
  const state = JSON.parse(fs.readFileSync(file, "utf8"));
  return (state.cookies ?? []).map((c) => `${c.name}=${c.value}`).join("; ");
}
const cookie = cookiesFromState(AUTH_STATE);

/* ---------- 1. SVG-Dateien ------------------------------------------------- */
for (const name of NEU) {
  const rel = `public/art/karten/${name}-v1.svg`;
  const file = path.join(ART, `${name}-v1.svg`);
  if (!fs.existsSync(file)) {
    fail(`datei-fehlt ${rel}`);
    report.files.push({ name, exists: false });
    continue;
  }
  const raw = fs.readFileSync(file);
  const text = raw.toString("utf8");
  const bytes = raw.length;
  const checks = {
    viewBox: /viewBox="0 0 768 1024"/.test(text),
    keinText: !/<text\b/i.test(text),
    keinImage: !/<image\b/i.test(text),
    keinHttp: !/http/i.test(text),
    koernung: /<feTurbulence\b/.test(text) && /opacity="0\.02"/.test(text),
    groesse: bytes < LIMIT,
  };
  for (const [key, ok] of Object.entries(checks)) {
    if (!ok) fail(`${key} ${rel}`, { bytes, check: key });
  }
  report.files.push({ name, bytes, checks });
  console.log(rel, bytes, "bytes", Object.values(checks).every(Boolean) ? "ok" : "FEHLER");
}

/* ---------- 2. Vorschauseite ----------------------------------------------- */
async function fetchPage(auth) {
  const headers = {};
  if (auth && cookie) headers.cookie = cookie;
  return fetch(`${BASE}/dev/kunst`, { redirect: "manual", headers, cache: "no-store" });
}

try {
  const anon = await fetchPage(false);
  const anonLocation = (anon.headers.get("location") ?? "").replace(BASE, "");
  if (anon.status !== 307) fail("dev-kunst-ohne-login", { status: anon.status, location: anonLocation });

  const admin = await fetchPage(true);
  const body = await admin.text();
  const start = body.indexOf('id="karten"');
  const abschnitt = start >= 0 ? body.slice(start) : "";
  const pageChecks = {
    status200: admin.status === 200,
    abschnittKarten: start >= 0 && /<h2[^>]*>\s*Karten\b/.test(body),
    vierzehnMotive: ALLE.every((n) => new RegExp(`src="/art/karten/${n}-v1\\.svg" width="768" height="1024"`).test(abschnitt)),
    gross768x1024: ALLE.every((n) => new RegExp(`src="/art/karten/${n}-v1\\.svg" width="768" height="1024"`).test(abschnitt)),
    klein384x512: ALLE.every((n) => new RegExp(`src="/art/karten/${n}-v1\\.svg" width="384" height="512"`).test(abschnitt)),
    dateinameUndGroesse: ALLE.every((n) => new RegExp(`${n}-v1\\.svg</code><span>[0-9,]+ KB</span>`).test(abschnitt)),
    genauAchtundzwanzig: (abschnitt.match(/src="\/art\/karten\//g) ?? []).length === 28,
  };
  for (const [key, ok] of Object.entries(pageChecks)) {
    if (!ok) fail(`dev-kunst-${key}`, { status: admin.status });
  }
  report.seite = { anonStatus: anon.status, anonLocation, adminStatus: admin.status, checks: pageChecks };
  console.log("dev/kunst ohne Login", anon.status, anonLocation, "als Admin", admin.status, Object.values(pageChecks).every(Boolean) ? "ok" : "FEHLER");
} catch (error) {
  fail("dev-kunst-anfrage", String(error));
}

/* ---------- 3. Screenshots -------------------------------------------------- */
fs.mkdirSync(OUT, { recursive: true });
try {
  const browser = await chromium.launch({ headless: true });
  for (const [w, h, file] of [
    [1920, 1080, "kunst-1920x1080.png"],
    [390, 844, "kunst-390x844.png"],
  ]) {
    const context = await browser.newContext({
      viewport: { width: w, height: h },
      storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const res = await page.goto(`${BASE}/dev/kunst`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
    const dims = await page.evaluate(() => ({
      url: location.pathname,
      images: [...document.images].map((img) => ({
        src: img.getAttribute("src"),
        attrW: img.getAttribute("width"),
        attrH: img.getAttribute("height"),
        w: img.naturalWidth,
        h: img.naturalHeight,
        cw: img.clientWidth,
        ch: img.clientHeight,
      })),
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    // Auf die erste neue Karte springen, damit der Abschnitt im Bild steht.
    await page.evaluate(() => {
      const el = document.getElementById("karte-personen-v1");
      if (el) el.scrollIntoView({ block: "start" });
      else window.scrollTo(0, 0);
    });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT, file) });
    const karten = dims.images.filter((img) => (img.src ?? "").startsWith("/art/karten/"));
    const imageOk =
      karten.length === 28 &&
      ALLE.every((n) => {
        const own = karten.filter((img) => img.src === `/art/karten/${n}-v1.svg`);
        const gross = own.find((img) => img.attrW === "768" && img.attrH === "1024");
        const klein = own.find((img) => img.attrW === "384" && img.attrH === "512");
        return (
          own.length === 2 &&
          !!gross &&
          !!klein &&
          gross.w === 768 && gross.h === 1024 &&
          klein.w === 768 && klein.h === 1024 &&
          gross.cw > 0 && Math.abs(klein.cw * 2 - gross.cw) <= 2 &&
          Math.abs(gross.cw / gross.ch - 0.75) < 0.01 &&
          Math.abs(klein.cw / klein.ch - 0.75) < 0.01
        );
      });
    const statusOk = res?.status() === 200 && dims.url === "/dev/kunst";
    if (!statusOk) fail(`screenshot-status ${file}`, { status: res?.status(), url: dims.url });
    if (!imageOk) fail(`screenshot-bilder ${file}`, { count: karten.length, karten: karten.slice(0, 4) });
    if (dims.scrollW > dims.innerW) fail(`screenshot-ueberlauf ${file}`, { scrollW: dims.scrollW, innerW: dims.innerW });
    if (errors.length) fail(`screenshot-pageerror ${file}`, errors);
    report.screenshots.push({ file, viewport: `${w}x${h}`, status: res?.status(), kartendarstellungen: karten.length, scrollW: dims.scrollW, innerW: dims.innerW });
    console.log("screenshot", file, `${w}x${h}`, "status", res?.status(), "kartendarstellungen", karten.length);
    await context.close();
  }
  await browser.close();
} catch (error) {
  fail("screenshots", String(error));
}

const summary = {
  ...report,
  dateien: report.files.length,
  groessenBytes: Object.fromEntries(report.files.map((f) => [f.name, f.bytes])),
  screenshotsDateien: report.screenshots.map((s) => s.file),
  ok: report.failures.length === 0,
};
fs.writeFileSync(path.join(ROOT, "tmp", "r60b-check.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
if (report.failures.length > 0) process.exit(1);
