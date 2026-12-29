#!/usr/bin/env node
/**
 * Erreichbarkeit am TV: Kette Start (/tv) → Übersicht (/tv/uebersicht) → jede
 * der sieben weiteren Seiten (Offen, Sonntag, Erinnerung, Pack, Zug, Budget,
 * Chronik),
 * jeweils mit Esc wieder zurück zur Übersicht. Dazu: Start → Spiele →
 * Rückblick, mit Esc und Backspace zurück zu Spiele. Prüft außerdem, dass
 * jede TV-Seite in höchstens zwei Schritten vom Start aus erreichbar ist
 * (Startkarten und Karten der Übersicht). Legt Screenshots + Bericht unter
 * screenshots/tv-erreichbarkeit ab.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const TV_STATE = process.env.TV_STATE ?? "/tmp/tv-state.json";
const OUT = path.join(process.cwd(), "screenshots", "tv-erreichbarkeit");
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

// Sieben Karten der zweiten Reihe in Reihenfolge, mit Ziel und sichtbarem Zustand.
const SECHS = [
  { slug: "offen", pfad: "/tv/offen", zustand: /^(\d+ überfällig|Nichts überfällig)$/ },
  { slug: "sonntag", pfad: "/tv/sonntag", zustand: /^\d{2}\.\d{2}\.$/ },
  { slug: "erinnerung", pfad: "/tv/erinnerung", zustand: /^(\d+ offen|Nichts offen)$/ },
  { slug: "pack", pfad: "/tv/pack", zustand: /^(\d+ verdeckt|Alle aufgedeckt|Kein Pack)$/ },
  { slug: "zug", pfad: "/tv/zug", zustand: /^(Lauf \d+|Kein Zug)$/ },
  { slug: "budget", pfad: "/tv/budget", zustand: /^\d+,\d{2} €$/ },
  { slug: "chronik", pfad: "/tv/chronik", zustand: /^(Noch leer|\d+ Einträge?)$/ },
];
// Jede TV-Seite, die von Start aus in ≤ 2 Schritten erreichbar sein muss.
// (Rückblick bleibt bewusst über Spiele erreichbar, Kistenstaffel ebenso.)
const ALLE_TV_SEITEN = [
  "/tv/uebersicht", "/tv/koppeln", "/tv/familieparty", "/tv/haus", "/tv/muell", "/tv/offen",
  "/tv/sonntag", "/tv/erinnerung", "/tv/pack", "/tv/zug", "/tv/budget", "/tv/chronik",
  "/tv/essen", "/tv/spiele", "/tv/buehne",
];

const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], pfade: null, ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};
fs.mkdirSync(OUT, { recursive: true });
const storageState = fs.existsSync(TV_STATE) ? TV_STATE : undefined;

/** Aktive Karte (Slug) und Fokus auf der Seite. */
const aktiv = (page) =>
  page.evaluate(() => ({
    aktiv: document.querySelector(".tvt__card.is-active")?.getAttribute("data-tvt-card") ?? null,
    fokus: document.activeElement?.getAttribute?.("data-tvt-card") ?? document.activeElement?.getAttribute?.("href") ?? null,
    pfad: location.pathname,
  }));

try {
  for (const [breite, hoehe] of [[1280, 720], [1920, 1080]]) {
    const browser = await chromium.launch(LAUNCH);
    const eintrag = { viewport: `${breite}x${hoehe}`, ok: true, kette: [], rueckblick: null, seiten: null };
    const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, storageState, deviceScaleFactor: 1 });
    const page = await ctx.newPage();

    // 1. Start: Karte "TV" anfahren und mit Enter öffnen.
    await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvt-card], .tvt__card, .tvstart__card, .tvcard", { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(900);
    const startKarten = await page.evaluate(() =>
      [...document.querySelectorAll("a[data-tvt-card], a[data-tv-card], a[href^='/tv']")].map((a) => ({
        slug: a.getAttribute("data-tvt-card") ?? a.getAttribute("data-tv-card"),
        href: a.getAttribute("href"),
      })),
    );
    // Fokus auf die TV-Karte setzen (Klick wäre ein Öffnen, deshalb per Tab/ Pfeil).
    let startFokus = await page.evaluate(() => document.activeElement?.getAttribute?.("href") ?? "");
    for (let i = 0; i < 12 && startFokus !== "/tv/uebersicht"; i++) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(150);
      startFokus = await page.evaluate(() => document.activeElement?.getAttribute?.("href") ?? "");
    }
    await page.keyboard.press("Enter");
    await page.waitForURL((u) => u.pathname === "/tv/uebersicht", { timeout: 15000 });
    await page.waitForSelector("[data-tvka-root][data-tvka-page=uebersicht] [data-tvt-card]", { timeout: 30000 });
    await page
      .waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvt-card"), null, { timeout: 10000 })
      .catch(() => {});
    await page.waitForTimeout(700);
    const schrittStart = { von: "/tv", taste: "Enter", nach: new URL(page.url()).pathname, ok: new URL(page.url()).pathname === "/tv/uebersicht" };

    // 2. Jede der sechs Seiten: mit Pfeil zur Karte, Enter, Esc zurück.
    const kette = [];
    for (const ziel of SECHS) {
      const vorher = await aktiv(page);
      let treffer = vorher.aktiv;
      let versuche = 0;
      while (treffer !== ziel.slug && versuche < 14) {
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(220);
        treffer = (await aktiv(page)).aktiv;
        versuche++;
      }
      const karte = await page.evaluate((slug) => {
        const el = document.querySelector(`[data-tvt-card="${slug}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return {
          titel: el.querySelector(".tvt__label")?.textContent ?? null,
          zustand: el.querySelector(".tvt__note")?.textContent ?? null,
          href: el.getAttribute("href"),
          zeichen: !!el.querySelector("svg.tvt__gsymbol"),
          bild: !!el.querySelector("img.tvt__img"),
          groesse: `${Math.round(r.width)}x${Math.round(r.height)}`,
        };
      }, ziel.slug);
      await page.keyboard.press("Enter");
      let angekommen = "";
      try {
        await page.waitForURL((u) => u.pathname === ziel.pfad, { timeout: 15000 });
        angekommen = new URL(page.url()).pathname;
      } catch {
        angekommen = new URL(page.url()).pathname;
      }
      await page.waitForSelector("main", { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(600);
      await page.screenshot({ path: path.join(OUT, `kette-${ziel.slug}-${breite}x${hoehe}.png`) });
      await page.keyboard.press("Escape");
      let zurueckPfad = "";
      try {
        await page.waitForURL((u) => u.pathname === "/tv/uebersicht", { timeout: 15000 });
        zurueckPfad = new URL(page.url()).pathname;
      } catch {
        zurueckPfad = new URL(page.url()).pathname;
      }
      await page.waitForSelector("[data-tvka-root][data-tvka-page=uebersicht] [data-tvt-card]", { timeout: 15000 }).catch(() => {});
      await page.waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvt-card"), null, { timeout: 8000 }).catch(() => {});
      await page.waitForTimeout(450);
      const nach = await aktiv(page);
      const zustandOk = ziel.zustand.test(karte?.zustand ?? "");
      const eintragK = {
        slug: ziel.slug,
        titel: karte?.titel ?? null,
        zustand: karte?.zustand ?? null,
        zeichen: karte?.zeichen ?? false,
        bild: karte?.bild ?? false,
        groesse: karte?.groesse ?? null,
        ziel: ziel.pfad,
        angekommen,
        escZurueck: zurueckPfad,
        fokusDanach: nach.fokus,
        ok: angekommen === ziel.pfad && zurueckPfad === "/tv/uebersicht" && !!karte?.titel && zustandOk && nach.pfad === "/tv/uebersicht",
      };
      kette.push(eintragK);
      if (!eintragK.ok) {
        eintrag.ok = false;
        fail(`${breite}-${ziel.slug}`, eintragK);
      }
    }

    // 3. Einmal Backspace statt Esc: gleiche Karte (Erinnerung), zurück zur Übersicht.
    let backspacePfad = "";
    {
      let slug = (await aktiv(page)).aktiv;
      let n = 0;
      while (slug !== "erinnerung" && n < 14) {
        await page.keyboard.press("ArrowRight");
        await page.waitForTimeout(200);
        slug = (await aktiv(page)).aktiv;
        n++;
      }
      await page.keyboard.press("Enter");
      await page.waitForURL((u) => u.pathname === "/tv/erinnerung", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(600);
      await page.keyboard.press("Backspace");
      await page.waitForURL((u) => u.pathname === "/tv/uebersicht", { timeout: 15000 }).catch(() => {});
      backspacePfad = new URL(page.url()).pathname;
      await page.waitForSelector("[data-tvka-root][data-tvka-page=uebersicht] [data-tvt-card]", { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    if (backspacePfad !== "/tv/uebersicht") {
      eintrag.ok = false;
      fail(`${breite}-backspace`, { backspacePfad });
    }

    // 4. Start → Spiele → Rückblick → Esc → Spiele; nochmal → Backspace → Spiele.
    const rueckblick = { esc: "", backspace: "", bild: null, text: null, ok: false };
    try {
      await page.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(900);
      // Karte "Rückblick" auf der Spiele-Seite anfahren (Fokus auf den Link) und öffnen.
      const spieleFokus = await page.evaluate(() => {
        const a = document.querySelector('a[href="/tv/rueckblick"]');
        a?.focus();
        return document.activeElement?.getAttribute?.("href") ?? "";
      });
      rueckblick.spieleFokus = spieleFokus;
      await page.waitForTimeout(250);
      await page.keyboard.press("Enter");
      await page.waitForURL((u) => u.pathname === "/tv/rueckblick", { timeout: 15000 });
      await page.waitForSelector("[data-tvka-root][data-tvka-page=rueckblick]", { timeout: 20000 });
      await page.waitForTimeout(800);
      const info = await page.evaluate(() => {
        const root = document.querySelector("[data-tvka-root][data-tvka-page=rueckblick]");
        const img = root?.querySelector(".tvka__bgimg");
        return {
          bild: img?.getAttribute("src") ?? null,
          bildGeladen: !!img && img.complete && img.naturalWidth > 0,
          titel: root?.querySelector(".tvka__title")?.textContent ?? null,
          karten: root?.querySelectorAll("[data-tvrb-card]").length ?? 0,
          status: root?.querySelector("[data-tvka-status]")?.textContent ?? null,
          feld: root?.querySelector("[data-tvka-field]")?.textContent ?? null,
          scrollH: document.documentElement.scrollHeight,
          innerH: innerHeight,
        };
      });
      rueckblick.bild = info;
      await page.screenshot({ path: path.join(OUT, `rueckblick-${breite}x${hoehe}.png`) });
      await page.keyboard.press("Escape");
      await page.waitForURL((u) => u.pathname === "/tv/spiele", { timeout: 15000 }).catch(() => {});
      rueckblick.esc = new URL(page.url()).pathname;
      // Zweiter Weg: erneut öffnen, dann Backspace.
      await page.waitForTimeout(600);
      await page.evaluate(() => {
        const a = document.querySelector('a[href="/tv/rueckblick"]');
        a?.focus();
      });
      await page.waitForTimeout(250);
      await page.keyboard.press("Enter");
      await page.waitForURL((u) => u.pathname === "/tv/rueckblick", { timeout: 15000 }).catch(() => {});
      await page.waitForSelector("[data-tvka-root][data-tvka-page=rueckblick]", { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(700);
      await page.keyboard.press("Backspace");
      await page.waitForURL((u) => u.pathname === "/tv/spiele", { timeout: 15000 }).catch(() => {});
      rueckblick.backspace = new URL(page.url()).pathname;
    } catch {
      /* Werte bleiben leer und werden unten als Fehler gemeldet. */
    }
    rueckblick.ok =
      rueckblick.esc === "/tv/spiele" &&
      rueckblick.backspace === "/tv/spiele" &&
      rueckblick.bild?.bild === "/art/keyart/start/rueckblick-detail.jpg" &&
      rueckblick.bild?.bildGeladen === true &&
      rueckblick.bild?.titel === "Rückblick" &&
      rueckblick.spieleFokus === "/tv/rueckblick" &&
      rueckblick.bild?.scrollH <= rueckblick.bild?.innerH;
    eintrag.rueckblick = rueckblick;
    if (!rueckblick.ok) {
      eintrag.ok = false;
      fail(`${breite}-rueckblick`, rueckblick);
    }

    // 5. Abdeckung: alle TV-Seiten stehen als Ziel auf Start oder Übersicht.
    const seiten = await page.evaluate(async () => {
      const cue = async (pfad) => {
        const res = await fetch(pfad, { redirect: "follow" });
        const html = await res.text();
        return { pfad, status: res.status, ziele: [...html.matchAll(/href="(\/tv[^"?#]*)"/g)].map((m) => m[1]) };
      };
      const start = await cue("/tv");
      const uebersicht = await cue("/tv/uebersicht");
      return {
        start: [...new Set(start.ziele)],
        uebersicht: [...new Set(uebersicht.ziele)],
        startStatus: start.status,
        uebersichtStatus: uebersicht.status,
      };
    });
    eintrag.seiten = seiten;
    report.pfade = seiten;
    eintrag.ok = eintrag.ok && schrittStart.ok && kette.length === SECHS.length && kette.every((k) => k.ok);
    if (!schrittStart.ok) fail(`${breite}-start`, schrittStart);
    eintrag.kette.unshift(schrittStart);
    await ctx.close();
    await browser.close().catch(() => {});
    report.breiten.push(eintrag);
    console.log(
      `${breite}x${hoehe} ${eintrag.ok ? "ok" : "FEHLER"}`,
      `kette=${kette.map((k) => `${k.slug}:${k.angekommen}→${k.escZurueck}(${k.zustand})`).join(" | ")}`,
      `rueckblick=${rueckblick.esc}/${rueckblick.backspace}`,
    );
  }

  // Abdeckung über beide Breiten: mindestens einmal (Start ∪ Übersicht) muss jede TV-Seite enthalten.
  if (report.breiten.length) {
    const ziele = new Set([...(report.breiten[0].seiten?.start ?? []), ...(report.breiten[0].seiten?.uebersicht ?? [])]);
    const fehlend = ALLE_TV_SEITEN.filter((p) => p !== "/tv" && !ziele.has(p));
    report.abdeckung = { ziele: [...ziele].sort(), fehlend, ok: fehlend.length === 0 };
    if (fehlend.length) fail("abdeckung", { fehlend });
  }
} catch (error) {
  fail("browser", String(error));
}

fs.writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key), abdeckung: report.abdeckung }));
if (!report.ok) process.exit(1);
