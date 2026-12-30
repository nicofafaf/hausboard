#!/usr/bin/env node
/**
 * KOPFGELD am Handy (und am TV): Eine volle Prüfung mit festem Seed.
 *
 * Drei Runden Blitz 20 in der Trink-Edition mit zwei Handys (Nico angemeldet,
 * Gast „Oma“), gespielt über die echten Knöpfe am Handy:
 *   - Würfeln, Arena-Ziel, Bank (SICHER, HOCH, ALL-IN), Sabotagekarte + Ziel,
 *     Konter (Schild/Spiegel) und alle fünf Duelle (Lichtschlag, Tresor-Zahl,
 *     Herzschlag-Stopp, Hohe Kante, Kategorie-Blitz),
 *   - „Karten halten“ (eigene Hand und Mission), Finale, „Nochmal“.
 * Gemessen wird in jedem Zustand:
 *   - Handy 390×844: Text ≥ 16 px, Ziele ≥ 44 px, nichts abgeschnitten oder
 *     überlaufen, keine Überdeckung, kein Scrollen.
 *   - TV 1280×720 und 1920×1080: Text ≥ 28 px, Ziele ≥ 56 px, nichts unter
 *     der TV-Leiste, nichts überdeckt sich, kein Scrollen; dazu die Bildrate
 *     (rAF, Median) in einem laufenden Zug bei beiden Größen.
 *   - Server bleibt autoritativ: die TV-Sicht trägt keine Hände/Missionen,
 *     die fremde Handy-Sicht nicht die Mission des anderen Handys.
 *
 * Seed 10641 ist fest: Damit erscheinen in drei Runden alle fünf Duelle, alle
 * drei Bankstufen (ALL-IN mit Chips-Polster), Tausch und eine Konterkarte.
 * Der Server bekommt ihn über KOPFGELD_SEED (nur Prüfserver, nie im Betrieb).
 * Bei der Bank gilt eine gierige Regel: zuerst die noch fehlende höchste
 * bezahlbare Stufe (ALL-IN, sonst HOCH, sonst SICHER).
 *
 * Aufruf: node scripts/kopfgeld-handy-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

if (!process.env.KOPFGELD_SEED) process.env.KOPFGELD_SEED = "10641";

const SEED = process.env.KOPFGELD_SEED;
const OUT = path.join("screenshots", "kopfgeld-handy");
fs.mkdirSync(OUT, { recursive: true });
const BAR = 76;
const RAND = 24;
const GROESSEN = [
  [1280, 720],
  [1920, 1080],
];
const ZIEL_RUNDEN = 3;
const MAX_MS = 14 * 60 * 1000;
const BANK_STUFEN = ["SICHER", "HOCH", "ALL_IN"];
const BANK_EINSATZ = { SICHER: 1, HOCH: 2, ALL_IN: 3 };

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 1400)}`}`);
}

/** Kategorien und erlaubte Wörter aus dem Spielinhalt (nur für die Prüfung). */
function ladeKategorien() {
  const quelle = fs.readFileSync(path.join("lib", "kopfgeld", "content.ts"), "utf8");
  const karte = new Map();
  for (const m of quelle.matchAll(/\{ id: "k\d+", kategorie: "([^"]+)", buchstabe: "([^"]+)", antworten: \[([^\]]*)\] \}/g)) {
    const antworten = [...m[3].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
    karte.set(`${m[1]}|${m[2]}`, antworten);
  }
  return karte;
}
const KATEGORIEN = ladeKategorien();

const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 72);
const schlaf = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Handy-Messung: Text ≥ 16 px, Ziele ≥ 44 px, nichts abgeschnitten, kein
 * Überlauf in den engen Bereichen, keine Überdeckung von Zielen, kein Scrollen,
 * und nichts unter der festen „Verbunden“-Leiste (ConnectBoundBar).
 * Ist der Vault („Karten halten“) offen, wird nur er gemessen.
 */
const MESSEN_HANDY = () => {
  const W = innerWidth;
  const H = innerHeight;
  const vault = document.querySelector(".kfhand__vault");
  const scope = vault ?? document.body;
  const skipSel = "script,style,noscript,template";
  const vis = (el) => {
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
  const sicht = (r, c) => {
    const l = Math.max(r.left, c.l);
    const t = Math.max(r.top, c.t);
    const rr = Math.min(r.right, c.r);
    const bb = Math.min(r.bottom, c.b);
    return { l, t, r: rr, b: bb, w: rr - l, h: bb - t };
  };
  const textZuKlein = [];
  const textAbgeschnitten = [];
  let texte = 0;
  const tw = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const node = tw.currentNode;
    const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || el.closest(skipSel) || !vis(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const c = clipOf(el);
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
    const sichtbar = rects.map((r) => sicht(r, c)).filter((s) => s.w >= 1 && s.h >= 1);
    if (!sichtbar.length) continue;
    texte += 1;
    const cls = String(el.className || el.tagName).slice(0, 44);
    if (fs < 15.5) textZuKlein.push({ txt: txt.slice(0, 36), fs: +fs.toFixed(1), cls });
    // Abgeschnitten: ein sichtbarer Teil ist deutlich schmaler/niedriger als der Text.
    // Ausnahme: gewollte Ellipse (text-overflow: ellipsis) in einzeiligen Statuszeilen.
    const ellipse = getComputedStyle(el).textOverflow === "ellipsis";
    for (let i = 0; i < rects.length; i += 1) {
      const s = sichtbar[i];
      if (!s) continue;
      if (!ellipse && (s.w < rects[i].width - 2 || s.h < rects[i].height - 2)) {
        textAbgeschnitten.push({ txt: txt.slice(0, 36), cls, voll: Math.round(rects[i].width), sicht: Math.round(s.w) });
      }
    }
  }
  const clip = clipOf(scope);
  // Feste Verbunden-Leiste unten: Text und Ziele müssen oberhalb bleiben.
  let barRect = null;
  let barEl = null;
  if (!vault) {
    const bar = document.querySelector(".connectbar");
    if (bar && vis(bar)) {
      const b = bar.getBoundingClientRect();
      if (b.height > 5 && b.width > 40) {
        barRect = b;
        barEl = bar;
      }
    }
  }
  const unterBar = [];
  const ueberBar = (s, art, txt) => {
    if (!barRect || !s) return;
    if (s.b > barRect.top - 1 && s.t < barRect.bottom - 1) {
      unterBar.push({ art, txt: String(txt).slice(0, 30), b: Math.round(s.b), barTop: Math.round(barRect.top) });
    }
  };
  const ziele = [];
  const zieleKlein = [];
  for (const el of scope.querySelectorAll("a[href], button, input:not([type='hidden']), select, textarea, summary, [role='button'], [role='link']")) {
    if (el.closest(skipSel) || !vis(el)) continue;
    if (barEl && barEl.contains(el)) continue;
    const r = el.getBoundingClientRect();
    const s = sicht(r, clip);
    if (s.w < 1 || s.h < 1) continue;
    const e = {
      cls: String(el.className || el.tagName).slice(0, 44),
      txt: (el.textContent || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30),
      w: Math.round(r.width),
      h: Math.round(r.height),
      s,
    };
    ziele.push(e);
    if (r.width < 43.5 || r.height < 43.5) zieleKlein.push({ ...e, s: undefined });
    ueberBar(s, "Ziel", e.txt);
  }
  const ueber = [];
  for (let i = 0; i < ziele.length; i += 1) {
    for (let j = i + 1; j < ziele.length; j += 1) {
      const a = ziele[i].s;
      const b = ziele[j].s;
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
      const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (w > 4 && h > 4) ueber.push({ a: `${ziele[i].cls}:${ziele[i].txt}`, b: `${ziele[j].cls}:${ziele[j].txt}`, w: Math.round(w), h: Math.round(h) });
    }
  }
  const ueberlauf = [];
  const bereiche = vault ? [".kfhand__vault"] : [".kfhand", ".kfhand__kopf", ".kfhand__mitte", ".kfhand__unten"];
  for (const sel of bereiche) {
    const el = document.querySelector(sel);
    if (!el) continue;
    if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) {
      ueberlauf.push({ sel, sh: el.scrollHeight, ch: el.clientHeight, sw: el.scrollWidth, cw: el.clientWidth });
    }
  }
  // Texte unter der Verbunden-Leiste: sichtbaren Textbereich gegen die Leiste prüfen.
  if (barRect) {
    const tw2 = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
    while (tw2.nextNode()) {
      const node = tw2.currentNode;
      const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
      if (!txt) continue;
      const el = node.parentElement;
      if (!el || el.closest(skipSel) || !vis(el)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const r of range.getClientRects()) {
        if (r.width < 1 || r.height < 1) continue;
        const s = sicht(r, clip);
        if (s.w < 1 || s.h < 1) continue;
        if (barEl && barEl.contains(el)) continue;
        ueberBar(s, "Text", txt);
      }
    }
  }
  const de = document.documentElement;
  return {
    texte,
    ziele: ziele.length,
    textZuKlein,
    textAbgeschnitten: textAbgeschnitten.slice(0, 10),
    textAbgeschnittenN: textAbgeschnitten.length,
    zieleKlein: zieleKlein.slice(0, 10),
    zieleKleinN: zieleKlein.length,
    unterBar: unterBar.slice(0, 8),
    unterBarN: unterBar.length,
    ueber: ueber.slice(0, 8),
    ueberN: ueber.length,
    ueberlauf,
    scroll: { sw: de.scrollWidth, sh: de.scrollHeight, w: W, h: H },
    vault: Boolean(vault),
  };
};

/** TV-Messung wie im Familien-Rundgang: Schrift ≥ 28 px, Ziele ≥ 56 px, Leiste frei, keine Überdeckung, kein Scrollen. */
const MESSEN_TV = () => {
  const W = innerWidth;
  const H = innerHeight;
  const AUS = ".tvbar";
  const barOben = (() => {
    const b = document.querySelector(AUS);
    if (!b) return false;
    const cs = getComputedStyle(b);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.1) return false;
    const r = b.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return false;
    const el = document.elementFromPoint(Math.min(W - 4, Math.max(4, r.left + r.width / 2)), r.top + Math.min(12, r.height / 2));
    return Boolean(el && (el === b || b.contains(el) || el.contains(b)));
  })();
  const vis = (el) => {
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
  const sicht = (r, c) => {
    const l = Math.max(r.left, c.l);
    const t = Math.max(r.top, c.t);
    const rr = Math.min(r.right, c.r);
    const bb = Math.min(r.bottom, c.b);
    return rr - l >= 1 && bb - t >= 1 ? { l, t, r: rr, b: bb } : null;
  };
  const zuKlein = [];
  const unterLeiste = [];
  let texte = 0;
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const node = tw.currentNode;
    const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || el.closest(`script,style,noscript,template,${AUS}`) || !vis(el)) continue;
    const fs = parseFloat(getComputedStyle(el).fontSize);
    const c = clipOf(el);
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()].map((r) => sicht(r, c)).filter(Boolean);
    if (!rects.length) continue;
    texte += 1;
    if (fs < 27.5) zuKlein.push({ txt: txt.slice(0, 36), fs: +fs.toFixed(1), cls: String(el.className || el.tagName).slice(0, 48) });
    for (const s of rects) if (s.t < 75.5) unterLeiste.push({ txt: txt.slice(0, 24), t: Math.round(s.t), cls: String(el.className || el.tagName).slice(0, 32) });
  }
  const ziele = [];
  const zieleKlein = [];
  for (const el of document.querySelectorAll("a[href], button, [role='button'], input:not([type='hidden']), select, summary")) {
    if (el.closest(AUS) || !vis(el)) continue;
    const r = el.getBoundingClientRect();
    const s = sicht(r, clipOf(el));
    if (!s) continue;
    const e = {
      cls: String(el.className || el.tagName).slice(0, 44),
      txt: (el.textContent || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 30),
      w: Math.round(r.width),
      h: Math.round(r.height),
    };
    ziele.push({ ...e, s });
    if (r.width < 55.5 || r.height < 55.5) zieleKlein.push(e);
    if (s.t < 75.5) unterLeiste.push({ txt: `Ziel:${e.txt}`, t: Math.round(s.t), cls: e.cls });
  }
  const ueber = [];
  for (let i = 0; i < ziele.length; i += 1) {
    for (let j = i + 1; j < ziele.length; j += 1) {
      const a = ziele[i].s;
      const b = ziele[j].s;
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
      const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (w > 4 && h > 4) ueber.push({ a: `${ziele[i].cls}:${ziele[i].txt}`, b: `${ziele[j].cls}:${ziele[j].txt}`, w: Math.round(w), h: Math.round(h) });
    }
  }
  if (!barOben) unterLeiste.length = 0;
  const de = document.documentElement;
  return {
    barOben,
    texte,
    ziele: ziele.length,
    textZuKlein: zuKlein.slice(0, 12),
    textZuKleinN: zuKlein.length,
    zieleZuKlein: zieleKlein.slice(0, 12),
    zieleZuKleinN: zieleKlein.length,
    unterLeiste: unterLeiste.slice(0, 8),
    unterLeisteN: unterLeiste.length,
    ueber: ueber.slice(0, 8),
    ueberN: ueber.length,
    scroll: { sw: de.scrollWidth, sh: de.scrollHeight, w: W, h: H },
  };
};

/** Bildrate im laufenden Zug: rAF über `ms` Millisekunden, Median der Einzelbilder. */
const MESSE_FPS = (ms) =>
  new Promise((resolve) => {
    const start = performance.now();
    let last = start;
    const dauern = [];
    const step = (t) => {
      if (t - last > 0) dauern.push(t - last);
      last = t;
      if (t - start < ms) {
        requestAnimationFrame(step);
        return;
      }
      const dauer = (t - start) / 1000;
      const fps = dauern.map((d) => 1000 / d).sort((a, b) => a - b);
      const median = fps.length ? fps[Math.floor(fps.length / 2)] : 0;
      resolve({ bilder: dauern.length, dauerS: +dauer.toFixed(2), fpsMedian: +median.toFixed(1), fpsMittel: +(dauern.length / dauer).toFixed(1) });
    };
    requestAnimationFrame(step);
  });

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
  const pageerrors = [];
  const watch = (page, name) => {
    page.on("pageerror", (e) => pageerrors.push(`${name}: ${String(e).slice(0, 140)}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !/Failed to load resource|ERR_ABORTED|ERR_FAILED/.test(m.text())) pageerrors.push(`${name}: ${m.text().slice(0, 140)}`);
    });
  };

  // --- TV ----------------------------------------------------------------
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: TV_STATE, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE" });
  await tvCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const tvPage = await tvCtx.newPage();
  watch(tvPage, "TV");
  await tvPage.goto(`${BASE}/tv/kopfgeld`, { waitUntil: "domcontentloaded", timeout: 40000 });
  await tvPage.waitForSelector("[data-kopfgeld-status='LOBBY']", { timeout: 30000 });
  await tvPage.waitForFunction(() => document.body.classList.contains("has-tvbar"), null, { timeout: 8000 }).catch(() => {});
  const code = await tvPage.evaluate(() => (document.querySelector("[data-kopfgeld-code]")?.textContent || "").replace(/\D/g, "").slice(0, 4));
  check("Wenn ich am TV /tv/kopfgeld öffne, und die Lobby erscheint, dann zeigt sie einen vierstelligen Runden-Code.", /^\d{4}$/.test(code), { code });

  // --- Handy A (angemeldet, „Nico“) ---------------------------------------
  const handyCtx = async (storageState) => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE", isMobile: true, hasTouch: true });
    await ctx.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {}
    });
    return ctx;
  };
  const aCtx = await handyCtx(AUTH_STATE);
  const handA = await aCtx.newPage();
  watch(handA, "Handy A");
  await handA.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await handA.waitForFunction(() => location.pathname.startsWith("/kopfgeld/"), null, { timeout: 25000 }).catch(() => {});
  await handA.waitForSelector("[data-kopfgeld-status='LOBBY']", { timeout: 20000 }).catch(() => {});

  // --- Handy B (Gast „Oma“) ------------------------------------------------
  const bCtx = await handyCtx(undefined);
  const handB = await bCtx.newPage();
  watch(handB, "Handy B");
  await handB.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await handB.waitForSelector("[data-verbinden-name-step]", { timeout: 20000 });
  await handB.locator("[data-verbinden-name-input]").fill("Oma");
  await handB.locator("[data-verbinden-name-submit]").click();
  await handB.waitForFunction(() => location.pathname.startsWith("/kopfgeld/"), null, { timeout: 25000 }).catch(() => {});
  await handB.waitForSelector("[data-kopfgeld-status='LOBBY']", { timeout: 20000 }).catch(() => {});

  const tvSicht = () => tvPage.evaluate(async (c) => (await fetch(`/api/kopfgeld/${c}/state?view=tv`, { cache: "no-store" })).json(), code);
  const handySicht = (page) =>
    page.evaluate(async (c) => {
      const r = await fetch(`/api/kopfgeld/${c}/state?view=play`, { cache: "no-store" });
      return r.ok ? r.json() : null;
    }, code);
  const warteAuf = async (fn, ms) => {
    const ende = Date.now() + ms;
    while (Date.now() < ende) {
      try {
        if (await fn()) return true;
      } catch {
        // weiter warten
      }
      await schlaf(100);
    }
    return false;
  };

  // Beide Handys müssen in der Lobby angekommen sein.
  await warteAuf(async () => ((await tvSicht())?.spieler?.length ?? 0) >= 2, 20000);
  const s0 = await tvSicht();
  const sichtA = await handySicht(handA);
  const sichtB = await handySicht(handB);
  const idA = sichtA?.me?.id ?? null;
  const idB = sichtB?.me?.id ?? null;
  check(
    "Wenn zwei Handys (angemeldet und Gast „Oma“) über /verbinden mit dem Code beitreten, und ich die TV-Lobby lese, dann zeigt sie 2 von 6 Spielern.",
    s0?.status === "LOBBY" && s0?.spieler?.length === 2 && Boolean(idA) && Boolean(idB),
    { status: s0?.status, spieler: s0?.spieler?.map((p) => p.name), ids: { a: idA, b: idB } },
  );
  check("Wenn ich als reiner TV-Zugang die Handy-Sicht abrufe, dann bekomme ich 401 und keine fremde Hand.", await tvPage.evaluate(async (c) => (await fetch(`/api/kopfgeld/${c}/state?view=play`, { cache: "no-store" })).status, code) === 401, undefined);

  const handy = {
    [idA]: { page: handA, name: "Nico", key: "a" },
    [idB]: { page: handB, name: "Oma", key: "b" },
  };
  const phoneById = (id) => handy[id] ?? null;

  // --- Mess-Sammlungen ------------------------------------------------------
  const handyMessungen = [];
  const handyGemessen = new Set();
  const handyShots = new Set();
  const tvMessungen = [];
  const tvGemessen = new Set();
  const tvShots = new Set();
  const fps = {};
  const fpsOffen = new Set(["1280x720", "1920x1080"]);

  async function handyMessen(page, key, label, name) {
    const k = `${label}:${key}`;
    if (handyGemessen.has(k) || handyMessungen.length >= 140) return;
    handyGemessen.add(k);
    const m = await page.evaluate(MESSEN_HANDY);
    handyMessungen.push({ key, label, name: name ?? null, ...m });
    if (!handyShots.has(label)) {
      handyShots.add(label);
      await page.screenshot({ path: path.join(OUT, `handy-${slug(label)}-390x844.png`) }).catch(() => {});
    }
  }

  async function tvMessen(tvKey, key) {
    if (tvGemessen.has(tvKey)) return true;
    tvGemessen.add(tvKey);
    for (const [w, h] of GROESSEN) {
      await tvPage.setViewportSize({ width: w, height: h });
      await schlaf(280);
      const m = await tvPage.evaluate(MESSEN_TV);
      tvMessungen.push({ key, size: `${w}x${h}`, ...m });
      const shotKey = `${key}|${w}`;
      if (!tvShots.has(shotKey)) {
        tvShots.add(shotKey);
        await tvPage.screenshot({ path: path.join(OUT, `tv-${slug(key)}-${w}x${h}.png`) }).catch(() => {});
      }
    }
    await tvPage.setViewportSize({ width: 1280, height: 720 });
    await tvPage.evaluate(() => window.dispatchEvent(new Event("tv-activity"))).catch(() => {});
    await schlaf(100);
    return true;
  }

  function tvKey(tv) {
    if (tv.status !== "RUNNING") return tv.status;
    const phase = tv.phase ?? "";
    let k = `RUNNING/${phase}`;
    if (phase === "ROLL_AND_MOVE") k += tv.zug?.wurf ? "/wurf" : "/wartet";
    if (phase === "FIELD_RESOLVE") {
      const a = tv.zug?.aufloesung;
      k += `/${a?.typ ?? ""}/${a?.schritt ?? ""}${a?.bankRisiko ? `-${a.bankRisiko}` : ""}${a?.bankErgebnis ? `-${a.bankErgebnis}` : ""}`;
    }
    if (phase === "MINIGAME_ACTIVE") {
      k += `/${tv.duell?.id ?? ""}/${tv.duell?.phase ?? ""}`;
      if (tv.duell?.id === "LICHTSCHLAG") k += tv.duell.lichtAn ? "/licht" : "/dunkel";
    }
    if (phase === "INTERVENTION_WINDOW") k += tv.zug?.fenster.konter ? "/konter" : "/offen";
    return k;
  }

  async function passivMessen(page, name) {
    const sig = await page
      .evaluate(() => {
        const root = document.querySelector("[data-kopfgeld-status]");
        if (!root) return null;
        const duellEl = document.querySelector("[data-duell]");
        const k = document.querySelector(".kfhand__mitte .kfhand__kicker")?.textContent ?? document.querySelector(".kfhand__kicker")?.textContent ?? "";
        const t =
          document.querySelector(".kfhand__mitte .kfhand__titel, .kfhand__mitte .kfhand__duelltitel, .kfhand__mitte .kfhand__frage")?.textContent ?? "";
        return [root.getAttribute("data-kopfgeld-status") ?? "", root.getAttribute("data-kopfgeld-phase") ?? "", duellEl?.getAttribute("data-duell") ?? "", duellEl?.getAttribute("data-duell-phase") ?? "", k, t].join("|");
      })
      .catch(() => null);
    if (!sig) return;
    const norm = sig.replace(/\d+/g, "#").replace(/[A-Za-zÄÖÜäöüß]+ ist am Zug/g, "X ist am Zug").replace(/Wurf von [^|]+/g, "Wurf von X");
    const key = `zustand-${slug(norm)}`;
    await handyMessen(page, key, `zustand-${slug(norm)}`, name);
  }

  async function sicherKlick(locator) {
    try {
      if ((await locator.count()) === 0) return false;
      await locator.first().click({ timeout: 1500 });
      return true;
    } catch {
      return false;
    }
  }

  async function warteBisServerzeit(tv, ziel) {
    const versatz = tv.now - Date.now();
    const warten = ziel - (Date.now() + versatz);
    if (warten > 0) await schlaf(Math.min(warten + 15, 25000));
  }

  // --- Einstellungen am TV: Blitz 20 und Trink ------------------------------
  const segment = (text) => tvPage.locator("button.kftv__segment", { hasText: text });
  await segment("Blitz 20").click().catch(() => {});
  await warteAuf(async () => (await segment("Blitz 20").getAttribute("aria-pressed")) === "true", 5000);
  await segment("Trink").click().catch(() => {});
  await warteAuf(async () => (await segment("Trink").getAttribute("aria-pressed")) === "true", 5000);
  const sVorStart = await tvSicht();
  check(
    "Wenn ich am TV „Blitz 20“ und „Trink“ wähle, und ich den TV-Zustand lese, dann gelten 20 Felder und die Trink-Edition.",
    sVorStart?.settings?.length === "blitz" && sVorStart?.settings?.edition === "trink",
    sVorStart?.settings,
  );
  await tvMessen("LOBBY", "LOBBY");
  await handyMessen(handA, "lobby", "lobby-a", "Nico");
  await handyMessen(handB, "lobby", "lobby-b", "Oma");

  // --- Start ----------------------------------------------------------------
  await tvPage.locator(".kftv__btn--gross").click();
  const gestartet = await warteAuf(async () => (await tvSicht())?.status === "RUNNING", 8000);
  check("Wenn ich am TV „Runde starten“ drücke, und zwei Handys verbunden sind, dann läuft die Runde.", gestartet, undefined);

  // --- Spielstand -----------------------------------------------------------
  const gesehen = {
    duelle: new Set(),
    bank: new Set(),
    karten: new Set(),
    konter: new Set(),
    arenaWahlen: 0,
    kartenZiele: 0,
    sabotageAngebote: 0,
    lichtschlagTipps: 0,
    tresorAbgaben: 0,
    herzStopps: 0,
    hoheKanteHalten: 0,
    kategorieFalsch: 0,
    kategorieRichtig: 0,
    finaleRunden: 0,
    felder: new Set(),
    rundenGesehen: new Set(),
  };
  let bankIdx = 0;
  let vaultGemacht = false;
  let vaultGeschlossen = false;
  let vaultText = "";
  let duellInstanz = "";
  const kategorieFlags = { falsch: false, bestaetigt: false };
  const finaleDaten = [];
  const privacy = { tvOk: true, verletzungen: [], handyFremdMissionOk: null, geprueft: 0 };
  let handyVergleich = 0;

  /** Führt genau eine anstehende Handy-Aktion aus (oder öffnet einmal den Vault). */
  async function eineAktion(tv) {
    const phase = tv.phase ?? "";
    const zug = tv.zug;

    // Vault einmal: „Karten halten“ gedrückt halten, messen, loslassen.
    if (!vaultGemacht && phase === "ROLL_AND_MOVE" && zug && !zug.wurf) {
      const btn = handA.locator("[data-vault-btn]");
      if ((await btn.count()) > 0) {
        await btn.dispatchEvent("pointerdown", { pointerId: 1, pointerType: "touch", isPrimary: true, button: 0 });
        await schlaf(180);
        if ((await handA.locator(".kfhand__vault").count()) > 0) {
          vaultText = ((await handA.locator(".kfhand__vault").innerText()) || "").replace(/\s+/g, " ").trim();
          await handyMessen(handA, "vault", "vault", "Nico");
          vaultGemacht = true;
          await handA.evaluate(() => window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true })));
          await schlaf(160);
          vaultGeschlossen = (await handA.locator(".kfhand__vault").count()) === 0;
        }
        return true;
      }
    }

    // Konterfenster: Ziel kontert mit der ersten Karte oder lehnt ab.
    if (phase === "INTERVENTION_WINDOW" && zug?.fenster?.konter) {
      const k = zug.fenster.konter;
      const p = phoneById(k.zielId);
      if (!p) return false;
      const knoepfe = p.page.locator(".kfhand__aktionen .kfhand__aktion");
      const n = await knoepfe.count();
      if (n > 0 && (await knoepfe.first().isVisible().catch(() => false))) {
        const texte = (await knoepfe.allTextContents()).map((t) => t.replace(/\s+/g, " ").trim());
        const idx = texte.findIndex((t) => !/Ablehnen/.test(t));
        await handyMessen(p.page, idx >= 0 ? "konter-mit-karte" : "konter-ohne-karte", idx >= 0 ? `konter-mit-karte-${p.key}` : `konter-ohne-karte-${p.key}`, p.name);
        if (await sicherKlick(knoepfe.nth(idx >= 0 ? idx : 0))) {
          gesehen.konter.add(idx >= 0 ? texte[idx] : "Ablehnen");
          return true;
        }
      }
      return false;
    }

    // Sabotagefenster: aktive Person zuerst, dann die andere; Karte + Ziel am Handy wählen.
    if (phase === "INTERVENTION_WINDOW" && zug?.fenster?.offen && !zug.fenster.konter) {
      const reihenfolge = [tv.aktiverId, ...tv.spieler.map((s) => s.id).filter((id) => id !== tv.aktiverId)];
      for (const id of reihenfolge) {
        const p = phoneById(id);
        if (!p) continue;
        const kicker = ((await p.page.locator(".kfhand__mitte .kfhand__kicker").first().textContent().catch(() => "")) ?? "").trim();
        if (!/Sabotagefenster/.test(kicker)) continue;
        const knoepfe = p.page.locator(".kfhand__aktionen .kfhand__aktion");
        const n = await knoepfe.count();
        if (n === 0) continue;
        const text = ((await knoepfe.first().textContent()) ?? "").replace(/\s+/g, " ").trim();
        await handyMessen(p.page, "sabotage-angebot", `sabotage-angebot-${p.key}`, p.name);
        gesehen.karten.add(text.replace(/\s*spielen$/i, ""));
        if (!(await sicherKlick(knoepfe.first()))) continue;
        gesehen.sabotageAngebote += 1;
        // Zielliste erscheint auf demselben Handy.
        const ziel = p.page.locator(".kfhand__wahl");
        const da = await warteAuf(async () => (await ziel.count()) > 0, 2500);
        if (da) {
          const zk = ((await p.page.locator(".kfhand__mitte .kfhand__kicker").first().textContent().catch(() => "")) ?? "").trim();
          const zielText = ((await ziel.first().textContent()) ?? "").replace(/\s+/g, " ").trim();
          await handyMessen(p.page, "karte-ziel", `karte-ziel-${p.key}`, p.name);
          if (await sicherKlick(ziel.first())) {
            gesehen.kartenZiele += 1;
            gesehen.kartenZieleDetails = `${zk} → ${zielText}`;
          }
        }
        return true;
      }
      return false;
    }

    // Arena: Ziel am Handy wählen.
    if (phase === "FIELD_RESOLVE" && zug?.aufloesung?.schritt === "ARENA_WAHL") {
      const a = zug.aufloesung;
      gesehen.felder.add(a.typ);
      const p = phoneById(tv.aktiverId);
      const wahl = p?.page.locator(".kfhand__wahl");
      if (wahl && (await wahl.count()) > 0 && (await wahl.first().isVisible().catch(() => false))) {
        await handyMessen(p.page, "arena-ziel", `arena-ziel-${p.key}`, p.name);
        if (await sicherKlick(wahl.first())) {
          gesehen.arenaWahlen += 1;
          return true;
        }
      }
      return false;
    }

    // Bank: zuerst die noch fehlende höchste Stufe nehmen, die bezahlbar ist
    // (gierige Regel wie im Seed-Suchlauf), sonst reihum.
    if (phase === "FIELD_RESOLVE" && zug?.aufloesung?.schritt === "BANK_WAHL") {
      const a = zug.aufloesung;
      gesehen.felder.add(a.typ);
      const p = phoneById(tv.aktiverId);
      const ich = tv.spieler.find((s) => s.id === tv.aktiverId);
      if (!p || !ich) return false;
      const wunsch =
        !gesehen.bank.has("ALL_IN") && ich.chips >= BANK_EINSATZ.ALL_IN
          ? "ALL_IN"
          : !gesehen.bank.has("HOCH") && ich.chips >= BANK_EINSATZ.HOCH
            ? "HOCH"
            : !gesehen.bank.has("SICHER")
              ? "SICHER"
              : BANK_STUFEN[bankIdx % 3] ?? "SICHER";
      const risiko = ich.chips >= BANK_EINSATZ[wunsch] ? wunsch : "SICHER";
      const btn = p.page.locator(`[data-bank="${risiko}"]`);
      if ((await btn.count()) > 0 && (await btn.first().isVisible().catch(() => false))) {
        await handyMessen(p.page, `bank-wahl-${risiko}`, `bank-wahl-${risiko.toLowerCase()}-${p.key}`, p.name);
        bankIdx += 1;
        if (await sicherKlick(btn)) {
          // Erst zählen, wenn der Server die Wahl übernommen hat (nicht die
          // noch alte TV-Sicht messen und gleich die nächste Stufe klicken).
          const angenommen = await warteAuf(async () => {
            const s = await tvSicht();
            const aa = s?.zug?.aufloesung;
            return !s || s.phase !== "FIELD_RESOLVE" || aa?.schritt !== "BANK_WAHL" || Boolean(aa?.bankRisiko);
          }, 2500);
          if (angenommen) gesehen.bank.add(risiko);
          return true;
        }
      }
      return false;
    }

    // Würfeln.
    if (phase === "ROLL_AND_MOVE" && zug && !zug.wurf) {
      const p = phoneById(tv.aktiverId);
      const btn = p?.page.locator("button.kfhand__aktion--gross", { hasText: "Würfeln" });
      if (btn && (await btn.count()) > 0 && (await btn.first().isVisible().catch(() => false))) {
        await handyMessen(p.page, "wurf-knopf", `wurf-knopf-${p.key}`, p.name);
        return sicherKlick(btn);
      }
      return false;
    }

    if (phase === "FIELD_RESOLVE" && zug?.aufloesung) gesehen.felder.add(zug.aufloesung.typ);
    if (phase === "FINALE" || phase === "FINAL_REVEAL") gesehen.felder.add("ZIEL");

    // Duelle.
    if (phase === "MINIGAME_ACTIVE" && tv.duell) {
      const d = tv.duell;
      const instanz = `${d.id}|${d.angreiferId}|${d.verteidigerId}|${d.startAt}`;
      if (instanz !== duellInstanz) {
        duellInstanz = instanz;
        kategorieFlags.falsch = false;
        kategorieFlags.bestaetigt = false;
      }
      gesehen.duelle.add(d.id);
      if (d.phase !== "EINGABE") return false;
      const pa = phoneById(d.angreiferId);
      const pb = phoneById(d.verteidigerId);

      if (d.id === "LICHTSCHLAG") {
        const tap = pa?.page.locator("[data-duell-tap]");
        if (tap && (await tap.count()) > 0 && (await tap.first().isVisible().catch(() => false))) {
          const text = ((await tap.first().textContent()) ?? "").trim();
          if (text === "JETZT") {
            await handyMessen(pa.page, "lichtschlag-jetzt", `lichtschlag-jetzt-${pa.key}`, pa.name);
            if (await sicherKlick(tap)) {
              gesehen.lichtschlagTipps += 1;
              return true;
            }
          }
        }
        return false;
      }

      if (d.id === "TRESOR_ZAHL") {
        for (const [id, wert] of [
          [d.angreiferId, "100"],
          [d.verteidigerId, "200"],
        ]) {
          if (d.abgegeben?.[id]) continue;
          const p = phoneById(id);
          const input = p?.page.locator(".kfhand__input");
          if (input && (await input.count()) > 0 && (await input.first().isVisible().catch(() => false))) {
            await handyMessen(p.page, "tresor-zahl-eingabe", `tresor-zahl-eingabe-${p.key}`, p.name);
            await input.fill(wert);
            const btn = p.page.locator("button.kfhand__aktion", { hasText: "Zahl abgeben" });
            if (await sicherKlick(btn)) {
              gesehen.tresorAbgaben += 1;
              return true;
            }
          }
        }
        return false;
      }

      if (d.id === "HERZSCHLAG_STOPP") {
        const id = !d.abgegeben?.[d.angreiferId] ? d.angreiferId : d.verteidigerId;
        if (d.abgegeben?.[id]) return false;
        const p = phoneById(id);
        const stop = p?.page.locator(".kfhand__aktion--stopp");
        if (stop && (await stop.count()) > 0 && (await stop.first().isVisible().catch(() => false))) {
          const erster = id === d.angreiferId;
          await handyMessen(p.page, erster ? "herzschlag-stopp-eingabe" : "herzschlag-stopp-warten", `herzschlag-stopp-${p.key}`, p.name);
          await warteBisServerzeit(tv, d.inputStartAt + (erster ? 4200 : 6100));
          if (await sicherKlick(stop)) {
            gesehen.herzStopps += 1;
            return true;
          }
        }
        return false;
      }

      if (d.id === "HOHE_KANTE") {
        for (const id of [d.angreiferId, d.verteidigerId]) {
          if (d.abgegeben?.[id]) continue;
          const p = phoneById(id);
          const btn = p?.page.locator("button.kfhand__aktion", { hasText: "So halten" });
          if (btn && (await btn.count()) > 0 && (await btn.first().isVisible().catch(() => false))) {
            await handyMessen(p.page, "hohe-kante-eingabe", `hohe-kante-eingabe-${p.key}`, p.name);
            if (await sicherKlick(btn)) {
              gesehen.hoheKanteHalten += 1;
              return true;
            }
          }
        }
        return false;
      }

      if (d.id === "KATEGORIE_BLITZ") {
        if (d.abgegeben?.[d.angreiferId]) return false;
        const p = phoneById(d.angreiferId);
        const input = p?.page.locator(".kfhand__input");
        if (!input || (await input.count()) === 0 || !(await input.first().isVisible().catch(() => false))) return false;
        if (!kategorieFlags.falsch) {
          await handyMessen(p.page, "kategorie-blitz-eingabe", `kategorie-blitz-eingabe-${p.key}`, p.name);
          await input.fill("Xy");
          const btn = p.page.locator("button.kfhand__aktion", { hasText: "Wort senden" });
          if (await sicherKlick(btn)) {
            gesehen.kategorieFalsch += 1;
            kategorieFlags.falsch = true;
            return true;
          }
          return false;
        }
        if (!kategorieFlags.bestaetigt) {
          const hinweis = p.page.getByText(/das Wort passt noch nicht/);
          if ((await hinweis.count()) > 0) {
            await handyMessen(p.page, "kategorie-blitz-versuch", `kategorie-blitz-versuch-${p.key}`, p.name);
            kategorieFlags.bestaetigt = true;
          }
          return false;
        }
        const antwort = KATEGORIEN.get(`${d.frage}|${d.buchstabe}`)?.[0];
        if (!antwort) return false;
        await input.fill(antwort);
        const btn = p.page.locator("button.kfhand__aktion", { hasText: "Wort senden" });
        if (await sicherKlick(btn)) {
          gesehen.kategorieRichtig += 1;
          return true;
        }
        return false;
      }
    }
    return false;
  }

  const start = Date.now();
  let letzteRevision = -1;
  let letzteAenderung = Date.now();
  let haengerGemeldet = false;
  let fehlerRunde = null;
  let letzterFinaleKey = "";

  while (Date.now() - start < MAX_MS) {
    if (gesehen.finaleRunden >= ZIEL_RUNDEN) break;
    const tv = await tvSicht().catch(() => null);
    if (!tv?.status) {
      await schlaf(150);
      continue;
    }
    if (tv.revision !== letzteRevision) {
      letzteRevision = tv.revision;
      letzteAenderung = Date.now();
    }
    if (Date.now() - letzteAenderung > 40000) {
      haengerGemeldet = true;
      fehlerRunde = { status: tv.status, phase: tv.phase, duell: tv.duell?.id, duellPhase: tv.duell?.phase, runde: tv.runde };
      break;
    }

    // Autorität: TV-Sicht ohne Hände, Missionen (vor dem Finale) und private Eingaben.
    if (tv.status === "RUNNING") {
      privacy.geprueft += 1;
      const roh = JSON.stringify(tv);
      if (roh.includes('"hand":') || roh.includes('"privateEingaben"') || roh.includes('"missionId"') || roh.includes('"eigeneEingabe":{')) {
        privacy.tvOk = false;
        if (privacy.verletzungen.length < 4) {
          privacy.verletzungen.push({ phase: tv.phase, duell: tv.duell?.id, hand: roh.includes('"hand":'), mission: roh.includes('"missionId"'), eingabe: roh.includes('"eigeneEingabe":{') });
        }
      }
    }

    if (tv.status === "FINAL") {
      // Dasselbe Finale nie doppelt zählen (falls „Nochmal“ einmal nicht durchkommt).
      const finaleKey = `${tv.revision}|${tv.finale?.startAt ?? 0}|${tv.finale?.ausgeloestDurch ?? ""}`;
      if (finaleKey === letzterFinaleKey) {
        const nochmal = tvPage.locator(".kffinale__aktionen button", { hasText: "Nochmal" });
        await sicherKlick(nochmal);
        await schlaf(300);
        continue;
      }
      letzterFinaleKey = finaleKey;
      await tvMessen("FINAL", "FINAL");
      await schlaf(350);
      const fa = await handySicht(handA);
      const fb = await handySicht(handB);
      if (fa?.art === "hand") await handyMessen(handA, "finale", "finale-a", "Nico");
      if (fb?.art === "hand") await handyMessen(handB, "finale", "finale-b", "Oma");
      if (gesehen.finaleRunden === 0) {
        gesehen.felder.add("ZIEL");
      }
      gesehen.finaleRunden += 1;
      finaleDaten.push(
        tv.finale
          ? {
              ausgeloestDurch: tv.finale.ausgeloestDurch,
              platz: [...tv.finale.zeilen].sort((a, b) => a.platz - b.platz).map((z) => ({
                name: tv.spieler.find((s) => s.id === z.spielerId)?.name ?? z.spielerId,
                platz: z.platz,
                endstand: z.endstand,
                chips: z.chips,
                missionErfuellt: z.missionErfuellt,
                bonus: z.bonus,
                schlucke: z.schlucke + z.finaleSchlucke,
                finaleSchlucke: z.finaleSchlucke,
              })),
            }
          : null,
      );
      if (gesehen.finaleRunden >= ZIEL_RUNDEN) break;
      const nochmal = tvPage.locator(".kffinale__aktionen button", { hasText: "Nochmal" });
      await sicherKlick(nochmal);
      await warteAuf(async () => (await tvSicht())?.status === "RUNNING", 8000);
      letzteAenderung = Date.now();
      duellInstanz = "";
      kategorieFlags.falsch = false;
      kategorieFlags.bestaetigt = false;
      continue;
    }

    if (tv.status === "RUNNING") gesehen.rundenGesehen.add(tv.runde);

    // Bildrate einmal je Größe in einem laufenden Zug (Würfelphase, vor dem Klick).
    if (tv.status === "RUNNING" && tv.phase === "ROLL_AND_MOVE" && tv.zug && !tv.zug.wurf && fpsOffen.size > 0 && !vaultGemacht) {
      const groesse = [...fpsOffen][0];
      const [w, h] = groesse.split("x").map(Number);
      await tvPage.setViewportSize({ width: w, height: h });
      await schlaf(150);
      fps[groesse] = await tvPage.evaluate(MESSE_FPS, 2500);
      fpsOffen.delete(groesse);
      await tvPage.setViewportSize({ width: 1280, height: 720 });
      await schlaf(100);
      letzteAenderung = Date.now();
      continue;
    }

    // Handy-Zustände für den Fremdvergleich merken (nur zur Sicherheit).
    if (handyVergleich < 6 && tv.status === "RUNNING") {
      const [sa, sb] = await Promise.all([handySicht(handA).catch(() => null), handySicht(handB).catch(() => null)]);
      if (sa?.art === "hand" && sb?.art === "hand") {
        handyVergleich += 1;
        const aRoh = JSON.stringify(sa);
        const fremd = sb.me?.missionId;
        const eigen = sa.me?.missionId;
        const ok = !fremd || fremd === eigen || !aRoh.includes(fremd);
        if (privacy.handyFremdMissionOk === null) privacy.handyFremdMissionOk = ok;
        else privacy.handyFremdMissionOk = privacy.handyFremdMissionOk && ok;
        // Auch die TV-Sicht darf keine Handkarten als JSON-Feld tragen.
      }
    }

    if (await eineAktion(tv)) {
      letzteAenderung = Date.now();
      continue;
    }

    // Keine Aktion nötig: TV-Zustand einmal messen, dann Handys.
    const key = tvKey(tv);
    if (!tvGemessen.has(key)) {
      await tvMessen(key, key);
      letzteAenderung = Date.now();
      continue;
    }
    if (Date.now() - letzteAenderung > 6000) {
      // Passives Messen darf den Fortschritt nicht blockieren.
      letzteAenderung = Date.now();
    }
    await passivMessen(handA, "Nico");
    await passivMessen(handB, "Oma");
    await schlaf(90);
  }

  // --- Auswertung: Handy -----------------------------------------------------
  const handyFehler = handyMessungen.filter(
    (m) =>
      m.textZuKleinN > 0 ||
      m.zieleKleinN > 0 ||
      m.textAbgeschnittenN > 0 ||
      m.ueberN > 0 ||
      m.unterBarN > 0 ||
      m.ueberlauf.length > 0 ||
      m.scroll.sw > m.scroll.w + 1 ||
      m.scroll.sh > m.scroll.h + 1,
  );
  const handyNichtGemessen = handyMessungen.length;
  check(
    "Wenn ich alle KOPFGELD-Handyzustände bei 390×844 über die echten Knöpfe durchspiele, und ich in jedem Zustand Text, Ziele, Überlauf, Überdeckung, Verbunden-Leiste und Scrollen messe, dann ist Text ≥ 16 px, Ziele ≥ 44 px, nichts abgeschnitten oder überlaufen, nichts überdeckt, nichts liegt unter der Verbunden-Leiste und nichts scrollt.",
    handyFehler.length === 0 && handyNichtGemessen >= 20 && gesehen.finaleRunden >= 1,
    {
      messungen: handyNichtGemessen,
      fehler: handyFehler.length,
      beispiele: handyFehler.slice(0, 6).map((m) => ({
        key: `${m.label}:${m.key}`,
        name: m.name,
        textZuKlein: m.textZuKlein.slice(0, 3),
        zieleKlein: m.zieleKlein.slice(0, 3),
        abgeschnitten: m.textAbgeschnitten.slice(0, 3),
        ueber: m.ueber.slice(0, 3),
        unterBar: m.unterBar.slice(0, 3),
        ueberlauf: m.ueberlauf.slice(0, 2),
        scroll: m.scroll,
      })),
      zustaende: handyMessungen.map((m) => `${m.label}:${m.key}`).slice(0, 80),
    },
  );

  // --- Auswertung: TV ---------------------------------------------------------
  const tvFehler = tvMessungen.filter(
    (m) =>
      m.textZuKleinN > 0 ||
      m.zieleZuKleinN > 0 ||
      m.unterLeisteN > 0 ||
      m.ueberN > 0 ||
      m.scroll.sw > m.scroll.w + 1 ||
      m.scroll.sh > m.scroll.h + 1,
  );
  for (const [w, h] of GROESSEN) {
    const groesse = `${w}x${h}`;
    const phasen = tvMessungen.filter((m) => m.size === groesse);
    const fehler = phasen.filter(
      (m) =>
        m.textZuKleinN > 0 ||
        m.zieleZuKleinN > 0 ||
        m.unterLeisteN > 0 ||
        m.ueberN > 0 ||
        m.scroll.sw > m.scroll.w + 1 ||
        m.scroll.sh > m.scroll.h + 1,
    );
    check(
      `Wenn ich die KOPFGELD-Runde am Handy spiele, und ich den TV in Lobby, Spiel (alle Phasen) und Finale bei ${groesse} messe, dann ist Text ≥ 28 px, Ziele ≥ 56 px, nichts unter der TV-Leiste, nichts überdeckt sich und nichts scrollt.`,
      phasen.length >= 6 && fehler.length === 0,
      {
        phasen: phasen.map((m) => m.key),
        fehler: fehler.length,
        beispiele: fehler.slice(0, 4).map((m) => ({
          key: m.key,
          textZuKlein: m.textZuKlein.slice(0, 3),
          zieleZuKlein: m.zieleZuKlein.slice(0, 3),
          unterLeiste: m.unterLeiste.slice(0, 3),
          ueber: m.ueber.slice(0, 3),
          scroll: m.scroll,
        })),
      },
    );
  }
  check("Wenn ich KOPFGELD am Handy spiele, dann gibt es am TV und an beiden Handys keine Seiten- oder Konsolenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });

  // --- Auswertung: Inhalt und Bedienung ---------------------------------------
  check(
    `Wenn ich mit zwei Handys ${ZIEL_RUNDEN} Runden Blitz 20 in der Trink-Edition über die Handy-Knöpfe spiele, dann laufen alle Runden bis ins Finale und „Nochmal“ startet die nächste.`,
    gesehen.finaleRunden === ZIEL_RUNDEN && !haengerGemeldet,
    { finaleRunden: gesehen.finaleRunden, haenger: fehlerRunde, dauerS: Math.round((Date.now() - start) / 1000), finale: finaleDaten },
  );
  check(
    "Wenn die Runden laufen, dann erscheinen alle fünf Duelle (Lichtschlag, Tresor-Zahl, Herzschlag-Stopp, Hohe Kante, Kategorie-Blitz) und werden am Handy gespielt.",
    gesehen.duelle.size === 5 &&
      gesehen.lichtschlagTipps > 0 &&
      gesehen.tresorAbgaben > 0 &&
      gesehen.herzStopps > 0 &&
      gesehen.hoheKanteHalten > 0 &&
      gesehen.kategorieFalsch > 0 &&
      gesehen.kategorieRichtig > 0,
    {
      duelle: [...gesehen.duelle],
      lichtschlagTipps: gesehen.lichtschlagTipps,
      tresorAbgaben: gesehen.tresorAbgaben,
      herzStopps: gesehen.herzStopps,
      hoheKanteHalten: gesehen.hoheKanteHalten,
      kategorieFalsch: gesehen.kategorieFalsch,
      kategorieRichtig: gesehen.kategorieRichtig,
    },
  );
  check(
    "Wenn die Runden laufen, dann erscheinen Arena-Ziel und alle drei Bankstufen (SICHER, HOCH, ALL-IN) am Handy und werden dort gewählt.",
    gesehen.arenaWahlen > 0 && ["SICHER", "HOCH", "ALL_IN"].every((b) => gesehen.bank.has(b)),
    { arenaWahlen: gesehen.arenaWahlen, bank: [...gesehen.bank] },
  );
  check(
    "Wenn die Runden laufen, dann spiele ich Sabotagekarten über das Handy (Karte wählen, Ziel wählen), darunter Tausch, und kontere mit Schild oder Spiegel.",
    gesehen.sabotageAngebote > 0 &&
      gesehen.kartenZiele > 0 &&
      [...gesehen.karten].some((k) => /Tausch/i.test(k)) &&
      [...gesehen.konter].some((k) => /Schild|Spiegel/i.test(k)),
    { angebote: gesehen.sabotageAngebote, karten: [...gesehen.karten], ziele: gesehen.kartenZiele, zielDetails: gesehen.kartenZieleDetails, konter: [...gesehen.konter] },
  );
  check(
    "Wenn ich „Karten halten“ am Handy gedrückt halte, dann sehe ich meine Hand und meine Mission, und beim Loslassen schließt sich die Ansicht wieder.",
    vaultGemacht && vaultGeschlossen && /Deine Hand/.test(vaultText) && /Deine Mission/.test(vaultText),
    { vaultGemacht, vaultGeschlossen, text: vaultText.slice(0, 160) },
  );
  check(
    "Wenn ich die Runden in der Trink-Edition spiele, dann zeigt das Finale am Handy und am TV Schlucke und die Platzierung.",
    finaleDaten.some((f) => f && f.platz.length === 2 && f.platz.every((z) => typeof z.schlucke === "number" && z.schlucke >= 0)),
    { finale: finaleDaten.slice(0, 3) },
  );

  // --- Auswertung: Bildrate ---------------------------------------------------
  for (const groesse of ["1280x720", "1920x1080"]) {
    const f = fps[groesse];
    check(
      `Wenn ich am TV bei ${groesse} in einem laufenden Zug (Würfelphase) die Bildrate über 2,5 s mit requestAnimationFrame messe, dann liegt der Median bei mindestens 50 fps.`,
      Boolean(f) && f.fpsMedian >= 50,
      f ?? null,
    );
  }

  // --- Auswertung: Serverautorität ---------------------------------------------
  check(
    "Wenn die Runde läuft, dann enthält die TV-Sicht niemals Hände, Missionen oder private Eingaben und die Handy-Sicht nie die Mission des anderen Handys.",
    privacy.tvOk && privacy.handyFremdMissionOk === true && privacy.geprueft > 0,
    { ...privacy, handyFremdMissionOk: privacy.handyFremdMissionOk },
  );

  fs.writeFileSync(
    path.join("tmp", "kopfgeld-handy-check.json"),
    JSON.stringify(
      {
        seed: SEED,
        results,
        failures,
        gesehen: {
          ...gesehen,
          duelle: [...gesehen.duelle],
          bank: [...gesehen.bank],
          karten: [...gesehen.karten],
          konter: [...gesehen.konter],
          felder: [...gesehen.felder],
          rundenGesehen: [...gesehen.rundenGesehen],
        },
        handyMessungen,
        tvMessungen,
        fps,
        privacy,
        finaleDaten,
      },
      null,
      2,
    ),
  );

  await tvCtx.close().catch(() => {});
  await aCtx.close().catch(() => {});
  await bCtx.close().catch(() => {});
} catch (error) {
  check("Wenn ich die KOPFGELD-Handyprüfung starte, dann läuft sie ohne Fehler durch.", false, String(error?.stack ?? error).slice(0, 900));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
const okCount = results.filter((r) => r.ok).length;
console.log(JSON.stringify({ checks: results.length, ok: okCount, failed: results.length - okCount }));
process.exit(failures.length ? 1 : 0);
