#!/usr/bin/env node
/**
 * Runde 44 – Marke (Bildmarke, Wortmarke, App-Icon, Splash, Typografie).
 *
 *   BASE=http://127.0.0.1:3012 AUTH_STATE=tmp/r32-family-state.json \
 *     TV_STATE=tmp/r32-tv-state.json node scripts/runde-44-check.mjs
 *
 * Prüft mindestens 12 Fälle: Marke lädt auf allen Einsatzseiten (200),
 * SVG ohne Text-Elemente und ohne Fremd-URLs, keine doppelten Pfade,
 * Icon 192/512 + maskable, Wortmarke bei 16 px, Kontrast der Marke,
 * Screenshots bei 390 und 1920. Ergebnis: screenshots/runde-44/messung.json.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-44";
fs.mkdirSync(OUT, { recursive: true });

const failures = [];
const fail = (key, reasons) => failures.push({ key, reasons });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const report = { base: BASE, cases: {}, assets: {}, svg: {}, contrast: {}, failures: [] };

const readPngSize = (file) => {
  const b = fs.readFileSync(file);
  if (b.subarray(1, 4).toString("ascii") !== "PNG") return null;
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
};

/* ---------- 1. SVG-Quellen: Pfade, Text, Fremd-URLs --------------------- */
const SVG_FILES = [
  "public/brand/hausboard-mark.svg",
  "public/brand/hausboard-mark-light.svg",
  "public/brand/hausboard-mark-dark.svg",
  "public/brand/hausboard-wordmark.svg",
  "public/brand/hausboard-full.svg",
  "public/brand/hausboard-app-icon.svg",
  "public/brand/hausboard-app-icon-maskable.svg",
];
for (const file of SVG_FILES) {
  if (!fs.existsSync(file)) {
    fail(`svg-datei-${file}`, ["fehlt"]);
    continue;
  }
  const raw = fs.readFileSync(file, "utf8");
  const ds = [...raw.matchAll(/<path\b[^>]*\bd="([^"]+)"/g)].map((m) => m[1]);
  const texts = (raw.match(/<text\b/gi) ?? []).length;
  const foreign = (raw.match(/(?:href|src|url)\s*=\s*["'](?!#)(https?:)?\/\//gi) ?? []).length;
  const image = (raw.match(/<image\b/gi) ?? []).length;
  const duplicates = ds.length - new Set(ds).size;
  const caps = (raw.match(/stroke-linecap="round"/g) ?? []).length;
  const entry = {
    file,
    bytes: raw.length,
    paths: ds.length,
    uniquePaths: new Set(ds).size,
    duplicates,
    texts,
    foreign,
    image,
    roundCaps: caps,
    stroke175: raw.includes('stroke-width="1.75"'),
    viewBox: raw.match(/viewBox="([^"]+)"/)?.[1] ?? null,
  };
  report.svg[file] = entry;
  if (texts) fail(`svg-text-${file}`, [texts]);
  if (foreign) fail(`svg-fremd-${file}`, [foreign]);
  if (image) fail(`svg-bild-${file}`, [image]);
  if (duplicates) fail(`svg-doppelt-${file}`, [duplicates]);
  if (!ds.length) fail(`svg-pfade-${file}`, ["keine Pfade"]);
  if (!entry.roundCaps) fail(`svg-rund-${file}`, ["keine runden Enden"]);
  if (file.includes("/hausboard-mark") && !entry.stroke175) fail(`svg-strich-${file}`, ["Strich nicht 1,75"]);
  if (file.includes("wordmark") && entry.paths !== 9) fail(`svg-wort-${file}`, [`${entry.paths} Pfade`]);
}
const markPaths = report.svg["public/brand/hausboard-mark.svg"]?.paths ?? 0;
report.svgSummary = {
  files: SVG_FILES.length,
  textElements: Object.values(report.svg).reduce((n, x) => n + x.texts, 0),
  foreignUrls: Object.values(report.svg).reduce((n, x) => n + x.foreign, 0),
  imageElements: Object.values(report.svg).reduce((n, x) => n + x.image, 0),
  duplicatePaths: Object.values(report.svg).reduce((n, x) => n + x.duplicates, 0),
  markPaths,
  wordmarkPaths: report.svg["public/brand/hausboard-wordmark.svg"]?.paths ?? 0,
  roundCaps: Object.values(report.svg).every((x) => x.roundCaps > 0),
  stroke175Mark: Boolean(report.svg["public/brand/hausboard-mark.svg"]?.stroke175),
};
console.log("SVG", JSON.stringify(report.svgSummary));
if (markPaths !== 4) fail("bildmarke-pfade", [`${markPaths} statt 4`]);

/* ---------- 2. Icons und Manifest --------------------------------------- */
const pngs = {
  "icon-192": readPngSize("public/icons/icon-192.png"),
  "icon-512": readPngSize("public/icons/icon-512.png"),
  "icon-maskable-512": readPngSize("public/icons/icon-maskable-512.png"),
  "splash-1170x2532": readPngSize("public/icons/splash-1170x2532.png"),
  "apple-touch-icon": readPngSize("public/icons/apple-touch-icon.png"),
};
report.assets.png = pngs;
if (pngs["icon-192"]?.w !== 192 || pngs["icon-192"]?.h !== 192) fail("icon-192", [pngs["icon-192"]]);
if (pngs["icon-512"]?.w !== 512 || pngs["icon-512"]?.h !== 512) fail("icon-512", [pngs["icon-512"]]);
if (pngs["icon-maskable-512"]?.w !== 512 || pngs["icon-maskable-512"]?.h !== 512) fail("icon-maskable", [pngs["icon-maskable-512"]]);
if (pngs["splash-1170x2532"]?.w !== 1170 || pngs["splash-1170x2532"]?.h !== 2532) fail("splash", [pngs["splash-1170x2532"]]);

/* ---------- 3. Kontrast der Marke --------------------------------------- */
const parseHex = (h) => ({ r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) });
const lum = (c) => {
  const f = (v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
};
const ratio = (a, b) => {
  const l1 = lum(parseHex(a)), l2 = lum(parseHex(b));
  return Number(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)).toFixed(2));
};
report.contrast = {
  "messing-auf-dunkel": ratio("#c9a227", "#0b0d10"),
  "licht-auf-dunkel": ratio("#f2efe9", "#0b0d10"),
  "dunkel-auf-papier": ratio("#0b0d10", "#f2efe9"),
  "gedaempft-auf-dunkel": ratio("#9aa3ad", "#0b0d10"),
};
for (const [key, value] of Object.entries(report.contrast)) {
  if (value < 4.5) fail(`kontrast-${key}`, [value]);
}
console.log("CONTRAST", JSON.stringify(report.contrast));

/* ---------- 4. Browser: Einsatzseiten, Marke, Wortmarke 16 px ----------- */
const browser = await chromium.launch({ headless: true });
const phoneView = { width: 390, height: 844 };
const tvView = { width: 1920, height: 1080 };
const hasAuth = fs.existsSync(AUTH_STATE);
const hasTv = fs.existsSync(TV_STATE);
const anonCtx = await browser.newContext({ viewport: phoneView });
const phoneCtx = await browser.newContext({ viewport: phoneView, storageState: hasAuth ? AUTH_STATE : undefined });
const tvCtx = await browser.newContext({ viewport: tvView, storageState: hasTv ? TV_STATE : hasAuth ? AUTH_STATE : undefined });
const anon = await anonCtx.newPage();
const phone = await phoneCtx.newPage();
const tv = await tvCtx.newPage();
for (const p of [anon, phone, tv]) p.on("pageerror", (e) => fail("pageerror", [String(e).slice(0, 160)]));

async function visit(page, key, url, opts = {}) {
  const response = await page.goto(`${BASE}${url}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(opts.wait ?? 700);
  const status = response?.status() ?? 0;
  const brand = await page.evaluate(() => {
    const svgs = [...document.querySelectorAll('svg[data-brand-mark="true"], svg[data-brand-wordmark="true"], .brand-corner, [data-brand-lockup]')];
    const visible = svgs.filter((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 4 && r.height > 4 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.1;
    });
    const marks = visible.filter((el) => el.matches('svg[data-brand-mark="true"], [data-brand-lockup], .brand-corner')).length;
    const words = visible.filter((el) => el.matches('svg[data-brand-wordmark="true"], [data-brand-lockup], .brand-corner')).length;
    return {
      marks,
      words,
      textElements: [...document.querySelectorAll("svg")].filter((s) => s.querySelector("text")).length,
      lockups: document.querySelectorAll("[data-brand-lockup]").length,
    };
  });
  const shot = opts.screenshot;
  if (shot) await page.screenshot({ path: `${OUT}/${shot}.png`, fullPage: false });
  const item = { key, url, status, brand, screenshot: shot ?? null };
  report.cases[key] = item;
  console.log("CASE", key, JSON.stringify({ status, marks: brand.marks, words: brand.words, text: brand.textElements }));
  if (status !== 200) fail(`${key}-status`, [status]);
  if (brand.marks < 1 || brand.words < 1) fail(`${key}-marke`, [brand]);
  if (brand.textElements > 0) fail(`${key}-svg-text`, [brand.textElements]);
  return item;
}

// Runde 57: /dev/marke liegt hinter der Admin-Prüfung.
await visit(phone, "dev-marke-390", "/dev/marke", { screenshot: "marke-390" });
const sizes = await phone.evaluate(() => {
  const out = {};
  for (const el of document.querySelectorAll("[data-brand-size]")) {
    const size = el.getAttribute("data-brand-size");
    const mark = el.querySelector('svg[data-brand-mark="true"]');
    const word = el.querySelector('svg[data-brand-wordmark="true"]');
    const mr = mark?.getBoundingClientRect();
    const wr = word?.getBoundingClientRect();
    out[size] = {
      mark: mr ? { w: Number(mr.width.toFixed(1)), h: Number(mr.height.toFixed(1)) } : null,
      word: wr ? { w: Number(wr.width.toFixed(2)), h: Number(wr.height.toFixed(2)) } : null,
      wordPaths: word ? word.querySelectorAll("path").length : 0,
      wordText: word ? word.querySelectorAll("text").length : 0,
      strokePx: word ? Number(((2.8 / 32) * (wr?.height ?? 0)).toFixed(2)) : 0,
    };
  }
  const variants = [...document.querySelectorAll("[data-brand-variant]")].map((el) => el.getAttribute("data-brand-variant"));
  const clearance = document.querySelector("[data-brand-clearance]")?.getAttribute("data-brand-clearance");
  const kw = document.querySelector('[data-brand-variant="klein"] svg[data-brand-wordmark="true"]');
  const kr = kw?.getBoundingClientRect();
  const kleinWord = kr ? { w: Number(kr.width.toFixed(2)), h: Number(kr.height.toFixed(2)), paths: kw.querySelectorAll("path").length, text: kw.querySelectorAll("text").length, strokePx: Number(((2.8 / 32) * kr.height).toFixed(2)) } : null;
  return { out, variants, clearance, kleinWord, hasDo: /Do\b/.test(document.body.innerText), hasDont: /Don['’]t/.test(document.body.innerText) };
});
report.markePage = sizes;
report.cases["dev-marke-390"].sizes = sizes.out;
if (Object.keys(sizes.out).length !== 5) fail("marke-groessen", [Object.keys(sizes.out)]);
for (const s of ["16", "24", "32", "48", "96"]) {
  const x = sizes.out[s];
  if (!x || Math.abs(x.mark.w - Number(s)) > 1 || Math.abs(x.mark.h - Number(s)) > 1) fail(`marke-groesse-${s}`, [x]);
  if (!x || x.wordPaths !== 9 || x.wordText !== 0) fail(`wortmarke-pfade-${s}`, [x]);
}
const small = sizes.out["16"];
if (!small || small.word.w < 50 || small.wordPaths !== 9) fail("wortmarke-16px", [small]);
const klein = sizes.kleinWord;
if (!klein || klein.w < 60 || klein.h !== 16 || klein.paths !== 9 || klein.text !== 0 || klein.strokePx < 1) fail("wortmarke-16px-klein", [klein]);
if (sizes.variants.length < 5) fail("marke-varianten", sizes.variants);
if (sizes.clearance !== "0.5") fail("marke-abstand", [sizes.clearance]);
if (!sizes.hasDo || !sizes.hasDont) fail("marke-regeln", [sizes.hasDo, sizes.hasDont]);

// Angemeldete Marke an den Einsatzstellen.
await visit(phone, "start-390", "/", { screenshot: "start-390", wait: 900 });
const welcomeBtn = phone.getByRole("button", { name: /Los geht/i });
if (await welcomeBtn.count()) {
  await welcomeBtn.first().click();
  await sleep(1100);
  await phone.screenshot({ path: `${OUT}/start-390.png`, fullPage: false });
}

// Startseite: Marke im Kopf sichtbar (nicht nur irgendwo).
const startBrand = await phone.evaluate(() => {
  const el = document.querySelector(".start__brand");
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: Math.round(r.top), left: Math.round(r.left), w: Math.round(r.width), h: Math.round(r.height) };
});
report.cases["start-390"].headBrand = startBrand;
if (!startBrand || startBrand.h < 16 || startBrand.top > 180) fail("start-kopf-marke", [startBrand]);

await visit(phone, "mehr-390", "/mehr", { screenshot: "mehr-390" });
await visit(tv, "tv-buehne-1920", "/tv/buehne", { screenshot: "tv-buehne-1920", wait: 2400 });

// TV-Bühne: Ecke dezent (klein, rechts oben, unter der Uhr, nicht bildfüllend).
const corner = await tv.evaluate(() => {
  const el = document.querySelector(".tvb__brandcorner");
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { top: Math.round(r.top), right: Math.round(window.innerWidth - r.right), w: Math.round(r.width), h: Math.round(r.height), opacity: Number(getComputedStyle(el).opacity) };
});
report.cases["tv-buehne-1920"].corner = corner;
if (!corner || corner.w > 360 || corner.top > 120 || corner.top < 60 || corner.right > 80 || corner.opacity > 0.95) fail("tv-ecke", [corner]);

await visit(tv, "tv-koppeln-1920", "/tv/koppeln", { screenshot: "tv-koppeln-1920" });


// PWA / Manifest / Assets laden 200.
await visit(phone, "dev-marke-1920", "/dev/marke", { screenshot: "marke-1920" });
await phone.setViewportSize(tvView);
await phone.goto(`${BASE}/dev/marke`, { waitUntil: "domcontentloaded" });
await sleep(500);
const wideSizes = await phone.evaluate(() => {
  const el = document.querySelector('[data-brand-size="16"]');
  const r = el?.getBoundingClientRect();
  return r ? { w: Math.round(r.width), h: Math.round(r.height) } : null;
});
report.cases["dev-marke-1920"].size16Box = wideSizes;
await phone.screenshot({ path: `${OUT}/marke-1920.png`, fullPage: false });
await phone.setViewportSize(phoneView);

const urls = [
  ["manifest", "/manifest.webmanifest", "json"],
  ["brand-mark-svg", "/brand/hausboard-mark.svg", "svg"],
  ["brand-wordmark-svg", "/brand/hausboard-wordmark.svg", "svg"],
  ["brand-full-svg", "/brand/hausboard-full.svg", "svg"],
  ["icon-192-url", "/icons/icon-192.png", "png"],
  ["icon-512-url", "/icons/icon-512.png", "png"],
  ["icon-maskable-url", "/icons/icon-maskable-512.png", "png"],
  ["splash-url", "/icons/splash-1170x2532.png", "png"],
];
for (const [key, url, kind] of urls) {
  const response = await anon.request.get(`${BASE}${url}`);
  const status = response.status();
  const body = await response.body();
  const item = { key, url, status, bytes: body.length, kind };
  if (kind === "json" && status === 200) {
    try {
      const manifest = JSON.parse(body.toString("utf8"));
      const icons = manifest.icons ?? [];
      item.icons = icons.map((i) => ({ src: i.src, sizes: i.sizes, purpose: i.purpose }));
      item.has192 = icons.some((i) => i.sizes === "192x192" && i.src.includes("icon-192.png"));
      item.has512 = icons.some((i) => i.sizes === "512x512" && String(i.purpose).includes("any"));
      item.hasMaskable = icons.some((i) => i.sizes === "512x512" && String(i.purpose).includes("maskable"));
      if (!item.has192 || !item.has512 || !item.hasMaskable) fail("manifest-icons", [item.icons]);
    } catch (error) {
      fail("manifest-json", [String(error)]);
    }
  }
  if (kind === "svg" && status === 200) {
    const raw = body.toString("utf8");
    if (/<text\b/i.test(raw)) fail(`${key}-text`, ["text"]);
    if (/(?:href|src|url)\s*=\s*["'](?!#)(https?:)?\/\//i.test(raw)) fail(`${key}-fremd`, ["url"]);
  }
  if (kind === "png" && status === 200) {
    item.isPng = body.subarray(1, 4).toString("ascii") === "PNG";
    if (body.length > 28) item.w = body.readUInt32BE(16);
    if (body.length > 28) item.h = body.readUInt32BE(20);
    if (!item.isPng) fail(`${key}-png`, ["kein PNG"]);
  }
  report.assets[key] = item;
  report.cases[key] = { key, url, status, bytes: body.length, screenshot: null };
  console.log("ASSET", key, JSON.stringify({ status, bytes: body.length, icons: item.icons?.length }));
  if (status !== 200) fail(`${key}-status`, [status]);
}

// Keine Fremd-URLs in sichtbaren Marken-SVGs der Seite.
const domSvg = await anon.evaluate(() => {
  const svgs = [...document.querySelectorAll('svg[data-brand-mark="true"], svg[data-brand-wordmark="true"]')];
  const ts = [...document.querySelectorAll("svg")].filter((s) => s.querySelector("text")).length;
  const dups = [];
  for (const svg of svgs) {
    const ds = [...svg.querySelectorAll("path")].map((p) => p.getAttribute("d"));
    if (new Set(ds).size !== ds.length) dups.push(ds.length);
  }
  return { markSvgs: document.querySelectorAll('svg[data-brand-mark="true"]').length, wordSvgs: document.querySelectorAll('svg[data-brand-wordmark="true"]').length, svgWithText: ts, duplicatePathSvgs: dups.length };
});
report.markeDom = domSvg;
if (domSvg.svgWithText) fail("dom-svg-text", [domSvg.svgWithText]);
if (domSvg.duplicatePathSvgs) fail("dom-svg-doppelt", [domSvg.duplicatePathSvgs]);

report.summary = {
  faelle: Object.keys(report.cases).length,
  seiten: Object.values(report.cases).filter((c) => c.url && !c.url.includes("/brand/") && !c.url.includes("/icons/") && !c.url.includes("/manifest") && !c.url.includes("/brand-")).length,
  svgDateien: report.svgSummary.files,
  svgText: report.svgSummary.textElements,
  svgFremd: report.svgSummary.foreignUrls,
  svgDoppelt: report.svgSummary.duplicatePaths,
  bildmarkePfade: report.svgSummary.markPaths,
  wortmarkePfade: report.svgSummary.wordmarkPaths,
  icon192: Boolean(pngs["icon-192"]?.w === 192),
  icon512: Boolean(pngs["icon-512"]?.w === 512),
  maskable512: Boolean(pngs["icon-maskable-512"]?.w === 512),
  wortmarke16Px: klein ? `${klein.w}x${klein.h} px, Strich ${klein.strokePx} px` : null,
  kontrast: report.contrast,
  fehler: failures.length,
};
report.failures = failures;
fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
console.log("SUMMARY", JSON.stringify(report.summary));
if (failures.length) console.log("FAILURES", JSON.stringify(failures).slice(0, 4000));
await browser.close();
process.exitCode = failures.length ? 1 : 0;
