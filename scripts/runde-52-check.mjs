#!/usr/bin/env node
/**
 * Runde 52 – Leuchten im 3D-Haus.
 * Misst die Helligkeit je Raum auf /haus/3d, die Zeile nach 2 s auf dem Start,
 * reduced-motion, vor/nach dem Erledigen der letzten Aufgabe im Treppenhaus
 * (Testdatenbank, danach wieder aufgeräumt) und TV-Bühne + /tv/haus.
 * Zahlen: screenshots/runde-52/messung.json; Exit 0 nur ohne Verstoß.
 */
import fs from "node:fs";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = "screenshots/runde-52";
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { generatedAt: new Date().toISOString(), base: BASE, faelle: {}, leuchten: {}, messungen: [], screenshots: [], failures: [] };
const fail = (key, detail) => { report.failures.push({ key, detail }); console.log("FAIL", key, JSON.stringify(detail).slice(0, 400)); };
const pass = (key, detail) => { report.faelle[key] = { passed: true, ...detail }; console.log("FALL OK", key, JSON.stringify(detail).slice(0, 350)); };
const round = (v, n = 4) => (typeof v === "number" ? +v.toFixed(n) : v);
const PALETTE = ["#9aa3ad", "#c9a227", "#f2efe9"];
const prisma = new PrismaClient();
const dayKey = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
function isoWeek(day) {
  const t = new Date(`${day}T00:00:00Z`);
  const d = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - d);
  const y = t.getUTCFullYear();
  const first = new Date(Date.UTC(y, 0, 1));
  const w = Math.ceil(((t - first) / 86400000 + 1) / 7);
  return `${y}-W${String(w).padStart(2, "0")}`;
}

async function newPhone(browser, opts = {}) {
  const ctx = await browser.newContext({
    viewport: opts.viewport ?? { width: 390, height: 844 },
    storageState: AUTH_STATE,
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

async function waitLeuchten(page, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const state = await page.evaluate(() => ({
      cam: window.__haus3dKamera ?? null,
      leuchten: window.__haus3dLeuchten ?? null,
    })).catch(() => null);
    if (state?.cam && state?.leuchten && Object.keys(state.leuchten).length > 0) {
      const floorRooms = Object.values(state.leuchten).filter((entry) => entry.floor === state.cam.floor);
      if (floorRooms.length > 0) return { cam: state.cam, leuchten: state.leuchten };
    }
    await sleep(120);
  }
  return null;
}

function checkLeuchte(room) {
  const expected = room.offen === 0
    ? { stufe: 0, helligkeit: 0.16, farbe: "#9aa3ad" }
    : room.heute || room.offen >= 2
      ? { stufe: 2, helligkeit: 0.95, farbe: "#f2efe9" }
      : { stufe: 1, helligkeit: 0.55, farbe: "#c9a227" };
  return {
    ...room,
    helligkeit: round(room.helligkeit),
    erwartet: expected,
    paletteOk: PALETTE.includes(room.farbe),
    ok: room.stufe === expected.stufe && Math.abs(room.helligkeit - expected.helligkeit) < 0.01 && room.farbe === expected.farbe,
  };
}

async function sampleLights(page, count = 10, stepMs = 80) {
  const values = [];
  for (let i = 0; i < count; i += 1) {
    const obj = await page.evaluate(() => window.__haus3dLeuchten ?? {});
    values.push(Object.fromEntries(Object.entries(obj).map(([id, e]) => [id, e.helligkeit])));
    await sleep(stepMs);
  }
  return values;
}
function maxSwing(samples) {
  const keys = new Set(samples.flatMap((s) => Object.keys(s)));
  let max = 0;
  for (const key of keys) {
    const vals = samples.map((s) => s[key]).filter((v) => typeof v === "number");
    if (vals.length > 1) max = Math.max(max, Math.max(...vals) - Math.min(...vals));
  }
  return round(max);
}

const browser = await chromium.launch({ headless: true });
let completionId = null;

try {
  /* ---------- 1. Handy /haus/3d: Leuchten je Raum (EG) ---------- */
  const phone = await newPhone(browser);
  try {
    await phone.page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
    await phone.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    const state = await waitLeuchten(phone.page);
    if (!state) {
      fail("leuchten-hook", "window.__haus3dLeuchten oder __haus3dKamera fehlt");
    } else {
      await sleep(400);
      const buttons = phone.page.locator(".h3d__floorbtn");
      const count = Math.min(4, await buttons.count());
      const rooms = {};
      const jeStockwerk = {};
      for (let i = 0; i < count; i += 1) {
        await buttons.nth(i).click();
        await sleep(550);
        const snapshot = await phone.page.evaluate(() => ({ cam: window.__haus3dKamera ?? null, raw: window.__haus3dLeuchten ?? {} }));
        const floor = snapshot.cam?.floor;
        const label = snapshot.cam?.floorLabel ?? String(i);
        const floorRooms = Object.fromEntries(Object.entries(snapshot.raw).filter(([, e]) => e.floor === floor).map(([id, e]) => [id, checkLeuchte(e)]));
        Object.assign(rooms, floorRooms);
        jeStockwerk[label] = { floor, raeume: Object.keys(floorRooms).length, werte: Object.fromEntries(Object.entries(floorRooms).map(([id, e]) => [e.name, { offen: e.offen, helligkeit: e.helligkeit, farbe: e.farbe, stufe: e.stufe, ok: e.ok }])) };
        if (floor === "1") {
          await phone.page.screenshot({ path: `${OUT}/haus3d-EG-leuchten.png` });
          report.screenshots.push("haus3d-EG-leuchten.png");
        }
      }
      // Für die Start- und TV-Prüfung auf EG zurückwechseln.
      for (let i = 0; i < count; i += 1) {
        await buttons.nth(i).click();
        await sleep(250);
        const f = await phone.page.evaluate(() => window.__haus3dKamera?.floor ?? null);
        if (f === "1") break;
      }
      report.leuchten.handy = rooms;
      report.leuchten.jeStockwerk = jeStockwerk;
      const list = Object.values(rooms);
      const switcher = await sampleLights(phone.page, 10, 80);
      const swing = maxSwing(switcher);
      const openRooms = list.filter((r) => r.offen > 0);
      const ok = list.length > 0 && list.every((r) => r.ok && r.paletteOk && r.blendMs <= 400) && openRooms.length > 0 && openRooms.every((r) => r.stufe >= 1) && list.filter((r) => r.offen === 0).every((r) => r.stufe === 0) && swing < 0.002;
      const detail = { stockwerke: count, raeume: list.length, offen: openRooms.length, hell: list.filter((r) => r.stufe === 2).length, warm: list.filter((r) => r.stufe === 1).length, grund: list.filter((r) => r.stufe === 0).length, maxSchwankung: swing, blendMs: 400, ok };
      await phone.ctx.close();
      if (ok) pass("leuchten-je-raum", detail); else fail("leuchten-je-raum", { detail, rooms });
    }
  } finally {
    await phone.ctx.close().catch(() => {});
  }

  /* ---------- 2. Start: sichtbare Leuchten und Zeile nach 2 s ---------- */
  const start = await newPhone(browser);
  try {
    const t0 = Date.now();
    await start.page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    await start.page.waitForTimeout(500);
    const early = await start.page.evaluate(() => {
      const e = document.querySelector("[data-start-taskline]");
      return e ? { text: e.textContent?.trim() ?? "", opacity: getComputedStyle(e).opacity, attr: e.getAttribute("data-start-taskline") } : null;
    });
    await start.page.waitForFunction(() => {
      const e = document.querySelector("[data-start-taskline]");
      return Boolean(e && e.getAttribute("data-start-taskline") === "true" && Number(getComputedStyle(e).opacity) > 0.9);
    }, { timeout: 7000 });
    const erscheinungMs = Date.now() - t0;
    const late = await start.page.evaluate(() => {
      const e = document.querySelector("[data-start-taskline]");
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { text: e.textContent?.trim() ?? "", opacity: getComputedStyle(e).opacity, fontSize: getComputedStyle(e).fontSize, attr: e.getAttribute("data-start-taskline"), width: Math.round(r.width), height: Math.round(r.height) };
    });
    const lights = await waitLeuchten(start.page);
    await sleep(400);
    const lraw = await start.page.evaluate(() => window.__haus3dLeuchten ?? {});
    const startRooms = Object.values(lraw).filter((e) => e.floor === "1").map(checkLeuchte);
    const elevated = startRooms.filter((r) => r.offen > 0 && r.stufe >= 1 && r.helligkeit > 0.2);
    const overflow = await start.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
    const lineOk = Boolean(early && Number(early.opacity) < 0.05 && early.attr === "false" && late && late.attr === "true" && Number(late.opacity) > 0.9 && late.fontSize === "16px" && late.width > 0 && late.height >= 44 && /heute etwas/.test(late.text));
    const lightsOk = Boolean(lights && elevated.length > 0 && startRooms.every((r) => r.ok && r.paletteOk));
    const noOverflow = overflow.sw <= overflow.iw + 1;
    await start.page.screenshot({ path: `${OUT}/start-handy.png` });
    report.screenshots.push("start-handy.png");
    const detail = { frueh: early, spaet: late, erscheinungMs, leuchten: startRooms.length, sichtbarLeuchtend: elevated.length, helligkeitMax: Math.max(...startRooms.map((r) => r.helligkeit)), overflow, lineOk, lightsOk, noOverflow };
    report.messungen.push({ fall: "start-zeile", ...detail });
    await start.ctx.close();
    if (lineOk && lightsOk && noOverflow) pass("start-leuchten-und-zeile", detail); else fail("start-leuchten-und-zeile", detail);
  } finally {
    await start.ctx.close().catch(() => {});
  }

  /* ---------- 3. Start am großen Bildschirm: Zeile 28 px ---------- */
  const big = await newPhone(browser, { viewport: { width: 1920, height: 1080 } });
  try {
    await big.page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
    await big.page.waitForFunction(() => {
      const e = document.querySelector("[data-start-taskline]");
      return Boolean(e && Number(getComputedStyle(e).opacity) > 0.9);
    }, { timeout: 7000 });
    const line = await big.page.evaluate(() => {
      const e = document.querySelector("[data-start-taskline]");
      if (!e) return null;
      const r = e.getBoundingClientRect();
      return { text: e.textContent?.trim() ?? "", fontSize: getComputedStyle(e).fontSize, opacity: getComputedStyle(e).opacity, height: Math.round(r.height), width: Math.round(r.width) };
    });
    const ok = Boolean(line && parseFloat(line.fontSize) >= 28 && Number(line.opacity) > 0.9 && line.width > 0);
    await big.page.screenshot({ path: `${OUT}/start-gross.png` });
    report.screenshots.push("start-gross.png");
    await big.ctx.close();
    if (ok) pass("start-gross-text", line || {}); else fail("start-gross-text", line);
  } finally {
    await big.ctx.close().catch(() => {});
  }

  /* ---------- 4. reduced motion: kein Übergang, Ziel direkt ---------- */
  const red = await newPhone(browser, { reducedMotion: "reduce" });
  try {
    await red.page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
    await red.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    await waitLeuchten(red.page);
    await sleep(300);
    const raw = await red.page.evaluate(() => window.__haus3dLeuchten ?? {});
    const rooms = Object.values(raw).filter((e) => e.floor === "1").map(checkLeuchte);
    const ok = rooms.length > 0 && rooms.every((r) => r.reduziert === true && Math.abs(r.helligkeit - r.ziel) < 0.002 && r.ok);
    await red.page.screenshot({ path: `${OUT}/haus3d-reduced.png` });
    report.screenshots.push("haus3d-reduced.png");
    await red.ctx.close();
    if (ok) pass("reduced-motion", { raeume: rooms.length, maxAbweichung: Math.max(...rooms.map((r) => Math.abs(r.helligkeit - r.ziel))) }); else fail("reduced-motion", rooms);
  } finally {
    await red.ctx.close().catch(() => {});
  }

  /* ---------- 5. Letzte Aufgabe im Treppenhaus erledigen (Test-Fixture) ---------- */
  const taskId = "t-treppenhaus-daily";
  const occurrenceKey = dayKey;
  const cleanup = () => prisma.taskCompletion.deleteMany({ where: { taskId, occurrenceKey } });
  let fixtureOk = false;
  const taskFlow = await newPhone(browser);
  try {
    await cleanup();
    await taskFlow.page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
    await taskFlow.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    await waitLeuchten(taskFlow.page);
    await sleep(300);
    const vorAlleRaw = await taskFlow.page.evaluate(() => window.__haus3dLeuchten ?? {});
    const vorAlle = Object.fromEntries(Object.entries(vorAlleRaw).filter(([, e]) => e.floor === "1").map(([id, e]) => [id, checkLeuchte(e)]));
    const before = checkLeuchte(vorAlleRaw["room.treppenhaus"]);
    const row = await prisma.taskCompletion.create({ data: { taskId, personId: "nico", completedOn: dayKey, weekKey: isoWeek(dayKey), occurrenceKey, points: 1, source: "NORMAL", status: "CONFIRMED" } });
    completionId = row.id;
    await taskFlow.page.reload({ waitUntil: "domcontentloaded" });
    await taskFlow.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    await waitLeuchten(taskFlow.page);
    await sleep(300);
    const nachAlleRaw = await taskFlow.page.evaluate(() => window.__haus3dLeuchten ?? {});
    const nachAlle = Object.fromEntries(Object.entries(nachAlleRaw).filter(([, e]) => e.floor === "1").map(([id, e]) => [id, checkLeuchte(e)]));
    const after = checkLeuchte(nachAlleRaw["room.treppenhaus"]);
    await taskFlow.page.screenshot({ path: `${OUT}/haus3d-treppe-erledigt.png` });
    report.screenshots.push("haus3d-treppe-erledigt.png");
    await cleanup();
    completionId = null;
    await taskFlow.page.reload({ waitUntil: "domcontentloaded" });
    await taskFlow.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    await waitLeuchten(taskFlow.page);
    await sleep(300);
    const wiederRaw = await taskFlow.page.evaluate(() => window.__haus3dLeuchten ?? {});
    const wiederAlle = Object.fromEntries(Object.entries(wiederRaw).filter(([, e]) => e.floor === "1").map(([id, e]) => [id, checkLeuchte(e)]));
    const again = checkLeuchte(wiederRaw["room.treppenhaus"]);
    await taskFlow.page.screenshot({ path: `${OUT}/haus3d-treppe-wieder-an.png` });
    report.screenshots.push("haus3d-treppe-wieder-an.png");
    fixtureOk = Boolean(before.offen === 1 && before.stufe === 1 && Math.abs(before.helligkeit - 0.55) < 0.01 && before.farbe === "#c9a227" && after.offen === 0 && after.stufe === 0 && Math.abs(after.helligkeit - 0.16) < 0.01 && after.farbe === "#9aa3ad" && again.offen === 1 && again.stufe === 1 && Math.abs(again.helligkeit - 0.55) < 0.01 && after.blendMs <= 400);
    report.messungen.push({ fall: "letzte-aufgabe", raum: "Treppenhaus", vorherAlle: vorAlle, nachherAlle: nachAlle, wiederAnAlle: wiederAlle, vorher: before, nachher: after, wiederAn: again, blendMs: after.blendMs });
    await taskFlow.ctx.close();
    if (fixtureOk) pass("letzte-aufgabe-aus-und-wieder-an", { raum: "Treppenhaus", vorher: { offen: before.offen, helligkeit: before.helligkeit, farbe: before.farbe }, nachher: { offen: after.offen, helligkeit: after.helligkeit, farbe: after.farbe }, wiederAn: { offen: again.offen, helligkeit: again.helligkeit, farbe: again.farbe }, blendMs: after.blendMs }); else fail("letzte-aufgabe-aus-und-wieder-an", { before, after, again });
  } finally {
    await cleanup().catch(() => {});
    await taskFlow.ctx.close().catch(() => {});
  }

  /* ---------- 6. TV-Bühne /tv/buehne und /tv/haus ---------- */
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE });
  await tvCtx.addInitScript(() => { try { localStorage.setItem("hausboard_haus3d_mode", "3d"); localStorage.setItem("hausboard.welcome.seen.v1", "1"); } catch {} });
  const tv = await tvCtx.newPage();
  const tvErrors = [];
  tv.on("pageerror", (e) => tvErrors.push(String(e).slice(0, 160)));
  try {
    await tv.goto(`${BASE}/tv/buehne?stage=haus3d`, { waitUntil: "domcontentloaded" });
    const tvState = await waitLeuchten(tv, 15000);
    await sleep(400);
    const traw = tvState ? await tv.evaluate(() => window.__haus3dLeuchten ?? {}) : {};
    const tvRooms = Object.fromEntries(Object.entries(traw).filter(([, e]) => e.floor === "1").map(([id, e]) => [id, checkLeuchte(e)]));
    const tvOverflow = await tv.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: window.innerWidth, ih: window.innerHeight }));
    const phoneRooms = report.leuchten.handy ?? {};
    const sharedIds = Object.keys(tvRooms).filter((id) => phoneRooms[id]);
    const mismatches = sharedIds.filter((id) => phoneRooms[id].helligkeit !== tvRooms[id].helligkeit || phoneRooms[id].farbe !== tvRooms[id].farbe);
    const tvOk = Boolean(tvState && Object.keys(tvRooms).length > 0 && Object.values(tvRooms).every((r) => r.ok && r.paletteOk) && Object.values(tvRooms).some((r) => r.offen > 0 && r.stufe >= 1) && mismatches.length === 0 && tvOverflow.sh <= tvOverflow.ih + 2 && tvOverflow.sw <= tvOverflow.iw + 2);
    await tv.screenshot({ path: `${OUT}/tv-buehne-leuchten.png` });
    report.screenshots.push("tv-buehne-leuchten.png");
    await tv.goto(`${BASE}/tv/haus`, { waitUntil: "domcontentloaded" });
    await tv.waitForTimeout(700);
    const haus = await tv.evaluate(() => ({ sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, iw: window.innerWidth, ih: window.innerHeight, canvas: document.querySelectorAll("canvas").length }));
    const hausOk = haus.sh <= haus.ih + 2 && haus.sw <= haus.iw + 2;
    await tv.screenshot({ path: `${OUT}/tv-haus.png` });
    report.screenshots.push("tv-haus.png");
    report.messungen.push({ fall: "tv", tvRooms, tvOverflow, mismatches, haus, tvErrors });
    if (tvOk) pass("tv-buehne-leuchten", { raeume: Object.keys(tvRooms).length, mismatches, scroll: { sh: tvOverflow.sh, ih: tvOverflow.ih } }); else fail("tv-buehne-leuchten", { tvOk, mismatches, tvOverflow, tvRooms });
    if (hausOk) pass("tv-haus-ohne-scrollen", { canvas: haus.canvas, scroll: { sw: haus.sw, sh: haus.sh, iw: haus.iw, ih: haus.ih } }); else fail("tv-haus-ohne-scrollen", haus);
  } finally {
    await tvCtx.close().catch(() => {});
  }

  const failed = report.failures.length;
  const total = Object.keys(report.faelle).length + failed;
  const summary = { faelle: total, bestanden: Object.keys(report.faelle).length, fehler: failed, screenshots: report.screenshots.length };
  report.summary = summary;
  fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
  fs.writeFileSync(`${OUT}/summary.json`, JSON.stringify(summary, null, 2));
  console.log("SUMMARY", JSON.stringify(summary));
  console.log("WERTE", JSON.stringify(Object.fromEntries(Object.entries(report.leuchten.handy ?? {}).map(([id, r]) => [r.name, { offen: r.offen, stufe: r.stufe, helligkeit: r.helligkeit, farbe: r.farbe, heute: r.heute }]))));
  process.exitCode = failed > 0 ? 1 : 0;
} finally {
  if (completionId) await prisma.taskCompletion.deleteMany({ where: { id: completionId } }).catch(() => {});
  await prisma.$disconnect().catch(() => {});
  await browser.close().catch(() => {});
}
