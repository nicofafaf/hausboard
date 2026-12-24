#!/usr/bin/env node
/**
 * Runde 54 – Haushalts-Animationen im 3D-Haus.
 * Misst je Raum Bewegung, Amplitude und Zyklusdauer (Küche, Bad, Waschküche,
 * Wohnzimmer), Räume ohne heutige Aufgabe, reduced motion, Framerate mit/ohne
 * Haushalts-Animationen und die TV-Bühne 1920x1080.
 */
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = "screenshots/runde-54";
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { generatedAt: new Date().toISOString(), base: BASE, faelle: {}, raeume: [], messungen: [], screenshots: [], failures: [] };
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

async function waitHaushalt(page, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const state = await page.evaluate(() => ({ cam: window.__haus3dKamera ?? null, fx: window.__haus3dHaushalt ?? null })).catch(() => null);
    if (state?.cam && state.fx && Object.keys(state.fx).length > 0) {
      const floorRooms = Object.values(state.fx).filter((e) => e.floor === state.cam.floor);
      if (floorRooms.length > 0) return state;
    }
    await sleep(120);
  }
  return null;
}

async function collectFloor(page) {
  const state = await page.evaluate(() => ({ cam: window.__haus3dKamera ?? null, fx: window.__haus3dHaushalt ?? {} }));
  const floor = state.cam?.floor;
  const rooms = Object.fromEntries(Object.entries(state.fx).filter(([, e]) => e.floor === floor));
  return { floor, label: state.cam?.floorLabel ?? "", rooms };
}

async function sampleFloor(page, roomIds, ms = 11000, stepMs = 80) {
  const samples = [];
  const start = Date.now();
  while (Date.now() - start < ms) {
    const snap = await page.evaluate((ids) => {
      const fx = window.__haus3dHaushalt ?? {};
      const out = {};
      for (const id of ids) if (fx[id]) out[id] = fx[id];
      return out;
    }, roomIds);
    samples.push({ ms: Date.now() - start, rooms: snap });
    await sleep(stepMs);
  }
  return samples;
}

function analyseRoom(samples, id) {
  const rows = samples.map((s) => ({ ms: s.ms, ...(s.rooms[id] ?? {}) })).filter((r) => r.wert !== undefined);
  if (rows.length < 3) return null;
  const first = rows[0];
  const vals = rows.map((r) => r.wert);
  const min = Math.min(...vals); const max = Math.max(...vals);
  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const ampGemessen = (max - min) / 2;
  const crossings = [];
  for (let i = 1; i < rows.length; i += 1) {
    const a = rows[i - 1].wert - mean; const b = rows[i].wert - mean;
    if (a === 0 || (a < 0 && b >= 0) || (a > 0 && b <= 0)) {
      const frac = b === a ? 0 : Math.abs(a) / (Math.abs(a) + Math.abs(b));
      crossings.push(rows[i - 1].ms + (rows[i].ms - rows[i - 1].ms) * frac);
    }
  }
  const intervals = [];
  for (let i = 1; i < crossings.length; i += 1) intervals.push(crossings[i] - crossings[i - 1]);
  const avgHalf = intervals.length > 0 ? intervals.reduce((a, b) => a + b, 0) / intervals.length : null;
  const zyklusGemessen = avgHalf !== null ? (avgHalf * 2) / 1000 : null;
  const xs = rows.map((r) => r.x); const ys = rows.map((r) => r.y); const zs = rows.map((r) => r.z);
  return {
    id,
    name: first.name,
    areaId: first.areaId,
    floor: first.floor,
    typ: first.typ,
    aktivHeute: first.aktivHeute,
    aktiv: first.aktiv,
    bewegt: first.bewegt,
    reduziert: first.reduziert,
    zyklusS: first.zyklusS,
    zyklusGemessenS: zyklusGemessen !== null ? round(zyklusGemessen, 2) : null,
    amplitude: first.amplitude,
    amplitudeGemessen: round(ampGemessen, 4),
    einheit: first.einheit,
    phaseS: first.phaseS,
    wertMin: round(min, 4),
    wertMax: round(max, 4),
    wertHub: round(max - min, 4),
    xHub: round(Math.max(...xs) - Math.min(...xs), 4),
    yHub: round(Math.max(...ys) - Math.min(...ys), 4),
    zHub: round(Math.max(...zs) - Math.min(...zs), 4),
    n: rows.length,
  };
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
        resolve({ frames: sorted.length, fps: +(1000 / avg).toFixed(1), medianMs: +sorted[Math.floor(sorted.length / 2)].toFixed(2) });
      }
    };
    requestAnimationFrame(tick);
  }), ms);
}
const median = (values) => { const s = [...values].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

const browser = await chromium.launch({ headless: true });
try {
  let handyRooms = {};
  let handySampled = {};

  /* ---------- 1. Handy /haus/3d: alle Räume und Bewegungen ---------- */
  const phone = await newContext(browser);
  try {
    await phone.page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
    await phone.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    const st = await waitHaushalt(phone.page);
    if (!st) {
      fail("haushalt-hook", "window.__haus3dHaushalt oder __haus3dKamera fehlt");
    } else {
      const buttons = phone.page.locator(".h3d__floorbtn");
      const count = Math.min(4, await buttons.count());
      for (let i = 0; i < count; i += 1) {
        await buttons.nth(i).click();
        await sleep(500);
        const floorData = await collectFloor(phone.page);
        for (const [id, room] of Object.entries(floorData.rooms)) handyRooms[id] = room;
      }
      // UG (0) und EG (1) je einen vollen Zyklus beproben.
      const ug = await (async () => {
        await buttons.nth(0).click();
        await sleep(500);
        const floorData = await collectFloor(phone.page);
        const ids = Object.keys(floorData.rooms).filter((id) => floorData.rooms[id].aktiv);
        const samples = await sampleFloor(phone.page, ids, 11000, 80);
        await phone.page.screenshot({ path: `${OUT}/haus3d-UG-waschkueche-bad.png` });
        report.screenshots.push("haus3d-UG-waschkueche-bad.png");
        return { floorData, samples };
      })();
      const eg = await (async () => {
        await buttons.nth(1).click();
        await sleep(500);
        const floorData = await collectFloor(phone.page);
        const ids = Object.keys(floorData.rooms).filter((id) => floorData.rooms[id].aktiv);
        const samples = await sampleFloor(phone.page, ids, 11000, 80);
        await phone.page.screenshot({ path: `${OUT}/haus3d-EG-kueche-wohnen.png` });
        report.screenshots.push("haus3d-EG-kueche-wohnen.png");
        return { floorData, samples };
      })();
      const analysed = [];
      for (const bucket of [ug, eg]) {
        for (const [id, room] of Object.entries(bucket.floorData.rooms)) {
          if (!room.aktiv) continue;
          const a = analyseRoom(bucket.samples, id);
          if (a) analysed.push(a);
        }
      }
      handySampled = Object.fromEntries(analysed.map((a) => [a.id, a]));
      const typen = ["kueche", "bad", "waschkueche", "wohnzimmer"];
      for (const typ of typen) {
        const hit = analysed.find((a) => a.typ === typ);
        report.raeume.push(hit ?? { typ, bewegt: false, name: "kein aktiver Raum" });
      }
      report.raeumeAlle = Object.values(handyRooms).map((r) => ({ id: r.id, areaId: r.areaId, name: r.name, typ: r.typ, aktivHeute: r.aktivHeute, bewegt: r.bewegt, amplitude: r.amplitude, zyklusS: r.zyklusS }));
      const activeTypen = typen.filter((typ) => analysed.some((a) => a.typ === typ && a.bewegt && a.amplitude > 0));
      const movementOk = analysed.length >= 4 && activeTypen.length === 4 &&
        analysed.every((a) => a.bewegt === true && a.aktivHeute === true && a.amplitude > 0 && a.amplitudeGemessen > 0 && a.amplitudeGemessen <= a.amplitude * 1.15 && a.zyklusS >= 3 && a.zyklusS <= 8 && a.zyklusGemessenS !== null && Math.abs(a.zyklusGemessenS - a.zyklusS) <= 0.6) &&
        Object.values(handyRooms).filter((r) => !r.aktivHeute).every((r) => r.bewegt === false && r.amplitude === 0) &&
        Object.values(handyRooms).filter((r) => r.aktiv).every((r) => r.aktivHeute === true);
      const inactiveCount = Object.values(handyRooms).filter((r) => !r.aktivHeute).length;
      const activeWithoutMotion = Object.values(handyRooms).filter((r) => r.aktivHeute && !r.bewegt).map((r) => r.name);
      const detail = {
        bewegteRaeume: analysed.length,
        typen: activeTypen,
        jeRaum: Object.fromEntries(analysed.map((a) => [a.name, { typ: a.typ, amplitude: a.amplitude, amplitudeGemessen: a.amplitudeGemessen, einheit: a.einheit, zyklusS: a.zyklusS, zyklusGemessenS: a.zyklusGemessenS, wertHub: a.wertHub, xHub: a.xHub, yHub: a.yHub }])),
        raeumeOhneHeutigeAufgabe: inactiveCount,
        ohneBewegungOk: Object.values(handyRooms).filter((r) => !r.aktivHeute).every((r) => r.bewegt === false && r.amplitude === 0),
        aktiveOhneBewegung: activeWithoutMotion,
        ok: movementOk,
      };
      await phone.ctx.close().catch(() => {});
      if (movementOk) pass("haushalt-bewegung-je-raum", detail); else fail("haushalt-bewegung-je-raum", detail);
    }
  } finally {
    await phone.ctx.close().catch(() => {});
  }

  /* ---------- 2. prefers-reduced-motion: Standbild ---------- */
  const red = await newContext(browser, { reducedMotion: "reduce" });
  try {
    await red.page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
    await red.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    const rst = await waitHaushalt(red.page);
    if (!rst) {
      fail("reduziert-hook", "window.__haus3dHaushalt fehlt");
    } else {
      const rbuttons = red.page.locator(".h3d__floorbtn");
      let maxAbw = 0;
      let activeSeen = 0;
      let stillOk = true;
      for (const index of [0, 1]) {
        await rbuttons.nth(index).click();
        await sleep(500);
        const fd = await collectFloor(red.page);
        const ids = Object.keys(fd.rooms).filter((id) => fd.rooms[id].aktiv);
        activeSeen += ids.length;
        const samples = await sampleFloor(red.page, ids, 1600, 80);
        for (const id of ids) {
          const rows = samples.map((s) => s.rooms[id]).filter(Boolean);
          if (rows.length < 2) continue;
          const base = rows[0];
          for (const r of rows) {
            maxAbw = Math.max(maxAbw, Math.abs(r.wert - base.wert), Math.abs(r.x - base.x), Math.abs(r.y - base.y), Math.abs(r.z - base.z));
            if (r.bewegt !== false || r.reduziert !== true) stillOk = false;
          }
        }
        if (index === 1) {
          await red.page.screenshot({ path: `${OUT}/haus3d-reduziert.png` });
          report.screenshots.push("haus3d-reduziert.png");
        }
      }
      const ok = activeSeen >= 3 && stillOk && maxAbw === 0;
      await red.ctx.close().catch(() => {});
      if (ok) pass("reduziert-motion-standbild", { aktiveRaeume: activeSeen, abweichungMax: round(maxAbw, 4), still: stillOk }); else fail("reduziert-motion-standbild", { activeSeen, maxAbw, stillOk });
    }
  } finally {
    await red.ctx.close().catch(() => {});
  }

  /* ---------- 3. Framerate Handy: mit und ohne Haushalts-Animationen ---------- */
  const fpsCtx = await newContext(browser);
  try {
    await fpsCtx.page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
    await fpsCtx.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    await waitHaushalt(fpsCtx.page);
    await sleep(400);
    // Abwechselnd mit und ohne Animation messen, damit Schwankungen der
    // Headless-CPU beide Fälle gleich treffen.
    const mit = [];
    const ohne = [];
    const paare = [];
    for (let i = 0; i < 7; i += 1) {
      await fpsCtx.page.evaluate(() => { window.__haus3dHaushaltAus = false; });
      await sleep(160);
      const a = await fpsWindow(fpsCtx.page, 850);
      await fpsCtx.page.evaluate(() => { window.__haus3dHaushaltAus = true; });
      await sleep(160);
      const b = await fpsWindow(fpsCtx.page, 850);
      mit.push(a); ohne.push(b); paare.push(round(a.fps - b.fps, 1));
    }
    const ausFlag = await fpsCtx.page.evaluate(() => ({ aus: window.__haus3dHaushaltAus === true, bewegt: Object.values(window.__haus3dHaushalt ?? {}).some((r) => r.bewegt) }));
    await fpsCtx.page.evaluate(() => { window.__haus3dHaushaltAus = false; });
    const mitMedian = median(mit.map((m) => m.fps));
    const ohneMedian = median(ohne.map((m) => m.fps));
    const abweichung = round(Math.abs(mitMedian - ohneMedian), 1);
    const medianPaarAbweichung = round(median(paare.map((v) => Math.abs(v))), 1);
    const ok = mitMedian >= 30 && abweichung <= 1.5 && ausFlag.aus === true && ausFlag.bewegt === false;
    const fpsDetail = { mitAnimation: mitMedian, ohneAnimation: ohneMedian, abweichungFps: abweichung, paarAbweichungen: paare, medianPaarAbweichung, mitProben: mit.map((m) => m.fps), ohneProben: ohne.map((m) => m.fps), medienMsMit: mit[0].medianMs, medienMsOhne: ohne[0].medianMs, ok };
    report.fps = fpsDetail;
    report.messungen.push({ fall: "fps-handy", ...fpsDetail });
    await fpsCtx.ctx.close().catch(() => {});
    if (ok) pass("fps-mit-und-ohne-haushalt", fpsDetail); else fail("fps-mit-und-ohne-haushalt", fpsDetail);
  } finally {
    await fpsCtx.ctx.close().catch(() => {});
  }

  /* ---------- 4. TV-Bühne 1920x1080: gleiche Räume, kein Scrollen ---------- */
  const tv = await newContext(browser, { viewport: { width: 1920, height: 1080 }, storageState: TV_STATE });
  try {
    await tv.page.goto(`${BASE}/tv/buehne?stage=haus3d`, { waitUntil: "domcontentloaded" });
    const tst = await waitHaushalt(tv.page, 15000);
    if (!tst) {
      fail("tv-haushalt-hook", "window.__haus3dHaushalt fehlt");
    } else {
      const tvRooms = {};
      const tvSampled = {};
      for (const label of ["EG", "UG"]) {
        const btn = tv.page.locator(".h3tv__floor", { hasText: label }).first();
        if (await btn.count()) { await btn.click(); await sleep(550); }
        const fd = await collectFloor(tv.page);
        for (const [id, room] of Object.entries(fd.rooms)) tvRooms[id] = room;
        const ids = Object.keys(fd.rooms).filter((id) => fd.rooms[id].aktiv);
        const samples = await sampleFloor(tv.page, ids, 2200, 80);
        for (const id of ids) {
          const a = analyseRoom(samples, id);
          if (a) tvSampled[id] = a;
        }
        if (label === "EG") {
          await tv.page.screenshot({ path: `${OUT}/tv-buehne-haushalt.png` });
          report.screenshots.push("tv-buehne-haushalt.png");
        }
      }
      const overflow = await tv.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: window.innerWidth, ih: window.innerHeight }));
      const sharedActive = Object.values(tvRooms).filter((r) => r.aktiv && r.bewegt);
      const gleicheRaeume = sharedActive.length >= 4 && sharedActive.every((r) => {
        const handy = handySampled[r.id];
        return handy && handy.bewegt && handy.typ === r.typ && Math.abs(handy.amplitude - r.amplitude) < 0.0001 && handy.zyklusS === r.zyklusS;
      });
      const tvMoved = sharedActive.every((r) => {
        const a = tvSampled[r.id];
        return a && a.xHub + a.yHub + a.wertHub > 0.01 && (r.typ === "wohnzimmer" ? a.wertHub > 0.001 : true);
      });
      const ok = sharedActive.length >= 4 && gleicheRaeume && tvMoved && overflow.sh <= overflow.ih + 2 && overflow.sw <= overflow.iw + 2;
      const detail = {
        aktiveRaeume: sharedActive.map((r) => `${r.name} (${r.typ})`),
        gleicheWerteWieHandy: gleicheRaeume,
        bewegungGemessen: tvMoved,
        scroll: { sh: overflow.sh, ih: overflow.ih, sw: overflow.sw, iw: overflow.iw },
        ok,
      };
      report.messungen.push({ fall: "tv-buehne", ...detail });
      await tv.ctx.close().catch(() => {});
      if (ok) pass("tv-buehne-haushalt", detail); else fail("tv-buehne-haushalt", { detail, tvRooms: Object.values(tvRooms).filter((r) => r.aktiv) });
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
  console.log("RAEUME", JSON.stringify(report.raeume.map((a) => ({ name: a.name, typ: a.typ, bewegt: a.bewegt, amplitude: a.amplitude, gemessen: a.amplitudeGemessen, einheit: a.einheit, zyklusS: a.zyklusS, zyklusGemessenS: a.zyklusGemessenS, wertHub: a.wertHub, xHub: a.xHub, yHub: a.yHub }))));
  process.exitCode = failed > 0 ? 1 : 0;
} finally {
  await browser.close().catch(() => {});
}
