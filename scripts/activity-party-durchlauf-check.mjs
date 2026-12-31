#!/usr/bin/env node
/**
 * Activity Team-Partie komplett (Runde 18): TV plus zwei Handys (Bewohner und
 * Gast). Lobby minimal, Beitritt mit Figur und Farbe, manuelle Teamwahl am
 * Handy live am TV, Zufallsrad (4–6 s Drehung, 1,5 s Ergebnisruhe, nie zweimal
 * dieselbe Verteilung), Start, erste Karte am Handy, Erraten mit Jury (das
 * gegnerische Handy stimmt zu), Nächste Karte, Punkte am TV, Rundenwechsel
 * bis zur Zielpunktzahl, Sieg, Nochmal ohne Lobby.
 *
 * Aufruf: node scripts/activity-party-durchlauf-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-party");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });
process.env.HAUSBOARD_TEST_ZIEL = process.env.HAUSBOARD_TEST_ZIEL || "3";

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

try {
  const nutzeKit = !process.env.BASE;
  if (nutzeKit) kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } });
  const BASE = (process.env.BASE ?? kit.base).replace(/\/$/, "");
  const TV_STATE = process.env.TV_STATE ?? kit.states.TV_STATE;
  const AUTH_STATE = process.env.AUTH_STATE ?? kit.states.AUTH_STATE;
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
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 120)}`));
  let ctxTv = null;
  let ctxA = null;
  let ctxB = null;
  try {
    ctxTv = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState: TV_STATE,
      reducedMotion: "no-preference",
      locale: "de-DE",
    });
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");
    const handy = async (storage, gast) => {
      const c = await browser.newContext({
        viewport: { width: 390, height: 844 },
        ...(storage ? { storageState: storage } : {}),
        reducedMotion: "no-preference",
        locale: "de-DE",
      });
      await c.addInitScript((n) => {
        try {
          window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
          if (n) window.localStorage.setItem("hausboard_guest_name", n);
        } catch {}
      }, gast ?? "");
      return c;
    };
    ctxA = await handy(AUTH_STATE, "");
    ctxB = await handy(null, "Clara");
    const a = await ctxA.newPage();
    const b = await ctxB.newPage();
    watch(a, "Handy Bewohner");
    watch(b, "Handy Gast");

    const hole = async (code) =>
      tv.evaluate(async (c) => (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json(), code);

    // 1. Lobby am TV
    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 25000 });
    await schlaf(400);
    await tv.locator("[data-act-menu='neu']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(400);
    const code = ((await tv.locator("[data-act-lobby-code-value]").innerText()) || "").trim();
    offen = { tv, code };
    check("Lobby: 4-stelliger Code steht riesig am TV.", /^\d{4}$/.test(code), { code });
    const startBild = await tv.evaluate(() => {
      const el = document.querySelector("[data-act-lobby-code-value]");
      const qr = document.querySelector("[data-act-lobby-qr]");
      return {
        codeFont: el ? parseFloat(getComputedStyle(el).fontSize) : 0,
        qr: qr ? qr.getBoundingClientRect().width : 0,
        qrGeladen: qr ? qr.naturalWidth > 100 : false,
        scrollH: document.documentElement.scrollHeight,
        scrollW: document.documentElement.scrollWidth,
        text: (document.querySelector(".act-party")?.innerText || "").replace(/\s+/g, " ").trim(),
      };
    });
    check("Lobby: großer QR-Code geladen, Code riesig, nichts scrollt.", startBild.qr >= 240 && startBild.qrGeladen && startBild.codeFont >= 96 && startBild.scrollH <= 1080 && startBild.scrollW <= 1920, startBild);
    const verboten = ["QR", "scannen", "Wer ist dabei", "Am Handy", "So funktioniert", "bereit", "Warte", "Personen", "Spielbrett", "Übersicht", "Pfeiltasten"].filter((w) => startBild.text.includes(w));
    check("Lobby: keine Erklärtexte, keine Hinweise, nur Code und Knöpfe.", verboten.length === 0, { verboten, text: startBild.text.slice(0, 160) });
    await tv.screenshot({ path: path.join(OUT, "01-lobby-1920.png") });

    // 2. Bewohner und Gast treten bei
    const waehle = async (phone, figur, farbe) => {
      await phone.locator(`[data-act-figur-option="${figur}"]`).click();
      await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
      await phone.locator("[data-act-figur-fertig]").click();
      await phone.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
    };
    await a.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await a.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await a.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    const nameA = ((await a.locator("[data-act-pick-name]").innerText()) || "").trim();
    await waehle(a, "feder", "messing");
    const teamWahl = await a.locator("[data-act-team-option]").count();
    check("Handy: Team A und Team B stehen groß in der Lobby.", teamWahl === 2, { teamWahl });
    await b.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    const endeB = Date.now() + 20000;
    while (Date.now() < endeB && !b.url().includes("/activity/")) {
      if (await b.locator("[data-verbinden-name-input]").isVisible().catch(() => false)) {
        await b.locator("[data-verbinden-name-input]").fill("Clara");
        await b.locator("[data-verbinden-name-submit]").click();
      }
      await schlaf(200);
    }
    await b.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    await waehle(b, "laterne", "moos");
    await tv.waitForFunction(
      (c) => document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`).length === 2,
      code,
      { timeout: 20000 },
    );
    await schlaf(300);
    const spieler = await tv.evaluate(() =>
      [...document.querySelectorAll("[data-act-player]")].map((el) => {
        const cs = getComputedStyle(el);
        return {
          text: (el.innerText || "").replace(/\s+/g, " ").trim(),
          figur: el.getAttribute("data-act-player-figur"),
          farbe: el.getAttribute("data-act-player-farbe"),
          anim: cs.animationName,
        };
      }),
    );
    check(
      "Lobby: beide Spieler erscheinen sofort mit Name, Figur, Farbe und ruhiger Einblendung.",
      spieler.length === 2 && spieler.some((s) => s.text.includes("Clara")) && spieler.every((s) => s.figur && s.farbe && s.anim.includes("act-party-in")) && spieler.some((s) => s.text.includes(nameA)),
      spieler,
    );

    // 3. Manuelle Teamwahl am Handy, TV zeigt sie live
    await b.locator('[data-act-team-option="t1"]').click();
    await tv.waitForFunction(() => document.querySelectorAll('[data-act-player-team="t1"]').length === 2, null, { timeout: 6000 });
    const beideA = await tv.evaluate(() => document.querySelectorAll('[data-act-player-team="t1"]').length);
    await b.locator('[data-act-team-option="t2"]').click();
    await tv.waitForFunction(() => document.querySelectorAll('[data-act-player-team="t2"]').length === 1 && document.querySelectorAll('[data-act-player-team="t1"]').length === 1, null, { timeout: 6000 });
    check("Manuelle Teamwahl: Tipp am Handy erscheint live am TV.", beideA === 2, { beideA });
    const vorRad = (await hole(code)).teamDraw ?? null;

    // 4. Zufallsrad: 4–6 s Drehung, 1,5 s Ergebnisruhe
    await tv.evaluate(() => {
      window.__rad = {};
      const obs = new MutationObserver(() => {
        const el = document.querySelector("[data-act-rad]");
        const phase = el?.getAttribute("data-act-rad-phase") ?? null;
        const now = performance.now();
        if (phase === "spin" && !window.__rad.spin) window.__rad.spin = now;
        if (phase === "result" && !window.__rad.result) {
          window.__rad.result = now;
          window.__rad.snap = {
            teams: [...document.querySelectorAll("[data-act-rad-team]")].map((teamEl) => ({
              text: (teamEl.innerText || "").replace(/\s+/g, " ").trim(),
              symbol: !!teamEl.querySelector(".act-party__symbol"),
            })),
            labels: [...document.querySelectorAll(".act-rad__label")].map((labelEl) => labelEl.textContent),
          };
        }
        if (!el && window.__rad.result && !window.__rad.done) window.__rad.done = now;
      });
      obs.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-act-rad-phase"] });
      window.__radObs = obs;
    });
    await tv.locator("[data-act-team-zufall]").click();
    await tv.waitForSelector("[data-act-rad][data-act-rad-phase='spin']", { timeout: 5000 });
    await tv.screenshot({ path: path.join(OUT, "02-rad-dreht.png") }).catch(() => {});
    await tv.waitForSelector("[data-act-rad][data-act-rad-phase='result']", { timeout: 9000 });
    const radBildLive = await tv.evaluate(() => ({
      teams: [...document.querySelectorAll("[data-act-rad-team]")].map((el) => ({
        text: (el.innerText || "").replace(/\s+/g, " ").trim(),
        symbol: !!el.querySelector(".act-party__symbol"),
      })),
      labels: [...document.querySelectorAll(".act-rad__label")].map((el) => el.textContent),
    }));
    await tv.screenshot({ path: path.join(OUT, "03-rad-ergebnis.png") }).catch(() => {});
    await tv.waitForFunction(() => !document.querySelector("[data-act-rad]"), null, { timeout: 5000 });
    const radZeit = await tv.evaluate(() => {
      window.__radObs?.disconnect();
      return {
        spin: window.__rad?.spin ?? 0,
        result: window.__rad?.result ?? 0,
        done: window.__rad?.done ?? 0,
        snap: window.__rad?.snap ?? null,
      };
    });
    const spinMs = radZeit.result - radZeit.spin;
    const radBild = radBildLive.teams.length > 0 ? radBildLive : radZeit.snap ?? radBildLive;
    const resultMs = radZeit.done - radZeit.result;
    const nachRad1 = await hole(code);
    const assignment1 = nachRad1.teamDraw?.assignment ?? {};
    const groessen = nachRad1.teams.map((t) => nachRad1.players.filter((p) => p.teamId === t.id).length);
    check("Zufallsrad: Drehung dauert 4 bis 6 Sekunden.", spinMs >= 4000 && spinMs <= 6100, { spinMs });
    check("Zufallsrad: Ergebnisruhe dauert 1,5 Sekunden.", resultMs >= 1300 && resultMs <= 2100, { resultMs });
    check(
      "Zufallsrad: zeigt Team A und Team B mit Farbe und Symbol, beide Personen genau einmal.",
      radBild.teams.length === 2 && radBild.teams.every((t) => t.symbol && /Team [AB]/.test(t.text)) && radBild.teams.map((t) => t.text).join(" ").includes(nameA) && radBild.teams.map((t) => t.text).join(" ").includes("Clara"),
      radBild,
    );
    check("Zufallsrad: Teams so gleich wie möglich.", Math.max(...groessen) - Math.min(...groessen) <= 1 && groessen.reduce((s, n) => s + n, 0) === 2, { groessen });
    check("Zufallsrad: erste Zuteilung weicht von der manuellen Wahl ab oder ist gleichwertig.", vorRad === null || vorRad.id < nachRad1.teamDraw.id, { vor: vorRad?.id, nach: nachRad1.teamDraw?.id });

    // Zweite Drehung: nie dieselbe Verteilung
    await tv.locator("[data-act-team-zufall]").click();
    await tv.waitForSelector("[data-act-rad][data-act-rad-phase='result']", { timeout: 9000 });
    await tv.waitForFunction(() => !document.querySelector("[data-act-rad]"), null, { timeout: 5000 });
    const nachRad2 = await hole(code);
    const assignment2 = nachRad2.teamDraw?.assignment ?? {};
    const verschieden = Object.keys(assignment1).some((id) => assignment1[id] !== assignment2[id]);
    check("Zufallsrad: zwei Drehungen hintereinander ergeben nie dieselbe Verteilung.", verschieden && nachRad2.teamDraw?.id === nachRad1.teamDraw?.id + 1, { assignment1, assignment2, ids: [nachRad1.teamDraw?.id, nachRad2.teamDraw?.id] });

    // 5. Start: TV zeigt Bühne, Punktestand, Zeit, Person mit Figur; Lösung nur am Handy
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(250);
    const klein = await tv.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
    await tv.setViewportSize({ width: 1920, height: 1080 });
    check("Lobby 1280×720: kein Scrollen.", klein.w <= 1280 && klein.h <= 720, klein);
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
    const [praesentiert, zweites] = await Promise.all([
      a.locator("[data-act-card]").waitFor({ state: "visible", timeout: 15000 }).then(() => a).catch(() => null),
      b.locator("[data-act-card]").waitFor({ state: "visible", timeout: 15000 }).then(() => b).catch(() => null),
    ]);
    const p = praesentiert ?? zweites;
    check("Start: eine Person bekommt die Karte als Vollbild am Handy.", Boolean(p), { a: Boolean(praesentiert), b: Boolean(zweites) });
    const karte = async (phone) => ({
      term: ((await phone.locator("[data-act-term]").innerText()) || "").replace(/\s+/g, " ").trim(),
      kategorie: ((await phone.locator("[data-act-term-category]").innerText()) || "").trim(),
      zeit: ((await phone.locator("[data-act-card-timer]").innerText()) || "").trim(),
      buttons: await phone.locator("[data-act-card] button").allInnerTexts(),
      text: ((await phone.locator("[data-act-card]").innerText()) || "").replace(/\s+/g, " ").trim(),
    });
    const k1 = await karte(p);
    const termWort = new RegExp(`\\b${k1.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i");
    const tvSpiel = await tv.evaluate(() => {
      const q = (s) => document.querySelector(s);
      const fs = (s) => (q(s) ? parseFloat(getComputedStyle(q(s)).fontSize) : 0);
      return {
        timer: (q("[data-act-tv-timer]")?.textContent || "").trim(),
        timerFont: fs("[data-act-tv-timer]"),
        kategorie: (q("[data-act-tv-category]")?.textContent || "").trim(),
        zug: (q("[data-act-tv-team]")?.textContent || "").replace(/\s+/g, " ").trim(),
        figur: !!q(".act-tv__turnfigur"),
        scores: [...document.querySelectorAll(".act-tv__score-value")].map((el) => el.textContent),
        text: (q(".act-tv--spiel")?.textContent || "").replace(/\s+/g, " ").trim(),
      };
    });
    await p.screenshot({ path: path.join(OUT, "04-handy-karte.png") }).catch(() => {});
    await tv.screenshot({ path: path.join(OUT, "05-tv-runde.png") }).catch(() => {});
    check(
      "Erste Karte am Handy: Begriff, Kategorie, Restzeit, genau „Erraten“ und „Nächste Karte“, keine Hinweise.",
      k1.term.length >= 2 && k1.kategorie.length >= 3 && /^\d{1,2}$/.test(k1.zeit) && Number(k1.zeit) > 0 && k1.buttons.length === 2 && k1.buttons.some((t) => t.trim() === "Erraten") && k1.buttons.some((t) => t.trim() === "Nächste Karte") && !/Weiter bringt|Der TV|Nur du|Schau auf|zeige/.test(k1.text),
      k1,
    );
    check(
      "TV in der Runde: Zeit groß, Kategorie, wer dran ist mit Figur, Punktestand; Lösungswort steht nicht am TV.",
      Number(tvSpiel.timer) > 0 && tvSpiel.timerFont >= 100 && tvSpiel.kategorie.length >= 3 && tvSpiel.zug.length >= 2 && tvSpiel.figur && tvSpiel.scores.length === 2 && !termWort.test(tvSpiel.text),
      { ...tvSpiel, term: k1.term },
    );

    // 6. Erraten + Jury: Gegner stimmt zu, Punkt zählt, Nächste Karte wechselt ohne Punkt
    const stand = async () => (await hole(code)).teams.map((t) => ({ name: t.name, score: t.score }));
    const vorTreffer = await stand();
    const gegnerHandy = p === a ? b : a;
    const juryOk = async () => {
      await tv.waitForSelector("[data-act-tv-jury]", { timeout: 6000 });
      await gegnerHandy.locator("[data-act-jury-ok]").waitFor({ state: "visible", timeout: 6000 });
      await gegnerHandy.locator("[data-act-jury-ok]").click();
    };
    await p.locator("[data-act-erraten]").click();
    await tv.waitForSelector("[data-act-tv-jury]", { timeout: 6000 });
    const tvJuryPartie = await tv.evaluate(() => ({
      termEl: !!document.querySelector("[data-act-tv-jury-term], [data-act-tv-testterm], [data-act-term], [data-act-tv-aufloesung]"),
      body: document.body.innerText.replace(/\s+/g, " "),
    }));
    const juryHandy = await gegnerHandy.evaluate((wort) => ({
      termEl: !!document.querySelector("[data-act-jury-term], [data-act-term]"),
      text: document.body.innerText.includes(wort),
    }), k1.term);
    check(
      "Jury in der Team-Partie: kein Begriff am TV und kein Begriff am Jury-Handy; nur die darstellende Person hat ihn am Handy.",
      !tvJuryPartie.termEl && !tvJuryPartie.body.includes(k1.term) && !juryHandy.termEl && !juryHandy.text,
      { term: k1.term, tvJury: tvJuryPartie.body.slice(0, 120), juryHandy },
    );
    await juryOk();
    await tv.waitForFunction(
      async ({ c, vor }) => {
        const s = await (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json();
        return s.teams.some((t, i) => t.score > (vor[i]?.score ?? 0));
      },
      { c: code, vor: vorTreffer },
      { timeout: 8000 },
    );
    await p.waitForFunction((alt) => {
      const el = document.querySelector("[data-act-term]");
      return !!el && (el.textContent || "").trim() !== alt;
    }, k1.term, { timeout: 8000 });
    const nachTreffer = await stand();
    await tv.waitForFunction(() => [...document.querySelectorAll(".act-tv__score-value")].some((el) => (el.textContent || "").trim() !== "0"), null, { timeout: 6000 }).catch(() => {});
    const k2 = await karte(p);
    const tvScoreNach = await tv.locator(".act-tv__score-value").allInnerTexts();
    check(
      "Erraten mit Jury: Der Gegner stimmt zu, der Punkt steigt, der TV zeigt ihn groß, nächste Karte kommt.",
      nachTreffer.some((t, i) => t.score === (vorTreffer[i]?.score ?? 0) + 1) && tvScoreNach.some((s) => s.trim() !== "0") && k2.term !== k1.term,
      { vorTreffer, nachTreffer, tvScoreNach, k1: k1.term, k2: k2.term },
    );
    await p.locator("[data-act-answer-weiter]").click();
    await p.waitForFunction((alt) => {
      const el = document.querySelector("[data-act-term]");
      return !!el && (el.textContent || "").trim() !== alt;
    }, k2.term, { timeout: 8000 });
    const nachWeiter = await stand();
    check("Nächste Karte: neuer Begriff ohne Punkt.", nachWeiter.every((t, i) => t.score === nachTreffer[i].score), { nachWeiter });

    // 7. Weiter bis zur Zielpunktzahl (3) → Sieg
    let letzterStand = nachWeiter;
    for (let i = 0; i < 8; i += 1) {
      const s = await hole(code);
      if (s.phase === "ergebnis") break;
      let ziel = false;
      for (const team of s.teams) if (team.score >= 3) ziel = true;
      if (ziel) break;
      await p.locator("[data-act-erraten]").click();
      await juryOk();
      await tv.waitForFunction(
        async ({ c, vor }) => {
          const st = await (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json();
          return st.phase === "ergebnis" || st.teams.some((t, idx) => t.score > (vor[idx] ?? 0));
        },
        { c: code, vor: s.teams.map((t) => t.score) },
        { timeout: 8000 },
      );
      letzterStand = (await hole(code)).teams.map((t) => ({ name: t.name, score: t.score }));
      await p.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
      await schlaf(200);
    }
    await tv.waitForSelector("[data-act-team-sieg]", { timeout: 12000 });
    await p.locator("[data-act-hand-ergebnis]").waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
    const sieg = await tv.evaluate(() => ({
      sieger: (document.querySelector("[data-act-team-winner]")?.textContent || "").trim(),
      scores: [...document.querySelectorAll("[data-act-sieg-score]")].map((el) => el.textContent.trim()),
      teams: [...document.querySelectorAll("[data-act-sieg-team]")].length,
      text: (document.querySelector("[data-act-team-sieg]")?.innerText || "").replace(/\s+/g, " ").trim(),
      scrollH: document.documentElement.scrollHeight,
      scrollW: document.documentElement.scrollWidth,
    }));
    await tv.screenshot({ path: path.join(OUT, "06-tv-sieg.png") }).catch(() => {});
    check(
      "Sieg bei Zielpunktzahl: TV zeigt Siegerteam, Punktestand beider Teams, kein Scrollen.",
      sieg.teams === 2 && sieg.sieger.length >= 5 && sieg.scores.some((s) => s === "3") && sieg.scrollH <= 1080 && sieg.scrollW <= 1920 && !/Nochmal, Zur Lobby|entscheidet der Fernseher/.test(sieg.text),
      sieg,
    );
    check("Sieg: Handy zeigt das Ergebnis.", (await p.locator("[data-act-hand-ergebnis]").count()) === 1, {});

    // 8. Nochmal ohne Neustart der Lobby
    await tv.locator("[data-act-sieg-nochmal]").click();
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 12000 });
    const nachNochmal = await hole(code);
    const lobbyDazwischen = (await tv.locator("[data-act-tv-phase='lobby']").count()) > 0;
    check(
      "Nochmal: startet direkt die nächste Runde mit denselben Teams und 0 Punkten, ohne Lobby.",
      nachNochmal.phase === "spiel" && !lobbyDazwischen && nachNochmal.teams.every((t) => t.score === 0) && nachNochmal.turnIndex === 0 && nachNochmal.teamDraw?.id === nachRad2.teamDraw?.id,
      { phase: nachNochmal.phase, lobbyDazwischen, scores: nachNochmal.teams.map((t) => t.score), turnIndex: nachNochmal.turnIndex },
    );
    await tv.screenshot({ path: path.join(OUT, "07-nochmal-runde.png") }).catch(() => {});
    offen = null;
    await schliesse(tv, code);
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 10000 }).catch(() => {});
  } catch (error) {
    if (offen) await schliesse(offen.tv, offen.code);
    check("Team-Partie mit TV, Bewohner und Gast: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 700));
  } finally {
    await ctxA?.close().catch(() => {});
    await ctxB?.close().catch(() => {});
    await ctxTv?.close().catch(() => {});
  }
  check("Team-Partie: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
  fs.writeFileSync(path.join("tmp", "activity-party-durchlauf-check.json"), JSON.stringify({ results, failures }, null, 2));
} catch (error) {
  check("Team-Partie mit TV, Bewohner und Gast: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
