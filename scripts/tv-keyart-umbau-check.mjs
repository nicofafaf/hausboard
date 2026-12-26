#!/usr/bin/env node
/**
 * Umbau-Prüfung: alle 16 Keyart-Seiten nutzen die gemeinsame Hülle TvKeyart.
 * Klickt jede Seite bei 1280 × 720 und 1920 × 1080 per Pfeiltasten durch alle
 * Karten, prüft gemeinsame Hülle (Marke, Uhr, Datum, Titel, Strich, Status,
 * Feld, Bühne), freie Karten, kein Scrollen und öffnet die erste Karte mit
 * Enter. Legt Screenshots und Bericht unter screenshots/tv-keyart-umbau ab.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const TV_STATE = process.env.TV_STATE ?? "/tmp/tv-state.json";
const OUT = path.join(process.cwd(), "screenshots", "tv-keyart-umbau");

const SEITEN = [
  { id: "start", pfad: "/tv", karte: "data-tvs-card" },
  { id: "essen", pfad: "/tv/essen", karte: "data-tve-card" },
  { id: "haus", pfad: "/tv/haus", karte: "data-tvh-card" },
  { id: "uebersicht", pfad: "/tv/uebersicht", karte: "data-tvt-card" },
  { id: "spiele", pfad: "/tv/spiele", karte: "data-tvs-card" },
  { id: "chronik", pfad: "/tv/chronik", karte: "data-tvc-card" },
  { id: "muell", pfad: "/tv/muell", karte: "data-tvmu-card" },
  { id: "budget", pfad: "/tv/budget", karte: "data-tvb-card" },
  { id: "kisten", pfad: "/tv/kisten", karte: "data-tvks-card" },
  { id: "familieparty", pfad: "/tv/familieparty", karte: "data-tvfa-card" },
  { id: "buehne", pfad: "/tv/buehne", karte: "data-tvbh-card" },
  { id: "zug", pfad: "/tv/zug", karte: "data-tvzu-card" },
  { id: "sonntag", pfad: "/tv/sonntag", karte: "data-tvso-card" },
  { id: "erinnerung", pfad: "/tv/erinnerung", karte: "data-tver-card" },
  { id: "pack", pfad: "/tv/pack", karte: "data-tvpa-card" },
  { id: "rueckblick", pfad: "/tv/rueckblick", karte: "data-tvrb-card" },
];

const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};

const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}
const storageState = fs.existsSync(TV_STATE) ? TV_STATE : undefined;

const messen = (attr) => {
  const root = document.querySelector("[data-tvka-root]");
  if (!root) return { fehlt: true };
  const r = (el) => {
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), b: Math.round(b.bottom), r: Math.round(b.right) };
  };
  const cards = [...root.querySelectorAll(`[${attr}]`)];
  const active = cards.find((c) => c.classList.contains("is-active")) ?? null;
  const pill = root.querySelector(".tvka__pill");
  const cardRects = cards.map((c) => r(c)).filter((c) => c && c.w > 1 && c.h > 1 && c.y > 0);
  const pillRect = r(pill);
  const minTop = cardRects.length ? Math.min(...cardRects.map((c) => c.y)) : null;
  return {
    shell: {
      klassisch: root.getAttribute("data-tvka-klassisch") === "true",
      marke: !!root.querySelector(".tvka__mark"),
      wort: root.querySelector(".tvka__word")?.textContent ?? null,
      uhr: root.querySelector(".tvka__clock")?.textContent ?? null,
      datum: root.querySelector(".tvka__date")?.textContent ?? null,
      titel: root.querySelector(".tvka__title")?.textContent ?? null,
      strich: !!root.querySelector(".tvka__rule"),
      status: root.querySelector(".tvka__status")?.textContent ?? null,
      feld: root.querySelector(".tvka__pill")?.textContent ?? null,
      buehne: !!root.querySelector(".tvka__stage"),
      home: root.querySelector(".tvka__brand")?.getAttribute("href") ?? null,
      karten: cards.length,
      aktiveKarte: active?.getAttribute(attr) ?? null,
      pillUnten: pillRect?.b ?? null,
      kartenOben: minTop,
      frei: pillRect && minTop !== null ? pillRect.b <= minTop : false,
      keinScrollen:
        document.documentElement.scrollWidth <= innerWidth &&
        document.documentElement.scrollHeight <= innerHeight &&
        root.scrollWidth <= root.clientWidth &&
        root.scrollHeight <= root.clientHeight,
      innen: `${innerWidth}x${innerHeight}`,
    },
  };
};

fs.mkdirSync(OUT, { recursive: true });
try {
  for (const [breite, hoehe] of [
    [1280, 720],
    [1920, 1080],
  ]) {
    const browser = await chromium.launch(LAUNCH);
    const eintrag = { viewport: `${breite}x${hoehe}`, ok: true, seiten: [] };
    const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, storageState, deviceScaleFactor: 1 });
    for (const seite of SEITEN) {
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e)));
      const e = { id: seite.id, pfad: seite.pfad, ok: true, schritte: [] };
      try {
        const res = await page.goto(`${BASE}${seite.pfad}`, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForSelector("[data-tvka-root]", { timeout: 30000 });
        await page
          .waitForFunction(
            () => {
              const root = document.querySelector("[data-tvka-root]");
              return !!root && [...root.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0);
            },
            null,
            { timeout: 20000 },
          )
          .catch(() => {});
        await page.waitForFunction((attr) => !!document.activeElement?.getAttribute?.(attr), seite.karte, { timeout: 10000 }).catch(() => {});
        await page.waitForTimeout(450);
        const m = (await page.evaluate(messen, seite.karte)).shell;
        e.werte = m;
        const shellOk =
          res?.status() === 200 &&
          m.klassisch &&
          m.marke &&
          m.wort === "HAUSBOARD" &&
          /^\d{2}:\d{2}$/.test(m.uhr ?? "") &&
          (m.datum ?? "").length > 5 &&
          !!m.titel &&
          m.strich &&
          !!m.status &&
          !!m.feld &&
          m.buehne &&
          m.home === (seite.id === "start" ? "/tv/koppeln" : "/tv") &&
          m.karten > 0 &&
          m.frei &&
          m.keinScrollen;
        e.shell = shellOk;
        if (!shellOk) {
          e.ok = false;
          fail(`${seite.id}-${breite}-huelle`, m);
        }
        await page.screenshot({ path: path.join(OUT, `tv-keyart-${seite.id}-${breite}x${hoehe}.png`) });

        // Alle Karten per Pfeil durchlaufen (Umlauf zurück zur Startkarte).
        let vorher = await page.evaluate((attr) => document.activeElement?.getAttribute?.(attr) ?? null, seite.karte);
        const anzahl = m.karten;
        for (let i = 0; i < anzahl; i++) {
          await page.keyboard.press("ArrowRight");
          await page.waitForTimeout(220);
          const jetzt = await page.evaluate((attr) => ({
            aktiv: document.querySelector(`[${attr}].is-active`)?.getAttribute(attr) ?? null,
            fokus: document.activeElement?.getAttribute?.(attr) ?? null,
            titel: document.querySelector(".tvka__title")?.textContent ?? null,
            status: document.querySelector(".tvka__status")?.textContent ?? null,
            feld: document.querySelector(".tvka__pill")?.textContent ?? null,
          }), seite.karte);
          const ok = jetzt.aktiv !== vorher && jetzt.fokus === jetzt.aktiv;
          e.schritte.push({ taste: "ArrowRight", ...jetzt, ok });
          if (!ok) {
            e.ok = false;
            fail(`${seite.id}-${breite}-taste-${i}`, { vorher, jetzt });
          }
          vorher = jetzt.aktiv;
        }
        // Enter öffnet die Startkarte.
        const vorEnter = await page.evaluate((attr) => ({
          aktiv: document.querySelector(`[${attr}].is-active`)?.getAttribute(attr) ?? null,
          href: document.querySelector(`[${attr}].is-active`)?.getAttribute("href") ?? null,
        }), seite.karte);
        e.enter = { slug: vorEnter.aktiv, href: vorEnter.href };
        await page.keyboard.press("Enter");
        let ziel = "";
        try {
          await page.waitForURL((u) => u.pathname !== seite.pfad, { timeout: 12000 });
          ziel = new URL(page.url()).pathname;
        } catch {
          ziel = new URL(page.url()).pathname;
        }
        e.enter.ziel = ziel;
        e.enter.ok = ziel !== seite.pfad;
        if (!e.enter.ok) {
          e.ok = false;
          fail(`${seite.id}-${breite}-enter`, e.enter);
        }
        if (errors.length) {
          e.ok = false;
          fail(`${seite.id}-${breite}-pageerror`, errors.slice(0, 2));
        }
      } catch (error) {
        e.ok = false;
        fail(`${seite.id}-${breite}`, String(error).slice(0, 400));
      }
      if (!e.ok) eintrag.ok = false;
      eintrag.seiten.push(e);
      await page.close().catch(() => {});
    }
    await ctx.close();
    await browser.close().catch(() => {});
    report.breiten.push(eintrag);
    console.log(
      `${breite}x${hoehe} ${eintrag.ok ? "ok" : "FEHLER"}`,
      eintrag.seiten.map((s) => `${s.id}:${s.ok ? "ok" : "FEHLER"}`).join(" "),
    );
  }
} catch (error) {
  fail("browser", String(error));
}

fs.writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key).slice(0, 30) }));
if (!report.ok) process.exit(1);
