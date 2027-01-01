#!/usr/bin/env node
/**
 * W2-Dia-Show am TV (/tv): Folien, Takt, Überblendung, Pause, Leiste, Fokus,
 * Pfeiltasten, Zurück, ruhige Bewegung, Farben und Maße bei 1280×720 und
 * 1920×1080. Kurz: Szenarien 1–7 aus Kapitel W2.
 *
 * Aufruf: node scripts/tv-diashow-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { startTvCheck } from "./lib/tv-check-env.mjs";

fs.mkdirSync(path.join("screenshots", "tv-diashow"), { recursive: true });

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 700)}`}`);
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const TV_STATE = kit.states.TV_STATE;

// Eine überfällige Aufgabe (einmalig, vor zwei Tagen fällig, Selina) für die Gelb-Prüfung.
const prisma = new PrismaClient({ datasourceUrl: kit.env.DATABASE_URL });
const heuteBerlin = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin" }).format(new Date());
const vorZwei = new Date(`${heuteBerlin}T12:00:00Z`);
vorZwei.setUTCDate(vorZwei.getUTCDate() - 2);
const faelligAm = vorZwei.toISOString().slice(0, 10);
const testId = `test-w2-ueberfaellig-${Date.now()}`;
const selina = await prisma.person.findFirst({ where: { name: "Selina" } });
const bereich = await prisma.area.findFirst({ where: { type: "SHARED" }, orderBy: { sortOrder: "asc" } });
if (selina && bereich) {
  await prisma.task.create({
    data: {
      id: testId,
      areaId: bereich.id,
      scope: "SHARED",
      title: "Testaufgabe überfällig",
      points: 5,
      mandatory: true,
      rhythm: "once",
      dueOn: faelligAm,
      assigneeId: selina.id,
      sortOrder: 999,
    },
  });
}
const aufraeumen = async () => {
  await prisma.task.deleteMany({ where: { id: testId } }).catch(() => {});
  await prisma.$disconnect().catch(() => {});
};

let browser = null;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

  // ---------- 1. Folien, Reihenfolge, Takt, Überblendung ----------
  const ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    storageState: TV_STATE,
    locale: "de-DE",
  });
  // W13: Begrüßung/Auftritt als gesehen markieren, damit nur die Dia-Show gemessen wird.
  await ctx.addInitScript(() => {
    try {
      const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      window.localStorage.setItem("hausboard.auftritt.tv.v1", tag);
      window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));
  await page.clock.install({ time: new Date("2026-12-30T10:00:00Z") });
  await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  await sleep(300);

  const folien = await page.$$eval("[data-tvh-folie]", (els) => els.map((el) => el.getAttribute("data-tvh-folie")));
  check(
    "Szenario 1: /tv zeigt die sechs Folientypen in fester Reihenfolge.",
    JSON.stringify(folien) ===
      JSON.stringify(["wer-was", "was-kommt", "heute-im-haus", "gemeinsam", "ruhiges-bild", "uhr"]),
    { folien },
  );

  const view = () => page.getAttribute("[data-tvh-root]", "data-tvh-view");
  const idx = () => page.getAttribute("[data-tvh-root]", "data-tvh-slide-index");
  check("Szenario 1: Die Dia-Show startet mit „Wer hat was“ auf Folie 0.", (await view()) === "wer-was" && (await idx()) === "0", {
    view: await view(),
  });

  const dashes = await page.evaluate(() => {
    const kopf = document.querySelector(".tvd__kopf");
    const marke = kopf?.querySelector(".tvd__marke");
    const uhr = kopf?.querySelector(".tvd__uhr");
    return {
      marke: (marke?.textContent || "").trim(),
      markeFont: marke ? parseFloat(getComputedStyle(marke).fontSize) : 0,
      uhrFont: uhr ? parseFloat(getComputedStyle(uhr).fontSize) : 0,
    };
  });
  check(
    "Szenario 1: Kopf jeder Folie zeigt „HausBoard“ links und die Uhr rechts, 28 px.",
    dashes.marke === "HausBoard" && dashes.markeFont === 28 && dashes.uhrFont === 28,
    dashes,
  );

  const fade = await page.evaluate(() => {
    const el = document.querySelector("[data-tvh-folie].is-active");
    return el ? getComputedStyle(el).transitionDuration : "";
  });
  check("Szenario 1: Die Überblendung dauert 600 ms.", fade === "0.6s", { transitionDuration: fade });

  await page.clock.fastForward(10_000);
  await sleep(80);
  const vorAblauf = await view();
  await page.clock.fastForward(2_400);
  await sleep(120);
  const nachAblauf = await view();
  check(
    "Szenario 1: Eine Folie bleibt 12 s sichtbar (nach 10 s noch dieselbe, nach 12,4 s die nächste).",
    vorAblauf === "wer-was" && nachAblauf === "was-kommt",
    { vorAblauf, nachAblauf },
  );

  const gesehen = [];
  for (let i = 0; i < 5; i++) {
    gesehen.push(await view());
    await page.clock.fastForward(12_000);
    await sleep(80);
  }
  check(
    "Szenario 1: Alle sechs Folien kommen nacheinander und danach beginnt es wieder bei „Wer hat was“.",
    JSON.stringify(gesehen) ===
      JSON.stringify(["was-kommt", "heute-im-haus", "gemeinsam", "ruhiges-bild", "uhr"]) &&
      (await view()) === "wer-was",
    { gesehen, danach: await view() },
  );

  // ---------- 2. Pause bei OK (10 Minuten, danach weiter an derselben Folie) ----------
  const vorher = await view();
  await page.keyboard.press("Enter"); // Fokus liegt auf „Heute“, OK/Enter pausiert
  await sleep(120);
  const pausiert = await page.getAttribute("[data-tvh-root]", "data-tvh-paused");
  const bis = Number(await page.getAttribute("[data-tvh-root]", "data-tvh-pause-bis"));
  const jetzt = await page.evaluate(() => Date.now());
  check(
    "Szenario 2: OK pausiert die Show für 10 Minuten.",
    pausiert === "true" && Math.abs(bis - jetzt - 600_000) < 2000,
    { pausiert, restMs: bis - jetzt },
  );
  await page.clock.fastForward(60_000);
  await sleep(80);
  check("Szenario 2: Während der Pause bleibt die Folie stehen.", (await view()) === vorher, { view: await view() });
  await page.clock.fastForward(420_000);
  await sleep(80);
  check("Szenario 2: Auch nach 8 Minuten Pause steht dieselbe Folie.", (await view()) === vorher, { view: await view() });
  await page.clock.fastForward(120_000);
  await sleep(120);
  const nachPause = await page.evaluate(() => ({
    paused: document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-paused"),
    view: document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view"),
  }));
  check(
    "Szenario 2: Nach 10 Minuten läuft die Show an derselben Folie weiter.",
    nachPause.paused === "false" && nachPause.view === vorher,
    nachPause,
  );
  await page.clock.fastForward(12_000);
  await sleep(100);
  check("Szenario 2: Erst 12 s nach dem Weiterlaufen wechselt die Folie.", (await view()) !== vorher, {
    vorher,
    nachher: await view(),
  });

  // ---------- 3. Folieninhalte, Farben, Größen ----------
  await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  await sleep(300);

  const f1 = await page.evaluate(() => {
    const cols = [...document.querySelectorAll("[data-tvh-column]")].map((col) => ({
      name: (col.querySelector(".tvd__spaltenname")?.textContent || "").trim(),
      nameFont: parseFloat(getComputedStyle(col.querySelector(".tvd__spaltenname")).fontSize),
      tasks: col.querySelectorAll("[data-tvh-task]").length,
      leer: (col.querySelector(".tvd__leer")?.textContent || "").trim(),
    }));
    const titel = document.querySelector("[data-tvh-task] .tvd__task-titel");
    const meta = document.querySelector("[data-tvh-task] .tvd__task-meta");
    const overdue = document.querySelector("[data-tvh-task][data-tvh-overdue='true']");
    return {
      cols,
      titelFont: titel ? parseFloat(getComputedStyle(titel).fontSize) : 0,
      metaFont: meta ? parseFloat(getComputedStyle(meta).fontSize) : 0,
      overdueFarbe: overdue ? getComputedStyle(overdue.querySelector(".tvd__task-titel")).color : null,
      overdueAnzahl: document.querySelectorAll("[data-tvh-task][data-tvh-overdue='true']").length,
      leerTexte: [...document.querySelectorAll("[data-tvh-folie='wer-was'] .tvd__leer")].map((el) => el.textContent.trim()),
    };
  });
  check(
    "Szenario 3: „Wer hat was“ hat die drei Spalten Nico, Selina, Lukas (Kopf 32 px, höchstens 4 Zeilen, leer „nichts offen“).",
    JSON.stringify(f1.cols.map((c) => c.name)) === JSON.stringify(["Nico", "Selina", "Lukas"]) &&
      f1.cols.every((c) => c.nameFont === 32 && c.tasks <= 4) &&
      f1.leerTexte.every((t) => t === "nichts offen"),
    f1.cols,
  );
  check(
    "Szenario 3: Aufgabenzeile 30 px, Raum/Fälligkeit 28 px, überfällig in Gelb #e8c34a.",
    f1.titelFont === 30 &&
      f1.metaFont === 28 &&
      f1.overdueAnzahl >= 1 && f1.overdueFarbe === "rgb(232, 195, 74)",
    { titelFont: f1.titelFont, metaFont: f1.metaFont, overdueFarbe: f1.overdueFarbe, overdueAnzahl: f1.overdueAnzahl },
  );

  const f2 = await page.evaluate(() => {
    const termine = [...document.querySelectorAll("[data-tvh-folie='was-kommt'] [data-tvh-termin]")].map((el) => ({
      datumFont: parseFloat(getComputedStyle(el.querySelector(".tvd__termin-datum")).fontSize),
      titelFont: parseFloat(getComputedStyle(el.querySelector(".tvd__termin-titel")).fontSize),
      zusatzFont: parseFloat(getComputedStyle(el.querySelector(".tvd__termin-zusatz")).fontSize),
    }));
    return {
      anzahl: termine.length,
      termine,
      leer: (document.querySelector("[data-tvh-folie='was-kommt'] .tvd__leer")?.textContent || "").trim(),
    };
  });
  check(
    "Szenario 3: „Was kommt“ zeigt höchstens 4 Termine (Datum 28 px, Titel 34 px / frühester 48 px, Zusatz 28 px), leer „diese Woche nichts“.",
    f2.anzahl <= 4 &&
      (f2.anzahl === 0
        ? f2.leer === "diese Woche nichts"
        : f2.termine.every((t, i) => t.datumFont === 28 && t.zusatzFont === 28 && (i === 0 ? t.titelFont >= 34 : t.titelFont === 34))),
    { anzahl: f2.anzahl, erste: f2.termine[0], leer: f2.leer },
  );

  const f3 = await page.evaluate(() => {
    const zahl = document.querySelector("[data-tvh-offen]");
    const label = zahl?.parentElement?.querySelector(".tvd__zahllabel");
    const figur = document.querySelector("[data-tvh-zuhause] .tvd__figur");
    const name = document.querySelector("[data-tvh-zuhause] .tvd__person-name");
    const essen = document.querySelector("[data-tvh-essen] .tvd__essen-text");
    const r = figur?.getBoundingClientRect();
    return {
      zahlFont: zahl ? parseFloat(getComputedStyle(zahl).fontSize) : 0,
      labelFont: label ? parseFloat(getComputedStyle(label).fontSize) : 0,
      figur: r ? { w: Math.round(r.width), h: Math.round(r.height) } : null,
      nameFont: name ? parseFloat(getComputedStyle(name).fontSize) : 0,
      essenFont: essen ? parseFloat(getComputedStyle(essen).fontSize) : 0,
      homeAnzahl: document.querySelectorAll("[data-tvh-home]").length,
    };
  });
  check(
    "Szenario 3: „Heute im Haus“: Figur 96 px und Name 28 px (höchstens 6), Tagesessen 34 px, Zahl 72 px und Label 28 px.",
    f3.zahlFont === 72 &&
      f3.labelFont === 28 &&
      f3.homeAnzahl <= 6 &&
      (f3.figur === null || (f3.figur.w === 96 && f3.figur.h === 96)) &&
      (f3.nameFont === 0 || f3.nameFont === 28) &&
      (f3.essenFont === 0 || f3.essenFont === 34),
    f3,
  );

  const f4 = await page.evaluate(() => {
    const rows = [...document.querySelectorAll("[data-tvh-folie='gemeinsam'] [data-tvh-shared]")];
    const titel = rows[0]?.querySelector(".tvd__shared-titel");
    const punkte = rows[0]?.querySelector(".tvd__shared-punkte");
    const figur = rows[0]?.querySelector(".tvd__shared-figur");
    return {
      anzahl: rows.length,
      titelFont: titel ? parseFloat(getComputedStyle(titel).fontSize) : 0,
      punkteFont: punkte ? parseFloat(getComputedStyle(punkte).fontSize) : 0,
      figurDa: Boolean(figur),
      leer: (document.querySelector("[data-tvh-folie='gemeinsam'] .tvd__leer")?.textContent || "").trim(),
    };
  });
  check(
    "Szenario 3: „Gemeinsam offen“ zeigt bis 5 Aufgaben (30 px) mit Figur und Punktzahl rechts.",
    f4.anzahl <= 5 && (f4.anzahl === 0 || (f4.titelFont === 30 && f4.punkteFont >= 28)),
    f4,
  );

  // W14: „Ruhiges Bild“ ist randlos über die gesamte Inhaltsfläche gezogen
  // (`.tvd__folie--ruhiges-bild` mit negativem inset), damit es unter Kopf und
  // Leiste durchläuft; die Farbtasten-Fußzeile (.tvkeys) ist eine eigene
  // Grid-Zeile unter der Inhaltsfläche und bleibt frei. Deshalb wird geprüft,
  // dass Bild und Dunkelschleier die gesamte Inhaltsfläche `.tvd` abdecken
  // (nicht exakt das Viewport-Maß); die Folie selbst ist hier nicht aktiv, ihre
  // Lage wird am DOM gemessen.
  const f5 = await page.evaluate(() => {
    const tvd = document.querySelector("[data-tvh-root]");
    const wrap = document.querySelector("[data-tvh-folie='ruhiges-bild']");
    const img = wrap?.querySelector(".tvd__bild-img");
    const dunkel = wrap?.querySelector(".tvd__bild-dunkel");
    const datum = wrap?.querySelector(".tvd__bild-datum");
    const uhr = wrap?.querySelector(".tvd__bild-uhr");
    const r = img?.getBoundingClientRect();
    const d = dunkel?.getBoundingClientRect();
    const tr = tvd?.getBoundingClientRect();
    const deckt = (rect) =>
      Boolean(rect && tr) &&
      rect.left <= tr.left + 1 &&
      rect.top <= tr.top + 1 &&
      rect.right >= tr.right - 1 &&
      rect.bottom >= tr.bottom - 1;
    return {
      deckkraft: dunkel ? getComputedStyle(dunkel).backgroundColor : "",
      folieSichtbar: Boolean(wrap) && getComputedStyle(wrap).visibility !== "hidden" && getComputedStyle(wrap).opacity !== "0",
      bildDeckt: deckt(r),
      dunkelDeckt: deckt(d),
      bildFlaeche: r ? `${Math.round(r.width)}x${Math.round(r.height)}` : "—",
      inhaltsFlaeche: tr ? `${Math.round(tr.width)}x${Math.round(tr.height)}` : "—",
      datumFont: datum ? parseFloat(getComputedStyle(datum).fontSize) : 0,
      uhrFont: uhr ? parseFloat(getComputedStyle(uhr).fontSize) : 0,
      datumImBild: Boolean(tvd && datum && tvd.contains(datum)),
      uhrImBild: Boolean(tvd && uhr && tvd.contains(uhr)),
    };
  });
  check(
    "Szenario 3: Ruhiges Bild deckt die Inhaltsfläche vollständig (Bild + Schleier 0,55), Datum 28 px unten links, Uhr 28 px unten rechts.",
    f5.bildDeckt &&
      f5.dunkelDeckt &&
      f5.deckkraft === "rgba(0, 0, 0, 0.55)" &&
      f5.datumFont === 28 &&
      f5.uhrFont === 28 &&
      f5.datumImBild &&
      f5.uhrImBild,
    f5,
  );

  const f6 = await page.evaluate(() => {
    const wrap = document.querySelector("[data-tvh-folie='uhr']");
    const gross = wrap?.querySelector("[data-tvh-grosse-uhr]");
    const datum = wrap?.querySelector(".tvd__uhrdatum");
    const termin = wrap?.querySelector(".tvd__uhrtermin");
    return {
      uhrFont: gross ? parseFloat(getComputedStyle(gross).fontSize) : 0,
      datumFont: datum ? parseFloat(getComputedStyle(datum).fontSize) : 0,
      terminFont: termin ? parseFloat(getComputedStyle(termin).fontSize) : 0,
      text: (wrap?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 200),
    };
  });
  check(
    "Szenario 3: Die Uhrfolie zeigt Uhr 96 px, Wochentag/Datum 28 px, nächster Termin 28 px.",
    f6.uhrFont === 96 && f6.datumFont === 28 && f6.terminFont === 28,
    f6,
  );

  // ---------- 4./5. Leiste, Fokus, Pfeiltasten, OK, Zurück ----------
  const bar = await page.evaluate(() => {
    const leiste = document.querySelector("[data-tvh-nav]");
    const ziele = [...document.querySelectorAll("[data-tvh-navid]")];
    const lr = leiste?.getBoundingClientRect();
    return {
      leisteHoehe: lr ? Math.round(lr.height) : 0,
      anzahl: ziele.length,
      namen: ziele.map((z) => z.getAttribute("data-tvh-navid")),
      label: ziele.map((z) => (z.textContent || "").trim()),
      breiten: ziele.map((z) => Math.round(z.getBoundingClientRect().width)),
      hoehen: ziele.map((z) => Math.round(z.getBoundingClientRect().height)),
      symbole: ziele.map((z) => {
        const s = z.querySelector("svg")?.getBoundingClientRect();
        return s ? { w: Math.round(s.width), h: Math.round(s.height) } : null;
      }),
      labelFont: ziele.map((z) => parseFloat(getComputedStyle(z.querySelector(".tvd__ziel-label")).fontSize)),
      koepfe: document.querySelectorAll(".tvd__kopf").length,
      knoepfe: document.querySelectorAll("[data-tvh-root] button").length,
    };
  });
  check(
    "Szenario 4: Eine Leiste unten, 64 px hoch, drei Ziele (Haus, Heute, Spiele) je ≥ 184 px breit und ≥ 56 px hoch, Symbole 28 px, Label 28 px.",
    bar.leisteHoehe === 64 &&
      bar.anzahl === 3 &&
      JSON.stringify(bar.namen) === JSON.stringify(["haus", "heute", "spiele"]) &&
      JSON.stringify(bar.label) === JSON.stringify(["Haus", "Heute", "Spiele"]) &&
      bar.breiten.every((w) => w >= 184) &&
      bar.hoehen.every((h) => h >= 56) &&
      bar.symbole.every((s) => s && s.w === 28 && s.h === 28) &&
      bar.labelFont.every((f) => f === 28) &&
      bar.knoepfe === 0,
    bar,
  );

  const fokus = await page.evaluate(() => {
    const el = document.activeElement;
    const cs = el ? getComputedStyle(el) : null;
    return {
      navid: el?.getAttribute?.("data-tvh-navid") ?? null,
      outlineWidth: cs?.outlineWidth ?? "",
      outlineStyle: cs?.outlineStyle ?? "",
      outlineColor: cs?.outlineColor ?? "",
      outlineOffset: cs?.outlineOffset ?? "",
    };
  });
  check(
    "Szenario 4: Der Fokus startet auf „Heute“ mit Messing-Fokusrahmen 3 px und 2 px Abstand.",
    fokus.navid === "heute" &&
      fokus.outlineWidth === "3px" &&
      fokus.outlineStyle === "solid" &&
      fokus.outlineColor === "rgb(201, 162, 39)" &&
      fokus.outlineOffset === "2px",
    fokus,
  );

  await page.keyboard.press("ArrowRight");
  const rechts = await page.evaluate(() => document.activeElement?.getAttribute("data-tvh-navid"));
  await page.keyboard.press("ArrowRight");
  const umlauf = await page.evaluate(() => document.activeElement?.getAttribute("data-tvh-navid"));
  await page.keyboard.press("Escape");
  await sleep(250);
  const nachZurueck = await page.evaluate(() => ({
    pfad: location.pathname,
    navid: document.activeElement?.getAttribute("data-tvh-navid") ?? null,
  }));
  check(
    "Szenario 4: Pfeiltasten wandern über die Ziele (mit Umlauf), Zurück führt von überall nach Heute.",
    rechts === "spiele" && umlauf === "haus" && nachZurueck.pfad === "/tv" && nachZurueck.navid === "heute",
    { rechts, umlauf, nachZurueck },
  );

  await page.keyboard.press("Escape");
  await sleep(150);
  check(
    "Szenario 4: Auf Heute bleibt die Zurück-Taste auf Heute.",
    new URL(page.url()).pathname === "/tv",
    { pfad: new URL(page.url()).pathname },
  );

  // Szenario 5: Pfeil auf Spiele + OK öffnet die Spiele-Übersicht.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await page.waitForURL((url) => url.pathname === "/tv/spiele", { timeout: 15000 }).catch(() => {});
  await sleep(250);
  check("Szenario 5: Pfeil auf Spiele und OK öffnet /tv/spiele.", new URL(page.url()).pathname === "/tv/spiele", {
    pfad: new URL(page.url()).pathname,
  });
  await page.goBack({ waitUntil: "domcontentloaded" }).catch(() => {});
  await sleep(300);

  // Szenario 6: 1280×720 – Leiste, Ziele und kein Scrollen, kein Überlappen.
  for (const groesse of [
    { w: 1920, h: 1080 },
    { w: 1280, h: 720 },
  ]) {
    const c = await browser.newContext({
      viewport: { width: groesse.w, height: groesse.h },
      storageState: TV_STATE,
      locale: "de-DE",
    });
    await c.addInitScript(() => {
      try {
        const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        window.localStorage.setItem("hausboard.auftritt.tv.v1", tag);
        window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
      } catch {}
    });
    const p = await c.newPage();
    await p.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await p.waitForSelector("[data-tvh-root]", { timeout: 30000 });
    await sleep(250);
    const m = await p.evaluate(() => {
      const leiste = document.querySelector("[data-tvh-nav]")?.getBoundingClientRect();
      const buehne = document.querySelector(".tvd__buehne")?.getBoundingClientRect();
      const main = document.querySelector(".tv-shell__main")?.getBoundingClientRect();
      const keys = document.querySelector(".tvkeys")?.getBoundingClientRect();
      const ziele = [...document.querySelectorAll("[data-tvh-navid]")].map((z) => z.getBoundingClientRect());
      const overlaps = [];
      for (let i = 0; i < ziele.length; i++) {
        for (let j = i + 1; j < ziele.length; j++) {
          const a = ziele[i];
          const b = ziele[j];
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) {
            overlaps.push([i, j]);
          }
        }
      }
      return {
        scrollX: document.documentElement.scrollWidth - innerWidth,
        scrollY: document.documentElement.scrollHeight - innerHeight,
        leiste: leiste ? { top: leiste.top, bottom: leiste.bottom, height: leiste.height, width: leiste.width } : null,
        buehneUnten: buehne?.bottom ?? 0,
        main: main ? { top: main.top, bottom: main.bottom, height: main.height } : null,
        keys: keys ? { top: keys.top, bottom: keys.bottom, height: keys.height } : null,
        overlaps,
        inner: { w: innerWidth, h: innerHeight },
      };
    });
    // W14: Die untere Dia-Leiste endet am unteren Rand der Inhaltsfläche
    // (`.tv-shell__main`). Darunter liegt als eigene Grid-Zeile die
    // Farbtasten-Fußzeile `.tvkeys` (56 px, --tv-keys-h). Deshalb sitzt die
    // Leiste 56 px über dem Viewport-Rand; sie darf weder die Bühne überlagern
    // noch in die Fußzeile ragen, und die Fußzeile muss vollständig im Bild liegen.
    check(
      `Szenario 6: Bei ${groesse.w}×${groesse.h} kein Scrollen, Leiste 64 px am unteren Rand der Inhaltsfläche, Farbtasten-Fußzeile 56 px darunter, Ziele überlappen nicht und liegen nicht über der Bühne.`,
      m.scrollX <= 0 &&
        m.scrollY <= 0 &&
        m.leiste &&
        m.main &&
        m.keys &&
        Math.round(m.leiste.height) === 64 &&
        Math.abs(m.leiste.bottom - m.main.bottom) <= 1 &&
        Math.round(m.leiste.width) === groesse.w &&
        Math.round(m.keys.height) === 56 &&
        Math.abs(m.keys.top - m.main.bottom) <= 1 &&
        m.keys.bottom <= groesse.h + 1 &&
        m.keys.bottom >= groesse.h - 1 &&
        m.buehneUnten <= m.leiste.top + 1 &&
        m.overlaps.length === 0,
      m,
    );
    await p.screenshot({ path: path.join("screenshots", "tv-diashow", `tv-${groesse.w}x${groesse.h}.png`) });
    await c.close();
  }

  // ---------- 7. prefers-reduced-motion: harter Wechsel ----------
  const ctxR = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    storageState: TV_STATE,
    locale: "de-DE",
    reducedMotion: "reduce",
  });
  await ctxR.addInitScript(() => {
    try {
      const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      window.localStorage.setItem("hausboard.auftritt.tv.v1", tag);
      window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    } catch {}
  });
  const pr = await ctxR.newPage();
  await pr.clock.install({ time: new Date("2026-12-30T10:00:00Z") });
  await pr.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await pr.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  await sleep(250);
  const reduziert = await pr.evaluate(() => {
    const el = document.querySelector("[data-tvh-folie].is-active");
    const task = document.querySelector(".tvd__task");
    return {
      flag: document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-reduced"),
      transition: el ? getComputedStyle(el).transitionDuration : "",
      animation: task ? getComputedStyle(task).animationName : "",
    };
  });
  const vorR = await pr.getAttribute("[data-tvh-root]", "data-tvh-view");
  await pr.clock.fastForward(12_000);
  await sleep(100);
  const nachR = await pr.getAttribute("[data-tvh-root]", "data-tvh-view");
  check(
    "Szenario 7: prefers-reduced-motion blendet hart (0 s, keine Zeilenbewegung), die Folie wechselt trotzdem nach 12 s.",
    reduziert.flag === "true" &&
      (reduziert.transition === "0s" || parseFloat(reduziert.transition) < 0.001) &&
      reduziert.animation === "none" &&
      vorR === "wer-was" &&
      nachR === "was-kommt",
    { ...reduziert, vorR, nachR },
  );
  await ctxR.close();

  // ---------- Offline: letzter Stand + kleiner ruhiger Hinweis ----------
  await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  await page.context().setOffline(true).catch(() => {});
  await page.waitForFunction(() => Boolean(document.querySelector("[data-tvh-offline]")), null, { timeout: 5000 }).catch(() => {});
  const offline = await page.evaluate(() => ({
    hinweis: (document.querySelector("[data-tvh-offline]")?.textContent || "").trim(),
    folienDa: document.querySelectorAll("[data-tvh-folie]").length,
  }));
  await page.context().setOffline(false).catch(() => {});
  check(
    "Zustand offline: Der letzte Stand bleibt stehen, ein kleiner ruhiger Hinweis erscheint.",
    offline.folienDa === 6 && offline.hinweis === "Offline – letzter Stand.",
    offline,
  );

  check("Keine Fehler im Browser.", pageErrors.length === 0, pageErrors);
  await ctx.close();
} finally {
  await browser?.close().catch(() => {});
  await aufraeumen();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} grün`);
if (failed.length > 0) process.exit(1);
