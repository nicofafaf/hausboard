#!/usr/bin/env node
/**
 * Runde 59 – Keyart-Welle auf dem aktuellen Stand (statt der gelöschten
 * -v1.svg-Dateien).
 *
 * Prüft:
 * 1. Die 13 aktuellen Keyarts unter public/art/keyart/start/*.jpg sind echte
 *    JPGs mit 1920 × 1080 px und liegen unter 600 KB.
 * 2. /dev/kunst antwortet ohne Login mit 307 und als Admin mit 200 und zeigt
 *    alle 13 Keyarts in 1920 × 1080 und 960 × 540 – ohne -v1.svg.
 * 3. Playwright-Screenshots bei 1920 × 1080 und 390 × 844 in screenshots/runde-59;
 *    alle 54 Bilder (27 Werke × 2) laden mit ihren echten Maßen.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3000 AUTH_STATE=tmp/rhp-admin-state.json \
 *     node scripts/runde-59-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const kit = await startTvCheck({ stateSpecs: { AUTH_STATE: "admin" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const AUTH_STATE = kit.states.AUTH_STATE;
const ROOT = process.cwd();
const DIR = path.join(ROOT, "public", "art", "keyart", "start");
const OUT = path.join(ROOT, "screenshots", "runde-59");
const NAMES = [
  "tag-detail.jpg", "woche-detail.jpg", "mehr-detail.jpg", "fernbedienung-detail.jpg",
  "spiele-bereich-detail.jpg", "koppeln-detail.jpg", "essen-box-detail.jpg",
  "essen-sammlung-detail.jpg", "essen-duell-detail.jpg", "zug-ziehen-detail.jpg",
  "sonntag-ritual-detail.jpg", "erinnerung-abend-detail.jpg", "muell-handy-detail.jpg",
];
const LIMIT = 600 * 1024;

const report = { generatedAt: new Date().toISOString(), base: BASE, files: [], page: null, screenshots: [], failures: [] };
const fail = (key, detail) => {
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 600));
};
const cookieFromState = (file) => {
  if (!file || !fs.existsSync(file)) return "";
  const state = JSON.parse(fs.readFileSync(file, "utf8"));
  return (state.cookies ?? []).map((c) => `${c.name}=${c.value}`).join("; ");
};
function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xc3) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    const len = buf.readUInt16BE(i + 2);
    if (len < 2) break;
    i += 2 + len;
  }
  return null;
}

for (const name of NAMES) {
  const file = path.join(DIR, name);
  if (!fs.existsSync(file)) { fail(`datei-fehlt ${name}`); report.files.push({ name, exists: false }); continue; }
  const raw = fs.readFileSync(file);
  const dims = jpegSize(raw);
  const checks = { jpeg: !!dims, groesse1920x1080: dims?.w === 1920 && dims?.h === 1080, bytes: raw.length > 10 * 1024 && raw.length < LIMIT };
  for (const [key, ok] of Object.entries(checks)) if (!ok) fail(`${key} ${name}`, { bytes: raw.length, dims });
  report.files.push({ name, bytes: raw.length, dims, checks });
}
console.log(`keyarts ${NAMES.length} geprüft, Fehler ${report.failures.length}`);

const cookie = cookieFromState(AUTH_STATE);
try {
  const anon = await fetch(`${BASE}/dev/kunst`, { redirect: "manual", cache: "no-store" });
  const anonLocation = (anon.headers.get("location") ?? "").replace(BASE, "");
  if (anon.status !== 307) fail("dev-kunst-ohne-login", { status: anon.status });
  const admin = await fetch(`${BASE}/dev/kunst`, { redirect: "manual", headers: cookie ? { cookie } : {}, cache: "no-store" });
  const body = await admin.text();
  const checks = {
    status200: admin.status === 200,
    alleDreizehn: NAMES.every((n) => body.includes(`/art/keyart/start/${n}`)),
    gross1920x1080: NAMES.every((n) => body.includes(`src="/art/keyart/start/${n}" width="1920" height="1080"`)),
    halb960x540: NAMES.every((n) => body.includes(`src="/art/keyart/start/${n}" width="960" height="540"`)),
    keineAltenSvgs: !body.includes("-v1.svg"),
  };
  for (const [key, ok] of Object.entries(checks)) if (!ok) fail(`dev-kunst-${key}`, { status: admin.status });
  report.page = { anonStatus: anon.status, anonLocation, adminStatus: admin.status, checks };
} catch (error) { fail("dev-kunst-anfrage", String(error)); }

fs.mkdirSync(OUT, { recursive: true });
try {
  const browser = await chromium.launch({ headless: true });
  for (const [w, h, file] of [[1920, 1080, "kunst-1920x1080.png"], [390, 844, "kunst-390x844.png"]]) {
    const context = await browser.newContext({ viewport: { width: w, height: h }, storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    const res = await page.goto(`${BASE}/dev/kunst`, { waitUntil: "networkidle" });
    await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
    const dims = await page.evaluate(() => ({
      url: location.pathname,
      images: [...document.images].map((img) => ({ src: img.getAttribute("src"), w: img.naturalWidth, h: img.naturalHeight })),
      scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth,
    }));
    await page.screenshot({ path: path.join(OUT, file) });
    const keyarts = dims.images.filter((i) => (i.src ?? "").startsWith("/art/keyart/start/"));
    const karten = dims.images.filter((i) => (i.src ?? "").startsWith("/art/karten/"));
    const imageOk = dims.images.length === 54 && keyarts.length === 26 && karten.length === 28 &&
      keyarts.every((i) => i.w === 1920 && i.h === 1080) && karten.every((i) => i.w === 768 && i.h === 1024);
    if (!(res?.status() === 200 && dims.url === "/dev/kunst")) fail(`screenshot-status ${file}`, { status: res?.status(), url: dims.url });
    if (!imageOk) fail(`screenshot-bilder ${file}`, { count: dims.images.length, keyarts: keyarts.length, karten: karten.length });
    if (dims.scrollW > dims.innerW) fail(`screenshot-ueberlauf ${file}`, { scrollW: dims.scrollW, innerW: dims.innerW });
    if (errors.length) fail(`screenshot-pageerror ${file}`, errors);
    report.screenshots.push({ file, viewport: `${w}x${h}`, status: res?.status(), images: dims.images.length, keyarts: keyarts.length, karten: karten.length, scrollW: dims.scrollW, innerW: dims.innerW });
    console.log("screenshot", file, `${w}x${h}`, "bilder", dims.images.length, "keyarts", keyarts.length, "karten", karten.length);
    await context.close();
  }
  await browser.close();
} catch (error) { fail("screenshots", String(error)); }

const summary = { ...report, dateien: report.files.length, screenshotsDateien: report.screenshots.map((s) => s.file), ok: report.failures.length === 0 };
fs.writeFileSync(path.join(ROOT, "tmp", "r59-check.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ok: summary.ok, failures: summary.failures, dateien: summary.dateien, screenshots: summary.screenshots }, null, 2));
if (report.failures.length > 0) process.exit(1);
