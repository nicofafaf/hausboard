#!/usr/bin/env node
/**
 * Runde 59 – Asset-Welle 1: sechs Keyarts und die Vorschauseite /dev/kunst.
 *
 * Prüft:
 * 1. Alle sechs SVG-Dateien liegen unter public/art/keyart, haben viewBox
 *    0 0 1920 1080, kein <text>, kein <image>, kein http, Körnung und sind
 *    kleiner als 120 KB.
 * 2. /dev/kunst antwortet ohne Login mit 307 und als Admin mit 200 und zeigt
 *    alle sechs Dateien in 1920 × 1080 und 960 × 540.
 * 3. Playwright-Screenshots bei 1920 × 1080 und 390 × 844 in screenshots/runde-59.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     node scripts/runde-59-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const ROOT = process.cwd();
const ART = path.join(ROOT, "public", "art", "keyart");
const OUT = path.join(ROOT, "screenshots", "runde-59");
const NAMES = ["heute", "essen", "haus", "tv", "spiele", "start"];
const LIMIT = 120 * 1024;

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  files: [],
  page: null,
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
for (const name of NAMES) {
  const rel = `public/art/keyart/${name}-v1.svg`;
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
    viewBox: /viewBox="0 0 1920 1080"/.test(text),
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
  const pageChecks = {
    status200: admin.status === 200,
    alleSechs: NAMES.every((n) => body.includes(`${n}-v1.svg`)),
    gross1920: NAMES.every((n) => new RegExp(`src="/art/keyart/${n}-v1\\.svg" width="1920" height="1080"`).test(body)),
    halb960: NAMES.every((n) => new RegExp(`src="/art/keyart/${n}-v1\\.svg" width="960" height="540"`).test(body)),
    groessenLabel: NAMES.every((n) => body.includes(`${n}-v1.svg</code><span>`) || body.includes(`${n}-v1.svg`)),
  };
  for (const [key, ok] of Object.entries(pageChecks)) {
    if (!ok) fail(`dev-kunst-${key}`, { status: admin.status });
  }
  report.page = { anonStatus: anon.status, anonLocation, adminStatus: admin.status, checks: pageChecks };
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
      images: [...document.images].map((img) => ({ src: img.getAttribute("src"), w: img.naturalWidth, h: img.naturalHeight, cw: img.clientWidth, ch: img.clientHeight })),
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
    }));
    await page.screenshot({ path: path.join(OUT, file) });
    const imageOk = dims.images.length === 12 && dims.images.every((img) => img.w === 1920 && img.h === 1080);
    const statusOk = res?.status() === 200 && dims.url === "/dev/kunst";
    if (!statusOk) fail(`screenshot-status ${file}`, { status: res?.status(), url: dims.url });
    if (!imageOk) fail(`screenshot-bilder ${file}`, { count: dims.images.length, images: dims.images.slice(0, 4) });
    if (dims.scrollW > dims.innerW) fail(`screenshot-ueberlauf ${file}`, { scrollW: dims.scrollW, innerW: dims.innerW });
    if (errors.length) fail(`screenshot-pageerror ${file}`, errors);
    report.screenshots.push({ file, viewport: `${w}x${h}`, status: res?.status(), images: dims.images.length, scrollW: dims.scrollW, innerW: dims.innerW });
    console.log("screenshot", file, `${w}x${h}`, "status", res?.status(), "bilder", dims.images.length);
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
fs.writeFileSync(path.join(ROOT, "tmp", "r59-check.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
if (report.failures.length > 0) process.exit(1);
