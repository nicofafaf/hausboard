#!/usr/bin/env node
/**
 * Runde 51 – Kamera und Zoom im 3D-Haus.
 * Misst die Kamerafahrt je Stockwerk auf /haus/3d (Handy 390x844), den Fokus
 * auf einen Raum, reduced-motion, kleines Fenster (320x568) und die TV-Bühne
 * (/tv/buehne 1920x1080); /tv/haus ist 2D und wird nur auf Scrollen geprüft.
 * Zahlen: screenshots/runde-51/messung.json; Exit 0 nur ohne Verstoß.
 */
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = "screenshots/runde-51";
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { generatedAt: new Date().toISOString(), base: BASE, faelle: {}, fahrten: {}, messungen: [], screenshots: [], failures: [] };
const fail = (key, detail) => { report.failures.push({ key, detail }); console.log("FAIL", key, JSON.stringify(detail).slice(0, 300)); };
const pass = (key, detail) => { report.faelle[key] = { passed: true, ...detail }; console.log("FALL OK", key, JSON.stringify(detail).slice(0, 300)); };

const browser = await chromium.launch({ headless: true });
const k = (page) => page.evaluate(() => window.__haus3dKamera ?? null);
const round = (v, n = 3) => (typeof v === "number" ? +v.toFixed(n) : v);
async function waitK(page, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const v = await k(page).catch(() => null);
    if (v) return v;
    await sleep(120);
  }
  return null;
}
async function sample(page, count, stepMs) {
  const out = [];
  for (let i = 0; i < count; i += 1) { const v = await k(page); if (v) out.push(v); await sleep(stepMs); }
  return out;
}
function stats(samples) {
  let maxStep = 0; let maxZoomStep = 0; let yMin = 99; let yMax = -99; let maxRadius = 0; let minRadius = 99; let zMin = 99; let zMax = -99;
  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    yMin = Math.min(yMin, s.y); yMax = Math.max(yMax, s.y);
    maxRadius = Math.max(maxRadius, s.abstand); minRadius = Math.min(minRadius, s.abstand);
    zMin = Math.min(zMin, s.zoom); zMax = Math.max(zMax, s.zoom);
    if (i > 0) {
      const p = samples[i - 1]; const dt = Math.max(0.001, s.t - p.t);
      maxStep = Math.max(maxStep, Math.hypot(s.x - p.x, s.y - p.y, s.z - p.z) / dt);
      maxZoomStep = Math.max(maxZoomStep, Math.abs(s.zoom - p.zoom) / dt);
    }
  }
  return { n: samples.length, maxStep: round(maxStep), maxZoomStep: round(maxZoomStep), yMin: round(yMin), yMax: round(yMax), radiusMin: round(minRadius), radiusMax: round(maxRadius), zoomMin: round(zMin), zoomMax: round(zMax) };
}

/* ---------- 1. Handy /haus/3d: Fahrt je Stockwerk ---------- */
const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: AUTH_STATE });
await phoneCtx.addInitScript(() => { try { localStorage.setItem("hausboard_haus3d_mode", "3d"); } catch {} });
const phone = await phoneCtx.newPage();
const phoneErrors = [];
phone.on("pageerror", (e) => phoneErrors.push(String(e).slice(0, 150)));
phone.on("console", (m) => { if (m.type() === "error") phoneErrors.push(m.text().slice(0, 150)); });
await phone.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
await phone.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
const first = await waitK(phone);
if (!first) fail("kamera-hook", "window.__haus3dKamera fehlt");
const floorButtons = phone.locator(".h3d__floorbtn");
const floorCount = await floorButtons.count();
const floorLabels = ["UG", "EG", "1. OG", "DG"];
const floorResults = [];
for (let i = 0; i < Math.min(floorCount, floorLabels.length); i += 1) {
  await floorButtons.nth(i).click();
  await sleep(2500);
  const before = await k(phone);
  const samples = await sample(phone, 14, 100);
  const st = stats(samples);
  const last = samples[samples.length - 1];
  const name = `haus3d-${floorLabels[i].replace(/[^a-zA-Z0-9]/g, "") || `f${i}`}.png`;
  await phone.screenshot({ path: `${OUT}/${name}`, fullPage: false });
  report.screenshots.push(name);
  const ok = Boolean(before && before.floor === last.floor && last.modus === "fahrt" && Math.abs(st.radiusMax - 1.2) < 0.06 && Math.abs(st.yMin - 9) < 0.001 && Math.abs(st.yMax - 9) < 0.001 && st.maxStep < 1.2 && st.maxZoomStep < 1.2 && Math.abs(last.lookX) < 0.05 && Math.abs(last.lookZ) < 0.05);
  const entry = { floor: last.floor, label: floorLabels[i], modus: last.modus, dauerSoll: last.tourDauerS, abstandSoll: last.tourAbstand, ...st, lookX: last.lookX, lookZ: last.lookZ, ok };
  floorResults.push(entry);
  report.fahrten[floorLabels[i]] = entry;
  report.messungen.push({ fall: `fahrt-${floorLabels[i]}`, ...entry });
  console.log("FAHRT", floorLabels[i], JSON.stringify(entry));
  if (!ok) fail(`fahrt-${floorLabels[i]}`, entry);
}
report.faelle["fahrt-je-stockwerk"] = { passed: floorResults.length === 4 && floorResults.every((f) => f.ok), stockwerke: floorResults.length };

/* ---------- 1b. Etagenwechsel: keine harten Sprünge ---------- */
await floorButtons.nth(1).click();
await sleep(2200);
await floorButtons.nth(2).click();
const switchSamples = await sample(phone, 22, 50);
const swStats = stats(switchSamples);
const swOk = Boolean(swStats.maxStep < 2.0 && swStats.maxZoomStep < 30 && switchSamples[switchSamples.length - 1]?.modus === "fahrt");
report.messungen.push({ fall: "etagenwechsel", ...swStats, ok: swOk });
report.faelle["keine-harten-sprünge"] = { passed: swOk, ...swStats };
console.log("WECHSEL", JSON.stringify(report.faelle["keine-harten-sprünge"]));
if (!swOk) fail("keine-harten-sprünge", swStats);

/* ---------- 2. Umlauf 12 s, ein Zoom, weich gebremst (EG) ---------- */
await floorButtons.nth(1).click();
await sleep(2400);
const periodSamples = [];
const upwardCrossings = [];
const startP = Date.now();
while (Date.now() - startP < 28000 && upwardCrossings.length < 2) {
  const v = await k(phone);
  if (v) {
    periodSamples.push(v);
    if (periodSamples.length > 1) {
      const a = periodSamples[periodSamples.length - 2]; const b = v;
      if (a.orbitX < 0 && b.orbitX >= 0) {
        const f = (0 - a.orbitX) / Math.max(0.0001, b.orbitX - a.orbitX);
        upwardCrossings.push(a.t + (b.t - a.t) * f);
      }
    }
  }
  await sleep(70);
}
const period = upwardCrossings.length >= 2 ? round(upwardCrossings[1] - upwardCrossings[0], 2) : null;
const pStats = stats(periodSamples);
const zoomRange = round((pStats.zoomMax - pStats.zoomMin) / Math.max(0.001, pStats.zoomMin), 4);
const periodOk = Boolean(period !== null && Math.abs(period - 12) <= 0.45 && Math.abs(pStats.radiusMax - 1.2) <= 0.06 && zoomRange >= 0.04 && zoomRange <= 0.07 && pStats.maxStep < 0.9 && pStats.maxZoomStep < 1.2);
report.fahrten.umlauf = { periodSekunden: period, crossings: upwardCrossings.map((v) => round(v, 2)), ...pStats, zoomHub: zoomRange, ok: periodOk };
report.messungen.push({ fall: "umlauf-eg", periodSekunden: period, ...pStats, zoomHub: zoomRange });
report.faelle["umlauf-12s"] = { passed: periodOk, periodSekunden: period, zoomHub: zoomRange };
if (!periodOk) fail("umlauf-12s", report.fahrten.umlauf);

/* ---------- 3. Fokus auf einen Raum: Zoom, bleibt im Raum ---------- */
const row = phone.locator(".h3d__rowbtn").first();
const rowCount = await row.count();
let focusResult = { ok: false, reason: "kein Raumknopf" };
if (rowCount) {
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await sleep(3000);
  const focusSamples = await sample(phone, 12, 100);
  const f = focusSamples[focusSamples.length - 1];
  const fst = stats(focusSamples);
  await phone.locator(".h3d__stage").scrollIntoViewIfNeeded();
  await sleep(250);
  await phone.screenshot({ path: `${OUT}/haus3d-fokus-raum.png`, fullPage: false });
  report.screenshots.push("haus3d-fokus-raum.png");
  focusResult = { ok: Boolean(f.modus === "fokus" && f.imRaum === true && f.w < 0.03 && f.zoom > f.zoomZiel * 0.96 && fst.maxStep < 1.2 && fst.maxZoomStep < 1.2), modus: f.modus, raum: f.selectedId, imRaum: f.imRaum, w: f.w, zoom: f.zoom, zoomZiel: f.zoomZiel, ...fst, lookX: f.lookX, lookZ: f.lookZ };
  report.messungen.push({ fall: "fokus-raum", ...focusResult });
  console.log("FOKUS", JSON.stringify(focusResult));
  if (!focusResult.ok) fail("fokus-raum", focusResult);
} else fail("fokus-raum", focusResult);
report.faelle["fokus-zoom-im-raum"] = { passed: focusResult.ok, ...focusResult };

/* ---------- 4. Framerate am Handy ---------- */
const fps = await phone.evaluate(() => new Promise((resolve) => {
  const times = [];
  let last = performance.now();
  const start = last;
  const tick = (now) => {
    times.push(now - last); last = now;
    if (now - start < 2500) requestAnimationFrame(tick);
    else {
      const sorted = times.slice(1).sort((a, b) => a - b);
      const avg = sorted.reduce((a, b) => a + b, 0) / Math.max(1, sorted.length);
      resolve({ frames: sorted.length, fps: +(1000 / avg).toFixed(1), medianMs: +sorted[Math.floor(sorted.length / 2)].toFixed(2), p95Ms: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2) });
    }
  };
  requestAnimationFrame(tick);
}));
report.fps = fps;
report.messungen.push({ fall: "fps-handy", ...fps });
report.faelle["fps-handy"] = { passed: fps.fps >= 30, ...fps };
if (fps.fps < 30) fail("fps-handy", fps);

/* ---------- 5. Kleines Fenster 320x568: kein Wackeln ---------- */
const smallCtx = await browser.newContext({ viewport: { width: 320, height: 568 }, storageState: AUTH_STATE });
await smallCtx.addInitScript(() => { try { localStorage.setItem("hausboard_haus3d_mode", "3d"); } catch {} });
const small = await smallCtx.newPage();
await small.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
await small.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
await waitK(small);
await sleep(2200);
const smallSamples = await sample(small, 16, 100);
const sStats = stats(smallSamples);
const sLast = smallSamples[smallSamples.length - 1];
const canvasBox = await small.evaluate(() => { const c = document.querySelector(".h3d-canvas-wrap canvas"); const r = c?.getBoundingClientRect(); return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null; });
await small.screenshot({ path: `${OUT}/haus3d-kleines-fenster.png`, fullPage: false });
report.screenshots.push("haus3d-kleines-fenster.png");
const smallOk = Boolean(sLast && sLast.modus === "fahrt" && Math.abs(sStats.yMin - 9) < 0.001 && Math.abs(sStats.yMax - 9) < 0.001 && sStats.maxStep < 0.9 && sStats.maxZoomStep < 0.6 && canvasBox && canvasBox.w > 180 && Math.abs(sStats.radiusMax - 1.2) < 0.06);
const smallResult = { ok: smallOk, viewport: "320x568", ...sStats, canvas: canvasBox, modus: sLast?.modus };
report.messungen.push({ fall: "kleines-fenster", ...smallResult });
report.faelle["kleines-fenster"] = { passed: smallOk, ...smallResult };
console.log("KLEIN", JSON.stringify(smallResult));
if (!smallOk) fail("kleines-fenster", smallResult);
await smallCtx.close();

/* ---------- 6. prefers-reduced-motion: alles steht, Zoom direkt ---------- */
const redCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: AUTH_STATE, reducedMotion: "reduce" });
await redCtx.addInitScript(() => { try { localStorage.setItem("hausboard_haus3d_mode", "3d"); } catch {} });
const red = await redCtx.newPage();
await red.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
await red.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
await waitK(red);
await sleep(700);
const redSamples = await sample(red, 12, 100);
const redStats = stats(redSamples);
const redFirst = redSamples[0]; const redLast = redSamples[redSamples.length - 1];
const redStill = redSamples.every((s) => s.x === redFirst.x && s.y === redFirst.y && s.z === redFirst.z && s.zoom === redFirst.zoom && s.modus === "still" && s.w === 0);
let redFocus = null;
const redRow = red.locator(".h3d__rowbtn").first();
if (await redRow.count()) {
  await redRow.scrollIntoViewIfNeeded();
  await redRow.click();
  await sleep(180);
  const rf = await k(red);
  redFocus = rf ? { modus: rf.modus, imRaum: rf.imRaum, zoom: rf.zoom, zoomZiel: rf.zoomZiel, direkt: Math.abs(rf.zoom - rf.zoomZiel) < 0.001 && rf.w === 0 && rf.imRaum === true } : null;
  await red.screenshot({ path: `${OUT}/haus3d-reduced-fokus.png`, fullPage: false });
  report.screenshots.push("haus3d-reduced-fokus.png");
}
const redOk = Boolean(redStill && redLast.modus === "still" && redStats.maxStep < 0.0001 && redFocus && redFocus.direkt);
report.messungen.push({ fall: "reduced-motion", still: redStill, maxStep: redStats.maxStep, modus: redLast.modus, zoom: redLast.zoom, fokus: redFocus, ok: redOk });
report.faelle["reduced-motion"] = { passed: redOk, still: redStill, maxStep: redStats.maxStep, modus: redLast.modus, fokus: redFocus };
console.log("REDUCED", JSON.stringify(report.faelle["reduced-motion"]));
if (!redOk) fail("reduced-motion", report.faelle["reduced-motion"]);
await redCtx.close();

/* ---------- 7. TV-Bühne 1920x1080: Fahrt, Fokus, kein Scrollen ---------- */
const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE });
const tv = await tvCtx.newPage();
await tv.goto(`${BASE}/tv/buehne?stage=haus3d`, { waitUntil: "domcontentloaded" });
await tv.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
await waitK(tv);
await sleep(2200);
const tvSamples = await sample(tv, 14, 100);
const tvStats = stats(tvSamples);
const tvFirst = tvSamples[tvSamples.length - 1];
await tv.screenshot({ path: `${OUT}/tv-buehne-fahrt.png`, fullPage: false });
report.screenshots.push("tv-buehne-fahrt.png");
await tv.keyboard.press("Enter");
await sleep(2200);
const tvFocus = await k(tv);
await tv.screenshot({ path: `${OUT}/tv-buehne-fokus.png`, fullPage: false });
report.screenshots.push("tv-buehne-fokus.png");
const tvScroll = await tv.evaluate(() => ({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, scrollH: document.documentElement.scrollHeight, innerH: window.innerHeight }));
const tvOk = Boolean(tvFirst?.modus === "fahrt" && Math.abs(tvStats.radiusMax - 1.2) < 0.06 && tvStats.maxStep < 0.9 && tvFocus?.modus === "fokus" && tvFocus?.imRaum === true && tvScroll.scrollW <= tvScroll.innerW + 1 && tvScroll.scrollH <= tvScroll.innerH + 1);
const tvResult = { ok: tvOk, ansicht: "/tv/buehne", modusVorher: tvFirst?.modus, ...tvStats, fokus: tvFocus ? { modus: tvFocus.modus, imRaum: tvFocus.imRaum, zoom: tvFocus.zoom, zoomZiel: tvFocus.zoomZiel } : null, scroll: tvScroll };
report.messungen.push({ fall: "tv-buehne", ...tvResult });
report.faelle["tv-buehne"] = { passed: tvResult.ok, ...tvResult };
console.log("TV", JSON.stringify(tvResult));
if (!tvOk) fail("tv-buehne", tvResult);

// /tv/haus: laut offener Liste 2D; nur Scrollen prüfen.
await tv.goto(`${BASE}/tv/haus`, { waitUntil: "domcontentloaded" });
await sleep(900);
const tvHaus = await tv.evaluate(() => ({ canvas: Boolean(document.querySelector(".h3d-canvas-wrap canvas")), scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth, scrollH: document.documentElement.scrollHeight, innerH: window.innerHeight }));
const tvHausOk = tvHaus.scrollW <= tvHaus.innerW + 1 && tvHaus.scrollH <= tvHaus.innerH + 1;
report.messungen.push({ fall: "tv-haus", ...tvHaus, ok: tvHausOk });
report.faelle["tv-haus"] = { passed: tvHausOk, ...tvHaus, hinweis: tvHaus.canvas ? "3D erkannt" : "2D (bekannt offen)" };
if (!tvHausOk) fail("tv-haus", tvHaus);
await tvCtx.close();
await phoneCtx.close();

report.summary = { faelle: Object.keys(report.faelle).length, bestanden: Object.values(report.faelle).filter((f) => f.passed).length, stockwerke: floorResults.length, fehler: report.failures.length, pageErrors: phoneErrors.length };
if (phoneErrors.length) fail("konsole", phoneErrors.slice(0, 4));
report.summary.fehler = report.failures.length;
console.log("SUMMARY", JSON.stringify(report.summary));
fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
await browser.close();
process.exit(report.failures.length ? 1 : 0);
