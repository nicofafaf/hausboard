#!/usr/bin/env node
/**
 * TV-Bühne ohne Ruckeln: Übergänge und Datenwechsel der W2-Dia-Show (/tv, 1280×720).
 *
 * Gemessen wird:
 *  1. Zwei Folienwechsel (Wer hat was → Was kommt → Heute im Haus): Bildrate
 *     per requestAnimationFrame über die 600-ms-Überblendung, Ziel 60 fps
 *     (Median-Bildabstand ≤ 17 ms, p95 ≤ 34 ms, längstes Bild ≤ 50 ms).
 *     Kopf (84 px), Bühne, Leiste (88 px) und die drei Ziele bleiben an
 *     derselben Stelle – kein Layout-Sprung, kein Scrollen.
 *  2. Zwei Datenwechsel hintereinander: Aufgabe A wird überfällig (Zeile in
 *     Gelb), danach zusätzlich Aufgabe B (zweite gelbe Zeile). Vorher/Nachher
 *     werden die Rechtecke von Kopf, Bühne, Leiste und Zielen verglichen
 *     (gleiche Position und Höhe ≤ 1 px), die Zahl der überfälligen Zeilen
 *     steigt um 1 und um 1, beide Zeilen stehen in Gelb #e8c34a und innerhalb
 *     der Bühne.
 *
 * Testdaten werden in der Prüf-Datenbank angelegt und danach wieder entfernt
 * (bestehende Zeilen werden wiederhergestellt).
 *
 * Aufruf: node scripts/tv-buehne-stabil-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "tv-buehne-stabil");
fs.mkdirSync(OUT, { recursive: true });

const results = [];
const failures = [];
const metrics = {};

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(fn, timeoutMs = 8000, stepMs = 100) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return true;
    await sleep(stepMs);
  }
  return false;
}

// --- Datum wie die App (Europe/Berlin) --------------------------------------

const teile = Object.fromEntries(
  new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit" })
    .formatToParts(new Date())
    .map((p) => [p.type, p.value]),
);
const DAY = `${teile.year}-${teile.month}-${teile.day}`;

function addDays(dayKey, delta) {
  const [y, m, d] = dayKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + delta);
  return dt.toISOString().slice(0, 10);
}

function weekKeyOf(dayKey) {
  const [y, m, d] = dayKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = (dt.getUTCDay() + 6) % 7;
  dt.setUTCDate(dt.getUTCDate() - dayNum + 3);
  const isoYear = dt.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(isoYear, 0, 4));
  const fDay = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - fDay + 3);
  const week = 1 + Math.round((dt - firstThursday) / (7 * 86400000));
  return `${isoYear}-W${String(week).padStart(2, "0")}`;
}

const kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const TV_STATE = kit.states.TV_STATE;
const prisma = new PrismaClient({ datasourceUrl: kit.env.DATABASE_URL });

// --- Testdaten: zwei Aufgaben überfällig machen und wieder aufräumen --------

const gesichert = [];
const eingefuegt = [];
const umgestellt = [];
let daten = null;

async function backlogVorbereiten() {
  const selina =
    (await prisma.person.findFirst({ where: { role: "ADMIN", name: "Selina" } })) ??
    (await prisma.person.findFirst({ where: { role: "ADMIN" }, orderBy: { rotationOrder: "asc" } }));
  if (!selina) throw new Error("Keine ADMIN-Person für die Testdaten gefunden");
  const alle = await prisma.task.findMany({
    where: { archivedAt: null, deletedAt: null, scope: "SHARED" },
    include: { area: true },
    orderBy: { sortOrder: "asc" },
  });
  const sichtbar = alle.filter((t) => t.area.type === "SHARED");
  const a =
    sichtbar.find((t) => t.rhythm === "weekly_rotation" && t.title.length <= 34) ??
    sichtbar.find((t) => t.rhythm === "weekly_rotation");
  if (!a) throw new Error("Keine Wochenrotations-Aufgabe für die Testdaten gefunden");
  const b =
    sichtbar.find((t) => t.rhythm === "every_4_weeks" && t.areaId !== a.areaId) ??
    sichtbar.find((t) => t.rhythm === "every_4_weeks" && t.id !== a.id);
  if (!b) throw new Error("Keine 4-Wochen-Aufgabe für die Testdaten gefunden");
  daten = { a, b, selina };
}

/** Macht genau eine Aufgabe überfällig (alte Erledigung bei Selina) und liefert ihren Titel. */
async function ueberfaelligMachen(task, daysAgo) {
  umgestellt.push({ id: task.id, assigneeId: task.assigneeId });
  await prisma.task.update({ where: { id: task.id }, data: { assigneeId: daten.selina.id } });
  const alt = await prisma.taskCompletion.findMany({ where: { taskId: task.id } });
  gesichert.push(...alt);
  await prisma.taskCompletion.deleteMany({ where: { taskId: task.id } });
  const completedOn = addDays(DAY, -daysAgo);
  const neu = await prisma.taskCompletion.create({
    data: {
      taskId: task.id,
      personId: daten.selina.id,
      completedOn,
      weekKey: weekKeyOf(completedOn),
      occurrenceKey: completedOn,
      points: 1,
      source: "NORMAL",
      status: "CONFIRMED",
    },
  });
  eingefuegt.push(neu.id);
  return task.title;
}

async function backlogEntfernen() {
  if (eingefuegt.length) await prisma.taskCompletion.deleteMany({ where: { id: { in: eingefuegt } } });
  eingefuegt.length = 0;
  for (const c of gesichert) await prisma.taskCompletion.create({ data: c }).catch(() => undefined);
  gesichert.length = 0;
  for (const u of umgestellt) {
    await prisma.task.update({ where: { id: u.id }, data: { assigneeId: u.assigneeId } }).catch(() => undefined);
  }
  umgestellt.length = 0;
}

async function messe(page) {
  return page.evaluate(() => {
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        x: Math.round(r.x * 10) / 10,
        y: Math.round(r.y * 10) / 10,
        w: Math.round(r.width * 10) / 10,
        h: Math.round(r.height * 10) / 10,
        b: Math.round(r.bottom * 10) / 10,
        r: Math.round(r.right * 10) / 10,
      };
    };
    const root = document.querySelector("[data-tvh-root]");
    const overdueRows = [...document.querySelectorAll(".tvd__task.is-overdue")].map((el) => {
      const titel = el.querySelector(".tvd__task-titel");
      return {
        id: el.getAttribute("data-tvh-task"),
        text: (el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 80),
        titel: (titel?.textContent ?? "").trim(),
        color: titel ? getComputedStyle(titel).color : null,
        rect: rect(el),
      };
    });
    return {
      view: root?.getAttribute("data-tvh-view") ?? null,
      index: Number(root?.getAttribute("data-tvh-view-index") ?? "-1"),
      head: rect(document.querySelector(".tvd__kopf")),
      buehne: rect(document.querySelector(".tvd__buehne")),
      leiste: rect(document.querySelector(".tvd__leiste")),
      ziele: [...document.querySelectorAll("[data-tvh-navid]")].map((el) => rect(el)),
      fokus: document.activeElement?.getAttribute?.("data-tvh-navid") ?? null,
      overdueRows,
      werRows: document.querySelectorAll('[data-tvh-folie="wer-was"] [data-tvh-task]').length,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      innerW: innerWidth,
      innerH: innerHeight,
    };
  });
}

const nah = (a, b, tol = 1) => a !== null && b !== null && Math.abs(a - b) <= tol;
const zahl = (a) => Math.round(a * 10) / 10;

function framewerte(roh) {
  const sortiert = [...roh].sort((a, b) => a - b);
  const summe = roh.reduce((s, x) => s + x, 0);
  const median = sortiert.length ? sortiert[Math.floor(sortiert.length / 2)] : 0;
  const p95 = sortiert.length ? sortiert[Math.floor(sortiert.length * 0.95)] : 0;
  const max = sortiert.length ? sortiert[sortiert.length - 1] : 0;
  const fps = summe > 0 ? (roh.length / summe) * 1000 : 0;
  return {
    bilder: roh.length,
    dauerMs: Math.round(summe),
    fps: Math.round(fps * 10) / 10,
    medianMs: Math.round(median * 10) / 10,
    p95Ms: Math.round(p95 * 10) / 10,
    maxMs: Math.round(max * 10) / 10,
    ueber25: roh.filter((x) => x > 25).length,
    ueber50: roh.filter((x) => x > 50).length,
  };
}

async function uebergangMessen(page, vonIndex) {
  // Kurz vor dem 12-s-Wechsel die Bildabstände sammeln und die Überblendung mitnehmen.
  await sleep(10_000);
  await page.evaluate(() => {
    window.__frames = [];
    window.__sampling = true;
    let last = performance.now();
    const tick = (t) => {
      window.__frames.push(t - last);
      last = t;
      if (window.__sampling) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  await page.waitForFunction(
    (i) => Number(document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view-index") ?? "-1") !== i,
    vonIndex,
    { timeout: 4000 },
  );
  await sleep(900);
  const frames = await page.evaluate(() => {
    window.__sampling = false;
    return window.__frames.slice(1);
  });
  return frames;
}

let browser;
try {
  await backlogVorbereiten();
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: TV_STATE, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

  const oeffneTv = async () => {
    await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForSelector("[data-tvh-root]", { timeout: 30000 });
    await page
      .waitForFunction(() => (document.querySelector(".tvd__uhr")?.textContent ?? "").trim().length >= 4, null, { timeout: 8000 })
      .catch(() => undefined);
    await page.evaluate(() => document.fonts?.ready?.catch?.(() => undefined));
    await page.waitForTimeout(500);
  };

  // ============ 1. Zwei Folienwechsel: fps + kein Sprung =====================
  await oeffneTv();
  const ausgang = await messe(page);
  metrics.ausgang = ausgang;

  const frames1 = await uebergangMessen(page, ausgang.index);
  const nachEins = await messe(page);
  await page.screenshot({ path: path.join(OUT, `wechsel-1-${nachEins.view}-1280x720.png`) });
  const frames2 = await uebergangMessen(page, nachEins.index);
  const nachZwei = await messe(page);
  await page.screenshot({ path: path.join(OUT, `wechsel-2-${nachZwei.view}-1280x720.png`) });

  const fpsWerte = {
    uebergang1: { nach: nachEins.view, ...framewerte(frames1) },
    uebergang2: { nach: nachZwei.view, ...framewerte(frames2) },
    gesamt: framewerte([...frames1, ...frames2]),
  };
  metrics.wechselFps = fpsWerte;

  const sprung = [];
  const alleAnsichten = [ausgang, nachEins, nachZwei];
  for (const m of alleAnsichten) {
    if (!nah(m.head?.h, 84) || !nah(m.head?.y, 0)) sprung.push({ view: m.view, teil: "kopf", y: m.head?.y, h: m.head?.h });
    if (!nah(m.buehne?.y, ausgang.buehne?.y) || !nah(m.buehne?.h, ausgang.buehne?.h)) {
      sprung.push({ view: m.view, teil: "buehne", y: m.buehne?.y, h: m.buehne?.h });
    }
    if (!nah(m.leiste?.y, ausgang.leiste?.y) || !nah(m.leiste?.h, 88) || !nah(m.leiste?.b, 720)) {
      sprung.push({ view: m.view, teil: "leiste", y: m.leiste?.y, h: m.leiste?.h, b: m.leiste?.b });
    }
    if (m.ziele.length !== 3) sprung.push({ view: m.view, teil: "ziele-anzahl", n: m.ziele.length });
    else if (m.ziele.some((z, i) => !nah(z.x, ausgang.ziele[i]?.x) || !nah(z.y, ausgang.ziele[i]?.y) || !nah(z.w, ausgang.ziele[i]?.w) || !nah(z.h, ausgang.ziele[i]?.h))) {
      sprung.push({ view: m.view, teil: "ziele", ziele: m.ziele });
    }
    if (m.scrollH > m.innerH || m.scrollW > m.innerW) sprung.push({ view: m.view, teil: "scroll", scrollW: m.scrollW, scrollH: m.scrollH });
  }
  metrics.wechselSprung = sprung;
  metrics.wechselAnsichten = alleAnsichten.map((m) => ({
    view: m.view,
    head: m.head,
    buehne: m.buehne,
    leiste: m.leiste,
    ziele: m.ziele,
    fokus: m.fokus,
    scroll: m.scrollH <= m.innerH && m.scrollW <= m.innerW,
  }));

  check(
    "Wenn die Dia-Show am TV (/tv, 1280×720) zwei Folien wechselt (Wer hat was → Was kommt → Heute im Haus), dann laufen die 600-ms-Überblendungen mit 60 fps (Median-Bildabstand ≤ 17 ms, p95 ≤ 34 ms, längstes Bild ≤ 50 ms).",
    fpsWerte.gesamt.bilder >= 45 &&
      fpsWerte.gesamt.fps >= 55 &&
      fpsWerte.gesamt.medianMs <= 17 &&
      fpsWerte.gesamt.p95Ms <= 34 &&
      fpsWerte.gesamt.maxMs <= 50 &&
      fpsWerte.uebergang1.maxMs <= 50 &&
      fpsWerte.uebergang2.maxMs <= 50,
    fpsWerte,
  );
  check(
    "Wenn die Folien wechseln, dann springt nichts: Kopf bleibt 84 px an derselben Stelle, Bühne und Leiste (88 px) stehen fest, die drei Ziele behalten Position und Größe, und keine Folie scrollt.",
    sprung.length === 0 &&
      alleAnsichten.every((m) => m.head?.h === 84 && m.head?.y === 0 && m.leiste?.h === 88 && m.leiste?.b === 720) &&
      nachEins.view === "was-kommt" &&
      nachZwei.view === "heute-im-haus",
    { sprung, ansichten: metrics.wechselAnsichten },
  );

  // ============ 2. Zwei Datenwechsel hintereinander ===========================
  await oeffneTv();
  const m0 = await messe(page);
  await page.screenshot({ path: path.join(OUT, "datenwechsel-0-vorher-1280x720.png") });
  const basisZahl = m0.overdueRows.length;

  const titelA = await ueberfaelligMachen(daten.a, 40);
  await oeffneTv();
  const m1 = await messe(page);
  await page.screenshot({ path: path.join(OUT, "datenwechsel-1-gelb-1280x720.png") });

  const titelB = await ueberfaelligMachen(daten.b, 47);
  await oeffneTv();
  const m2 = await messe(page);
  await page.screenshot({ path: path.join(OUT, "datenwechsel-2-zwei-gelb-1280x720.png") });

  metrics.datenwechsel = {
    titelA,
    titelB,
    basisZahl,
    m0: { head: m0.head, buehne: m0.buehne, leiste: m0.leiste, ziele: m0.ziele, overdue: m0.overdueRows.length },
    m1: { overdue: m1.overdueRows.map((r) => ({ titel: r.titel, color: r.color, rect: r.rect })), werRows: m1.werRows },
    m2: { overdue: m2.overdueRows.map((r) => ({ titel: r.titel, color: r.color, rect: r.rect })), werRows: m2.werRows },
  };

  const gelb = "rgb(232, 195, 74)";
  const [rA1, rB2] = [m1.overdueRows.find((r) => r.titel === titelA) ?? null, m2.overdueRows.find((r) => r.titel === titelB) ?? null];
  const rA2 = m2.overdueRows.find((r) => r.titel === titelA) ?? null;
  const inBuehne = (m, r) =>
    !r || !m.buehne ? false : r.rect.y >= m.buehne.y - 0.5 && r.rect.b <= m.buehne.b + 0.5 && r.rect.x >= 0 && r.rect.r <= 1280;
  const datenOk =
    // Kopf, Bühne, Leiste und Ziele: gleiche Position und Höhe vor/nach beiden Wechseln.
    [m0, m1, m2].every(
      (m) =>
        m.head?.h === 84 &&
        nah(m.head?.y, m0.head?.y) &&
        nah(m.buehne?.y, m0.buehne?.y) &&
        nah(m.buehne?.h, m0.buehne?.h) &&
        nah(m.leiste?.y, m0.leiste?.y) &&
        m.leiste?.h === 88 &&
        m.ziele.length === 3 &&
        m.ziele.every((z, i) => nah(z.x, m0.ziele[i]?.x) && nah(z.y, m0.ziele[i]?.y) && nah(z.w, m0.ziele[i]?.w) && nah(z.h, m0.ziele[i]?.h)),
    ) &&
    // Vorher keine neue gelbe Zeile; nach Wechsel 1 eine, nach Wechsel 2 zwei.
    m1.overdueRows.length === basisZahl + 1 &&
    m2.overdueRows.length === basisZahl + 2 &&
    rA1 !== null &&
    rA1.color === gelb &&
    rB2 !== null &&
    rB2.color === gelb &&
    rA2 !== null &&
    rA2.color === gelb &&
    inBuehne(m1, rA1) &&
    inBuehne(m2, rB2) &&
    inBuehne(m2, rA2) &&
    [m0, m1, m2].every((m) => m.scrollH <= m.innerH && m.scrollW <= m.innerW && m.view === "wer-was" && m.fokus === "heute");

  check(
    "Wenn nacheinander zwei Aufgaben überfällig werden (A → eine gelbe Zeile, danach B → zwei gelbe Zeilen), dann erscheinen beide in Gelb #e8c34a innerhalb der Bühne, und Kopf (84 px), Bühne, Leiste (88 px) und die drei Ziele bleiben an derselben Position und Größe (≤ 1 px), ohne Scrollen.",
    datenOk,
    metrics.datenwechsel,
  );

  check("TV-Bühne stabil: keine Seitenfehler.", errors.length === 0, { errors });
  await ctx.close();
} catch (error) {
  check("Wenn die Prüfung durchläuft, dann endet sie ohne unerwarteten Fehler.", false, {
    error: String(error?.stack ?? error).slice(0, 700),
  });
} finally {
  await backlogEntfernen().catch(() => undefined);
  if (browser) await browser.close().catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
  await kit.cleanup().catch(() => undefined);
}

const report = {
  ok: failures.length === 0,
  checkedAt: new Date().toISOString(),
  base: BASE,
  counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
  metrics,
  failures,
  results,
};
fs.mkdirSync("tmp", { recursive: true });
fs.writeFileSync("tmp/tv-buehne-stabil-check.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures.map((f) => f.sentence), null, 2));
  process.exit(1);
}
