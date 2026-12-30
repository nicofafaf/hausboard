#!/usr/bin/env node
/**
 * TV-Ansage überfälliger Aufgaben (/tv/offen und /tv).
 *
 * Prüft im Stil „Wenn … und …, dann …“:
 *  - überfällig vorhanden (Testdaten: eine Wochenrotations-Aufgabe vor 40 Tagen
 *    erledigt und fest Selina zugeteilt → 33 Tage überfällig; eine 4-Wochen-
 *    Aufgabe vor 47 Tagen erledigt ohne Zuständigkeit → 19 Tage überfällig,
 *    Gemeinsam):
 *    Auf /tv/offen steht als oberster Block vor der normalen Liste die Ansage
 *    der dringendsten Aufgabe mit Raum, Person, „seit 33 Tagen offen“ und dem
 *    Handlungssatz „Selina: …, heute noch erledigen.“; darunter die weitere
 *    überfällige Aufgabe (Gemeinsam, „seit 19 Tagen offen“), dringendste zuerst.
 *  - auf /tv (W2-Dia-Show) erscheint kein alter Kopfhinweis mehr: Der Kopf
 *    trägt nur „HausBoard“ und die Uhr (28 px, 84 px hoch). Überfälliges steht
 *    in Gelb #e8c34a: die Aufgabe in ihrer Spalte auf „Wer hat was“ und der
 *    Zähler auf „Heute im Haus“ („2 überfällig“); in „Gemeinsam offen“ steht
 *    die zweite überfällige Aufgabe. Gelb kommt nur an überfälligen Stellen vor.
 *  - 1280×720 und 1920×1080: kein Scrollen, Schrift ab 16 px (W2-Grenze),
 *    Ziele ab 56 px, Kontrast ab 4,5:1, nur Palettenfarben, kein Blau, keine
 *    Emojis, ruhig bei reduzierter Bewegung (harter Wechsel).
 *  - Testdaten wieder entfernt (nichts überfällig): /tv zeigt kein Gelb und
 *    keine überfällige Zeile, /tv/offen zeigt keine Ansage, sondern
 *    „Nichts überfällig“.
 *
 * Die Testdaten (alte Erledigungen, vorübergehende Zuständigkeit) werden nur
 * für diesen Lauf in die Prüf-Datenbank geschrieben und danach wieder
 * entfernt (bestehende Zeilen werden wiederhergestellt).
 *
 * Aufruf: node scripts/tv-ueberfaellig-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "tv-ueberfaellig");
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

// --- Messung einer TV-Seite (/tv/offen oder /tv) -----------------------------

const analyse = (kind) => {
  const root =
    kind === "offen"
      ? document.querySelector("[data-tvof-root]")
      : document.querySelector("[data-tvh-root]");
  if (!root) return { missing: true, kind, text: document.body.innerText.slice(0, 200) };
  const parse = (v) => {
    const m = String(v).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
    return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : null;
  };
  const palette = [
    [11, 13, 16],
    [201, 162, 39],
    [242, 239, 233],
    [154, 163, 173],
    [232, 195, 74],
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
    .map((el) => ({ label: (el.textContent || el.getAttribute("aria-label") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 40), ...rect(el) }));
  const smallTargets = targets.filter((t) => t.w < 56 || t.h < 56);

  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el) || el.closest(".tvof__backdrop")) continue;
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
    }
  }

  const txt = (el, sel) => (el.querySelector(sel)?.textContent ?? "").replace(/\s+/g, " ").trim();
  const basis = {
    kind,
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

  if (kind === "offen") {
    const ansageEl = root.querySelector("[data-tvof-ansage]");
    const ansage = ansageEl
      ? {
          id: ansageEl.getAttribute("data-tvof-ansage"),
          raum: txt(ansageEl, "[data-tvof-ansage-raum]"),
          wer: txt(ansageEl, "[data-tvof-ansage-wer]"),
          dauer: txt(ansageEl, "[data-tvof-ansage-dauer]"),
          meta: txt(ansageEl, "[data-tvof-ansage-meta]"),
          satz: txt(ansageEl, "[data-tvof-satz]"),
          rect: rect(ansageEl),
        }
      : null;
    const rows = [...root.querySelectorAll("[data-tvof-task]")].map((li) => ({
      id: li.getAttribute("data-tvof-task"),
      rang: Number(li.getAttribute("data-tvof-rang")),
      titel: txt(li, "[data-tvof-titel]"),
      raum: txt(li, ".tvof__raum"),
      wer: txt(li, ".tvof__wer"),
      seit: txt(li, ".tvof__seit"),
      meta: txt(li, "[data-tvof-meta]"),
      handlung: txt(li, "[data-tvof-handlung]"),
      rect: rect(li),
    }));
    return {
      ...basis,
      zustand: root.getAttribute("data-tvof-zustand"),
      zahlUeber: txt(root, "[data-tvof-ueberfaellig]"),
      zahlUeberAttr: root.querySelector("[data-tvof-ueberfaellig]")?.getAttribute("data-tvof-ueberfaellig") ?? null,
      satz: txt(root, "[data-tvof-satz]"),
      ansage,
      ansageVorListe: ansage ? rows.length === 0 || ansage.rect.b <= rows[0].rect.y : null,
      rows,
    };
  }

  // W2-Dia-Show: Kopf, Leiste, Überfälliges in Gelb, kein alter Kopfhinweis.
  const kopfEl = root.querySelector(".tvd__kopf");
  const navEl = root.querySelector("[data-tvh-nav]");
  const ziele = [...root.querySelectorAll("[data-tvh-navid]")];
  const werEl = root.querySelector('[data-tvh-folie="wer-was"]');
  const heuteZahlEl = root.querySelector("[data-tvh-ueberfaellig]");
  const overdueRows = [...root.querySelectorAll(".tvd__task.is-overdue")].map((el) => {
    const titelEl = el.querySelector(".tvd__task-titel");
    const metaEl = el.querySelector(".tvd__task-meta");
    return {
      id: el.getAttribute("data-tvh-task"),
      flag: el.getAttribute("data-tvh-overdue"),
      cls: String(el.className),
      titel: (titelEl?.textContent ?? "").trim(),
      titelColor: titelEl ? getComputedStyle(titelEl).color : null,
      metaColor: metaEl ? getComputedStyle(metaEl).color : null,
      rect: rect(el),
      imBereich: Boolean(werEl && werEl.contains(el)),
    };
  });
  const gelb = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el) || el.closest(".tvd__bild-dunkel")) continue;
    const cs = getComputedStyle(el);
    for (const prop of [
      "color",
      "backgroundColor",
      "borderTopColor",
      "borderBottomColor",
      "borderLeftColor",
      "borderRightColor",
      "outlineColor",
    ]) {
      if (prop === "outlineColor" && cs.outlineStyle === "none") continue;
      const c = parse(cs[prop]);
      if (c && c[3] > 0.05 && c[0] === 232 && c[1] === 195 && c[2] === 74) {
        gelb.push({
          cls: String(el.className || el.tagName).slice(0, 40),
          prop,
          imUeberfaellig: Boolean(el.closest(".is-overdue")),
          text: (el.textContent ?? "").trim().slice(0, 30),
        });
      }
    }
  }
  const kopf = kopfEl
    ? {
        rect: rect(kopfEl),
        text: (kopfEl.innerText ?? "").replace(/\s+/g, " ").trim(),
        marke: txt(kopfEl, ".tvd__marke"),
        uhr: txt(kopfEl, ".tvd__uhr"),
        markeFont: (() => {
          const el = kopfEl.querySelector(".tvd__marke");
          return el ? parseFloat(getComputedStyle(el).fontSize) : 0;
        })(),
        uhrFont: (() => {
          const el = kopfEl.querySelector(".tvd__uhr");
          return el ? parseFloat(getComputedStyle(el).fontSize) : 0;
        })(),
        overflowX: kopfEl.scrollWidth - kopfEl.clientWidth,
      }
    : null;
  const heuteZahl = heuteZahlEl
    ? {
        text: (heuteZahlEl.textContent ?? "").trim(),
        cls: String(heuteZahlEl.className),
        color: getComputedStyle(heuteZahlEl).color,
        fontPx: parseFloat(getComputedStyle(heuteZahlEl).fontSize),
      }
    : null;
  const nav = {
    vorhanden: Boolean(navEl),
    rect: navEl ? rect(navEl) : null,
    anzahl: ziele.length,
    namen: ziele.map((z) => z.getAttribute("data-tvh-navid")),
    labels: ziele.map((z) => (z.textContent ?? "").trim()),
    hrefs: ziele.map((z) => z.getAttribute("href")),
    hoehen: ziele.map((z) => Math.round(z.getBoundingClientRect().height)),
    breiten: ziele.map((z) => Math.round(z.getBoundingClientRect().width)),
    fokus: document.activeElement?.getAttribute?.("data-tvh-navid") ?? null,
    fokusOutline: (() => {
      const el = document.activeElement;
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { width: cs.outlineWidth, style: cs.outlineStyle, color: cs.outlineColor, offset: cs.outlineOffset };
    })(),
    knoepfe: root.querySelectorAll("button").length,
  };
  const gemeinsam = [...root.querySelectorAll("[data-tvh-shared]")].map((el) => ({
    id: el.getAttribute("data-tvh-shared"),
    titel: (el.querySelector(".tvd__shared-titel")?.textContent ?? "").trim(),
  }));
  const titelEl = werEl?.querySelector(".tvd__task .tvd__task-titel");
  const titelCS = titelEl ? getComputedStyle(titelEl) : null;
  return {
    ...basis,
    kind: "start",
    ansicht: root.getAttribute("data-tvh-view"),
    ansichtIndex: Number(root.getAttribute("data-tvh-view-index") ?? "0"),
    folien: [...root.querySelectorAll("[data-tvh-folie]")].map((el) => el.getAttribute("data-tvh-folie")),
    pausiert: root.getAttribute("data-tvh-paused"),
    pauseBis: root.getAttribute("data-tvh-pause-bis"),
    kopf,
    nav,
    heuteZahl,
    gelb: gelb.slice(0, 8),
    gelbAnzahl: gelb.length,
    overdueRows,
    gemeinsam,
    altHinweis: Boolean(root.querySelector("a[data-tvh-overdue]")) || /Offen ansehen/.test(root.textContent ?? ""),
    titelClamp: titelCS
      ? {
          lineClamp: titelCS.getPropertyValue("-webkit-line-clamp").trim(),
          textOverflow: titelCS.textOverflow,
          whiteSpace: titelCS.whiteSpace,
        }
      : null,
  };
};

/** Misst und prüft die strengen TV-Grenzen; gibt die Messwerte zurück. */
function tvGrenzen(w, h, m) {
  return (
    m.docScrollW <= m.innerW &&
    m.docScrollH <= m.innerH &&
    m.rootScrollW <= m.rootClientW &&
    m.rootScrollH <= m.rootClientH &&
    m.minFont >= (m.kind === "offen" ? 28 : 16) &&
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
    minFont: m.minFont,
    minFontText: m.minFontText,
    minZiel: m.targets.reduce((a, t) => ({ w: Math.min(a.w, t.w), h: Math.min(a.h, t.h) }), { w: 9999, h: 9999 }),
    smallTargets: m.smallTargets,
    kontrastMin: m.kontrastMin,
    lowContrast: m.lowContrast,
    badColors: m.badColors,
    blue: m.blue,
    cut: m.cut,
    hasEmoji: m.hasEmoji,
    scroll: `doc ${m.docScrollW}x${m.docScrollH} / view ${m.innerW}x${m.innerH} · wurzel ${m.rootScrollW}x${m.rootScrollH} / ${m.rootClientW}x${m.rootClientH}`,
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

const LONG_TITLE = "Testaufgabe mit sehr langem Titel für die Kopfzeile am Fernseher, der nicht umbrechen darf und mit Auslassung endet";
let BASE = "";
let TV_STATE = null;

const kit = await startTvCheck({
  stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
BASE = kit.base;
TV_STATE = kit.states.TV_STATE;

const prisma = new PrismaClient({ datasourceUrl: kit.env.DATABASE_URL });

// --- Testdaten: zwei Aufgaben überfällig machen ------------------------------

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
  // A: Wochenrotation, kurzer Titel, fest Selina zugeteilt (33 Tage überfällig).
  const a =
    sichtbar.find((t) => t.rhythm === "weekly_rotation" && t.title.length <= 34) ??
    sichtbar.find((t) => t.rhythm === "weekly_rotation");
  if (!a) throw new Error("Keine Wochenrotations-Aufgabe für die Testdaten gefunden");
  // B: alle 4 Wochen, anderer Raum, ohne Zuständigkeit (19 Tage überfällig, Gemeinsam).
  const b =
    sichtbar.find((t) => t.rhythm === "every_4_weeks" && t.areaId !== a.areaId) ??
    sichtbar.find((t) => t.rhythm === "every_4_weeks" && t.id !== a.id);
  if (!b) throw new Error("Keine 4-Wochen-Aufgabe für die Testdaten gefunden");

  const plan = [
    { task: a, daysAgo: 40, tage: 33, wer: selina.name, assigneeId: selina.id, interval: 7 },
    { task: b, daysAgo: 47, tage: 19, wer: "Gemeinsam", assigneeId: null, interval: 28 },
  ];

  for (const e of plan) {
    umgestellt.push({ id: e.task.id, assigneeId: e.task.assigneeId });
    await prisma.task.update({ where: { id: e.task.id }, data: { assigneeId: e.assigneeId } });
    const alt = await prisma.taskCompletion.findMany({ where: { taskId: e.task.id } });
    gesichert.push(...alt);
    await prisma.taskCompletion.deleteMany({ where: { taskId: e.task.id } });
    const completedOn = addDays(DAY, -e.daysAgo);
    const neu = await prisma.taskCompletion.create({
      data: {
        taskId: e.task.id,
        personId: selina.id,
        completedOn,
        weekKey: weekKeyOf(completedOn),
        occurrenceKey: completedOn,
        points: 1,
        source: "NORMAL",
        status: "CONFIRMED",
      },
    });
    eingefuegt.push(neu.id);
    e.id = e.task.id;
    e.titel = e.task.title;
    e.raum = e.task.area.name;
    e.completedOn = completedOn;
    e.dauer = `seit ${e.tage} Tagen offen`;
    e.satz = `${e.wer}: ${e.titel}, heute noch erledigen.`;
    e.meta = `${e.raum} · ${e.wer} · ${e.dauer}`;
  }

  plan.sort((x, y) => y.tage - x.tage);
  daten = { a: plan[0], b: plan[1], anzahl: plan.length };
  metrics.testdaten = plan.map((p) => ({
    titel: p.titel,
    raum: p.raum,
    wer: p.wer,
    tage: p.tage,
    completedOn: p.completedOn,
  }));
}

async function backlogEntfernen() {
  if (eingefuegt.length) await prisma.taskCompletion.deleteMany({ where: { id: { in: eingefuegt } } });
  eingefuegt.length = 0;
  for (const c of gesichert) {
    await prisma.taskCompletion.create({ data: c }).catch(() => undefined);
  }
  gesichert.length = 0;
  for (const u of umgestellt) {
    await prisma.task.update({ where: { id: u.id }, data: { assigneeId: u.assigneeId } }).catch(() => undefined);
  }
  umgestellt.length = 0;
}

async function oeffne(browser, breite, hoehe, pfad, extra = {}) {
  const ctx = await browser.newContext({
    viewport: { width: breite, height: hoehe },
    storageState: TV_STATE,
    deviceScaleFactor: 1,
    ...extra,
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const res = await page.goto(`${BASE}${pfad}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  if (pfad === "/tv/offen") {
    await page.waitForSelector("[data-tvof-root]", { timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector("[data-tvof-datum]")?.textContent ?? "").trim().length > 0, null, { timeout: 8000 }).catch(() => {});
  } else {
    await page.waitForSelector("[data-tvh-root]", { timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector(".tvd__uhr")?.textContent ?? "").trim().length >= 4, null, { timeout: 8000 }).catch(() => {});
  }
  await page.waitForTimeout(400);
  return { ctx, page, res, errors };
}

let browser;
let tempId = null;
try {
  await backlogVorbereiten();
  const a = daten.a;
  const b = daten.b;
  const ueberSoll = daten.anzahl;
  browser = await chromium.launch(LAUNCH);

  // ------------------------------- 1. /tv/offen mit überfälligen Aufgaben ---
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, res, errors } = await oeffne(browser, w, h, "/tv/offen");
    const m = await page.evaluate(analyse, "offen");
    await page.screenshot({ path: path.join(OUT, `ueberfaellig-tv-offen-${w}x${h}.png`) });

    const ansageOk =
      m.ansage !== null &&
      m.ansage.id === a.id &&
      m.ansage.raum === a.raum &&
      m.ansage.wer === a.wer &&
      m.ansage.dauer === a.dauer &&
      m.ansage.satz === a.satz &&
      m.ansage.meta === a.meta &&
      m.ansageVorListe === true;
    const row = m.rows[0] ?? null;
    const reiheOk =
      m.rows.length === 1 &&
      row !== null &&
      row.rang === 2 &&
      row.id === b.id &&
      row.titel === b.titel &&
      row.raum === b.raum &&
      row.wer === b.wer &&
      row.seit === b.dauer &&
      row.meta === b.meta &&
      row.handlung === b.satz &&
      m.ansage !== null &&
      m.ansage.rect.b <= row.rect.y;
    metrics[`offen-${w}x${h}`] = {
      status: res?.status(),
      zustand: m.zustand,
      zahlUeber: m.zahlUeber,
      satz: m.satz,
      ansage: m.ansage,
      ansageVorListe: m.ansageVorListe,
      rows: m.rows.map((r) => ({ rang: r.rang, titel: r.titel, meta: r.meta })),
      grenzen: grenzenWerte(m),
    };

    check(
      `Wenn eine Aufgabe überfällig ist und ich am TV bei ${w}×${h} auf /tv/offen bin, dann sehe ich als obersten Block vor der Liste Raum („${a.raum}“), Person („${a.wer}“), Dauer („${a.dauer}“) und den Handlungssatz („${a.satz}“) der dringendsten Aufgabe und darunter die weitere überfällige Aufgabe mit Aufgabe, Raum, Person, Dauer und eigenem Handlungssatz („${b.satz}“), dringendste zuerst.`,
      res?.status() === 200 &&
        errors.length === 0 &&
        m.zustand === "ueberfaellig" &&
        m.zahlUeberAttr === String(ueberSoll) &&
        m.zahlUeber === `${ueberSoll} überfällig` &&
        m.satz === a.satz &&
        ansageOk &&
        reiheOk,
      {
        zahlUeber: m.zahlUeber,
        ansage: m.ansage,
        ansageVorListe: m.ansageVorListe,
        rows: m.rows,
        expected: { a, b },
      },
    );

    check(
      `Wenn ich die Ansage auf /tv/offen bei ${w}×${h} ansehe, dann bleibt die Seite ohne Scrollen, mit Schrift ab 28 px, Zielen ab 56 px, Kontrast ab 4,5:1, nur Palettenfarben, ohne Blau und ohne Emojis.`,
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
      const laufend = document.getAnimations().filter((a2) => a2.playState === "running").length;
      const proben = [".tvof__ansage", ".tvof__task", ".tvof__titel"].map((sel) => {
        const el = document.querySelector(sel);
        const cs = el ? getComputedStyle(el) : null;
        return { sel, transition: cs ? cs.transitionDuration : null, animation: cs ? cs.animationName : null };
      });
      return { laufend, proben };
    });
    metrics[`reduziert-offen-${w}x${h}`] = rm;
    check(
      `Wenn ich /tv/offen bei ${w}×${h} mit reduzierter Bewegung öffne und die Ansage steht, dann läuft keine Animation und kein Übergang.`,
      rm.laufend === 0 && rm.proben.every((p) => p.animation === "none" && parseFloat(String(p.transition)) < 0.001),
      rm,
    );
    await rmCtx.close();
    await ctx.close();
  }

  // ------------------------------- 2. /tv: Überfälliges in der Dia-Show -----
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, res, errors } = await oeffne(browser, w, h, "/tv");
    const m = await page.evaluate(analyse, "start");
    await page.screenshot({ path: path.join(OUT, `ueberfaellig-tv-start-${w}x${h}.png`) });
    const aRow = m.overdueRows.find((r) => r.id === a.id) ?? null;
    const bShared = m.gemeinsam.find((r) => r.id === b.id) ?? null;
    const startOk =
      m.kopf !== null &&
      m.kopf.marke === "HausBoard" &&
      m.kopf.rect.h === 84 &&
      m.kopf.uhr.length >= 4 &&
      m.kopf.markeFont === 28 &&
      m.kopf.uhrFont === 28 &&
      m.kopf.overflowX <= 1 &&
      m.altHinweis === false &&
      m.heuteZahl !== null &&
      m.heuteZahl.text === String(ueberSoll) &&
      m.heuteZahl.cls.includes("is-overdue") &&
      m.heuteZahl.color === "rgb(232, 195, 74)" &&
      aRow !== null &&
      aRow.flag === "true" &&
      aRow.cls.includes("is-overdue") &&
      aRow.titel === a.titel &&
      aRow.titelColor === "rgb(232, 195, 74)" &&
      aRow.metaColor === "rgb(232, 195, 74)" &&
      aRow.imBereich === true &&
      bShared !== null &&
      m.gelbAnzahl > 0 &&
      m.gelb.every((g) => g.imUeberfaellig === true) &&
      m.nav.anzahl === 3 &&
      JSON.stringify(m.nav.namen) === JSON.stringify(["haus", "heute", "spiele"]) &&
      m.nav.fokus === "heute" &&
      m.nav.knoepfe === 0 &&
      m.nav.hoehen.every((x) => x >= 56) &&
      m.nav.breiten.every((x) => x >= 200) &&
      m.nav.rect !== null &&
      Math.round(m.nav.rect.h) === 88 &&
      m.docScrollW <= m.innerW &&
      m.docScrollH <= m.innerH &&
      m.rootScrollW <= m.rootClientW &&
      m.rootScrollH <= m.rootClientH;
    metrics[`start-${w}x${h}`] = {
      status: res?.status(),
      ansicht: m.ansicht,
      kopf: m.kopf,
      heuteZahl: m.heuteZahl,
      nav: m.nav,
      aRow,
      bShared,
      gelb: m.gelb,
      grenzen: grenzenWerte(m),
      minFont: m.minFont,
    };

    check(
      `Wenn zwei Aufgaben überfällig sind und ich /tv bei ${w}×${h} öffne, dann steht am Kopf nur „HausBoard“ und die Uhr (je 28 px), „Heute im Haus“ zählt ${ueberSoll} überfällig in Gelb, die überfällige Aufgabe („${a.titel}“) steht gelb in ihrer Spalte und in „Gemeinsam offen“ die zweite („${b.titel}“), ohne alten Kopfhinweis.`,
      res?.status() === 200 && errors.length === 0 && startOk,
      { startOk, errors, aRow, heuteZahl: m.heuteZahl, kopf: m.kopf, nav: m.nav, gelb: m.gelb },
    );

    check(
      `Wenn ich /tv bei ${w}×${h} mit Überfälligem ansehe, dann bleibt die Seite ohne Scrollen, mit Schrift ab 16 px, Zielen ab 56 px, Kontrast ab 4,5:1, nur Palettenfarben (Gelb nur für überfällig), ohne Blau und ohne Emojis.`,
      tvGrenzen(w, h, m),
      grenzenWerte(m),
    );

    if (w === 1280) {
      // Reduzierte Bewegung: harter Wechsel, keine Zeilenbewegung.
      const rmCtx = await browser.newContext({
        viewport: { width: w, height: h },
        storageState: TV_STATE,
        reducedMotion: "reduce",
        deviceScaleFactor: 1,
      });
      const rmPage = await rmCtx.newPage();
      await rmPage.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await rmPage.waitForSelector("[data-tvh-root]", { timeout: 30000 });
      await rmPage.waitForTimeout(400);
      const rm = await rmPage.evaluate(() => {
        const root = document.querySelector("[data-tvh-root]");
        const laufend = document.getAnimations().filter((a2) => a2.playState === "running").length;
        const proben = [".tvd__folie.is-active", ".tvd__ziel", ".tvd__task"].map((sel) => {
          const el = document.querySelector(sel);
          const cs = el ? getComputedStyle(el) : null;
          return { sel, transition: cs ? cs.transitionDuration : null, animation: cs ? cs.animationName : null };
        });
        return { reduziert: root?.getAttribute("data-tvh-reduced"), laufend, proben };
      });
      metrics["reduziert-start-1280x720"] = rm;
      check(
        "Wenn ich /tv mit Überfälligem bei 1280×720 und reduzierter Bewegung öffne, dann läuft keine Animation und kein Übergang (harter Wechsel).",
        rm.reduziert === "true" &&
          rm.laufend === 0 &&
          rm.proben.every((p) => p.animation === "none" && parseFloat(String(p.transition)) < 0.001),
        rm,
      );
      await rmCtx.close();
    }
    await ctx.close();
  }

  // ------------------------------- 3. Fernbedienung: kein alter Hinweis -----
  {
    const { ctx, page, res, errors } = await oeffne(browser, 1280, 720, "/tv");
    const m0 = await page.evaluate(analyse, "start");
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    const fokusSpiele = await page.evaluate(() => document.activeElement?.getAttribute?.("data-tvh-navid") ?? null);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    const zurueck = await page.evaluate(() => ({
      pfad: location.pathname,
      fokus: document.activeElement?.getAttribute?.("data-tvh-navid") ?? null,
    }));
    await page.keyboard.press("Enter");
    await page.waitForTimeout(250);
    const m1 = await page.evaluate(analyse, "start");
    metrics.fernbedienung = {
      fokusSpiele,
      zurueck,
      pausiert: m1.pausiert,
      pauseBis: m1.pauseBis,
      altHinweis: m1.altHinweis,
      pfad: new URL(page.url()).pathname,
    };
    check(
      "Wenn ich am TV auf /tv den Pfeil nach rechts und Zurück drücke, dann steht der Fokus wieder auf „Heute“ und die Seite bleibt /tv; OK pausiert die Show, und ein alter Hinweis „Offen ansehen“ erscheint nirgends.",
      res?.status() === 200 &&
        errors.length === 0 &&
        m0.altHinweis === false &&
        fokusSpiele === "spiele" &&
        zurueck.pfad === "/tv" &&
        zurueck.fokus === "heute" &&
        new URL(page.url()).pathname === "/tv" &&
        m1.pausiert === "true" &&
        Number(m1.pauseBis) > 0 &&
        m1.altHinweis === false,
      metrics.fernbedienung,
    );
    await ctx.close();
  }

  // --------------------------- 3b. Genau zwei Tage überfällig: eigene Ansage --
  await backlogEntfernen();
  await sleep(300);
  {
    const selina =
      (await prisma.person.findFirst({ where: { role: "ADMIN", name: "Selina" } })) ??
      (await prisma.person.findFirst({ where: { role: "ADMIN" }, orderBy: { rotationOrder: "asc" } }));
    const bereich = await prisma.area.findFirst({ where: { type: "SHARED" }, orderBy: { sortOrder: "asc" } });
    if (!selina || !bereich) throw new Error("Keine Daten für die Zwei-Tage-Aufgabe gefunden");
    tempId = `test-ueberfaellig-${Date.now()}`;
    const titel = "Testaufgabe zwei Tage";
    await prisma.task.create({
      data: {
        id: tempId,
        areaId: bereich.id,
        scope: "SHARED",
        title: titel,
        points: 1,
        mandatory: true,
        rhythm: "once",
        dueOn: addDays(DAY, -2),
        assigneeId: selina.id,
        sortOrder: 999,
      },
    });
    const erwartet = {
      id: tempId,
      raum: bereich.name,
      wer: selina.name,
      dauer: "seit 2 Tagen offen",
      satz: `${selina.name}: ${titel}, heute noch erledigen.`,
    };

    const offen = await oeffne(browser, 1280, 720, "/tv/offen");
    const mO = await offen.page.evaluate(analyse, "offen");
    await offen.page.screenshot({ path: path.join(OUT, "zwei-tage-tv-offen-1280x720.png") });
    const start = await oeffne(browser, 1280, 720, "/tv");
    const mS = await start.page.evaluate(analyse, "start");
    await start.page.screenshot({ path: path.join(OUT, "zwei-tage-tv-start-1280x720.png") });
    const rowS = mS.overdueRows.find((r) => r.id === tempId) ?? null;
    metrics.zweiTage = {
      erwartet,
      offen: { zustand: mO.zustand, zahlUeber: mO.zahlUeber, ansage: mO.ansage, ansageVorListe: mO.ansageVorListe },
      start: { heuteZahl: mS.heuteZahl, kopf: mS.kopf, row: rowS },
      grenzenOffen: grenzenWerte(mO),
      grenzenStart: grenzenWerte(mS),
    };
    check(
      "Wenn ich eine Aufgabe zwei Tage überfällig setze und /tv/offen öffne, dann stehen Raum, Person, Dauer („seit 2 Tagen offen“) und der Handlungssatz der Aufgabe da, und die Dia-Show zählt dieselbe Aufgabe als 1 überfällig in Gelb.",
      offen.res?.status() === 200 &&
        offen.errors.length === 0 &&
        start.res?.status() === 200 &&
        start.errors.length === 0 &&
        mO.zustand === "ueberfaellig" &&
        mO.zahlUeberAttr === "1" &&
        mO.zahlUeber === "1 überfällig" &&
        mO.ansage !== null &&
        mO.ansage.id === erwartet.id &&
        mO.ansage.raum === erwartet.raum &&
        mO.ansage.wer === erwartet.wer &&
        mO.ansage.dauer === erwartet.dauer &&
        mO.ansage.satz === erwartet.satz &&
        mO.ansage.satz.includes(titel) &&
        mO.ansageVorListe === true &&
        mS.heuteZahl !== null &&
        mS.heuteZahl.text === "1" &&
        mS.heuteZahl.color === "rgb(232, 195, 74)" &&
        rowS !== null &&
        rowS.cls.includes("is-overdue") &&
        rowS.titel === titel &&
        rowS.titelColor === "rgb(232, 195, 74)" &&
        mS.altHinweis === false &&
        mS.kopf !== null &&
        mS.kopf.rect.h === 84 &&
        mS.kopf.overflowX <= 1 &&
        tvGrenzen(1280, 720, mO) &&
        tvGrenzen(1280, 720, mS),
      metrics.zweiTage,
    );
    await offen.ctx.close();
    await start.ctx.close();
    await prisma.task.delete({ where: { id: tempId } }).catch(() => undefined);
    tempId = null;
    await sleep(300);
  }

  // ---------------- 3c. Sehr langer Titel: Kopf 84 px, Spalte bleibt sauber --
  await sleep(300);
  {
    const selina =
      (await prisma.person.findFirst({ where: { role: "ADMIN", name: "Selina" } })) ??
      (await prisma.person.findFirst({ where: { role: "ADMIN" }, orderBy: { rotationOrder: "asc" } }));
    const bereich = await prisma.area.findFirst({ where: { type: "SHARED" }, orderBy: { sortOrder: "asc" } });
    if (!selina || !bereich) throw new Error("Keine Daten für die Langtitel-Aufgabe gefunden");
    tempId = `test-ueberfaellig-lang-${Date.now()}`;
    await prisma.task.create({
      data: {
        id: tempId,
        areaId: bereich.id,
        scope: "SHARED",
        title: LONG_TITLE,
        points: 1,
        mandatory: true,
        rhythm: "once",
        dueOn: addDays(DAY, -2),
        assigneeId: selina.id,
        sortOrder: 999,
      },
    });

    const lang = {};
    for (const [w, h] of [
      [1280, 720],
      [1920, 1080],
    ]) {
      const start = await oeffne(browser, w, h, "/tv");
      const m = await start.page.evaluate(analyse, "start");
      await start.page.screenshot({ path: path.join(OUT, `langer-titel-tv-start-${w}x${h}.png`) });
      const row = m.overdueRows.find((r) => r.id === tempId) ?? null;
      lang[`${w}x${h}`] = { kopf: m.kopf, heuteZahl: m.heuteZahl, row, titelClamp: m.titelClamp, grenzen: grenzenWerte(m) };
      const rowOk =
        row !== null &&
        row.flag === "true" &&
        row.titel === LONG_TITLE &&
        row.titelColor === "rgb(232, 195, 74)" &&
        row.rect.x >= 0 &&
        row.rect.r <= w &&
        row.rect.b <= h - 88 &&
        row.rect.y >= 84;
      const kopfOk =
        m.kopf !== null && m.kopf.rect.h === 84 && m.kopf.overflowX <= 1 && m.kopf.uhr.length >= 4;
      const clampOk =
        m.titelClamp !== null &&
        m.titelClamp.lineClamp === "2" &&
        m.titelClamp.textOverflow === "ellipsis" &&
        m.titelClamp.whiteSpace === "normal";
      check(
        `Wenn ich eine Aufgabe mit sehr langem Titel überfällig setze, und ich öffne /tv bei ${w}×${h}, dann bleibt der Kopf 84 px, die Aufgabe steht gelb in ihrer Spalte (höchstens 2 Zeilen mit Auslassung) und nichts läuft über oder scrollt.`,
        start.res?.status() === 200 &&
          start.errors.length === 0 &&
          m.heuteZahl !== null &&
          m.heuteZahl.text === "1" &&
          m.heuteZahl.color === "rgb(232, 195, 74)" &&
          rowOk &&
          kopfOk &&
          clampOk &&
          tvGrenzen(w, h, m),
        { kopf: m.kopf, heuteZahl: m.heuteZahl, row, titelClamp: m.titelClamp, grenzen: grenzenWerte(m), errors: start.errors },
      );
      await start.ctx.close();
    }

    const offen = await oeffne(browser, 1280, 720, "/tv/offen");
    const mO = await offen.page.evaluate(analyse, "offen");
    await offen.page.screenshot({ path: path.join(OUT, "langer-titel-tv-offen-1280x720.png") });
    await offen.ctx.close();
    const ansageOk =
      mO.ansage !== null &&
      mO.ansage.satz === `${selina.name}: ${LONG_TITLE}, heute noch erledigen.` &&
      mO.ansage.satz.endsWith(`${LONG_TITLE}, heute noch erledigen.`) &&
      mO.ansageVorListe === true;
    metrics.langerTitel = {
      titel: LONG_TITLE,
      laenge: LONG_TITLE.length,
      start: lang,
      offen: { zustand: mO.zustand, zahlUeber: mO.zahlUeber, ansage: mO.ansage, ansageVorListe: mO.ansageVorListe, grenzen: grenzenWerte(mO) },
    };
    check(
      "Wenn eine Aufgabe mit sehr langem Titel überfällig ist und ich /tv/offen bei 1280×720 öffne, dann steht dort der vollständige Titel im Handlungssatz, ohne Scrollen und ohne Überlauf.",
      offen.res?.status() === 200 && offen.errors.length === 0 && ansageOk && tvGrenzen(1280, 720, mO),
      metrics.langerTitel.offen,
    );
    await prisma.task.delete({ where: { id: tempId } }).catch(() => undefined);
    tempId = null;
    await sleep(300);
  }

  // ------------------------------- 4. Nichts überfällig: ruhig --------------
  await sleep(150);

  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, res, errors } = await oeffne(browser, w, h, "/tv");
    const m = await page.evaluate(analyse, "start");
    await page.screenshot({ path: path.join(OUT, `ohne-hinweis-tv-start-${w}x${h}.png`) });

    const ruhigOk =
      m.altHinweis === false &&
      m.kopf !== null &&
      m.kopf.marke === "HausBoard" &&
      m.kopf.rect.h === 84 &&
      m.kopf.uhr.length >= 4 &&
      m.kopf.overflowX <= 1 &&
      m.heuteZahl !== null &&
      m.heuteZahl.text === "0" &&
      !m.heuteZahl.cls.includes("is-overdue") &&
      m.heuteZahl.color !== "rgb(232, 195, 74)" &&
      m.overdueRows.length === 0 &&
      m.gelbAnzahl === 0 &&
      m.nav.anzahl === 3 &&
      m.nav.fokus === "heute";
    metrics[`ohne-${w}x${h}`] = {
      status: res?.status(),
      kopf: m.kopf,
      heuteZahl: m.heuteZahl,
      overdueRows: m.overdueRows.length,
      gelbAnzahl: m.gelbAnzahl,
      grenzen: grenzenWerte(m),
    };

    check(
      `Wenn keine Aufgabe überfällig ist, dann zeigt /tv bei ${w}×${h} weder alten Kopfhinweis noch Gelb: „Heute im Haus“ steht auf 0, keine Aufgabe ist als überfällig markiert, und Wortzeichen und Uhr stehen ruhig (84 px Kopf).`,
      res?.status() === 200 && errors.length === 0 && ruhigOk && tvGrenzen(w, h, m),
      { kopf: m.kopf, heuteZahl: m.heuteZahl, overdueRows: m.overdueRows, grenzen: grenzenWerte(m), errors },
    );
    await ctx.close();
  }

  {
    const { ctx, page, res, errors } = await oeffne(browser, 1280, 720, "/tv/offen");
    const m = await page.evaluate(analyse, "offen");
    await page.screenshot({ path: path.join(OUT, "ohne-ueberfaellig-tv-offen-1280x720.png") });
    metrics.ohneOffen = {
      status: res?.status(),
      zustand: m.zustand,
      zahlUeber: m.zahlUeber,
      satz: m.satz,
      ansage: m.ansage,
      rows: m.rows.length,
      grenzen: grenzenWerte(m),
    };
    check(
      "Wenn keine Aufgabe überfällig ist und ich am TV auf /tv/offen bin, dann erscheint keine Ansage, sondern ruhig „Nichts überfällig“.",
      res?.status() === 200 &&
        errors.length === 0 &&
        m.zustand === "ruhig" &&
        m.ansage === null &&
        m.zahlUeber === "Nichts überfällig" &&
        m.satz.startsWith("Nichts überfällig") &&
        tvGrenzen(1280, 720, m),
      metrics.ohneOffen,
    );
    await ctx.close();
  }
} catch (error) {
  check("Wenn der Prüflauf durchläuft, dann endet er ohne unerwarteten Fehler.", false, { error: String(error?.stack ?? error) });
} finally {
  if (tempId) await prisma.task.delete({ where: { id: tempId } }).catch(() => undefined);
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
fs.writeFileSync(path.join("tmp", "tv-ueberfaellig-check.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures.map((f) => f.sentence), null, 2));
  process.exit(1);
}
