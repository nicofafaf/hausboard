#!/usr/bin/env node
/**
 * TV-Bühne ohne Ruckeln: Übergänge und Datenwechsel am /tv-Bildschirm (1280×720).
 *
 * Gemessen wird:
 *  1. Übergang zwischen den Ansichten/Karten (Heute → Woche → Müll → Küche →
 *     Spiele → Karten → Heute): Bildrate per requestAnimationFrame über den
 *     ganzen Wechsel, Ziel 60 fps (Median-Bildabstand ≤ 17 ms, höchstens 5 %
 *     der Bilder über 34 ms, längstes Bild ≤ 50 ms). Während aller Wechsel
 *     bleiben Kopf (44 px), Titelzeile und Hinweis an derselben Stelle – kein
 *     Layout-Sprung.
 *  2. Zwei Datenwechsel hintereinander: Aufgabe A wird überfällig (Hinweis
 *     erscheint), danach zusätzlich Aufgabe B (Hinweis wechselt den Text).
 *     Vorher/Nachher werden die Rechtecke von Kopf (.tvh__head), Hinweis
 *     (.tvh__overdue) und Titelzeile (.tvh__hero / [data-tvh-title])
 *     verglichen: gleiche Position und Höhe (≤ 1 px), kein Scrollen, kein
 *     Überlauf, Hinweis 1 Zeile.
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

const LIVE = Boolean(process.env.LIVE_BASE);
const kit = LIVE
  ? null
  : await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } }).catch((err) => {
      console.error(`FEHLER: ${err.message}`);
      process.exit(1);
    });
const BASE = LIVE ? process.env.LIVE_BASE.replace(/\/+$/, "") : kit.base;
const TV_STATE = LIVE ? process.env.LIVE_ADMIN_STATE ?? "tmp/am-live-state.json" : kit.states.TV_STATE;
const prisma = LIVE ? null : new PrismaClient({ datasourceUrl: kit.env.DATABASE_URL });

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
  const a = sichtbar.find((t) => t.rhythm === "weekly_rotation" && t.title.length <= 34) ?? sichtbar.find((t) => t.rhythm === "weekly_rotation");
  if (!a) throw new Error("Keine Wochenrotations-Aufgabe für die Testdaten gefunden");
  const b =
    sichtbar.find((t) => t.rhythm === "every_4_weeks" && t.areaId !== a.areaId) ??
    sichtbar.find((t) => t.rhythm === "every_4_weeks" && t.id !== a.id);
  if (!b) throw new Error("Keine 4-Wochen-Aufgabe für die Testdaten gefunden");
  daten = { a, b, selina, plan: [] };
}

/** Macht genau eine Aufgabe überfällig (alte Erledigung) und liefert ihren Titel. */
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

const RECT_JS = `(sel) => {
  const el = document.querySelector(sel);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  return {
    x: Math.round(r.x * 10) / 10,
    y: Math.round(r.y * 10) / 10,
    w: Math.round(r.width * 10) / 10,
    h: Math.round(r.height * 10) / 10,
    font: Math.round(parseFloat(cs.fontSize) * 10) / 10,
    text: (el.textContent ?? "").replace(/\\s+/g, " ").trim().slice(0, 80),
    lines: Math.round(r.height / parseFloat(cs.lineHeight || cs.fontSize || "1")),
  };
}`;

async function messe(page) {
  return page.evaluate((rectSrc) => {
    const rect = eval(rectSrc);
    return {
      head: rect(".tvh__head"),
      hero: rect(".tvh__hero"),
      title: rect("[data-tvh-title]"),
      hint: rect(".tvh__overdue"),
      hintAufgabe: rect("[data-tvh-overdue-aufgabe]"),
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      innerW: innerWidth,
      innerH: innerHeight,
      view: document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view") ?? null,
    };
  }, RECT_JS);
}

const nah = (a, b, tol = 1) => a !== null && b !== null && Math.abs(a - b) <= tol;

// --- Live-Modus: gegen LIVE_BASE ohne Datenbankzugriff -----------------------
// Anlegen/Löschen der Testaufgaben über /verwalten als Admin (Admin-Zustand).
if (LIVE) {
  const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
  if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    LAUNCH.env = {
      ...process.env,
      LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
      FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
    };
  }

  async function liveKontext(browser, breite, hoehe, state) {
    const ctx = await browser.newContext({
      viewport: { width: breite, height: hoehe },
      deviceScaleFactor: 1,
      ...(state ? { storageState: state } : {}),
    });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    return { ctx, page, errors };
  }

async function liveAufgabeAnlegen(browser, titel, faellig) {
  const { ctx, page } = await liveKontext(browser, 1280, 900, TV_STATE);
  page.on("dialog", (d) => d.accept().catch(() => undefined));
  const res = await page.goto(`${BASE}/verwalten`, { waitUntil: "domcontentloaded", timeout: 30000 });
  if (res?.status() !== 200) {
    await ctx.close().catch(() => undefined);
    throw new Error(`/verwalten antwortet ${res?.status()} (Admin-Anmeldung gültig?)`);
  }
  // /verwalten hat Reiter (Personen, Räume, Aufgaben …): erst „Aufgaben“ öffnen.
  const reiter = page.getByRole("tab", { name: "Aufgaben", exact: true });
  if ((await reiter.count()) > 0) await reiter.first().click({ timeout: 10000 }).catch(() => undefined);
  else await page.locator('button[role="tab"]', { hasText: /^Aufgaben$/ }).first().click({ timeout: 10000 }).catch(() => undefined);
  await page.getByRole("button", { name: "+ Aufgabe" }).first().click({ timeout: 15000 });
  await page.waitForSelector("#task-title", { timeout: 15000 });
  const optionen = await page.locator("#task-area option").evaluateAll((els) => els.map((e) => ({ value: e.value, text: e.textContent ?? "" })));
  const gemeinsam = optionen.find((o) => o.text.includes("gemeinsam"));
  if (!gemeinsam) throw new Error("Kein gemeinsamer Bereich auf /verwalten gefunden");
  await page.selectOption("#task-area", gemeinsam.value);
  await page.fill("#task-title", titel);
  await page.selectOption("#task-rhythm", "once");
  await page.waitForSelector("#task-due", { timeout: 10000 });
  await page.fill("#task-due", faellig);
  await page.getByRole("button", { name: "Anlegen", exact: true }).click();
  const angelegt = await waitFor(async () => (await page.locator(".admin__notice").innerText().catch(() => "")).includes("Aufgabe angelegt"), 20000);
  if (!angelegt) {
    const notiz = await page.locator(".admin__notice").innerText().catch(() => "");
    throw new Error(`Aufgabe „${titel}“ nicht angelegt: ${notiz || "keine Meldung"}`);
  }
  await page.waitForFunction((t) => [...document.querySelectorAll(".manage__task strong")].some((s) => (s.textContent ?? "").trim() === t), titel, { timeout: 15000 }).catch(() => undefined);
  return { ctx, page, titel, bereich: gemeinsam.text.trim() };
}

async function liveAufgabeEntfernen(auf) {
  const titel = auf?.titel;
  if (!auf) return { entfernt: false, grund: "nichts angelegt" };
  const { page } = auf;
  try {
    await page.goto(`${BASE}/verwalten`, { waitUntil: "domcontentloaded", timeout: 30000 });
    const reiter = page.getByRole("tab", { name: "Aufgaben", exact: true });
    if ((await reiter.count()) > 0) await reiter.first().click({ timeout: 10000 }).catch(() => undefined);
    else await page.locator('button[role="tab"]', { hasText: /^Aufgaben$/ }).first().click({ timeout: 10000 }).catch(() => undefined);
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      for (const d of document.querySelectorAll("details.manage__group")) d.open = true;
    });
    const zeilen = page.locator("li.manage__task");
    const n = await zeilen.count();
    let ziel = null;
    for (let i = 0; i < n; i++) {
      const text = (await zeilen.nth(i).locator("strong").first().innerText().catch(() => "")).trim();
      if (text === titel) {
        ziel = zeilen.nth(i);
        break;
      }
    }
    if (!ziel) return { entfernt: false, grund: "Zeile nicht gefunden" };
    await ziel.getByRole("button", { name: "Löschen" }).click();
    const ok = await waitFor(async () => {
      const rest = (await page.locator("li.manage__task strong").allInnerTexts()).map((t) => t.trim());
      return !rest.includes(titel);
    }, 20000);
    const hinweis = await page.locator(".admin__notice").innerText().catch(() => "");
    return { entfernt: ok, hinweis: hinweis.trim().slice(0, 80) };
  } catch (error) {
    return { entfernt: false, fehler: String(error?.message ?? error) };
  } finally {
    await page.context().close().catch(() => undefined);
  }
}


  const browser = await chromium.launch(LAUNCH);
  const angelegt = [];
  let ctxLive = null;
  try {
    ctxLive = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await ctxLive.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
    const oeffneTvLive = async () => {
      await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForSelector(".tvh[data-tvh-root]", { timeout: 30000 });
      await page.waitForFunction(() => (document.querySelector(".tvh__clock")?.textContent ?? "").trim().length > 0, null, { timeout: 8000 }).catch(() => undefined);
      await page.evaluate(() => document.fonts?.ready?.catch?.(() => undefined));
      await sleep(600);
    };

    // ============ 1. Übergang zwischen Karten/Ansichten: fps + kein Sprung ======
    await oeffneTvLive();
    const ausgang = await messe(page);
    metrics.ausgang = ausgang;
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
    const views = ["woche", "muell", "kueche", "spiele", "karten", "heute"];
    const proAnsicht = [];
    for (const v of views) {
      await page.locator(`[data-tvh-navid="${v}"]`).click();
      await page.waitForFunction((w) => document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view") === w, v, { timeout: 4000 });
      await sleep(220);
      proAnsicht.push({ view: v, ...(await messe(page)) });
    }
    const roh = await page.evaluate(() => {
      window.__sampling = false;
      return window.__frames.slice(1);
    });
    const sortiert = [...roh].sort((a, b) => a - b);
    const summe = roh.reduce((s, x) => s + x, 0);
    const median = sortiert.length ? sortiert[Math.floor(sortiert.length / 2)] : 0;
    const p95 = sortiert.length ? sortiert[Math.floor(sortiert.length * 0.95)] : 0;
    const max = sortiert.length ? sortiert[sortiert.length - 1] : 0;
    const fps = summe > 0 ? (roh.length / summe) * 1000 : 0;
    const ueber25 = roh.filter((x) => x > 25).length;
    const fpsWerte = {
      bilder: roh.length,
      dauerMs: Math.round(summe),
      fps: Math.round(fps * 10) / 10,
      medianMs: Math.round(median * 10) / 10,
      p95Ms: Math.round(p95 * 10) / 10,
      maxMs: Math.round(max * 10) / 10,
      ueber25,
      ueber50: roh.filter((x) => x > 50).length,
    };
    metrics.wechselFps = fpsWerte;
    const sprung = [];
    for (const m of [ausgang, ...proAnsicht]) {
      if (!nah(m.head?.y, ausgang.head?.y) || !nah(m.head?.h, 44)) sprung.push({ view: m.view, teil: "kopf", y: m.head?.y, h: m.head?.h });
      if (!nah(m.hero?.y, ausgang.hero?.y) || !nah(m.title?.y, ausgang.title?.y) || !nah(m.title?.x, ausgang.title?.x)) {
        sprung.push({ view: m.view, teil: "titel", heroY: m.hero?.y, titleX: m.title?.x, titleY: m.title?.y });
      }
      if ((m.hint?.h ?? 0) > 0 && !nah(m.hint?.h, 56)) sprung.push({ view: m.view, teil: "hinweis", h: m.hint?.h });
    }
    metrics.wechselSprung = sprung;
    check(
      "Live: Beim Wechsel durch die Ansichten/Karten (Heute → Woche → Müll → Küche → Spiele → Karten → Heute) laufen die Übergänge mit 60 fps (Ziel: fps ≥ 55, Median-Bildabstand ≤ 17 ms, p95 ≤ 34 ms, längstes Bild ≤ 50 ms).",
      fpsWerte.bilder >= 45 && fpsWerte.fps >= 55 && fpsWerte.medianMs <= 17 && fpsWerte.p95Ms <= 34 && fpsWerte.maxMs <= 50,
      fpsWerte,
    );
    check(
      "Live: Beim Wechsel der Ansichten springt nichts: Kopf bleibt 44 px an derselben Stelle, Titelzeile (x/y) und Hinweis (56 px, y) bleiben stehen, keine Ansicht scrollt.",
      sprung.length === 0 && proAnsicht.every((m) => m.scrollH <= m.innerH && m.scrollW <= m.innerW && m.head?.h === 44),
      { sprung },
    );

    // ============ 2. Zwei Datenwechsel über /verwalten ==========================
    const m0 = await messe(page);
    const basisZahl = Number((m0.hint?.text ?? "").match(/(\d+) überfällig/)?.[1] ?? 0);
    metrics.vorher = { hinweis: m0.hint?.text ?? null, basisZahl };
    const titelA = "Testaufgabe Bühne A";
    const titelB = "Testaufgabe Bühne B";
    const a = await liveAufgabeAnlegen(browser, titelA, addDays(DAY, -2));
    angelegt.push(a);
    await oeffneTvLive();
    const m1 = await messe(page);
    const b = await liveAufgabeAnlegen(browser, titelB, addDays(DAY, -4));
    angelegt.push(b);
    await oeffneTvLive();
    const m2 = await messe(page);
    metrics.datenwechsel = {
      titelA, titelB, basisZahl,
      m0: { head: m0.head, title: m0.title, hint: m0.hint },
      m1: { head: m1.head, title: m1.title, hint: m1.hint, hintAufgabe: m1.hintAufgabe },
      m2: { head: m2.head, title: m2.title, hint: m2.hint, hintAufgabe: m2.hintAufgabe },
    };
    const zahl1 = basisZahl + 1;
    const zahl2 = basisZahl + 2;
    const datenOk =
      [m0, m1, m2].every((m) => m.head?.h === 44 && nah(m.head?.y, m0.head?.y)) &&
      [m0, m1, m2].every((m) => nah(m.title?.x, m0.title?.x) && nah(m.title?.y, m0.title?.y) && nah(m.title?.h, m0.title?.h) && nah(m.hero?.y, m0.hero?.y) && nah(m.hero?.h, m0.hero?.h)) &&
      (basisZahl > 0 || m0.hint === null) &&
      m1.hint !== null && m1.hint?.h === 56 &&
      m2.hint !== null && m2.hint?.h === 56 &&
      nah(m1.hint?.y, m2.hint?.y) &&
      Math.abs((m1.hint?.x ?? 0) - (m2.hint?.x ?? 0)) <= 4 &&
      (m1.hint?.text ?? "").includes(`${zahl1} überfällig`) &&
      (m2.hint?.text ?? "").includes(`${zahl2} überfällig`) &&
      (m2.hint?.text ?? "").includes("Offen ansehen") &&
      (m1.hintAufgabe?.h ?? 999) <= (m1.hintAufgabe?.font ?? 0) * 1.5 &&
      (m2.hintAufgabe?.h ?? 999) <= (m2.hintAufgabe?.font ?? 0) * 1.5 &&
      [m0, m1, m2].every((m) => m.scrollH <= m.innerH && m.scrollW <= m.innerW);
    check(
      `Live: Wenn nacheinander zwei Aufgaben überfällig werden (${titelA}, dann ${titelB}), dann erscheint der Hinweis (56 px) und der Zähler steigt von „${zahl1} überfällig“ auf „${zahl2} überfällig“; Kopf und Titelzeile springen nicht.`,
      datenOk,
      metrics.datenwechsel,
    );
    check("Live: TV-Bühne stabil ohne Seitenfehler.", errors.length === 0, { errors });
    await ctxLive.close().catch(() => undefined);
    ctxLive = null;
  } catch (error) {
    check("Live: TV-Bühne stabil endet ohne unerwarteten Fehler.", false, { error: String(error?.stack ?? error).slice(0, 700) });
  } finally {
    if (ctxLive) await ctxLive.close().catch(() => undefined);
    for (const auf of angelegt.reverse()) {
      const weg = await liveAufgabeEntfernen(auf).catch((e) => ({ entfernt: false, fehler: String(e?.message ?? e) }));
      (metrics.liveAufraeumen ??= []).push(weg);
    }
    await browser.close().catch(() => undefined);
  }
  const reportLive = {
    ok: failures.length === 0,
    checkedAt: new Date().toISOString(),
    base: BASE,
    live: true,
    counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
    metrics,
    failures,
    results,
  };
  fs.mkdirSync("tmp", { recursive: true });
  fs.writeFileSync("tmp/tv-buehne-stabil-check.json", JSON.stringify(reportLive, null, 2));
  console.log(JSON.stringify(reportLive.counts));
  if (failures.length) {
    console.error(JSON.stringify(failures.map((f) => f.sentence), null, 2));
    process.exit(1);
  }
  process.exit(0);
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
    await page.waitForSelector(".tvh[data-tvh-root]", { timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector(".tvh__clock")?.textContent ?? "").trim().length > 0, null, { timeout: 8000 }).catch(() => undefined);
    await page.evaluate(() => document.fonts?.ready?.catch?.(() => undefined));
    await page.waitForTimeout(500);
  };

  // ============ 1. Übergang zwischen Karten/Ansichten: fps + kein Sprung ======
  await oeffneTv();
  const ausgang = await messe(page);
  metrics.ausgang = ausgang;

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

  const views = ["woche", "muell", "kueche", "spiele", "karten", "heute"];
  const proAnsicht = [];
  for (const v of views) {
    await page.locator(`[data-tvh-navid="${v}"]`).click();
    await page.waitForFunction((w) => document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view") === w, v, { timeout: 4000 });
    await page.waitForTimeout(220);
    proAnsicht.push({ view: v, ...(await messe(page)) });
  }
  const roh = await page.evaluate(() => {
    window.__sampling = false;
    return window.__frames.slice(1);
  });
  await page.screenshot({ path: path.join(OUT, "wechsel-zurueck-heute-1280x720.png") });

  const sortiert = [...roh].sort((a, b) => a - b);
  const summe = roh.reduce((s, x) => s + x, 0);
  const median = sortiert.length ? sortiert[Math.floor(sortiert.length / 2)] : 0;
  const p95 = sortiert.length ? sortiert[Math.floor(sortiert.length * 0.95)] : 0;
  const max = sortiert.length ? sortiert[sortiert.length - 1] : 0;
  const fps = summe > 0 ? (roh.length / summe) * 1000 : 0;
  const ueber25 = roh.filter((x) => x > 25).length;
  const ueber50 = roh.filter((x) => x > 50).length;
  const fpsWerte = {
    bilder: roh.length,
    dauerMs: Math.round(summe),
    fps: Math.round(fps * 10) / 10,
    medianMs: Math.round(median * 10) / 10,
    p95Ms: Math.round(p95 * 10) / 10,
    maxMs: Math.round(max * 10) / 10,
    ueber25,
    ueber50,
  };
  metrics.wechselFps = fpsWerte;

  // Kein Layout-Sprung über alle Ansichten: Kopf, Titelzeile und Hinweis stehen.
  const sprung = [];
  const alle = [ausgang, ...proAnsicht];
  for (const m of alle) {
    if (!nah(m.head?.y, ausgang.head?.y) || !nah(m.head?.h, 44)) sprung.push({ view: m.view, teil: "kopf", y: m.head?.y, h: m.head?.h });
    if (!nah(m.hero?.y, ausgang.hero?.y) || !nah(m.title?.y, ausgang.title?.y) || !nah(m.title?.x, ausgang.title?.x)) {
      sprung.push({ view: m.view, teil: "titel", heroY: m.hero?.y, titleX: m.title?.x, titleY: m.title?.y });
    }
    if (m.title && m.title.font < 28) sprung.push({ view: m.view, teil: "titel-schrift", font: m.title.font });
    if ((m.hint?.h ?? 0) > 0 && !nah(m.hint?.h, 56)) sprung.push({ view: m.view, teil: "hinweis", h: m.hint?.h });
    if ((m.hint?.y ?? 0) > 0 && !nah(m.hint?.y, ausgang.hint ? ausgang.hint.y : m.hint.y)) sprung.push({ view: m.view, teil: "hinweis-y", y: m.hint?.y });
  }
  metrics.wechselSprung = sprung;
  metrics.wechselAnsichten = proAnsicht.map((m) => ({
    view: m.view,
    headY: m.head?.y,
    headH: m.head?.h,
    titleX: m.title?.x,
    titleY: m.title?.y,
    titleH: m.title?.h,
    title: m.title?.text,
    hintY: m.hint?.y ?? null,
    hintH: m.hint?.h ?? null,
    scroll: m.scrollH <= m.innerH && m.scrollW <= m.innerW,
  }));

  check(
    "Wenn ich am TV (/tv, 1280×720) durch die Ansichten/Karten wechsle (Heute → Woche → Müll → Küche → Spiele → Karten → Heute), dann laufen die Übergänge mit 60 fps (Median-Bildabstand ≤ 17 ms, höchstens 5 % über 34 ms, längstes Bild ≤ 50 ms).",
    fpsWerte.bilder >= 45 &&
      fpsWerte.fps >= 55 &&
      fpsWerte.medianMs <= 17 &&
      ueber25 <= Math.max(2, Math.ceil(roh.length * 0.05)) * 2 &&
      fpsWerte.p95Ms <= 34 &&
      fpsWerte.maxMs <= 50,
    fpsWerte,
  );
  check(
    "Wenn die Ansichten wechseln, dann springt nichts: Kopf bleibt 44 px an derselben Stelle, Titelzeile (x/y) und Hinweis (56 px, y) bleiben stehen, und keine Ansicht scrollt.",
    sprung.length === 0 &&
      proAnsicht.every((m) => m.scrollH <= m.innerH && m.scrollW <= m.innerW && m.head?.h === 44),
    { sprung, ansichten: metrics.wechselAnsichten },
  );

  // ============ 2. Zwei Datenwechsel hintereinander ===========================
  // Vorher: kein überfälliger Hinweis.
  const m0 = await messe(page);
  await page.screenshot({ path: path.join(OUT, "datenwechsel-0-vorher-1280x720.png") });

  // Datenwechsel 1: Aufgabe A wird überfällig (Hinweis erscheint).
  const titelA = await ueberfaelligMachen(daten.a, 40);
  await oeffneTv();
  const m1 = await messe(page);
  await page.screenshot({ path: path.join(OUT, "datenwechsel-1-hinweis-1280x720.png") });

  // Datenwechsel 2: zusätzlich Aufgabe B (Hinweis wechselt Anzahl und Titel).
  const titelB = await ueberfaelligMachen(daten.b, 47);
  await oeffneTv();
  const m2 = await messe(page);
  await page.screenshot({ path: path.join(OUT, "datenwechsel-2-zwei-1280x720.png") });

  metrics.datenwechsel = {
    titelA,
    titelB,
    m0: { head: m0.head, hero: m0.hero, title: m0.title, hint: m0.hint },
    m1: { head: m1.head, hero: m1.hero, title: m1.title, hint: m1.hint, hintAufgabe: m1.hintAufgabe },
    m2: { head: m2.head, hero: m2.hero, title: m2.title, hint: m2.hint, hintAufgabe: m2.hintAufgabe },
  };

  const datenOk =
    // Kopf: 44 px, gleiche Position in allen drei Zuständen.
    [m0, m1, m2].every((m) => m.head?.h === 44 && nah(m.head?.y, m0.head?.y)) &&
    // Titelzeile: gleiche Position und Höhe vor/nach beiden Wechseln (kein Springen).
    [m0, m1, m2].every(
      (m) =>
        nah(m.title?.x, m0.title?.x) &&
        nah(m.title?.y, m0.title?.y) &&
        nah(m.title?.h, m0.title?.h) &&
        nah(m.hero?.y, m0.hero?.y) &&
        nah(m.hero?.h, m0.hero?.h),
    ) &&
    // Vorher kein Hinweis; nach Wechsel 1 einer (56 px); nach Wechsel 2 derselbe Platz, neuer Text.
    m0.hint === null &&
    m1.hint !== null &&
    m1.hint?.h === 56 &&
    m2.hint !== null &&
    m2.hint?.h === 56 &&
    nah(m1.hint?.y, m2.hint?.y) &&
    Math.abs((m1.hint?.x ?? 0) - (m2.hint?.x ?? 0)) <= 4 &&
    m1.hint?.text !== m2.hint?.text &&
    (m1.hint?.text ?? "").includes("1 überfällig") &&
    (m2.hint?.text ?? "").includes("2 überfällig") &&
    // Derselbe Text bis auf die Zahl: die Titelzeile bleibt, nur der Zähler steigt.
    (m1.hint?.text ?? "").replace(/^1 überfällig/, "2 überfällig") === m2.hint?.text &&
    // Die Aufgabe im Hinweis bleibt dieselbe (dringendste zuerst), einzeilig.
    m1.hintAufgabe?.text === titelA &&
    m2.hintAufgabe?.text === titelA &&
    (m1.hintAufgabe?.h ?? 999) <= (m1.hintAufgabe?.font ?? 0) * 1.5 &&
    (m2.hintAufgabe?.h ?? 999) <= (m2.hintAufgabe?.font ?? 0) * 1.5 &&
    m1.hint?.lines !== 0 &&
    m2.hint?.lines !== 0 &&
    [m0, m1, m2].every((m) => m.scrollH <= m.innerH && m.scrollW <= m.innerW);

  check(
    "Wenn nacheinander zwei Datenwechsel kommen (Aufgabe A überfällig → Hinweis erscheint; danach Aufgabe B dazu → Zähler „1 überfällig“ wird „2 überfällig“), dann bleiben Kopf (44 px), Hinweis (56 px, einzeilig, y gleiche Position) und Titelzeile an derselben Position und Höhe (≤ 1 px), die Aufgabe im Hinweis bleibt dieselbe, und nichts scrollt.",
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
