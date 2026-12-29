#!/usr/bin/env node
/**
 * Erreichbarkeit am TV (aktueller Start).
 *
 * Der Start /tv ist die Haushalts-Übersicht mit sechs Ansichten (Heute, Woche,
 * Müll, Küche, Spiele, Karten) im Wechsel. Die Ansicht „Karten“ trägt die fünf
 * Bereichskarten (Bühne, Müll, Essen, Spiele, Haus) und „Lobby öffnen“; eine
 * Karte „Übersicht“ gibt es auf dem Start nicht mehr. /tv/uebersicht erreicht
 * man über die Navigation (URL bzw. Fernbedienung), die TV-Leiste oben trägt
 * die fünf Bereiche auf jeder Unterseite.
 *
 * Die Prüfung je Breite (1280×720, 1920×1080):
 *   1. Start /tv: sechs Ansichten, Pfeiltasten wählen die Ansicht, „Karten“
 *      zeigt die fünf Bereichskarten samt Zielen, Pfeil + Enter öffnet die
 *      Karte (Alltag → /tv/muell); die TV-Leiste zeigt die fünf Bereiche und
 *      führt weiter zu Haus (/tv/haus).
 *   2. Übersicht (/tv/uebersicht, als Navigationsziel geöffnet): jede der
 *      sieben Karten der zweiten Reihe (Offen, Sonntag, Erinnerung, Pack, Zug,
 *      Budget, Chronik) mit Pfeil + Enter öffnen, mit Esc zurück zur Übersicht;
 *      einmal Backspace statt Esc für Erinnerung.
 *   3. Spiele → Rückblick, mit Esc und Backspace zurück zu Spiele.
 *   4. Abdeckung: jede TV-Seite steht als Ziel auf dem Start (Kartenansicht
 *      oder TV-Leiste) oder auf der Übersicht; /tv/uebersicht selbst ist das
 *      Navigationsziel.
 * Legt Screenshots + Bericht unter screenshots/tv-erreichbarkeit ab.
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

// Sechs Ansichten des Starts in Reihenfolge (Knöpfe in der Fußzeile).
const ANSICHTEN = ["heute", "woche", "muell", "kueche", "spiele", "karten"];
// Fünf Bereichskarten in der Ansicht „Karten“ (Reihenfolge des Bereichsmodells).
const START_KARTEN = [
  { slug: "heute", titel: "Heute", href: "/tv/buehne" },
  { slug: "alltag", titel: "Alltag", href: "/tv/muell" },
  { slug: "kueche", titel: "Küche", href: "/tv/essen" },
  { slug: "spiele", titel: "Spiele", href: "/tv/spiele" },
  { slug: "haus", titel: "Haus", href: "/tv/haus" },
];
// Fünf Bereiche der TV-Leiste oben auf jeder Unterseite.
const BEREICHE = [
  { label: "Heute", href: "/tv/buehne" },
  { label: "Alltag", href: "/tv/muell" },
  { label: "Küche", href: "/tv/essen" },
  { label: "Spiele", href: "/tv/spiele" },
  { label: "Haus", href: "/tv/haus" },
];
// Sieben Karten der zweiten Reihe der Übersicht, in Reihenfolge, mit Ziel und sichtbarem Zustand.
const SECHS = [
  { slug: "offen", pfad: "/tv/offen", zustand: /^(\d+ überfällig|Nichts überfällig)$/ },
  { slug: "sonntag", pfad: "/tv/sonntag", zustand: /^\d{2}\.\d{2}\.$/ },
  { slug: "erinnerung", pfad: "/tv/erinnerung", zustand: /^(\d+ offen|Nichts offen)$/ },
  { slug: "pack", pfad: "/tv/pack", zustand: /^(\d+ verdeckt|Alle aufgedeckt|Kein Pack)$/ },
  { slug: "zug", pfad: "/tv/zug", zustand: /^(Lauf \d+|Kein Zug)$/ },
  { slug: "budget", pfad: "/tv/budget", zustand: /^\d+,\d{2} €$/ },
  { slug: "chronik", pfad: "/tv/chronik", zustand: /^(Noch leer|\d+ Einträge?)$/ },
];
// Jede TV-Seite muss als Ziel auf dem Start (Kartenansicht oder TV-Leiste) oder
// auf der Übersicht stehen. (Rückblick bleibt bewusst über Spiele erreichbar,
// Kistenstaffel ebenso; die Übersicht selbst ist das Navigationsziel.)
const ALLE_TV_SEITEN = [
  "/tv/uebersicht", "/tv/koppeln", "/tv/familieparty", "/tv/haus", "/tv/muell", "/tv/offen",
  "/tv/sonntag", "/tv/erinnerung", "/tv/pack", "/tv/zug", "/tv/budget", "/tv/chronik",
  "/tv/essen", "/tv/spiele", "/tv/buehne",
];

const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 900));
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

const pfadOhneQuery = (href) => String(href ?? "").split("?")[0].split("#")[0];

try {
  for (const [breite, hoehe] of [[1280, 720], [1920, 1080]]) {
    const browser = await chromium.launch(LAUNCH);
    const eintrag = { viewport: `${breite}x${hoehe}`, ok: true, start: null, kette: [], rueckblick: null, seiten: null };
    const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, storageState, deviceScaleFactor: 1 });
    const page = await ctx.newPage();

    // 1. Start /tv: sechs Ansichten, Pfeiltasten, Kartenansicht, Bereichskarte.
    const startRes = await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvh-root]", { timeout: 30000 });
    await page.waitForTimeout(900);
    const startPfad = new URL(page.url()).pathname;
    const ansichten = await page.evaluate(() =>
      [...document.querySelectorAll("[data-tvh-navid]")].map((b) => b.getAttribute("data-tvh-navid")),
    );
    const ansichtJetzt = () =>
      page.evaluate(() => document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view") ?? null);
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view") === "woche", null, { timeout: 5000 }).catch(() => {});
    const nachRechts = await ansichtJetzt();
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction(() => document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view") === "heute", null, { timeout: 5000 }).catch(() => {});
    const nachLinks = await ansichtJetzt();
    // In die Kartenansicht (Knopf in der Fußzeile), Karten lesen, Pfeil + Enter.
    await page.locator('[data-tvh-navid="karten"]').click();
    await page.waitForFunction(() => document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view") === "karten", null, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
    const ansichtKarten = await ansichtJetzt();
    const karten = await page.evaluate(() =>
      [...document.querySelectorAll("[data-tvh-root] [data-tvh-card]")].map((a) => ({
        slug: a.getAttribute("data-tvh-card"),
        titel: a.querySelector(".tvh__cardlabel")?.textContent ?? null,
        href: a.getAttribute("href"),
      })),
    );
    const lobbyHref = await page.evaluate(() => document.querySelector("[data-tvh-root] .tvh__cta")?.getAttribute("href") ?? null);
    await page.screenshot({ path: path.join(OUT, `start-karten-${breite}x${hoehe}.png`) });
    // Erste Karte ist aktiv (Heute); Pfeil runter rückt auf Alltag, Enter öffnet /tv/muell.
    await page.keyboard.press("ArrowDown");
    await page.waitForTimeout(300);
    const fokusKarte = await page.evaluate(() => document.activeElement?.getAttribute?.("data-tvh-card") ?? null);
    await page.keyboard.press("Enter");
    let nachKarte = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv/muell", { timeout: 15000 });
      nachKarte = new URL(page.url()).pathname;
    } catch {
      nachKarte = new URL(page.url()).pathname;
    }
    await page.waitForSelector("[data-tvka-root][data-tvka-page=muell]", { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(600);
    const leiste = await page.evaluate(() => ({
      da: !!document.querySelector(".tvbar"),
      links: [...document.querySelectorAll(".tvbar a")].map((a) => ({
        label: (a.textContent ?? "").trim(),
        href: a.getAttribute("href"),
      })),
    }));
    await page.screenshot({ path: path.join(OUT, `bereich-muell-${breite}x${hoehe}.png`) });
    // Über die TV-Leiste (Navigation) weiter zu Haus.
    let nachHaus = "";
    if (leiste.da) {
      await page.locator('.tvbar a[href="/tv/haus"]').focus();
      await page.waitForTimeout(200);
      await page.keyboard.press("Enter");
      try {
        await page.waitForURL((u) => u.pathname === "/tv/haus", { timeout: 15000 });
        nachHaus = new URL(page.url()).pathname;
      } catch {
        nachHaus = new URL(page.url()).pathname;
      }
      await page.waitForSelector("[data-tvka-root][data-tvka-page=haus]", { timeout: 20000 }).catch(() => {});
      await page.waitForTimeout(500);
    }
    const start = {
      status: startRes?.status() ?? 0,
      pfad: startPfad,
      ansichten,
      nachRechts,
      nachLinks,
      ansichtKarten,
      karten,
      lobbyHref,
      fokusKarte,
      nachKarte,
      leiste,
      nachHaus,
    };
    const startOk =
      start.status === 200 &&
      start.pfad === "/tv" &&
      ANSICHTEN.every((id, i) => ansichten[i] === id) &&
      ansichten.length === ANSICHTEN.length &&
      nachRechts === "woche" &&
      nachLinks === "heute" &&
      ansichtKarten === "karten" &&
      karten.length === START_KARTEN.length &&
      START_KARTEN.every((k, i) => karten[i]?.slug === k.slug && karten[i]?.titel === k.titel && karten[i]?.href === k.href) &&
      lobbyHref === "/tv/lobby" &&
      fokusKarte === "alltag" &&
      nachKarte === "/tv/muell" &&
      leiste.da &&
      leiste.links.length === BEREICHE.length &&
      BEREICHE.every((b, i) => leiste.links[i]?.label === b.label && leiste.links[i]?.href === b.href) &&
      nachHaus === "/tv/haus";
    if (!startOk) fail(`${breite}-start`, start);
    eintrag.start = start;

    // 2. Übersicht: über die Navigation geöffnet (auf dem Start keine Karte mehr).
    const uebRes = await page.goto(`${BASE}/tv/uebersicht`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-tvka-root][data-tvka-page=uebersicht] [data-tvt-card]", { timeout: 30000 });
    await page
      .waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvt-card"), null, { timeout: 10000 })
      .catch(() => {});
    await page.waitForTimeout(700);
    const uebersichtZiele = await page.evaluate(() =>
      [...document.querySelectorAll("[data-tvka-root][data-tvka-page=uebersicht] [data-tvt-card]")].map((a) => a.getAttribute("href")),
    );
    const uebersichtPfad = new URL(page.url()).pathname;
    const uebersichtStatus = uebRes?.status() ?? 0;

    // Nach Esc/Backspace stellt der Next-Router die Übersicht aus dem
    // Zwischenspeicher wieder her; der Fokus liegt dann nicht mehr auf einer
    // Karte. Wie beim ersten Öffnen (Fokus auf der ersten Karte) setzen wir ihn
    // für die Pfeiltasten zurück, bevor die Kette weiterläuft.
    const fokussiereKarte = async () => {
      await page.evaluate(() => {
        const root = document.querySelector("[data-tvka-root][data-tvka-page=uebersicht]");
        const card = root?.querySelector(".tvt__card.is-active") ?? root?.querySelector("[data-tvt-card]");
        card?.focus({ preventScroll: true });
      });
      await page
        .waitForFunction(() => !!document.activeElement?.getAttribute?.("data-tvt-card"), null, { timeout: 8000 })
        .catch(() => {});
    };
    await fokussiereKarte();

    // Jede der sieben Seiten: mit Pfeil zur Karte, Enter, Esc zurück.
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
      await page.waitForTimeout(450);
      await fokussiereKarte();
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
      await fokussiereKarte();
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

    // 5. Ziele aus der echten Navigation sammeln: Start (Kartenansicht + Lobby),
    // TV-Leiste und Übersichtskarten.
    const seiten = {
      uebersichtStatus,
      uebersichtPfad,
      startKarten: karten.map((k) => k.href).filter(Boolean),
      startLobby: lobbyHref,
      leiste: leiste.links.map((l) => l.href).filter(Boolean),
      uebersicht: [...new Set(uebersichtZiele.filter(Boolean))].sort(),
      ziele: [
        ...new Set([
          ...karten.map((k) => k.href).filter(Boolean),
          ...(lobbyHref ? [lobbyHref] : []),
          ...leiste.links.map((l) => l.href).filter(Boolean),
          ...uebersichtZiele.map(pfadOhneQuery).filter(Boolean),
        ]),
      ].sort(),
    };
    eintrag.seiten = seiten;
    report.pfade = seiten;
    const uebersichtOk = uebersichtStatus === 200 && uebersichtPfad === "/tv/uebersicht" && uebersichtZiele.length === 12;
    if (!uebersichtOk) fail(`${breite}-uebersicht`, { uebersichtStatus, uebersichtPfad, karten: uebersichtZiele.length });
    eintrag.kette.unshift({ von: "/tv", taste: "Kartenansicht → Alltag → Enter", nach: nachKarte });
    eintrag.ok = eintrag.ok && startOk && uebersichtOk && kette.length === SECHS.length && kette.every((k) => k.ok);
    await ctx.close();
    await browser.close().catch(() => {});
    report.breiten.push(eintrag);
    console.log(
      `${breite}x${hoehe} ${eintrag.ok ? "ok" : "FEHLER"}`,
      `start=${start.karten.map((k) => `${k.slug}:${k.href}`).join(" ")} karte=${nachKarte} leiste=${nachHaus}`,
      `kette=${kette.map((k) => `${k.slug}:${k.angekommen}→${k.escZurueck}(${k.zustand})`).join(" | ")}`,
      `rueckblick=${rueckblick.esc}/${rueckblick.backspace}`,
    );
  }

  // Abdeckung: jede TV-Seite steht als Ziel auf dem Start oder der Übersicht.
  if (report.breiten.length) {
    const seiten = report.breiten[0].seiten ?? {};
    const ziele = new Set(seiten.ziele ?? []);
    const fehlend = ALLE_TV_SEITEN.filter((p) => p !== "/tv" && !ziele.has(p));
    const startZiele = new Set([...(seiten.startKarten ?? []), ...(seiten.leiste ?? []), ...(seiten.startLobby ? [seiten.startLobby] : [])]);
    const uebersichtZiele = new Set((seiten.uebersicht ?? []).map(pfadOhneQuery));
    report.abdeckung = {
      ziele: [...ziele].sort(),
      fehlend,
      ok: fehlend.length === 0,
      // /tv/uebersicht ist das Navigationsziel (keine Karte auf dem Start mehr).
      uebersicht: {
        pfad: "/tv/uebersicht",
        aufStart: startZiele.has("/tv/uebersicht"),
        aufUebersicht: uebersichtZiele.has("/tv/uebersicht"),
      },
      nurUebersicht: [...ziele].filter((p) => !startZiele.has(p)).sort(),
      nurStart: [...startZiele].filter((p) => !uebersichtZiele.has(p)).sort(),
    };
    if (fehlend.length) fail("abdeckung", { fehlend });
    if (report.abdeckung.uebersicht.aufStart) fail("uebersicht-auf-start", report.abdeckung.uebersicht);
  }
} catch (error) {
  fail("browser", String(error));
}

fs.writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key), abdeckung: report.abdeckung }));
if (!report.ok) process.exit(1);
