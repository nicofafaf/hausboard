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
 * /bereich/spiele, /muell, /woche, /einstellungen, /mehr, /familieparty,
 * /essen und die Activity-Lobby (/activity/<code> nach Beitritt über
 * /verbinden). Dazu die Activity-Spielansicht einer laufenden Runde (Wurf,
 * Warten, Begriff, Wertung) bei beiden Größen – mit zwei Handys über die
 * TV-Lobby gestartet.
 *
 * Zusätzlich: Auf den Activity-Handyseiten (Lobby, Spielansicht, Wertung)
 * bei 390×844 Text unter 16 px und Ziele unter 44 px melden. Und als fester
 * Bestandteil dieselbe Randmessung auf Desktop 1440×900 (ohne isMobile),
 * dort mit /haus als dreizehnter Seite (nur Desktop).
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
// Fester Bestandteil: die zwei Handy-Größen und Desktop 1440×900 (ohne
// isMobile/hasTouch). HANDY_RAND_GROESSEN überschreibt die Liste nur für
// Einzelmessungen.
const GROESSEN = (process.env.HANDY_RAND_GROESSEN ?? "390x844,430x932,1440x900")
  .split(",")
  .map((s) => s.trim().split("x").map(Number))
  .filter(([w, h]) => w > 0 && h > 0);
// Die Activity-Spielansicht ist eine Handy-Ansicht: dort nur die Handy-Größen.
const HANDY_GROESSEN = GROESSEN.filter(([w]) => w < 1024);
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
  { label: "Essen", pfad: "/essen", art: "auth" },
  { label: "Activity-Lobby", pfad: "", art: "activity" },
  // /haus ist die Bühne für den großen Bildschirm und wird bei 1440×900
  // dauerhaft mitgemessen; am Handy hat sie ihr eigenes Layout (nicht Teil
  // der 12 Handy-Seiten aus Nachtrag 2/3).
  { label: "Haus", pfad: "/haus", art: "auth", nurDesktop: true },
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
    // Zugeklappte <details> (z. B. „Team“ am Activity-Handy): Der Inhalt hat
    // in Chromium trotzdem Maße, wird aber nicht gemalt – nicht mitmessen.
    const d = el.closest("details");
    if (d && !d.open && !el.closest("summary")) return false;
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

/** Handy-Schrift und -Ziele: Text ≥ 16 px, Ziele ≥ 44 px (Activity-Seiten). */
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
  const schrift = [];
  let spielBericht = {};
  const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const pageerrorsAll = [];
  const watch = (page, name) => {
    page.on("pageerror", (e) => pageerrorsAll.push(`${name}: ${String(e).slice(0, 120)}`));
  };

  for (const [w, h] of GROESSEN) {
    const seiten = {};
    let treffer = 0;
    let scrollFehler = 0;
    // Ab 1024 px ist es ein Rechner-Fenster: kein Handy-Layout, kein Touch.
    const mobil = w < 1024;
    const seitenDerGroesse = SEITEN.filter((s) => !s.nurDesktop || !mobil);
    for (const seite of seitenDerGroesse) {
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
          await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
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
          ctx = await browser.newContext({ viewport: { width: w, height: h }, storageState: AUTH_STATE, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE", isMobile: mobil, hasTouch: mobil });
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
          if (w === 390) schrift.push({ stelle: "Activity-Lobby 390x844", ...(await page.evaluate(MESSEN_SCHRIFT)) });
        } else {
          ctx = await browser.newContext({
            viewport: { width: w, height: h },
            ...(seite.art === "auth" ? { storageState: AUTH_STATE } : {}),
            reducedMotion: "reduce",
            deviceScaleFactor: 1,
            locale: "de-DE",
            isMobile: mobil,
            hasTouch: mobil,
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
      `Wenn ich die ${seitenDerGroesse.length} Seiten bei ${w}×${h} öffne, und ich sichtbaren Text und Knöpfe gegen die Bildkante messe, dann berührt nichts den Rand (${RAND} px) und nichts scrollt waagerecht.`,
      treffer === 0 && scrollFehler === 0,
      {
        seiten: seitenDerGroesse.length,
        seitenMitTreffer: Object.keys(seiten).length,
        treffer,
        querscroll: scrollFehler,
        probleme: Object.fromEntries(Object.entries(seiten).map(([k, v]) => [k, { anzahl: v.anzahl, quer: v.quer, beispiele: v.treffer.slice(0, 4) }])),
      },
    );
  }
  // ------------------- Activity-Spielansicht (laufende Runde) ----------------
  {
    let extra = null;
    let ctxA = null;
    let ctxB = null;
    let rundeSchliessen = null;
    try {
      extra = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: TV_STATE, reducedMotion: "reduce", locale: "de-DE" });
      const tv = await extra.newPage();
      watch(tv, "TV Activity");
      await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await tv.waitForSelector("[data-act-menu='neu'], [data-act-tv-phase='lobby']", { timeout: 25000 });
      await tv.waitForTimeout(800);
      if (await tv.locator("[data-act-menu='neu']").count()) {
        await tv.locator("[data-act-menu='neu']").focus();
        await tv.keyboard.press("Enter");
      }
      await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
      const code = await tv.evaluate(() => (document.querySelector("[data-act-lobby-code-value]")?.textContent || document.querySelector("[data-act-tv-code]")?.textContent || "").replace(/\D/g, "").slice(0, 4));
      // Runde schließen (derselbe Aufruf wie „Lobby schließen“ am TV) – auch
      // wenn die Messung abbricht, damit keine laufende Partie liegen bleibt.
      rundeSchliessen = () =>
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
      ctxB = await mach(null, "Oma");
      const a = await ctxA.newPage();
      const b = await ctxB.newPage();
      watch(a, "Handy Activity A");
      watch(b, "Handy Activity B");
      await a.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await a.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
      await a.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      await b.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      for (let i = 0; i < 40; i++) {
        if (b.url().includes("/activity/")) break;
        if (await b.locator("[data-verbinden-name-input]").isVisible().catch(() => false)) {
          await b.locator("[data-verbinden-name-input]").fill("Oma");
          await b.locator("[data-verbinden-name-submit]").click();
        }
        await schlaf(400);
      }
      await b.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
      const waehle = async (phone, figur, farbe) => {
        await phone.locator(`[data-act-figur-option="${figur}"]`).click();
        await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
        await phone.locator("[data-act-figur-fertig]").click();
        await phone.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
      };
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
      await tv.locator("[data-act-lobby-start]").click();
      await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
      await a.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 20000 });
      const stand = {};
      const miss = async (titel, phone, kennung) => {
        for (const [w, h] of HANDY_GROESSEN) {
          await phone.setViewportSize({ width: w, height: h });
          await schlaf(450);
          const m = await phone.evaluate(MESSEN, RAND);
          const s = await phone.evaluate(MESSEN_SCHRIFT);
          stand[`${titel} ${w}x${h}`] = { treffer: m.treffer, quer: m.scroll.sw - m.scroll.w };
          if (w === 390) schrift.push({ stelle: `Activity-Spiel ${titel} 390x844`, ...s });
          await phone.screenshot({ path: path.join(OUT, `handy-rand-activity-spiel-${slug(titel)}-${kennung}-${w}x${h}.png`) }).catch(() => {});
        }
        await phone.setViewportSize({ width: 390, height: 844 });
        await schlaf(300);
      };
      await miss("wurf", a, "a");
      await miss("wartet", b, "b");
      await a.locator("[data-act-wurf]").click();
      await a.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 15000 });
      await a.locator("[data-act-term-zeigen]").click();
      await a.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 });
      await miss("begriff", a, "a");
      await miss("wartet-karte", b, "b");
      await a.locator("[data-act-fertig]").click();
      await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 15000 });
      await a.locator("[data-act-step='wertung']").waitFor({ state: "visible", timeout: 8000 }).catch(() => {});
      await schlaf(300);
      await miss("wertung", a, "a");
      await miss("wertung", b, "b");
      // Aufräumen: Runde schließen (derselbe Aufruf wie „Lobby schließen“ am
      // TV, aber direkt über die API – der Knopf liegt in der Wertung unter
      // der Wertungsfläche), damit die nächste Prüfung am selben Server wieder
      // das frische Menü statt der laufenden Partie sieht.
      const geschlossen = await rundeSchliessen();
      await tv.goto(`${BASE}/tv/activity?brett=1`, { waitUntil: "domcontentloaded" }).catch(() => {});
      await tv.waitForSelector("[data-act-menu='neu']", { timeout: 15000 }).catch(() => {});
      check(
        "Wenn die Activity-Runde am Handy gemessen ist, dann wird sie geschlossen und das TV-Menü steht wieder (frische Lobby für die nächste Prüfung).",
        geschlossen && (await sichtbar(tv, "[data-act-menu='neu']")),
        { geschlossen },
      );
      let treffer = 0;
      let querN = 0;
      const probleme = {};
      for (const [k, v] of Object.entries(stand)) {
        treffer += v.treffer.length;
        if (v.quer > 1) querN += 1;
        if (v.treffer.length || v.quer > 1) probleme[k] = { anzahl: v.treffer.length, quer: v.quer, treffer: v.treffer.slice(0, 5) };
      }
      spielBericht = probleme;
      check(
        `Wenn die Activity-Runde am Handy läuft (Wurf, Warten, Begriff, Wertung), und ich bei 390×844 und 430×932 Text und Knöpfe gegen die Bildkante messe, dann berührt nichts den Rand (${RAND} px) und nichts scrollt waagerecht.`,
        treffer === 0 && querN === 0,
        { gemessen: Object.keys(stand).length, treffer, querscroll: querN, probleme },
      );
    } catch (error) {
      check("Wenn die Activity-Runde am Handy läuft, dann läuft die Messung ohne Fehler durch.", false, String(error?.stack ?? error).slice(0, 500));
      if (rundeSchliessen) await rundeSchliessen();
    } finally {
      await ctxA?.close().catch(() => {});
      await ctxB?.close().catch(() => {});
      await extra?.close().catch(() => {});
    }
  }
  {
    const zuKlein = schrift.flatMap((x) => x.texte.map((t) => ({ stelle: x.stelle, ...t })));
    const zieleKlein = schrift.flatMap((x) => x.ziele.map((t) => ({ stelle: x.stelle, ...t })));
    check(
      "Wenn ich die Activity-Seiten am Handy bei 390×844 öffne (Lobby, Spielansicht, Wertung), dann ist Text mindestens 16 px und jedes Ziel mindestens 44 px groß.",
      zuKlein.length === 0 && zieleKlein.length === 0,
      { stellen: schrift.map((x) => x.stelle), textZuKlein: zuKlein.slice(0, 10), textZuKleinN: zuKlein.length, zieleZuKlein: zieleKlein.slice(0, 10), zieleZuKleinN: zieleKlein.length },
    );
  }
  check("Wenn ich die Handy-Seiten öffne, dann gibt es keine Seitenfehler.", pageerrorsAll.length === 0, { pageerrors: pageerrorsAll.slice(0, 4) });
  fs.writeFileSync(path.join("tmp", "handy-rand-check.json"), JSON.stringify({ results, failures, bericht, spielBericht, schrift }, null, 2));
} catch (error) {
  check("Wenn ich die Handy-Seiten öffne, dann läuft die Randmessung ohne Fehler durch.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
const okCount = results.filter((r) => r.ok).length;
console.log(JSON.stringify({ checks: results.length, ok: okCount, failed: results.length - okCount }));
process.exit(failures.length ? 1 : 0);
