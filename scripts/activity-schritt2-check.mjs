#!/usr/bin/env node
/**
 * HausBoard Activity – Schritt 2: Spielzeit 20/40/60 min & dynamisches
 * 16:9-Schlangenbrett.
 *
 * Geprüft auf 1280×450, 1280×720, 1920×1080 und Handy 390×844:
 *  - TV-Lobby: 20/40/60 min schalten 18/32/48 Felder, Feldanzahl steht neben der Zeit.
 *  - Start öffnet das Brett (48 Felder, 3 Reihen à 16) mit 74/26-Layout,
 *    dreiteiliger Kopfzeile, Salon-Teams in der rechten Tafel und Endspurt-Licht.
 *  - Kein Scrollen, kein Überlappen, TV-Text ≥ 28 px; Handy ≥ 16 px / 44 px.
 *  - 2D-Rückfall (WebGL im Prüflauf aus) mit derselben SVG-Fläche wie 3D.
 *
 * Aufruf: HAUSBOARD_TEST_START_FELD="Anna=44" node scripts/activity-schritt2-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-schritt2");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1000)}`}`);
}
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

let kit = null;
let browser = null;
let offen = null;
const schliesse = (tv, code) =>
  tv
    .evaluate(async (c) => {
      const res = await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: c, action: "close" }),
        cache: "no-store",
      });
      return res.ok;
    }, code)
    .catch(() => false);

async function messeBrett(page) {
  return page.evaluate(() => {
    const vw = innerWidth;
    const vh = innerHeight;
    const root = document.querySelector(".act-brett");
    const R = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), w: Math.round(r.width), h: Math.round(r.height) };
    };
    const vis = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
    };
    const kreuzt = (a, b, t = 1) => a && b && Math.min(a.r, b.r) - Math.max(a.l, b.l) > t && Math.min(a.b, b.b) - Math.max(a.t, b.t) > t;
    const ausserhalb = (r) => r && (r.l < -1 || r.t < -1 || r.r > vw + 1 || r.b > vh + 1);
    const felder = [...document.querySelectorAll(".act-brett__feld")].filter(vis);
    const feldRects = felder.map(R);
    const feldOverlaps = [];
    for (let i = 0; i < feldRects.length; i += 1) {
      for (let j = i + 1; j < feldRects.length; j += 1) {
        if (kreuzt(feldRects[i], feldRects[j], 2)) feldOverlaps.push([i, j]);
      }
    }
    const boardRect = R(document.querySelector(".act-brett__brett"));
    const fieldsAusserhalb = feldRects.filter((r) => !r || !boardRect || r.l < boardRect.l - 2 || r.r > boardRect.r + 2 || r.t < boardRect.t - 2 || r.b > boardRect.b + 2).length;
    const sichtbar = [...root.querySelectorAll("*")]
      .filter((el) => vis(el) && !el.closest("svg") && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0));
    const kleineSchrift = sichtbar
      .map((el) => ({ txt: (el.textContent || "").trim().slice(0, 24), size: parseFloat(getComputedStyle(el).fontSize) }))
      .filter((e) => e.size < 28);
    const box = R(document.querySelector(".act-brett__spielmitte .act-brett__wurfbox"));
    const boxOverlaps = feldRects.filter((r) => kreuzt(r, box, 1)).length;
    const kopf = document.querySelector(".act-brett__kopf");
    const brettspalte = document.querySelector(".act-brett__brettspalte");
    const tafel = document.querySelector(".act-brett__teamtafel");
    const zeilen = [...document.querySelectorAll(".act-brett__teamzeile")].filter(vis);
    const zeilenRects = zeilen.map(R);
    const zeilenOverlaps = [];
    for (let i = 0; i < zeilenRects.length; i += 1) {
      for (let j = i + 1; j < zeilenRects.length; j += 1) {
        if (kreuzt(zeilenRects[i], zeilenRects[j], 1)) zeilenOverlaps.push([i, j]);
      }
    }
    const namen = [...document.querySelectorAll(".act-brett__teamname")].map((el) => (el.textContent || "").trim());
    const fortschritt = [...document.querySelectorAll("[data-act-team-progress]")].map((el) => (el.textContent || "").replace(/\s+/g, " ").trim());
    const figuren = [...document.querySelectorAll(".act-brett__boardfigur")].map((el) => ({
      name: el.getAttribute("data-act-brett-board-name"),
      feld: el.getAttribute("data-act-brett-position"),
      aktiv: el.getAttribute("data-act-brett-aktiv"),
      r: R(el),
    }));
    return {
      vw, vh,
      root: R(root),
      rootZ: root ? getComputedStyle(root).zIndex : "",
      rootOverflow: root ? getComputedStyle(root).overflow : "",
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      laenge: document.querySelector("[data-act-brett-board]")?.getAttribute("data-act-brett-laenge"),
      reihen: document.querySelector("[data-act-brett-board]")?.getAttribute("data-act-brett-reihen"),
      spalten: document.querySelector("[data-act-brett-board]")?.getAttribute("data-act-brett-spalten"),
      felder: felder.length,
      feldBreiteMin: Math.min(...feldRects.map((r) => r.w)),
      feldBreiteMax: Math.max(...feldRects.map((r) => r.w)),
      feldHoeheMin: Math.min(...feldRects.map((r) => r.h)),
      feldOverlaps: feldOverlaps.slice(0, 3),
      box,
      boxOverlaps,
      boxAusserhalb: ausserhalb(box),
      fieldsAusserhalb,
      offeneRunde: document.querySelectorAll("[data-act-brett-offene-runde='true']").length,
      nummern: [...document.querySelectorAll("[data-act-brett-nummer]")].map((el) => (el.textContent || "").trim()),
      zielRechtsUnten: (() => {
        const ziel = [...felder].find((el) => el.getAttribute("data-act-brett-typ") === "ziel");
        const zr = R(ziel);
        return zr ? { x: zr.l, y: zr.t, r: zr.r, b: zr.b } : null;
      })(),
      pfad: !!document.querySelector(".act-brett__pfadspur"),
      pfadLicht: !!document.querySelector(".act-brett__pfadlicht"),
      endspurt: root?.getAttribute("data-act-brett-endspurt") ?? "",
      endspurtKlasse: document.querySelector(".act-brett__brett--endspurt") !== null,
      kopf: R(kopf),
      kopfText: (kopf?.innerText || "").replace(/\s+/g, " ").trim(),
      dauer: document.querySelector("[data-act-tv-dauer]")?.getAttribute("data-act-tv-dauer") ?? "",
      countdown: document.querySelector("[data-act-tv-countdown]")?.getAttribute("data-act-tv-countdown") ?? "",
      teamAktiv: document.querySelector("[data-act-tv-team]")?.textContent?.trim() ?? "",
      darsteller: document.querySelector("[data-act-tv-darsteller]")?.textContent?.trim() ?? "",
      brettspalte: R(brettspalte),
      tafel: R(tafel),
      anteilBrett: brettspalte && root ? Math.round((brettspalte.getBoundingClientRect().width / root.getBoundingClientRect().width) * 100) : 0,
      anteilTafel: tafel && root ? Math.round((tafel.getBoundingClientRect().width / root.getBoundingClientRect().width) * 100) : 0,
      basisBrett: brettspalte ? getComputedStyle(brettspalte).flexBasis : "",
      basisTafel: tafel ? getComputedStyle(tafel).flexBasis : "",
      tafelUeberlapptBrett: kreuzt(R(brettspalte), R(tafel), 1),
      teamNamen: namen,
      fortschritt,
      zeilenOverlaps,
      zeilenAusserhalb: zeilenRects.filter(ausserhalb).length,
      figuren,
      tafelFiguren: [...document.querySelectorAll(".act-brett__teamfigur")].length,
      kleineSchrift: kleineSchrift.slice(0, 8),
      spielbar: !!document.querySelector(".act-brett__spielmitte"),
    };
  });
}

async function handyDaten(page) {
  return page.evaluate(() => {
    const root = document.querySelector(".act-hand");
    const btns = [...document.querySelectorAll(".act-hand button, .act-hand input")].filter((el) => {
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    });
    const klein = btns
      .map((el) => ({ txt: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 26), h: Math.round(el.getBoundingClientRect().height), w: Math.round(el.getBoundingClientRect().width) }))
      .filter((b) => b.h < 44);
    const kleineSchrift = [...document.querySelectorAll(".act-hand button, .act-hand input, .act-hand p, .act-hand h1, .act-hand span")]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && parseFloat(cs.fontSize) < 16;
      })
      .map((el) => ({ txt: (el.textContent || "").trim().slice(0, 20), size: parseFloat(getComputedStyle(el).fontSize) }));
    const zeiten = [...document.querySelectorAll("[data-act-admin-spielzeit]")].map((el) => ({
      min: el.getAttribute("data-act-admin-spielzeit"),
      aktiv: el.getAttribute("aria-pressed"),
      h: Math.round(el.getBoundingClientRect().height),
    }));
    return {
      root: !!root,
      scrollW: document.documentElement.scrollWidth,
      vw: innerWidth,
      klein,
      kleineSchrift: kleineSchrift.slice(0, 6),
      zeiten,
      felder: document.querySelector("[data-act-admin-felder]")?.textContent?.trim() ?? "",
      text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 200),
    };
  });
}

try {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "selina" } });
  const BASE = kit.base;
  const launchEnv = { ...process.env };
  if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    launchEnv.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
    launchEnv.FONTCONFIG_PATH = launchEnv.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
  }
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-webgl", "--disable-webgl2", "--disable-gpu"],
    env: launchEnv,
  });
  const pageerrors = [];
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 160)}`));
  const ctxs = [];

  try {
    const ctxTv = await browser.newContext({ viewport: { width: 1280, height: 450 }, storageState: kit.states.TV_STATE, locale: "de-DE" });
    ctxs.push(ctxTv);
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");

    // 1. Lobby öffnen und Spielzeit 20/40/60 prüfen
    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
    await schlaf(400);
    if (await tv.locator("[data-act-menu='neu']").count()) {
      await tv.locator("[data-act-menu='neu']").focus();
      await tv.keyboard.press("Enter");
    }
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(700);
    const code = ((await tv.locator("[data-act-lobby-code-value]").textContent()) || "").trim();
    const src = await tv.locator("[data-act-lobby-qr]").getAttribute("src");
    const qrText = decodeURIComponent((src.split("text=")[1] ?? "").split("&")[0] ?? "");
    offen = { tv, code };

    const leseZeit = () =>
      tv.evaluate(() => ({
        felder: document.querySelector("[data-act-spielzeit-felder]")?.getAttribute("data-act-spielzeit-felder"),
        felderText: document.querySelector("[data-act-spielzeit-felder]")?.textContent?.trim(),
        aktiv: document.querySelector(".act-salon__zeitbtn.is-aktiv")?.getAttribute("data-act-spielzeit"),
        buttons: [...document.querySelectorAll(".act-salon__zeitbtn")].map((el) => ({
          min: el.getAttribute("data-act-spielzeit"),
          txt: (el.textContent || "").trim(),
          h: Math.round(el.getBoundingClientRect().height),
          w: Math.round(el.getBoundingClientRect().width),
          size: parseFloat(getComputedStyle(el).fontSize),
        })),
      }));
    const z40 = await leseZeit();
    check(
      "TV-Lobby: Standard 40 min zeigt direkt daneben 32 Felder; 20/60 stehen als Ziele ≥ 56 px bereit, Text 28 px.",
      z40.aktiv === "40" && z40.felder === "32" && z40.felderText === "32 Felder" &&
        z40.buttons.map((b) => b.txt).join("|") === "20 min|40 min|60 min" &&
        z40.buttons.every((b) => b.h >= 56 && b.w >= 56 && b.size >= 28),
      z40,
    );
    await tv.locator("[data-act-spielzeit='20']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(() => document.querySelector("[data-act-spielzeit-felder]")?.getAttribute("data-act-spielzeit-felder") === "18", null, { timeout: 8000 });
    const z20 = await leseZeit();
    check("TV-Lobby: 20 min schaltet auf 18 Felder, Anzeige steht direkt neben der Zeit.", z20.aktiv === "20" && z20.felder === "18" && z20.felderText === "18 Felder", z20);
    await tv.locator("[data-act-spielzeit='60']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(() => document.querySelector("[data-act-spielzeit-felder]")?.getAttribute("data-act-spielzeit-felder") === "48", null, { timeout: 8000 });
    const z60 = await leseZeit();
    check("TV-Lobby: 60 min schaltet auf 48 Felder, Anzeige steht direkt neben der Zeit.", z60.aktiv === "60" && z60.felder === "48" && z60.felderText === "48 Felder", z60);
    await tv.locator("[data-act-spielzeit='40']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(() => document.querySelector("[data-act-spielzeit-felder]")?.getAttribute("data-act-spielzeit-felder") === "32", null, { timeout: 8000 });
    await tv.locator("[data-act-spielzeit='60']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(() => document.querySelector("[data-act-spielzeit-felder]")?.getAttribute("data-act-spielzeit-felder") === "48", null, { timeout: 8000 });
    await schlaf(400);
    const lobbyFit = await tv.evaluate(() => {
      const f = document.querySelector("[data-act-spielzeit-felder]")?.getBoundingClientRect();
      const teams = document.querySelector("[data-act-lobby-players]")?.getBoundingClientRect();
      const scrollW = document.documentElement.scrollWidth;
      return { fRight: f ? Math.round(f.right) : 0, teamsLeft: teams ? Math.round(teams.left) : 0, scrollW, vw: innerWidth };
    });
    check(
      "TV-Lobby 1280×450: „48 Felder“ bleibt in der linken Spalte und läuft nicht in die Teamspalten, kein Scrollen.",
      lobbyFit.fRight > 0 && lobbyFit.teamsLeft > 0 && lobbyFit.fRight <= lobbyFit.teamsLeft - 8 && lobbyFit.scrollW <= lobbyFit.vw,
      lobbyFit,
    );
    await tv.screenshot({ path: path.join(OUT, "lobby-1280x450.png") });
    await tv.setViewportSize({ width: 1280, height: 720 });
    await schlaf(400);
    await tv.screenshot({ path: path.join(OUT, "lobby-1280x720.png") });
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await schlaf(400);
    await tv.screenshot({ path: path.join(OUT, "lobby-1920x1080.png") });
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(400);

    // 2. Handy Anna tritt bei, Admin-Leiste zeigt Spielzeit, Gast Ben dazu
    const ctxHand = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", isMobile: true, hasTouch: true, reducedMotion: "reduce" });
    ctxs.push(ctxHand);
    await ctxHand.addInitScript(() => {
      try { localStorage.setItem("hausboard_guest_name", "Anna"); } catch {}
    });
    const handy = await ctxHand.newPage();
    watch(handy, "Handy Anna");
    await handy.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
    await handy.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await handy.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    const handVor = await handyDaten(handy);
    check(
      "Admin-Handy: Leiste zeigt 20/40/60 min mit 48 Feldern, Ziele ≥ 44 px, Text ≥ 16 px, kein waagerechtes Scrollen.",
      handVor.root && handVor.scrollW <= handVor.vw && handVor.klein.length === 0 && handVor.kleineSchrift.length === 0 &&
        handVor.zeiten.map((z) => z.min).join("|") === "20|40|60" &&
        handVor.zeiten.find((z) => z.min === "60")?.aktiv === "true" &&
        handVor.zeiten.every((z) => z.h >= 44) &&
        handVor.felder === "48 Felder",
      handVor,
    );
    await handy.locator("[data-act-figur-option]").first().click();
    await handy.locator("[data-act-figur-fertig]").click();
    await handy.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 }).catch(() => {});
    await schlaf(400);
    await handy.screenshot({ path: path.join(OUT, "handy-390x844-bereit.png"), fullPage: false });
    await handy.locator("[data-act-admin-spielzeit='20']").focus();
    await handy.keyboard.press("Enter");
    await handy.waitForFunction(() => document.querySelector("[data-act-admin-felder]")?.getAttribute("data-act-admin-felder") === "18", null, { timeout: 8000 });
    const hand20 = await handyDaten(handy);
    check("Admin-Handy: 20 min schaltet auf 18 Felder, Anzeige daneben.", hand20.felder === "18 Felder", hand20);
    await handy.locator("[data-act-admin-spielzeit='60']").focus();
    await handy.keyboard.press("Enter");
    await handy.waitForFunction(() => document.querySelector("[data-act-admin-felder]")?.getAttribute("data-act-admin-felder") === "48", null, { timeout: 8000 });
    await handy.locator("[data-act-admin-gast-name]").fill("Ben");
    await handy.locator("[data-act-admin-gast-add]").click();
    await schlaf(1000);
    // Warten, bis der TV beide Personen sieht und Start frei ist
    await tv.waitForFunction(() => {
      const btn = document.querySelector("[data-act-lobby-start]");
      return btn && !btn.disabled;
    }, null, { timeout: 12000 }).catch(() => {});
    await handy.screenshot({ path: path.join(OUT, "handy-390x844.png"), fullPage: false });
    const handNach = await handyDaten(handy);
    check(
      "Handy 390×844 nach Gast: Text ≥ 16 px, Ziele ≥ 44 px, kein waagerechtes Scrollen.",
      handNach.root && handNach.scrollW <= handNach.vw && handNach.klein.length === 0 && handNach.kleineSchrift.length === 0,
      handNach,
    );

    // 3. Partie starten: 48er-Brett mit Endspurt (Test-Seam Anna=44)
    await tv.locator("[data-act-lobby-start]").focus();
    await tv.keyboard.press("Enter");
    const gestartet = await tv.waitForSelector("[data-act-brett-board]", { timeout: 15000 }).then(() => true).catch(() => false);
    check("Start am TV öffnet die Spielbühne mit dem dynamischen Brett.", gestartet);
    await schlaf(1400);

    for (const [w, h] of [[1280, 450], [1280, 720], [1920, 1080]]) {
      await tv.setViewportSize({ width: w, height: h });
      await schlaf(700);
      const m = await messeBrett(tv);
      await tv.screenshot({ path: path.join(OUT, `brett-${w}x${h}.png`) });
      check(
        `TV ${w}×${h}: 48 Felder in 3 Reihen à 16, Ziel rechts unten, Offene Runde 7× mit Rahmen, Pfad + Endspurt-Licht sichtbar.`,
        m.laenge === "48" && m.reihen === "16/16/16" && m.spalten === "16" && m.felder === 48 &&
          m.offeneRunde === 7 && m.pfad && m.pfadLicht && m.feldOverlaps.length === 0 &&
          m.fieldsAusserhalb === 0 && m.box && m.boxOverlaps === 0 && !m.boxAusserhalb &&
          m.zielRechtsUnten && m.zielRechtsUnten.r > m.vw * 0.45 && m.zielRechtsUnten.b > m.vh * 0.55,
        m,
      );
      check(
        `TV ${w}×${h}: Kopfzeile 44–64 px, 75 % Brett / 25 % Teamtafel, Teamtafel überlappt nicht, Figuren und Fortschritt da.`,
        m.kopf && m.kopf.h >= 44 && m.kopf.h <= 64 &&
          m.basisBrett === "75%" && m.basisTafel === "25%" &&
          m.anteilBrett >= 70 && m.anteilBrett <= 79 &&
          m.anteilTafel >= 21 && m.anteilTafel <= 30 &&
          !m.tafelUeberlapptBrett && m.zeilenOverlaps.length === 0 &&
          m.teamNamen.join("|") === "Wettmeister|Kleine Flamme" &&
          m.tafelFiguren >= 2 && m.fortschritt.length === 2 &&
          m.fortschritt.some((t) => t.includes("/ 48")) &&
          m.figuren.length === 2,
        { kopf: m.kopf, anteilBrett: m.anteilBrett, anteilTafel: m.anteilTafel, teamNamen: m.teamNamen, fortschritt: m.fortschritt, figuren: m.figuren },
      );
      check(
        `TV ${w}×${h}: Dauer/Länge, Team + Darsteller und Countdown in der Kopfzeile; kein Scrollen, Text ≥ 28 px, kein Überlappen.`,
        m.dauer === "60 min · 48 Felder" && /^\d+:\d{2}$/.test(m.countdown) &&
          m.teamAktiv.length > 0 && m.darsteller.startsWith("·") &&
          m.scrollW <= m.vw && m.scrollH <= m.vh &&
          m.kleineSchrift.length === 0 &&
          m.zeilenAusserhalb === 0 &&
          m.root && m.rootZ === "400",
        { dauer: m.dauer, countdown: m.countdown, teamAktiv: m.teamAktiv, darsteller: m.darsteller, scroll: [m.scrollW, m.scrollH], kleineSchrift: m.kleineSchrift },
      );
    }
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(500);
    const mEnd = await messeBrett(tv);
    check(
      "Endspurt: Team auf Feld 45/48 aktiviert das Messing-Licht am Ziel und am Restpfad, ohne reduced-motion-Puls im 2D-Rückfall sichtbar.",
      mEnd.endspurt === "true" && mEnd.endspurtKlasse && mEnd.pfadLicht &&
        mEnd.fortschritt.some((t) => t.includes("Feld 45 / 48")),
      { endspurt: mEnd.endspurt, endspurtKlasse: mEnd.endspurtKlasse, pfadLicht: mEnd.pfadLicht, fortschritt: mEnd.fortschritt },
    );

    // 4. Großes Feld 1280×450: 52-px-Felder mit 28-px-Nummern, keine Namen im Feld
    await schlaf(200);
    const kompakt = await tv.evaluate(() => {
      const felder = [...document.querySelectorAll(".act-brett__feld")];
      const nameSichtbar = felder.some((el) => {
        const n = el.querySelector(".act-brett__feldname");
        return n && getComputedStyle(n).display !== "none";
      });
      const nummern = felder.map((el) => el.querySelector("[data-act-brett-nummer]")).filter(Boolean);
      return {
        nameSichtbar,
        nummernAnzahl: nummern.length,
        nummerMin: Math.min(...nummern.map((el) => parseFloat(getComputedStyle(el).fontSize))),
        feldBreiteMin: Math.min(...felder.map((el) => el.getBoundingClientRect().width)),
        feldBreiteMax: Math.max(...felder.map((el) => el.getBoundingClientRect().width)),
        feldHoeheMin: Math.min(...felder.map((el) => el.getBoundingClientRect().height)),
        textUeberlappt: felder.some((el) => {
          const sym = el.querySelector(".act-brett__symbol")?.getBoundingClientRect();
          const num = el.querySelector("[data-act-brett-nummer]")?.getBoundingClientRect();
          return sym && num && Math.min(sym.bottom, num.bottom) - Math.max(sym.top, num.top) > 2;
        }),
      };
    });
    check(
      "48er-Brett bei 1280×450: im Feld nur Symbol + 28-px-Nummer (kein Langname), Felder quadratisch ca. 47–52 px.",
      !kompakt.nameSichtbar && kompakt.nummernAnzahl === 48 && kompakt.nummerMin >= 28 &&
        kompakt.feldBreiteMin > 45 && kompakt.feldBreiteMax < 56 &&
        Math.abs(kompakt.feldBreiteMin - kompakt.feldHoeheMin) <= 3 &&
        !kompakt.textUeberlappt,
      kompakt,
    );

    await schliesse(tv, code);
    offen = null;
  } catch (error) {
    check("Schritt 2: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 900));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const ctx of ctxs) await ctx.close().catch(() => {});
  }
  check("Schritt 2: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Schritt 2: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "activity-schritt2-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
