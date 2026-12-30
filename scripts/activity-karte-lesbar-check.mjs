#!/usr/bin/env node
/**
 * Karte am Handy lesbar (Runde 18): Die gezogene Karte füllt das ganze Handy.
 * Geprüft über viele Begriffe und zwei Handygrößen: Begriff mindestens 88 px,
 * höchstens zwei Zeilen, kein Abschneiden, kein Scrollen, Kategorie darüber,
 * Restzeit darunter, genau zwei große Buttons in der Daumenzone.
 *
 * Aufruf: node scripts/activity-karte-lesbar-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "activity-karte");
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

const MESSEN = () => {
  const card = document.querySelector("[data-act-card]");
  const el = document.querySelector("[data-act-term]");
  const cat = document.querySelector("[data-act-term-category]");
  const tim = document.querySelector("[data-act-card-timer]");
  if (!card || !el || !cat || !tim) return { fehlt: true };
  const r = card.getBoundingClientRect();
  const t = el.getBoundingClientRect();
  const cs = getComputedStyle(el);
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = [...range.getClientRects()].filter((x) => x.width > 1 && x.height > 1).sort((a, b) => a.top - b.top);
  const clusters = [];
  for (const x of rects) {
    const last = clusters[clusters.length - 1];
    if (last && x.top < last.bottom - 2) {
      last.bottom = Math.max(last.bottom, x.bottom);
    } else {
      clusters.push({ top: x.top, bottom: x.bottom });
    }
  }
  const tops = { size: clusters.length };
  const btns = [...card.querySelectorAll("button")].map((b) => {
    const br = b.getBoundingClientRect();
    return {
      text: (b.innerText || "").replace(/\s+/g, " ").trim(),
      top: br.top,
      bottom: br.bottom,
      left: br.left,
      right: br.right,
      width: br.width,
      height: br.height,
      font: parseFloat(getComputedStyle(b).fontSize),
    };
  });
  const lines = [...el.querySelectorAll(".act-hand__termline")].map((line) => {
    const lr = line.getBoundingClientRect();
    return { text: line.textContent, left: lr.left, right: lr.right, top: lr.top, bottom: lr.bottom };
  });
  return {
    term: (el.textContent || "").replace(/\s+/g, " ").trim(),
    fontSize: parseFloat(cs.fontSize),
    lineHeight: parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.02,
    scrollH: el.scrollHeight,
    clientH: el.clientHeight,
    scrollW: el.scrollWidth,
    clientW: el.clientWidth,
    termRect: { top: t.top, bottom: t.bottom, left: t.left, right: t.right },
    lineCount: lines.length > 0 ? lines.length : tops.size,
    lineRects: rects.map((x) => ({ left: x.left, right: x.right, top: x.top, bottom: x.bottom })),
    squeezed: lines.length,
    squeezedIn: lines.every((l) => l.left >= t.left - 4 && l.right <= t.right + 4),
    catBottom: cat.getBoundingClientRect().bottom,
    catText: (cat.textContent || "").trim(),
    timerTop: tim.getBoundingClientRect().top,
    timerText: (tim.textContent || "").trim(),
    timerFont: parseFloat(getComputedStyle(tim).fontSize),
    card: { top: r.top, left: r.left, width: r.width, height: r.height },
    buttons: btns,
    innerW: innerWidth,
    innerH: innerHeight,
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
  };
};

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
    ctxTv = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE, reducedMotion: "reduce", locale: "de-DE" });
    const tv = await ctxTv.newPage();
    watch(tv, "TV");
    const handy = async (storage, gast) => {
      const c = await browser.newContext({ viewport: { width: 390, height: 844 }, ...(storage ? { storageState: storage } : {}), reducedMotion: "reduce", locale: "de-DE" });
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
    watch(a, "Handy A");
    watch(b, "Handy B");

    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await tv.waitForSelector("[data-act-menu='neu']", { timeout: 25000 });
    await schlaf(400);
    await tv.locator("[data-act-menu='neu']").focus();
    await tv.keyboard.press("Enter");
    await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await schlaf(300);
    const code = ((await tv.locator("[data-act-lobby-code-value]").innerText()) || "").trim();
    offen = { tv, code };
    const waehle = async (phone, figur, farbe) => {
      await phone.locator(`[data-act-figur-option="${figur}"]`).click();
      await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
      await phone.locator("[data-act-figur-fertig]").click();
      await phone.waitForFunction(() => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true", null, { timeout: 10000 });
    };
    await a.goto(`${BASE}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await a.waitForFunction(() => location.pathname.startsWith("/activity/"), null, { timeout: 25000 });
    await a.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
    await waehle(a, "feder", "messing");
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
    await tv.waitForFunction(() => document.querySelector("[data-act-lobby-start]")?.disabled === false, null, { timeout: 15000 });
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
    const p = await Promise.race([
      a.locator("[data-act-card]").waitFor({ state: "visible", timeout: 15000 }).then(() => a),
      b.locator("[data-act-card]").waitFor({ state: "visible", timeout: 15000 }).then(() => b),
    ]);
    check("Karte: eine Person hat die Karte als Vollbild am Handy.", Boolean(p), {});

    const groessen = [
      { w: 390, h: 844 },
      { w: 430, h: 932 },
    ];
    const karten = [];
    const fehler = [];
    let minFont = Infinity;
    let maxLines = 0;
    let groesster = "";
    const anzahl = 16;
    for (let i = 0; i < anzahl; i += 1) {
      const vp = groessen[i % groessen.length];
      await p.setViewportSize({ width: vp.w, height: vp.h });
      await p.waitForTimeout(180);
      await p.waitForFunction(() => !!document.querySelector("[data-act-card] [data-act-term]"), null, { timeout: 8000 });
      await p.waitForFunction(() => {
        const el = document.querySelector("[data-act-term]");
        if (!el) return false;
        return parseFloat(getComputedStyle(el).fontSize) >= 88;
      }, null, { timeout: 5000 }).catch(() => {});
      await p.waitForTimeout(220);
      const m = await p.evaluate(MESSEN);
      if (i === 0 || i === 1) await p.screenshot({ path: path.join(OUT, `karte-${vp.w}x${vp.h}.png`) }).catch(() => {});
      const datei = [];
      if (m.fehlt) datei.push("Card fehlt");
      else {
        minFont = Math.min(minFont, m.fontSize);
        maxLines = Math.max(maxLines, m.lineCount);
        if (m.term.length > groesster.length) groesster = m.term;
        if (!(m.fontSize >= 88)) datei.push(`Schrift ${m.fontSize} px < 88`);
        if (!(m.lineCount >= 1 && m.lineCount <= 2)) datei.push(`${m.lineCount} Zeilen`);
        if (m.termRect.top < m.catBottom - 1) datei.push("Begriff über Kategorie");
        if (m.termRect.bottom > m.timerTop + 1) datei.push("Begriff über Zeit");
        if (!(m.timerTop >= m.termRect.bottom - 1)) datei.push("Zeit nicht unter Begriff");
        if (!(m.timerFont >= 40)) datei.push(`Zeit ${m.timerFont} px`);
        if (m.squeezed > 0) {
          if (!m.squeezedIn) datei.push("gequetschte Zeile außerhalb");
        } else {
          if (!(m.scrollW <= m.clientW + 1)) datei.push(`waagerecht abgeschnitten ${m.scrollW}/${m.clientW}`);
          if (m.scrollH > m.lineHeight * 2 + 4) datei.push(`senkrecht abgeschnitten ${m.scrollH} > 2 Zeilen`);
          if (m.termRect.top < -1 || m.termRect.bottom > m.innerH + 1 || m.termRect.left < -1 || m.termRect.right > m.innerW + 1) datei.push("Begriff außerhalb");
          for (const lr of m.lineRects) {
            if (lr.left < m.termRect.left - 2 || lr.right > m.termRect.right + 2 || lr.bottom > m.innerH + 1) {
              datei.push("Zeile außerhalb der Box");
              break;
            }
          }
        }
        const voll = m.card.top <= 0.5 && m.card.left <= 0.5 && m.card.width >= m.innerW - 1 && m.card.height >= m.innerH - 1;
        if (!voll) datei.push("Karte nicht Vollbild");
        if (m.docScrollH > m.innerH + 1 || m.docScrollW > m.innerW + 1) datei.push(`Scrollen ${m.docScrollW}×${m.docScrollH}`);
        if (m.catText.length < 3) datei.push("Kategorie fehlt");
        if (!/^\d{1,2}$/.test(m.timerText) || Number(m.timerText) <= 0) datei.push(`Zeit ${m.timerText}`);
        const texte = m.buttons.map((x) => x.text);
        if (m.buttons.length !== 2) datei.push(`${m.buttons.length} Buttons`);
        if (!texte.includes("Treffer") || !texte.includes("Nächste Karte")) datei.push(`Buttons ${texte.join("|")}`);
        for (const btn of m.buttons) {
          if (btn.top < m.innerH * 0.62) datei.push(`${btn.text} nicht in Daumenzone (${Math.round(btn.top)}/${m.innerH})`);
          if (btn.bottom > m.innerH + 1) datei.push(`${btn.text} unten raus`);
          if (btn.height < 64 || btn.width < 44 || btn.font < 16) datei.push(`${btn.text} zu klein ${Math.round(btn.width)}×${Math.round(btn.height)} / ${btn.font}px`);
        }
      }
      karten.push({ i, vp: `${vp.w}x${vp.h}`, term: m.term, fontSize: m.fontSize, lineCount: m.lineCount, squeezed: m.squeezed });
      if (datei.length) fehler.push({ i, term: m.term, vp: `${vp.w}x${vp.h}`, fehler: datei });
      if (i < anzahl - 1) {
        const alt = m.term;
        await p.locator("[data-act-answer-weiter]").click();
        await p.waitForFunction((a) => {
          const el = document.querySelector("[data-act-term]");
          return !!el && (el.textContent || "").replace(/\s+/g, " ").trim() !== a;
        }, alt, { timeout: 8000 });
      }
    }
    check("Lesbarkeit: Begriff auf jeder Karte mindestens 88 px.", minFont >= 88, { minFont });
    check("Lesbarkeit: höchstens zwei Zeilen, nie abgeschnitten.", maxLines <= 2 && fehler.length === 0, { maxLines, groesster, fehler: fehler.slice(0, 6) });
    check("Lesbarkeit: Karte füllt das Handy, kein Scrollen, beide Buttons in der Daumenzone.", fehler.filter((f) => f.fehler.some((x) => /Vollbild|Scrollen|Daumenzone|Buttons|zu klein/.test(x))).length === 0, { fehler: fehler.slice(0, 6) });
    check("Lesbarkeit: Kategorie oben, Restzeit groß darunter.", fehler.filter((f) => f.fehler.some((x) => /Kategorie|Zeit|über/.test(x))).length === 0, { fehler: fehler.slice(0, 6) });
    fs.writeFileSync(path.join("tmp", "activity-karte-lesbar-check.json"), JSON.stringify({ results, failures, karten, groesster }, null, 2));
    offen = null;
    await schliesse(tv, code);
  } catch (error) {
    if (offen) await schliesse(offen.tv, offen.code);
    check("Karte am Handy lesen: Der Lauf geht ohne Fehler bis zum Ende durch.", false, String(error?.stack ?? error).slice(0, 700));
  } finally {
    await ctxA?.close().catch(() => {});
    await ctxB?.close().catch(() => {});
    await ctxTv?.close().catch(() => {});
  }
  check("Karte am Handy: keine Seitenfehler.", pageerrors.length === 0, { pageerrors: pageerrors.slice(0, 5) });
} catch (error) {
  check("Karte am Handy lesen: Der Lauf startet ohne Fehler.", false, String(error?.stack ?? error).slice(0, 700));
} finally {
  await browser?.close().catch(() => {});
  if (kit) await kit.cleanup();
}
console.log(JSON.stringify({ checks: results.length, ok: results.filter((r) => r.ok).length, failed: failures.length }));
process.exit(failures.length ? 1 : 0);
