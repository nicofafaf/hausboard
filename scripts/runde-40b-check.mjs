#!/usr/bin/env node
/**
 * Runde 40 – Teil B: die restlichen alten Handy-Seiten auf der gemeinsamen hb-Schicht.
 *
 *   BASE=http://127.0.0.1:3012 FAMILY_STATE=tmp/r32-family-state.json \
 *   node scripts/runde-40-check.mjs
 *
 * Prüft /meine, /chronik, /muell, /packs, /essen/budget, /essen/kisten und
 * /essen/sammlung bei 390x844 und 360x800: Status, Überläufe, Querscrollen,
 * kleinster Text, kleinste Ziele, Kontrast, Altfarben, Einzelzeichen-Zeilen.
 * Zusätzlich: Zustände normal/leer/laden/Fehler je Seite, CSS-Scan der
 * Seiten-Dateien auf Fremdfarben, verbotene CSS-Funktionen und Glas.
 *
 * Schreibt screenshots/runde-40bb/messung.json und die PNGs.
 */
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const FAMILY_STATE = process.env.FAMILY_STATE ?? "tmp/r32-family-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-40b";
const JSON_OUT = process.env.OUT_JSON ?? `${OUT}/messung.json`;
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const failures = [];
const fail = (key, reasons) => failures.push({ key, reasons });

const PAGES = [
  { id: "meine", path: "/meine", page: "app/(shell)/meine/page.tsx", css: "app/(shell)/meine/meine.css" },
  { id: "chronik", path: "/chronik", page: "app/chronik/page.tsx", css: "app/chronik/chronik.css" },
  { id: "muell", path: "/muell", page: "app/(shell)/muell/page.tsx", css: "app/(shell)/muell/muell.css" },
  { id: "packs", path: "/packs", page: "app/packs/page.tsx", css: "app/packs/packs.css" },
  { id: "budget", path: "/essen/budget", page: "app/essen/budget/page.tsx", css: "app/essen/essen-budget-fix.css" },
  { id: "kisten", path: "/essen/kisten", page: "app/essen/kisten/page.tsx", css: "app/essen/kisten/kisten.css" },
  { id: "sammlung", path: "/essen/sammlung", page: "app/essen/sammlung/page.tsx", css: "app/essen/sammlung/kochbuch.css" },
];
const SHARED_CSS = [
  "app/essen/essen.css",
  "app/essen/essen-welle-e.css",
  "app/wochenpack.css",
  "components/essen/budget.css",
  "components/essen/collection.css",
  "components/packs/dishsheet.css",
];
const VIEWPORTS = [
  { width: 390, height: 844 },
  { width: 360, height: 800 },
];

const PALETTE = [
  [11, 13, 16],
  [201, 162, 39],
  [242, 239, 233],
  [154, 163, 173],
];
const PALETTE_HEX = ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"];

/* ---------- Skript-Scan der Seiten-Dateien -------------------------------- */
function scanFile(file, isCss) {
  if (!fs.existsSync(file)) return { file, exists: false, foreign: 0, oldBlueNeon: 0, glass: 0, parser: { has: 0, colorMix: 0, oklch: 0, container: 0 } };
  const raw = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const foreign = [];
  for (const m of raw.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const token = m[0].toLowerCase();
    const base = token.length === 4 ? `#${token[1]}${token[1]}${token[2]}${token[2]}${token[3]}${token[3]}` : token.slice(0, 7);
    if (!PALETTE_HEX.includes(base)) foreign.push({ color: token, line: raw.slice(0, m.index).split("\n").length });
  }
  for (const m of raw.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
    const rgb = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (!PALETTE.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2])) {
      foreign.push({ color: `rgb(${rgb.join(", ")})`, line: raw.slice(0, m.index).split("\n").length });
    }
  }
  const oldBlueNeon = foreign.filter((item) => {
    const rgb = item.color.startsWith("#")
      ? [parseInt(item.color.slice(1, 3), 16), parseInt(item.color.slice(3, 5), 16), parseInt(item.color.slice(5, 7), 16)]
      : item.color.match(/\d+/g).slice(0, 3).map(Number);
    const [r, g, b] = rgb;
    const blueish = b > r + 25 && b > g + 5 && b > 60;
    const turquoise = g > 180 && b > 140 && r < 160;
    const neon = r > 215 && g > 180 && b < 90 && !(r >= 195 && r <= 210 && g >= 155 && g <= 170 && b >= 30 && b <= 50);
    return blueish || turquoise || neon;
  }).length;
  const parser = isCss
    ? {
        has: (raw.match(/:has\(/g) || []).length,
        colorMix: (raw.match(/color-mix\(/g) || []).length,
        oklch: (raw.match(/oklch\(/g) || []).length,
        container: (raw.match(/@container/g) || []).length,
      }
    : { has: 0, colorMix: 0, oklch: 0, container: 0 };
  const glass = isCss ? (raw.match(/backdrop-filter|filter:\s*blur\(/g) || []).length : 0;
  return { file, exists: true, foreign: foreign.length, foreignSamples: foreign.slice(0, 8), oldBlueNeon, glass, parser };
}
const scanFiles = [...PAGES.flatMap((p) => [scanFile(p.css, true), scanFile(p.page, false)]), ...SHARED_CSS.map((f) => scanFile(f, true))];
const cssScan = scanFiles.filter((item) => item.file.endsWith(".css"));
const cssForeign = cssScan.reduce((sum, item) => sum + item.foreign, 0);
const pageTsxForeign = scanFiles.filter((item) => !item.file.endsWith(".css")).reduce((sum, item) => sum + item.foreign, 0);
const cssOldBlueNeon = cssScan.reduce((sum, item) => sum + item.oldBlueNeon, 0);
const cssGlass = cssScan.reduce((sum, item) => sum + item.glass, 0);
const cssParser = cssScan.reduce(
  (sum, item) => ({
    has: sum.has + (item.parser?.has ?? 0),
    colorMix: sum.colorMix + (item.parser?.colorMix ?? 0),
    oklch: sum.oklch + (item.parser?.oklch ?? 0),
    container: sum.container + (item.parser?.container ?? 0),
  }),
  { has: 0, colorMix: 0, oklch: 0, container: 0 },
);
if (cssForeign + pageTsxForeign > 0) fail("skript-altfarben", scanFiles.filter((item) => item.foreign > 0));
if (cssOldBlueNeon > 0) fail("skript-neon", cssScan.filter((item) => item.oldBlueNeon > 0));
if (cssGlass > 0) fail("skript-glas", cssScan.filter((item) => item.glass > 0));
if (cssParser.has || cssParser.colorMix || cssParser.oklch || cssParser.container) fail("skript-parser", cssParser);

/* ---------- Browser-Messung ---------------------------------------------- */

async function measure(browser, pageInfo, width, height, shotName) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    storageState: fs.existsSync(FAMILY_STATE) ? FAMILY_STATE : undefined,
  });
  try {
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {}
    });
    const page = await ctx.newPage();
    const response = await page.goto(`${BASE}${pageInfo.path}`, { waitUntil: "domcontentloaded" });
    await sleep(900);
    const data = await page.evaluate((palette) => {
      const isVisible = (el) => {
        const rect = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return rect.width > 1 && rect.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.02 && !el.closest('[aria-hidden="true"]');
      };
      const parseColor = (raw) => {
        if (!raw) return null;
        const s = raw.trim().toLowerCase();
        if (s === "transparent") return { r: 0, g: 0, b: 0, a: 0 };
        const hex = s.match(/^#([0-9a-f]{6})$/);
        if (hex) return { r: parseInt(hex[1].slice(0, 2), 16), g: parseInt(hex[1].slice(2, 4), 16), b: parseInt(hex[1].slice(4, 6), 16), a: 1 };
        const m = s.match(/^rgba?\(([^)]+)\)$/);
        if (!m) return null;
        const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        if (parts.length < 3 || parts.some((v) => Number.isNaN(v))) return null;
        return { r: parts[0], g: parts[1], b: parts[2], a: parts.length > 3 ? parts[3] : 1 };
      };
      const blend = (top, bottom) => {
        const a = Math.max(0, Math.min(1, top.a ?? 1));
        return {
          r: top.r * a + bottom.r * (1 - a),
          g: top.g * a + bottom.g * (1 - a),
          b: top.b * a + bottom.b * (1 - a),
          a: 1,
        };
      };
      const channel = (value) => {
        const c = value / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      const luminance = (c) => 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b);
      const ratio = (a, b) => {
        const l1 = luminance(a);
        const l2 = luminance(b);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };

      const textEls = [...document.querySelectorAll("body *")].filter(
        (el) => isVisible(el) && !el.closest("script,style,noscript,svg") && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()),
      );

      /* 1. Einzelzeichen-Zeilen: Zeichen mit Range messen und nach top gruppieren. */
      let singleCharLines = 0;
      const singleSamples = [];
      for (const el of textEls) {
        const text = [...el.childNodes]
          .filter((node) => node.nodeType === 3)
          .map((node) => node.textContent || "")
          .join("");
        const chars = text.replace(/\s/g, "");
        if (chars.length < 4) continue;
        const rects = [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let node;
        while ((node = walker.nextNode())) {
          const value = node.textContent || "";
          for (let i = 0; i < value.length; i += 1) {
            if (/\s/.test(value[i])) continue;
            const range = document.createRange();
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            const r = range.getBoundingClientRect();
            if (r.width > 0 && r.height > 0) rects.push({ ch: value[i], top: Math.round(r.top / 2) * 2 });
          }
        }
        const rows = new Map();
        for (const item of rects) {
          if (!rows.has(item.top)) rows.set(item.top, []);
          rows.get(item.top).push(item.ch);
        }
        const lines = [...rows.values()].map((letters) => letters.join(""));
        if (lines.length > 1) {
          for (const line of lines) {
            if (line.length === 1) {
              singleCharLines += 1;
              if (singleSamples.length < 8) singleSamples.push({ text: text.trim().slice(0, 40), line });
            }
          }
        }
      }

      /* 2. Überläufe. */
      const doc = document.documentElement;
      const overflowX = Math.max(doc.scrollWidth, document.body.scrollWidth) > window.innerWidth + 1;
      const overflowing = [];
      for (const el of [...document.querySelectorAll("body *")].filter(isVisible)) {
        const rect = el.getBoundingClientRect();
        if (rect.right > window.innerWidth + 1 || rect.left < -1) {
          if (overflowing.length < 12) {
            overflowing.push({
              tag: el.tagName,
              cls: (el.className || "").toString().slice(0, 50),
              left: Math.round(rect.left),
              right: Math.round(rect.right),
              text: (el.textContent || "").trim().slice(0, 30),
            });
          }
        }
      }
      const internalOverflow = [];
      for (const el of textEls) {
        if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflowX !== "visible") {
          if (internalOverflow.length < 8) internalOverflow.push({ cls: (el.className || "").toString().slice(0, 40), text: (el.textContent || "").trim().slice(0, 30), sw: el.scrollWidth, cw: el.clientWidth });
        }
      }

      /* 3. Kleinster Text und kleinste Ziele. */
      const texts = textEls.map((el) => ({
        px: parseFloat(getComputedStyle(el).fontSize),
        text: (el.textContent || "").trim().slice(0, 30),
        cls: (el.className || "").toString().slice(0, 40),
      }));
      const minText = texts.length ? Math.min(...texts.map((item) => item.px)) : 0;
      const smallText = texts.filter((item) => item.px < 16).slice(0, 8);
      const targets = [...document.querySelectorAll('a[href],button,summary,input,select,textarea,[role="button"]')]
        .filter(isVisible)
        .map((el) => {
          const rect = el.getBoundingClientRect();
          return { tag: el.tagName, cls: (el.className || "").toString().slice(0, 40), w: Math.round(rect.width), h: Math.round(rect.height), text: (el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 24) };
        });
      const minTargetW = targets.length ? Math.min(...targets.map((t) => t.w)) : 0;
      const minTargetH = targets.length ? Math.min(...targets.map((t) => t.h)) : 0;
      const smallTargets = targets.filter((t) => t.h < 44 || t.w < 44).slice(0, 8);

      /* 4. Kontrast. */
      const bgFor = (el) => {
        const layers = [];
        let cur = el;
        while (cur && cur !== document.documentElement) {
          const cs = getComputedStyle(cur);
          const c = parseColor(cs.backgroundColor);
          if (c && c.a > 0.01) layers.push(c);
          if (cur === document.body) break;
          cur = cur.parentElement;
        }
        let result = { r: 11, g: 13, b: 16, a: 1 };
        for (const layer of layers.reverse()) result = blend(layer, result);
        return result;
      };
      let contrastChecked = 0;
      const contrastFailures = [];
      let minNormal = 99;
      let minLarge = 99;
      for (const el of textEls) {
        const cs = getComputedStyle(el);
        const fg = parseColor(cs.color);
        if (!fg || fg.a === 0) continue;
        const bg = bgFor(el);
        const composed = blend(fg, bg);
        const r = ratio(composed, bg);
        const px = parseFloat(cs.fontSize);
        const weight = parseInt(cs.fontWeight, 10) || 400;
        const large = px >= 24 || (px >= 18.66 && weight >= 700);
        const need = large ? 3 : 4.5;
        contrastChecked += 1;
        if (large) minLarge = Math.min(minLarge, r);
        else minNormal = Math.min(minNormal, r);
        if (r < need && contrastFailures.length < 10) {
          contrastFailures.push({
            text: (el.textContent || "").trim().slice(0, 32),
            cls: (el.className || "").toString().slice(0, 40),
            px,
            ratio: Math.round(r * 100) / 100,
            need,
            fg: cs.color,
            bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
          });
        }
      }

      /* 5. Berechnete Altfarben. */
      const paletteOk = (c) => palette.some((p) => p[0] === c[0] && p[1] === c[1] && p[2] === c[2]);
      const rawColors = (value) => (value || "").match(/rgba?\([^)]+\)/g) || [];
      const foreignColors = [];
      for (const el of [...document.querySelectorAll("body *")].filter(isVisible)) {
        const cs = getComputedStyle(el);
        const props = ["color", "backgroundColor", "borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor", "outlineColor"];
        if (el.tagName.toLowerCase() === "svg" || el.closest("svg")) props.push("fill", "stroke");
        for (const prop of props) {
          if (prop.startsWith("border") && parseFloat(cs[prop.replace("Color", "Width")] || "0") === 0) continue;
          if (prop === "outlineColor" && (cs.outlineStyle === "none" || parseFloat(cs.outlineWidth) === 0)) continue;
          for (const token of rawColors(cs[prop])) {
            const c = parseColor(token);
            if (!c || c.a === 0) continue;
            const rgb = [Math.round(c.r), Math.round(c.g), Math.round(c.b)];
            if (!paletteOk(rgb) && foreignColors.length < 20) {
              foreignColors.push({ prop, color: token, cls: (el.className || "").toString().slice(0, 45), tag: el.tagName, text: (el.textContent || "").trim().slice(0, 24) });
            }
          }
        }
      }
      const uniqueForeignColors = [...new Set(foreignColors.map((item) => item.color))];
      const visibleLinks = [...document.querySelectorAll('a[href]')].filter(isVisible).map((a) => ({
        href: a.getAttribute("href"),
        text: (a.textContent || a.getAttribute("aria-label") || "").trim().slice(0, 30),
      }));
      const visibleButtons = [...document.querySelectorAll('button,[role="button"],input[type="submit"]')].filter(isVisible).length;
      const ariaLive = [...document.querySelectorAll("[aria-live], [role='status'], [role='alert']")].filter(isVisible).length;

      return {
        viewport: `${innerWidth}x${innerHeight}`,
        bodyClass: document.body.className,
        route: location.pathname,
        singleCharLines,
        singleSamples,
        overflows: { docOverflowX: overflowX, elements: overflowing, internal: internalOverflow },
        text: { count: texts.length, minPx: minText, small: smallText },
        targets: { count: targets.length, minW: minTargetW, minH: minTargetH, small: smallTargets },
        contrast: {
          checked: contrastChecked,
          failures: contrastFailures,
          minNormal: minNormal === 99 ? null : Math.round(minNormal * 100) / 100,
          minLarge: minLarge === 99 ? null : Math.round(minLarge * 100) / 100,
        },
        colors: { foreignCount: foreignColors.length, uniqueForeign: uniqueForeignColors, samples: foreignColors },
        a11y: { links: visibleLinks.slice(0, 8), linkCount: visibleLinks.length, buttonCount: visibleButtons, ariaLive },
      };
    }, PALETTE);
    data.status = response?.status() ?? 0;
    data.page = pageInfo.id;
    data.path = pageInfo.path;
    if (shotName) await page.screenshot({ path: `${OUT}/${shotName}` });
    return data;
  } finally {
    await ctx.close();
  }
}

async function measureStates(browser, pageInfo) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: fs.existsSync(FAMILY_STATE) ? FAMILY_STATE : undefined,
  });
  try {
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {}
    });
    const page = await ctx.newPage();
    const result = {};
    for (const kind of ["normal", "laden", "leer", "fehler"]) {
      const url = kind === "normal" ? `${BASE}${pageInfo.path}` : `${BASE}${pageInfo.path}?zustand=${kind}`;
      const response = await page.goto(url, { waitUntil: "domcontentloaded" });
      await sleep(500);
      const info = await page.evaluate((k) => {
        const probe = k === "normal" ? document.querySelector("[data-zustand-kind]") : document.querySelector(`[data-zustand-kind="${k}"]`);
        const live = [...document.querySelectorAll("[aria-live], [role='status'], [role='alert'], [data-zustand-kind]")].filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.height > 1;
        }).length;
        const text = probe ? (probe.textContent || "").replace(/\s+/g, " ").trim().slice(0, 160) : "";
        return { overlay: k === "normal" ? !probe : Boolean(probe), ariaLive: live, text };
      }, kind);
      result[kind] = { status: response?.status() ?? 0, ...info };
    }
    return result;
  } finally {
    await ctx.close();
  }
}

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const cases = [];
const stateCases = {};
for (const pageInfo of PAGES) {
  for (const vp of VIEWPORTS) {
    const shot = `${pageInfo.id}-${vp.width}x${vp.height}.png`;
    cases.push(await measure(browser, pageInfo, vp.width, vp.height, shot));
  }
  stateCases[pageInfo.id] = await measureStates(browser, pageInfo);
}
await browser.close();

for (const item of cases) {
  if (item.status !== 200) fail("status", { page: item.page, viewport: item.viewport, status: item.status });
  if (item.singleCharLines > 0) fail("einzelzeichen", { page: item.page, viewport: item.viewport, count: item.singleCharLines, samples: item.singleSamples });
  if (item.overflows.docOverflowX || item.overflows.elements.length > 0 || item.overflows.internal.length > 0) fail("ueberlauf", { page: item.page, viewport: item.viewport, overflows: item.overflows });
  if (item.text.minPx < 16) fail("kleiner-text", { page: item.page, viewport: item.viewport, minPx: item.text.minPx, small: item.text.small });
  if (item.targets.small.length > 0) fail("kleine-ziele", { page: item.page, viewport: item.viewport, minH: item.targets.minH, minW: item.targets.minW, small: item.targets.small });
  if (item.contrast.failures.length > 0) fail("kontrast", { page: item.page, viewport: item.viewport, failures: item.contrast.failures });
  if (item.colors.foreignCount > 0) fail("altfarben", { page: item.page, viewport: item.viewport, colors: item.colors });
  if (item.a11y.linkCount === 0) fail("rückweg", { page: item.page, viewport: item.viewport, links: item.a11y.links });
  if (item.a11y.linkCount + item.a11y.buttonCount === 0) fail("aktion", { page: item.page, viewport: item.viewport });
}
for (const [id, states] of Object.entries(stateCases)) {
  for (const kind of ["normal", "laden", "leer", "fehler"]) {
    const s = states[kind];
    if (s.status !== 200 || !s.overlay) fail("zustand", { page: id, kind, state: s });
  }
  if (!(states.laden.ariaLive > 0) || !(states.fehler.ariaLive > 0)) fail("aria-live", { page: id, laden: states.laden.ariaLive, fehler: states.fehler.ariaLive });
}

const summary = {
  status: cases.every((c) => c.status === 200) ? 200 : 0,
  faelle: cases.length,
  einzelzeichenZeilen: cases.reduce((sum, c) => sum + c.singleCharLines, 0),
  ueberlaeufe: cases.reduce((sum, c) => sum + (c.overflows.docOverflowX ? 1 : 0) + c.overflows.elements.length + c.overflows.internal.length, 0),
  querscrollen: cases.filter((c) => c.overflows.docOverflowX).length,
  kleinsterText: Math.min(...cases.map((c) => c.text.minPx)),
  kleinstesZielH: Math.min(...cases.map((c) => c.targets.minH)),
  kleinstesZielW: Math.min(...cases.map((c) => c.targets.minW)),
  kontrastVerstoesse: cases.reduce((sum, c) => sum + c.contrast.failures.length, 0),
  kontrastNormalMin: Math.min(...cases.map((c) => c.contrast.minNormal ?? 99)),
  altfarben: cases.reduce((sum, c) => sum + c.colors.foreignCount, 0) + cssForeign + pageTsxForeign,
  altfarbenCss: cssForeign,
  altfarbenPageTsx: pageTsxForeign,
  altNeonBlau: cssOldBlueNeon,
  glas: cssGlass,
  parserReste: cssParser,
  zustaende: Object.fromEntries(
    Object.entries(stateCases).map(([id, s]) => [id, Object.fromEntries(Object.entries(s).map(([k, v]) => [k, { status: v.status, ok: v.overlay, ariaLive: v.ariaLive }]))]),
  ),
  screenshots: cases.map((c) => `${c.page}-${c.viewport}.png`),
  failures: failures.length,
};
const out = {
  rune: 40,
  teil: "B",
  zeit: new Date().toISOString(),
  base: BASE,
  pages: PAGES,
  cases,
  stateCases,
  scanFiles,
  cssScan,
  summary,
  failures,
};
fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));

for (const item of cases) {
  console.log(
    `FALL ${item.page} ${item.viewport} status=${item.status} einzelzeichen=${item.singleCharLines} ueberlauf=${item.overflows.docOverflowX || item.overflows.elements.length || item.overflows.internal.length} minText=${item.text.minPx} minZiel=${item.targets.minW}x${item.targets.minH} kontrast=${item.contrast.failures.length} (min ${item.contrast.minNormal}/${item.contrast.minLarge}) altfarben=${item.colors.foreignCount} ariaLive=${item.a11y.ariaLive}`,
  );
}
console.log("CSS", JSON.stringify(cssScan.map((c) => ({ file: c.file, foreign: c.foreign, old: c.oldBlueNeon, glass: c.glass, parser: c.parser }))));
console.log("ZUSTAENDE", JSON.stringify(summary.zustaende));
console.log("SUMMARY", JSON.stringify(summary));
if (failures.length) console.log("FAILURES", JSON.stringify(failures).slice(0, 4000));
process.exitCode = failures.length ? 1 : 0;
