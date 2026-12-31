#!/usr/bin/env node
/**
 * Activity: Solo-Testrunde („Testrunde“) für eine Person, am TV per Pfeiltasten
 * und OK sowie am Handy. Läuft durch Lobby, Begriff, Erraten, Timer, Jury,
 * Enthüllung, Punkte, Rundenende, Sieg und zurück in die Lobby. Prüft:
 * - Kennzeichnung als Test, Gegenrolle automatisch (Test-Person/Test-Person),
 * - keine Reste nach dem Ende (Spieler, Punkte, Testmodus aus),
 * - TV 1280x720, 960x540 (<720 hoch) und 1920x1080: kein Scrollen, Text >= 28 px,
 *   Ziele >= 56 px; Handy 390x844: Text >= 16 px, Ziele >= 44 px,
 * - prefers-reduced-motion, keine Seitenfehler.
 *
 * Aufruf: node scripts/activity-solo-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-solo");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1400)}`}`);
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

/** Größte sichtbare Schrift zu klein / Ziele zu klein / Scrollen im TV-Rahmen. */
async function tvMessung(page) {
  return page.evaluate(() => {
    const roots = [...document.querySelectorAll("[data-act-stage], [data-act-team-sieg], .act-party")];
    const sichtbar = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
    };
    const texte = [];
    const zuKlein = [];
    for (const root of roots) {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        const text = (node.textContent || "").replace(/\s+/g, " ").trim();
        if (!text) continue;
        const el = node.parentElement;
        if (!el || !sichtbar(el)) continue;
        if (el.closest("svg")) continue;
        const size = parseFloat(getComputedStyle(el).fontSize || "0");
        const eintrag = { text: text.slice(0, 40), size: Math.round(size * 10) / 10, cls: String(el.className || "").slice(0, 50) };
        texte.push(eintrag);
        if (size < 27.95) zuKlein.push(eintrag);
      }
    }
    const knöpfe = [];
    for (const root of roots) {
      for (const el of root.querySelectorAll("button, a[href]")) {
        if (!sichtbar(el)) continue;
        const r = el.getBoundingClientRect();
        const size = parseFloat(getComputedStyle(el).fontSize || "0");
        knöpfe.push({ text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 28), w: Math.round(r.width), h: Math.round(r.height), size: Math.round(size * 10) / 10 });
      }
    }
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollH: document.documentElement.scrollHeight,
      scrollW: document.documentElement.scrollWidth,
      texte: texte.length,
      zuKlein: zuKlein.slice(0, 10),
      zuKleineKnöpfe: knöpfe.filter((k) => k.h < 55.5 || k.w < 55.5 || k.size < 27.95).slice(0, 10),
      knöpfe: knöpfe.length,
    };
  });
}

async function handyMessung(page) {
  return page.evaluate(() => {
    const root = document.querySelector("main") || document.body;
    const sichtbar = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
    };
    const zuKlein = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const text = (node.textContent || "").replace(/\s+/g, " ").trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || !sichtbar(el) || el.closest("svg")) continue;
      if (el.closest("[aria-hidden='true']")) continue;
      const size = parseFloat(getComputedStyle(el).fontSize || "0");
      if (size < 15.95) zuKlein.push({ text: text.slice(0, 40), size: Math.round(size * 10) / 10, cls: String(el.className || "").slice(0, 50) });
    }
    const knöpfe = [];
    for (const el of root.querySelectorAll("button, a[href]")) {
      if (!sichtbar(el)) continue;
      const r = el.getBoundingClientRect();
      const size = parseFloat(getComputedStyle(el).fontSize || "0");
      knöpfe.push({ text: (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 28), w: Math.round(r.width), h: Math.round(r.height), size: Math.round(size * 10) / 10 });
    }
    return {
      vw: innerWidth,
      vh: innerHeight,
      scrollH: document.documentElement.scrollHeight,
      scrollW: document.documentElement.scrollWidth,
      zuKlein: zuKlein.slice(0, 10),
      zuKleineKnöpfe: knöpfe.filter((k) => k.h < 43.5 || k.w < 43.5 || k.size < 15.95).slice(0, 10),
      knöpfe: knöpfe.length,
    };
  });
}

async function pruefeTv(page, label, opt = {}) {
  const größen = opt.größen ?? [
    { width: 1280, height: 720 },
    { width: 960, height: 540 },
    { width: 1920, height: 1080 },
  ];
  const alle = [];
  for (const größe of größen) {
    await page.setViewportSize(größe);
    await schlaf(300);
    const m = await tvMessung(page);
    alle.push(m);
    check(
      `TV ${label} @ ${größe.width}x${größe.height}: kein Scrollen, Text >= 28 px, Ziele >= 56 px.`,
      m.scrollH <= m.vh + 1 && m.scrollW <= m.vw + 1 && m.zuKlein.length === 0 && m.zuKleineKnöpfe.length === 0,
      m,
    );
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await schlaf(250);
  return alle;
}

async function pruefeHandy(page, label) {
  await schlaf(200);
  const m = await handyMessung(page);
  check(
    `Handy ${label} @ 390x844: Text >= 16 px, Ziele >= 44 px, kein waagerechtes Scrollen.`,
    m.scrollW <= m.vw + 1 && m.zuKlein.length === 0 && m.zuKleineKnöpfe.length === 0,
    m,
  );
  return m;
}

const screenshotTv = (tv, name) => tv.screenshot({ path: path.join(OUT, `tv-${name}-1280x720.png`) });
const screenshotTvKlein = async (tv, name) => {
  await tv.setViewportSize({ width: 960, height: 540 });
  await schlaf(300);
  await tv.screenshot({ path: path.join(OUT, `tv-${name}-960x540.png`) });
  await tv.setViewportSize({ width: 1280, height: 720 });
  await schlaf(250);
};
const screenshotHandy = (page, name) => page.screenshot({ path: path.join(OUT, `handy-${name}-390x844.png`) });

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
    const ctxTv = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState: kit.states.TV_STATE,
      locale: "de-DE",
    });
    ctxs.push(ctxTv);
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");

    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 30000 });
    await schlaf(350);
    await tv.locator("[data-act-menu='neu']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(600);
    const code = await tv.evaluate(() => (document.querySelector("[data-act-lobby-code-value]")?.textContent || "").replace(/\D/g, "").slice(0, 4));
    offen = { tv, code };
    const hole = async (c = code) => (await tv.evaluate(async (cc) => (await fetch(`/api/activity/${cc}/state?view=tv`, { cache: "no-store" })).json(), c));

    // Handy tritt bei (angemeldet als Selina), Figur wählen.
    const ctxP = await browser.newContext({
      viewport: { width: 390, height: 844 },
      storageState: kit.states.AUTH_STATE,
      locale: "de-DE",
      isMobile: true,
      hasTouch: true,
    });
    ctxs.push(ctxP);
    const p = await ctxP.newPage();
    watch(p, "Handy");
    await p.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await p.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await p.locator("[data-act-figur-fertig]").tap();
    await p.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
    await schlaf(900);

    // 1. Lobby: klar als Test gekennzeichnet, per Pfeiltasten/OK erreichbar.
    const lobbyBtn = await tv.evaluate(() => {
      const b = document.querySelector("[data-act-lobby-test]");
      const r = b?.getBoundingClientRect();
      return {
        text: (b?.textContent || "").trim(),
        aria: b?.getAttribute("aria-label"),
        disabled: b?.disabled,
        h: Math.round(r?.height || 0),
        w: Math.round(r?.width || 0),
        font: b ? parseFloat(getComputedStyle(b).fontSize) : 0,
        start: !!document.querySelector("[data-act-lobby-start]"),
      };
    });
    check(
      "Lobby am TV: Knopf „Testrunde“ klar als Test gekennzeichnet (Text, aria, ≥ 56 px, ≥ 28 px), normaler Start bleibt daneben.",
      lobbyBtn.text === "Testrunde" && /Testrunde starten \(Testmodus, nur eine Person\)/.test(lobbyBtn.aria || "") && !lobbyBtn.disabled && lobbyBtn.h >= 56 && lobbyBtn.w >= 56 && lobbyBtn.font >= 27.95 && lobbyBtn.start,
      lobbyBtn,
    );
    await pruefeTv(tv, "Lobby");
    await pruefeHandy(p, "Lobby");
    await screenshotTv(tv, "00-lobby");
    await screenshotTvKlein(tv, "00-lobby");
    await screenshotHandy(p, "00-lobby");

    // 2. Start per TV-Fernbedienung: Fokus auf „Testrunde“, OK.
    await tv.locator("[data-act-lobby-test]").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
    await schlaf(700);
    const spielStart = await hole();
    check(
      "Testrunde startet: Testmodus an, Ziel 3, Zugzeit 10 s, Test-Person als Gegenrolle, eine echte Person (Selina).",
      spielStart.testmodus === true && spielStart.zielPunkte === 3 && spielStart.turnMs === 10000 && spielStart.phase === "spiel" &&
        spielStart.players.length === 2 && spielStart.players.some((x) => x.id === "test:gegner" && x.name === "Test-Person" && x.test === true) && spielStart.players.some((x) => x.name === "Selina"),
      { testmodus: spielStart.testmodus, ziel: spielStart.zielPunkte, turnMs: spielStart.turnMs, players: spielStart.players.map((x) => [x.id, x.name, x.test, x.teamId]) },
    );
    await p.locator("[data-act-card]").waitFor({ state: "visible", timeout: 10000 });
    const handyCard = await p.evaluate(() => {
      const el = document.querySelector("[data-act-term]");
      return {
        text: document.body.innerText.replace(/\s+/g, " ").slice(0, 260),
        badge: document.querySelector("[data-act-test-badge]")?.textContent?.trim(),
        term: (el?.textContent || "").trim(),
        font: el ? parseFloat(getComputedStyle(el).fontSize) : 0,
        erraten: !!document.querySelector("[data-act-erraten]"),
        weiter: !!document.querySelector("[data-act-answer-weiter]"),
      };
    });
    const term1 = handyCard.term;
    check(
      "Handy in der Testrunde: Hinweis „Testrunde · Gegenrolle automatisch“, Begriff groß sichtbar, „Erraten“ und „Nächste Karte“.",
      /Testrunde · Gegenrolle automatisch/.test(handyCard.badge || "") && handyCard.term.length >= 2 && handyCard.font >= 64 && handyCard.erraten && handyCard.weiter,
      handyCard,
    );
    const tvSpiel = await tv.evaluate(() => ({
      badge: document.querySelector("[data-act-test-badge]")?.textContent?.trim(),
      termEl: !!document.querySelector("[data-act-tv-testterm], [data-act-term], [data-act-tv-jury-term], [data-act-tv-aufloesung]"),
      body: document.body.innerText.replace(/\s+/g, " "),
      erraten: !!document.querySelector("[data-act-test-erraten]"),
      weiter: !!document.querySelector("[data-act-test-weiter]"),
      erratenDis: document.querySelector("[data-act-test-erraten]")?.disabled === true,
      weiterDis: document.querySelector("[data-act-test-weiter]")?.disabled === true,
      ende: !!document.querySelector("[data-act-stage-action='end']"),
    }));
    check(
      "TV in der Testrunde: Kennzeichnung „TESTRUNDE“, kein Begriff, Knöpfe „Erraten“ und „Nächste Karte“ aktiv, kein „Ende“.",
      tvSpiel.badge === "Testrunde" && !tvSpiel.termEl && !tvSpiel.body.includes(term1) && tvSpiel.erraten && tvSpiel.weiter && !tvSpiel.erratenDis && !tvSpiel.weiterDis && !tvSpiel.ende,
      { ...tvSpiel, body: tvSpiel.body.slice(0, 120), term1 },
    );
    await pruefeTv(tv, "Spiel");
    await pruefeHandy(p, "Spiel");
    await screenshotTv(tv, "01-spiel");
    await screenshotTvKlein(tv, "01-spiel");
    await screenshotHandy(p, "01-spiel");

    // Fernebedienung: Pfeil bewegt den Fokus in der Aktionsleiste.
    await tv.bringToFront();
    await tv.locator("[data-act-test-erraten]").focus();
    await schlaf(200);
    if (!(await tv.evaluate(() => document.activeElement?.getAttribute("data-act-test-erraten") !== null))) {
      await tv.locator("[data-act-test-erraten]").focus();
      await schlaf(150);
    }
    const vorPfeil = await tv.evaluate(() => document.activeElement?.getAttribute("data-act-test-erraten") !== null);
    await tv.keyboard.press("ArrowRight");
    await schlaf(150);
    const nachPfeil = await tv.evaluate(() => document.activeElement?.getAttribute("data-act-test-weiter") !== null);
    await tv.keyboard.press("ArrowLeft");
    await schlaf(150);
    const zurueck = await tv.evaluate(() => document.activeElement?.getAttribute("data-act-test-erraten") !== null);
    check("TV-Fernbedienung: Pfeiltasten wechseln den Fokus zwischen „Erraten“ und „Nächste Karte“.", vorPfeil && nachPfeil && zurueck, { vorPfeil, nachPfeil, zurueck });

    // 3. Erraten am Handy: Jury öffnet, Test-Person stimmt automatisch zu.
    await p.locator("[data-act-erraten]").tap();
    await tv.waitForSelector("[data-act-tv-jury]", { timeout: 6000 });
    await schlaf(300);
    const jury1 = await tv.evaluate(() => ({
      badge: [...document.querySelectorAll("[data-act-test-badge]")].map((el) => el.textContent?.trim()),
      termEl: !!document.querySelector("[data-act-tv-jury-term], [data-act-tv-testterm], [data-act-term], [data-act-tv-aufloesung]"),
      body: document.body.innerText.replace(/\s+/g, " "),
      timer: document.querySelector("[data-act-tv-timer]")?.textContent?.trim(),
    }));
    const handyJury1 = await p.evaluate(() => ({
      text: document.body.innerText.replace(/\s+/g, " ").slice(0, 520),
      term: (document.querySelector("[data-act-term]")?.textContent || "").trim(),
      juryTerm: !!document.querySelector("[data-act-jury-term]"),
      cardJury: !!document.querySelector("[data-act-card-jury]"),
    }));
    check(
      "Jury nach „Erraten“: TV ohne Begriff, nur Testrunde und Timer 0; das Handy der darstellenden Person zeigt den Begriff weiter groß, die Jury und die Test-Person als Stimmberechtigte.",
      !jury1.termEl && !jury1.body.includes(term1) && jury1.badge.includes("Testrunde") && /^0+$/.test(jury1.timer || "") && handyJury1.term === term1 && !handyJury1.juryTerm && handyJury1.cardJury && /Jury|Stimmt|Verstoß/.test(handyJury1.text) && /Test-Person/.test(handyJury1.text),
      { jury1: { ...jury1, body: jury1.body.slice(0, 120) }, handyJury1, term1 },
    );
    await pruefeTv(tv, "Jury");
    await pruefeHandy(p, "Jury");
    await screenshotTv(tv, "02-jury");
    await screenshotTvKlein(tv, "02-jury");
    await screenshotHandy(p, "02-jury");

    await tv.waitForFunction(() => !document.querySelector("[data-act-tv-jury]"), null, { timeout: 5000 });
    const nachOk = await hole();
    check(
      "Test-Person stimmt nach ~1,5 s automatisch mit OK: Punkt für Team A, nächster Begriff läuft mit Restzeit.",
      nachOk.teams.find((t) => t.id === spielStart.teamId)?.score === 1 && nachOk.jury === null && nachOk.phase === "spiel" && nachOk.term?.term !== term1 && nachOk.turnMs === 10000,
      { scores: nachOk.teams.map((t) => t.score), term: nachOk.term?.term, phase: nachOk.phase },
    );
    await p.waitForFunction((alt) => {
      const el = document.querySelector("[data-act-term]");
      return !!el && (el.textContent || "").trim() !== alt;
    }, term1, { timeout: 6000 });
    const term2 = ((await p.locator("[data-act-term]").innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();

    // 4. Timer läuft ab: Zeit-Jury, Test-Person stimmt zu, Zugende ohne Begriff am TV.
    await tv.waitForSelector("[data-act-tv-jury]", { timeout: 15000 });
    const timerJury = await hole();
    check("Timer läuft ab: Zeit-Jury öffnet von selbst, Test-Person stimmt automatisch zu.", timerJury.jury?.cause === "zeit", { cause: timerJury.jury?.cause, endsAt: timerJury.endsAt });
    await tv.waitForSelector("[data-act-tv-phase='zug_ende']", { timeout: 12000 });
    await schlaf(450);
    const zugEnde = await hole();
    const tvEnde = await tv.evaluate(() => ({
      body: document.body.innerText.replace(/\s+/g, " ").slice(0, 360),
      full: document.body.innerText.replace(/\s+/g, " "),
      badge: [...document.querySelectorAll("[data-act-test-badge]")].map((el) => el.textContent?.trim()),
      next: document.querySelector("[data-act-test-next]")?.textContent?.trim(),
      reveal: !!(document.querySelector(".act-tv__endebox") && document.querySelector(".act-tv__endebox")?.innerText.trim()),
      termEl: !!document.querySelector("[data-act-tv-aufloesung], [data-act-tv-jury-term], [data-act-tv-testterm], [data-act-term]"),
      lastTurn: document.querySelector("[data-act-tv-lastturn]")?.textContent?.trim(),
    }));
    check(
      "Rundenende am TV: kein Begriff und keine Auflösung, nur Punkte und wer gepunktet hat (Team A 2 : 0), „Weiter“ am TV, Testrunde gekennzeichnet.",
      zugEnde.phase === "zug_ende" && zugEnde.aufloesung === null && !tvEnde.termEl && !tvEnde.full.replace(/\s+/g, "").includes(term2.replace(/\s+/g, "")) && zugEnde.teams.find((t) => t.id === spielStart.teamId)?.score === 2 && tvEnde.next === "Weiter" && tvEnde.badge.includes("Testrunde") && tvEnde.reveal && /\+[1-9]/.test(tvEnde.lastTurn || ""),
      { phase: zugEnde.phase, aufloesung: zugEnde.aufloesung, term2, tvEnde: { ...tvEnde, full: undefined }, scores: zugEnde.teams.map((t) => t.score) },
    );
    const handyEnde = await p.evaluate(() => {
      const b = document.querySelector("[data-act-test-weiter-phone]");
      const r = b?.getBoundingClientRect();
      return {
        text: (b?.textContent || "").trim(),
        h: Math.round(r?.height || 0),
        w: Math.round(r?.width || 0),
        aufloesung: !!document.querySelector("[data-act-hand-aufloesung]"),
        wort: (document.querySelector("[data-act-hand-aufloesung-wort]")?.textContent || "").trim(),
      };
    });
    check("Rundenende am Handy der darstellenden Person: Auflösung mit dem Begriff sichtbar und Knopf „Weiter“ (≥ 44 px).", handyEnde.text === "Weiter" && handyEnde.h >= 44 && handyEnde.w >= 44 && handyEnde.aufloesung && handyEnde.wort.replace(/\s+/g, "").includes(term2.replace(/\s+/g, "")), handyEnde);
    await pruefeTv(tv, "Rundenende");
    await pruefeHandy(p, "Rundenende");
    await screenshotTv(tv, "03-zugende");
    await screenshotTvKlein(tv, "03-zugende");
    await screenshotHandy(p, "03-zugende");

    // 5. Weiter per TV-Fernbedienung: Test-Person zeigt und „errät“ von selbst, Handy stimmt mit Verstoß ab.
    await tv.locator("[data-act-test-next]").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 8000 });
    await schlaf(350);
    const botZug = await hole();
    check(
      "Weiter am TV: Team B ist dran, die Test-Person übernimmt die Darstellung automatisch.",
      botZug.phase === "spiel" && botZug.teamId !== spielStart.teamId && botZug.presenter?.id === "test:gegner" && botZug.presenter?.name === "Test-Person",
      { team: botZug.teamId, presenter: botZug.presenter },
    );
    await tv.waitForSelector("[data-act-tv-jury]", { timeout: 8000 });
    await schlaf(300);
    const handyBotJury = await p.evaluate(() => ({
      ok: !!document.querySelector("[data-act-jury-ok]"),
      verstoss: !!document.querySelector("[data-act-jury-verstoss]"),
      termEl: !!document.querySelector("[data-act-term], [data-act-jury-term]"),
      text: document.body.innerText.replace(/\s+/g, " ").slice(0, 220),
    }));
    await tv.locator("[data-act-test-jury-ok]").waitFor({ state: "visible", timeout: 3000 });
    const tvBotJury = await tv.evaluate(() => {
      const ok = document.querySelector("[data-act-test-jury-ok]");
      const ver = document.querySelector("[data-act-test-jury-verstoss]");
      const r1 = ok?.getBoundingClientRect();
      const r2 = ver?.getBoundingClientRect();
      return {
        ok: (ok?.textContent || "").trim(),
        verstoss: (ver?.textContent || "").trim(),
        okH: Math.round(r1?.height || 0),
        verH: Math.round(r2?.height || 0),
        okDis: ok?.disabled,
        verDis: ver?.disabled,
        termEl: !!document.querySelector("[data-act-tv-jury-term], [data-act-tv-testterm], [data-act-term], [data-act-tv-aufloesung]"),
      };
    });
    check(
      "Jury der Test-Person: Handy und TV bieten „Stimmt (OK)“ / „Verstoß / Falsch“ (TV ≥ 56 px); weder TV noch das Jury-Handy zeigen den Begriff.",
      handyBotJury.ok && handyBotJury.verstoss && !handyBotJury.termEl && !tvBotJury.termEl && tvBotJury.ok === "Stimmt (OK)" && tvBotJury.verstoss === "Verstoß / Falsch" && tvBotJury.okH >= 56 && tvBotJury.verH >= 56 && !tvBotJury.okDis && !tvBotJury.verDis,
      { handyBotJury, tvBotJury },
    );
    await pruefeTv(tv, "Jury Test-Person");
    await pruefeHandy(p, "Jury Test-Person");
    await screenshotTv(tv, "04-jury-testperson");
    await screenshotTvKlein(tv, "04-jury-testperson");
    await screenshotHandy(p, "04-jury-testperson");
    await p.locator("[data-act-jury-verstoss]").tap();
    await tv.waitForSelector("[data-act-tv-phase='zug_ende']", { timeout: 8000 });
    await schlaf(350);
    const nachVerstoss = await hole();
    const handyNachVerstoss = await p.evaluate(() => ({
      aufloesung: !!document.querySelector("[data-act-hand-aufloesung]"),
      term: (document.querySelector("[data-act-term]")?.textContent || "").trim(),
      next: (document.querySelector("[data-act-test-weiter-phone]")?.textContent || "").trim(),
    }));
    check(
      "Verstoß am Handy: kein Punkt für Team B, Zug endet ohne Begriff am TV und ohne Auflösung am Handy der Zuschauerin (Team A 2 : 0).",
      nachVerstoss.phase === "zug_ende" && nachVerstoss.teams.every((t) => t.score === 0 || t.id === spielStart.teamId) && nachVerstoss.teams.find((t) => t.id === spielStart.teamId)?.score === 2 && nachVerstoss.aufloesung === null && !handyNachVerstoss.aufloesung && !handyNachVerstoss.term && handyNachVerstoss.next === "Weiter",
      { phase: nachVerstoss.phase, aufloesung: nachVerstoss.aufloesung, handyNachVerstoss, scores: nachVerstoss.teams.map((t) => t.score) },
    );
    await screenshotHandy(p, "05-nach-verstoss");
    await p.locator("[data-act-test-weiter-phone]").tap();
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 8000 });
    await schlaf(600);

    // 6. Team A zeigt wieder: Erraten am Handy, Test-Person stimmt zu, 3 Punkte = Sieg.
    const dritter = await hole();
    check(
      "Weiter am Handy: Team A zeigt wieder, die eine Person ist am Zug (Darstellung automatisch).",
      dritter.phase === "spiel" && dritter.teamId === spielStart.teamId && dritter.presenter?.id === spielStart.players.find((x) => x.name === "Selina")?.id && dritter.presenter?.id !== "test:gegner",
      { team: dritter.teamId, presenter: dritter.presenter },
    );
    await p.locator("[data-act-card]").waitFor({ state: "visible", timeout: 10000 });
    const dritterTerm = await p.evaluate(() => {
      const el = document.querySelector("[data-act-term]");
      return { term: (el?.textContent || "").replace(/\s+/g, " ").trim(), font: el ? parseFloat(getComputedStyle(el).fontSize) : 0 };
    });
    const tvDritter = await tv.evaluate(() => ({
      termEl: !!document.querySelector("[data-act-tv-testterm], [data-act-tv-jury-term], [data-act-term], [data-act-tv-aufloesung]"),
      body: document.body.innerText.replace(/\s+/g, " "),
    }));
    check(
      "Dritter Zug: Begriff groß nur am Handy der darstellenden Person, nicht am TV.",
      dritterTerm.term.length >= 2 && dritterTerm.font >= 64 && !tvDritter.termEl && !tvDritter.body.replace(/\s+/g, "").includes(dritterTerm.term.replace(/\s+/g, "")),
      { dritterTerm, tvDritter: { termEl: tvDritter.termEl, body: tvDritter.body.slice(0, 120) } },
    );
    await p.locator("[data-act-erraten]").tap();
    await tv.waitForSelector("[data-act-tv-jury]", { timeout: 6000 });
    await tv.waitForSelector("[data-act-team-sieg]", { timeout: 12000 });
    await schlaf(600);
    // Die Aktionsleiste hängt am 800-ms-Polling: „Lobby schließen“ verschwindet mit dem nächsten Stand.
    await tv.waitForFunction(() => !document.querySelector("[data-act-stage-action='close']"), null, { timeout: 2500 }).catch(() => {});
    const sieg = await hole();
    const tvSieg = await tv.evaluate(() => {
      const root = document.querySelector("[data-act-team-sieg]");
      const btn = document.querySelector("[data-act-sieg-zurlobby]");
      const r = btn?.getBoundingClientRect();
      return {
        text: (root?.innerText || "").replace(/\s+/g, " ").slice(0, 320),
        badge: root?.querySelector(".act-sieg__test")?.textContent?.trim(),
        zurlobby: (btn?.textContent || "").trim(),
        h: Math.round(r?.height || 0),
        w: Math.round(r?.width || 0),
        font: btn ? parseFloat(getComputedStyle(btn).fontSize) : 0,
        nochmal: !!document.querySelector("[data-act-sieg-nochmal]"),
        schliessen: !!root?.querySelector("[data-act-sieg-close]") || !!document.querySelector("[data-act-stage-action='close']"),
      };
    });
    check(
      "Sieg nach 3 Punkten: Team A gewinnt, Sieg-Bildschirm klar als Testrunde, „Zurück zur Lobby“ statt „Nochmal“ und ohne „Lobby schließen“.",
      sieg.phase === "ergebnis" && sieg.testmodus === true && sieg.winnerIds?.includes(spielStart.teamId) && tvSieg.badge === "Testrunde" && tvSieg.zurlobby === "Zurück zur Lobby" && tvSieg.h >= 56 && tvSieg.w >= 56 && tvSieg.font >= 27.95 && !tvSieg.nochmal && !tvSieg.schliessen,
      { phase: sieg.phase, winners: sieg.winnerIds, testmodus: sieg.testmodus, tvSieg },
    );
    const handySieg = await p.evaluate(() => {
      const b = document.querySelector("[data-act-test-lobby-phone]");
      const r = b?.getBoundingClientRect();
      return { text: (b?.textContent || "").trim(), h: Math.round(r?.height || 0), w: Math.round(r?.width || 0) };
    });
    check("Sieg am Handy: Knopf „Zurück zur Lobby“ (≥ 44 px) für die eine Person.", handySieg.text === "Zurück zur Lobby" && handySieg.h >= 44 && handySieg.w >= 44, handySieg);
    await pruefeTv(tv, "Sieg");
    await pruefeHandy(p, "Sieg");
    await screenshotTv(tv, "05-sieg");
    await screenshotTvKlein(tv, "05-sieg");
    await screenshotHandy(p, "05-sieg");

    // 7. Zurück zur Lobby per TV-Fernbedienung, ohne Reste.
    await tv.locator("[data-act-sieg-zurlobby]").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 10000 });
    await schlaf(600);
    const lobbyZurueck = await hole();
    const tvLobby2 = await tv.evaluate(() => ({
      testBtn: !!document.querySelector("[data-act-lobby-test]"),
      testBtnDisabled: document.querySelector("[data-act-lobby-test]")?.disabled,
      start: !!document.querySelector("[data-act-lobby-start]"),
      text: (document.querySelector("[data-act-lobby-code]")?.innerText || "").replace(/\s+/g, " ").slice(0, 200),
      testText: /Test-Person|Testrunde ·|TESTRUNDE/.test(document.querySelector("[data-act-lobby]")?.innerText || ""),
    }));
    check(
      "Zurück in der Lobby: Testmodus aus, nur Selina ist da, keine Test-Person, Punkte 0, Ziel und Zugzeit wieder normal.",
      lobbyZurueck.phase === "lobby" && lobbyZurueck.testmodus === false && lobbyZurueck.players.length === 1 && lobbyZurueck.players[0]?.name === "Selina" &&
        !lobbyZurueck.players.some((x) => x.id?.startsWith("test:") || x.test === true) && lobbyZurueck.teams.every((t) => t.score === 0) &&
        lobbyZurueck.turnMs === 60000 && lobbyZurueck.zielPunkte === 15 && lobbyZurueck.term === null && tvLobby2.testBtn && !tvLobby2.testBtnDisabled && tvLobby2.start && !tvLobby2.testText,
      { phase: lobbyZurueck.phase, testmodus: lobbyZurueck.testmodus, players: lobbyZurueck.players.map((x) => [x.id, x.name, x.test]), scores: lobbyZurueck.teams.map((t) => t.score), turnMs: lobbyZurueck.turnMs, ziel: lobbyZurueck.zielPunkte, tvLobby2 },
    );
    const handyLobby2 = await p.evaluate(() => ({ pick: !!document.querySelector("[data-act-pick]"), test: /Testrunde/.test(document.body.innerText), text: document.body.innerText.replace(/\s+/g, " ").slice(0, 160) }));
    check("Handy nach der Testrunde: wieder normale Lobby, kein Test-Hinweis mehr.", handyLobby2.pick && !handyLobby2.test, handyLobby2);
    await pruefeTv(tv, "Lobby zurück");
    await pruefeHandy(p, "Lobby zurück");
    await screenshotTv(tv, "06-lobby-zurueck");
    await screenshotHandy(p, "06-lobby-zurueck");

    // 8. prefers-reduced-motion: Übergänge/Animationen praktisch aus.
    await tv.emulateMedia({ reducedMotion: "reduce" });
    await schlaf(250);
    const motion = await tv.evaluate(() => {
      const el = document.querySelector("[data-act-lobby-test]");
      const cs = el ? getComputedStyle(el) : null;
      const r = el?.getBoundingClientRect();
      return {
        transition: cs?.transitionDuration,
        animation: cs?.animationDuration,
        h: Math.round(r?.height || 0),
      };
    });
    const ms = (s) => Math.max(...String(s || "0s").split(",").map((x) => parseFloat(x) * (x.includes("ms") ? 1 : 1000)));
    check(
      "prefers-reduced-motion: Übergänge am Testrunde-Knopf sind aus (≤ 50 ms).",
      motion.h >= 56 && ms(motion.transition) <= 50 && ms(motion.animation) <= 50,
      motion,
    );
    await tv.emulateMedia({ reducedMotion: "no-preference" });

    // 9. Aufräumen und schließen: keine Reste in der Lobby/DB.
    const zu = await schliesse(tv, code);
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 10000 }).catch(() => {});
    const lobbyNachClose = await tv.evaluate(async (c) => (await fetch(`/api/lobby/state?tvId=${encodeURIComponent(c)}`, { cache: "no-store" })).text().catch(() => ""), code);
    offen = null;
    check("Lobby schließt sauber (Raum beendet, keine offene Runde mit Test-Person).", zu, { lobbyNachClose: lobbyNachClose.slice(0, 80) });
  } catch (error) {
    check("Solo-Testrunde: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 1000));
    if (offen) await schliesse(offen.tv, offen.code);
  } finally {
    for (const ctx of ctxs) await ctx.close().catch(() => {});
  }
  check("Solo-Testrunde: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Solo-Testrunde: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 1000));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
fs.writeFileSync(path.join("tmp", "activity-solo-check.json"), JSON.stringify({ results, failures }, null, 2));
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
