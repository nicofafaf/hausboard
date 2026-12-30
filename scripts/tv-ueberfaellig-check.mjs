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
 *  - auf /tv erscheint der dezente Hinweis in der Kopfzeile („2 überfällig ·
 *    Offen ansehen“) mit Ziel /tv/offen; Pfeil runter holt ihn in den Fokus,
 *    Enter öffnet /tv/offen mit der Ansage, Escape führt zurück zu /tv.
 *  - 1280×720 und 1920×1080: kein Scrollen, Schrift ab 28 px, Ziele ab 56 px,
 *    Kontrast ab 4,5:1, nur Palettenfarben, kein Blau, keine Emojis, ruhig bei
 *    reduzierter Bewegung.
 *  - Testdaten wieder entfernt (nichts überfällig): /tv zeigt keinen Hinweis,
 *    /tv/offen zeigt keine Ansage, sondern „Nichts überfällig“.
 *
 * Die Testdaten (alte Erledigungen, vorübergehende Zuständigkeit) werden nur
 * für diesen Lauf in die Prüf-Datenbank geschrieben und danach wieder
 * entfernt (bestehende Zeilen werden wiederhergestellt).
 *
 * Aufruf: node scripts/tv-ueberfaellig-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 *
 * Live-Modus (gegen https://hausnsu.de, ohne Datenbankzugriff):
 *   LIVE_BASE=https://hausnsu.de LIVE_ADMIN_STATE=tmp/am-live-state.json node scripts/tv-ueberfaellig-check.mjs
 * Legt als Admin über /verwalten eine einmalige Aufgabe mit Fälligkeit vor zwei
 * Tagen an (kurzer und sehr langer Titel), prüft Hinweis auf /tv und Ansage
 * auf /tv/offen, und löscht die Aufgabe danach wieder (Papierkorb). Nur wenn
 * vorher keine Aufgabe überfällig ist, startet der Lauf.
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
      : document.querySelector(".tvh[data-tvh-root]");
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

  const head = root.querySelector(".tvh__head");
  const hero = root.querySelector(".tvh__hero");
  const hintEl = root.querySelector("[data-tvh-overdue]");
  const dateEl = root.querySelector(".tvh__date");
  const markEl = root.querySelector(".tvh__mark");
  const aufgabeEl = hintEl?.querySelector("[data-tvh-overdue-aufgabe]") ?? null;
  const aufgabeCS = aufgabeEl ? getComputedStyle(aufgabeEl) : null;
  const aufgabeRect = aufgabeEl?.getBoundingClientRect() ?? null;
  const aufgabeZeile = aufgabeCS ? parseFloat(aufgabeCS.lineHeight) || parseFloat(aufgabeCS.fontSize) * 1.1 : 0;
  const hint = hintEl
    ? {
        anzahl: hintEl.getAttribute("data-tvh-overdue"),
        aufgabe: txt(hintEl, "[data-tvh-overdue-aufgabe]"),
        text: (hintEl.textContent ?? "").replace(/\s+/g, " ").trim(),
        href: hintEl.getAttribute("href"),
        tag: hintEl.tagName,
        px: parseFloat(getComputedStyle(hintEl).fontSize),
        rect: rect(hintEl),
        // Kopfbereich: Wortzeichen-/Datum-Zeile oder Titelzeile mit „Heute“.
        imKopf: Boolean((head && head.contains(hintEl)) || (hero && hero.contains(hintEl))),
        // Einzeiligkeit: Zeilen des Aufgabentitels und ob er mit „…“ gekürzt ist.
        aufgabeZeilen: aufgabeRect && aufgabeZeile ? Math.round(aufgabeRect.height / aufgabeZeile) : null,
        aufgabeHoehe: aufgabeRect ? Math.round(aufgabeRect.height) : null,
        aufgabeGekuerzt: aufgabeEl ? aufgabeEl.scrollWidth > aufgabeEl.clientWidth + 1 : null,
        aufgabeNowrap: aufgabeCS ? aufgabeCS.whiteSpace === "nowrap" : null,
        aufgabeAuslassung: aufgabeCS ? aufgabeCS.textOverflow === "ellipsis" : null,
      }
    : null;
  return {
    ...basis,
    hint,
    fokusAufHinweis: hintEl !== null && document.activeElement === hintEl,
    kopf: head
      ? {
          rect: rect(head),
          text: (head.innerText ?? "").replace(/\s+/g, " ").trim(),
          overflowX: head.scrollWidth - head.clientWidth,
          datumGekuerzt: dateEl ? dateEl.scrollWidth > dateEl.clientWidth + 1 : null,
          datum: txt(head, ".tvh__date"),
          uhr: txt(head, ".tvh__clock"),
          marke: markEl ? txt(head, ".tvh__mark") || "marke" : null,
        }
      : null,
    hero: hero
      ? {
          rect: rect(hero),
          text: (hero.innerText ?? "").replace(/\s+/g, " ").trim(),
          overflowX: hero.scrollWidth - hero.clientWidth,
        }
      : null,
    ansicht: root.getAttribute("data-tvh-view"),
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

const LIVE = Boolean(process.env.LIVE_BASE);
const LONG_TITLE = "Testaufgabe mit sehr langem Titel für die Kopfzeile am Fernseher, der nicht umbrechen darf und mit Auslassung endet";
let BASE = "";
let TV_STATE = null;

// --- Live: Aufgabe über /verwalten anlegen und wieder entfernen ------------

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

async function liveSeiteOeffnen(browser, breite, hoehe, pfad) {
  const { ctx, page, errors } = await liveKontext(browser, breite, hoehe, null);
  const res = await page.goto(`${BASE}${pfad}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  if (pfad === "/tv/offen") {
    await page.waitForSelector("[data-tvof-root]", { timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector("[data-tvof-datum]")?.textContent ?? "").trim().length > 0, null, { timeout: 8000 }).catch(() => {});
  } else {
    await page.waitForSelector(".tvh[data-tvh-root]", { timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector(".tvh__clock")?.textContent ?? "").trim().length > 0, null, { timeout: 8000 }).catch(() => {});
  }
  await page.waitForTimeout(500);
  return { ctx, page, res, errors };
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

async function liveLauf() {
  const outDir = path.join("tmp", "tv-ueberfaellig-live");
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch(LAUNCH);
  let auf = null;
  try {
    const vor = await liveSeiteOeffnen(browser, 1280, 720, "/tv/offen");
    const mVor = await vor.page.evaluate(analyse, "offen");
    await vor.ctx.close();
    metrics.vorher = { zustand: mVor.zustand, zahlUeber: mVor.zahlUeber, ansage: mVor.ansage?.satz ?? null };
    if (!(mVor.zustand === "ruhig" && mVor.ansage === null)) {
      check(
        "Wenn ich den Live-Lauf starte, dann ist auf /tv/offen vor dem Anlegen der Testaufgabe keine Aufgabe überfällig (sonst würde der Test echte Aufgaben verändern).",
        false,
        metrics.vorher,
      );
      return;
    }

    // --- 1. Zwei Tage überfällig (kurzer Titel), live angelegt über /verwalten
    const titelA = "Testaufgabe live zwei Tage";
    const faellig = addDays(DAY, -2);
    auf = await liveAufgabeAnlegen(browser, titelA, faellig);
    const offen = await liveSeiteOeffnen(browser, 1280, 720, "/tv/offen");
    const mO = await offen.page.evaluate(analyse, "offen");
    await offen.page.screenshot({ path: path.join(outDir, "zwei-tage-tv-offen-1280x720.png") });
    await offen.ctx.close();
    const start = await liveSeiteOeffnen(browser, 1280, 720, "/tv");
    await start.page.waitForSelector("[data-tvh-overdue]", { timeout: 15000 }).catch(() => undefined);
    await start.page.waitForTimeout(300);
    const mS = await start.page.evaluate(analyse, "start");
    await start.page.screenshot({ path: path.join(outDir, "zwei-tage-tv-start-1280x720.png") });
    await start.ctx.close();

    const ansage = mO.ansage;
    const ansageOk =
      ansage !== null &&
      ansage.id.length > 0 &&
      ansage.raum.length > 0 &&
      ansage.wer.length > 0 &&
      ansage.dauer === "seit 2 Tagen offen" &&
      ansage.meta === `${ansage.raum} · ${ansage.wer} · ${ansage.dauer}` &&
      ansage.satz === `${ansage.wer}: ${titelA}, heute noch erledigen.`;
    const hintOk =
      mS.hint !== null &&
      mS.hint.anzahl === "1" &&
      mS.hint.aufgabe === titelA &&
      mS.hint.text === `1 überfällig · ${titelA} · Offen ansehen` &&
      mS.hint.href === "/tv/offen" &&
      mS.hint.imKopf === true;
    metrics.liveZweiTage = {
      angelegt: titelA,
      faellig,
      offen: { zustand: mO.zustand, zahlUeber: mO.zahlUeber, ansage, ansageVorListe: mO.ansageVorListe },
      start: { hint: mS.hint, kopf: mS.kopf, hero: mS.hero },
      grenzenOffen: grenzenWerte(mO),
      grenzenStart: grenzenWerte(mS),
    };
    check(
      "Wenn ich live eine Aufgabe zwei Tage überfällig setze und /tv/offen öffne, dann stehen Raum, Person, Dauer („seit 2 Tagen offen“) und der Handlungssatz der Aufgabe da, und der Kopfhinweis auf /tv nennt dieselbe Aufgabe.",
      mO.zustand === "ueberfaellig" &&
        mO.zahlUeberAttr === "1" &&
        mO.zahlUeber === "1 überfällig" &&
        mO.ansageVorListe === true &&
        ansageOk &&
        hintOk &&
        mS.kopf !== null &&
        mS.kopf.overflowX <= 1 &&
        mS.kopf.datumGekuerzt === false &&
        mS.hero !== null &&
        mS.hero.overflowX <= 1 &&
        tvGrenzen(1280, 720, mO) &&
        tvGrenzen(1280, 720, mS),
      metrics.liveZweiTage,
    );
    const wegA = await liveAufgabeEntfernen(auf);
    auf = null;
    metrics.liveAufraeumenA = wegA;
    await sleep(400);

    // --- 2. Sehr langer Titel: Kopf bleibt 44 px, Datum ganz, Titel einzeilig
    auf = await liveAufgabeAnlegen(browser, LONG_TITLE, faellig);
    const lang = {};
    for (const [w, h] of [
      [1280, 720],
      [1920, 1080],
    ]) {
      const s = await liveSeiteOeffnen(browser, w, h, "/tv");
      await s.page.waitForSelector("[data-tvh-overdue]", { timeout: 15000 }).catch(() => undefined);
      await s.page.waitForTimeout(300);
      const m = await s.page.evaluate(analyse, "start");
      await s.page.screenshot({ path: path.join(outDir, `langer-titel-tv-start-${w}x${h}.png`) });
      await s.ctx.close();
      lang[`${w}x${h}`] = { hint: m.hint, kopf: m.kopf, hero: m.hero, grenzen: grenzenWerte(m), ok: tvGrenzen(w, h, m) };
      const hintOkLang =
        m.hint !== null &&
        m.hint.anzahl === "1" &&
        m.hint.aufgabe === LONG_TITLE &&
        m.hint.text === `1 überfällig · ${LONG_TITLE} · Offen ansehen` &&
        m.hint.imKopf === true &&
        m.hint.rect.h === 56 &&
        m.hint.rect.w >= 56 &&
        m.hint.px >= 28 &&
        m.hint.aufgabeNowrap === true &&
        m.hint.aufgabeAuslassung === true &&
        m.hint.aufgabeZeilen === 1 &&
        m.hint.aufgabeGekuerzt === true;
      const kopfOk =
        m.kopf !== null &&
        m.kopf.rect.h === 44 &&
        m.kopf.overflowX <= 1 &&
        m.kopf.datumGekuerzt === false &&
        m.kopf.datum.length > 8 &&
        m.hero !== null &&
        m.hero.rect.h === (w === 1280 ? 56 : 63) &&
        m.hero.overflowX <= 1;
      check(
        `Wenn ich eine Aufgabe mit sehr langem Titel überfällig setze, und ich öffne /tv bei ${w}×${h}, dann bleibt der Kopf 44 px, das Datum ist ganz sichtbar und der Titel bricht nicht um.`,
        hintOkLang && kopfOk && tvGrenzen(w, h, m),
        { hint: m.hint, kopf: m.kopf, hero: m.hero, grenzen: grenzenWerte(m) },
      );
    }
    const offenLang = await liveSeiteOeffnen(browser, 1280, 720, "/tv/offen");
    const mOL = await offenLang.page.evaluate(analyse, "offen");
    await offenLang.page.screenshot({ path: path.join(outDir, "langer-titel-tv-offen-1280x720.png") });
    await offenLang.ctx.close();
    const ansageLangOk =
      mOL.ansage !== null &&
      mOL.ansage.satz.endsWith(`${LONG_TITLE}, heute noch erledigen.`) &&
      mOL.ansageVorListe === true;
    metrics.liveLangerTitel = { titel: LONG_TITLE, start: lang, offen: { zustand: mOL.zustand, zahlUeber: mOL.zahlUeber, ansage: mOL.ansage, ansageVorListe: mOL.ansageVorListe, grenzen: grenzenWerte(mOL) } };
    check(
      "Wenn eine Aufgabe mit sehr langem Titel live überfällig ist und ich /tv/offen bei 1280×720 öffne, dann steht dort der vollständige Titel im Handlungssatz, ohne Scrollen und ohne Überlauf.",
      ansageLangOk && tvGrenzen(1280, 720, mOL),
      metrics.liveLangerTitel.offen,
    );
    const wegB = await liveAufgabeEntfernen(auf);
    auf = null;
    metrics.liveAufraeumenB = wegB;
    await sleep(400);

    // --- 3. Aufgeräumt: /tv/offen wieder ruhig, /tv ohne Hinweis
    const nach = await liveSeiteOeffnen(browser, 1280, 720, "/tv/offen");
    const mNach = await nach.page.evaluate(analyse, "offen");
    await nach.ctx.close();
    const nachTv = await liveSeiteOeffnen(browser, 1280, 720, "/tv");
    await nachTv.page.waitForTimeout(500);
    const mNachTv = await nachTv.page.evaluate(analyse, "start");
    await nachTv.ctx.close();
    metrics.liveNachher = { ueber: { zustand: mNach.zustand, zahlUeber: mNach.zahlUeber }, hinweis: mNachTv.hint?.text ?? null };
    check(
      "Wenn der Live-Lauf die Testaufgaben wieder entfernt hat, dann zeigt /tv/offen wieder „Nichts überfällig“ und /tv keinen Hinweis.",
      wegA.entfernt === true &&
        wegB.entfernt === true &&
        mNach.zustand === "ruhig" &&
        mNach.ansage === null &&
        mNachTv.hint === null,
      { wegA, wegB, nachher: metrics.liveNachher },
    );
  } finally {
    if (auf) {
      const weg = await liveAufgabeEntfernen(auf).catch((e) => ({ entfernt: false, fehler: String(e?.message ?? e) }));
      metrics.liveNotaufraeumen = weg;
    }
    await browser.close().catch(() => undefined);
  }
}

if (LIVE) {
  BASE = process.env.LIVE_BASE.replace(/\/+$/, "");
  TV_STATE = process.env.LIVE_ADMIN_STATE ?? "tmp/am-live-state.json";
  await liveLauf();
} else {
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
    await page.waitForSelector(".tvh[data-tvh-root]", { timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector(".tvh__clock")?.textContent ?? "").trim().length > 0, null, { timeout: 8000 }).catch(() => {});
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

  // ------------------------------- 2. /tv: Hinweis in der Kopfzeile ---------
  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, res, errors } = await oeffne(browser, w, h, "/tv");
    await page.waitForSelector("[data-tvh-overdue]", { timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(300);
    const m = await page.evaluate(analyse, "start");
    await page.screenshot({ path: path.join(OUT, `hinweis-tv-start-${w}x${h}.png`) });

    const hintOk =
      m.hint !== null &&
      m.hint.tag === "A" &&
      m.hint.anzahl === String(ueberSoll) &&
      m.hint.aufgabe === a.titel &&
      m.hint.text === `${ueberSoll} überfällig · ${a.titel} · Offen ansehen` &&
      m.hint.href === "/tv/offen" &&
      m.hint.imKopf === true &&
      m.hint.rect.w >= 56 &&
      m.hint.rect.h >= 56 &&
      m.hint.px >= 28 &&
      m.kopf !== null &&
      m.kopf.overflowX <= 1 &&
      m.kopf.datumGekuerzt === false &&
      m.kopf.datum.length > 8 &&
      m.hero !== null &&
      m.hero.overflowX <= 1 &&
      m.hero.text.includes(a.titel) &&
      m.hero.text.includes("Offen ansehen");
    metrics[`start-${w}x${h}`] = {
      status: res?.status(),
      hint: m.hint,
      kopf: m.kopf,
      ansicht: m.ansicht,
      grenzen: grenzenWerte(m),
    };

    check(
      `Wenn mindestens eine Aufgabe überfällig ist und ich am TV bei ${w}×${h} auf /tv bin, dann sehe ich im Kopfbereich (Titelzeile) den dezenten Hinweis „${ueberSoll} überfällig · ${a.titel} · Offen ansehen“ mit Ziel /tv/offen, ganz im Bild und ohne Überlauf.`,
      res?.status() === 200 && errors.length === 0 && hintOk,
      { hint: m.hint, kopf: m.kopf, errors },
    );

    check(
      `Wenn ich den Hinweis auf /tv bei ${w}×${h} sehe, dann bleibt die Seite ohne Scrollen, mit Schrift ab 28 px, Zielen ab 56 px, Kontrast ab 4,5:1, nur Palettenfarben, ohne Blau und ohne Emojis.`,
      tvGrenzen(w, h, m),
      grenzenWerte(m),
    );

    if (w === 1280) {
      // Reduzierte Bewegung: auch der Hinweis steht ruhig.
      const rmCtx = await browser.newContext({
        viewport: { width: w, height: h },
        storageState: TV_STATE,
        reducedMotion: "reduce",
        deviceScaleFactor: 1,
      });
      const rmPage = await rmCtx.newPage();
      await rmPage.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await rmPage.waitForSelector("[data-tvh-overdue]", { timeout: 15000 }).catch(() => undefined);
      await rmPage.waitForTimeout(400);
      const rm = await rmPage.evaluate(() => {
        const laufend = document.getAnimations().filter((a2) => a2.playState === "running").length;
        const proben = [".tvh__overdue", ".tvh__navbtn", ".tvh__title"].map((sel) => {
          const el = document.querySelector(sel);
          const cs = el ? getComputedStyle(el) : null;
          return { sel, transition: cs ? cs.transitionDuration : null, animation: cs ? cs.animationName : null };
        });
        return { laufend, proben };
      });
      metrics["reduziert-start-1280x720"] = rm;
      check(
        "Wenn ich /tv mit dem Hinweis bei 1280×720 und reduzierter Bewegung öffne, dann läuft keine Animation und kein Übergang.",
        rm.laufend === 0 && rm.proben.every((p) => p.animation === "none" && parseFloat(String(p.transition)) < 0.001),
        rm,
      );
      await rmCtx.close();
    }
    await ctx.close();
  }

  // ------------------------------- 3. Fernbedienung: Pfeil + Enter, Esc -----
  {
    const { ctx, page, errors } = await oeffne(browser, 1280, 720, "/tv");
    await page.waitForSelector("[data-tvh-overdue]", { timeout: 15000 });
    await page.waitForTimeout(300);
    await page.keyboard.press("ArrowDown");
    const fokusOk = await waitFor(
      () => page.evaluate(() => document.activeElement?.hasAttribute?.("data-tvh-overdue") === true),
      4000,
    );
    await page.screenshot({ path: path.join(OUT, "hinweis-fokus-1280x720.png") });
    await page.keyboard.press("Enter");
    let zielPfad = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv/offen", { timeout: 15000 });
      zielPfad = new URL(page.url()).pathname;
    } catch {
      zielPfad = new URL(page.url()).pathname;
    }
    await page.waitForSelector("[data-tvof-root]", { timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(500);
    const mOffen = await page.evaluate(analyse, "offen");
    await page.screenshot({ path: path.join(OUT, "hinweis-enter-tv-offen-1280x720.png") });
    await page.keyboard.press("Escape");
    let zurueckPfad = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv", { timeout: 15000 });
      zurueckPfad = new URL(page.url()).pathname;
    } catch {
      zurueckPfad = new URL(page.url()).pathname;
    }
    await page.waitForSelector(".tvh[data-tvh-root]", { timeout: 15000 }).catch(() => undefined);
    await page.waitForSelector("[data-tvh-overdue]", { timeout: 15000 }).catch(() => undefined);
    await page.waitForTimeout(400);
    const mZurueck = await page.evaluate(analyse, "start");
    metrics.fernbedienung = {
      fokusOk,
      zielPfad,
      ansage: mOffen.ansage,
      ansageVorListe: mOffen.ansageVorListe,
      zurueckPfad,
      hinweisZurueck: mZurueck.hint,
      errors,
    };
    check(
      "Wenn eine Aufgabe überfällig ist und ich am TV auf /tv den Pfeil nach unten und Enter drücke, dann öffnet sich /tv/offen mit der Ansage, und Escape führt ruhig zurück zu /tv mit dem Hinweis.",
      fokusOk &&
        zielPfad === "/tv/offen" &&
        !mOffen.missing &&
        mOffen.ansage !== null &&
        mOffen.ansage.satz === a.satz &&
        mOffen.ansageVorListe === true &&
        zurueckPfad === "/tv" &&
        mZurueck.hint !== null &&
        mZurueck.hint.anzahl === String(ueberSoll) &&
        errors.length === 0,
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
    await start.page.waitForSelector("[data-tvh-overdue]", { timeout: 15000 }).catch(() => undefined);
    await start.page.waitForTimeout(300);
    const mS = await start.page.evaluate(analyse, "start");
    await start.page.screenshot({ path: path.join(OUT, "zwei-tage-tv-start-1280x720.png") });
    metrics.zweiTage = {
      erwartet,
      offen: { zustand: mO.zustand, zahlUeber: mO.zahlUeber, ansage: mO.ansage, ansageVorListe: mO.ansageVorListe },
      start: { hint: mS.hint, kopf: mS.kopf },
      grenzenOffen: grenzenWerte(mO),
      grenzenStart: grenzenWerte(mS),
    };
    check(
      "Wenn ich eine Aufgabe zwei Tage überfällig setze und /tv/offen öffne, dann stehen Raum, Person, Dauer („seit 2 Tagen offen“) und der Handlungssatz der Aufgabe da, und der Kopfhinweis auf /tv nennt dieselbe Aufgabe.",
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
        mS.hint !== null &&
        mS.hint.anzahl === "1" &&
        mS.hint.aufgabe === titel &&
        mS.hint.text === `1 überfällig · ${titel} · Offen ansehen` &&
        mS.hint.href === "/tv/offen" &&
        mS.hint.imKopf === true &&
        mS.kopf !== null &&
        mS.kopf.overflowX <= 1 &&
        mS.kopf.datumGekuerzt === false &&
        mS.hero !== null &&
        mS.hero.overflowX <= 1 &&
        mS.hero.text.includes(titel) &&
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

  // ---------------- 3c. Sehr langer Titel: Kopf 44 px, Datum ganz, einzeilig --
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
      await start.page.waitForSelector("[data-tvh-overdue]", { timeout: 15000 }).catch(() => undefined);
      await start.page.waitForTimeout(300);
      const m = await start.page.evaluate(analyse, "start");
      await start.page.screenshot({ path: path.join(OUT, `langer-titel-tv-start-${w}x${h}.png`) });
      await start.ctx.close();
      lang[`${w}x${h}`] = { hint: m.hint, kopf: m.kopf, hero: m.hero, grenzen: grenzenWerte(m) };
      const hintOk =
        m.hint !== null &&
        m.hint.anzahl === "1" &&
        m.hint.aufgabe === LONG_TITLE &&
        m.hint.text === `1 überfällig · ${LONG_TITLE} · Offen ansehen` &&
        m.hint.href === "/tv/offen" &&
        m.hint.imKopf === true &&
        m.hint.rect.h === 56 &&
        m.hint.rect.w >= 56 &&
        m.hint.px >= 28 &&
        m.hint.aufgabeNowrap === true &&
        m.hint.aufgabeAuslassung === true &&
        m.hint.aufgabeZeilen === 1 &&
        m.hint.aufgabeGekuerzt === true;
      const kopfOk =
        m.kopf !== null &&
        m.kopf.rect.h === 44 &&
        m.kopf.overflowX <= 1 &&
        m.kopf.datumGekuerzt === false &&
        m.kopf.datum.length > 8 &&
        m.hero !== null &&
        m.hero.rect.h === (w === 1280 ? 56 : 63) &&
        m.hero.overflowX <= 1;
      const ok = start.res?.status() === 200 && start.errors.length === 0 && hintOk && kopfOk && tvGrenzen(w, h, m);
      check(
        `Wenn ich eine Aufgabe mit sehr langem Titel überfällig setze, und ich öffne /tv bei ${w}×${h}, dann bleibt der Kopf 44 px, das Datum ist ganz sichtbar und der Titel bricht nicht um.`,
        ok,
        { hint: m.hint, kopf: m.kopf, hero: m.hero, grenzen: grenzenWerte(m), errors: start.errors },
      );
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
      "Wenn eine Aufgabe mit sehr langem Titel überfällig ist und ich /tv/offen bei 1280×720 öffne, dann steht der vollständige Titel im Handlungssatz, ohne Scrollen und ohne Überlauf.",
      offen.res?.status() === 200 && offen.errors.length === 0 && ansageOk && tvGrenzen(1280, 720, mO),
      metrics.langerTitel.offen,
    );
    await prisma.task.delete({ where: { id: tempId } }).catch(() => undefined);
    tempId = null;
    await sleep(300);
  }

  // ------------------------------- 4. Nichts überfällig: kein Hinweis -------
  await sleep(150);

  for (const [w, h] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const { ctx, page, res, errors } = await oeffne(browser, w, h, "/tv");
    await page.waitForTimeout(500);
    const m = await page.evaluate(analyse, "start");
    await page.screenshot({ path: path.join(OUT, `ohne-hinweis-tv-start-${w}x${h}.png`) });

    const kopfRuhig =
      m.hint === null &&
      m.kopf !== null &&
      !m.kopf.text.includes("überfällig") &&
      !m.kopf.text.includes("Offen ansehen") &&
      m.kopf.text.includes("HAUSBOARD") &&
      m.kopf.datum.length > 8 &&
      m.kopf.uhr.length >= 4 &&
      m.kopf.overflowX <= 1 &&
      m.kopf.datumGekuerzt === false &&
      m.hero !== null &&
      m.hero.overflowX <= 1 &&
      !m.hero.text.includes("überfällig") &&
      !m.hero.text.includes("Offen ansehen");
    metrics[`ohne-${w}x${h}`] = {
      status: res?.status(),
      hint: m.hint,
      kopf: m.kopf,
      grenzen: grenzenWerte(m),
    };

    check(
      `Wenn keine Aufgabe überfällig ist, dann erscheint auf /tv bei ${w}×${h} kein Hinweis in der Kopfzeile, und Wortzeichen, Datum und Uhr stehen ruhig wie zuvor.`,
      res?.status() === 200 && errors.length === 0 && kopfRuhig && tvGrenzen(w, h, m),
      { hint: m.hint, kopf: m.kopf, grenzen: grenzenWerte(m), errors },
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
