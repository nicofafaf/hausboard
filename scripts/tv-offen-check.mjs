#!/usr/bin/env node
/**
 * TV-Seite Offen (/tv/offen): eigene ruhige Ansicht für offene und überfällige
 * Aufgaben, verlinkt aus /tv/uebersicht, mit Knopf in der Handy-Fernbedienung.
 *
 * Prüft im Stil „Wenn ich … und …, dann sieht der andere …“:
 *  - überfällig vorhanden (Testdaten: sechs Aufgaben mit alten Erledigungen):
 *    Übersicht → Karte „Offen“ per Pfeiltasten → /tv/offen; oben „6 überfällig“
 *    und „28 offen“, darunter als oberster Block vor der Liste die Ansage der
 *    dringendsten Aufgabe (Raum, Person, Dauer, Handlungssatz) und vier weitere
 *    Aufgaben, älteste zuerst, jede mit Name, Raum, Person und „seit N Tagen
 *    offen“; keine Gäste, keine
 *    privaten Aufgaben; 1280×720 und 1920×1080 ohne Scrollen, Schrift ab 28 px,
 *    Ziele ab 56 px, Kontrast ab 4,5:1, nur Palettenfarben, kein Blau, keine
 *    Emojis, ruhig bei reduzierter Bewegung; Esc führt zurück zum Start.
 *  - Handy 390×844: Knopf „Offene Aufgaben am TV“ in der Fernbedienung, Ziel
 *    ab 44 px, kein Querscrollen; Tippen öffnet am TV /tv/offen.
 *  - nichts überfällig (Testdaten wieder entfernt): „Nichts überfällig“, die
 *    Zahl der offenen Aufgaben und die nächsten fälligen Aufgaben; dieselben
 *    Maße und Grenzen bei 1280×720 und 1920×1080; Karte in der Übersicht sagt
 *    „Nichts überfällig“.
 *
 * Die Testdaten (alte Erledigungen) werden nur für diesen Lauf in die
 * Prüf-Datenbank geschrieben und danach wieder entfernt (bestehende Zeilen
 * werden wiederhergestellt).
 *
 * Aufruf: node scripts/tv-offen-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { pairRemote } from "./lib/tv-remote-pair.mjs";

const OUT = path.join("screenshots", "tv-offen");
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

// --- Messung einer TV-Ansicht ------------------------------------------------

const analyse = () => {
  const root = document.querySelector("[data-tvof-root]");
  if (!root) return { missing: true, text: document.body.innerText.slice(0, 200) };
  const parse = (v) => {
    const m = String(v).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : null;
  };
  const palette = [
    [11, 13, 16],
    [201, 162, 39],
    [242, 239, 233],
    [154, 163, 173],
  ];
  const inPalette = (c) => palette.some((p) => p[0] === c[0] && p[1] === c[1] && p[2] === c[2]);
  const lum = (c) => {
    const f = (x) => {
      x /= 255;
      return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0;
  };
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), b: Math.round(r.bottom), r: Math.round(r.right) };
  };
  const bgOf = (el) => {
    let cur = el;
    const layers = [];
    while (cur && cur !== document.documentElement) {
      const c = parse(getComputedStyle(cur).backgroundColor);
      if (c && c[3] > 0) {
        layers.push(c);
        if (c[3] >= 0.999) break;
      }
      cur = cur.parentElement;
    }
    let base = [11, 13, 16];
    for (let i = layers.length - 1; i >= 0; i--) {
      const c = layers[i];
      base = [c[0] * c[3] + base[0] * (1 - c[3]), c[1] * c[3] + base[1] * (1 - c[3]), c[2] * c[3] + base[2] * (1 - c[3])];
    }
    return base;
  };

  const textInfo = [];
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = (walker.currentNode.textContent ?? "").trim();
    if (!text) continue;
    const el = walker.currentNode.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const fg = parse(cs.color);
    if (!fg) continue;
    const bg = bgOf(el);
    const mixed = [fg[0] * fg[3] + bg[0] * (1 - fg[3]), fg[1] * fg[3] + bg[1] * (1 - fg[3]), fg[2] * fg[3] + bg[2] * (1 - fg[3])];
    const L1 = lum(mixed);
    const L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    textInfo.push({ text: text.slice(0, 26), px: parseFloat(cs.fontSize), color: cs.color, ratio: Number(ratio.toFixed(2)) });
  }

  const badColors = [];
  const blue = [];
  for (const el of [root, ...root.querySelectorAll("*")]) {
    if (!visible(el) || el.closest(".tvof__backdrop")) continue;
    const cs = getComputedStyle(el);
    for (const prop of ["color", "backgroundColor", "borderTopColor", "borderBottomColor", "borderLeftColor", "borderRightColor", "outlineColor"]) {
      if (prop === "outlineColor" && cs.outlineStyle === "none") continue;
      const c = parse(cs[prop]);
      if (!c || c[3] <= 0.05) continue;
      if (!inPalette(c)) badColors.push({ cls: String(el.className || el.tagName).slice(0, 28), prop, value: cs[prop] });
      if (c[2] > 120 && c[2] > c[0] + 40 && c[2] > c[1] + 20) {
        blue.push({ cls: String(el.className || el.tagName).slice(0, 28), prop, value: cs[prop] });
      }
    }
  }

  const targets = [...root.querySelectorAll("a[href], button")]
    .filter(visible)
    .map((el) => ({ label: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 26), ...rect(el) }));
  const smallTargets = targets.filter((t) => t.w < 56 || t.h < 56);

  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el) || el.closest(".tvof__backdrop")) continue;
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
    }
  }

  const txt = (sel) => (root.querySelector(sel)?.textContent ?? "").replace(/\s+/g, " ").trim();
  const rows = [...root.querySelectorAll("[data-tvof-task]")].map((li) => ({
    id: li.getAttribute("data-tvof-task"),
    rang: Number(li.getAttribute("data-tvof-rang")),
    titel: (li.querySelector("[data-tvof-titel]")?.textContent ?? "").trim(),
    raum: (li.querySelector(".tvof__raum")?.textContent ?? "").trim(),
    wer: (li.querySelector(".tvof__wer")?.textContent ?? "").trim(),
    seit: (li.querySelector(".tvof__seit")?.textContent ?? "").trim(),
    meta: (li.querySelector("[data-tvof-meta]")?.textContent ?? "").replace(/\s+/g, " ").trim(),
    handlung: (li.querySelector("[data-tvof-handlung]")?.textContent ?? "").replace(/\s+/g, " ").trim(),
    rect: rect(li),
  }));

  const ansageEl = root.querySelector("[data-tvof-ansage]");
  const ansage = ansageEl
    ? {
        id: ansageEl.getAttribute("data-tvof-ansage"),
        raum: (ansageEl.querySelector("[data-tvof-ansage-raum]")?.textContent ?? "").trim(),
        wer: (ansageEl.querySelector("[data-tvof-ansage-wer]")?.textContent ?? "").trim(),
        dauer: (ansageEl.querySelector("[data-tvof-ansage-dauer]")?.textContent ?? "").trim(),
        meta: (ansageEl.querySelector("[data-tvof-ansage-meta]")?.textContent ?? "").replace(/\s+/g, " ").trim(),
        satz: (ansageEl.querySelector("[data-tvof-satz]")?.textContent ?? "").replace(/\s+/g, " ").trim(),
        rect: rect(ansageEl),
      }
    : null;

  return {
    zustand: root.getAttribute("data-tvof-zustand"),
    ansage,
    ansageVorListe: ansage ? rows.length === 0 || ansage.rect.b <= rows[0].rect.y : null,
    zahlUeber: txt("[data-tvof-ueberfaellig]"),
    zahlUeberAttr: root.querySelector("[data-tvof-ueberfaellig]")?.getAttribute("data-tvof-ueberfaellig") ?? null,
    zahlOffen: txt("[data-tvof-offen]"),
    zahlOffenAttr: root.querySelector("[data-tvof-offen]")?.getAttribute("data-tvof-offen") ?? null,
    satz: txt("[data-tvof-satz]"),
    datum: txt("[data-tvof-datum]"),
    uhr: txt(".tvof__clock"),
    leer: txt("[data-tvof-leer]"),
    rows,
    minFont: Math.min(...textInfo.map((t) => t.px)),
    minFontText: textInfo.find((t) => t.px === Math.min(...textInfo.map((x) => x.px)))?.text ?? "",
    kontrastMin: Math.min(...textInfo.map((t) => t.ratio)),
    lowContrast: textInfo.filter((t) => t.ratio < 4.5),
    badColors: badColors.slice(0, 6),
    blue: blue.slice(0, 4),
    targets,
    smallTargets,
    cut: cut.slice(0, 4),
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    rootScrollW: root.scrollWidth,
    rootScrollH: root.scrollHeight,
    rootClientW: root.clientWidth,
    rootClientH: root.clientHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
    text: root.innerText,
  };
};

/** Misst und prüft die strengen TV-Grenzen; gibt die Messwerte zurück. */
function tvGrenzen(w, h, m) {
  return (
    m.docScrollW <= m.innerW &&
    m.docScrollH <= m.innerH &&
    m.rootScrollW <= m.rootClientW &&
    m.rootScrollH <= m.rootClientH &&
    m.minFont >= 28 &&
    m.smallTargets.length === 0 &&
    m.lowContrast.length === 0 &&
    m.badColors.length === 0 &&
    m.blue.length === 0 &&
    m.hasEmoji === false &&
    m.cut.length === 0 &&
    m.innerW === w &&
    m.innerH === h
  );
}

function grenzenWerte(m) {
  return {
    scroll: `doc ${m.docScrollW}x${m.docScrollH} / view ${m.innerW}x${m.innerH} · wurzel ${m.rootScrollW}x${m.rootScrollH} / ${m.rootClientW}x${m.rootClientH}`,
    minFont: m.minFont,
    minFontText: m.minFontText,
    minZiel: m.targets.reduce((a, t) => ({ w: Math.min(a.w, t.w), h: Math.min(a.h, t.h) }), { w: 9999, h: 9999 }),
    smallTargets: m.smallTargets,
    kontrastMin: m.kontrastMin,
    badColors: m.badColors,
    blue: m.blue,
    cut: m.cut,
    hasEmoji: m.hasEmoji,
  };
}

const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

const kit = await startTvCheck({
  stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const TV_STATE = kit.states.TV_STATE;

const prisma = new PrismaClient({ datasourceUrl: kit.env.DATABASE_URL });

// --- Testdaten: sechs Aufgaben überfällig machen ---------------------------

const gesichert = [];
const eingefuegt = [];
const plan = [];

async function backlogVorbereiten() {
  const admin = await prisma.person.findFirst({ where: { role: "ADMIN", name: { in: ["Nico", "Selina", "Lukas"] } }, orderBy: { rotationOrder: "asc" } });
  const shared = await prisma.task.findMany({
    where: { archivedAt: null, deletedAt: null, scope: "SHARED" },
    include: { area: { include: { owners: true } } },
    orderBy: { sortOrder: "asc" },
  });
  const sichtbar = shared.filter((t) => t.area.type === "SHARED");
  const nimm = (rhythm, anzahl, ab) => {
    const treffer = sichtbar.filter((t) => t.rhythm === rhythm && !plan.some((p) => p.task.id === t.id)).slice(0, anzahl);
    if (treffer.length < anzahl) throw new Error(`Zu wenige Aufgaben mit Rhythmus ${rhythm} für die Testdaten`);
    treffer.forEach((task, i) => {
      const daysAgo = ab[i];
      const interval = { every_4_weeks: 28, every_2_weeks: 14, weekly_rotation: 7, every_3_months: 90 }[rhythm];
      plan.push({ task, daysAgo, tage: daysAgo - interval, index: plan.length });
    });
  };
  nimm("weekly_rotation", 2, [21, 28]);
  nimm("every_4_weeks", 2, [40, 47]);
  nimm("every_2_weeks", 1, [30]);
  nimm("every_3_months", 1, [100]);

  for (const e of plan) {
    const alt = await prisma.taskCompletion.findMany({ where: { taskId: e.task.id } });
    gesichert.push(...alt);
    await prisma.taskCompletion.deleteMany({ where: { taskId: e.task.id } });
    const completedOn = addDays(DAY, -e.daysAgo);
    const neu = await prisma.taskCompletion.create({
      data: {
        taskId: e.task.id,
        personId: admin.id,
        completedOn,
        weekKey: weekKeyOf(completedOn),
        occurrenceKey: completedOn,
        points: 1,
        source: "NORMAL",
        status: "CONFIRMED",
      },
    });
    eingefuegt.push(neu.id);
    e.titel = e.task.title;
    e.raum = e.task.area.name;
    e.completedOn = completedOn;
  }
}

async function backlogEntfernen() {
  if (eingefuegt.length) await prisma.taskCompletion.deleteMany({ where: { id: { in: eingefuegt } } });
  eingefuegt.length = 0;
  for (const c of gesichert) {
    await prisma.taskCompletion.create({ data: c }).catch(() => undefined);
  }
  gesichert.length = 0;
}

async function oeffneTv(browser, breite, hoehe, pfad = "/tv/offen") {
  const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, storageState: TV_STATE, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const res = await page.goto(`${BASE}${pfad}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  if (pfad === "/tv/offen") {
    await page.waitForSelector("[data-tvof-root]", { timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector("[data-tvof-datum]")?.textContent ?? "").trim().length > 0, null, { timeout: 8000 }).catch(() => {});
    await page.waitForTimeout(400);
  }
  return { ctx, page, res, errors };
}

let browser;
try {
  await backlogVorbereiten();
  const ueberSoll = plan.length;
  const aelteste = [...plan].sort((a, b) => b.tage - a.tage);
  const sichtbar = aelteste.slice(0, 5);
  const versteckt = aelteste.slice(5);
  metrics.testdaten = { plan: aelteste.map((p) => ({ titel: p.titel, tage: p.tage, completedOn: p.completedOn })) };

  // Gäste und private Aufgaben: dürfen auf der Seite nicht auftauchen.
  const gaeste = (await prisma.person.findMany({ where: { role: "GUEST" } })).map((p) => p.name).filter(Boolean);
  const privatTitel = (
    await prisma.task.findMany({ where: { archivedAt: null, deletedAt: null, scope: "PRIVATE" }, select: { title: true } })
  ).map((t) => t.title);
  browser = await chromium.launch(LAUNCH);

  // ---------------------------------------------- 1. Übersicht → Karte Offen --
  {
    const { ctx, page, errors } = await oeffneTv(browser, 1280, 720, "/tv/uebersicht");
    await page.waitForSelector("[data-tvt-card]", { timeout: 30000 });
    await page.waitForFunction(() => document.activeElement?.getAttribute?.("data-tvt-card") === "fernbedienung", null, { timeout: 10000 }).catch(() => {});
    await page.waitForTimeout(400);
    let schritte = 0;
    let aktiv = await page.evaluate(() => document.querySelector(".tvt__card.is-active")?.getAttribute("data-tvt-card") ?? null);
    while (aktiv !== "offen" && schritte < 14) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(240);
      aktiv = await page.evaluate(() => document.querySelector(".tvt__card.is-active")?.getAttribute("data-tvt-card") ?? null);
      schritte += 1;
    }
    const karte = await page.evaluate(() => {
      const el = document.querySelector('[data-tvt-card="offen"]');
      if (!el) return null;
      return {
        titel: el.querySelector(".tvt__label")?.textContent?.trim() ?? "",
        note: el.querySelector(".tvt__note")?.textContent?.trim() ?? "",
        href: el.getAttribute("href"),
        zeichen: Boolean(el.querySelector("svg.tvt__gsymbol")),
      };
    });
    await page.screenshot({ path: path.join(OUT, "uebersicht-karte-offen-1280x720.png") });
    await page.keyboard.press("Enter");
    let zielPfad = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv/offen", { timeout: 15000 });
      zielPfad = new URL(page.url()).pathname;
    } catch {
      zielPfad = new URL(page.url()).pathname;
    }
    await page.waitForSelector("[data-tvof-root]", { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(400);
    const m = await page.evaluate(analyse);
    metrics.uebersicht = { schritte, aktiv, karte, zielPfad, zahlUeber: m.zahlUeber, zahlOffen: m.zahlOffen };
    check(
      "Wenn ich in der Übersicht mit den Pfeiltasten zur Karte „Offen“ gehe und Enter drücke, dann sieht der andere am TV die Ansicht /tv/offen mit den überfälligen Aufgaben.",
      Boolean(karte) &&
        karte.href === "/tv/offen" &&
        karte.zeichen &&
        karte.titel === "Offen" &&
        karte.note === `${ueberSoll} überfällig` &&
        zielPfad === "/tv/offen" &&
        !m.missing &&
        m.zahlUeber === `${ueberSoll} überfällig`,
      metrics.uebersicht,
    );

    // Esc führt ruhig zurück: von der Übersicht gekommen → wieder Übersicht.
    await page.keyboard.press("Escape");
    let escPfad = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv/uebersicht", { timeout: 15000 });
      escPfad = new URL(page.url()).pathname;
    } catch {
      escPfad = new URL(page.url()).pathname;
    }
    metrics.esc = { escPfad, errors };
    check(
      "Wenn ich von der Übersicht auf /tv/offen gehe und Escape drücke, dann führt der Rückweg ohne Seitenfehler ruhig zurück zur Übersicht.",
      escPfad === "/tv/uebersicht" && errors.length === 0,
      metrics.esc,
    );
    await ctx.close();
  }

  // ------------------------------------ 2. Überfällig vorhanden: 1280 / 1920 --
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, res, errors } = await oeffneTv(browser, w, h);
    const m = await page.evaluate(analyse);
    await page.screenshot({ path: path.join(OUT, `ueberfaellig-${w}x${h}.png`) });

    const dauerVon = (anzahl) => `seit ${anzahl} ${anzahl === 1 ? "Tag" : "Tagen"} offen`;
    const tage = m.rows.map((r) => Number((/(\d+)/.exec(r.seit) ?? [])[1] ?? NaN));
    const absteigend = tage.every((n, i) => Number.isFinite(n) && n >= 1 && (i === 0 || tage[i - 1] >= n));
    const erste = sichtbar[0];
    const rest = sichtbar.slice(1);
    // Oberster Block vor der normalen Liste: die dringendste Aufgabe mit Raum,
    // Person, Dauer und Handlungssatz.
    const ansageOk =
      m.ansage !== null &&
      m.ansage.id === erste.task.id &&
      m.ansage.raum === erste.raum &&
      ["Nico", "Selina", "Lukas", "Gemeinsam"].includes(m.ansage.wer) &&
      m.ansage.dauer === dauerVon(erste.tage) &&
      m.ansage.satz === `${m.ansage.wer}: ${erste.titel}, heute noch erledigen.` &&
      m.satz === m.ansage.satz &&
      m.ansageVorListe === true;
    const metaOk = m.rows.every(
      (r) =>
        r.titel.length > 0 &&
        r.raum.length > 0 &&
        ["Nico", "Selina", "Lukas", "Gemeinsam"].includes(r.wer) &&
        /^seit \d+ (Tag|Tagen) offen$/.test(r.seit) &&
        r.meta === `${r.raum} · ${r.wer} · ${r.seit}` &&
        r.handlung === `${r.wer}: ${r.titel}, heute noch erledigen.`,
    );
    const titel = m.rows.map((r) => r.titel);
    const reihenfolgeOk = rest.every((s, i) => titel[i] === s.titel && m.rows[i].seit === dauerVon(s.tage));
    const verstecktOk = versteckt.every((s) => !titel.includes(s.titel) && !(m.ansage?.satz ?? "").includes(s.titel));
    const keineGaeste = gaeste.every((name) => !m.text.includes(name));
    const keinePrivat = privatTitel.every((t) => !m.text.includes(t));
    metrics[`ueberfaellig-${w}x${h}`] = {
      status: res?.status(),
      zustand: m.zustand,
      zahlUeber: m.zahlUeber,
      zahlOffen: m.zahlOffen,
      satz: m.satz,
      ansage: m.ansage,
      ansageVorListe: m.ansageVorListe,
      rows: m.rows.map((r) => ({ rang: r.rang, titel: r.titel, meta: r.meta })),
      grenzen: grenzenWerte(m),
    };

    check(
      `Wenn ich /tv/offen bei ${w}×${h} öffne und ${ueberSoll} Aufgaben überfällig sind, dann stehen oben „${ueberSoll} überfällig“ und „${m.zahlOffenAttr} offen“, darunter als oberster Block vor der Liste die Ansage der dringendsten Aufgabe mit Raum, Person, Dauer und Handlungssatz und danach vier weitere Aufgaben, älteste zuerst, jede mit Name, Raum, Person, „seit N Tagen offen“ und eigenem Handlungssatz.`,
      res?.status() === 200 &&
        errors.length === 0 &&
        m.zustand === "ueberfaellig" &&
        m.datum.length > 8 &&
        m.zahlUeber === `${ueberSoll} überfällig` &&
        m.zahlUeberAttr === String(ueberSoll) &&
        /^\d+ offen$/.test(m.zahlOffen) &&
        m.zahlOffenAttr === (/\d+/.exec(m.zahlOffen) ?? [""])[0] &&
        ansageOk &&
        m.rows.length === 4 &&
        m.rows.every((r) => r.rang >= 2 && r.rang <= 5) &&
        absteigend &&
        reihenfolgeOk &&
        metaOk &&
        verstecktOk &&
        keineGaeste &&
        keinePrivat,
      {
        zahlUeber: m.zahlUeber,
        zahlOffen: m.zahlOffen,
        satz: m.satz,
        ansage: m.ansage,
        ansageVorListe: m.ansageVorListe,
        rows: m.rows,
        gaeste,
        versteckt: versteckt.map((v) => v.titel),
      },
    );

    check(
      `Wenn ich /tv/offen bei ${w}×${h} ansehe und Aufgaben überfällig sind, dann bleibt die Seite ohne Scrollen, mit Schrift ab 28 px, Zielen ab 56 px, Kontrast ab 4,5:1, nur Palettenfarben, ohne Blau und ohne Emojis.`,
      tvGrenzen(w, h, m),
      grenzenWerte(m),
    );

    // prefers-reduced-motion: nichts läuft, nichts wechselt.
    const rmCtx = await browser.newContext({
      viewport: { width: w, height: h },
      storageState: TV_STATE,
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(`${BASE}/tv/offen`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await rmPage.waitForSelector("[data-tvof-root]", { timeout: 30000 });
    await rmPage.waitForTimeout(400);
    const rm = await rmPage.evaluate(() => {
      const laufend = document.getAnimations().filter((a) => a.playState === "running").length;
      const proben = [".tvof__task", ".tvof__zahlwert", ".tvof__titel"].map((sel) => {
        const el = document.querySelector(sel);
        const cs = el ? getComputedStyle(el) : null;
        return { sel, transition: cs ? cs.transitionDuration : null, animation: cs ? cs.animationName : null };
      });
      return { laufend, proben };
    });
    metrics[`reduziert-${w}x${h}`] = rm;
    check(
      `Wenn ich /tv/offen bei ${w}×${h} mit reduzierter Bewegung öffne und die Aufgaben überfällig sind, dann läuft keine Animation und kein Übergang.`,
      rm.laufend === 0 && rm.proben.every((p) => p.animation === "none" && parseFloat(String(p.transition)) < 0.001),
      rm,
    );
    await rmCtx.close();
    await ctx.close();
  }

  // ------------------------------------ 3. Handy 390×844: Knopf in der Fernbedienung
  {
    const { phone, phoneCtx, tvCtx } = await pairRemote(browser, BASE, {
      adminState: kit.states.AUTH_STATE,
      tvState: kit.states.TV_STATE,
    });
    // Auf den ruhigen Zustand warten statt fester Zeit: Die Fernbedienung
    // zeigt unter Last kurz „Verbindung verloren“ (Neu verbinden) oder noch
    // keinen Karten-Detailblock; dann fehlt der Knopf. Erst messen, wenn der
    // Knopf da und sichtbar ist (bis zu 15 s).
    const warteAufKnopf = async () => {
      await phone.waitForSelector("[data-tvrc-open-offen]", { timeout: 15000 });
      await phone.waitForFunction(
        () => {
          const root = document.querySelector("[data-tvrc]");
          if (!root || root.getAttribute("data-tvrc-connection") !== "ok") return false;
          if (document.querySelector("[data-tvrc-lost]")) return false;
          const btn = document.querySelector("[data-tvrc-open-offen]");
          if (!btn) return false;
          const r = btn.getBoundingClientRect();
          const cs = getComputedStyle(btn);
          return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0;
        },
        null,
        { timeout: 15000 },
      );
    };
    const messeHandy = () =>
      phone.evaluate(() => {
      const btn = document.querySelector("[data-tvrc-open-offen]");
      const r = btn?.getBoundingClientRect();
      const cs = btn ? getComputedStyle(btn) : null;
      const visible = (el) => {
        const b = el.getBoundingClientRect();
        const c = getComputedStyle(el);
        return b.width > 1 && b.height > 1 && c.display !== "none" && c.visibility !== "hidden" && Number(c.opacity) > 0;
      };
      const ziele = [...document.querySelectorAll(".tvrc a[href], .tvrc button")]
        .filter(visible)
        .map((el) => {
          const b = el.getBoundingClientRect();
          return { label: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 24), w: Math.round(b.width), h: Math.round(b.height) };
        });
      return {
        sichtbar: Boolean(btn && visible(btn)),
        label: (btn?.textContent ?? "").trim(),
        box: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
        font: cs ? parseFloat(cs.fontSize) : 0,
        scrollW: document.documentElement.scrollWidth,
        scrollH: document.documentElement.scrollHeight,
        innerW: innerWidth,
        innerH: innerHeight,
        ziele,
        klein: ziele.filter((z) => z.w < 44 || z.h < 44),
        blue: [...document.querySelectorAll(".tvrc, .tvrc *")].some((el) => {
          if (!visible(el)) return false;
          const cs2 = getComputedStyle(el);
          return [cs2.color, cs2.backgroundColor, cs2.borderTopColor].some((v) => {
            const c = String(v).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
            return c && Number(c[3]) > 120 && Number(c[3]) > Number(c[1]) + 40 && Number(c[3]) > Number(c[2]) + 20;
          });
        }),
        hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(document.body.innerText ?? ""),
      };
    });
    let handy = null;
    for (let versuch = 0; versuch < 5; versuch += 1) {
      await warteAufKnopf();
      await sleep(400);
      handy = await messeHandy();
      if (handy.sichtbar) break;
    }
    await phone.screenshot({ path: path.join(OUT, "handy-fernbedienung-390x844.png") });
    metrics.handy = handy;

    check(
      "Wenn die Fernbedienung am Handy bei 390×844 offen ist und ich den Knopf „Offene Aufgaben am TV“ sehe, dann ist er mindestens 44 px groß, die Schrift ab 16 px, die Seite ohne Querscrollen, ohne Blau und ohne Emojis.",
      handy.sichtbar &&
        handy.label === "Offene Aufgaben am TV" &&
        handy.box.w >= 44 &&
        handy.box.h >= 44 &&
        handy.box.x >= 0 &&
        handy.box.y >= 0 &&
        handy.box.x + handy.box.w <= 390 &&
        handy.font >= 16 &&
        handy.scrollW <= 390 &&
        handy.klein.length === 0 &&
        handy.blue === false &&
        handy.hasEmoji === false,
      handy,
    );

    // Tippen: der TV öffnet /tv/offen.
    const tvPage = await tvCtx.newPage();
    await tvPage.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => undefined);
    await tvPage.waitForSelector("[data-tv-start] , main", { timeout: 15000 }).catch(() => undefined);
    await sleep(700);
    await phone.locator("[data-tvrc-open-offen]").click();
    let tvPfad = "";
    try {
      await tvPage.waitForURL((u) => u.pathname === "/tv/offen", { timeout: 15000 });
      tvPfad = new URL(tvPage.url()).pathname;
    } catch {
      tvPfad = new URL(tvPage.url()).pathname;
    }
    await tvPage.waitForSelector("[data-tvof-root]", { timeout: 15000 }).catch(() => undefined);
    await tvPage.waitForTimeout(500);
    const tvM = await tvPage.evaluate(analyse);
    await tvPage.screenshot({ path: path.join(OUT, "handy-tv-offen-1280x720.png") });
    metrics.handyTv = { tvPfad, zahlUeber: tvM.zahlUeber, zahlOffen: tvM.zahlOffen, satz: tvM.satz, ansage: tvM.ansage };
    check(
      "Wenn ich am Handy in der Fernbedienung auf „Offene Aufgaben am TV“ tippe, dann sieht der andere am TV die Ansicht /tv/offen mit den überfälligen Aufgaben.",
      tvPfad === "/tv/offen" &&
        !tvM.missing &&
        tvM.zustand === "ueberfaellig" &&
        tvM.zahlUeber === `${ueberSoll} überfällig` &&
        tvM.ansage !== null &&
        tvM.rows.length === 4,
      metrics.handyTv,
    );
    await tvCtx.close();
    await phoneCtx.close();
  }

  // ------------------------------------ 4. Nichts überfällig: 1280 / 1920 -----
  await backlogEntfernen();
  await sleep(300);

  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, res, errors } = await oeffneTv(browser, w, h);
    const m = await page.evaluate(analyse);
    await page.screenshot({ path: path.join(OUT, `nichts-ueberfaellig-${w}x${h}.png`) });

    const offenZahl = Number(m.zahlOffenAttr);
    const erwartet = offenZahl > 0 ? 5 : 0;
    const metaOk = m.rows.every(
      (r) =>
        r.titel.length > 0 &&
        r.raum.length > 0 &&
        ["Nico", "Selina", "Lukas", "Gemeinsam"].includes(r.wer) &&
        r.seit.length > 0 &&
        !/^seit \d+ (Tag|Tagen)$/.test(r.seit) &&
        r.meta === `${r.raum} · ${r.wer} · ${r.seit}` &&
        r.handlung === "",
    );
    const keineGaeste = gaeste.every((name) => !m.text.includes(name));
    const keinePrivat = privatTitel.every((t) => !m.text.includes(t));
    metrics[`nichts-${w}x${h}`] = {
      status: res?.status(),
      zustand: m.zustand,
      zahlUeber: m.zahlUeber,
      zahlOffen: m.zahlOffen,
      satz: m.satz,
      ansage: m.ansage,
      leer: m.leer,
      rows: m.rows.map((r) => ({ rang: r.rang, titel: r.titel, meta: r.meta })),
      grenzen: grenzenWerte(m),
    };

    check(
      `Wenn ich /tv/offen bei ${w}×${h} öffne und nichts überfällig ist, dann steht oben ruhig „Nichts überfällig“ mit der Zahl der offenen Aufgaben und darunter stehen die nächsten fälligen Aufgaben mit Name, Raum, Person und Zustand.`,
      res?.status() === 200 &&
        errors.length === 0 &&
        m.zustand === "ruhig" &&
        m.ansage === null &&
        m.zahlUeber === "Nichts überfällig" &&
        m.zahlUeberAttr === "0" &&
        /^\d+ offen$/.test(m.zahlOffen) &&
        Number.isFinite(offenZahl) &&
        m.satz.startsWith("Nichts überfällig. ") &&
        (offenZahl === 0
          ? m.rows.length === 0 && m.leer === "Alles ist erledigt."
          : m.rows.length === erwartet && m.satz === `Nichts überfällig. Als Nächstes dran: „${m.rows[0].titel}“.`) &&
        metaOk &&
        keineGaeste &&
        keinePrivat,
      {
        zahlUeber: m.zahlUeber,
        zahlOffen: m.zahlOffen,
        satz: m.satz,
        leer: m.leer,
        rows: m.rows,
      },
    );

    check(
      `Wenn ich die Ansicht /tv/offen bei ${w}×${h} ansehe und nichts überfällig ist, dann bleibt die Seite ohne Scrollen, mit Schrift ab 28 px, Zielen ab 56 px, Kontrast ab 4,5:1, nur Palettenfarben, ohne Blau und ohne Emojis.`,
      tvGrenzen(w, h, m),
      grenzenWerte(m),
    );
    await ctx.close();
  }

  // Übersicht: die Karte sagt jetzt „Nichts überfällig“.
  {
    const { ctx, page } = await oeffneTv(browser, 1280, 720, "/tv/uebersicht");
    await page.waitForSelector('[data-tvt-card="offen"]', { timeout: 30000 });
    await page.waitForTimeout(400);
    const note = await page.evaluate(() => document.querySelector('[data-tvt-card="offen"] .tvt__note')?.textContent?.trim() ?? "");
    metrics.uebersichtRuhig = { note };
    check(
      "Wenn ich die Übersicht öffne und nichts überfällig ist, dann sagt die Karte „Offen“ ruhig „Nichts überfällig“.",
      note === "Nichts überfällig",
      metrics.uebersichtRuhig,
    );
    await ctx.close();
  }
} catch (error) {
  check("Wenn der Prüflauf durchläuft, dann endet er ohne unerwarteten Fehler.", false, { error: String(error?.stack ?? error) });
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
  tag: DAY,
  counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
  metrics,
  failures,
  results,
};
fs.writeFileSync(path.join("tmp", "tv-offen-check.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures.map((f) => f.sentence), null, 2));
  process.exit(1);
}
