#!/usr/bin/env node
/**
 * Runde 39 – /woche repariert und auf die neue Basis gezogen.
 *
 *   BASE=http://127.0.0.1:3012 FAMILY_STATE=tmp/r32-family-state.json \
 *   node scripts/runde-39-check.mjs
 *
 * Prüft /woche bei 390x844, 360x800 und 1280x800:
 *   - kein Buchstabe allein in einer Zeile (Titel fließen normal),
 *   - 0 Überläufe (Dokument und Elemente),
 *   - kleinster Text, kleinste Ziele, Kontrast,
 *   - 0 Altfarben (berechnet + strenge CSS-Dateien),
 *   - Screenshots bei 390x844 und 1280x800.
 *
 * Schreibt screenshots/runde-39/messung.json und die PNGs.
 */
import fs from "node:fs";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const FAMILY_STATE = process.env.FAMILY_STATE ?? "tmp/r32-family-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-39";
const JSON_OUT = process.env.OUT_JSON ?? `${OUT}/messung.json`;
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const failures = [];
const fail = (key, reasons) => failures.push({ key, reasons });

const PALETTE = [
  [11, 13, 16],
  [201, 162, 39],
  [242, 239, 233],
  [154, 163, 173],
];
const PALETTE_HEX = ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"];

/* ---------- CSS-Scan der Dateien, die /woche direkt gestalten ---------- */
const CSS_FILES = [
  "app/(shell)/woche/woche.css",
  "components/haushalt/deviceRotation.css",
  "components/zug/zug-panel.css",
  "components/week/woche-tv.css",
];
function scanCss(file) {
  if (!fs.existsSync(file)) return { file, exists: false, foreign: 0, oldBlueNeon: 0 };
  const raw = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  const foreign = [];
  for (const m of raw.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const token = m[0].toLowerCase();
    const base =
      token.length === 4
        ? `#${token[1]}${token[1]}${token[2]}${token[2]}${token[3]}${token[3]}`
        : token.slice(0, 7);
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
  const parser = {
    has: (raw.match(/:has\(/g) || []).length,
    colorMix: (raw.match(/color-mix\(/g) || []).length,
    oklch: (raw.match(/oklch\(/g) || []).length,
    container: (raw.match(/@container/g) || []).length,
  };
  return { file, exists: true, foreign: foreign.length, foreignSamples: foreign.slice(0, 8), oldBlueNeon, parser };
}
const cssScan = CSS_FILES.map(scanCss);
const cssForeign = cssScan.reduce((sum, item) => sum + item.foreign, 0);
const cssOldBlueNeon = cssScan.reduce((sum, item) => sum + item.oldBlueNeon, 0);
const cssParser = cssScan.reduce(
  (sum, item) => ({
    has: sum.has + (item.parser?.has ?? 0),
    colorMix: sum.colorMix + (item.parser?.colorMix ?? 0),
    oklch: sum.oklch + (item.parser?.oklch ?? 0),
    container: sum.container + (item.parser?.container ?? 0),
  }),
  { has: 0, colorMix: 0, oklch: 0, container: 0 },
);
if (cssForeign > 0) fail("css-altfarben", cssScan.filter((item) => item.foreign > 0));
if (cssOldBlueNeon > 0) fail("css-neon", cssScan.filter((item) => item.oldBlueNeon > 0));
if (cssParser.has || cssParser.colorMix || cssParser.oklch || cssParser.container) fail("css-parser", cssParser);

/* ---------- Browser-Messung ---------------------------------------------- */

async function measure(browser, width, height, shotName) {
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
    const response = await page.goto(`${BASE}/woche`, { waitUntil: "domcontentloaded" });
    await sleep(1400);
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
      const blend = (fg, bg) => ({
        r: fg.r * fg.a + bg.r * (1 - fg.a),
        g: fg.g * fg.a + bg.g * (1 - fg.a),
        b: fg.b * fg.a + bg.b * (1 - fg.a),
        a: 1,
      });
      const lum = (c) => {
        const f = (v) => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
      };
      const ratio = (a, b) => {
        const l1 = lum(a);
        const l2 = lum(b);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };

      const textEls = [...document.querySelectorAll("body *")].filter((el) => {
        if (!isVisible(el)) return false;
        if (el.closest("script,style,noscript,svg")) return false;
        return [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim());
      });

      /* 1. Einzelne Zeichen pro Zeile: Zeichen mit Range messen und nach top gruppieren. */
      let singleCharLines = 0;
      const singleSamples = [];
      const lineSamples = [];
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
          if (lineSamples.length < 6 && [".hb-taskrow__title", ".weekplan__grouphead", ".weekrank__name", ".wreview__meta", ".wmeals__name"].some((sel) => el.matches?.(sel))) {
            lineSamples.push({ cls: (el.className || "").toString().slice(0, 40), text: text.trim().slice(0, 40), lines: lines.length, lineWidths: lines.map((l) => l.length) });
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
          return { tag: el.tagName, cls: (el.className || "").toString().slice(0, 40), w: Math.round(rect.width), h: Math.round(rect.height), text: (el.textContent || "").trim().slice(0, 24) };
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
        let bg = { r: 242, g: 239, b: 233, a: 1 };
        // body-Hintergrund kann gesetzt sein; unter alles kommt der dunkle Grund.
        let result = { r: 11, g: 13, b: 16, a: 1 };
        for (const layer of layers.reverse()) result = blend(layer, result);
        return result;
      };
      let contrastChecked = 0;
      let contrastFailures = [];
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
            if (!paletteOk(rgb)) {
              if (foreignColors.length < 20) {
                foreignColors.push({ prop, color: token, cls: (el.className || "").toString().slice(0, 45), tag: el.tagName, text: (el.textContent || "").trim().slice(0, 24) });
              }
            }
          }
        }
      }
      const uniqueForeignColors = [...new Set(foreignColors.map((item) => item.color))];

      return {
        viewport: `${innerWidth}x${innerHeight}`,
        bodyClass: document.body.className,
        route: location.pathname,
        singleCharLines,
        singleSamples,
        lineSamples,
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
      };
    }, PALETTE);
    data.status = response?.status() ?? 0;
    if (shotName) await page.screenshot({ path: `${OUT}/${shotName}` });
    return data;
  } finally {
    await ctx.close();
  }
}

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});
const cases = [];
cases.push(await measure(browser, 390, 844, "woche-390x844.png"));
cases.push(await measure(browser, 360, 800, null));
cases.push(await measure(browser, 1280, 800, "woche-1280x800.png"));
await browser.close();

for (const item of cases) {
  if (item.status !== 200) fail("status", { viewport: item.viewport, status: item.status });
  if (item.singleCharLines > 0) fail("einzelzeichen", { viewport: item.viewport, count: item.singleCharLines, samples: item.singleSamples });
  if (item.overflows.docOverflowX || item.overflows.elements.length > 0 || item.overflows.internal.length > 0) fail("ueberlauf", { viewport: item.viewport, overflows: item.overflows });
  if (item.text.minPx < 16) fail("kleiner-text", { viewport: item.viewport, minPx: item.text.minPx, small: item.text.small });
  if (item.targets.small.length > 0) fail("kleine-ziele", { viewport: item.viewport, minH: item.targets.minH, minW: item.targets.minW, small: item.targets.small });
  if (item.contrast.failures.length > 0) fail("kontrast", { viewport: item.viewport, failures: item.contrast.failures });
  if (item.colors.foreignCount > 0) fail("altfarben", { viewport: item.viewport, colors: item.colors });
}

const out = {
  rune: 39,
  zeit: new Date().toISOString(),
  base: BASE,
  cases,
  cssScan,
  summary: {
    status: cases.every((c) => c.status === 200) ? 200 : 0,
    einzeichenZeilen: cases.reduce((sum, c) => sum + c.singleCharLines, 0),
    ueberlaeufe: cases.reduce((sum, c) => sum + (c.overflows.docOverflowX ? 1 : 0) + c.overflows.elements.length + c.overflows.internal.length, 0),
    kleinsterText: Math.min(...cases.map((c) => c.text.minPx)),
    kleinstesZielH: Math.min(...cases.map((c) => c.targets.minH)),
    kleinstesZielW: Math.min(...cases.map((c) => c.targets.minW)),
    kontrastVerstoesse: cases.reduce((sum, c) => sum + c.contrast.failures.length, 0),
    kontrastNormalMin: Math.min(...cases.map((c) => c.contrast.minNormal ?? 99)),
    altfarben: cases.reduce((sum, c) => sum + c.colors.foreignCount, 0) + cssForeign,
    altfarbenCss: cssForeign,
    altNeonBlau: cssOldBlueNeon,
    parserReste: cssParser,
    screenshots: ["woche-390x844.png", "woche-1280x800.png"],
    failures: failures.length,
  },
  failures,
};
fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));

for (const item of cases) {
  console.log(
    `FALL ${item.viewport} status=${item.status} einzelzeichen=${item.singleCharLines} ueberlauf=${item.overflows.docOverflowX || item.overflows.elements.length || item.overflows.internal.length} minText=${item.text.minPx} minZiel=${item.targets.minW}x${item.targets.minH} kontrast=${item.contrast.failures.length} (min ${item.contrast.minNormal}/${item.contrast.minLarge}) altfarben=${item.colors.foreignCount}`,
  );
}
console.log("CSS", JSON.stringify(cssScan.map((c) => ({ file: c.file, foreign: c.foreign, old: c.oldBlueNeon, parser: c.parser }))));
console.log("SUMMARY", JSON.stringify(out.summary));
if (failures.length) console.log("FAILURES", JSON.stringify(failures).slice(0, 3000));
process.exitCode = failures.length ? 1 : 0;
