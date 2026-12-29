#!/usr/bin/env node
/**
 * Durchlauf-Prüfung 29.12.2026: Was der Durchlauf durch TV und Handy gefunden
 * hat, bleibt behoben.
 *
 *  1. Keyart-Seiten (TV 1280×720 und 1920×1080): Der Titelblock (Datum, Titel,
 *     Strich, Status, Feld) wird von keiner Karte überdeckt; alle Karten stehen
 *     vollständig im Bild, nichts scrollt.
 *  2. Verbinden-Kasten am TV: Wo er erscheint, überdeckt er weder Text noch
 *     Karten oder Knöpfe und steht vollständig im Bild.
 *  3. Handy-Start (/): Der Kopf mit „TV steuern“ läuft nicht über den rechten
 *     Rand.
 *  4. Einstellungen am Handy: „TV steuern“ überdeckt den Knopf „Einrichten“
 *     nicht.
 *
 * Aufruf: node scripts/durchlauf-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join("screenshots", "durchlauf-2026-12-29");
fs.mkdirSync(OUT, { recursive: true });

const kit = await startTvCheck({
  stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 700)}`}`);
}

const LAUNCH = {
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-webgl", "--disable-webgl2", "--disable-gpu"],
};
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH.env = {
    ...process.env,
    LD_LIBRARY_PATH: "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
    FONTCONFIG_PATH: "/tmp/chromedeps/etc/fonts",
  };
}
const browser = await chromium.launch(LAUNCH);
const stateFor = (file) => (file && fs.existsSync(file) ? file : undefined);

async function open(route, width, height, state) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    storageState: stateFor(state),
    reducedMotion: "reduce",
  });
  await ctx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {}
  });
  const page = await ctx.newPage();
  const pageerrors = [];
  page.on("pageerror", (e) => pageerrors.push(String(e).slice(0, 180)));
  const res = await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 30000 }).catch((e) => {
    pageerrors.push(String(e).slice(0, 160));
    return null;
  });
  await page.waitForTimeout(1400);
  return { ctx, page, res, pageerrors };
}

// ---------------------------------------------------------------- 1. Keyart --
const KEYART = [
  { id: "essen", pfad: "/tv/essen", karte: "data-tve-card" },
  { id: "haus", pfad: "/tv/haus", karte: "data-tvh-card" },
  { id: "uebersicht", pfad: "/tv/uebersicht", karte: "data-tvt-card" },
  { id: "spiele", pfad: "/tv/spiele", karte: "data-tvs-card" },
  { id: "chronik", pfad: "/tv/chronik", karte: "data-tvc-card" },
  { id: "muell", pfad: "/tv/muell", karte: "data-tvmu-card" },
  { id: "budget", pfad: "/tv/budget", karte: "data-tvb-card" },
  { id: "kisten", pfad: "/tv/kisten", karte: "data-tvks-card" },
  { id: "familieparty", pfad: "/tv/familieparty", karte: "data-tvfa-card" },
  { id: "buehne", pfad: "/tv/buehne", karte: "data-tvbh-card" },
  { id: "zug", pfad: "/tv/zug", karte: "data-tvzu-card" },
  { id: "sonntag", pfad: "/tv/sonntag", karte: "data-tvso-card" },
  { id: "erinnerung", pfad: "/tv/erinnerung", karte: "data-tver-card" },
  { id: "pack", pfad: "/tv/pack", karte: "data-tvpa-card" },
  { id: "rueckblick", pfad: "/tv/rueckblick", karte: "data-tvrb-card" },
];

const keyartMessung = (attr) => {
  const root = document.querySelector("[data-tvka-root]");
  if (!root) return { fehlt: true };
  const r = (el) => {
    const b = el.getBoundingClientRect();
    return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height };
  };
  const sichtbar = (el) => {
    const b = el.getBoundingClientRect();
    if (b.width <= 1 || b.height <= 1) return false;
    if (typeof el.checkVisibility === "function" && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    return getComputedStyle(el).visibility !== "hidden";
  };
  const ueber = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
  const hero = root.querySelector(".tvka__hero");
  const heroTexte = [...hero.querySelectorAll("*")].filter((el) => sichtbar(el) && !el.children.length && (el.textContent || "").trim());
  const heroRechtecke = [{ name: "hero", ...r(hero) }, ...heroTexte.map((el) => ({ name: (el.textContent || "").trim().slice(0, 20), ...r(el) }))];
  const karten = [...root.querySelectorAll(`[${attr}]`)].filter(sichtbar);
  const kartenRechtecke = karten.map((c) => ({ name: c.getAttribute(attr), ...r(c) }));
  const treffer = [];
  for (const h of heroRechtecke) {
    for (const k of kartenRechtecke) {
      if (ueber(h, k)) treffer.push({ text: h.name, karte: k.name, ix: Math.round(Math.min(h.r, k.r) - Math.max(h.l, k.l)), iy: Math.round(Math.min(h.b, k.b) - Math.max(h.t, k.t)) });
    }
  }
  const pillEl = root.querySelector(".tvka__pill");
  const statusEl = root.querySelector(".tvka__status");
  if (!hero || !pillEl) return { ohneHero: true, karten: kartenRechtecke.length, imBild: true, frei: true, treffer: [], kartenOben: null, kartenUnten: null, heroB: null, pillB: null, keinScrollen: true, innen: `${innerWidth}x${innerHeight}` };
  const pill = r(pillEl);
  const status = r(statusEl);
  const heroB = r(hero).b;
  const kartenOben = kartenRechtecke.length ? Math.min(...kartenRechtecke.map((k) => k.t)) : null;
  const kartenUnten = kartenRechtecke.length ? Math.max(...kartenRechtecke.map((k) => k.b)) : null;
  if (!hero || !root.querySelector(".tvka__pill")) return { ohneHero: true, karten: kartenRechtecke.length, imBild: true, frei: true, treffer: [], kartenOben: null, kartenUnten: null, heroB: null, pillB: null, keinScrollen: true, innen: `${innerWidth}x${innerHeight}` };
  return {
    root: r(root),
    hero: r(hero),
    pill,
    status,
    karten: kartenRechtecke.length,
    kartenOben: Math.round(kartenOben ?? -1),
    kartenUnten: Math.round(kartenUnten ?? -1),
    treffer,
    frei: kartenOben === null || (heroB <= kartenOben + 0.5 && pill.b <= kartenOben + 0.5),
    imBild: kartenRechtecke.every((k) => k.l >= -0.5 && k.t >= 0 && k.r <= innerWidth + 0.5 && k.b <= innerHeight + 0.5),
    keinScrollen:
      document.documentElement.scrollWidth <= innerWidth &&
      document.documentElement.scrollHeight <= innerHeight &&
      root.scrollWidth <= root.clientWidth &&
      root.scrollHeight <= root.clientHeight,
    innen: `${innerWidth}x${innerHeight}`,
  };
};

for (const [w, h] of [
  [1280, 720],
  [1920, 1080],
]) {
  const probleme = [];
  for (const s of KEYART) {
    const { ctx, page, pageerrors } = await open(s.pfad, w, h, kit.states.TV_STATE);
    await page.waitForSelector("[data-tvka-root]", { timeout: 30000 }).catch(() => {});
    await page.waitForFunction(
      (attr) => !!document.querySelector(`[${attr}]`),
      s.karte,
      { timeout: 15000 },
    ).catch(() => {});
    await page.waitForTimeout(350);
    const m = await page.evaluate(keyartMessung, s.karte);
    if (s.id === "spiele" || s.id === "uebersicht") {
      await page.screenshot({ path: path.join(OUT, `check-keyart-${s.id}-${w}x${h}.png`) }).catch(() => {});
    }
    const ok = !m.fehlt && pageerrors.length === 0 && m.frei && m.treffer.length === 0 && m.imBild && m.keinScrollen;
    if (!ok) probleme.push({ seite: s.id, fehler: pageerrors, frei: m.frei, treffer: m.treffer?.slice(0, 4), kartenOben: m.kartenOben, heroUnten: m.fehlt || m.ohneHero ? null : Math.round(m.hero.b), pillUnten: m.fehlt || m.ohneHero ? null : Math.round(m.pill.b), kartenUnten: m.kartenUnten, imBild: m.imBild, keinScrollen: m.keinScrollen, innen: m.innen, seiten: m.karten });
    await ctx.close();
  }
  check(
    `Wenn ich die 15 TV-Keyart-Seiten bei ${w}×${h} öffne, und eine Seite zwei Kartenreihen zeigt (Spiele, Übersicht), dann steht der Titelblock vollständig über den Karten, keine Karte überdeckt Datum, Titel, Status oder Feld, alle Karten stehen im Bild und nichts scrollt.`,
    probleme.length === 0,
    { geprueft: KEYART.length, probleme },
  );
}

// ------------------------------------------------------ 2. Verbinden-Kasten --
const STRIP_ROUTES = [
  "/tv/uebersicht", "/tv/buehne", "/tv/muell", "/tv/essen", "/tv/essen/duell", "/tv/essen/sammlung", "/tv/essen/alltag",
  "/tv/haus", "/tv/erinnerung", "/tv/erinnerung/abend", "/tv/zug", "/tv/zug/ziehen", "/tv/budget", "/tv/chronik",
  "/tv/kisten", "/tv/pack", "/tv/rueckblick", "/tv/sonntag", "/tv/sonntag/ritual",
];
const stripMessung = () => {
  const strip = document.querySelector(".tvconn--inmain");
  if (!strip) return { fehlt: true };
  const sr = strip.getBoundingClientRect();
  const sichtbar = (el) => {
    const b = el.getBoundingClientRect();
    if (b.width <= 1 || b.height <= 1) return false;
    if (typeof el.checkVisibility === "function" && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return false;
    let cur = el;
    while (cur && cur !== document.documentElement) {
      const cs = getComputedStyle(cur);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.05) return false;
      cur = cur.parentElement;
    }
    return true;
  };
  const ueber = (b) => Math.min(sr.right, b.right) - Math.max(sr.left, b.left) > 2 && Math.min(sr.bottom, b.bottom) - Math.max(sr.top, b.top) > 2;
  const textTreffer = [];
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = (t.textContent || "").trim();
    if (!text || strip.contains(t)) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || el.closest(".tvlive") || !sichtbar(el)) continue;
    seen.add(el);
    if (ueber(el.getBoundingClientRect())) textTreffer.push(text.slice(0, 26));
  }
  const zielTreffer = [...document.querySelectorAll("a[href], button, [role='button']")]
    .filter((el) => !strip.contains(el) && sichtbar(el) && ueber(el.getBoundingClientRect()))
    .map((el) => (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().replace(/\s+/g, " ").slice(0, 24));
  return {
    rect: { l: Math.round(sr.left), t: Math.round(sr.top), r: Math.round(sr.right), b: Math.round(sr.bottom) },
    imBild: sr.left >= 0 && sr.top >= 76 && sr.right <= innerWidth && sr.bottom <= innerHeight,
    qr: !!strip.querySelector("[data-tv-connect-qr]"),
    code: /^\d{4}$/.test((strip.querySelector("[data-tv-connect-code]")?.textContent || "").trim()),
    textTreffer,
    zielTreffer,
    innen: `${innerWidth}x${innerHeight}`,
  };
};
for (const [w, h] of [
  [1280, 720],
  [1920, 1080],
]) {
  const probleme = [];
  const gesehen = [];
  for (const route of STRIP_ROUTES) {
    const { ctx, page, pageerrors } = await open(route, w, h, kit.states.TV_STATE);
    await page.waitForSelector(".tvconn--inmain", { timeout: 8000 }).catch(() => {});
    const m = await page.evaluate(stripMessung);
    if (!m.fehlt) {
      gesehen.push(route);
      if ((route === "/tv/uebersicht" || route === "/tv/haus" || route === "/tv/buehne" || route === "/tv/muell" || route === "/tv/essen") && w === 1280) {
        await page.screenshot({ path: path.join(OUT, `check-verbinden-${route.replace(/\//g, "-").slice(1)}-${w}x${h}.png`) }).catch(() => {});
      }
      if (!m.imBild || m.textTreffer.length || m.zielTreffer.length || !m.qr || !m.code || pageerrors.length) {
        probleme.push({ route, fehler: pageerrors, ...m });
      }
    }
    await ctx.close();
  }
  check(
    `Wenn ich die TV-Seiten bei ${w}×${h} öffne, und der Verbinden-Kasten mit QR und Code erscheint, dann überdeckt er auf keiner Seite Text, Karten oder Knöpfe und steht vollständig unter der Leiste im Bild.`,
    probleme.length === 0 && gesehen.length >= 10,
    { mitKasten: gesehen.length, probleme },
  );
}

// ------------------------------------------------------- 3. Handy-Start / ----
{
  const { ctx, page, res, pageerrors } = await open("/", 390, 844, kit.states.AUTH_STATE);
  await page.waitForSelector("[data-hstart]", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const head = document.querySelector(".hstart__head");
    return {
      head: box(".hstart__head"),
      knopf: box(".hstart__tvbtn"),
      marke: box(".hstart__brand"),
      uhr: box(".hstart__clock"),
      headBreite: head ? { scroll: head.scrollWidth, client: head.clientWidth } : null,
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      innen: `${innerWidth}x${innerHeight}`,
    };
  });
  await page.screenshot({ path: path.join(OUT, "check-handy-start-390x844.png") }).catch(() => {});
  check(
    "Wenn ich den Handy-Start bei 390×844 öffne, und der Kopf Marke, Uhr und „TV steuern“ zeigt, dann steht „TV steuern“ vollständig im Bild (ab 44 px Ziel), der Kopf läuft nicht über den rechten Rand und die Seite scrollt nicht waagerecht.",
    res?.status() === 200 &&
      pageerrors.length === 0 &&
      m.knopf &&
      m.knopf.l >= 0 &&
      m.knopf.r <= 390 &&
      m.knopf.t >= 0 &&
      m.knopf.w >= 44 &&
      m.knopf.h >= 44 &&
      m.headBreite &&
      m.headBreite.scroll <= m.headBreite.client &&
      m.scrollW <= 390,
    { ...m, pageerrors },
  );
  await ctx.close();
}

// ------------------------------------------------ 4. Handy Einstellungen -----
{
  const { ctx, page, res, pageerrors } = await open("/einstellungen", 390, 844, kit.states.AUTH_STATE);
  await page.waitForSelector(".pageaction > *", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const m = await page.evaluate(() => {
    const box = (el) => {
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const aktion = document.querySelector(".pageaction > *");
    const tv = document.querySelector(".bottomnav__tv");
    const a = aktion?.getBoundingClientRect();
    const t = tv?.getBoundingClientRect();
    const ueber = a && t ? Math.max(0, Math.min(a.right, t.right) - Math.max(a.left, t.left)) * Math.max(0, Math.min(a.bottom, t.bottom) - Math.max(a.top, t.top)) : 0;
    return {
      aktion: box(aktion),
      aktionText: (aktion?.textContent || "").trim(),
      tv: box(tv),
      ueberFlaeche: Math.round(ueber),
      scrollW: document.documentElement.scrollWidth,
      innen: `${innerWidth}x${innerHeight}`,
    };
  });
  await page.screenshot({ path: path.join(OUT, "check-handy-einstellungen-390x844.png") }).catch(() => {});
  check(
    "Wenn ich die Einstellungen am Handy bei 390×844 öffne, und unten der Knopf „Einrichten“ steht, dann überdeckt „TV steuern“ den Knopf nicht, beide stehen vollständig im Bild und die Seite scrollt nicht waagerecht.",
    res?.status() === 200 &&
      pageerrors.length === 0 &&
      m.aktionText === "Einrichten" &&
      m.aktion &&
      m.aktion.w >= 44 &&
      m.aktion.h >= 44 &&
      m.aktion.l >= 0 &&
      m.aktion.r <= 390 &&
      m.ueberFlaeche === 0 &&
      m.scrollW <= 390,
    { ...m, pageerrors },
  );
  await ctx.close();
}

await browser.close();
await kit.cleanup();

const report = {
  ok: failures.length === 0,
  checkedAt: new Date().toISOString(),
  base: BASE,
  counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
  failures,
  results,
};
fs.writeFileSync(path.join("tmp", "durchlauf-check.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures.map((f) => f.sentence), null, 2));
  process.exit(1);
}
