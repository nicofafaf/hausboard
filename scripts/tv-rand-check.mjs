#!/usr/bin/env node
/**
 * TV-Rand-Check (W14): aktuelle TV-Chrome-Regel statt alter 24-px-überall-Regel.
 *
 *  - Leisten/Chrome (feste TV-Leiste `.tvbar`, Farbtasten `.tvkeys`,
 *    Diashow-Kopf `.tvd__kopf`, Koppeln-Kopf `.tvpair__head`): mindestens 8 px
 *    Abstand zur Bildkante, nichts ragt darüber hinaus (typisch 10–12 px).
 *  - Inhalt (aller sichtbarer Text und alle Karten außerhalb der Chrome-Bereiche):
 *    mindestens 24 px Abstand zur Bildkante, nichts ragt darüber hinaus.
 *  - Die Begrüßungs-/Auftrittsfläche `[data-begr]` ist ein Overlay und wird nicht
 *    als Seiteninhalt gemessen.
 *
 * Szene: „Wenn ich alle TV-Seiten bei 1280×720 öffne, und ich sichtbaren Text
 * und Karten gegen die Bildkante messe, dann hält Chrome 8 px und Inhalt 24 px
 * Abstand zur Kante, und nichts ragt darüber hinaus.“ Dasselbe bei 1920×1080.
 *
 * Gemessen wird der sichtbare Teil (Schnitt mit allen klippenden Vorfahren):
 *  - Text: jeder sichtbare Textknoten über seine echten Zeilenrechtecke
 *  - Karten: Links, Knöpfe und Kartenflächen außerhalb der festen TV-Leiste
 * Die TV-Leiste selbst wird nur über ihren Text geprüft.
 *
 * Aufruf: node scripts/tv-rand-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "tv-rand");
fs.mkdirSync(OUT, { recursive: true });
// Aktuelle TV-Chrome-Regel: Leisten/Chrome 8 px Mindestabstand, Inhalt 24 px.
const CHROME_RAND = 8;
const INHALT_RAND = 24;
const CHROME_SEL = ".tvbar, .tvkeys, .tvd__kopf, .tvpair__head";
const OVERLAY_SEL = "[data-begr]";
const ROUTES = [
  ["/", "Startseite"],
  ["/tv", "/tv"],
  ["/tv/uebersicht", "Übersicht"],
  ["/tv/uebersicht?ruhe=1", "Ruhebildschirm"],
  ["/tv/offen", "Offen"],
  ["/tv/muell", "Müll"],
  ["/tv/essen", "Essen"],
  ["/tv/spiele", "Spiele"],
  ["/tv/haus", "Haus (Räume)"],
  ["/tv/buehne", "Bühne"],
  ["/tv/activity", "Activity"],
  ["/tv/nullstunde", "Nullstunde"],
  ["/tv/schwarzmarkt", "Schwarzmarkt"],
  ["/tv/kopfgeld", "Kopfgeld"],
  ["/tv/familieparty", "FamilieParty"],
  ["/tv/koppeln", "Koppeln"],
  ["/tv/pack", "Pack"],
  ["/tv/budget", "Budget"],
  ["/tv/zug", "Zug"],
  ["/tv/sonntag", "Sonntag"],
  ["/tv/chronik", "Chronik"],
  ["/tv/erinnerung", "Erinnerung"],
  ["/tv/erinnerung/abend", "Erinnerung Abend"],
  ["/tv/rueckblick", "Rückblick"],
  ["/tv/kisten", "Kisten"],
  ["/tv/lobby", "Lobby"],
  ["/tv/essen/duell", "Koch-Duell"],
  ["/tv/essen/sammlung", "Sammlung"],
  ["/tv/essen/alltag", "Alltagskiste"],
  ["/tv/sonntag/ritual", "Sonntagsritual"],
  ["/tv/zug/ziehen", "Zug ziehen"],
];
const GROESSEN = [
  [1280, 720],
  [1920, 1080],
];

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 900)}`}`);
}

const MESSEN = (regeln) => {
  const W = innerWidth;
  const H = innerHeight;
  const chromeSel = ".tvbar, .tvkeys, .tvd__kopf, .tvpair__head";
  const overlaySel = "[data-begr]";
  const clipOf = (el) => {
    let clip = { l: 0, t: 0, r: W, b: H };
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (/(hidden|clip|auto|scroll)/.test(`${cs.overflowX} ${cs.overflowY}`)) {
        const b = n.getBoundingClientRect();
        clip = { l: Math.max(clip.l, b.left), t: Math.max(clip.t, b.top), r: Math.min(clip.r, b.right), b: Math.min(clip.b, b.bottom) };
      }
    }
    return clip;
  };
  const sichtbar = (el) => {
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.05) return false;
    }
    return true;
  };
  const pruefen = (r, clip, eintrag, liste, ausListe, rand) => {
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
    const eintrag2 = { ...eintrag, l: +l.toFixed(1), t: +t.toFixed(1), r: +rr.toFixed(1), b: +bb.toFixed(1), kante, abstand, raus: abstand < 0, bereich: rand === regeln.chrome ? "chrome" : "inhalt", regel: rand };
    ausListe.push(eintrag2);
    liste.push(eintrag2);
  };
  const texte = [];
  const karten = [];
  const alle = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const skipSel = "script,style,noscript,template,.tvlive";
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const text = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || el.closest(skipSel) || el.closest(overlaySel) || !sichtbar(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const rects = [...range.getClientRects()];
    if (!rects.length) continue;
    const clip = clipOf(el);
    const rand = el.closest(chromeSel) ? regeln.chrome : regeln.inhalt;
    for (const r of rects) pruefen(r, clip, { text: text.slice(0, 40), art: "text", cls: String(el.className || el.tagName).slice(0, 36) }, alle, texte, rand);
  }
  for (const el of document.querySelectorAll("a[href], button, [role='button'], [data-tvs-card], [data-tvt-card]")) {
    // Karten/Links in Leisten/Chrome sind Teil der Leiste und werden nur über
    // ihren Text (oben, mit Chrome-Regel) gemessen, nicht als Inhaltskarte.
    if (el.closest(skipSel) || el.closest(overlaySel) || el.closest(chromeSel) || !sichtbar(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) continue;
    const clip = clipOf(el);
    const rand = regeln.inhalt;
    pruefen(r, clip, { text: (el.textContent || el.getAttribute("aria-label") || el.tagName).replace(/\s+/g, " ").trim().slice(0, 40), art: "karte", cls: String(el.className || el.tagName).slice(0, 36) }, alle, karten, rand);
  }
  return { texte, karten, alle, scroll: { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, w: W, h: H } };
};

let kit = null;
let browser = null;
try {
  const nutzeKit = !process.env.BASE;
  if (nutzeKit) kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv" } });
  const BASE = (process.env.BASE ?? kit.base).replace(/\/$/, "");
  const TV_STATE = process.env.TV_STATE ?? kit.states.TV_STATE;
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
  for (const [w, h] of GROESSEN) {
    const seiten = {};
    const pageerrorsAll = [];
    let treffer = 0;
    let inhaltGesamt = 0;
    for (const [route, label] of ROUTES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, storageState: TV_STATE, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "de-DE" });
      await ctx.addInitScript(() => {
        try {
          // W13: Begrüßung/Auftritt als gesehen markieren, sonst liegt das Overlay über der Seite.
          const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
          window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
          window.localStorage.setItem("hausboard.auftritt.tv.v1", tag);
          window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
        } catch {}
      });
      const page = await ctx.newPage();
      page.on("pageerror", (e) => pageerrorsAll.push(`${label}: ${String(e).slice(0, 120)}`));
      await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
      // Erst messen, wenn die Seite fertig geladen und verdrahtet ist: Die
      // TV-Leiste setzt „has-tvbar“ erst nach dem Laden; vorher stehen
      // Kopfzeilen (z. B. Pack) noch oben am Rand und die Messung wäre falsch.
      await page.waitForLoadState("load", { timeout: 15000 }).catch(() => {});
      if (route !== "/tv" && route !== "/") {
        await page.waitForFunction(() => document.body.classList.contains("has-tvbar"), null, { timeout: 8000 }).catch(() => {});
      }
      await page.waitForTimeout(600);
      const m = await page.evaluate(MESSEN, { chrome: CHROME_RAND, inhalt: INHALT_RAND });
      const kurz = m.alle.map((t) => ({ text: t.text, art: t.art, cls: t.cls, l: t.l, t: t.t, r: t.r, b: t.b, kante: t.kante, abstand: t.abstand, bereich: t.bereich, regel: t.regel }));
      treffer += kurz.length;
      const inhaltTreffer = kurz.filter((t) => t.bereich === "inhalt").length;
      if (inhaltTreffer) inhaltGesamt += inhaltTreffer;
      if (kurz.length) seiten[label] = { anzahl: kurz.length, inhalt: inhaltTreffer, treffer: kurz.slice(0, 80) };
      if (route === "/tv/uebersicht" || route === "/tv/spiele" || route === "/tv" || route === "/tv/pack" || route === "/tv/buehne") {
        await page.screenshot({ path: path.join(OUT, `rand-${route.replace(/\//g, "-").slice(1)}-${w}x${h}.png`) }).catch(() => {});
      }
      await ctx.close();
    }
    bericht[`${w}x${h}`] = seiten;
    check(
      `Wenn ich alle ${ROUTES.length} TV-Seiten bei ${w}×${h} öffne, und ich sichtbaren Text und Karten gegen die Bildkante messe, dann hält Chrome ${CHROME_RAND} px und Inhalt ${INHALT_RAND} px Abstand zur Kante, und nichts ragt darüber hinaus.`,
      treffer === 0 && pageerrorsAll.length === 0,
      { seiten: ROUTES.length, seitenMitTreffer: Object.keys(seiten).length, treffer, inhaltTreffer: inhaltGesamt, probleme: Object.fromEntries(Object.entries(seiten).map(([k, v]) => [k, { anzahl: v.anzahl, inhalt: v.inhalt, treffer: v.treffer.slice(0, 3) }])), pageerrors: pageerrorsAll.slice(0, 3) },
    );
  }
  fs.writeFileSync(path.join("tmp", "tv-rand-check.json"), JSON.stringify({ results, failures, bericht }, null, 2));
} catch (error) {
  check("Wenn ich die TV-Seiten öffne, dann läuft die Randmessung ohne Fehler durch.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
const okCount = results.filter((r) => r.ok).length;
console.log(JSON.stringify({ checks: results.length, ok: okCount, failed: results.length - okCount }));
process.exit(failures.length ? 1 : 0);
