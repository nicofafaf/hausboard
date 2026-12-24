#!/usr/bin/env node
/**
 * Runde 53 – Figuren-Idle im 3D-Haus.
 * Misst je Figur Amplitude, Zyklus, Versatz, Blinzeln und ruhige Bewegung,
 * Framerate mit/ohne Figuren-Bewegung am Handy, reduced motion und die
 * TV-Bühne 1920x1080. Zahlen: screenshots/runde-53/messung.json.
 */
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = "screenshots/runde-53";
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { generatedAt: new Date().toISOString(), base: BASE, faelle: {}, figuren: {}, messungen: [], screenshots: [], failures: [] };
const fail = (key, detail) => { report.failures.push({ key, detail }); console.log("FAIL", key, JSON.stringify(detail).slice(0, 400)); };
const pass = (key, detail) => { report.faelle[key] = { passed: true, ...detail }; console.log("FALL OK", key, JSON.stringify(detail).slice(0, 350)); };
const round = (v, n = 4) => (typeof v === "number" ? +v.toFixed(n) : v);

async function newContext(browser, opts = {}) {
  const ctx = await browser.newContext({
    viewport: opts.viewport ?? { width: 390, height: 844 },
    storageState: opts.storageState ?? AUTH_STATE,
    reducedMotion: opts.reducedMotion,
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("hausboard_haus3d_mode", "3d");
      localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  return { ctx, page, errors };
}

async function waitFiguren(page, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const figs = await page.evaluate(() => window.__haus3dFiguren ?? null).catch(() => null);
    if (figs && ["nico", "selina", "lukas"].every((id) => figs[id])) return figs;
    await sleep(120);
  }
  return null;
}

async function sampleFiguren(page, durationMs, stepMs = 60) {
  const samples = [];
  const start = Date.now();
  while (Date.now() - start < durationMs) {
    const figs = await page.evaluate(() => window.__haus3dFiguren ?? null);
    if (figs) samples.push({ ms: Date.now() - start, figs });
    await sleep(stepMs);
  }
  return samples;
}

async function fpsWindow(page, ms = 1400) {
  return page.evaluate((duration) => new Promise((resolve) => {
    const times = [];
    let last = performance.now();
    const start = last;
    const tick = (now) => {
      times.push(now - last); last = now;
      if (now - start < duration) requestAnimationFrame(tick);
      else {
        const sorted = times.slice(1).sort((a, b) => a - b);
        const avg = sorted.reduce((a, b) => a + b, 0) / Math.max(1, sorted.length);
        resolve({ frames: sorted.length, fps: +(1000 / avg).toFixed(1), medianMs: +sorted[Math.floor(sorted.length / 2)].toFixed(2), p95Ms: +sorted[Math.floor(sorted.length * 0.95)].toFixed(2) });
      }
    };
    requestAnimationFrame(tick);
  }), ms);
}
const median = (values) => {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

function analyse(samples) {
  const ids = ["nico", "selina", "lukas"];
  const out = {};
  for (const id of ids) {
    const rows = samples.map((s) => ({ ms: s.ms, ...s.figs[id] })).filter((r) => r.x !== undefined);
    if (rows.length === 0) continue;
    const first = rows[0];
    let minDx = 99; let maxDx = -99; let minY = 99; let maxY = -99; let maxStep = 0;
    let blinkCount = 0; let blinkMax = 0; let blinkPrev = 0; let weightMin = 99; let weightMax = -99;
    for (let i = 0; i < rows.length; i += 1) {
      const r = rows[i];
      const dx = r.x - r.basisX;
      minDx = Math.min(minDx, dx); maxDx = Math.max(maxDx, dx);
      minY = Math.min(minY, r.y); maxY = Math.max(maxY, r.y);
      blinkMax = Math.max(blinkMax, r.blinzeln);
      if (r.blinzeln > 0.25 && blinkPrev <= 0.25) blinkCount += 1;
      blinkPrev = r.blinzeln;
      weightMin = Math.min(weightMin, r.gewicht); weightMax = Math.max(weightMax, r.gewicht);
      if (i > 0) {
        const p = rows[i - 1];
        const dt = Math.max(0.001, (r.ms - p.ms) / 1000);
        const stepSpeed = Math.hypot(r.x - p.x, r.y - p.y) / dt;
        maxStep = Math.max(maxStep, stepSpeed);
      }
    }
    const dxPeak = Math.max(Math.abs(minDx), Math.abs(maxDx));
    const yPeak = Math.max(Math.abs(minY), Math.abs(maxY));
    const gemessenPct = (dxPeak + yPeak) / first.koerperHoehe * 100;
    out[id] = {
      name: first.name,
      amplitudePct: first.amplitudePct,
      amplitudeGemessenPct: round(gemessenPct, 3),
      koerperHoehe: first.koerperHoehe,
      zyklusS: first.zyklusS,
      phaseS: first.phase,
      versatzS: first.versatzS,
      versatzProzent: first.versatzProzent,
      xHubM: round(maxDx - minDx, 5),
      yHubM: round(maxY - minY, 5),
      maxSchrittMProS: round(maxStep, 4),
      gewichtMin: round(weightMin, 3),
      gewichtMax: round(weightMax, 3),
      blinzelnMax: round(blinkMax, 3),
      blinzelnAnzahl: blinkCount,
      n: rows.length,
      bewegt: first.bewegt,
      reduziert: first.reduziert,
    };
  }
  return out;
}

const browser = await chromium.launch({ headless: true });
try {
  /* ---------- 1. Handy /haus/3d: Figuren-Idle ---------- */
  const phone = await newContext(browser);
  try {
    await phone.page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
    await phone.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    const figs = await waitFiguren(phone.page);
    if (!figs) {
      fail("figuren-hook", "window.__haus3dFiguren fehlt");
    } else {
      await sleep(300);
      const samples = await sampleFiguren(phone.page, 9000, 60);
      const metres = analyse(samples);
      report.figuren.handy = metres;
      // Phasenversatz: paarweise verschieden und mindestens 0,5 s auseinander.
      const phases = Object.values(metres).map((m) => m.phaseS).sort((a, b) => a - b);
      const minAbstand = Math.min(phases[1] - phases[0], phases[2] - phases[1]);
      const weightWerte = Object.values(metres).map((m) => m.gewichtMin);
      const firstSample = samples[0]?.figs ?? {};
      const phaseWerte = ["nico", "selina", "lukas"].map((id) => firstSample[id]?.gewicht ?? 0);
      const ungleich = new Set(phaseWerte.map((v) => v.toFixed(2))).size === 3;
      await phone.page.screenshot({ path: `${OUT}/haus3d-figuren-handy.png` });
      report.screenshots.push("haus3d-figuren-handy.png");
      const bewegte = Object.values(metres).filter((m) => m.bewegt && m.xHubM > 0.001 && m.yHubM > 0.001);
      const ok = bewegte.length === 3 &&
        Object.values(metres).every((m) => m.amplitudePct > 0 && m.amplitudePct < 2 && m.amplitudeGemessenPct < 2 && m.zyklusS >= 6 && m.zyklusS <= 10 && m.blinzelnAnzahl >= 1 && m.blinzelnMax > 0.5 && m.maxSchrittMProS < 0.05) &&
        minAbstand >= 0.5 && ungleich;
      const detail = { bewegteFiguren: bewegte.length, amplitudenPct: Object.fromEntries(Object.entries(metres).map(([id, m]) => [m.name, { soll: m.amplitudePct, gemessen: m.amplitudeGemessenPct }])), zyklusS: [...new Set(Object.values(metres).map((m) => m.zyklusS))], phasenS: phases, minPhasenAbstandS: round(minAbstand), blinzeln: Object.fromEntries(Object.entries(metres).map(([id, m]) => [m.name, m.blinzelnAnzahl])), ungleich, ok };
      await phone.ctx.close().catch(() => {});
      if (ok) pass("figuren-idle-handy", detail); else fail("figuren-idle-handy", { detail, metres });
      // Der Kontext wird unten für die fps-Messung neu geöffnet.
    }
  } finally {
    await phone.ctx.close().catch(() => {});
  }

  /* ---------- 2. prefers-reduced-motion: Figur still ---------- */
  const red = await newContext(browser, { reducedMotion: "reduce" });
  try {
    await red.page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
    await red.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    const rfigs = await waitFiguren(red.page);
    if (!rfigs) {
      fail("figuren-reduced-hook", "window.__haus3dFiguren fehlt");
    } else {
      await sleep(250);
      const rs = await sampleFiguren(red.page, 1400, 60);
      const rm = analyse(rs);
      let maxAbw = 0;
      for (const row of rs) {
        for (const id of ["nico", "selina", "lukas"]) {
          const f = row.figs[id];
          if (!f) continue;
          maxAbw = Math.max(maxAbw, Math.hypot(f.x - f.basisX, f.y, f.z - f.basisZ));
        }
      }
      const allStill = Object.values(rm).every((m) => m.reduziert === true && m.bewegt === false && m.xHubM === 0 && m.yHubM === 0 && m.blinzelnAnzahl === 0 && m.gewichtMin === 0 && m.gewichtMax === 0);
      const ok = Object.keys(rm).length === 3 && allStill && maxAbw === 0;
      await red.page.screenshot({ path: `${OUT}/haus3d-figuren-reduced.png` });
      report.screenshots.push("haus3d-figuren-reduced.png");
      await red.ctx.close().catch(() => {});
      if (ok) pass("figuren-reduced-motion", { abweichungMax: round(maxAbw, 4), figuren: Object.keys(rm).length, still: allStill }); else fail("figuren-reduced-motion", { maxAbw, rm });
    }
  } finally {
    await red.ctx.close().catch(() => {});
  }

  /* ---------- 3. Framerate Handy: mit und ohne Figuren-Bewegung ---------- */
  const fpsCtx = await newContext(browser);
  try {
    await fpsCtx.page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
    await fpsCtx.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    await waitFiguren(fpsCtx.page);
    await sleep(400);
    const mit = [];
    for (let i = 0; i < 3; i += 1) mit.push(await fpsWindow(fpsCtx.page, 1400));
    await fpsCtx.page.evaluate(() => { window.__haus3dFigurenAus = true; });
    await sleep(250);
    const ohne = [];
    for (let i = 0; i < 3; i += 1) ohne.push(await fpsWindow(fpsCtx.page, 1400));
    const flagAn = await fpsCtx.page.evaluate(() => ({ aus: window.__haus3dFigurenAus === true, bewegt: window.__haus3dFiguren?.nico?.bewegt ?? null }));
    await fpsCtx.page.evaluate(() => { window.__haus3dFigurenAus = false; });
    const mitMedian = median(mit.map((m) => m.fps));
    const ohneMedian = median(ohne.map((m) => m.fps));
    const abweichung = round(Math.abs(mitMedian - ohneMedian), 1);
    const ok = mitMedian >= 30 && abweichung <= 1.0 && flagAn.aus === true && flagAn.bewegt === false;
    const fpsDetail = { mitBewegung: mitMedian, ohneBewegung: ohneMedian, abweichungFps: abweichung, mitProben: mit.map((m) => m.fps), ohneProben: ohne.map((m) => m.fps), medienMsMit: mit[0].medianMs, medienMsOhne: ohne[0].medianMs, ok };
    report.fps = fpsDetail;
    report.messungen.push({ fall: "fps-handy", ...fpsDetail });
    await fpsCtx.ctx.close().catch(() => {});
    if (ok) pass("fps-mit-und-ohne-bewegung", fpsDetail); else fail("fps-mit-und-ohne-bewegung", fpsDetail);
  } finally {
    await fpsCtx.ctx.close().catch(() => {});
  }

  /* ---------- 4. TV-Bühne 1920x1080: gleiche Bewegung, kein Scrollen ---------- */
  const tv = await newContext(browser, { viewport: { width: 1920, height: 1080 }, storageState: TV_STATE });
  try {
    await tv.page.goto(`${BASE}/tv/buehne?stage=haus3d`, { waitUntil: "domcontentloaded" });
    const tfigs = await waitFiguren(tv.page, 15000);
    if (!tfigs) {
      fail("tv-figuren-hook", "window.__haus3dFiguren fehlt");
    } else {
      await sleep(250);
      const ts = await sampleFiguren(tv.page, 1800, 70);
      const tm = analyse(ts);
      const overflow = await tv.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: window.innerWidth, ih: window.innerHeight }));
      const handy = report.figuren.handy ?? {};
      const same = Object.keys(tm).every((id) => handy[id] && Math.abs(tm[id].amplitudePct - handy[id].amplitudePct) < 0.001 && tm[id].zyklusS === handy[id].zyklusS && tm[id].phaseS === handy[id].phaseS);
      const moved = Object.values(tm).filter((m) => m.bewegt && m.xHubM > 0.0005 && m.yHubM > 0.0005);
      const ok = Object.keys(tm).length === 3 && moved.length === 3 && same && overflow.sh <= overflow.ih + 2 && overflow.sw <= overflow.iw + 2;
      await tv.page.screenshot({ path: `${OUT}/tv-buehne-figuren.png` });
      report.screenshots.push("tv-buehne-figuren.png");
      await tv.ctx.close().catch(() => {});
      const detail = { bewegteFiguren: moved.length, gleicheWerteWieHandy: same, amplitudePct: Object.fromEntries(Object.entries(tm).map(([id, m]) => [m.name, m.amplitudePct])), zyklusS: tm.nico?.zyklusS ?? null, scroll: { sh: overflow.sh, ih: overflow.ih, sw: overflow.sw, iw: overflow.iw }, ok };
      report.messungen.push({ fall: "tv-buehne", ...detail, figuren: tm });
      if (ok) pass("tv-buehne-figuren", detail); else fail("tv-buehne-figuren", { detail, tm });
    }
  } finally {
    await tv.ctx.close().catch(() => {});
  }

  const failed = report.failures.length;
  const total = Object.keys(report.faelle).length + failed;
  const summary = { faelle: total, bestanden: Object.keys(report.faelle).length, fehler: failed, screenshots: report.screenshots.length };
  report.summary = summary;
  fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
  fs.writeFileSync(`${OUT}/summary.json`, JSON.stringify(summary, null, 2));
  console.log("SUMMARY", JSON.stringify(summary));
  console.log("FIGUREN", JSON.stringify(Object.fromEntries(Object.entries(report.figuren.handy ?? {}).map(([id, m]) => [m.name, { amplitudePct: m.amplitudePct, gemessenPct: m.amplitudeGemessenPct, zyklusS: m.zyklusS, phaseS: m.phaseS, versatzProzent: m.versatzProzent, blinzeln: m.blinzelnAnzahl, xHubM: m.xHubM, yHubM: m.yHubM, maxSchritt: m.maxSchrittMProS }]))));
  process.exitCode = failed > 0 ? 1 : 0;
} finally {
  await browser.close().catch(() => {});
}
