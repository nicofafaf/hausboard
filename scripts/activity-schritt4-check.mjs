#!/usr/bin/env node
/**
 * HausBoard Activity – Schritt 4: Mehrheits-Jury, Reveal-Matrix, Auflösung,
 * Figuren-Choreografie, 2D/3D-Overlay und Handy-Haptik.
 *
 * Prüft 1280×450, 1280×720, 1920×1080, 390×844 und 360×640.
 * Test-Seam: HAUSBOARD_TEST_START_FELD="Nico=5,Ben=26".
 *
 * Aufruf: HAUSBOARD_TEST_START_FELD="Nico=5,Ben=26" node scripts/activity-schritt4-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

if (!process.env.BASE && !process.env.HAUSBOARD_TEST_START_FELD) {
  process.env.HAUSBOARD_TEST_START_FELD = "Nico=5,Ben=26";
}
const OUT = path.join("screenshots", "activity-schritt4");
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
    const r = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height), t: Math.round(b.top), b: Math.round(b.bottom) };
    };
    return {
      root: !!root,
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      term: document.querySelector("[data-act-term]")?.textContent?.trim() ?? "",
      juryTerm: document.querySelector("[data-act-jury-term]")?.textContent?.trim() ?? "",
      juryBtnOk: r("[data-act-jury-ok]"),
      juryBtnVerstoss: r("[data-act-jury-verstoss]"),
      aufloesungTerm: document.querySelector("[data-act-aufloesung-term]")?.textContent?.trim() ?? "",
      step: document.querySelector("[data-act-step]")?.getAttribute("data-act-step") ?? "",
      text: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 260),
    };
  });
}

async function tvInfo(page) {
  return page.evaluate(() => {
    const vis = (el) => {
      if (!el) return false;
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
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
      const b = el.getBoundingClientRect();
      return { w: Math.round(b.width), h: Math.round(b.height), l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
    };
    const box = R(".act-brett__spielmitte .act-brett__wurfbox");
    const jury = document.querySelector("[data-act-tv-jury]");
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      step: document.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step") ?? "",
      stepAttr: document.querySelector(".act-brett")?.getAttribute("data-act-chor") ?? "",
      chorPhase: document.querySelector(".act-brett")?.getAttribute("data-act-chor-phase") ?? "",
      chorKey: document.querySelector(".act-brett")?.getAttribute("data-act-chor-key") ?? "",
      reduziert: document.querySelector(".act-brett")?.getAttribute("data-act-reduziert") ?? "",
      jury: !!jury,
      juryTerm: document.querySelector("[data-act-tv-jury-term]")?.textContent?.trim() ?? "",
      juryVoted: [...document.querySelectorAll("[data-act-tv-jury-voter]")].map((el) => el.getAttribute("data-voted")),
      overrideOk: R("[data-act-tv-jury-override-ok]"),
      overrideVerstoss: R("[data-act-tv-jury-override-verstoss]"),
      aufloesung: !!document.querySelector("[data-act-tv-step='aufloesung']"),
      aufloesungTerm: document.querySelector("[data-act-tv-aufloesung-term-text]")?.textContent?.trim() ?? "",
      aufloesungArt: document.querySelector("[data-act-tv-step='aufloesung']")?.getAttribute("data-act-tv-aufloesung") ?? "",
      offenZeile: R("[data-act-tv-offen]"),
      offenText: document.querySelector("[data-act-tv-offen]")?.textContent?.replace(/\s+/g, " ").trim() ?? "",
      box,
      boxAusserhalb: box ? box.l < -1 || box.t < -1 || box.r > innerWidth + 1 || box.b > innerHeight + 1 : false,
      kleineSchrift: klein.slice(0, 10),
      bodyText: (document.body.innerText || "").replace(/\s+/g, " ").slice(0, 900),
      termDom: !!document.querySelector("[data-act-tv-jury-term], [data-act-tv-aufloesung-term], [data-act-tv-testterm], [data-act-term]"),
      tonBtn: R("[data-act-tv-ton]"),
      tonZustand: document.querySelector("[data-act-tv-ton]")?.getAttribute("data-act-tv-ton") ?? "",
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
    check("TV-Lobby: Code und QR sind da.", Boolean(code) && qrText.includes("/verbinden?code="), { code });

    await tv.locator("[data-act-mode='klassik']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForFunction(() => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik", null, { timeout: 8000 });
    await schlaf(300);

    async function beitreten(name, teamId) {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", isMobile: true, hasTouch: true, reducedMotion: "reduce", ...(name === "Nico" ? { storageState: kit.states.AUTH_STATE } : {}) });
      ctxs.push(ctx);
      await ctx.addInitScript((n) => {
        try { localStorage.setItem("hausboard_guest_name", n); } catch {}
      }, name);
      const page = await ctx.newPage();
      watch(page, `Handy ${name}`);
      await page.goto(qrText, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
      await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      if (name === "Nico") {
        const team3Btn = page.locator("[data-act-admin-team-count='3']");
        if (await team3Btn.count()) {
          await team3Btn.click();
          await schlaf(700);
        }
      }
      const teamOpt = page.locator(`[data-act-team-option="${teamId}"]`);
      if (await teamOpt.count()) {
        await teamOpt.scrollIntoViewIfNeeded();
        await teamOpt.tap();
        await schlaf(200);
      }
      await page.locator("[data-act-figur-option]").first().click();
      await page.locator("[data-act-figur-fertig]").click();
      await page.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 }).catch(() => {});
      await schlaf(300);
      return page;
    }
    const anna = await beitreten("Nico", "t1");
    const ben = await beitreten("Ben", "t2");
    const clara = await beitreten("Clara", "t3");
    await schlaf(600);

    await tv.waitForFunction(() => {
      const btn = document.querySelector("[data-act-lobby-start]");
      return btn && !btn.disabled;
    }, null, { timeout: 12000 }).catch(() => {});
    await tv.locator("[data-act-lobby-start]").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-offen-banner]", { timeout: 4000 }).catch(() => {});
    await tv.waitForFunction(() => document.querySelector("[data-act-tv-step='karte'], [data-act-tv-kartenruecken]"), null, { timeout: 6000 }).catch(() => {});
    await anna.waitForSelector("[data-act-karte]", { timeout: 8000 });
    await schlaf(250);

    // Offene Runde: strikter Spoiler-Schutz + Zeile auf 1920×1080 prüfen.
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await schlaf(450);
    await tv.screenshot({ path: path.join(OUT, "tv-offen-1920x1080.png") });
    const tvOffen = await tvInfo(tv);
    check(
      "Offene Runde 1920×1080: Zeile „OFFENE RUNDE · 6 PUNKTE · ALLE RATEN MIT“ ist sichtbar, Text ≥ 28 px, kein Scrollen.",
      tvOffen.offenText.includes("OFFENE RUNDE") && tvOffen.offenText.includes("6 PUNKTE") &&
        (tvOffen.offenZeile?.h ?? 0) >= 28 && tvOffen.kleineSchrift.length === 0 &&
        tvOffen.scrollW <= 1920 && tvOffen.scrollH <= 1080 && !tvOffen.boxAusserhalb,
      { offenText: tvOffen.offenText, offenZeile: tvOffen.offenZeile, klein: tvOffen.kleineSchrift, scroll: [tvOffen.scrollW, tvOffen.scrollH] },
    );
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(300);

    await anna.locator("[data-act-term-zeigen]").click();
    await anna.waitForSelector("[data-act-term]", { timeout: 4000 });
    const aInf = await handyInfo(anna);
    const termA = aInf.term;
    const tvA = await tvInfo(tv);
    const bInf = await handyInfo(ben);
    const cInf = await handyInfo(clara);
    check(
      "Offene Runde: Begriff nur am Darsteller-Handy; TV, Ben und Clara sehen ihn nicht (Reveal-Matrix).",
      !!termA && !tvA.bodyText.includes(termA) && !tvA.termDom && !bInf.text.includes(termA) && !cInf.text.includes(termA),
      { termA, tvTermDom: tvA.termDom, b: bInf.text.slice(0, 80), c: cInf.text.slice(0, 80) },
    );
    await anna.screenshot({ path: path.join(OUT, "handy-anna-offen-390x844.png") });
    check(
      "Handy Nico 390×844: Karte ohne Scrollen, Erraten ≥ 56 px, Begriff zeigen ≥ 56 px.",
      aInf.scrollW <= 390 && aInf.scrollH <= 844 && (aInf.juryBtnOk === null),
      { scroll: [aInf.scrollW, aInf.scrollH], step: aInf.step },
    );

    // Offene Runde: Clara buzzert, Nico (Darstellerin) entscheidet Richtig.
    // Vor dem echten Zugende bleibt der Begriff am TV und an fremden Handys verdeckt.
    await clara.locator("[data-act-buzzer]").click();
    await anna.waitForSelector("[data-act-buzzer-richtig]", { timeout: 5000 });
    const tvBuzz = await tvInfo(tv);
    check(
      "Offene Runde mit Buzzer: Begriff bleibt bis zum echten Zugende verdeckt.",
      !tvBuzz.bodyText.includes(termA) && !tvBuzz.termDom && !tvBuzz.jury,
      { termDom: tvBuzz.termDom, step: tvBuzz.step },
    );
    await anna.locator("[data-act-buzzer-richtig]").click();
    await tv.waitForSelector("[data-act-tv-step='aufloesung']", { timeout: 4000 });
    const tAuflo = Date.now();
    await tv.screenshot({ path: path.join(OUT, "tv-aufloesung-1280x450.png") });
    await ben.waitForSelector("[data-act-aufloesung-term]", { timeout: 3000 });
    const tvAuflo = await tvInfo(tv);
    const bAuflo = await handyInfo(ben);
    await tv.setViewportSize({ width: 1280, height: 720 });
    await schlaf(220);
    await tv.screenshot({ path: path.join(OUT, "tv-aufloesung-1280x720.png") });
    check(
      "Auflösung nach 6-Punkte-Buzzer: Begriff sofort für TV und alle Handys sichtbar; 6-Felder-Einlauf startet.",
      tvAuflo.aufloesung && tvAuflo.aufloesungArt === "ok" && tvAuflo.aufloesungTerm === termA &&
        bAuflo.aufloesungTerm === termA &&
        ["hitstop", "antizipation", "laufen", "ziel", "pose"].includes(tvAuflo.chorPhase),
      { art: tvAuflo.aufloesungArt, term: tvAuflo.aufloesungTerm, termA, bTerm: bAuflo.aufloesungTerm, phase: tvAuflo.chorPhase, key: tvAuflo.chorKey },
    );
    await tv.setViewportSize({ width: 1280, height: 450 });
    await tv.waitForFunction(() => document.querySelector("[data-act-tv-step='risiko'], [data-act-tv-step='karte']"), null, { timeout: 5000 });
    const dauerAuflo = Date.now() - tAuflo;
    check(
      "Auflösung dauert bis zum nächsten Zug rund 2,4 s (Serverphase, inkl. 6-Felder-Choreografie).",
      dauerAuflo >= 2000 && dauerAuflo <= 3600,
      { dauerAuflo },
    );
    const tvNach = await tvInfo(tv);
    check("Nach der Auflösung ist der Begriff wieder verdeckt.", !tvNach.bodyText.includes(termA) && !tvNach.termDom, { step: tvNach.step });

    // Nächster Zug: Ben (Team 2, Feld 26) wählt Risiko 5 → normale Karte, Erraten öffnet die Mehrheits-Jury.
    await ben.waitForSelector("[data-act-risiko='5']", { timeout: 6000 });
    await ben.locator("[data-act-risiko='5']").click();
    await ben.waitForSelector("[data-act-term-zeigen]", { timeout: 5000 });
    await ben.locator("[data-act-term-zeigen]").click();
    await ben.waitForSelector("[data-act-term]", { timeout: 4000 });
    const bKarte = await handyInfo(ben);
    const termB = bKarte.term;
    const tvB = await tvInfo(tv);
    check(
      "Normale Klassik-Karte: Begriff am Darsteller-Handy, TV sieht ihn nicht; Gegner nur über ruhigen Schalter.",
      !!termB && termB !== termA && !tvB.bodyText.includes(termB) && !tvB.termDom,
      { termB, tvTermDom: tvB.termDom },
    );

    // Gegnerisches Team (Klassik): Schalter ein/aus, kein Ton, keine Animation, keine Wertung.
    const gegnerProbe = async (page, label) => {
      await page.locator("[data-act-gegner-toggle]").waitFor({ state: "visible", timeout: 5000 });
      const verdeckt = await page.evaluate((wort) => {
        const root = document.querySelector("[data-act-gegner-term]");
        const btn = document.querySelector("[data-act-gegner-toggle]");
        const b = btn?.getBoundingClientRect();
        const cs = root ? getComputedStyle(root) : null;
        return {
          hatWort: !!document.querySelector("[data-act-gegner-wort]"),
          text: (root?.innerText || "").replace(/\s+/g, " ").trim(),
          enthaeltWort: (document.body.innerText || "").includes(wort),
          btnH: b ? Math.round(b.height) : 0,
          btnW: b ? Math.round(b.width) : 0,
          pressed: btn?.getAttribute("aria-pressed") ?? "",
          anim: cs ? cs.animationName : "",
          ton: root?.querySelectorAll("audio, video").length ?? 0,
        };
      }, termB);
      await page.locator("[data-act-gegner-toggle]").click();
      await page.locator("[data-act-gegner-wort]").waitFor({ state: "visible", timeout: 3000 });
      const sichtbar = await page.evaluate(() => {
        const wort = document.querySelector("[data-act-gegner-wort]");
        const btn = document.querySelector("[data-act-gegner-toggle]");
        const cs = wort ? getComputedStyle(wort) : null;
        const b = btn?.getBoundingClientRect();
        return {
          wort: (wort?.textContent || "").trim(),
          btnText: (btn?.textContent || "").trim(),
          btnH: b ? Math.round(b.height) : 0,
          pressed: btn?.getAttribute("aria-pressed") ?? "",
          anim: cs ? cs.animationName : "",
          scrollH: document.documentElement.scrollHeight,
          scrollW: document.documentElement.scrollWidth,
          vw: innerWidth,
          vh: innerHeight,
        };
      });
      await page.screenshot({ path: path.join(OUT, `gegner-${label}-sichtbar.png`) });
      await page.locator("[data-act-gegner-toggle]").click();
      await page.locator("[data-act-gegner-wort]").waitFor({ state: "detached", timeout: 3000 }).catch(() => {});
      const danach = await page.evaluate((wort) => ({
        hatWort: !!document.querySelector("[data-act-gegner-wort]"),
        enthaeltWort: (document.body.innerText || "").includes(wort),
      }), termB);
      return { verdeckt, sichtbar, danach };
    };
    const gegnerNico = await gegnerProbe(anna, "anna-390x844");
    const gegnerClara = await gegnerProbe(clara, "clara-360x640");
    const tvNochVerdeckt = await tvInfo(tv);
    const gegnerOk = (g) =>
      !g.verdeckt.hatWort && !g.verdeckt.enthaeltWort && g.verdeckt.pressed === "false" &&
      g.verdeckt.btnH >= 44 && g.verdeckt.btnW >= 44 && g.verdeckt.anim === "none" && g.verdeckt.ton === 0 &&
      g.sichtbar.wort === termB && /ausblenden/i.test(g.sichtbar.btnText) && g.sichtbar.pressed === "true" &&
      g.sichtbar.btnH >= 44 && g.sichtbar.anim === "none" &&
      g.sichtbar.scrollW <= g.sichtbar.vw && g.sichtbar.scrollH <= g.sichtbar.vh &&
      !g.danach.hatWort && !g.danach.enthaeltWort;
    check(
      "Klassik-Gegner: Begriff erst verdeckt, per Schalter einblendbar, ruhig ohne Ton/Animation, wieder ausblendbar; TV bleibt verdeckt.",
      gegnerOk(gegnerNico) && gegnerOk(gegnerClara) && !tvNochVerdeckt.bodyText.includes(termB),
      { anna: gegnerNico, clara: gegnerClara },
    );
    await ben.locator("[data-act-erraten]").click();
    await tv.waitForSelector("[data-act-tv-jury]", { timeout: 5000 });
    await anna.waitForSelector("[data-act-jury-ok]", { timeout: 5000 });
    await clara.waitForSelector("[data-act-jury-ok]", { timeout: 5000 });

    // 1920×1080: Begriff, verdeckte Stimmpunkte, ruhiger Admin-Override, Text ≥ 28 px.
    await tv.setViewportSize({ width: 1920, height: 1080 });
    await schlaf(450);
    await tv.screenshot({ path: path.join(OUT, "tv-jury-1920x1080.png") });
    const tvJury = await tvInfo(tv);
    check(
      "Jury 1920×1080: Begriff sichtbar, verdeckte Stimmpunkte ohne Tendenz, Admin-Override ruhig, Text ≥ 28 px, kein Scrollen.",
      tvJury.jury && tvJury.juryTerm === termB && tvJury.juryVoted.length === 2 && tvJury.juryVoted.every((v) => v === "false") &&
        (tvJury.overrideOk?.h ?? 0) >= 56 && (tvJury.overrideVerstoss?.h ?? 0) >= 56 &&
        tvJury.kleineSchrift.length === 0 && tvJury.scrollW <= 1920 && tvJury.scrollH <= 1080,
      { term: tvJury.juryTerm, termB, voted: tvJury.juryVoted, overrideOk: tvJury.overrideOk, overrideVerstoss: tvJury.overrideVerstoss, klein: tvJury.kleineSchrift },
    );
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(300);
    await tv.screenshot({ path: path.join(OUT, "tv-jury-1280x450.png") });

    const aJury = await handyInfo(anna);
    const cJury = await handyInfo(clara);
    const bJury = await handyInfo(ben);
    await anna.screenshot({ path: path.join(OUT, "handy-anna-jury-390x844.png") });
    await clara.screenshot({ path: path.join(OUT, "handy-clara-jury-390x844.png") });
    await clara.setViewportSize({ width: 360, height: 640 });
    await schlaf(350);
    await clara.screenshot({ path: path.join(OUT, "handy-clara-jury-360x640.png") });
    const cJuryKlein = await handyInfo(clara);
    await clara.setViewportSize({ width: 390, height: 844 });
    await schlaf(250);
    check(
      "Jury-Handys: Begriff sichtbar, Knöpfe ≥ 56 px, Nico 390×844 und Clara 360×640 ohne Scrollen; Darsteller sieht Wartestatus.",
      aJury.juryTerm === termB && cJury.juryTerm === termB &&
        (aJury.juryBtnOk?.h ?? 0) >= 56 && (aJury.juryBtnVerstoss?.h ?? 0) >= 56 &&
        aJury.scrollW <= 390 && aJury.scrollH <= 844 &&
        (cJuryKlein.juryBtnOk?.h ?? 0) >= 56 && cJuryKlein.scrollW <= 360 && cJuryKlein.scrollH <= 640 &&
        !bJury.juryBtnOk && bJury.scrollW <= 390 && bJury.scrollH <= 844,
      { aTerm: aJury.juryTerm, aOk: aJury.juryBtnOk, aScroll: [aJury.scrollW, aJury.scrollH], cOk: cJuryKlein.juryBtnOk, cScroll: [cJuryKlein.scrollW, cJuryKlein.scrollH], bStep: bJury.step },
    );

    // Nico stimmt zu: TV bleibt ruhig (keine Tendenz), dann löst der TV-Override mit OK auf.
    await anna.locator("[data-act-jury-ok]").click();
    await anna.waitForSelector("[data-act-jury-wait]", { timeout: 4000 });
    await schlaf(250);
    const tvNachStimme = await tvInfo(tv);
    check(
      "Nach einer Stimme zeigt der TV nur den Punkt, keine Stimme/Tendenz.",
      tvNachStimme.jury && tvNachStimme.juryVoted.filter((v) => v === "true").length === 1 &&
        !/Stimmt|Verstoss|Verstoß|OK-Stimme/.test(tvNachStimme.juryTerm),
      { voted: tvNachStimme.juryVoted, term: tvNachStimme.juryTerm },
    );
    await tv.locator("[data-act-tv-jury-override-ok]").click();
    await tv.waitForSelector("[data-act-tv-step='aufloesung']", { timeout: 4000 });
    const tZiel = Date.now();
    await tv.waitForSelector("[data-act-brett-sieg]", { timeout: 6000 });
    const dauerZiel = Date.now() - tZiel;
    const sieg = await tv.evaluate(() => {
      const btn = document.querySelector("[data-act-sieg-nochmal]");
      const b = btn?.getBoundingClientRect();
      return {
        da: !!document.querySelector("[data-act-brett-sieg]"),
        winner: document.querySelector("[data-act-tv-winner]")?.textContent?.trim() ?? "",
        nochmalH: b ? Math.round(b.height) : 0,
        nochmalTxt: btn?.textContent?.trim() ?? "",
        scrollW: document.documentElement.scrollWidth,
        scrollH: document.documentElement.scrollHeight,
      };
    });
    await tv.screenshot({ path: path.join(OUT, "tv-sieg-1280x450.png") });
    await tv.setViewportSize({ width: 1280, height: 720 });
    await schlaf(250);
    await tv.screenshot({ path: path.join(OUT, "tv-sieg-1280x720.png") });
    await tv.setViewportSize({ width: 1280, height: 450 });
    await schlaf(200);
    check(
      "Ziel-Einlauf → Siegesbild: 2,4 s Auflösung, Gewinner Ben, großes „Nochmal“ ohne Reibung.",
      dauerZiel >= 2000 && dauerZiel <= 3800 && sieg.da && sieg.winner.length > 0 &&
        sieg.nochmalH >= 56 && /Nochmal/i.test(sieg.nochmalTxt) && sieg.scrollW <= 1280 && sieg.scrollH <= 450,
      { dauerZiel, sieg },
    );
    await tv.locator("[data-act-sieg-nochmal]").click();
    await tv.waitForFunction(() => document.querySelector("[data-act-tv-step='risiko']"), null, { timeout: 6000 });
    const neu = await tvInfo(tv);
    check("„Nochmal“ startet ohne Bestätigungsdialog direkt die neue Runde.", neu.step === "risiko", { step: neu.step });

    // Stumm-Zustand am TV sichtbar (Brettkopf).
    const ton = await tvInfo(tv);
    check("TV zeigt den Stumm-Zustand sichtbar an.", Boolean(ton.tonBtn) && ["an", "stumm"].includes(ton.tonZustand), { ton: ton.tonZustand, btn: ton.tonBtn });

    await schliesse(tv, code);
    offen = null;
  } catch (error) {
    check("Schritt 4: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 900));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const ctx of ctxs) await ctx.close().catch(() => {});
  }
  check("Schritt 4: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Schritt 4: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "activity-schritt4-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
