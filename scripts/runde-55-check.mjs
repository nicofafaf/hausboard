#!/usr/bin/env node
/**
 * Runde 55 – Reaktionen im 3D-Haus.
 *
 * Szenarien („Wenn ich …, dann …“):
 * 1. Aufgabe neu anlegen (Handy /heute) -> TV-Bühne: Figur dreht den Kopf 1× zum
 *    Raum, Raum leuchtet 1× auf (Messingspitze), danach Grundzustand.
 * 2. Aufgabe auf /tag erledigt -> TV: Figur nickt 1×, Raum leuchtet 1×, Ton
 *    „aufgabe“ aus lib/audio/toene.ts wird ausgelöst.
 * 3. Zweimal hintereinander angelegt/erledigt: keine hängende Animation, nach
 *    1 s wieder Ausgangswert.
 * 4. prefers-reduced-motion: Figur-Abweichung 0,0000, Licht reagiert 1×.
 * 5. Leerlauf ohne Aktion: Änderung 0; Handy-fps >= 30.
 * 6. TV-Bühne 1920×1080: Reaktion sichtbar, kein Scrollen.
 *
 * Test-Fixture: legt zwei tägliche Aufgaben (0 Punkte) über die echte
 * Oberfläche an und räumt sie am Ende wieder ab (keine Regeländerung).
 */
import fs from "node:fs";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = "screenshots/runde-55";
const PREFIX = "R55 Reaktion";
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const round = (v, n = 4) => (typeof v === "number" ? +v.toFixed(n) : v);
const report = { generatedAt: new Date().toISOString(), base: BASE, faelle: {}, messungen: [], screenshots: [], failures: [] };
const fail = (key, detail) => {
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 500));
};
const pass = (key, detail) => {
  report.faelle[key] = { passed: true, ...detail };
  console.log("FALL OK", key, JSON.stringify(detail).slice(0, 450));
};
const median = (values) => {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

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
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 160));
  });
  return { ctx, page, errors };
}

async function waitTvReady(page, timeout = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    const state = await page
      .evaluate(() => {
        const leuchten = Object.values(window.__haus3dLeuchten ?? {}).find((r) => r.areaId === "kueche");
        const figur = window.__haus3dFiguren?.nico;
        return { leuchte: leuchten ?? null, figur: figur ?? null };
      })
      .catch(() => null);
    if (state?.leuchte && state?.figur) return state;
    await sleep(150);
  }
  return null;
}

async function snapshot(page) {
  return page.evaluate(() => {
    const leuchte = Object.values(window.__haus3dLeuchten ?? {}).find((r) => r.areaId === "kueche") ?? null;
    const figur = window.__haus3dFiguren?.nico ?? null;
    return {
      now: Date.now(),
      perf: performance.now(),
      leuchte: leuchte
        ? { helligkeit: leuchte.helligkeit, basis: leuchte.basis, flash: leuchte.flash, messing: leuchte.messing, farbe: leuchte.farbe }
        : null,
      figur: figur
        ? {
            nicken: figur.nicken,
            kopfReaktion: figur.kopfReaktion,
            reaktionAktiv: figur.reaktionAktiv,
            x: figur.x,
            y: figur.y,
            z: figur.z,
            atem: figur.atem,
            kopfDrehung: figur.kopfReaktion,
          }
        : null,
      reaktion: window.__haus3dReaktion ?? null,
      log: Array.isArray(window.__hausAudioLog) ? window.__hausAudioLog.map((e) => e.ton) : [],
    };
  });
}

async function sample(page, durationMs, stepMs = 28) {
  const samples = [];
  const start = Date.now();
  while (Date.now() - start < durationMs) {
    try {
      samples.push(await snapshot(page));
    } catch {
      // Seite navigiert oder rendert neu; nächste Probe.
    }
    await sleep(stepMs);
  }
  return samples;
}

function analyse(samples, art) {
  const rows = samples.filter((s) => s.leuchte && s.figur);
  const baseHell = median(rows.slice(0, 8).map((s) => s.leuchte.basis ?? s.leuchte.helligkeit));
  const flashOn = (s) => (s.leuchte.flash ?? 0) > 0.004;
  const figurOn = (s) => {
    const value = art === "erledigt" ? s.figur.nicken : Math.abs(s.figur.kopfReaktion);
    return value > 0.004;
  };
  const pulseStats = (pred, valueOf) => {
    const active = rows.filter(pred);
    if (active.length === 0) return { vorhanden: false };
    const segments = [];
    let current = null;
    for (const s of rows) {
      if (pred(s)) {
        if (!current) {
          current = { start: s.now, end: s.now, max: 0, peakT: s.now };
        }
        current.end = s.now;
        const v = valueOf(s);
        if (v > current.max) {
          current.max = v;
          current.peakT = s.now;
        }
      } else if (current) {
        segments.push(current);
        current = null;
      }
    }
    if (current) segments.push(current);
    const first = segments[0];
    const after = rows.filter((s) => s.now > first.end + 50);
    const last = after[after.length - 1] ?? rows[rows.length - 1];
    return {
      vorhanden: true,
      segmente: segments.length,
      dauerMs: first.end - first.start,
      max: round(first.max),
      peakT: first.peakT,
      danach: last,
      erste: first,
    };
  };
  const licht = pulseStats(flashOn, (s) => s.leuchte.flash ?? 0);
  const figur = pulseStats(figurOn, (s) => (art === "erledigt" ? s.figur.nicken : Math.abs(s.figur.kopfReaktion)));
  const reaktionen = new Set(rows.filter((s) => s.reaktion?.status === "laeuft").map((s) => s.reaktion.id));
  const maxFlash = Math.max(0, ...rows.map((s) => s.leuchte.flash ?? 0));
  const messing = rows.some((s) => s.leuchte.messing === true && s.leuchte.farbe === "#c9a227");
  const baseEnd = rows.filter((s) => s.now > (licht.peakT ?? 0) + 650).pop();
  return {
    art,
    proben: rows.length,
    basisHelligkeit: round(baseHell),
    licht: {
      vorhanden: licht.vorhanden,
      segmente: licht.segmente ?? 0,
      dauerMs: licht.dauerMs ?? null,
      maxFlash: round(maxFlash),
      messing,
      peakHelligkeit: round((baseHell ?? 0) + maxFlash),
      danachHelligkeit: baseEnd ? baseEnd.leuchte.helligkeit : null,
      danachFlash: baseEnd ? baseEnd.leuchte.flash : null,
    },
    figur: {
      vorhanden: figur.vorhanden,
      segmente: figur.segmente ?? 0,
      dauerMs: figur.dauerMs ?? null,
      max: figur.max ?? 0,
      danachNicken: baseEnd ? baseEnd.figur.nicken : null,
      danachKopf: baseEnd ? baseEnd.figur.kopfReaktion : null,
      nickenMax: round(Math.max(...rows.map((s) => Math.abs(s.figur.nicken ?? 0)))),
      kopfMax: round(Math.max(...rows.map((s) => Math.abs(s.figur.kopfReaktion ?? 0)))),
    },
    reaktionen: reaktionen.size,
    letzteReaktion: rows[rows.length - 1]?.reaktion ?? null,
  };
}

async function fillQuickTask(page, title) {
  await page.waitForSelector(".quick__open", { timeout: 12000 });
  await page.locator(".quick__open").click();
  await page.waitForSelector(".quick__form", { timeout: 5000 });
  await page.locator('.quick__form input[name="title"]').fill(title);
  await page.locator('.quick__form select[name="areaId"]').selectOption("kueche");
  await page.locator('.quick__form input[name="points"]').fill("0");
  await page.locator('.quick__form select[name="rhythm"]').selectOption("daily");
}

async function waitTaskInDb(prisma, title) {
  for (let i = 0; i < 40; i += 1) {
    const task = await prisma.task.findFirst({ where: { title }, select: { id: true, title: true, areaId: true } });
    if (task) return task;
    await sleep(150);
  }
  return null;
}

const browser = await chromium.launch({ headless: true });
const prisma = new PrismaClient();
const suffix = Date.now();
const titleA = `${PREFIX} A ${suffix}`;
const titleB = `${PREFIX} B ${suffix}`;
const titleC = `${PREFIX} C ${suffix}`;
let tvCtx = null;
let phoneCtx = null;
let reducedCtx = null;

try {
  /* ---------- TV-Bühne 1920×1080 als Empfänger ---------- */
  tvCtx = await newContext(browser, { viewport: { width: 1920, height: 1080 }, storageState: TV_STATE });
  await tvCtx.page.goto(`${BASE}/tv/buehne?stage=haus3d`, { waitUntil: "domcontentloaded" });
  const tvReady = await waitTvReady(tvCtx.page);
  if (!tvReady) {
    fail("tv-bereit", "Küche oder Figur Nico nicht im Debug sichtbar");
  } else {
    report.baselineTv = { leuchte: tvReady.leuchte, figur: tvReady.figur };

    /* ---------- 5. Leerlauf ohne Aktion: Änderung 0 ---------- */
    const idle = await sample(tvCtx.page, 1400, 50);
    const idleRows = idle.filter((s) => s.leuchte && s.figur);
    const idleCheck = {
      proben: idleRows.length,
      lichtAenderung: round(Math.max(...idleRows.map((s) => s.leuchte.helligkeit)) - Math.min(...idleRows.map((s) => s.leuchte.helligkeit))),
      flashMax: round(Math.max(...idleRows.map((s) => s.leuchte.flash ?? 0))),
      nickenMax: round(Math.max(...idleRows.map((s) => Math.abs(s.figur.nicken ?? 0)))),
      kopfMax: round(Math.max(...idleRows.map((s) => Math.abs(s.figur.kopfReaktion ?? 0)))),
      reaktionIso: idleRows.every((s) => s.reaktion === null),
    };
    const idleOk = idleCheck.proben >= 10 && idleCheck.lichtAenderung === 0 && idleCheck.flashMax === 0 && idleCheck.nickenMax === 0 && idleCheck.kopfMax === 0 && idleCheck.reaktionIso;
    report.messungen.push({ fall: "leerlauf", ...idleCheck });
    if (idleOk) pass("leerlauf-ohne-aktion", idleCheck);
    else fail("leerlauf-ohne-aktion", idleCheck);

    /* ---------- 1. Aufgabe neu anlegen: Kopf dreht 1×, Licht 1× ---------- */
    phoneCtx = await newContext(browser);
    await phoneCtx.page.goto(`${BASE}/heute`, { waitUntil: "domcontentloaded" });
    await fillQuickTask(phoneCtx.page, titleA);
    const samplerA = sample(tvCtx.page, 4200, 28);
    await sleep(250);
    await phoneCtx.page.locator(".quick__submit").click();
    const shotTimer = sleep(650).then(() => tvCtx.page.screenshot({ path: `${OUT}/tv-reaktion-angelegt.png` }).catch(() => {}));
    const samplesA = await samplerA;
    await shotTimer;
    report.screenshots.push("tv-reaktion-angelegt.png");
    const taskA = await waitTaskInDb(prisma, titleA);
    const a = analyse(samplesA, "angelegt");
    report.messungen.push({ fall: "angelegt", ...a });
    const aOk =
      Boolean(taskA) &&
      a.reaktionen === 1 &&
      a.licht.vorhanden &&
      a.licht.segmente === 1 &&
      a.licht.maxFlash >= 0.2 &&
      a.licht.messing &&
      a.licht.dauerMs !== null &&
      a.licht.dauerMs <= 600 &&
      a.figur.vorhanden &&
      a.figur.segmente === 1 &&
      a.figur.dauerMs !== null &&
      a.figur.dauerMs <= 600 &&
      a.figur.kopfMax >= 0.05 &&
      a.figur.nickenMax === 0 &&
      Math.abs((a.licht.danachHelligkeit ?? -1) - a.basisHelligkeit) < 0.002 &&
      a.figur.danachKopf === 0;
    if (aOk) pass("angelegt-kopf-und-licht", { taskId: taskA?.id, ...a });
    else fail("angelegt-kopf-und-licht", { taskFound: Boolean(taskA), ...a });

    /* ---------- 3a. Zweite Aufgabe direkt hinterher anlegen ---------- */
    await phoneCtx.page.waitForSelector(".quick__open", { timeout: 12000 });
    await sleep(600);
    await fillQuickTask(phoneCtx.page, titleB);
    const samplerB = sample(tvCtx.page, 4200, 28);
    await sleep(250);
    await phoneCtx.page.locator(".quick__submit").click();
    const samplesB = await samplerB;
    const taskB = await waitTaskInDb(prisma, titleB);
    const b = analyse(samplesB, "angelegt");
    const bOk =
      Boolean(taskB) &&
      b.reaktionen === 1 &&
      b.licht.vorhanden &&
      b.licht.segmente === 1 &&
      b.figur.vorhanden &&
      b.figur.segmente === 1 &&
      b.figur.dauerMs !== null &&
      b.figur.dauerMs <= 600 &&
      b.figur.kopfMax >= 0.05 &&
      Math.abs((b.licht.danachHelligkeit ?? -1) - b.basisHelligkeit) < 0.002 &&
      b.figur.danachKopf === 0 &&
      b.figur.danachNicken === 0;
    report.messungen.push({ fall: "angelegt-zweimal", ...b });
    if (bOk) pass("zweimal-angelegt", { taskId: taskB?.id, ...b });
    else fail("zweimal-angelegt", { taskFound: Boolean(taskB), ...b });

    /* ---------- 2. Aufgabe auf /tag erledigt: Nicken 1×, Licht 1×, Ton ---------- */
    await phoneCtx.page.goto(`${BASE}/tag`, { waitUntil: "domcontentloaded" });
    const rowA = phoneCtx.page.locator(".tagrow", { hasText: titleA }).first();
    await rowA.waitFor({ timeout: 12000 });
    await rowA.click();
    await phoneCtx.page.evaluate(() => {
      if (Array.isArray(window.__hausAudioLog)) window.__hausAudioLog.splice(0, window.__hausAudioLog.length);
    });
    const doneBtn = phoneCtx.page.locator(".tagdone button").first();
    const samplerDoneA = sample(tvCtx.page, 4200, 28);
    await sleep(250);
    await doneBtn.click();
    const samplesDoneA = await samplerDoneA;
    await phoneCtx.page.waitForSelector(".moment-overlay[data-moment-open='true']", { timeout: 8000 }).catch(() => {});
    await sleep(400);
    const toneLog = await phoneCtx.page.evaluate(() => (Array.isArray(window.__hausAudioLog) ? window.__hausAudioLog.map((e) => e.ton) : []));
    const dA = analyse(samplesDoneA, "erledigt");
    const hasAufgabe = toneLog.includes("aufgabe");
    report.messungen.push({ fall: "erledigt", ...dA, toene: [...new Set(toneLog)] });
    const dAOk =
      dA.reaktionen === 1 &&
      dA.licht.vorhanden &&
      dA.licht.segmente === 1 &&
      dA.licht.maxFlash >= 0.2 &&
      dA.licht.messing &&
      dA.licht.dauerMs !== null &&
      dA.licht.dauerMs <= 600 &&
      dA.figur.vorhanden &&
      dA.figur.segmente === 1 &&
      dA.figur.dauerMs !== null &&
      dA.figur.dauerMs <= 600 &&
      dA.figur.nickenMax >= 0.05 &&
      dA.figur.kopfMax === 0 &&
      Math.abs((dA.licht.danachHelligkeit ?? -1) - dA.basisHelligkeit) < 0.002 &&
      dA.figur.danachNicken === 0 &&
      hasAufgabe;
    if (dAOk) pass("erledigt-nicken-licht-ton", { ...dA, toene: [...new Set(toneLog)] });
    else fail("erledigt-nicken-licht-ton", { hasAufgabe, toene: [...new Set(toneLog)], ...dA });

    /* ---------- 3b. Zweite Aufgabe direkt hinterher erledigen ---------- */
    await phoneCtx.page.keyboard.press("Escape");
    await sleep(700);
    const rowB = phoneCtx.page.locator(".tagrow", { hasText: titleB }).first();
    await rowB.waitFor({ timeout: 12000 });
    await rowB.click();
    const samplerDoneB = sample(tvCtx.page, 4200, 28);
    await sleep(250);
    await phoneCtx.page.locator(".tagdone button").first().click();
    const samplesDoneB = await samplerDoneB;
    const dB = analyse(samplesDoneB, "erledigt");
    const dBState = await snapshot(tvCtx.page);
    const dBAfter1s = await sleep(1000).then(() => snapshot(tvCtx.page));
    const dBVollstaendig = dB.figur.segmente === 1 && dB.licht.segmente === 1 && dB.licht.dauerMs <= 600 && dB.figur.dauerMs <= 600;
    const dBEnde = {
      nachReaktion: { helligkeit: round(dB.light?.danachHelligkeit ?? dB.licht.danachHelligkeit), flash: dBAfter1s.leuchte.flash, nicken: dBAfter1s.figur.nicken, kopf: dBAfter1s.figur.kopfReaktion, reaktionStatus: dBAfter1s.reaktion?.status },
      eineSekundeSpaeter: { helligkeit: dBAfter1s.leuchte.helligkeit, flash: dBAfter1s.leuchte.flash, nicken: dBAfter1s.figur.nicken, kopf: dBAfter1s.figur.kopfReaktion },
    };
    const dB1sOk =
      dB.reaktionen === 1 &&
      dBVollstaendig &&
      Math.abs(dBAfter1s.leuchte.helligkeit - dB.basisHelligkeit) < 0.002 &&
      dBAfter1s.leuchte.flash === 0 &&
      dBAfter1s.figur.nicken === 0 &&
      dBAfter1s.figur.kopfReaktion === 0;
    report.messungen.push({ fall: "erledigt-zweimal", ...dB, eineSekundeSpaeter: dBEnde.eineSekundeSpaeter });
    if (dB1sOk) pass("zweimal-erledigt", { ...dB, eineSekundeSpaeter: dBEnde.eineSekundeSpaeter, reaktionGesamt: dBAfter1s.reaktion?.anzahl });
    else fail("zweimal-erledigt", { ...dB, ende: dBEnde, eineSekundeSpaeter: dBEnde.eineSekundeSpaeter });
    await phoneCtx.page.keyboard.press("Escape").catch(() => {});

    /* ---------- 6. TV-Bühne 1920×1080: kein Scrollen ---------- */
    const overflow = await tvCtx.page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      sh: document.documentElement.scrollHeight,
      iw: window.innerWidth,
      ih: window.innerHeight,
    }));
    await tvCtx.page.screenshot({ path: `${OUT}/tv-buehne-1920x1080.png` });
    report.screenshots.push("tv-buehne-1920x1080.png");
    const tvOk = overflow.sw <= overflow.iw + 2 && overflow.sh <= overflow.ih + 2 && dA.licht.maxFlash >= 0.2 && dB.licht.maxFlash >= 0.2;
    report.messungen.push({ fall: "tv-buehne", overflow, reaktionSichtbar: dA.licht.maxFlash >= 0.2 });
    if (tvOk) pass("tv-buehne-1920x1080", { overflow, reaktionSichtbar: true });
    else fail("tv-buehne-1920x1080", { overflow, reaktionSichtbar: dA.licht.maxFlash >= 0.2 });

    // TV und Handy schließen, damit die fps-Messung allein auf der Handy-Seite läuft.
    await tvCtx.ctx.close().catch(() => {});
    tvCtx = null;
    await phoneCtx.ctx.close().catch(() => {});
    phoneCtx = null;

    /* ---------- 4. prefers-reduced-motion: Figur 0,0000, Licht 1× ---------- */
    reducedCtx = await newContext(browser, { viewport: { width: 1920, height: 1080 }, storageState: TV_STATE, reducedMotion: "reduce" });
    await reducedCtx.page.goto(`${BASE}/tv/buehne?stage=haus3d`, { waitUntil: "domcontentloaded" });
    const redReady = await waitTvReady(reducedCtx.page);
    if (!redReady) {
      fail("reduziert-bereit", "Küche oder Figur Nico nicht sichtbar");
    } else {
      const phone2 = await newContext(browser);
      try {
        await phone2.page.goto(`${BASE}/heute`, { waitUntil: "domcontentloaded" });
        await fillQuickTask(phone2.page, titleC);
        const samplerRed = sample(reducedCtx.page, 4200, 28);
        await sleep(250);
        await phone2.page.locator(".quick__submit").click();
        const samplesRed = await samplerRed;
        const taskC = await waitTaskInDb(prisma, titleC);
        const red = analyse(samplesRed, "angelegt");
        const maxFigurAbweichung = Math.max(0, ...samplesRed.filter((s) => s.figur).map((s) => Math.max(Math.abs(s.figur.nicken ?? 0), Math.abs(s.figur.kopfReaktion ?? 0))));
        const redOk =
          Boolean(taskC) &&
          red.reaktionen === 1 &&
          red.licht.vorhanden &&
          red.licht.segmente === 1 &&
          red.licht.maxFlash >= 0.2 &&
          red.licht.dauerMs <= 600 &&
          maxFigurAbweichung === 0 &&
          red.figur.nickenMax === 0 &&
          red.figur.kopfMax === 0;
        const detail = {
          taskId: taskC?.id,
          maxFigurAbweichung: round(maxFigurAbweichung, 4),
          licht: red.licht,
          figur: red.figur,
          reaktion: red.letzteReaktion,
          proben: red.proben,
        };
        report.messungen.push({ fall: "reduziert", ...detail });
        if (redOk) pass("reduziert-figur-still-licht-einmal", detail);
        else fail("reduziert-figur-still-licht-einmal", detail);
      } finally {
        await phone2.ctx.close().catch(() => {});
        await reducedCtx.ctx.close().catch(() => {});
        reducedCtx = null;
      }
    }
  }

  /* ---------- 5b. Handy-Viewport /haus/3d: >= 30 fps im Leerlauf ---------- */
  const fpsCtx = await newContext(browser);
  try {
    await fpsCtx.page.goto(`${BASE}/haus/3d`, { waitUntil: "domcontentloaded" });
    await fpsCtx.page.waitForSelector(".h3d-canvas-wrap[data-haus-licht]", { timeout: 15000 });
    await waitTvReady(fpsCtx.page, 15000);
    await sleep(500);
    const fpsRuns = [];
    for (let i = 0; i < 3; i += 1) {
      fpsRuns.push(
        await fpsCtx.page.evaluate(
          () =>
            new Promise((resolve) => {
              const times = [];
              let last = performance.now();
              const start = last;
              const tick = (now) => {
                times.push(now - last);
                last = now;
                if (now - start < 1800) requestAnimationFrame(tick);
                else {
                  const sorted = times.slice(1).sort((a, b) => a - b);
                  const avg = sorted.reduce((a, b) => a + b, 0) / Math.max(1, sorted.length);
                  resolve({ frames: sorted.length, fps: +(1000 / avg).toFixed(1), medianMs: +sorted[Math.floor(sorted.length / 2)].toFixed(2) });
                }
              };
              requestAnimationFrame(tick);
            }),
        ),
      );
      await sleep(250);
    }
    const fpsMedian = median(fpsRuns.map((r) => r.fps));
    const fpsOk = fpsMedian >= 30;
    const detail = { handyFpsMedian: fpsMedian, proben: fpsRuns, viewport: "390x844", ok: fpsOk };
    report.messungen.push({ fall: "fps-handy", ...detail });
    if (fpsOk) pass("fps-handy-30", detail);
    else fail("fps-handy-30", detail);
    await fpsCtx.page.screenshot({ path: `${OUT}/haus3d-handy.png` });
    report.screenshots.push("haus3d-handy.png");
  } finally {
    await fpsCtx.ctx.close().catch(() => {});
  }
} catch (error) {
  fail("ablauf", String(error).slice(0, 600));
} finally {
  await tvCtx?.ctx.close().catch(() => {});
  await phoneCtx?.ctx.close().catch(() => {});
  await reducedCtx?.ctx.close().catch(() => {});
  try {
    const leftovers = await prisma.task.findMany({ where: { title: { startsWith: PREFIX } }, select: { id: true, title: true } });
    if (leftovers.length > 0) {
      await prisma.task.deleteMany({ where: { id: { in: leftovers.map((t) => t.id) } } });
    }
    report.cleanup = { entfernteTestAufgaben: leftovers.map((t) => t.title) };
  } catch (error) {
    report.cleanup = { error: String(error).slice(0, 200) };
  }
  await prisma.$disconnect();
  await browser.close();
}

report.ok = report.failures.length === 0;
fs.writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
console.log(`RUNDE 55: ${report.ok ? "OK" : "FEHLER"} (${Object.keys(report.faelle).length} Fälle, ${report.failures.length} Fehler)`);
process.exit(report.ok ? 0 : 1);
