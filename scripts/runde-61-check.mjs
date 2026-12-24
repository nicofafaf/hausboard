#!/usr/bin/env node
/**
 * Runde 61 – Startseite „/“ als Big-Picture-Bühne.
 *
 * Prüft:
 * 1. / als Admin 200, Leiste mit Heute, Essen, Haus, TV, Spiele, 14 Karten im
 *    DOM (8 Hauptbereiche, 5 weitere), Fußzeile vorhanden.
 * 2. Aktive Karte hat die Klasse is-active und wächst auf 1,08; Messingrahmen
 *    am Bild; Hintergrundebene mit 0,22 Deckkraft und der Kunst der aktiven
 *    Karte; Bild groß.
 * 3. Keine Emojis, kein :has() und kein color-mix() im ausgelieferten CSS,
 *    Schrift mindestens 16 px, Ziele mindestens 44 px.
 * 4. Tastatur: Start auf Karte 1, 8 Tab-Schritte gehen die Karten durch, jeder
 *    Schritt hält den Fokus und die aktive Klasse; Pfeiltasten ebenso.
 * 5. Kein Überlauf (waagerechtes Scrollen) bei 390, 768 und 1920 Breite.
 * 6. prefers-reduced-motion: keine Übergänge, keine Hintergrund-Animation.
 * 7. Screenshots bei 1920 × 1080 und 390 × 844 in screenshots/runde-61.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     node scripts/runde-61-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const ROOT = process.cwd();
const OUT = path.join(ROOT, "screenshots", "runde-61");
const BEREICHE = ["Heute", "Essen", "Haus", "TV", "Spiele"];
const KARTEN = [
  "start", "heute", "woche", "essen", "haus", "tv", "spiele", "familieparty", "personen",
  "einkauf", "kisten", "muell", "verlauf", "mehr",
];

// Die Begrüßung beim ersten Öffnen legt #hb-app still; für die Prüfung gilt
// der Zustand „schon gesehen“, damit die Bühne direkt messbar ist.
const WELCOME_SEEN = () => {
  try {
    window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
  } catch {
    /* ohne Speicher bleibt der Zustand lokal */
  }
};

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  server: null,
  layout: {},
  keyboard: {},
  overflow: [],
  reducedMotion: null,
  screenshots: [],
  failures: [],
};
const fail = (key, detail) => {
  report.failures.push({ key, detail });
  console.log("FAIL", key, JSON.stringify(detail).slice(0, 700));
};

function cookiesFromState(file) {
  if (!fs.existsSync(file)) return "";
  const state = JSON.parse(fs.readFileSync(file, "utf8"));
  return (state.cookies ?? []).map((c) => `${c.name}=${c.value}`).join("; ");
}
const cookie = cookiesFromState(AUTH_STATE);

/* ---------- 1. Serverantwort ---------------------------------------------- */
try {
  const res = await fetch(`${BASE}/`, { redirect: "manual", headers: cookie ? { cookie } : {}, cache: "no-store" });
  const body = await res.text();
  const checks = {
    status200: res.status === 200,
    leisteFuenf: BEREICHE.every((b) => body.includes(`>${b}</a>`)),
    vierzehnKarten: KARTEN.every((slug) => body.includes(`data-bp-card="${slug}"`)),
    fusszeile: body.includes("data-bp-foot") && body.includes("wählen") && body.includes("öffnen"),
  };
  for (const [key, ok] of Object.entries(checks)) {
    if (!ok) fail(`server-${key}`, { status: res.status });
  }
  report.server = { status: res.status, checks };
  console.log("server / als Admin", res.status, Object.values(checks).every(Boolean) ? "ok" : "FEHLER");
} catch (error) {
  fail("server", String(error));
}

/* ---------- Messfunktionen im Browser -------------------------------------- */
const measure = () => {
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const cards = [...document.querySelectorAll("[data-bp-card]")];
  const active = document.querySelector(".bp__card.is-active");
  const frame = active ? active.querySelector(".bp__frame") : null;
  const bg = document.querySelector("[data-bp-bg]");
  const bgImg = bg ? bg.querySelector("img") : null;
  const tabs = [...document.querySelectorAll(".bp__tabs a")];
  const foot = document.querySelector("[data-bp-foot]");

  // Text-Elemente mit eigener Schrift: kleinste Schriftgröße
  let minFont = 999, minFontText = "";
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const seen = new Set();
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = (t.textContent ?? "").trim();
    if (!text) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const size = parseFloat(getComputedStyle(el).fontSize);
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 30);
    }
  }

  // Ziele: alle sichtbaren Links und Knöpfe
  const targets = [...document.querySelectorAll("a, button")].filter((el) => visible(el) && !el.closest(".bp__backdrop"));
  const smallTargets = targets
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent ?? "").trim().slice(0, 24) || el.getAttribute("data-bp-card") || "?", w: Math.round(r.width), h: Math.round(r.height) };
    })
    .filter((t) => t.w < 44 || t.h < 44);
  const minTarget = targets.reduce(
    (acc, el) => {
      const r = el.getBoundingClientRect();
      return { w: Math.min(acc.w, Math.round(r.width)), h: Math.min(acc.h, Math.round(r.height)) };
    },
    { w: 9999, h: 9999 },
  );

  const transform = active ? getComputedStyle(active).transform : "none";
  const m = transform.match(/matrix\(([^)]+)\)/);
  const scale = m ? Number(m[1].split(",")[0]) : 1;
  const frameCS = frame ? getComputedStyle(frame) : null;
  const frameRGB = frameCS ? parseRGB(frameCS.borderTopColor) : [];
  return {
    cardCount: cards.length,
    slugs: cards.map((c) => c.getAttribute("data-bp-card")),
    activeSlug: active ? active.getAttribute("data-bp-card") : null,
    activeClass: active ? active.className : null,
    activeCount: document.querySelectorAll(".bp__card.is-active").length,
    scale: Number(scale.toFixed(3)),
    frameBrass: frameRGB.length === 3 && frameRGB[0] === 201 && frameRGB[1] === 162 && frameRGB[2] === 39,
    frameShadow: frameCS ? frameCS.boxShadow : "",
    bgOpacity: bg ? getComputedStyle(bg).opacity : null,
    bgSrc: bgImg ? bgImg.getAttribute("src") : null,
    bgLoaded: bgImg ? bgImg.complete && bgImg.naturalWidth > 0 : false,
    bgWidth: bgImg ? bgImg.getBoundingClientRect().width : 0,
    bgHeight: bgImg ? bgImg.getBoundingClientRect().height : 0,
    tabs: tabs.map((a) => a.textContent.trim()),
    tabMinH: tabs.reduce((min, a) => Math.min(min, Math.round(a.getBoundingClientRect().height)), 9999),
    footText: foot ? foot.innerText.replace(/\s+/g, " ").trim() : null,
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    smallTargets,
    minTarget,
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(document.body.innerText + document.body.innerHTML),
  };
};

const cssText = async (page) =>
  page.evaluate(async () => {
    const parts = [];
    for (const sheet of Array.from(document.styleSheets)) {
      try {
        if (sheet.ownerNode && sheet.ownerNode.textContent) parts.push(sheet.ownerNode.textContent);
      } catch {
        /* ignore */
      }
    }
    for (const link of Array.from(document.querySelectorAll('link[rel="stylesheet"]'))) {
      try {
        const r = await fetch(link.href);
        parts.push(await r.text());
      } catch {
        /* ignore */
      }
    }
    return parts.join("\n");
  });

/* ---------- 2. Layout, Fokus, Tastatur ------------------------------------- */
fs.mkdirSync(OUT, { recursive: true });
try {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
    deviceScaleFactor: 1,
  });
  await context.addInitScript(WELCOME_SEEN);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const res = await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(600);
  if (res?.status() !== 200) fail("layout-status", { status: res?.status() });
  if (page.url().replace(BASE, "") !== "/") fail("layout-url", { url: page.url() });

  const m = await page.evaluate(measure);
  report.layout = m;

  const checks = {
    karten14: m.cardCount === 14 && KARTEN.every((s, i) => m.slugs[i] === s),
    einFokus: m.activeCount === 1 && m.activeSlug === "start",
    wachstum108: Math.abs(m.scale - 1.08) <= 0.005,
    messingrahmen: m.frameBrass || /rgb\(201,\s*162,\s*39\)/.test(m.frameShadow),
    hintergrund022: m.bgOpacity === "0.22",
    hintergrundKunst: m.bgLoaded && m.bgSrc === "/art/keyart/start-v1.svg",
    hintergrundGross: m.bgWidth >= 1800 && m.bgHeight >= 1000,
    leisteFuenf: m.tabs.length === 5 && BEREICHE.every((b, i) => m.tabs[i] === b),
    fusszeile: !!m.footText && m.footText.includes("wählen") && m.footText.includes("öffnen"),
    keineEmojis: !m.hasEmoji,
    schrift16: m.minFont >= 16,
    ziele44: m.smallTargets.length === 0,
  };
  for (const [key, ok] of Object.entries(checks)) {
    if (!ok) fail(`layout-${key}`, { key, m: { ...m, slugs: m.slugs.length } });
  }
  console.log("layout", Object.values(checks).every(Boolean) ? "ok" : "FEHLER", JSON.stringify({
    karten: m.cardCount, aktiv: m.activeSlug, skala: m.scale, rahmen: m.frameBrass,
    bg: m.bgOpacity, bgBild: m.bgSrc, bgGroesse: `${Math.round(m.bgWidth)}x${Math.round(m.bgHeight)}`,
    minSchrift: m.minFont, minZiel: m.minTarget, leiste: m.tabs,
  }));

  // Screenshot 1920 × 1080 im Ausgangszustand: Karte 1 aktiv, Reihen links.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(OUT, "start-1920x1080.png") });
  report.screenshots.push({ file: "start-1920x1080.png", viewport: "1920x1080", scrollW: m.docScrollW, innerW: m.innerW, scrollH: await page.evaluate(() => document.documentElement.scrollHeight), innerH: 1080 });

  // CSS: kein :has(), kein color-mix()
  const css = await cssText(page);
  report.css = { length: css.length, has: /:has\(/.test(css), colorMix: /color-mix\(/.test(css) };
  if (report.css.has) fail("css-has", { length: css.length });
  if (report.css.colorMix) fail("css-color-mix", { length: css.length });
  console.log("css", `${css.length} Zeichen`, "has", report.css.has, "color-mix", report.css.colorMix);

  // Tastatur: Start auf Karte 1, 8 Tab-Schritte, dann Pfeiltasten
  const startFocus = await page.evaluate(() => ({
    slug: document.activeElement?.getAttribute?.("data-bp-card") ?? null,
    cls: document.activeElement?.className ?? "",
  }));
  const steps = [];
  for (let i = 1; i <= 8; i++) {
    await page.keyboard.press("Tab");
    await page.waitForTimeout(60);
    const s = await page.evaluate(() => ({
      slug: document.activeElement?.getAttribute?.("data-bp-card") ?? null,
      aktiv: document.activeElement?.getAttribute?.("data-active") ?? null,
      cls: document.activeElement?.className ?? "",
      markiert: document.querySelector(".bp__card.is-active")?.getAttribute("data-bp-card") ?? null,
    }));
    steps.push(s);
    const expected = KARTEN[i];
    if (s.slug !== expected || !String(s.cls).includes("is-active") || s.markiert !== expected) {
      fail(`tastatur-tab-${i}`, { expected, s });
    }
  }
  await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(80);
  const pfeilZurueck = await page.evaluate(() => ({
    slug: document.activeElement?.getAttribute?.("data-bp-card") ?? null,
    markiert: document.querySelector(".bp__card.is-active")?.getAttribute("data-bp-card") ?? null,
  }));
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(80);
  const pfeilVor = await page.evaluate(() => ({
    slug: document.activeElement?.getAttribute?.("data-bp-card") ?? null,
    markiert: document.querySelector(".bp__card.is-active")?.getAttribute("data-bp-card") ?? null,
    bg: document.querySelector("[data-bp-bg] img")?.getAttribute("src") ?? null,
  }));
  const tastaturOk =
    startFocus.slug === KARTEN[0] &&
    String(startFocus.cls).includes("is-active") &&
    pfeilZurueck.slug === KARTEN[7] && pfeilZurueck.markiert === KARTEN[7] &&
    pfeilVor.slug === KARTEN[8] && pfeilVor.markiert === KARTEN[8];
  if (startFocus.slug !== KARTEN[0] || !String(startFocus.cls).includes("is-active")) fail("tastatur-start", startFocus);
  if (pfeilZurueck.slug !== KARTEN[7] || pfeilZurueck.markiert !== KARTEN[7]) fail("tastatur-pfeil-links", pfeilZurueck);
  if (pfeilVor.slug !== KARTEN[8] || pfeilVor.markiert !== KARTEN[8]) fail("tastatur-pfeil-rechts", pfeilVor);
  report.keyboard = { startFocus, tabSteps: steps.map((s) => s.slug), pfeilZurueck, pfeilVor, ok: tastaturOk };
  console.log("tastatur", tastaturOk && steps.length === 8 ? "ok" : "FEHLER", "start", startFocus.slug, "8x Tab", steps.map((s) => s.slug).join(" "), "pfeil", pfeilZurueck.slug, pfeilVor.slug);

  if (errors.length) fail("pageerror-1920", errors);

  // reduced motion
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(100);
  const rm = await page.evaluate(() => {
    const card = document.querySelector(".bp__card.is-active");
    const bg = document.querySelector("[data-bp-bg]");
    const cs = card ? getComputedStyle(card) : null;
    return {
      transitionDuration: cs ? cs.transitionDuration : null,
      bgAnimation: bg ? getComputedStyle(bg).animationName : null,
      bgOpacity: bg ? getComputedStyle(bg).opacity : null,
      scale: card ? getComputedStyle(card).transform : null,
    };
  });
  const rmOk = rm.transitionDuration === "0s" && rm.bgAnimation === "none" && rm.bgOpacity === "0.22";
  if (!rmOk) fail("reduzierte-bewegung", rm);
  report.reducedMotion = { ...rm, ok: rmOk };
  console.log("reduzierte Bewegung", rmOk ? "ok" : "FEHLER", JSON.stringify(rm));
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await context.close();

  // Breiten 390, 768, 1920: kein waagerechtes Scrollen, Handy-Maße
  for (const [w, h] of [[390, 844], [768, 1024], [1920, 1080]]) {
    const ctx = await browser.newContext({
      viewport: { width: w, height: h },
      storageState: fs.existsSync(AUTH_STATE) ? AUTH_STATE : undefined,
      deviceScaleFactor: 1,
    });
    await ctx.addInitScript(WELCOME_SEEN);
    const p = await ctx.newPage();
    await p.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await p.waitForFunction(() => [...document.images].every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(500);
    const mm = await p.evaluate(measure);
    const scrollH = await p.evaluate(() => document.documentElement.scrollHeight);
    const overflow = mm.docScrollW > mm.innerW + 1;
    if (overflow) fail(`ueberlauf-${w}`, { scrollW: mm.docScrollW, innerW: mm.innerW });
    if (mm.minFont < 16) fail(`schrift-${w}`, { minFont: mm.minFont, text: mm.minFontText });
    if (mm.smallTargets.length) fail(`ziele-${w}`, mm.smallTargets.slice(0, 4));
    report.overflow.push({ width: w, height: h, scrollW: mm.docScrollW, innerW: mm.innerW, scrollH, minFont: mm.minFont, minTarget: mm.minTarget, smallTargets: mm.smallTargets.length });
    console.log(`breite ${w}x${h}`, "scrollW", mm.docScrollW, "innerW", mm.innerW, "scrollH", scrollH, "minSchrift", mm.minFont, "kleineZiele", mm.smallTargets.length);
    if (w === 390) {
      await p.screenshot({ path: path.join(OUT, "start-390x844.png") });
      report.screenshots.push({ file: "start-390x844.png", viewport: "390x844", scrollW: mm.docScrollW, innerW: mm.innerW, scrollH, innerH: 844 });
    }
    await ctx.close();
  }
  await browser.close();
} catch (error) {
  fail("browser", String(error));
}

const summary = {
  ...report,
  screenshotsDateien: report.screenshots.map((s) => s.file),
  ok: report.failures.length === 0,
};
fs.writeFileSync(path.join(ROOT, "tmp", "r61-check.json"), JSON.stringify(summary, null, 2));
console.log(JSON.stringify({ ok: summary.ok, failures: summary.failures, screenshots: summary.screenshots, overflow: summary.overflow, keyboard: summary.keyboard.tabSteps }, null, 2));
if (report.failures.length > 0) process.exit(1);
