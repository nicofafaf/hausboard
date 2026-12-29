#!/usr/bin/env node
/**
 * Handy-Rand-Check: An keiner Handy-Seite dürfen sichtbarer Text oder Knöpfe
 * näher als 24 px an die Bildkante kommen oder darüber hinausragen, und
 * nichts darf waagerecht scrollen.
 *
 * Szene: „Wenn ich die Handy-Seiten bei 390×844 öffne, und ich sichtbaren Text
 * und Knöpfe gegen die Bildkante messe, dann berührt nichts den Rand und
 * nichts scrollt waagerecht.“ Dasselbe bei 430×932.
 *
 * Seiten: /, /fernbedienung, /fernbedienung/steuern (gekoppelt), /verbinden,
 * /bereich/spiele, /muell, /woche, /einstellungen, /mehr, /familieparty und
 * die Activity-Lobby (/activity/<code> nach Beitritt über /verbinden).
 *
 * Bewusst ausgenommen: die angeschnittene Nachbarkarte der Spiele-Hub-Leiste
 * ([data-bp-card]:not(.is-active)) – der gewollte Anschnitt ist seit Runde
 * „ruhe2“ so festgelegt; die aktive Karte wird geprüft.
 *
 * Aufruf: node scripts/handy-rand-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { pairRemote } from "./lib/tv-remote-pair.mjs";

const OUT = path.join("screenshots", "handy-rand");
fs.mkdirSync(OUT, { recursive: true });
const RAND = 24;
const GROESSEN = [
  [390, 844],
  [430, 932],
];
const SEITEN = [
  { label: "Startseite", pfad: "/", art: "auth" },
  { label: "Fernbedienung", pfad: "/fernbedienung", art: "auth" },
  { label: "Fernbedienung steuern", pfad: "/fernbedienung/steuern", art: "pair" },
  { label: "Verbinden", pfad: "/verbinden", art: "guest" },
  { label: "Spiele-Hub", pfad: "/bereich/spiele", art: "auth" },
  { label: "Müll", pfad: "/muell", art: "auth" },
  { label: "Woche", pfad: "/woche", art: "auth" },
  { label: "Einstellungen", pfad: "/einstellungen", art: "auth" },
  { label: "Mehr", pfad: "/mehr", art: "auth" },
  { label: "FamilieParty", pfad: "/familieparty", art: "auth" },
  { label: "Activity-Lobby", pfad: "", art: "activity" },
];

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1000)}`}`);
}

const MESSEN = (rand) => {
  const W = innerWidth;
  const H = innerHeight;
  const AUSNAHME = "[data-bp-card]:not(.is-active)";
  // Der untere Bildrand ist bei senkrecht scrollbaren Seiten die Falz, kein
  // Rand: dort darf Inhalt angeschnitten sein, solange weiter unten noch
  // scrollbarer Inhalt folgt. Sobald das Ende erreicht ist (oder die Seite
  // gar nicht scrollt), zählt die Unterkante als Rand.
  const clipOf = (el) => {
    let clip = { l: 0, t: 0, r: W, b: H };
    let weiterUnten = false;
    const se = document.scrollingElement;
    if (se && se.scrollHeight - se.clientHeight - se.scrollTop > 1) weiterUnten = true;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (/(hidden|clip|auto|scroll)/.test(`${cs.overflowX} ${cs.overflowY}`)) {
        const b = n.getBoundingClientRect();
        clip = { l: Math.max(clip.l, b.left), t: Math.max(clip.t, b.top), r: Math.min(clip.r, b.right), b: Math.min(clip.b, b.bottom) };
      }
      if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight - n.clientHeight - n.scrollTop > 1) weiterUnten = true;
    }
    return { clip, weiterUnten };
  };
  const sichtbar = (el) => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.05) return false;
    }
    return true;
  };
  const treffer = [];
  const pruefen = (r, clip, eintrag, weiterUnten) => {
    if (r.width < 1 || r.height < 1) return;
    const l = Math.max(r.left, clip.l);
    const t = Math.max(r.top, clip.t);
    const rr = Math.min(r.right, clip.r);
    const bb = Math.min(r.bottom, clip.b);
    if (rr - l < 1.5 || bb - t < 1.5) return;
    const kanten = { links: l, oben: t, rechts: W - rr, unten: H - bb };
    let kante = "links";
    for (const k of Object.keys(kanten)) if (kanten[k] < kanten[kante]) kante = k;
    const abstand = +kanten[kante].toFixed(1);
    if (abstand >= rand) return;
    if (kante === "unten" && weiterUnten) return;
    treffer.push({ ...eintrag, kante, abstand, l: +l.toFixed(1), t: +t.toFixed(1), r: +rr.toFixed(1), b: +bb.toFixed(1) });
  };
  const skipSel = "script,style,noscript,template,.tvbar";
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || el.closest(skipSel) || el.closest(AUSNAHME) || !sichtbar(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const { clip, weiterUnten } = clipOf(el);
    for (const r of range.getClientRects()) pruefen(r, clip, { text: text.slice(0, 40), art: "text", cls: String(el.className || el.tagName).slice(0, 40) }, weiterUnten);
  }
  for (const el of document.querySelectorAll("a[href], button, input:not([type='hidden']), select, textarea, [role='button'], [role='link'], [role='tab']")) {
    if (el.closest(skipSel) || el.closest(AUSNAHME) || !sichtbar(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const { clip, weiterUnten } = clipOf(el);
    pruefen(r, clip, {
      text: (el.textContent || el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 40),
      art: "knopf",
      cls: String(el.className || el.tagName).slice(0, 40),
    }, weiterUnten);
  }
  return {
    treffer,
    scroll: { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, w: W, h: H, bsw: document.body.scrollWidth },
    pfad: location.pathname,
  };
};

const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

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
  const bericht = {};
  const pageerrorsAll = [];
  const watch = (page, name) => {
    page.on("pageerror", (e) => pageerrorsAll.push(`${name}: ${String(e).slice(0, 120)}`));
  };

  for (const [w, h] of GROESSEN) {
    const seiten = {};
    let treffer = 0;
    let scrollFehler = 0;
    for (const seite of SEITEN) {
      let ctx = null;
      let extra = null;
      try {
        let page;
        if (seite.art === "pair") {
          extra = await pairRemote(browser, BASE, { adminState: AUTH_STATE, tvState: TV_STATE });
          await extra.phone.setViewportSize({ width: w, height: h });
          page = extra.phone;
          // Die Fernbedienung zeigt den Steuerbildschirm; kurz warten bis er steht.
          await page.waitForSelector("[data-tvrc]", { timeout: 15000 }).catch(() => {});
          await schlaf(700);
        } else if (seite.art === "activity") {
          // TV öffnet eine Activity-Lobby, das Handy tritt über /verbinden bei.
          extra = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: TV_STATE, reducedMotion: "reduce", locale: "de-DE" });
          const tv = await extra.newPage();
          await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
          // Beim zweiten Durchlauf (430×932) kann die Lobby des TVs noch offen
          // sein; dann fehlt das Menü und der Code steht direkt in der Lobby.
          await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby'], [data-act-lobby-code-value]", { timeout: 25000 });
          await tv.waitForTimeout(900);
          if (await tv.locator("[data-act-menu='neu']").count()) {
            await tv.locator("[data-act-menu='neu']").focus();
            await tv.keyboard.press("Enter");
            await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 }).catch(() => {});
            await tv.waitForTimeout(700);
          }
          const code = await tv.evaluate(() => (document.querySelector("[data-act-lobby-code-value]")?.textContent || document.querySelector("[data-act-tv-code]")?.textContent || "").replace(/\D/g, "").slice(0, 4));
          ctx = await browser.newContext({ viewport: { width: w, height: h }, storageState: AUTH_STATE, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE", isMobile: true, hasTouch: true });
          await ctx.addInitScript(() => {
            try {
              window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
            } catch {}
          });
          page = await ctx.newPage();
          watch(page, `Handy ${seite.label}`);
          await page.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
          await page.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 }).catch(() => {});
          await page.waitForSelector("[data-act-brett-open], [data-act-figur], .act-lobby, [data-act-lobby-status]", { timeout: 15000 }).catch(() => {});
          await schlaf(1500);
        } else {
          ctx = await browser.newContext({
            viewport: { width: w, height: h },
            ...(seite.art === "auth" ? { storageState: AUTH_STATE } : {}),
            reducedMotion: "reduce",
            deviceScaleFactor: 1,
            locale: "de-DE",
            isMobile: true,
            hasTouch: true,
          });
          await ctx.addInitScript(() => {
            try {
              window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
            } catch {}
          });
          page = await ctx.newPage();
          watch(page, `Handy ${seite.label}`);
          await page.goto(`${BASE}${seite.pfad}`, { waitUntil: "domcontentloaded", timeout: 30000 });
          await page.waitForLoadState("load", { timeout: 15000 }).catch(() => {});
          await schlaf(1100);
        }
        const m = await page.evaluate(MESSEN, RAND);
        treffer += m.treffer.length;
        const quer = m.scroll.sw - m.scroll.w;
        if (quer > 1) scrollFehler += 1;
        if (m.treffer.length || quer > 1) {
          seiten[seite.label] = {
            pfad: m.pfad,
            anzahl: m.treffer.length,
            quer,
            treffer: m.treffer.slice(0, 40),
          };
        }
        await page.screenshot({ path: path.join(OUT, `handy-rand-${seite.label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${w}x${h}.png`) }).catch(() => {});
      } finally {
        await extra?.phoneCtx?.close().catch(() => {});
        await extra?.tvCtx?.close().catch(() => {});
        await extra?.close?.().catch(() => {});
        await ctx?.close().catch(() => {});
      }
    }
    bericht[`${w}x${h}`] = seiten;
    check(
      `Wenn ich die ${SEITEN.length} Handy-Seiten bei ${w}×${h} öffne, und ich sichtbaren Text und Knöpfe gegen die Bildkante messe, dann berührt nichts den Rand (${RAND} px) und nichts scrollt waagerecht.`,
      treffer === 0 && scrollFehler === 0,
      {
        seiten: SEITEN.length,
        seitenMitTreffer: Object.keys(seiten).length,
        treffer,
        querscroll: scrollFehler,
        probleme: Object.fromEntries(Object.entries(seiten).map(([k, v]) => [k, { anzahl: v.anzahl, quer: v.quer, beispiele: v.treffer.slice(0, 4) }])),
      },
    );
  }
  check("Wenn ich die Handy-Seiten öffne, dann gibt es keine Seitenfehler.", pageerrorsAll.length === 0, { pageerrors: pageerrorsAll.slice(0, 4) });
  fs.writeFileSync(path.join("tmp", "handy-rand-check.json"), JSON.stringify({ results, failures, bericht }, null, 2));
} catch (error) {
  check("Wenn ich die Handy-Seiten öffne, dann läuft die Randmessung ohne Fehler durch.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
const okCount = results.filter((r) => r.ok).length;
console.log(JSON.stringify({ checks: results.length, ok: okCount, failed: results.length - okCount }));
process.exit(failures.length ? 1 : 0);
