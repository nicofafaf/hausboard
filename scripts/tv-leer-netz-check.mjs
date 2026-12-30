#!/usr/bin/env node
/**
 * Leer- und Fehlerzustände am TV (1280×720): keine Daten und Netz weg.
 *
 * Geprüft wird:
 *  1. Leere Aufgaben (keine Aufgabe in der Datenbank): /tv/offen zeigt
 *     „Nichts überfällig“, „0 offen“ und „Alles ist erledigt.“ in ≥ 28 px;
 *     /tv zeigt bei jeder Person „Nichts offen.“ in ≥ 28 px, kein Scrollen.
 *  2. Kein Müll (keine Termine, keine Rhythmen): /tv/muell zeigt
 *     „Keine Termine gepflegt.“ und auf jeder Karte „Kein Termin“, ≥ 28 px.
 *  3. Keine Kopplung: /tv/koppeln ohne Code (Server meldet 503) zeigt
 *     „Kein Code verfügbar.“ (≥ 28 px) und „Erneut versuchen“ (≥ 56 px);
 *     nach dem Wiederanlauf holt der Knopf den Code. Ist das Netz weg
 *     (Anfrage bricht ab), zeigt die Seite „Keine Verbindung.“ und holt den
 *     Code nach der Rückkehr von selbst – ohne Klick und ohne Neuladen.
 *  4. Netz weg auf /tv/offen: klare Ansage „Keine Verbindung. Der Fernseher
 *     versucht es weiter.“ in ≥ 28 px; währenddessen wird eine Aufgabe
 *     überfällig; nach Rückkehr des Netzes verschwindet die Ansage von selbst
 *     und der TV zeigt „1 überfällig“ – ohne Neuladen (Marker im Fenster
 *     bleibt).
 *
 * Testdaten werden in der Prüf-Datenbank gesichert und wiederhergestellt.
 *
 * Aufruf: node scripts/tv-leer-netz-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "tv-leer-netz");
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

// --- Sicherungen -------------------------------------------------------------

const taskBackup = [];
const wasteBackup = { appointments: [], cycles: [], exceptions: [] };
const overdue = { gesichert: [], eingefuegt: [], umgestellt: [] };

async function tasksLeeren() {
  if (taskBackup.length) return;
  const rows = await prisma.task.findMany({ include: { owners: true, completions: true, onUseRequests: true } });
  taskBackup.push(...rows);
  await prisma.task.deleteMany({});
}

async function tasksZurueck() {
  for (const row of taskBackup.splice(0)) {
    const { owners, completions, onUseRequests, ...rest } = row;
    await prisma.task
      .create({
        data: {
          ...rest,
          owners: { create: owners.map(({ taskId, personId }) => ({ personId })) },
          completions: {
            create: completions.map(({ taskId, ...c }) => c),
          },
          onUseRequests: { create: onUseRequests.map(({ taskId, ...u }) => u) },
        },
      })
      .catch(() => undefined);
  }
}

async function muellLeeren() {
  wasteBackup.appointments.push(...(await prisma.wasteAppointment.findMany()));
  wasteBackup.cycles.push(...(await prisma.wasteCycle.findMany()));
  wasteBackup.exceptions.push(...(await prisma.wasteException.findMany()));
  await prisma.wasteAppointment.deleteMany({});
  await prisma.wasteCycle.deleteMany({});
  await prisma.wasteException.deleteMany({});
}

async function muellZurueck() {
  if (wasteBackup.appointments.length) await prisma.wasteAppointment.createMany({ data: wasteBackup.appointments, skipDuplicates: true }).catch(() => undefined);
  if (wasteBackup.cycles.length) await prisma.wasteCycle.createMany({ data: wasteBackup.cycles, skipDuplicates: true }).catch(() => undefined);
  if (wasteBackup.exceptions.length) await prisma.wasteException.createMany({ data: wasteBackup.exceptions, skipDuplicates: true }).catch(() => undefined);
  wasteBackup.appointments.length = 0;
  wasteBackup.cycles.length = 0;
  wasteBackup.exceptions.length = 0;
}

async function ueberfaelligMachen() {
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
  const task = sichtbar.find((t) => t.rhythm === "weekly_rotation" && t.title.length <= 34) ?? sichtbar.find((t) => t.rhythm === "weekly_rotation");
  if (!task) throw new Error("Keine Wochenrotations-Aufgabe für die Testdaten gefunden");
  overdue.umgestellt.push({ id: task.id, assigneeId: task.assigneeId });
  await prisma.task.update({ where: { id: task.id }, data: { assigneeId: selina.id } });
  const alt = await prisma.taskCompletion.findMany({ where: { taskId: task.id } });
  overdue.gesichert.push(...alt);
  await prisma.taskCompletion.deleteMany({ where: { taskId: task.id } });
  const completedOn = addDays(DAY, -40);
  const neu = await prisma.taskCompletion.create({
    data: {
      taskId: task.id,
      personId: selina.id,
      completedOn,
      weekKey: weekKeyOf(completedOn),
      occurrenceKey: completedOn,
      points: 1,
      source: "NORMAL",
      status: "CONFIRMED",
    },
  });
  overdue.eingefuegt.push(neu.id);
  return task.title;
}

async function ueberfaelligZurueck() {
  if (overdue.eingefuegt.length) await prisma.taskCompletion.deleteMany({ where: { id: { in: overdue.eingefuegt } } });
  overdue.eingefuegt.length = 0;
  for (const c of overdue.gesichert) await prisma.taskCompletion.create({ data: c }).catch(() => undefined);
  overdue.gesichert.length = 0;
  for (const u of overdue.umgestellt) {
    await prisma.task.update({ where: { id: u.id }, data: { assigneeId: u.assigneeId } }).catch(() => undefined);
  }
  overdue.umgestellt.length = 0;
}

// --- Text-Messung ------------------------------------------------------------

const info = (page, sel) =>
  page.evaluate((s) => {
    const el = document.querySelector(s);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      text: (el.textContent ?? "").replace(/\s+/g, " ").trim(),
      font: Math.round(parseFloat(cs.fontSize) * 10) / 10,
      h: Math.round(r.height * 10) / 10,
      w: Math.round(r.width * 10) / 10,
      sichtbar: r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none",
    };
  }, sel);

const alleTexte = (page, sel) =>
  page.evaluate((s) => {
    return [...document.querySelectorAll(s)].map((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        text: (el.textContent ?? "").replace(/\s+/g, " ").trim(),
        font: Math.round(parseFloat(cs.fontSize) * 10) / 10,
        sichtbar: r.width > 1 && r.height > 1,
      };
    });
  }, sel);

const keinScroll = (page) =>
  page.evaluate(() => document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth);

const TEXT_NETZ = "Keine Verbindung. Der Fernseher versucht es weiter.";

let browser;
let ctx;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: TV_STATE, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

  // ================= 1. Netz weg und zurück auf /tv/offen ====================
  await page.goto(`${BASE}/tv/offen`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-tvof-root]", { timeout: 30000 });
  await page.waitForTimeout(500);
  const vorNetz = await page.evaluate(() => ({
    zustand: document.querySelector("[data-tvof-root]")?.getAttribute("data-tvof-zustand") ?? null,
    marke: (window.__marke = "vor-netz"),
  }));
  await ctx.setOffline(true);
  const netzDa = await waitFor(async () => (await info(page, "[data-tv-netz]")) !== null, 5000, 100);
  const netzText = await info(page, "[data-tv-netz] .tvnetz__text");
  const netzAlert = await page.evaluate(() => document.querySelector("[data-tv-netz]")?.getAttribute("role") ?? null);
  await page.screenshot({ path: path.join(OUT, "netz-weg-tv-offen-1280x720.png") });

  // Während das Netz weg ist, wird eine Aufgabe überfällig.
  const titelUeber = await ueberfaelligMachen();
  await sleep(600);
  const offlineNochDa = (await info(page, "[data-tv-netz]")) !== null;
  const tZurueck = Date.now();
  await ctx.setOffline(false);
  const netzWeg = await waitFor(async () => (await info(page, "[data-tv-netz]")) === null, 8000, 100);
  const netzWegMs = Date.now() - tZurueck;
  const nachNetz = await waitFor(async () => (await page.evaluate(() => document.querySelector("[data-tvof-zustand]")?.getAttribute("data-tvof-zustand") ?? document.querySelector("[data-tvof-root]")?.getAttribute("data-tvof-zustand"))) === "ueberfaellig", 8000, 100);
  const nachher = await page.evaluate(() => ({
    zustand: document.querySelector("[data-tvof-root]")?.getAttribute("data-tvof-zustand") ?? null,
    zahl: document.querySelector("[data-tvof-ueberfaellig]")?.getAttribute("data-tvof-ueberfaellig") ?? null,
    marke: window.__marke ?? null,
  }));
  const zahlInfo = await info(page, "[data-tvof-ueberfaellig]");
  await page.screenshot({ path: path.join(OUT, "netz-zurueck-tv-offen-1280x720.png") });
  metrics.netz = { vorNetz, netzDa, netzText, netzAlert, offlineNochDa, netzWeg, netzWegMs, nachNetz, nachher, zahlFont: zahlInfo?.font };
  check(
    "Wenn am TV (/tv/offen, 1280×720) das Netz weg ist, dann steht dort in ≥ 28 px die Ansage „Keine Verbindung. Der Fernseher versucht es weiter.“; kommt das Netz zurück, verschwindet sie von selbst und der TV zeigt ohne Neuladen die inzwischen überfällige Aufgabe („1 überfällig“).",
    vorNetz.zustand === "ruhig" &&
      netzDa &&
      netzText?.text === TEXT_NETZ &&
      (netzText?.font ?? 0) >= 28 &&
      netzText?.sichtbar === true &&
      netzAlert === "alert" &&
      offlineNochDa &&
      netzWeg &&
      nachNetz &&
      nachher.zustand === "ueberfaellig" &&
      nachher.zahl === "1" &&
      nachher.marke === "vor-netz" &&
      (zahlInfo?.font ?? 0) >= 28 &&
      (await keinScroll(page)),
    metrics.netz,
  );
  await ueberfaelligZurueck();
  // Zurück in den ruhigen Zustand (ohne Neuladen: die Seite lädt auf Klick neu).
  await page.goto(`${BASE}/tv/offen`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-tvof-root]", { timeout: 30000 });
  await page.waitForTimeout(400);

  // ================= 2. Keine Kopplung: kein Code am /tv/koppeln ==============
  await page.goto(`${BASE}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });

  // 2a. Server meldet 503: kein Code verfügbar, Knopf „Erneut versuchen“.
  await page.route("**/api/connect/issue", (route) => route.fulfill({ status: 503, contentType: "application/json", body: '{"error":"test"}' }));
  await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector('.tvpair[data-pair-state="no-code"]', { timeout: 15000 });
  const keinCodeText = await info(page, ".tvpair__state p");
  const keinCodeBtn = await info(page, ".tvpair__state button");
  const keinCodeCode = await page.locator("[data-tv-connect-code]").count();
  await page.screenshot({ path: path.join(OUT, "kein-code-koppeln-1280x720.png") });
  await page.unroute("**/api/connect/issue");
  await page.locator(".tvpair__state button").click();
  const codeWieder = await waitFor(async () => (await page.locator("[data-tv-connect-code]").count()) === 1, 8000, 100);
  const codeText = codeWieder ? await info(page, "[data-tv-connect-code]") : null;
  metrics.keinCode = { keinCodeText, keinCodeBtn, keinCodeCode, codeWieder, codeText };

  // 2b. Netz weg: Seite zeigt „Keine Verbindung.“ und holt den Code von selbst.
  await page.route("**/api/connect/issue", (route) => route.abort("internetdisconnected"));
  await page.reload({ waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector('.tvpair[data-pair-state="offline"]', { timeout: 15000 });
  const offlineText = await info(page, ".tvpair__state p");
  const offlineBtn = await info(page, ".tvpair__state button");
  const bannerAufKoppeln = await page.locator("[data-tv-netz]").count();
  await page.screenshot({ path: path.join(OUT, "koppeln-netz-weg-1280x720.png") });
  await page.unroute("**/api/connect/issue");
  const tKoppelZurueck = Date.now();
  // Kein Klick, kein Neuladen: der eigene Versuch nach 3 s holt den Code.
  const koppelVonSelbst = await waitFor(async () => (await page.locator("[data-tv-connect-code]").count()) === 1, 9000, 100);
  const koppelMs = Date.now() - tKoppelZurueck;
  const koppelCode = koppelVonSelbst ? await info(page, "[data-tv-connect-code]") : null;
  metrics.koppelnOffline = { offlineText, offlineBtn, bannerAufKoppeln, koppelVonSelbst, koppelMs, koppelCode };

  check(
    "Wenn am TV (/tv/koppeln) kein Kopplungscode kommt (Server 503), dann zeigt die Seite „Kein Code verfügbar.“ in ≥ 28 px und „Erneut versuchen“ (≥ 56 px); der Knopf holt den Code, sobald der Server wieder antwortet.",
    keinCodeText?.text === "Kein Code verfügbar." &&
      (keinCodeText?.font ?? 0) >= 28 &&
      keinCodeText?.sichtbar === true &&
      keinCodeBtn?.text === "Erneut versuchen" &&
      (keinCodeBtn?.h ?? 0) >= 56 &&
      (keinCodeBtn?.font ?? 0) >= 28 &&
      keinCodeCode === 0 &&
      codeWieder &&
      (codeText?.text ?? "").replace(/\D/g, "").length === 4,
    metrics.keinCode,
  );
  check(
    "Wenn am TV (/tv/koppeln) das Netz weg ist, dann zeigt die Seite „Keine Verbindung.“ in ≥ 28 px (ohne doppelte Ansage); kommt das Netz zurück, holt sie den Code von selbst – ohne Klick und ohne Neuladen.",
    offlineText?.text === "Keine Verbindung." &&
      (offlineText?.font ?? 0) >= 28 &&
      offlineText?.sichtbar === true &&
      (offlineBtn?.h ?? 0) >= 56 &&
      bannerAufKoppeln === 0 &&
      koppelVonSelbst &&
      (koppelCode?.text ?? "").replace(/\D/g, "").length === 4 &&
      koppelMs < 6000,
    metrics.koppelnOffline,
  );

  // ================= 3. Leere Aufgaben =======================================
  await tasksLeeren();
  await page.goto(`${BASE}/tv/offen`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-tvof-root]", { timeout: 30000 });
  await page.waitForTimeout(400);
  const leerOffen = {
    zustand: await page.evaluate(() => document.querySelector("[data-tvof-root]")?.getAttribute("data-tvof-zustand") ?? null),
    ueber: await info(page, "[data-tvof-ueberfaellig]"),
    offen: await info(page, "[data-tvof-offen]"),
    satz: await info(page, "[data-tvof-satz]"),
    leer: await info(page, "[data-tvof-leer]"),
    liste: await page.locator("[data-tvof-liste]").count(),
    scroll: await keinScroll(page),
  };
  await page.screenshot({ path: path.join(OUT, "leer-aufgaben-tv-offen-1280x720.png") });

  await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector(".tvh[data-tvh-root]", { timeout: 30000 });
  await page.waitForTimeout(500);
  const leerTv = {
    personen: await alleTexte(page, ".tvh__personmeta"),
    aufgaben: await page.locator("[data-tvh-task]").count(),
    scroll: await keinScroll(page),
  };
  await page.screenshot({ path: path.join(OUT, "leer-aufgaben-tv-1280x720.png") });
  metrics.leerAufgaben = { leerOffen, leerTv };
  check(
    "Wenn keine Aufgabe mehr da ist, dann zeigt /tv/offen „Nichts überfällig“, „0 offen“ und „Alles ist erledigt.“ in ≥ 28 px ohne Liste, und /tv zeigt bei jeder Person „Nichts offen.“ in ≥ 28 px – ohne Scrollen.",
    leerOffen.zustand === "ruhig" &&
      leerOffen.ueber?.text === "Nichts überfällig" &&
      (leerOffen.ueber?.font ?? 0) >= 28 &&
      leerOffen.offen?.text === "0 offen" &&
      (leerOffen.offen?.font ?? 0) >= 28 &&
      leerOffen.leer?.text === "Alles ist erledigt." &&
      (leerOffen.leer?.font ?? 0) >= 28 &&
      leerOffen.leer?.sichtbar === true &&
      leerOffen.liste === 0 &&
      leerOffen.scroll &&
      leerTv.personen.length > 0 &&
      leerTv.personen.every((p) => p.text === "Nichts offen." && p.font >= 28 && p.sichtbar) &&
      leerTv.aufgaben === 0 &&
      leerTv.scroll,
    metrics.leerAufgaben,
  );
  await tasksZurueck();

  // ================= 4. Kein Müll ============================================
  await muellLeeren();
  await page.goto(`${BASE}/tv/muell`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-tvka-status]", { timeout: 30000 });
  await page.waitForTimeout(500);
  const muell = {
    status: await info(page, "[data-tvka-status]"),
    feld: await info(page, "[data-tvka-field]"),
    wann: await alleTexte(page, "[data-tvmu-wann]"),
    scroll: await keinScroll(page),
  };
  await page.screenshot({ path: path.join(OUT, "leer-muell-tv-1280x720.png") });
  metrics.keinMuell = muell;
  await muellZurueck();
  check(
    "Wenn keine Mülltermine und keine Rhythmen gepflegt sind, dann zeigt /tv/muell „Keine Termine gepflegt.“ und auf jeder der vier Karten „Kein Termin“ – alles in ≥ 28 px, ohne Scrollen.",
    (muell.status?.text ?? "").startsWith("Keine Termine gepflegt.") &&
      (muell.status?.font ?? 0) >= 28 &&
      muell.status?.sichtbar === true &&
      muell.wann.length === 4 &&
      muell.wann.every((w) => w.text === "Kein Termin" && w.font >= 28 && w.sichtbar) &&
      muell.scroll,
    metrics.keinMuell,
  );

  check("Leer und Netz weg: keine Seitenfehler am TV.", errors.length === 0, { errors });
} catch (error) {
  check("Wenn die Prüfung durchläuft, dann endet sie ohne unerwarteten Fehler.", false, {
    error: String(error?.stack ?? error).slice(0, 700),
  });
} finally {
  await ueberfaelligZurueck().catch(() => undefined);
  await tasksZurueck().catch(() => undefined);
  await muellZurueck().catch(() => undefined);
  if (ctx) await ctx.close().catch(() => undefined);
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
fs.writeFileSync("tmp/tv-leer-netz-check.json", JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures.map((f) => f.sentence), null, 2));
  process.exit(1);
}
