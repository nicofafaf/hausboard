#!/usr/bin/env node
/**
 * Erreichbarkeit am TV mit der W2-Dia-Show.
 *
 * Der Start /tv ist die Dia-Show mit einer unteren Leiste aus drei Zielen:
 * Haus (/tv/haus), Heute (/tv) und Spiele (/tv/spiele). Der Fokus startet auf
 * „Heute“ und trägt den Messing-Fokusrahmen (3 px, 2 px Abstand). Pfeiltasten
 * wandern mit Umlauf, OK/Enter öffnet Haus bzw. Spiele und pausiert auf Heute,
 * Zurück (Esc/Backspace) führt von überall nach Heute zurück (auf Heute bleibt
 * sie). Es gibt keine vierte Schaltfläche und keine Hinweistexte.
 *
 * Die Prüfung je Breite (1280×720, 1920×1080):
 *   1. Start /tv: genau drei Ziele in der Leiste (88 px, Ziele ≥ 56 px hoch
 *      und ≥ 200 px breit), Fokus auf Heute mit Fokusrahmen, keine Knöpfe.
 *   2. Pfeiltasten: rechts → Spiele, rechts → Haus, links → Spiele; Zurück →
 *      Heute, nochmal Zurück bleibt auf Heute und /tv.
 *   3. OK auf Haus öffnet /tv/haus (Räume als Karten), die TV-Leiste zeigt die
 *      fünf Bereiche; Zurück führt zu /tv mit Fokus auf Heute.
 *   4. OK auf Spiele öffnet /tv/spiele mit den sieben Spielkarten (u. a.
 *      FamilieParty, Activity, Rückblick) und der TV-Leiste; Zurück führt zu /tv
 *      mit Fokus auf Heute.
 *   5. Handy-Fernbedienung (390×844): auf der Haus-Karte stehen alle vier
 *      Aktionen (Haus, Chronik, Rückblick, Übersicht), „Übersicht“ öffnet am
 *      TV /tv/uebersicht.
 * Legt Screenshots + Bericht unter screenshots/tv-erreichbarkeit ab.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { pairRemote } from "./lib/tv-remote-pair.mjs";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const TV_STATE = process.env.TV_STATE ?? "/tmp/tv-state.json";
const AUTH_STATE = process.env.AUTH_STATE ?? "/tmp/admin-state.json";
const OUT = path.join(process.cwd(), "screenshots", "tv-erreichbarkeit");
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}

const ZIELE = [
  { id: "haus", label: "Haus", href: "/tv/haus" },
  { id: "heute", label: "Heute", href: "/tv" },
  { id: "spiele", label: "Spiele", href: "/tv/spiele" },
];
const BEREICHE = [
  { label: "Heute", href: "/tv/buehne" },
  { label: "Alltag", href: "/tv/muell" },
  { label: "Küche", href: "/tv/essen" },
  { label: "Spiele", href: "/tv/spiele" },
  { label: "Haus", href: "/tv/haus" },
];
const SPIELE = [
  { slug: "familieparty", href: "/tv/familieparty" },
  { slug: "activity", href: "/tv/activity" },
  { slug: "kopfgeld", href: "/tv/kopfgeld" },
  { slug: "nullstunde", href: "/tv/nullstunde" },
  { slug: "schwarzmarkt", href: "/tv/schwarzmarkt" },
  { slug: "kistenstaffel", href: "/tv/kisten" },
  { slug: "rueckblick", href: "/tv/rueckblick" },
];

const report = { generatedAt: new Date().toISOString(), base: BASE, breiten: [], ok: true, failures: [] };
const fail = (key, detail) => {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 900));
};
fs.mkdirSync(OUT, { recursive: true });
const storageState = fs.existsSync(TV_STATE) ? TV_STATE : undefined;

const fokusNavid = (page) =>
  page.evaluate(() => document.activeElement?.getAttribute?.("data-tvh-navid") ?? null);
const warteFokus = (page, id, timeout = 8000) =>
  page
    .waitForFunction((w) => document.activeElement?.getAttribute?.("data-tvh-navid") === w, id, { timeout })
    .then(() => true)
    .catch(() => false);

try {
  for (const [breite, hoehe] of [[1280, 720], [1920, 1080]]) {
    const browser = await chromium.launch(LAUNCH);
    const eintrag = { viewport: `${breite}x${hoehe}`, ok: true, start: null, haus: null, spiele: null };
    const ctx = await browser.newContext({ viewport: { width: breite, height: hoehe }, storageState, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));

    // 1. Start /tv: drei Ziele, Fokus auf Heute, Fokusrahmen, keine Knöpfe.
    const startRes = await page.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForSelector("[data-tvh-root]", { timeout: 30000 });
    const startFokus = await warteFokus(page, "heute");
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT, `start-${breite}x${hoehe}.png`) });
    const start = await page.evaluate(() => {
      const root = document.querySelector("[data-tvh-root]");
      const leiste = root?.querySelector("[data-tvh-nav]");
      const lr = leiste?.getBoundingClientRect();
      const ziele = [...(root?.querySelectorAll("[data-tvh-navid]") ?? [])].map((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return {
          id: el.getAttribute("data-tvh-navid"),
          label: (el.textContent ?? "").trim(),
          href: el.getAttribute("href"),
          w: Math.round(r.width),
          h: Math.round(r.height),
          imBild: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 0.5 && r.bottom <= innerHeight + 0.5,
          outlineWidth: cs.outlineWidth,
          outlineStyle: cs.outlineStyle,
          outlineColor: cs.outlineColor,
          outlineOffset: cs.outlineOffset,
        };
      });
      const el = document.activeElement;
      const cs = el ? getComputedStyle(el) : null;
      return {
        pfad: location.pathname,
        leiste: lr ? { top: Math.round(lr.top), h: Math.round(lr.height), b: Math.round(lr.bottom), w: Math.round(lr.width) } : null,
        ziele,
        fokus: el?.getAttribute?.("data-tvh-navid") ?? null,
        fokusRahmen: cs
          ? { width: cs.outlineWidth, style: cs.outlineStyle, color: cs.outlineColor, offset: cs.outlineOffset }
          : null,
        knoepfe: root?.querySelectorAll("button").length ?? -1,
        links: root?.querySelectorAll("a[href]").length ?? -1,
        scrollX: document.documentElement.scrollWidth - innerWidth,
        scrollY: document.documentElement.scrollHeight - innerHeight,
      };
    });
    start.status = startRes?.status() ?? 0;
    const startOk =
      start.status === 200 &&
      start.pfad === "/tv" &&
      start.leiste !== null &&
      start.leiste.h === 88 &&
      start.leiste.b === hoehe &&
      start.leiste.w === breite &&
      start.ziele.length === ZIELE.length &&
      ZIELE.every((z, i) => start.ziele[i]?.id === z.id && start.ziele[i]?.label === z.label && start.ziele[i]?.href === z.href) &&
      start.ziele.every((z) => z.h >= 56 && z.w >= 200 && z.imBild) &&
      start.fokus === "heute" &&
      start.fokusRahmen !== null &&
      start.fokusRahmen.width === "3px" &&
      start.fokusRahmen.style === "solid" &&
      start.fokusRahmen.color === "rgb(201, 162, 39)" &&
      start.fokusRahmen.offset === "2px" &&
      start.knoepfe === 0 &&
      start.links === 3 &&
      start.scrollX <= 0 &&
      start.scrollY <= 0;
    if (!startOk) fail(`${breite}-start`, { start, startFokus });
    eintrag.start = { ...start, fokusStart: startFokus, ok: startOk };

    // 2. Pfeiltasten + Zurück: Umlauf und Rückkehr auf Heute.
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    const rechts1 = await fokusNavid(page);
    await page.keyboard.press("ArrowRight");
    await page.waitForTimeout(150);
    const rechts2 = await fokusNavid(page);
    await page.keyboard.press("ArrowLeft");
    await page.waitForTimeout(150);
    const links1 = await fokusNavid(page);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(250);
    const zurueck1 = { pfad: new URL(page.url()).pathname, fokus: await fokusNavid(page) };
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    const zurueck2 = { pfad: new URL(page.url()).pathname, fokus: await fokusNavid(page) };
    const tastaturOk =
      rechts1 === "spiele" &&
      rechts2 === "haus" &&
      links1 === "spiele" &&
      zurueck1.pfad === "/tv" &&
      zurueck1.fokus === "heute" &&
      zurueck2.pfad === "/tv" &&
      zurueck2.fokus === "heute";
    eintrag.tastatur = { rechts1, rechts2, links1, zurueck1, zurueck2, ok: tastaturOk };
    if (!tastaturOk) {
      eintrag.ok = false;
      fail(`${breite}-tastatur`, eintrag.tastatur);
    }
    await page.screenshot({ path: path.join(OUT, `zurueck-heute-${breite}x${hoehe}.png`) });

    // 3. Haus öffnen, Räume und TV-Leiste prüfen, mit Zurück nach /tv.
    await page.keyboard.press("ArrowLeft"); // heute → haus
    await page.waitForTimeout(150);
    const vorHaus = await fokusNavid(page);
    await page.keyboard.press("Enter");
    let hausPfad = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv/haus", { timeout: 15000 });
      hausPfad = new URL(page.url()).pathname;
    } catch {
      hausPfad = new URL(page.url()).pathname;
    }
    await page.waitForSelector("[data-tvka-root][data-tvka-page=haus]", { timeout: 20000 }).catch(() => undefined);
    await page.waitForTimeout(600);
    const haus = await page.evaluate(() => ({
      karten: [...document.querySelectorAll("[data-tvh-card]")].map((a) => ({
        slug: a.getAttribute("data-tvh-card"),
        label: (a.querySelector(".tvh__label")?.textContent ?? "").trim(),
        href: a.getAttribute("href"),
      })),
      leiste: [...document.querySelectorAll(".tvbar a")].map((a) => ({
        label: (a.textContent ?? "").trim(),
        href: a.getAttribute("href"),
      })),
      scrollH: document.documentElement.scrollHeight,
      innerH: innerHeight,
    }));
    await page.screenshot({ path: path.join(OUT, `haus-${breite}x${hoehe}.png`) });
    await page.keyboard.press("Escape");
    let hausZurueck = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv", { timeout: 15000 });
      hausZurueck = new URL(page.url()).pathname;
    } catch {
      hausZurueck = new URL(page.url()).pathname;
    }
    await page.waitForSelector("[data-tvh-root]", { timeout: 20000 }).catch(() => undefined);
    const hausFokus = await warteFokus(page, "heute");
    const hausOk =
      vorHaus === "haus" &&
      hausPfad === "/tv/haus" &&
      haus.karten.length >= 3 &&
      haus.karten.every((k) => Boolean(k.slug) && Boolean(k.label) && String(k.href ?? "").startsWith("/haus/")) &&
      haus.leiste.length === BEREICHE.length &&
      BEREICHE.every((b, i) => haus.leiste[i]?.label === b.label && haus.leiste[i]?.href === b.href) &&
      haus.scrollH <= haus.innerH &&
      hausZurueck === "/tv" &&
      hausFokus === true;
    eintrag.haus = { vorHaus, pfad: hausPfad, ...haus, zurueck: hausZurueck, fokusZurueck: hausFokus, ok: hausOk };
    if (!hausOk) {
      eintrag.ok = false;
      fail(`${breite}-haus`, eintrag.haus);
    }

    // 4. Spiele öffnen, sieben Spielkarten und Rückblick prüfen, mit Zurück nach /tv.
    await page.keyboard.press("ArrowRight"); // heute → spiele
    await page.waitForTimeout(150);
    const vorSpiele = await fokusNavid(page);
    await page.keyboard.press("Enter");
    let spielePfad = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv/spiele", { timeout: 15000 });
      spielePfad = new URL(page.url()).pathname;
    } catch {
      spielePfad = new URL(page.url()).pathname;
    }
    await page.waitForSelector("[data-tvka-root][data-tvka-page=spiele]", { timeout: 20000 }).catch(() => undefined);
    await page.waitForTimeout(600);
    const spiele = await page.evaluate(() => ({
      karten: [...document.querySelectorAll("[data-tvs-card]")].map((a) => ({
        slug: a.getAttribute("data-tvs-card"),
        label: (a.querySelector(".tvs__label")?.textContent ?? "").trim(),
        href: a.getAttribute("href"),
      })),
      leiste: [...document.querySelectorAll(".tvbar a")].map((a) => ({
        label: (a.textContent ?? "").trim(),
        href: a.getAttribute("href"),
      })),
      rueckblick: Boolean(document.querySelector('a[href="/tv/rueckblick"]')),
      scrollH: document.documentElement.scrollHeight,
      innerH: innerHeight,
    }));
    await page.screenshot({ path: path.join(OUT, `spiele-${breite}x${hoehe}.png`) });
    await page.keyboard.press("Escape");
    let spieleZurueck = "";
    try {
      await page.waitForURL((u) => u.pathname === "/tv", { timeout: 15000 });
      spieleZurueck = new URL(page.url()).pathname;
    } catch {
      spieleZurueck = new URL(page.url()).pathname;
    }
    await page.waitForSelector("[data-tvh-root]", { timeout: 20000 }).catch(() => undefined);
    const spieleFokus = await warteFokus(page, "heute");
    const spieleOk =
      vorSpiele === "spiele" &&
      spielePfad === "/tv/spiele" &&
      spiele.karten.length === SPIELE.length &&
      SPIELE.every((s, i) => spiele.karten[i]?.slug === s.slug && spiele.karten[i]?.href === s.href && Boolean(spiele.karten[i]?.label)) &&
      spiele.rueckblick === true &&
      spiele.leiste.length === BEREICHE.length &&
      BEREICHE.every((b, i) => spiele.leiste[i]?.label === b.label && spiele.leiste[i]?.href === b.href) &&
      spiele.scrollH <= spiele.innerH &&
      spieleZurueck === "/tv" &&
      spieleFokus === true;
    eintrag.spiele = { vorSpiele, pfad: spielePfad, ...spiele, zurueck: spieleZurueck, fokusZurueck: spieleFokus, ok: spieleOk };
    if (!spieleOk) {
      eintrag.ok = false;
      fail(`${breite}-spiele`, eintrag.spiele);
    }

    eintrag.ok = eintrag.ok && startOk && tastaturOk && hausOk && spieleOk && errors.length === 0;
    if (errors.length) {
      eintrag.ok = false;
      fail(`${breite}-fehler`, { errors });
    }
    await ctx.close();
    await browser.close().catch(() => {});
    report.breiten.push(eintrag);
    console.log(
      `${breite}x${hoehe} ${eintrag.ok ? "ok" : "FEHLER"}`,
      `start=${start.ziele.map((z) => `${z.id}:${z.href}`).join(" ")} fokus=${start.fokus}`,
      `tastatur=${rechts1}/${rechts2}/${links1}→${zurueck1.fokus}`,
      `haus=${haus.karten.length} räume→${hausZurueck} spiele=${spiele.karten.length} karten→${spieleZurueck}`,
    );
  }

  // 5. Handy-Fernbedienung: Haus-Karte trägt alle Aktionen, auch „Übersicht“.
  if (fs.existsSync(AUTH_STATE)) {
    const browser = await chromium.launch(LAUNCH);
    const fernbedienung = { ok: false, aktionen: [], labels: [], uebersichtSichtbar: false, groesseOk: false, ziel: "" };
    try {
      const { phone, phoneCtx, tvCtx } = await pairRemote(browser, BASE, { adminState: AUTH_STATE, tvState: storageState });
      const tvPage = tvCtx.pages()[0] ?? (await tvCtx.newPage());
      // Nach dem Koppeln leitet /tv/koppeln selbst auf /tv um; ein gleichzeitiges
      // goto kann von dieser Navigation unterbrochen werden – dann nur warten.
      await tvPage.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => undefined);
      await tvPage.waitForSelector("[data-tvh-root]", { timeout: 30000 });
      await phone.waitForTimeout(900);
      // Haus-Karte antippen: der TV öffnet /tv/haus, die Fernbedienung zeigt die Haus-Aktionen.
      await phone.locator('[data-tvrc-card="haus"]').click();
      await phone
        .waitForFunction(() => document.querySelector("[data-tvrc-detail]")?.getAttribute("aria-label") === "Karte Haus", null, { timeout: 15000 })
        .catch(() => {});
      await tvPage.waitForURL((u) => u.pathname === "/tv/haus", { timeout: 15000 }).catch(() => {});
      await phone.waitForTimeout(700);
      const aktionen = await phone.evaluate(() =>
        [...document.querySelectorAll("[data-tvrc-action]")].map((b) => {
          const r = b.getBoundingClientRect();
          const cs = getComputedStyle(b);
          const sichtbar = r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0;
          return {
            href: b.getAttribute("data-tvrc-action"),
            label: (b.textContent ?? "").trim(),
            w: Math.round(r.width),
            h: Math.round(r.height),
            sichtbar: sichtbar && r.left >= 0 && r.right <= innerWidth + 0.5,
          };
        }),
      );
      await phone.screenshot({ path: path.join(OUT, "handy-fernbedienung-haus-aktionen-390x844.png") });
      const uebersicht = aktionen.find((a) => a.href === "/tv/uebersicht") ?? null;
      fernbedienung.aktionen = aktionen;
      fernbedienung.labels = aktionen.map((a) => a.label);
      fernbedienung.uebersichtSichtbar = Boolean(uebersicht && uebersicht.sichtbar);
      fernbedienung.groesseOk = aktionen.length > 0 && aktionen.every((a) => a.sichtbar && a.w >= 44 && a.h >= 44);
      if (uebersicht) {
        await phone.locator('[data-tvrc-action="/tv/uebersicht"]').click();
        await tvPage.waitForURL((u) => u.pathname === "/tv/uebersicht", { timeout: 15000 }).catch(() => {});
        await tvPage.waitForSelector("[data-tvka-root][data-tvka-page=uebersicht]", { timeout: 15000 }).catch(() => {});
        await tvPage.waitForTimeout(500);
        fernbedienung.ziel = new URL(tvPage.url()).pathname;
      }
      await phoneCtx.close();
      await tvCtx.close();
      fernbedienung.ok =
        fernbedienung.uebersichtSichtbar &&
        fernbedienung.groesseOk &&
        fernbedienung.labels.join("|") === "Haus|Chronik|Rückblick|Übersicht" &&
        fernbedienung.ziel === "/tv/uebersicht";
    } catch (error) {
      fernbedienung.fehler = String(error?.message ?? error);
    }
    report.fernbedienung = fernbedienung;
    if (!fernbedienung.ok) fail("fernbedienung", fernbedienung);
    await browser.close().catch(() => {});
  } else {
    report.fernbedienung = { ok: false, grund: "AUTH_STATE fehlt", pfad: AUTH_STATE };
    fail("fernbedienung", report.fernbedienung);
  }
} catch (error) {
  fail("browser", String(error));
}

fs.writeFileSync(path.join(OUT, "bericht.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ ok: report.ok, failures: report.failures.map((f) => f.key) }));
if (!report.ok) process.exit(1);
