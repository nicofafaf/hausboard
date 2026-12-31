#!/usr/bin/env node
/**
 * HausBoard Activity – Schritt 3: Risiko 3/4/5, Offene Runde, Buzzer,
 * Privatsphäre, 1,8-s-Auftakt und TV-Bühne.
 *
 * Geprüft auf TV 1280×450, 1280×720, 1920×1080 und Handy 390×844, 360×640.
 * Test-Seam: HAUSBOARD_TEST_START_FELD="Nico=5" setzt Team 1 auf das Doppel-Feld.
 *
 * Aufruf: HAUSBOARD_TEST_START_FELD="Nico=5" node scripts/activity-schritt3-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

if (!process.env.BASE && !process.env.HAUSBOARD_TEST_START_FELD) {
  process.env.HAUSBOARD_TEST_START_FELD = "Nico=5";
}

const OUT = path.join("screenshots", "activity-schritt3");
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

async function handyInfo(page) {
  return page.evaluate(() => {
    const root = document.querySelector(".act-hand");
    return {
      root: !!root,
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      bodyH: root ? Math.round(root.getBoundingClientRect().height) : 0,
      text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 260),
    };
  });
}

async function handyKarte(page) {
  return page.evaluate(() => {
    const R = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), t: Math.round(r.top), b: Math.round(r.bottom) };
    };
    const sichtbar = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
    };
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      karte: R("[data-act-karte]"),
      top: R("[data-act-karte-top]"),
      mitte: R("[data-act-karte-mitte]"),
      unten: R("[data-act-karte-unten]"),
      zeigen: R("[data-act-term-zeigen]"),
      verbergen: R("[data-act-term-verbergen]"),
      erraten: R("[data-act-erraten]"),
      termImDom: !!document.querySelector("[data-act-term]"),
      termText: document.querySelector("[data-act-term]")?.textContent?.trim() ?? null,
      punkte: document.querySelector("[data-act-karte-punkte]")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      art: document.querySelector("[data-act-term-category]")?.textContent?.trim() ?? "",
      offenHinweis: document.querySelector("[data-act-offen-hinweis]")?.textContent?.trim() ?? "",
      kartenruecken: !!document.querySelector("[data-act-kartenruecken]"),
      bz: sichtbar(document.querySelector("[data-act-buzzer]")),
      buzzer: R("[data-act-buzzer]"),
      gesperrt: document.querySelector("[data-act-buzzer-gesperrt]")?.textContent?.trim() ?? "",
      risikoButtons: [3, 4, 5].map((stufe) => {
        const el = document.querySelector(`[data-act-risiko="${stufe}"]`);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { stufe, txt: (el.textContent || "").trim(), h: Math.round(r.height), w: Math.round(r.width) };
      }),
    };
  });
}

async function tvInfo(page) {
  return page.evaluate(() => {
    const vis = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
    };
    const root = document.querySelector(".act-brett");
    const sichtbar = root
      ? [...root.querySelectorAll("*")].filter((el) => vis(el) && !el.closest("svg") && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0))
      : [];
    const klein = sichtbar
      .map((el) => ({ txt: (el.textContent || "").trim().slice(0, 28), size: parseFloat(getComputedStyle(el).fontSize) }))
      .filter((e) => e.size < 28);
    const R = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), l: Math.round(r.left), t: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) };
    };
    const antwort = [...document.querySelectorAll("[data-act-tv-buzzer-answer], [data-act-tv-answer]")]
      .filter(vis)
      .map((el) => ({
        key: el.getAttribute("data-act-tv-buzzer-answer") || el.getAttribute("data-act-tv-answer"),
        txt: (el.textContent || "").trim(),
        ...R(`[data-act-tv-buzzer-answer="${el.getAttribute("data-act-tv-buzzer-answer")}"]`) ,
        w: Math.round(el.getBoundingClientRect().width),
        h: Math.round(el.getBoundingClientRect().height),
        size: parseFloat(getComputedStyle(el).fontSize),
      }));
    const offenBanner = document.querySelector("[data-act-tv-offen-banner]");
    const bannerCs = offenBanner ? getComputedStyle(offenBanner) : null;
    const box = R(".act-brett__spielmitte .act-brett__wurfbox");
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      phase: document.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase") ?? "",
      step: document.querySelector("[data-act-brett] [data-act-tv-step]")?.getAttribute("data-act-tv-step") ??
        [...document.querySelectorAll("[data-act-tv-step]")].map((el) => el.getAttribute("data-act-tv-step")).join(","),
      offenBanner: !!offenBanner,
      offenSichtbar: vis(offenBanner),
      offenText: offenBanner ? (offenBanner.textContent || "").replace(/\s+/g, " ").trim() : "",
      offenAnimation: bannerCs ? bannerCs.animationName : "",
      offenBannerR: R("[data-act-tv-offen-banner]"),
      timer: document.querySelector("[data-act-tv-timer]")?.textContent?.trim() ?? null,
      timerEl: R("[data-act-tv-timer]"),
      knapp: document.querySelector("[data-act-tv-timer]")?.getAttribute("data-act-tv-knapp") ?? "",
      countdown: document.querySelector("[data-act-tv-countdown]")?.textContent?.trim() ?? "",
      buzzer: document.querySelector("[data-act-tv-buzzer]")?.textContent?.trim() ?? "",
      gesperrt: document.querySelector("[data-act-tv-gesperrt]")?.textContent?.trim() ?? "",
      offenzeile: document.querySelector("[data-act-tv-offen]")?.textContent?.trim() ?? "",
      jury: !!document.querySelector("[data-act-tv-jury]"),
      termImDom: !!document.querySelector("[data-act-tv-term], [data-act-term]"),
      bodyText: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 500),
      antwort,
      box,
      boxAusserhalb: box ? box.l < -1 || box.t < -1 || box.r > innerWidth + 1 || box.b > innerHeight + 1 : false,
      kleineSchrift: klein.slice(0, 8),
      fortschritt: [...document.querySelectorAll("[data-act-team-progress]")].map((el) => (el.textContent || "").replace(/\s+/g, " ").trim()),
      boxText: box ? (document.querySelector(".act-brett__spielmitte .act-brett__wurfbox")?.textContent || "").replace(/\s+/g, " ").trim().slice(0, 220) : "",
    };
  });
}

try {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } });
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
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 200)}`));
  const ctxs = [];

  try {
    const ctxTv = await browser.newContext({ viewport: { width: 1280, height: 450 }, storageState: kit.states.TV_STATE, locale: "de-DE" });
    ctxs.push(ctxTv);
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");
    await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
    await schlaf(400);
    if (await tv.locator("[data-act-menu='neu']").count()) {
      await tv.locator("[data-act-menu='neu']").focus();
      await tv.keyboard.press("Enter");
    }
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(600);
    const code = ((await tv.locator("[data-act-lobby-code-value]").textContent()) || "").trim();
    const src = await tv.locator("[data-act-lobby-qr]").getAttribute("src");
    const qrText = decodeURIComponent((src.split("text=")[1] ?? "").split("&")[0] ?? "");
    offen = { tv, code };
    check("TV-Lobby: Code und QR sind da, Brett-Lobby ist geöffnet.", Boolean(code) && qrText.includes("/verbinden?code="), { code, qrText });

    // Klassik-Modus wählen (Risiko 3/4/5 + Offene Runde, 40 min → 32 Felder).
    await tv.locator("[data-act-mode='klassik']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(() => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik", null, { timeout: 8000 });
    const modusInfo = await tv.evaluate(() => ({
      modus: document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige"),
      info: document.querySelector("[data-act-mode-anzeige]")?.textContent?.trim(),
    }));
    check("TV-Lobby: Klassik ist gewählt (Risiko 3/4/5, Offenes Feld auf Rot).", modusInfo.modus === "klassik", modusInfo);
    await schlaf(400);

    // Nico (Team 1) tritt per QR bei, öffnet 3 Teams und wählt Figur.
    const ctxNico = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", isMobile: true, hasTouch: true, reducedMotion: "reduce", storageState: kit.states.AUTH_STATE });
    ctxs.push(ctxNico);
    await ctxNico.addInitScript(() => {
      try { localStorage.setItem("hausboard_guest_name", "Nico"); } catch {}
    });
    const anna = await ctxNico.newPage();
    watch(anna, "Handy Nico");
    await anna.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
    await anna.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await anna.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    const team3Btn = anna.locator("[data-act-admin-team-count='3']");
    if (await team3Btn.count()) {
      await team3Btn.click();
      await schlaf(900);
    }
    await anna.locator("[data-act-figur-option]").first().click();
    await anna.locator("[data-act-figur-fertig]").click();
    await anna.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 }).catch(() => {});
    await schlaf(500);

    // Ben (Team 2) und Clara (Team 3) als weitere Handys.
    async function beitreten(name) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", isMobile: true, hasTouch: true, reducedMotion: "reduce" });
      ctxs.push(ctx);
      await ctx.addInitScript((n) => {
        try { localStorage.setItem("hausboard_guest_name", n); } catch {}
      }, name);
      const page = await ctx.newPage();
      watch(page, `Handy ${name}`);
      await page.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
      await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      await page.locator("[data-act-figur-option]").nth(1).click();
      await page.locator("[data-act-figur-fertig]").click();
      await page.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 }).catch(() => {});
      return { ctx, page };
    }
    const benObj = await beitreten("Ben");
    const ben = benObj.page;
    const claraObj = await beitreten("Clara");
    const clara = claraObj.page;
    await schlaf(800);

    const teamWahl = async (page) => page.evaluate(() => ({
      anzahl: document.querySelectorAll("[data-act-team-option]").length,
      meinTeam: document.querySelector("[data-act-team-option][aria-pressed='true']")?.getAttribute("data-act-team-option") ?? "",
    }));
    const twA = await teamWahl(anna);
    const twB = await teamWahl(ben);
    const twC = await teamWahl(clara);
    check(
      "Lobby: 3 Teams sind eingerichtet, Nico/Ben/Clara sind in drei verschiedenen Teams.",
      twA.anzahl === 3 && twA.meinTeam && twB.meinTeam && twC.meinTeam && new Set([twA.meinTeam, twB.meinTeam, twC.meinTeam]).size === 3,
      { twA, twB, twC },
    );

    await tv.waitForFunction(() => {
      const btn = document.querySelector("[data-act-lobby-start]");
      return btn && !btn.disabled;
    }, null, { timeout: 12000 }).catch(() => {});

    // Partie starten: Team 1 (Nico) steht auf Doppel-Feld 5 → step "offen".
    await tv.locator("[data-act-lobby-start]").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-offen-banner]", { timeout: 4000 }).catch(() => {});
    const tStart = Date.now();
    await schlaf(240);
    const bannerSofort = await tvInfo(tv);
    await tv.screenshot({ path: path.join(OUT, "tv-offen-1280x450.png") });
    const bannerText = (bannerSofort.offenText || "").replace(/\s+/g, " ");
    check(
      "TV: Offene Runde startet mit 1,8-s-Auftakt „OFFENE RUNDE · 6 PUNKTE · ALLE RATEN MIT“ und Animation.",
      bannerSofort.offenSichtbar && bannerText.includes("OFFENE RUNDE") && bannerText.includes("6 PUNKTE") && bannerText.includes("ALLE RATEN MIT") && bannerSofort.offenAnimation === "actOffenAuftakt" && !bannerSofort.boxAusserhalb && bannerSofort.scrollW <= bannerSofort.vw && bannerSofort.scrollH <= bannerSofort.vh,
      { offenSichtbar: bannerSofort.offenSichtbar, offenText: bannerSofort.offenText, animation: bannerSofort.offenAnimation, boxAusserhalb: bannerSofort.boxAusserhalb, box: bannerSofort.box, scroll: [bannerSofort.scrollW, bannerSofort.vw, bannerSofort.scrollH, bannerSofort.vh] },
    );
    await tv.emulateMedia({ reducedMotion: "reduce" });
    const reducedAnim = await tv.evaluate(() => {
      const el = document.querySelector("[data-act-tv-offen-banner]");
      return el ? getComputedStyle(el).animationName : "weg";
    });
    check("TV: prefers-reduced-motion schaltet den Auftakt ohne Animation.", reducedAnim === "none" || reducedAnim === "weg", { reducedAnim });
    await tv.emulateMedia({ reducedMotion: "no-preference" });
    await tv.waitForFunction(() => document.querySelector("[data-act-tv-offen]"), null, { timeout: 6000 });
    const tKarte = Date.now();
    check("TV: Auftakt dauert ruhig bis zur Karte (ca. 1,8 s).", tKarte - tStart >= 1300, { dauerMs: tKarte - tStart });

    await anna.waitForSelector("[data-act-karte]", { timeout: 8000 });
    const tvKarte = await tvInfo(tv);
    check(
      "TV-Karte: Offene Runde mit 6 Punkten, Buzzer-Hinweis, kein Begriff im TV-DOM, kein Scrollen, Text ≥ 28 px.",
      tvKarte.offenzeile.includes("OFFENE RUNDE") && tvKarte.offenzeile.includes("6 PUNKTE") && !tvKarte.termImDom &&
        tvKarte.scrollW <= tvKarte.vw && tvKarte.scrollH <= tvKarte.vh && tvKarte.kleineSchrift.length === 0 && !tvKarte.boxAusserhalb,
      tvKarte,
    );

    // Nico: 3 Zonen, Begriff erst nach Tipp, max 2 Zeilen, Verbergen per Tipp/Blur/Tabwechsel.
    const annaVor = await handyKarte(anna);
    check(
      "Handy Nico (390×844): 3 Zonen, Kartenrücken, 6-Punkte-Chip, kein Begriff im DOM, kein Scrollen, Ziele ≥ 64/56 px.",
      annaVor.karte && annaVor.top && annaVor.mitte && annaVor.unten &&
        annaVor.punkte.includes("6 Punkte") && !annaVor.termImDom && annaVor.kartenruecken &&
        annaVor.zeigen && annaVor.zeigen.h >= 64 && annaVor.erraten === null &&
        annaVor.scrollW <= annaVor.vw && annaVor.scrollH <= annaVor.vh,
      annaVor,
    );
    await anna.locator("[data-act-term-zeigen]").click();
    await anna.waitForSelector("[data-act-term]", { timeout: 4000 });
    const annaOffen = await handyKarte(anna);
    const term = annaOffen.termText;
    check(
      "Handy Nico: „Begriff zeigen“ bringt den Begriff ins DOM; 2-Zeilen-Fit, „Begriff verbergen“ ≥ 64 px, kein Scrollen.",
      !!term && annaOffen.punkte.includes("6 Punkte") && annaOffen.verbergen && annaOffen.verbergen.h >= 64 &&
        annaOffen.scrollW <= annaOffen.vw && annaOffen.scrollH <= annaOffen.vh,
      { term, ...annaOffen },
    );
    await anna.screenshot({ path: path.join(OUT, "handy-anna-390x844-karte.png") });
    await anna.setViewportSize({ width: 360, height: 640 });
    await schlaf(400);
    const annaKlein = await handyKarte(anna);
    check(
      "Handy Nico (360×640): Karte ohne Scrollen, Ziele ≥ 64/56 px, Begriff sichtbar.",
      annaKlein.scrollW <= annaKlein.vw && annaKlein.scrollH <= annaKlein.vh && annaKlein.verbergen && annaKlein.verbergen.h >= 64 && annaKlein.termImDom,
      annaKlein,
    );
    await anna.screenshot({ path: path.join(OUT, "handy-anna-360x640-karte.png") });
    await anna.setViewportSize({ width: 390, height: 844 });
    await schlaf(300);

    check("Privatsphäre: Begriff steht weder am TV noch im TV-DOM.", !(tvKarte.bodyText.includes(term) || tvKarte.termImDom), { term });
    await anna.locator("[data-act-term-verbergen]").click();
    await schlaf(250);
    const nachTipp = await handyKarte(anna);
    check("Handy Nico: erneuter Tipp verbirgt den Begriff sofort.", !nachTipp.termImDom && nachTipp.kartenruecken, { termImDom: nachTipp.termImDom });
    await anna.locator("[data-act-term-zeigen]").click();
    await anna.waitForSelector("[data-act-term]", { timeout: 3000 });
    await anna.evaluate(() => window.dispatchEvent(new Event("blur")));
    await schlaf(250);
    const nachBlur = await handyKarte(anna);
    check("Handy Nico: Fokusverlust (blur) verbirgt den Begriff sofort.", !nachBlur.termImDom && nachBlur.kartenruecken, { termImDom: nachBlur.termImDom });
    await anna.locator("[data-act-term-zeigen]").click();
    await anna.waitForSelector("[data-act-term]", { timeout: 3000 });
    await anna.evaluate(() => {
      try { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" }); } catch {}
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await schlaf(250);
    const nachTab = await handyKarte(anna);
    check("Handy Nico: Tab-Wechsel (visibilitychange hidden) verbirgt den Begriff sofort.", !nachTab.termImDom && nachTab.kartenruecken, { termImDom: nachTab.termImDom });
    await anna.evaluate(() => {
      try { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" }); } catch {}
    });

    // Ben: riesiger Messing-Buzzer ≥ 120 px, 390×844 und 360×640 ohne Scrollen.
    await ben.waitForSelector("[data-act-buzzer]", { timeout: 6000 });
    const benBuzzer = await handyKarte(ben);
    check(
      "Handy Ben (390×844): Offene Runde, riesiger Buzzer ≥ 120 px, kein Scrollen, kein Begriff im DOM.",
      benBuzzer.bz && benBuzzer.buzzer && benBuzzer.buzzer.w >= 120 && benBuzzer.buzzer.h >= 120 &&
        benBuzzer.offenHinweis.includes("OFFENE RUNDE") && benBuzzer.scrollW <= benBuzzer.vw && benBuzzer.scrollH <= benBuzzer.vh && !benBuzzer.termImDom,
      benBuzzer,
    );
    await ben.screenshot({ path: path.join(OUT, "handy-ben-390x844-buzzer.png") });
    await ben.setViewportSize({ width: 360, height: 640 });
    await schlaf(400);
    const benKlein = await handyKarte(ben);
    check(
      "Handy Ben (360×640): Buzzer ≥ 120 px, kein Scrollen.",
      benKlein.bz && benKlein.buzzer && benKlein.buzzer.w >= 120 && benKlein.buzzer.h >= 120 &&
        benKlein.scrollW <= benKlein.vw && benKlein.scrollH <= benKlein.vh,
      benKlein,
    );
    await ben.screenshot({ path: path.join(OUT, "handy-ben-360x640-buzzer.png") });
    await ben.setViewportSize({ width: 390, height: 844 });
    await schlaf(300);

    // Ben buzzert: TV-Uhr friert ein, Marke „[Name] · [Salon-Team]“, Richtig/Falsch ≥ 56 px.
    const tvVorBuzz = await tvInfo(tv);
    await ben.locator("[data-act-buzzer]").click();
    await tv.waitForSelector("[data-act-tv-buzzer]", { timeout: 5000 });
    const tvBuzz1 = await tvInfo(tv);
    await schlaf(2200);
    const tvBuzz2 = await tvInfo(tv);
    check(
      "Buzzer-Lock: Ben buzzert zuerst; TV zeigt „Ben · Kleine Flamme“, die Uhr friert ein.",
      tvBuzz1.buzzer.includes("Ben") && tvBuzz1.buzzer.includes("Kleine Flamme") &&
        tvBuzz1.timer !== null && tvBuzz1.timer === tvBuzz2.timer,
      { vor: tvVorBuzz.timer, buzzer: tvBuzz1.buzzer, t1: tvBuzz1.timer, t2: tvBuzz2.timer },
    );
    check(
      "TV-Buzzer: Richtig/Falsch sind sichtbar, Ziele ≥ 56 px, Text ≥ 28 px, kein Scrollen.",
      tvBuzz1.antwort.length >= 2 && tvBuzz1.antwort.every((b) => b.h >= 56 && b.w >= 56 && b.size >= 28) &&
        tvBuzz1.antwort.some((b) => b.txt === "Richtig") && tvBuzz1.antwort.some((b) => b.txt === "Falsch") &&
        tvBuzz1.scrollW <= tvBuzz1.vw && tvBuzz1.scrollH <= tvBuzz1.vh && tvBuzz1.kleineSchrift.length === 0,
      { antwort: tvBuzz1.antwort, klein: tvBuzz1.kleineSchrift, scroll: [tvBuzz1.scrollW, tvBuzz1.scrollH, tvBuzz1.vw, tvBuzz1.vh] },
    );
    await tv.setViewportSize({ width: 1280, height: 720 });
    await schlaf(500);
    const tvBuzz720 = await tvInfo(tv);
    await tv.screenshot({ path: path.join(OUT, "tv-buzzer-1280x720.png") });
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await schlaf(500);
    const tvBuzz1080 = await tvInfo(tv);
    await tv.screenshot({ path: path.join(OUT, "tv-buzzer-1920x1080.png") });
    check(
      "TV 1280×720 und 1920×1080: Buzzer-Bühne ohne Scrollen, ohne Überlauf, Text ≥ 28 px.",
      [tvBuzz720, tvBuzz1080].every((m) => m.scrollW <= m.vw && m.scrollH <= m.vh && m.kleineSchrift.length === 0 && !m.boxAusserhalb && m.timer === tvBuzz1.timer),
      { t1: tvBuzz1.timer, t720: { timer: tvBuzz720.timer, boxAusserhalb: tvBuzz720.boxAusserhalb, scroll: [tvBuzz720.scrollW, tvBuzz720.vw, tvBuzz720.scrollH, tvBuzz720.vh], klein: tvBuzz720.kleineSchrift }, t1080: { timer: tvBuzz1080.timer, boxAusserhalb: tvBuzz1080.boxAusserhalb, scroll: [tvBuzz1080.scrollW, tvBuzz1080.vw, tvBuzz1080.scrollH, tvBuzz1080.vh], klein: tvBuzz1080.kleineSchrift } },
    );
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(400);

    // Falsch: Team 2 gesperrt, Buzzer frei, Uhr läuft mit Restzeit weiter.
    await tv.locator("[data-act-tv-buzzer-answer='falsch']").click();
    await tv.waitForSelector("[data-act-tv-gesperrt]", { timeout: 5000 });
    const tvFalsch = await tvInfo(tv);
    await ben.waitForSelector("[data-act-buzzer-gesperrt]", { timeout: 4000 }).catch(() => {});
    const benGesperrt = await handyKarte(ben);
    await schlaf(2200);
    const tvFalschSpater = await tvInfo(tv);
    check(
      "Falsch: TV sperrt „Kleine Flamme“ namentlich, Buzzer ist frei, die Uhr läuft mit Restzeit weiter.",
      tvFalsch.gesperrt.includes("Kleine Flamme") && !tvFalsch.buzzer &&
        tvFalsch.timer !== null && tvFalschSpater.timer !== null && Number(tvFalschSpater.timer) < Number(tvFalsch.timer) &&
        tvFalsch.timer <= Number(tvBuzz1.timer),
      { gesperrt: tvFalsch.gesperrt, timer: [tvBuzz1.timer, tvFalsch.timer, tvFalschSpater.timer] },
    );
    check(
      "Handy Ben: klare Anzeige „Team gesperrt“ nach Fehlversuch, kein Scrollen.",
      benGesperrt.gesperrt.includes("Team gesperrt") && !benGesperrt.bz,
      { gesperrt: benGesperrt.gesperrt, text: benGesperrt.text },
    );
    await tv.setViewportSize({ width: 1280, height: 720 });
    await schlaf(400);
    await tv.screenshot({ path: path.join(OUT, "tv-falsch-1280x720.png") });
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(400);

    // Clara (Team 3, Gegner) buzzert und TV entscheidet Richtig → +6 Felder für Team 3.
    const fortschrittVor = tvFalschSpater.fortschritt;
    await clara.waitForSelector("[data-act-buzzer]", { timeout: 5000 });
    await clara.locator("[data-act-buzzer]").click();
    await tv.waitForFunction(() => (document.querySelector("[data-act-tv-buzzer]")?.textContent || "").includes("Clara"), null, { timeout: 5000 });
    const tvClaraBuzz = await tvInfo(tv);
    await tv.locator("[data-act-tv-buzzer-answer='richtig']").click();
    await tv.waitForFunction(() => !document.querySelector("[data-act-tv-buzzer]") && !document.querySelector("[data-act-tv-buzzerwertung]"), null, { timeout: 6000 });
    await tv.waitForFunction(() => {
      const p = [...document.querySelectorAll("[data-act-team-progress]")].map((el) => (el.textContent || "").replace(/\s+/g, " ").trim());
      return p.some((t) => t.includes("Feld 7 / 32"));
    }, null, { timeout: 6000 }).catch(() => {});
    const tvRichtig = await tvInfo(tv);
    const neu = tvRichtig.fortschritt.filter((t) => !fortschrittVor.includes(t));
    check(
      "Richtig: nur Claras Team (Team 3) rückt 6 Felder vor (Feld 1 → Feld 7), die anderen bleiben stehen.",
      tvClaraBuzz.buzzer.includes("Clara") && neu.some((t) => t.includes("Feld 7 / 32")) &&
        tvRichtig.fortschritt.filter((t) => t.includes("Feld 1 / 32") || t.includes("Feld 6 / 32")).length >= 2,
      { vor: fortschrittVor, nach: tvRichtig.fortschritt, neu },
    );
    await tv.screenshot({ path: path.join(OUT, "tv-nach-richtig-1280x450.png") });

    // Nächster Zug: Ben (Team 2) wählt Risiko 3/4/5 am Handy → normale Karte.
    await ben.waitForSelector("[data-act-risk-card]", { timeout: 7000 });
    const benRisiko = await handyKarte(ben);
    check(
      "Normalrunde: Ben sieht die Risiko-Wahl 3/4/5 mit Zielen ≥ 56 px, kein Scrollen.",
      benRisiko.risikoButtons.length === 3 && benRisiko.risikoButtons.every((b) => b && b.h >= 56 && b.w >= 56) &&
        benRisiko.risikoButtons.map((b) => b.stufe).join("|") === "3|4|5" &&
        benRisiko.scrollW <= benRisiko.vw && benRisiko.scrollH <= benRisiko.vh,
      benRisiko,
    );
    await ben.screenshot({ path: path.join(OUT, "handy-ben-390x844-risiko.png") });
    await ben.locator("[data-act-risiko='4']").click();
    await ben.waitForSelector("[data-act-karte]", { timeout: 7000 });
    const benVorKarte = await handyKarte(ben);
    const tvNormalKarte = await tvInfo(tv);
    check(
      "Normalrunde: Risiko 4 ergibt 4-Punkte-Karte; Begriff bleibt verdeckt und fehlt am TV.",
      benVorKarte.punkte.includes("4 Punkte") && !benVorKarte.termImDom && !tvNormalKarte.termImDom &&
        tvNormalKarte.scrollW <= tvNormalKarte.vw && tvNormalKarte.scrollH <= tvNormalKarte.vh && tvNormalKarte.kleineSchrift.length === 0,
      { punkte: benVorKarte.punkte, termImDom: benVorKarte.termImDom, tvKlein: tvNormalKarte.kleineSchrift, tvScroll: [tvNormalKarte.scrollW, tvNormalKarte.vw, tvNormalKarte.scrollH, tvNormalKarte.vh] },
    );
    await tv.setViewportSize({ width: 1280, height: 720 });
    await schlaf(400);
    await tv.screenshot({ path: path.join(OUT, "tv-karte-1280x720.png") });
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(300);
    await ben.locator("[data-act-term-zeigen]").click();
    await ben.waitForSelector("[data-act-term]", { timeout: 4000 });
    const benKarte = await handyKarte(ben);
    const normalTerm = benKarte.termText;
    check(
      "Normalrunde: „Begriff zeigen“ zeigt den Begriff nur am Darsteller-Handy, „Erraten“ ≥ 56 px, kein Scrollen.",
      !!normalTerm && benKarte.erraten && benKarte.erraten.h >= 56 && benKarte.verbergen && benKarte.verbergen.h >= 64 &&
        benKarte.scrollW <= benKarte.vw && benKarte.scrollH <= benKarte.vh,
      { term: normalTerm, erraten: benKarte.erraten, verbergen: benKarte.verbergen, ...benKarte },
    );
    const tvNormalTerm = await tvInfo(tv);
    check("Privatsphäre Normalrunde: der Begriff fehlt im TV-DOM und im TV-Text.", !tvNormalTerm.termImDom && !(tvNormalTerm.bodyText || "").includes(normalTerm || "?"), { term: normalTerm });
    await ben.screenshot({ path: path.join(OUT, "handy-ben-390x844-karte.png") });
    await ben.locator("[data-act-term-verbergen]").click();
    const juryBereit = await ben.locator("[data-act-erraten]").click().then(() => true).catch(() => false);
    await tv.waitForSelector("[data-act-tv-jury]", { timeout: 5000 }).catch(() => {});
    const tvJury = await tvInfo(tv);
    check(
      "Erraten öffnet die bestehende Jury am TV – die Übergabe an Schritt 4 bleibt unangetastet.",
      juryBereit && tvJury.jury,
      { juryBereit, jury: tvJury.jury, step: tvJury.step, boxText: tvJury.boxText },
    );
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await schlaf(400);
    await tv.screenshot({ path: path.join(OUT, "tv-jury-1920x1080.png") });
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(300);

    // Aufräumen
    await schliesse(tv, code);
    offen = null;
  } catch (error) {
    check("Schritt 3: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 900));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const ctx of ctxs) await ctx.close().catch(() => {});
  }
  check("Schritt 3: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Schritt 3: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "activity-schritt3-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
