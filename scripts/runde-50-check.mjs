#!/usr/bin/env node
/**
 * Runde 50 – Messfehler der Abnahme nachmessen.
 * Misst dieselben 21 Seiten x 3 Größen wie scripts/runde-48-check.mjs
 * (Handy 390x844, Laptop 1280x720, TV 1920x1080) gegen den Produktions-Build.
 * Zahlen: screenshots/runde-50/messung.json; Exit 0 nur ohne Verstöße.
 */
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const AUTH_STATE = process.env.AUTH_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = "screenshots/runde-50";
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGES = [
  "/", "/haus", "/haus/3d", "/woche", "/tag", "/packs", "/packs/sammlung", "/essen",
  "/essen/kisten", "/einstellungen", "/mehr", "/familieparty", "/familieparty/brett",
  "/tv", "/tv/buehne", "/tv/haus", "/tv/familieparty", "/tv/spiele",
  "/dev/styleguide", "/dev/marke", "/dev/artbibel",
];
const VIEWPORTS = [
  { key: "handy", width: 390, height: 844, minFont: 16, minTarget: 44 },
  { key: "laptop", width: 1280, height: 720, minFont: 16, minTarget: 44 },
  { key: "tv", width: 1920, height: 1080, minFont: 28, minTarget: 56 },
];
const SHOTS = new Set(["handy /tv", "handy /tv/buehne", "handy /tv/haus", "handy /dev/marke", "laptop /dev/marke", "laptop /tag", "laptop /packs/sammlung", "laptop /essen/kisten", "laptop /dev/styleguide", "laptop /familieparty", "laptop /einstellungen", "handy /dev/artbibel"]);
const MEASURE = () => {
  const palette = ["rgb(11, 13, 16)", "rgb(201, 162, 39)", "rgb(242, 239, 233)", "rgb(154, 163, 173)"];
  const parse = (value) => {
    const m = String(value).match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\)/);
    if (!m) return null;
    return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  };
  const blend = (top, bottom) => ({ r: top.r * top.a + bottom.r * (1 - top.a), g: top.g * top.a + bottom.g * (1 - top.a), b: top.b * top.a + bottom.b * (1 - top.a), a: 1 });
  const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
  const visible = (el) => {
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
  };
  const bgOf = (el) => {
    let cur = el; let bg = { r: 11, g: 13, b: 16, a: 1 }; const stack = [];
    while (cur) { const c = parse(getComputedStyle(cur).backgroundColor); if (c && c.a > 0) stack.push(c); cur = cur.parentElement; }
    for (let i = stack.length - 1; i >= 0; i -= 1) bg = blend(stack[i], bg);
    return bg;
  };
  const root = document.body;
  const fonts = []; const lowContrast = []; const cut = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node;
  while ((node = walker.nextNode())) {
    const text = (node.textContent ?? "").trim();
    if (!text) continue;
    const el = node.parentElement;
    if (!el || !visible(el)) continue;
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    fonts.push(size);
    const fg0 = parse(cs.color);
    if (fg0) {
      const bg = bgOf(el);
      const fg = fg0.a < 1 ? blend(fg0, bg) : fg0;
      const cr = ratio(fg, bg);
      if (cr < 4.5) lowContrast.push({ text: text.slice(0, 34), ratio: +cr.toFixed(2), size });
    }
    // Abgeschnitten: Text in einem Element mit overflow hidden/clip oder nowrap,
    // dessen Inhalt größer als der sichtbare Kasten ist.
    let p = el;
    for (let depth = 0; p && depth < 4; depth += 1, p = p.parentElement) {
      const pcs = getComputedStyle(p);
      const overflow = pcs.overflowX + pcs.overflowY;
      if (p.scrollWidth > p.clientWidth + 2 && /hidden|clip/.test(overflow) && p.clientWidth > 0) {
        cut.push({ text: text.slice(0, 34), tag: p.tagName.toLowerCase(), scrollW: p.scrollWidth, clientW: p.clientWidth });
        break;
      }
    }
  }
  const targets = [...root.querySelectorAll("a[href], button, input, select, textarea, [role='button'], [role='switch'], [tabindex]:not([tabindex='-1'])")]
    .filter(visible)
    .map((el) => { const b = el.getBoundingClientRect(); return { tag: el.tagName.toLowerCase(), w: Math.round(b.width), h: Math.round(b.height), label: (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 36) }; });
  const computed = new Set();
  for (const el of root.querySelectorAll("*")) {
    if (!(el instanceof Element) || !visible(el)) continue;
    const cs = getComputedStyle(el);
    const keys = ["color", "backgroundColor", "borderTopColor", "borderBottomColor"];
    const paintedSvg = ["path", "rect", "circle", "ellipse", "polyline", "polygon", "text", "tspan", "use"];
    const inDefs = el.closest("defs, pattern, clipPath, mask, filter, linearGradient, radialGradient");
    if (el instanceof SVGElement && !inDefs && paintedSvg.includes(el.tagName.toLowerCase())) keys.push("stroke", "fill");
    if (el instanceof SVGElement && !inDefs && el.tagName.toLowerCase() === "line") keys.push("stroke");
    for (const key of keys) {
      const v = cs[key];
      if (!v || v === "none") continue;
      const p = parse(v);
      if (!p || p.a <= 0.01) continue;
      if (key.startsWith("border")) {
        const widthKey = key.replace("Color", "Width");
        if (parseFloat(cs[widthKey]) === 0) continue;
      }
      if (el instanceof SVGElement && p.r === 0 && p.g === 0 && p.b === 0 && !el.hasAttribute(key) && !el.style[key]) continue;
      if (!palette.includes(`rgb(${p.r}, ${p.g}, ${p.b})`)) computed.add(v);
    }
  }
  const textAll = (document.body.innerText ?? "");
  const emojis = textAll.match(/\p{Extended_Pictographic}/gu) ?? [];
  return {
    status: 0,
    scrollX: document.documentElement.scrollWidth > window.innerWidth + 1,
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    scrollY: document.documentElement.scrollHeight > window.innerHeight + 1,
    scrollH: document.documentElement.scrollHeight,
    innerH: window.innerHeight,
    minFont: fonts.length ? Math.min(...fonts) : 0,
    targetCount: targets.length,
    smallTargets: targets.filter((t) => t.w < 44 || t.h < 44).slice(0, 4),
    lowContrastCount: lowContrast.length,
    lowContrast: lowContrast.slice(0, 4),
    cutCount: cut.length,
    cut: cut.slice(0, 4),
    altColors: [...computed].slice(0, 6),
    altColorCount: computed.size,
    emojiCount: emojis.length,
    emoji: emojis.slice(0, 4),
    title: document.title,
  };
};

const browser = await chromium.launch({ headless: true });
const report = { generatedAt: new Date().toISOString(), base: BASE, pages: {}, totals: {}, screenshots: [], failures: [] };
const totals = { measurements: 0, violations: { status: 0, overflowX: 0, overflowYtv: 0, cut: 0, minFont: 0, minTarget: 0, contrast: 0, altColor: 0, emoji: 0, console: 0 }, pagesWithViolation: 0, maxOverflowX: 0, maxCut: 0, minFontAll: 99, maxContrast: 0, maxAlt: 0 };
for (const vp of VIEWPORTS) {
  const contexts = {};
  for (const tvState of [false, true]) {
    const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, storageState: tvState ? TV_STATE : AUTH_STATE });
    const page = await ctx.newPage(); page.setDefaultTimeout(9000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 180)));
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 180)); });
    contexts[tvState ? "tv" : "normal"] = { ctx, page, errors };
  }
  for (const route of PAGES) {
    const isTvRoute = route.startsWith("/tv");
    const { page, errors } = contexts[isTvRoute ? "tv" : "normal"];
    const minFontLimit = vp.key === "tv" && isTvRoute ? 28 : 16;
    const minTargetLimit = vp.key === "tv" && isTvRoute ? 56 : 44;
    errors.length = 0;
    let status = 0; let finalUrl = "";
    try {
      const res = await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 20000 });
      status = res?.status() ?? 0;
      finalUrl = page.url().replace(BASE, "");
      await sleep(route.startsWith("/tv") || route === "/familieparty/brett" || route === "/familieparty" ? 700 : 350);
    } catch (e) { status = 0; finalUrl = String(e).slice(0, 120); }
    let m;
    try { m = await page.evaluate(MEASURE); } catch (e) { m = { error: String(e).slice(0, 100) }; }
    m.status = status; m.finalUrl = finalUrl; m.consoleErrors = errors.slice(0, 4);
    const key = `${vp.key} ${route}`;
    report.pages[key] = m;
    totals.measurements += 1;
    const v = { status: status !== 200, overflowX: Boolean(m.scrollX), overflowYtv: vp.key === "tv" && isTvRoute && Boolean(m.scrollY), cut: (m.cutCount ?? 0) > 0, minFont: (m.minFont ?? 0) < minFontLimit, minTarget: (m.smallTargets ?? []).some((t) => t.w < minTargetLimit || t.h < minTargetLimit), contrast: (m.lowContrastCount ?? 0) > 0, altColor: (m.altColorCount ?? 0) > 0, emoji: (m.emojiCount ?? 0) > 0, console: (m.consoleErrors ?? []).length > 0 };
    for (const [k, bad] of Object.entries(v)) if (bad) totals.violations[k] += 1;
    if (Object.values(v).some(Boolean)) totals.pagesWithViolation += 1;
    totals.maxOverflowX = Math.max(totals.maxOverflowX, m.scrollX ? (m.scrollW - m.innerW) : 0);
    totals.maxCut = Math.max(totals.maxCut, m.cutCount ?? 0);
    totals.minFontAll = Math.min(totals.minFontAll, m.minFont ?? 99);
    totals.maxContrast = Math.max(totals.maxContrast, m.lowContrastCount ?? 0);
    totals.maxAlt = Math.max(totals.maxAlt, m.altColorCount ?? 0);
    if (SHOTS.has(key)) {
      const name = `${vp.key}${route.replaceAll("/", "-") || "-start"}.png`;
      await page.screenshot({ path: `${OUT}/${name}`, fullPage: false });
      report.screenshots.push(name);
    }
    console.log("SEITE", key, "status", status, "overflowX", Boolean(m.scrollX), "scrollX", m.scrollX ? m.scrollW - m.innerW : 0, "minFont", m.minFont, "smallTargets", (m.smallTargets ?? []).length, "contrast", m.lowContrastCount, "alt", m.altColorCount, "emoji", m.emojiCount, "cut", m.cutCount, "errors", (m.consoleErrors ?? []).length, "final", finalUrl);
  }
  await contexts.normal.ctx.close(); await contexts.tv.ctx.close();
}
report.totals = { ...totals, pages: PAGES.length, viewports: VIEWPORTS.map((v) => `${v.width}x${v.height}`) };
for (const [k, n] of Object.entries(totals.violations)) if (n > 0) { report.failures.push({ art: k, anzahl: n }); console.log("FAIL", k, n); }
console.log("SUMMARY", JSON.stringify({ seiten: PAGES.length, groessen: VIEWPORTS.length, messungen: totals.measurements, verstoesseJeArt: totals.violations, seitenMitVerstoss: totals.pagesWithViolation, maxOverflowX: totals.maxOverflowX, maxAbgeschnitten: totals.maxCut, minSchrift: totals.minFontAll, maxKontrast: totals.maxContrast, maxAltfarben: totals.maxAlt, screenshots: report.screenshots.length, fehler: report.failures.length }));
fs.writeFileSync(`${OUT}/messung.json`, JSON.stringify(report, null, 2));
await browser.close();
process.exit(report.failures.length ? 1 : 0);
