#!/usr/bin/env node
/**
 * Welle 4: Handy-Seiten bei 360×640, 375×667, 390×844 und 430×932 messen.
 * Text ≥ 16 px, Ziele ≥ 44×44 px, kein Dokument-Scroll, keine Überlappung mit
 * fester Leiste, „Fertig“ oder „TV steuern“. Screenshots unter
 * screenshots/handy-responsive-welle4/.
 *
 * Aufruf: node scripts/handy-responsive-welle4-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "handy-responsive-welle4");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync("tmp", { recursive: true });
if (!process.env.BASE && !process.env.HAUSBOARD_TEST_START_FELD) {
  process.env.HAUSBOARD_TEST_START_FELD = "Nico=5,Ben=26";
}
const GROESSEN = [
  [360, 640],
  [375, 667],
  [390, 844],
  [430, 932],
];
const SEITEN = [
  ["verbinden", "/verbinden", "guest"],
  ["bereich-spiele", "/bereich/spiele", "auth"],
  ["mehr", "/mehr", "auth"],
  ["woche", "/woche", "auth"],
  ["einstellungen", "/einstellungen", "auth"],
  ["haus", "/haus", "auth"],
  ["familieparty", "/familieparty", "auth"],
  ["familieparty-brett", "/familieparty/brett", "auth"],
  ["spiele-solo", "/spiele/solo", "auth"],
];

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1200)}`}`);
}
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-");

const MESSEN = () => {
  const W = innerWidth;
  const H = innerHeight;
  const R = (el) => {
    const b = el.getBoundingClientRect();
    return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
  };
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
  const clipSel = ".bottomnav, .bottomnav__tv, .connectbar, [data-connect-bound], .tvbar, .pageaction, .act-hand__fertig";
  const bars = [...document.querySelectorAll(clipSel)].filter(vis).map((el) => ({ el, r: R(el), c: String(el.className || el.tagName).slice(0, 28) }));

  let minFont = 99;
  let minFontText = "";
  const klein = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const node = tw.currentNode;
    const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || el.closest("script,style,noscript,template,.bp__sr,.rhp .tvbar")) continue;
    if (!vis(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    if (fs < minFont) {
      minFont = fs;
      minFontText = txt.slice(0, 32);
    }
    if (fs < 15.5) klein.push({ t: txt.slice(0, 28), fs: +fs.toFixed(1), c: String(el.className || el.tagName).slice(0, 30) });
  }
  const ziele = [...document.querySelectorAll("a[href], button, input:not([type='hidden']), select, textarea, summary, [role='button'], [role='link']")]
    .filter((el) => vis(el) && !el.closest(".bp__sr"))
    .map((el) => ({ t: (el.textContent || el.getAttribute("aria-label") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 28), ...R(el), c: String(el.className || el.tagName).slice(0, 28) }));
  const zieleKlein = ziele.filter((z) => z.w < 43.5 || z.h < 43.5);

  // Text und Ziele, die eine feste Leiste sichtbar überlagern.
  const texte = [];
  for (const el of document.querySelectorAll("p,h1,h2,h3,span,strong,li,a[href],button,input,select,textarea,summary,dd,dt")) {
    if (!vis(el) || el.closest(".bp__sr") || el.closest(clipSel)) continue;
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim().length > 0);
    if (!own) continue;
    texte.push({ el, t: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 28), r: R(el) });
  }
  const overlap = [];
  for (const b of bars) {
    for (const x of texte) {
      if (b.el.contains(x.el) || x.el.contains(b.el) || x.el.closest(".tvbar")) continue;
      const ox = Math.min(x.r.r, b.r.r) - Math.max(x.r.l, b.r.l);
      const oy = Math.min(x.r.b, b.r.b) - Math.max(x.r.t, b.r.t);
      if (ox > 2 && oy > 2) overlap.push({ bar: b.c, txt: x.t, barR: b.r, elR: x.r });
    }
  }
  // Elemente außerhalb des eigenen Scrollbereichs abschneiden (Detailseiten).
  const scroller = document.querySelector(".detail__main");
  let scrollerInfo = null;
  if (scroller) {
    scrollerInfo = {
      scrollH: scroller.scrollHeight,
      clientH: scroller.clientHeight,
      scrollW: scroller.scrollWidth,
      clientW: scroller.clientWidth,
      scrollTop: scroller.scrollTop,
    };
  }
  return {
    scroll: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    bodyScroll: [document.body.scrollWidth, document.body.scrollHeight],
    minFont: +Number(minFont === 99 ? 0 : minFont).toFixed(1),
    minFontText,
    klein: klein.slice(0, 6),
    minZiel: ziele.length ? Math.min(...ziele.map((z) => Math.min(z.w, z.h))) : null,
    zieleKlein: zieleKlein.slice(0, 8),
    overlap: overlap.slice(0, 8),
    bars: bars.map((b) => ({ c: b.c, r: b.r })),
    scroller: scrollerInfo,
  };
};

let kit = null;
let browser = null;
const pageerrors = [];
try {
  if (!process.env.BASE) kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } });
  const BASE = (process.env.BASE ?? kit.base).replace(/\/$/, "");
  const launchEnv = { ...process.env };
  if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    launchEnv.LD_LIBRARY_PATH = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
    launchEnv.FONTCONFIG_PATH = launchEnv.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
  }
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu", "--disable-webgl", "--disable-webgl2"],
    env: launchEnv,
  });
  const watch = (page, name) => page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 160)}`));
  const report = { statisch: {}, activity: {} };

  // ------------------------------ Statische Seiten -------------------------
  for (const [w, h] of GROESSEN) {
    for (const [name, url, art] of SEITEN) {
      const ctx = await browser.newContext({
        viewport: { width: w, height: h },
        ...(art === "auth" ? { storageState: kit.states.AUTH_STATE } : {}),
        isMobile: true,
        hasTouch: true,
        deviceScaleFactor: 1,
        locale: "de-DE",
        reducedMotion: "reduce",
      });
      await ctx.addInitScript(() => {
        try {
          localStorage.setItem("hausboard.welcome.seen.v1", "1");
        } catch {}
      });
      const page = await ctx.newPage();
      watch(page, `${name} ${w}x${h}`);
      try {
        await page.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForLoadState("load", { timeout: 15000 }).catch(() => {});
        await schlaf(700);
        let m = await page.evaluate(MESSEN);
        // Detailseiten mit eigenem Scrollbereich: am Ende muss der letzte Inhalt
        // über Aktionsleiste, TV-Knopf und BottomNav enden.
        if (name === "einstellungen") {
          await page.evaluate(() => {
            const s = document.querySelector(".detail__main");
            if (s) s.scrollTop = s.scrollHeight;
          });
          await schlaf(250);
          m = await page.evaluate(MESSEN);
          await page.screenshot({ path: path.join(OUT, `${name}-${w}x${h}-ende.png`) });
          await page.evaluate(() => {
            const s = document.querySelector(".detail__main");
            if (s) s.scrollTop = 0;
          });
          await schlaf(150);
        }
        await page.screenshot({ path: path.join(OUT, `${name}-${w}x${h}.png`) });
        report.statisch[`${name} ${w}x${h}`] = m;
        const keinScroll = m.scroll[0] <= w && m.scroll[1] <= h && m.bodyScroll[0] <= w && m.bodyScroll[1] <= h;
        const kleinOk = m.minFont >= 16 && m.klein.length === 0;
        const zielOk = m.minZiel === null || m.minZiel >= 44;
        const overlapOk = m.overlap.length === 0;
        check(
          `${name} ${w}×${h}: Text ≥ 16 px (${m.minFont}), Ziele ≥ 44 px (${m.minZiel}), kein Dokument-Scroll (${m.scroll.join("×")}), keine Überlappung.`,
          keinScroll && kleinOk && zielOk && overlapOk,
          { scroll: m.scroll, bodyScroll: m.bodyScroll, minFont: m.minFont, klein: m.klein, minZiel: m.minZiel, zieleKlein: m.zieleKlein, overlap: m.overlap, scroller: m.scroller },
        );
      } finally {
        await ctx.close().catch(() => {});
      }
    }
  }

  // ------------------------------ Activity am Handy ------------------------
  {
    const ctxs = [];
    let tv = null;
    let code = null;
    const closeRound = async () => {
      if (!tv || !code) return;
      await tv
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
    };
    try {
      const ctxTv = await browser.newContext({ viewport: { width: 1280, height: 450 }, storageState: kit.states.TV_STATE, locale: "de-DE", reducedMotion: "reduce" });
      ctxs.push(ctxTv);
      tv = await ctxTv.newPage();
      watch(tv, "TV Activity");
      await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
      await schlaf(400);
      if (await tv.locator("[data-act-menu='neu']").count()) {
        await tv.locator("[data-act-menu='neu']").focus();
        await tv.keyboard.press("Enter");
      }
      await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
      await schlaf(500);
      code = ((await tv.locator("[data-act-lobby-code-value]").textContent()) || "").trim();
      const src = await tv.locator("[data-act-lobby-qr]").getAttribute("src");
      const qrText = decodeURIComponent((src.split("text=")[1] ?? "").split("&")[0] ?? "");
      // Klassik mit drei Teams: wie in Schritt 3/4 (offene Runden, Jury).
      await tv.locator("[data-act-mode='klassik']").focus();
      await tv.keyboard.press("Enter");
      await tv.waitForFunction(() => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik", null, { timeout: 8000 });
      await schlaf(300);

      const beitreten = async (name, teamId) => {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "de-DE", isMobile: true, hasTouch: true, deviceScaleFactor: 1, reducedMotion: "reduce", ...(name === "Nico" ? { storageState: kit.states.AUTH_STATE } : {}) });
        ctxs.push(ctx);
        await ctx.addInitScript((n) => {
          try {
            localStorage.setItem("hausboard_guest_name", n);
          } catch {}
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
            await schlaf(600);
          }
        }
        const team = page.locator(`[data-act-team-option="${teamId}"]`);
        if (await team.count()) {
          await team.scrollIntoViewIfNeeded();
          await team.tap();
          await schlaf(200);
        }
        return page;
      };
      const anna = await beitreten("Nico", "t1");
      const ben = await beitreten("Ben", "t2");
      const clara = await beitreten("Clara", "t3");

      const messeHandy = async (stelle, page, kennung) => {
        const ms = [];
        for (const [w, h] of GROESSEN) {
          await page.setViewportSize({ width: w, height: h });
          await schlaf(220);
          const m = await page.evaluate(MESSEN);
          await page.screenshot({ path: path.join(OUT, `activity-${slug(stelle)}-${kennung}-${w}x${h}.png`) });
          ms.push({ groesse: `${w}x${h}`, ...m });
          report.activity[`${stelle} ${kennung} ${w}x${h}`] = m;
        }
        await page.setViewportSize({ width: 390, height: 844 });
        await schlaf(200);
        const fehler = ms.flatMap((m) => {
          const out = [];
          if (m.scroll[0] > Number(m.groesse.split("x")[0]) || m.scroll[1] > Number(m.groesse.split("x")[1])) out.push(`${m.groesse}: Scroll ${m.scroll.join("×")}`);
          if (m.minFont < 16 || m.klein.length) out.push(`${m.groesse}: Text ${m.minFont} ${JSON.stringify(m.klein.slice(0, 2))}`);
          if (m.minZiel !== null && m.minZiel < 44) out.push(`${m.groesse}: Ziel ${m.minZiel} ${JSON.stringify(m.zieleKlein.slice(0, 2))}`);
          if (m.overlap.length) out.push(`${m.groesse}: Überlappung ${JSON.stringify(m.overlap.slice(0, 2))}`);
          return out;
        });
        check(
          `Activity ${stelle} (${kennung}): alle vier Größen ohne Scroll, Text ≥ 16 px, Ziele ≥ 44 px, keine Überlappung.`,
          fehler.length === 0,
          { probleme: fehler, werte: ms.map((m) => ({ g: m.groesse, minFont: m.minFont, minZiel: m.minZiel, overlap: m.overlap.length, scroll: m.scroll })) },
        );
      };

      // Lobby: Figur/Farbe wählen.
      await messeHandy("lobby-wahl", anna, "anna");
      for (const [page, figur, farbe] of [
        [anna, "feder", "messing"],
        [ben, "laterne", "moos"],
        [clara, "flamme", "rost"],
      ]) {
        const fig = page.locator(`[data-act-figur-option="${figur}"]`);
        if (await fig.count()) await fig.click();
        const farbeBtn = page.locator(`[data-act-farbe-option="${farbe}"]`);
        if (await farbeBtn.count()) await farbeBtn.click();
        await page.locator("[data-act-figur-fertig]").click();
        await page.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 }).catch(() => {});
      }
      await messeHandy("lobby-fertig", anna, "anna");

      await tv.waitForFunction(
        (c) => {
          const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
          return rows.length === 3 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
        },
        code,
        { timeout: 15000 },
      ).catch(() => {});
      await schlaf(600);
      await tv.waitForFunction(() => {
        const btn = document.querySelector("[data-act-lobby-start]");
        return btn && !btn.disabled;
      }, null, { timeout: 15000 });
      await tv.locator("[data-act-lobby-start]").focus();
      await tv.keyboard.press("Enter");
      await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
      await schlaf(500);
      const startStep = await tv.locator("[data-act-tv-step]").first().getAttribute("data-act-tv-step").catch(() => "");
      // Falls der erste Zug mit einer Risiko-Wahl beginnt, wählt Nico 5 Punkte.
      if (startStep === "risiko" && (await anna.locator("[data-act-risiko='5']").count())) {
        await anna.locator("[data-act-risiko='5']").click();
      }
      await anna.waitForSelector("[data-act-karte]", { timeout: 12000 });
      await schlaf(250);

      // Spielkarte: verdeckt und Begriff zeigen, Warten am zweiten Handy.
      await messeHandy("spiel-karte-verdeckt", anna, "anna");
      await messeHandy("spiel-warten", ben, "ben");
      await anna.locator("[data-act-term-zeigen]").click();
      await anna.waitForSelector("[data-act-term]", { timeout: 5000 });
      await messeHandy("spiel-begriff", anna, "anna");

      // Offene Runde: Clara buzzert, Nico entscheidet Richtig → Auflösung am Handy.
      await clara.locator("[data-act-buzzer]").click();
      await anna.waitForSelector("[data-act-buzzer-richtig]", { timeout: 6000 });
      await anna.locator("[data-act-buzzer-richtig]").click();
      await tv.waitForSelector("[data-act-tv-step='aufloesung']", { timeout: 5000 });
      await ben.waitForSelector("[data-act-aufloesung-term]", { timeout: 3000 });
      // Die Auflösung dauert rund 2,4 s: vier Größen in einem Zug ohne Wartezeit.
      const aufloMs = [];
      for (const [w, h] of GROESSEN) {
        await ben.setViewportSize({ width: w, height: h });
        await schlaf(80);
        const m = await ben.evaluate(MESSEN);
        await ben.screenshot({ path: path.join(OUT, `activity-spiel-aufloesung-ben-${w}x${h}.png`) });
        aufloMs.push({ groesse: `${w}x${h}`, ...m });
        report.activity[`spiel-aufloesung ben ${w}x${h}`] = m;
      }
      await ben.setViewportSize({ width: 390, height: 844 });
      const aufloFehler = aufloMs.flatMap((m) => {
        const out = [];
        const [w, h] = m.groesse.split("x").map(Number);
        if (m.scroll[0] > w || m.scroll[1] > h) out.push(`${m.groesse}: Scroll ${m.scroll.join("×")}`);
        if (m.minFont < 16 || m.klein.length) out.push(`${m.groesse}: Text ${m.minFont}`);
        if (m.minZiel !== null && m.minZiel < 44) out.push(`${m.groesse}: Ziel ${m.minZiel}`);
        if (m.overlap.length) out.push(`${m.groesse}: Überlappung ${JSON.stringify(m.overlap.slice(0, 2))}`);
        return out;
      });
      check(
        "Activity spiel-aufloesung (ben): alle vier Größen ohne Scroll, Text ≥ 16 px, Ziele ≥ 44 px, keine Überlappung.",
        aufloFehler.length === 0,
        { probleme: aufloFehler, werte: aufloMs.map((m) => ({ g: m.groesse, minFont: m.minFont, minZiel: m.minZiel, overlap: m.overlap.length, scroll: m.scroll })) },
      );

      await tv.waitForFunction(() => document.querySelector("[data-act-tv-step='risiko'], [data-act-tv-step='karte']"), null, { timeout: 8000 });
      await schlaf(300);

      // Nächster Zug: Ben (Feld 26) wählt Risiko 5 → normale Karte → Jury.
      await ben.waitForSelector("[data-act-risiko='5']", { timeout: 8000 });
      await ben.locator("[data-act-risiko='5']").click();
      await ben.waitForSelector("[data-act-term-zeigen]", { timeout: 6000 });
      await ben.locator("[data-act-term-zeigen]").click();
      await ben.waitForSelector("[data-act-term]", { timeout: 5000 });
      await messeHandy("spiel-begriff-ben", ben, "ben");
      await ben.locator("[data-act-erraten]").click();
      await tv.waitForSelector("[data-act-tv-jury]", { timeout: 6000 });
      await anna.waitForSelector("[data-act-jury-ok]", { timeout: 6000 });
      await clara.waitForSelector("[data-act-jury-ok]", { timeout: 6000 });
      await messeHandy("jury-stimme", anna, "anna");
      await messeHandy("jury-warten", ben, "ben");

      // TV löst auf: Auflösung noch einmal für die Jury-Runde.
      await tv.locator("[data-act-tv-jury-override-ok]").click();
      await tv.waitForSelector("[data-act-tv-step='aufloesung']", { timeout: 5000 });
      await anna.waitForSelector("[data-act-aufloesung-term]", { timeout: 3000 });
      const juryAuflo = await anna.evaluate(MESSEN);
      await anna.screenshot({ path: path.join(OUT, "activity-jury-aufloesung-anna-390x844.png") });
      check(
        "Activity jury-aufloesung (anna 390×844): ohne Scroll, Text ≥ 16 px, Ziele ≥ 44 px, keine Überlappung.",
        juryAuflo.scroll[0] <= 390 && juryAuflo.scroll[1] <= 844 && juryAuflo.minFont >= 16 && (juryAuflo.minZiel === null || juryAuflo.minZiel >= 44) && juryAuflo.overlap.length === 0,
        { minFont: juryAuflo.minFont, minZiel: juryAuflo.minZiel, overlap: juryAuflo.overlap, scroll: juryAuflo.scroll },
      );
      await closeRound();
    } catch (error) {
      await closeRound();
      check("Activity-Handyseiten: der Lauf geht ohne Fehler durch.", false, String(error?.stack ?? error).slice(0, 700));
    } finally {
      for (const c of ctxs) await c.close().catch(() => {});
    }
  }
  check("Keine Seitenfehler auf den Handy-Seiten.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
  fs.writeFileSync(path.join("tmp", "handy-responsive-welle4.json"), JSON.stringify({ results, failures, report }, null, 2));
} catch (error) {
  check("Welle 4: der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
const okCount = results.filter((r) => r.ok).length;
console.log(JSON.stringify({ checks: results.length, ok: okCount, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
