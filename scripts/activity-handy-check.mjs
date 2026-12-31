#!/usr/bin/env node
/**
 * Activity am Handy vollständig: Lobby (Figur und Farbe), Spielansicht mit
 * Würfel und Ereigniskarte, Klassik-Runde mit Risiko, Begriff, Joker, Buzzer,
 * TV-Verstoß, Wertung, Sieg und „Nochmal“ – durchgespielt mit zwei Handys
 * (Nico angemeldet, Gast Clara) an einer TV-Lobby.
 *
 * Szene: „Wenn ich Activity am Handy vom Lobby-Beitritt über Würfel,
 * Ereigniskarte, Risiko, Begriff, Joker, Buzzer, TV-Verstoß und Wertung bis
 * zum Sieg und „Nochmal“ bei 390×844 und 430×932 durchspiele, dann ist Text
 * mindestens 16 px und jedes Ziel mindestens 44 px groß.“
 *
 * Damit der Lauf ohne Zufall auskommt, startet das Skript (ohne BASE) seinen
 * Server mit den Test-Seams HAUSBOARD_TEST_WURF=4 und
 * HAUSBOARD_TEST_START_FELD=Clara=24 (Gast Clara, nicht Oma/Nico – so bleiben
 * handy-rand und familien-runde-check mit ihren Startfeldern unberührt):
 * - Teil A (Modus Solo, Würfel 4): Nico 0 → 4 (Doppel-Karte), Clara 24 → 28
 *   (Ereignis-Feld, Ereigniskarte am Handy).
 * - Teil B (Klassik, Offene Runden): R1 Nico 0 → 4 (Doppel-Feld, Joker),
 *   R2 Clara 24 → TV-Verstoß → 23 (0 Punkte), R3 Nico auf dem Doppel-Feld
 *   (Offene Runde, Clara buzzert) → Nico 4 → 8, Clara 23 + 4 = 27,
 *   R4 Clara 27 + 4 = 31 = Ziel → Sieg; danach „Nochmal“ (alle auf Start).
 * In check-tv.mjs setzt der Lauf dieselben Werte, wenn diese Prüfung gewählt ist.
 *
 * Aufruf: node scripts/activity-handy-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-handy");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });
const START_FELD = "Clara=24";
if (!process.env.BASE && !process.env.HAUSBOARD_TEST_START_FELD) {
  process.env.HAUSBOARD_TEST_START_FELD = START_FELD;
}
if (!process.env.BASE && !process.env.HAUSBOARD_TEST_WURF) {
  process.env.HAUSBOARD_TEST_WURF = "4";
}
const GROESSEN = [
  [390, 844],
  [430, 932],
];

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1000)}`}`);
}

/** Handy-Schrift und -Ziele: Text ≥ 16 px, Ziele ≥ 44 px. */
const MESSEN_SCHRIFT = () => {
  const W = innerWidth;
  const H = innerHeight;
  const vis = (el) => {
    const d = el.closest("details");
    if (d && !d.open && !el.closest("summary")) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.05) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const clipOf = (el) => {
    let c = { l: 0, t: 0, r: W, b: H };
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (/(hidden|clip|auto|scroll)/.test(`${cs.overflowX} ${cs.overflowY}`)) {
        const b = n.getBoundingClientRect();
        c = { l: Math.max(c.l, b.left), t: Math.max(c.t, b.top), r: Math.min(c.r, b.right), b: Math.min(c.b, b.bottom) };
      }
    }
    return c;
  };
  const imBild = (r, c) => Math.min(r.right, c.r) - Math.max(r.left, c.l) >= 1 && Math.min(r.bottom, c.b) - Math.max(r.top, c.t) >= 1;
  const zuKlein = [];
  const zieleKlein = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const node = tw.currentNode;
    const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || el.closest("script,style,noscript,template") || !vis(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => imBild(r, clipOf(el)));
    if (!rects.length) continue;
    if (fs < 15.5) zuKlein.push({ txt: txt.slice(0, 36), fs: +fs.toFixed(1), cls: String(el.className || el.tagName).slice(0, 44) });
  }
  for (const el of document.querySelectorAll("a[href], button, input:not([type='hidden']), select, textarea, summary, [role='button'], [role='link']")) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if (!imBild(r, clipOf(el))) continue;
    if (r.width < 43.5 || r.height < 43.5) {
      zieleKlein.push({ txt: (el.textContent || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30), cls: String(el.className || el.tagName).slice(0, 40), w: Math.round(r.width), h: Math.round(r.height) });
    }
  }
  return { texte: zuKlein, ziele: zieleKlein };
};

const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const sichtbar = (page, sel) => page.locator(sel).first().isVisible().catch(() => false);
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-");
// Schließt die Activity-Runde über denselben Aufruf wie „Lobby schließen“ am TV,
// damit keine laufende Partie liegen bleibt (auch wenn die Prüfung abbricht).
const schliesseRunde = (tv, code) =>
  tv
    .evaluate(async (c) => {
      const res = await fetch("/api/lobby/control", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: c, action: "close" }),
        cache: "no-store",
      });
      const d = await res.json().catch(() => null);
      return Boolean(res.ok && d?.ok);
    }, code)
    .catch(() => false);

let kit = null;
let browser = null;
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
  const schrift = [];
  const pageerrors = [];
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 120)}`));
  let ctxTv = null;
  let ctxA = null;
  let ctxB = null;
  let offeneRunde = null;
  try {
    ctxTv = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE, reducedMotion: "reduce", locale: "de-DE" });
    const tv = await ctxTv.newPage();
    watch(tv, "TV Activity");
    const mach = async (storage, gast) => {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...(storage ? { storageState: storage } : {}), reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE", isMobile: true, hasTouch: true });
      await c.addInitScript((n) => {
        try {
          window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
          if (n) window.localStorage.setItem("hausboard_guest_name", n);
        } catch {}
      }, gast ?? "");
      return c;
    };
    ctxA = await mach(AUTH_STATE, "");
    ctxB = await mach(null, "Clara");
    const a = await ctxA.newPage();
    const b = await ctxB.newPage();
    watch(a, "Handy Activity A");
    watch(b, "Handy Activity B");

    // TV öffnet aus dem Menü eine frische Lobby und liefert den Code.
    const neueLobby = async () => {
      await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
      await schlaf(700);
      if (await tv.locator("[data-act-menu='neu']").count()) {
        await tv.locator("[data-act-menu='neu']").focus();
        await tv.keyboard.press("Enter");
      }
      await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
      await schlaf(500);
      const code = await tv.evaluate(() => (document.querySelector("[data-act-lobby-code-value]")?.textContent || document.querySelector("[data-act-tv-code]")?.textContent || "").replace(/\D/g, "").slice(0, 4));
      offeneRunde = { tv, code };
      return code;
    };
    // view=tv: die TV-Sitzung ist kein Spieler, der Play-Zustand verlangt eine Anmeldung.
    const holeSpiel = () => tv.evaluate(async (c) => (await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" })).json(), offeneRunde.code);
    const warteBis = async (fn, was, timeout = 20000, intervall = 150) => {
      const ende = Date.now() + timeout;
      while (Date.now() < ende) {
        try {
          if (await fn()) return true;
        } catch {}
        await schlaf(intervall);
      }
      throw new Error(`Zeitüberschreitung: ${was}`);
    };

    // Messen: jede Stelle (Titel + Handy-Kennung) einmal bei 390×844 und 430×932.
    const gemessen = new Set();
    const messe = async (titel, phone, kennung) => {
      if (gemessen.has(`${titel}|${kennung}`)) return;
      gemessen.add(`${titel}|${kennung}`);
      for (const [w, h] of GROESSEN) {
        await phone.setViewportSize({ width: w, height: h });
        await schlaf(400);
        const s = await phone.evaluate(MESSEN_SCHRIFT);
        schrift.push({ stelle: `${titel} ${w}x${h}`, handy: kennung, ...s });
        await phone.screenshot({ path: path.join(OUT, `activity-handy-${slug(titel)}-${kennung}-${w}x${h}.png`) }).catch(() => {});
      }
      await phone.setViewportSize({ width: 390, height: 844 });
      await schlaf(300);
    };
    const waehle = async (phone, figur, farbe) => {
      await phone.locator(`[data-act-figur-option="${figur}"]`).click();
      await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
      await phone.locator("[data-act-figur-fertig]").click();
      await phone.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
    };
    // Beide Handys treten der Lobby bei, wählen Figur und Farbe und sind bereit.
    const besetzeLobby = async (code) => {
      await a.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await a.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
      await a.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      await b.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await warteBis(async () => {
        if (b.url().includes("/activity/")) return true;
        if (await b.locator("[data-verbinden-name-input]").isVisible().catch(() => false)) {
          await b.locator("[data-verbinden-name-input]").fill("Clara");
          await b.locator("[data-verbinden-name-submit]").click();
        }
        return false;
      }, "Gast Clara tritt bei");
      await b.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      await messe("lobby-pick", a, "a");
      await messe("lobby-pick", b, "b");
      await waehle(a, "feder", "messing");
      await waehle(b, "laterne", "moos");
      await tv.waitForFunction(
        (c) => {
          const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
          return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
        },
        code,
        { timeout: 15000 },
      );
      await messe("lobby-bereit", a, "a");
    };
    const modusJetzt = () => tv.locator("[data-act-mode-anzeige]").getAttribute("data-act-mode-anzeige").catch(() => null);

    // ======================= Teil A: Modus Solo, Würfel und Ereigniskarte =====
    const codeA = await neueLobby();
    const modusA = await modusJetzt();
    await besetzeLobby(codeA);
    check("Lobby (Solo): Nico (angemeldet) und Clara (Gast) sind bereit, Modus Solo ist gewählt.", modusA === "solo" && /^\d{4}$/.test(codeA), { code: codeA, modusA });

    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
    await a.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 20000 });
    await messe("solo-wurf", a, "a");
    await messe("solo-wartet", b, "b");
    await a.locator("[data-act-wurf]").click();
    // Nico 0 + 4 = Feld 5 (Doppel) → Karte.
    await a.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 15000 });
    await messe("solo-karte-verdeckt", a, "a");
    await a.locator("[data-act-term-zeigen]").click();
    await a.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 });
    await messe("solo-begriff", a, "a");
    await messe("solo-wartet-karte", b, "b");
    await a.locator("[data-act-fertig]").click();
    await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 12000 });
    await tv.locator("[data-act-tv-answer='richtig']").click();

    // Clara 24 + 4 = 28 (Ereignis) → Ereigniskarte am Handy, der TV zeigt den Ereignis-Schritt.
    await b.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 15000 });
    await b.locator("[data-act-wurf]").click();
    await b.locator("[data-act-step='ereignis']").waitFor({ state: "visible", timeout: 15000 });
    const ereignisText = ((await b.locator("[data-act-event-text]").innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
    const tvEreignis = await tv.locator("[data-act-tv-step='ereignis']").count();
    await messe("ereignis", b, "b");
    await messe("ereignis-wartet", a, "a");
    // „Nochmal würfeln“: Clara würfelt erneut (4) → 28 + 4 = 32 → Ziel 31 → Sieg am TV.
    let nochmalWurf = false;
    try {
      await warteBis(
        async () => (await b.locator("[data-act-step='ereignis']").count()) === 0 && (await b.locator("[data-act-wurf]").isVisible().catch(() => false)),
        "Clara würfelt nach „Nochmal würfeln“ erneut",
        15000,
      );
      nochmalWurf = true;
    } catch {}
    let siegSolo = false;
    if (nochmalWurf) {
      await messe("ereignis-nochmal", b, "b");
      await b.locator("[data-act-wurf]").click();
      try {
        await tv.waitForSelector("[data-act-brett-sieg]", { timeout: 20000 });
        siegSolo = true;
        await schlaf(600);
        await messe("sieg-solo", b, "b");
      } catch {}
      await a.locator("[data-act-hand-ergebnis]").waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
    }
    check(
      "Ereigniskarte: Landet Clara auf einem Ereignis-Feld (28), zeigt das Handy die Ereigniskarte („Ereignis: Nochmal würfeln.“), der TV den Ereignis-Schritt; danach geht es automatisch weiter – Clara würfelt erneut (28 + 4 = 32 → Ziel 31) und der TV zeigt den Sieg.",
      /^Ereignis: Nochmal würfeln\.$/.test(ereignisText) && tvEreignis > 0 && nochmalWurf && siegSolo,
      { ereignisText, tvEreignis, nochmalWurf, siegSolo },
    );
    await schliesseRunde(tv, codeA);
    offeneRunde = null;

    // ======================= Teil B: Klassik mit Offenen Runden ================
    const codeB = await neueLobby();
    await tv.locator("[data-act-mode='klassik']").click();
    await tv.waitForFunction(() => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik", null, { timeout: 8000 });
    if ((await tv.locator("[data-act-offen]").getAttribute("aria-pressed")) !== "true") {
      await tv.locator("[data-act-offen]").click();
    }
    const modusB = await modusJetzt();
    const offenB = await tv.locator("[data-act-offen]").getAttribute("aria-pressed");
    await besetzeLobby(codeB);
    check("Lobby (Klassik): Modus Klassik mit Offenen Runden ist gewählt.", modusB === "klassik" && offenB === "true", { code: codeB, modusB, offenB });

    await tv.locator("[data-act-lobby-start]").click();
    const runden = [
      { nr: 1, akt: a, ander: b, ka: "a", kb: "b", stufe: 4, joker: true, buzzer: false, tv: "richtig" },
      { nr: 2, akt: b, ander: a, ka: "b", kb: "a", stufe: 3, joker: false, buzzer: false, tv: "verstoss" },
      { nr: 3, akt: a, ander: b, ka: "a", kb: "b", stufe: 4, joker: false, buzzer: true, tv: "richtig" },
      { nr: 4, akt: b, ander: a, ka: "b", kb: "a", stufe: 4, joker: false, buzzer: false, tv: "richtig" },
    ];
    let risikoOk = true;
    let wertungOk = true;
    let jokerGewechselt = false;
    let jokerText = "";
    let term1 = "";
    let term2 = "";
    let buzzerText = "";
    let tvBuzzer = "";
    let offenerHinweis = "";
    let verstoss = null;
    let handyOhneTermOk = true;
    let handyOhneTermDetail = null;
    for (const r of runden) {
      await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 15000 });
      await r.akt.locator(`[data-act-risiko='${r.stufe}']`).waitFor({ state: "visible", timeout: 10000 });
      risikoOk =
        risikoOk &&
        (await r.akt.locator("[data-act-risiko]").count()) === 3 &&
        (await sichtbar(r.ander, "[data-act-risiko-wait]")) &&
        !(await sichtbar(r.ander, "[data-act-risiko]"));
      await messe("risiko", r.akt, r.ka);
      await messe("risiko-wartet", r.ander, r.kb);
      await r.akt.locator(`[data-act-risiko='${r.stufe}']`).click();

      // Karte: Begriff zeigen; in Runde 1 der Joker, in Runde 3 der Buzzer.
      await r.akt.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 12000 });
      await messe("karte-verdeckt", r.akt, r.ka);
      await r.akt.locator("[data-act-term-zeigen]").click();
      await r.akt.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 });
      const t1 = ((await r.akt.locator("[data-act-term]").innerText()) || "").trim();
      const tvKarte = await tv.evaluate(() => ({
        termEl: !!document.querySelector("[data-act-tv-jury-term], [data-act-tv-testterm], [data-act-term], [data-act-tv-aufloesung]"),
        body: document.body.innerText,
      }));
      const anderKarte = await r.ander.evaluate((wort) => ({
        termEl: !!document.querySelector("[data-act-term], [data-act-jury-term]"),
        text: document.body.innerText.includes(wort),
      }), t1);
      const aktKarte = await r.akt.evaluate((wort) => ({
        term: (document.querySelector("[data-act-term]")?.textContent || "").trim() === wort,
        juryTerm: !!document.querySelector("[data-act-jury-term]"),
      }), t1);
      handyOhneTermOk =
        handyOhneTermOk &&
        !tvKarte.termEl &&
        !tvKarte.body.includes(t1) &&
        !anderKarte.termEl &&
        !anderKarte.text &&
        aktKarte.term &&
        !aktKarte.juryTerm;
      handyOhneTermDetail = { nr: r.nr, t1, tvTermEl: tvKarte.termEl, anderKarte, aktKarte };
      await messe("karte-begriff", r.akt, r.ka);
      await messe("wartet-karte", r.ander, r.kb);
      if (r.joker) {
        term1 = t1;
        const joker = r.akt.locator("[data-act-joker]");
        if ((await joker.count()) > 0 && (await joker.first().isVisible()) && !(await joker.first().isDisabled())) {
          await joker.first().click();
          // Nach dem Tausch blendet das Handy den neuen Begriff wieder aus:
          // erneut „Begriff zeigen“, dann muss dort ein anderer Begriff stehen.
          await schlaf(400);
          if (await sichtbar(r.akt, "[data-act-term-zeigen]")) {
            await r.akt.locator("[data-act-term-zeigen]").click();
          }
          await r.akt
            .waitForFunction(
              (alt) => {
                const el = document.querySelector("[data-act-term]");
                return Boolean(el && el.getClientRects().length > 0 && (el.textContent ?? "").trim() !== alt);
              },
              term1,
              { timeout: 6000 },
            )
            .catch(() => {});
          await schlaf(250);
          term2 = ((await r.akt.locator("[data-act-term]").innerText().catch(() => "")) || "").trim();
          jokerGewechselt = term2.length > 0 && term2 !== term1;
          jokerText = ((await joker.first().innerText().catch(() => "")) || "").trim();
          await messe("karte-joker", r.akt, r.ka);
        }
      }
      if (r.buzzer) {
        await r.ander.locator("[data-act-buzzer]").waitFor({ state: "visible", timeout: 6000 });
        offenerHinweis = ((await r.akt.locator("[data-act-offen-hinweis]").innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
        await messe("buzzer", r.ander, r.kb);
        await r.ander.locator("[data-act-buzzer]").click();
        await r.ander.locator("[data-act-buzzer-ergebnis]").waitFor({ state: "visible", timeout: 6000 });
        buzzerText = ((await r.ander.locator("[data-act-buzzer-ergebnis]").innerText()) || "").replace(/\s+/g, " ").trim();
        await tv.waitForSelector("[data-act-tv-buzzer]", { timeout: 6000 }).catch(() => {});
        tvBuzzer = ((await tv.locator("[data-act-tv-buzzer]").innerText().catch(() => "")) || "").replace(/\s+/g, " ").trim();
        await messe("buzzer-ergebnis", r.ander, r.kb);
      }

      // Wertung: die Person am Zug beendet die Karte, der TV fragt Richtig, Weiter oder Verstoß.
      await r.akt.locator("[data-act-fertig]").click();
      await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 12000 });
      await r.akt.locator("[data-act-step='wertung']").waitFor({ state: "visible", timeout: 8000 });
      await r.ander.locator("[data-act-step='wertung']").waitFor({ state: "visible", timeout: 8000 });
      await schlaf(300);
      await messe("wertung", r.akt, r.ka);
      await messe("wertung", r.ander, r.kb);
      wertungOk =
        wertungOk &&
        (await sichtbar(r.akt, "[data-act-step='wertung']")) &&
        (await sichtbar(r.ander, "[data-act-step='wertung']")) &&
        (await tv.locator("[data-act-tv-answer]").count()) === 2 &&
        (await tv.locator("[data-act-tv-verstoss]").count()) === 1;
      if (r.tv === "verstoss") {
        const vor = (await holeSpiel()).players.find((p) => p.name === "Clara");
        await tv.locator("[data-act-tv-verstoss]").click();
        await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 8000 });
        await schlaf(300);
        const nach = (await holeSpiel()).players.find((p) => p.name === "Clara");
        verstoss = {
          runde: r.nr,
          feldVorher: vor?.feld ?? null,
          feldNachher: nach?.feld ?? null,
          punkteNachher: nach?.punkte ?? null,
        };
      } else {
        await tv.locator("[data-act-tv-answer='richtig']").click();
      }
      if (r.nr < runden.length) await schlaf(400);
    }

    check("Risiko: In jeder Runde wählt die Person am Zug am Handy 3/4/5 Punkte, das andere Handy wartet.", risikoOk, { risikoOk });
    check("Begriff am Handy: Nur die Person am Zug sieht ihn; der TV und das andere Handy zeigen ihn nicht.", handyOhneTermOk, handyOhneTermDetail);
    check("Joker: Der Joker tauscht den Begriff genau einmal; danach ist er verbraucht.", jokerGewechselt && /verbraucht/i.test(jokerText), { term1, term2, jokerText });
    check(
      "Buzzer: In der Offenen Runde sieht Clara (anderes Team) den Buzzer, der TV bestätigt „Clara buzzert zuerst!“, das Handy meldet „Du warst zuerst.“.",
      /zuerst/i.test(buzzerText) && /Clara/.test(tvBuzzer) && /Offenes Feld/i.test(offenerHinweis),
      { buzzerText, tvBuzzer, offenerHinweis },
    );
    check(
      "Wertung: In jeder Runde zeigen beide Handys die Wertung, der TV bietet Richtig, Weiter und Verstoß.",
      wertungOk,
      { wertungOk },
    );
    check(
      "TV-Verstoß: Der Verstoß setzt Claras Figur in der Klassik um ein Feld zurück (24 → 23), die gewählten 3 Schritte zählen nicht, 0 Punkte; danach geht es weiter.",
      verstoss !== null && verstoss.feldVorher === 24 && verstoss.feldNachher === 23 && verstoss.punkteNachher === 0,
      verstoss,
    );

    // Richtig in Runde 4: Claras Figur (nach Runde 3 bei 27) erreicht mit 4 das Ziel → Sieg.
    await tv.waitForSelector("[data-act-brett-sieg]", { timeout: 12000 });
    await schlaf(700);
    await a.locator("[data-act-hand-ergebnis]").waitFor({ state: "visible", timeout: 10000 });
    await b.locator("[data-act-hand-ergebnis]").waitFor({ state: "visible", timeout: 10000 });
    const siegA = ((await a.locator("[data-act-hand-winner]").innerText().catch(() => "")) || "").trim();
    const siegB = ((await b.locator("[data-act-hand-winner]").innerText().catch(() => "")) || "").trim();
    await messe("sieg", a, "a");
    await messe("sieg", b, "b");
    check(
      "Sieg: Nach „Richtig“ gewinnt Clara; der TV zeigt das Sieg-Brett, beide Handys zeigen „Clara gewinnt“ mit Punkten.",
      /Clara/.test(siegA) && /Clara/.test(siegB) && (await sichtbar(a, "[data-act-hand-punkte]")) && (await sichtbar(tv, "[data-act-brett-sieg]")),
      { siegA, siegB },
    );
    // Sieg-Brett: Sieger oben und fett, danach die übrigen Figuren nach Punkten.
    const siegRang = await tv.evaluate(() =>
      [...document.querySelectorAll("[data-act-brett-sieg] [data-act-sieg-rang]")].map((row) => {
        const nameEl = row.querySelector(".act-brett__rangname");
        const punkteEl = row.querySelector(".act-brett__rangpunkte");
        return {
          rang: Number(row.getAttribute("data-act-sieg-rang")),
          name: row.getAttribute("data-act-sieg-name"),
          punkte: Number(row.getAttribute("data-act-sieg-punkte-wert")),
          gewinner: row.getAttribute("data-act-sieg-gewinner") === "true",
          nameWeight: nameEl ? Number(getComputedStyle(nameEl).fontWeight) : 0,
          punkteWeight: punkteEl ? Number(getComputedStyle(punkteEl).fontWeight) : 0,
        };
      }),
    );
    const restNachPunkten = siegRang.slice(1).every((r, i, arr) => i === 0 || arr[i - 1].punkte >= r.punkte);
    check(
      "Sieg-Brett: Der Sieger (Clara) steht oben und fett (Name und Punkte 700), danach folgen die übrigen Figuren nach Punkten (bei Gleichstand steht der Sieger vorn); kein anderer Eintrag ist fett.",
      siegRang.length === 2 &&
        siegRang[0].name === "Clara" &&
        siegRang[0].gewinner &&
        siegRang[0].nameWeight >= 700 &&
        siegRang[0].punkteWeight >= 700 &&
        !siegRang[1].gewinner &&
        siegRang[1].nameWeight < 700 &&
        restNachPunkten,
      { siegRang },
    );

    // „Nochmal“: dieselbe Runde neu, alle Figuren auf Start, Zug 1 (Klassik beginnt mit der Risiko-Wahl).
    await tv.locator("[data-act-sieg-nochmal]").click();
    await tv.waitForFunction(() => (document.querySelector("[data-act-brett-sieg]")?.getClientRects().length ?? 0) === 0, null, { timeout: 12000 });
    await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 15000 });
    await a.locator("[data-act-risiko]").first().waitFor({ state: "visible", timeout: 15000 });
    await schlaf(400);
    const nachNochmal = await holeSpiel();
    const nachSpieler = nachNochmal.players ?? [];
    const startAlle = nachSpieler.every((p) => p.feld === 0 && p.punkte === 0);
    await messe("nochmal", a, "a");
    check(
      "Nochmal: Der TV startet dieselbe Runde neu – alle Figuren auf Start, 0 Punkte, Zug 1 (Risiko-Wahl am Handy A), Sieg-Brett weg.",
      startAlle && nachSpieler.length === 2 && (await tv.locator("[data-act-brett-sieg]").count()) === 0 && (await sichtbar(a, "[data-act-risiko]")),
      { spieler: nachSpieler.map((p) => `${p.name}:${p.feld}/${p.punkte}`), phase: nachNochmal.phase, step: nachNochmal.step },
    );

    // Aufräumen: Runde schließen (derselbe Aufruf wie „Lobby schließen“ am TV).
    const geschlossen = await schliesseRunde(tv, codeB);
    await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded" }).catch(() => {});
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 15000 }).catch(() => {});
    offeneRunde = null;
    check(
      "Wenn die Activity-Runde am Handy durchgespielt ist, dann wird sie geschlossen und das TV-Menü steht wieder.",
      geschlossen && (await sichtbar(tv, "[data-act-menu='neu']")),
      { geschlossen },
    );

    const zuKlein = schrift.flatMap((x) => x.texte.map((t) => ({ stelle: x.stelle, ...t })));
    const zieleKlein = schrift.flatMap((x) => x.ziele.map((t) => ({ stelle: x.stelle, ...t })));
    check(
      "Activity am Handy: Vom Lobby-Beitritt über Ereigniskarte, Risiko, Begriff, Joker, Buzzer, TV-Verstoß, Wertung, Sieg bis „Nochmal“ ist bei 390×844 und 430×932 Text mindestens 16 px und jedes Ziel mindestens 44 px groß.",
      zuKlein.length === 0 && zieleKlein.length === 0,
      {
        stellen: [...new Set(schrift.map((x) => x.stelle))],
        textZuKlein: zuKlein.slice(0, 12),
        textZuKleinN: zuKlein.length,
        zieleZuKlein: zieleKlein.slice(0, 12),
        zieleZuKleinN: zieleKlein.length,
      },
    );
  } catch (error) {
    if (offeneRunde) await schliesseRunde(offeneRunde.tv, offeneRunde.code);
    check("Activity am Handy durchspielen: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 600));
  } finally {
    await ctxA?.close().catch(() => {});
    await ctxB?.close().catch(() => {});
    await ctxTv?.close().catch(() => {});
  }
  check("Activity am Handy: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 4) });
  fs.writeFileSync(path.join("tmp", "activity-handy-check.json"), JSON.stringify({ results, failures, schrift }, null, 2));
} catch (error) {
  check("Activity am Handy durchspielen: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
