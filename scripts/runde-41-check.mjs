#!/usr/bin/env node
/**
 * Runde 41 – alle TV-Flächen aus 3 m lesbar und ohne Scrollen bedienbar.
 *
 *   BASE=http://127.0.0.1:3012 TV_STATE=tmp/r32-tv-state.json \
 *     node scripts/runde-41-check.mjs
 *
 * Prüft 20 TV-Routen bei 1920x1080 und 1280x720: Status, Überläufe,
 * Scrollhöhe gegen Fensterhöhe, Abgeschnittenes, kleinster Text (>= 28 px),
 * kleinste Ziele (>= 56 px), Kontrast (>= 4,5:1), Altfarben, Verläufe
 * (außer der TvFace-Atmosphäre), verbotene CSS-Funktionen, vier Zustände
 * (normal, leer, laden, Fehler), Tastaturfokus, prefers-reduced-motion und
 * Autocycle 45 s mit Pause bei Berührung.
 *
 * Schreibt screenshots/runde-41/messung.json und 40 PNGs.
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-41";
const JSON_OUT = process.env.OUT_JSON ?? `${OUT}/messung.json`;
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const failures = [];
const fail = (key, reasons) => failures.push({ key, reasons });

const ROUTES = [
  { label: "tv", route: "/tv" },
  { label: "koppeln", route: "/tv/koppeln" },
  { label: "buehne", route: "/tv/buehne" },
  { label: "haus", route: "/tv/haus" },
  { label: "zug", route: "/tv/zug" },
  { label: "kisten", route: "/tv/kisten" },
  { label: "chronik", route: "/tv/chronik" },
  { label: "budget", route: "/tv/budget" },
  { label: "muell", route: "/tv/muell" },
  { label: "sonntag", route: "/tv/sonntag" },
  { label: "essen", route: "/tv/essen" },
  { label: "essen-alltag", route: "/tv/essen/alltag" },
  { label: "essen-duell", route: "/tv/essen/duell" },
  { label: "essen-sammlung", route: "/tv/essen/sammlung" },
  { label: "rueckblick", route: "/tv/rueckblick" },
  { label: "familieparty", route: "/tv/familieparty" },
  { label: "spiele", route: "/tv/spiele" },
  { label: "pack", route: "/tv/pack" },
  { label: "uebersicht", route: "/tv/uebersicht" },
  { label: "erinnerung", route: "/tv/erinnerung" },
];
const VIEWPORTS = [
  { width: 1920, height: 1080 },
  { width: 1280, height: 720 },
];
const PALETTE = [[11, 13, 16], [201, 162, 39], [242, 239, 233], [154, 163, 173]];
const PALETTE_HEX = ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"];

/* ---------- CSS-Scan ----------------------------------------------------- */
const CSS_FILES = [
  ...fs.readdirSync("app/tv").filter((f) => f.endsWith(".css")).map((f) => `app/tv/${f}`),
  ...["buehne/buehne.css", "buehne/haus3d-tv.css", "essen/essen-tv.css", "budget/budget-tv.css", "chronik/chronik-tv.css", "koppeln/koppeln-tv.css", "uebersicht/uebersicht.css", "familieparty/familieparty-tv.css", "spiele/spiele.css"].map((f) => `app/tv/${f}`),
  ...fs.readdirSync("components/tv").filter((f) => f.endsWith(".css")).map((f) => `components/tv/${f}`),
  "components/muell/muell-tv.css",
  "components/zug/zug-tv.css",
  "components/kisten/kisten.css",
  "components/essen/collection.css",
  "components/essen/budget.css",
  "app/essen/essen.css",
  "app/essen/duell/duell.css",
  "app/wochenpack.css",
  "components/ui/ZustandProbe.css",
].filter((f, i, a) => fs.existsSync(f) && a.indexOf(f) === i);

function scanCss(file) {
  let raw = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  // TvFace-Atmosphäre ist die bestehende, von tv-welle-i geforderte Ausnahme.
  if (file.endsWith("tv-frame.css")) raw = raw.replace(/body \.tv-shell \.tvface \{[^}]*\}/g, "");
  const foreign = [];
  for (const m of raw.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const t = m[0].toLowerCase();
    const base = t.length === 4 ? `#${t[1]}${t[1]}${t[2]}${t[2]}${t[3]}${t[3]}` : t.slice(0, 7);
    if (!PALETTE_HEX.includes(base)) foreign.push({ v: t, line: raw.slice(0, m.index).split("\n").length });
  }
  for (const m of raw.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
    const rgb = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (!PALETTE.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2])) foreign.push({ v: m[0], line: raw.slice(0, m.index).split("\n").length });
  }
  const gradients = [...raw.matchAll(/gradient\(/g)].length;
  const glass = [...raw.matchAll(/backdrop-filter|filter:\s*blur\(/g)].length;
  const parser = {
    has: [...raw.matchAll(/:has\(/g)].length,
    colorMix: [...raw.matchAll(/color-mix\(/g)].length,
    oklch: [...raw.matchAll(/oklch\(/g)].length,
    container: [...raw.matchAll(/@container/g)].length,
  };
  const emoji = [...raw.matchAll(/[\u{1F300}-\u{1FAFF}]/gu)].length;
  return { file, foreign, gradients, glass, parser, emoji };
}
const cssScan = CSS_FILES.map(scanCss);
const cssTotals = {
  files: cssScan.length,
  foreign: cssScan.reduce((n, x) => n + x.foreign.length, 0),
  gradients: cssScan.reduce((n, x) => n + x.gradients, 0),
  glass: cssScan.reduce((n, x) => n + x.glass, 0),
  parser: cssScan.reduce((n, x) => ({ has: n.has + x.parser.has, colorMix: n.colorMix + x.parser.colorMix, oklch: n.oklch + x.parser.oklch, container: n.container + x.parser.container }), { has: 0, colorMix: 0, oklch: 0, container: 0 }),
  emoji: cssScan.reduce((n, x) => n + x.emoji, 0),
};
if (cssTotals.foreign) fail("css-altfarben", cssScan.filter((x) => x.foreign.length).map((x) => ({ file: x.file, samples: x.foreign.slice(0, 5) })));
if (cssTotals.gradients) fail("css-verlaeufe", cssScan.filter((x) => x.gradients).map((x) => ({ file: x.file, gradients: x.gradients })));
if (cssTotals.glass) fail("css-glas", cssScan.filter((x) => x.glass));
if (cssTotals.parser.has || cssTotals.parser.colorMix || cssTotals.parser.oklch || cssTotals.parser.container) fail("css-parser", cssTotals.parser);
if (cssTotals.emoji) fail("css-emoji", cssTotals.emoji);

/* ---------- Messung im Browser ------------------------------------------- */
async function measure(page) {
  return page.evaluate(() => {
    const vis = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      if (r.width <= 1 || r.height <= 1) return false;
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.02) return false;
      if (el.closest('[aria-hidden="true"]')) return false;
      return true;
    };
    const parse = (s) => {
      const m = (s || "").match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const p = m[1].split(",").map((v) => parseFloat(v));
      return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
    };
    const lum = (c) => {
      const f = (v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
      return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
    };
    const ratio = (a, b) => { const l1 = lum(a), l2 = lum(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
    const comp = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
    const bgOf = (el) => {
      let cur = el;
      while (cur && cur !== document.documentElement) {
        const cs = getComputedStyle(cur);
        if (cs.backgroundImage && cs.backgroundImage !== "none") return { r: 11, g: 13, b: 16, a: 1 };
        const c = parse(cs.backgroundColor);
        if (c && c.a >= 0.5) return { r: c.r, g: c.g, b: c.b, a: 1 };
        cur = cur.parentElement;
      }
      return { r: 11, g: 13, b: 16, a: 1 };
    };
    const textEls = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const t = node.textContent.trim();
      if (!t) continue;
      const el = node.parentElement;
      if (!el || !vis(el) || el instanceof SVGElement) continue;
      const cs = getComputedStyle(el);
      const fg = parse(cs.color);
      const bg = bgOf(el);
      const eff = fg ? (fg.a < 1 ? comp(fg, bg) : fg) : null;
      textEls.push({ t: t.slice(0, 60), px: Math.round(parseFloat(cs.fontSize) * 10) / 10, cls: (el.className?.toString?.() || "").slice(0, 50), tag: el.tagName, fg: cs.color, bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`, ratio: eff ? Math.round(ratio(eff, bg) * 100) / 100 : null });
    }
    const targetEls = [...document.querySelectorAll('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])')].filter((el) => vis(el));
    const targets = targetEls.map((el) => {
      const r = el.getBoundingClientRect();
      return { t: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40), w: Math.round(r.width), h: Math.round(r.height), cls: (el.className?.toString?.() || "").slice(0, 40), tag: el.tagName };
    });
    const offscreen = [...document.querySelectorAll("body *")].filter((el) => {
      if (el.tagName === "HTML" || el.tagName === "BODY" || !vis(el)) return false;
      if (el.closest(".tvface")) return false;
      const r = el.getBoundingClientRect();
      return r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1;
    }).slice(0, 12).map((el) => { const r = el.getBoundingClientRect(); return { cls: (el.className?.toString?.() || "").slice(0, 40), tag: el.tagName, t: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 30), l: Math.round(r.left), tp: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom) }; });
    const clipped = [...document.querySelectorAll("body *")].filter((el) => {
      if (!vis(el)) return false;
      if (el.closest(".tvface") || el.closest('[aria-hidden="true"]')) return false;
      const cs = getComputedStyle(el);
      const oy = ["hidden", "clip", "auto", "scroll"].includes(cs.overflowY);
      const ox = ["hidden", "clip", "auto", "scroll"].includes(cs.overflowX);
      const text = (el.innerText || "").trim();
      if (!text) return false;
      return (oy && el.scrollHeight > el.clientHeight + 2) || (ox && el.scrollWidth > el.clientWidth + 2);
    }).slice(0, 12).map((el) => { const cs = getComputedStyle(el); return { cls: (el.className?.toString?.() || "").slice(0, 40), tag: el.tagName, t: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 30), sh: el.scrollHeight, ch: el.clientHeight, sw: el.scrollWidth, cw: el.clientWidth, ov: `${cs.overflowY}/${cs.overflowX}` }; });
    const palette = [[11, 13, 16], [201, 162, 39], [242, 239, 233], [154, 163, 173]];
    const isPal = (c) => palette.some((p) => p[0] === c[0] && p[1] === c[1] && p[2] === c[2]);
    const foreign = [];
    const grads = [];
    for (const el of [...document.querySelectorAll("body *")].filter(vis)) {
      if (el.classList?.contains("tvface")) continue;
      const cs = getComputedStyle(el);
      const props = ["color", "backgroundColor", "borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor"];
      if (el.closest("svg") && el.tagName.toLowerCase() !== "svg") props.push("fill", "stroke");
      for (const prop of props) {
        if (prop.startsWith("border") && parseFloat(cs[prop.replace("Color", "Width")] || "0") === 0) continue;
        for (const tok of (cs[prop] || "").match(/rgba?\([^)]+\)/g) || []) {
          const c = parse(tok);
          if (!c || c.a === 0) continue;
          // Standard-Schwarz auf reinen Strich-SVGs ist keine gewählte Farbe.
          if ((prop === "fill" || prop === "stroke") && c.r === 0 && c.g === 0 && c.b === 0 && el.getAttribute(prop) === null && !el.style[prop]) continue;
          if (!isPal([Math.round(c.r), Math.round(c.g), Math.round(c.b)])) foreign.push({ prop, c: tok, cls: (el.className?.toString?.() || "").slice(0, 35), tag: el.tagName });
        }
      }
      if (cs.backgroundImage && cs.backgroundImage.includes("gradient")) grads.push({ cls: (el.className?.toString?.() || "").slice(0, 40), bg: cs.backgroundImage.slice(0, 80) });
    }
    const sorted = [...textEls].sort((a, b) => a.px - b.px);
    const low = textEls.filter((x) => x.ratio != null && x.ratio < 4.5).sort((a, b) => a.ratio - b.ratio);
    return {
      path: location.pathname + location.search,
      title: document.title,
      doc: { sh: document.documentElement.scrollHeight, ch: document.documentElement.clientHeight, sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, ih: innerHeight, iw: innerWidth, bh: document.body.scrollHeight, bw: document.body.scrollWidth },
      scrollNeeded: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1 || document.body.scrollHeight > innerHeight + 1 || document.body.scrollWidth > innerWidth + 1,
      minText: sorted[0] ?? null,
      below28: [...new Map(textEls.filter((x) => x.px < 28).map((x) => [`${x.cls}|${x.px}|${x.t}`, { t: x.t, px: x.px, cls: x.cls }])).values()].slice(0, 10),
      minTarget: [...targets].sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h))[0] ?? null,
      below56: targets.filter((t) => t.w < 56 || t.h < 56).slice(0, 10),
      lowContrast: low.slice(0, 10),
      offscreen,
      clipped,
      foreign: foreign.slice(0, 12),
      foreignCount: foreign.length,
      grads: grads.slice(0, 8),
      gradCount: grads.length,
      textCount: textEls.length,
      targetCount: targets.length,
    };
  });
}

const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const out = { runde: 41, zeit: new Date().toISOString(), base: BASE, routes: ROUTES, cases: [], states: {}, focus: null, motion: null, autocycle: null, cssScan, summary: null, failures };

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: vp, storageState: fs.existsSync(TV_STATE) ? TV_STATE : undefined });
  const page = await ctx.newPage();
  for (const r of ROUTES) {
    const key = `${r.label}-${vp.width}x${vp.height}`;
    try {
      const resp = await page.goto(BASE + r.route, { waitUntil: "domcontentloaded", timeout: 30000 });
      await sleep(850);
      const data = await measure(page);
      data.status = resp?.status() ?? 0;
      data.route = r.route;
      data.label = r.label;
      data.viewport = `${vp.width}x${vp.height}`;
      const shot = `${r.label}-${vp.width}x${vp.height}.png`;
      await page.screenshot({ path: path.join(OUT, shot) });
      data.screenshot = shot;
      out.cases.push(data);
      const reasons = [];
      if (data.status !== 200) reasons.push(`status ${data.status}`);
      if (data.scrollNeeded) reasons.push("scroll");
      if (data.below28.length) reasons.push(`text<28 (${data.below28.length})`);
      if (data.below56.length) reasons.push(`target<56 (${data.below56.length})`);
      if (data.lowContrast.length) reasons.push(`contrast (${data.lowContrast.length})`);
      if (data.offscreen.length) reasons.push(`offscreen (${data.offscreen.length})`);
      if (data.clipped.length) reasons.push(`clipped (${data.clipped.length})`);
      if (data.foreignCount) reasons.push(`foreign (${data.foreignCount})`);
      if (data.gradCount) reasons.push(`gradient (${data.gradCount})`);
      if (reasons.length) fail(key, reasons);
      console.log(`${key.padEnd(40)} ${data.status} ${data.path.padEnd(24)} scroll=${data.scrollNeeded} minText=${data.minText?.px} below28=${data.below28.length} minTarget=${data.minTarget ? `${data.minTarget.w}x${data.minTarget.h}` : "-"} below56=${data.below56.length} contrast=${data.lowContrast.length} foreign=${data.foreignCount} grad=${data.gradCount} off=${data.offscreen.length} clip=${data.clipped.length}`);
      if (data.below28.length) console.log("  below28", JSON.stringify(data.below28.slice(0, 3)));
      if (data.below56.length) console.log("  below56", JSON.stringify(data.below56.slice(0, 3)));
      if (data.lowContrast.length) console.log("  lowContrast", JSON.stringify(data.lowContrast.slice(0, 2)));
      if (data.offscreen.length) console.log("  offscreen", JSON.stringify(data.offscreen.slice(0, 2)));
      if (data.clipped.length) console.log("  clipped", JSON.stringify(data.clipped.slice(0, 2)));
      if (data.foreignCount) console.log("  foreign", JSON.stringify(data.foreign.slice(0, 3)));
      if (data.gradCount) console.log("  grad", JSON.stringify(data.grads.slice(0, 2)));
    } catch (err) {
      fail(key, [`error ${String(err).slice(0, 160)}`]);
      console.log(`${key} ERROR ${String(err).slice(0, 160)}`);
    }
  }
  await ctx.close();
}

/* ---------- Zustände normal/leer/laden/Fehler ----------------------------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: fs.existsSync(TV_STATE) ? TV_STATE : undefined });
  const page = await ctx.newPage();
  for (const r of ROUTES) {
    out.states[r.label] = {};
    for (const kind of ["laden", "leer", "fehler"]) {
      const sep = r.route.includes("?") ? "&" : "?";
      const resp = await page.goto(`${BASE}${r.route}${sep}zustand=${kind}`, { waitUntil: "domcontentloaded", timeout: 20000 });
      // Nach Weiterleitungen (z. B. /tv/pack -> /tv/essen) auf die hydrierte Probe warten.
      await page
        .waitForFunction(
          (expected) => document.querySelector("[data-zustand-kind]")?.getAttribute("data-zustand-kind") === expected,
          kind,
          { timeout: 3000 },
        )
        .catch(() => {});
      await sleep(100);
      const data = await page.evaluate(() => {
        const probe = document.querySelector(`[data-zustand-kind]`);
        if (!probe) return { found: false, kind: null, minFont: 0, minTargetH: 0, minTargetW: 0, targetCount: 0, live: 0, text: "" };
        const vis = (el) => { const b = el.getBoundingClientRect(); const cs = getComputedStyle(el); return b.width > 1 && b.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.02; };
        const fonts = [];
        const walker = document.createTreeWalker(probe, NodeFilter.SHOW_TEXT);
        let n;
        while ((n = walker.nextNode())) {
          const t = n.textContent.trim(); if (!t) continue;
          const el = n.parentElement; if (!el || !vis(el)) continue;
          fonts.push(parseFloat(getComputedStyle(el).fontSize));
        }
        const targets = [...probe.querySelectorAll('a[href],button,input,select,[tabindex]')].filter(vis).map((el) => { const b = el.getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height) }; });
        const live = [...document.querySelectorAll("[aria-live], [role='status'], [role='alert']")].filter(vis).length;
        return {
          found: true,
          kind: probe.getAttribute("data-zustand-kind"),
          text: (probe.textContent || "").replace(/\s+/g, " ").trim().slice(0, 160),
          minFont: fonts.length ? Math.min(...fonts) : 0,
          minTargetH: targets.length ? Math.min(...targets.map((t) => t.h)) : 0,
          minTargetW: targets.length ? Math.min(...targets.map((t) => t.w)) : 0,
          targetCount: targets.length,
          live,
        };
      });
      data.status = resp?.status() ?? 0;
      data.path = page.url().replace(BASE, "");
      out.states[r.label][kind] = data;
      const reasons = [];
      if (data.status !== 200 || !data.found || data.kind !== kind) reasons.push("zustand fehlt");
      if (data.minFont < 28) reasons.push(`text ${data.minFont}`);
      if (data.targetCount > 0 && (data.minTargetH < 56 || data.minTargetW < 56)) reasons.push(`ziel ${data.minTargetW}x${data.minTargetH}`);
      if (!(data.live > 0)) reasons.push("aria-live fehlt");
      if (reasons.length) fail(`zustand-${r.label}-${kind}`, reasons);
    }
  }
  await ctx.close();
}

/* ---------- Fokus, reduced motion, Autocycle ----------------------------- */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: fs.existsSync(TV_STATE) ? TV_STATE : undefined });
  const page = await ctx.newPage();
  const focus = [];
  for (const route of ["/tv", "/tv/spiele", "/tv/koppeln"]) {
    await page.goto(BASE + route, { waitUntil: "domcontentloaded", timeout: 30000 });
    await sleep(900);
    await page.evaluate(() => document.body.focus());
    await page.keyboard.press("Tab");
    await sleep(120);
    const f = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return { route: location.pathname, found: false };
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return { route: location.pathname, found: true, tag: el.tagName, text: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40), focusVisible: el.matches(":focus-visible"), outlineWidth: parseFloat(cs.outlineWidth) || 0, outlineStyle: cs.outlineStyle, boxShadow: cs.boxShadow, w: Math.round(r.width), h: Math.round(r.height) };
    });
    focus.push(f);
    const ok = f.found && f.focusVisible && (f.outlineWidth >= 2 || (f.boxShadow && f.boxShadow !== "none"));
    if (!ok) fail(`fokus-${route}`, [f]);
  }
  out.focus = focus;
  await page.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(900);
  const autoBefore = await page.evaluate(() => {
    const root = document.querySelector(".tvb");
    const scene = document.querySelector(".tvb__scene");
    return { path: location.pathname, attr: root?.getAttribute("data-autocycle-ms") ?? null, paused: root?.getAttribute("data-touch-paused"), play: scene ? getComputedStyle(scene).animationPlayState : null };
  });
  await page.locator(".tvb").dispatchEvent("pointerdown", { pointerType: "touch", pointerId: 7, isPrimary: true });
  await sleep(140);
  const autoDuring = await page.evaluate(() => {
    const root = document.querySelector(".tvb");
    const scene = document.querySelector(".tvb__scene");
    return { paused: root?.getAttribute("data-touch-paused"), play: scene ? getComputedStyle(scene).animationPlayState : null };
  });
  await page.locator(".tvb").dispatchEvent("pointerup", { pointerType: "touch", pointerId: 7, isPrimary: true });
  await sleep(140);
  const autoAfter = await page.evaluate(() => {
    const root = document.querySelector(".tvb");
    const scene = document.querySelector(".tvb__scene");
    return { paused: root?.getAttribute("data-touch-paused"), play: scene ? getComputedStyle(scene).animationPlayState : null };
  });
  out.autocycle = { before: autoBefore, during: autoDuring, after: autoAfter };
  if (autoBefore.attr !== "45000") fail("autocycle", [`data-autocycle-ms=${autoBefore.attr}`]);
  if (autoDuring.paused !== "true" || autoAfter.paused !== "false") fail("autocycle-pause", { before: autoBefore, during: autoDuring, after: autoAfter });
  await ctx.close();
  const rctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: fs.existsSync(TV_STATE) ? TV_STATE : undefined, reducedMotion: "reduce" });
  const rpage = await rctx.newPage();
  await rpage.goto(BASE + "/tv/buehne", { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(700);
  const rm = await rpage.evaluate(() => {
    const scene = document.querySelector(".tvb__scene");
    const cs = scene ? getComputedStyle(scene) : null;
    return { name: cs?.animationName ?? null, duration: cs?.animationDuration ?? null };
  });
  out.motion = { reduced: rm };
  if (rm.name !== "none") fail("reduced-motion", [rm]);
  await rctx.close();
}

const cases = out.cases;
const summary = {
  status: cases.every((c) => c.status === 200) ? 200 : 0,
  faelle: cases.length,
  routen: ROUTES.length,
  aufloesungen: VIEWPORTS.map((v) => `${v.width}x${v.height}`),
  scrollen: cases.filter((c) => c.scrollNeeded).length,
  ueberlaeufe: cases.reduce((n, c) => n + c.offscreen.length + c.clipped.length, 0),
  kleinsterText: Math.min(...cases.map((c) => c.minText?.px ?? 99)),
  kleinstesZielH: Math.min(...cases.filter((c) => c.minTarget).map((c) => c.minTarget.h)),
  kleinstesZielW: Math.min(...cases.filter((c) => c.minTarget).map((c) => c.minTarget.w)),
  kontrastVerstoesse: cases.reduce((n, c) => n + c.lowContrast.length, 0),
  altfarben: cases.reduce((n, c) => n + c.foreignCount, 0) + cssTotals.foreign,
  verlaeufe: cases.reduce((n, c) => n + c.gradCount, 0) + cssTotals.gradients,
  css: cssTotals,
  zustaende: Object.fromEntries(Object.entries(out.states).map(([k, v]) => [k, { normal: { ok: cases.some((c) => c.label === k && c.status === 200), status: cases.find((c) => c.label === k)?.status ?? 0 }, ...Object.fromEntries(Object.entries(v).map(([s, d]) => [s, { ok: Boolean(d.found && d.kind === s), status: d.status, minFont: d.minFont, live: d.live }])) }])),
  screenshots: cases.map((c) => c.screenshot),
  failures: failures.length,
};
out.summary = summary;
fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));
console.log("CSS", JSON.stringify(cssTotals));
console.log("SUMMARY", JSON.stringify(summary).slice(0, 2400));
if (failures.length) console.log("FAILURES", JSON.stringify(failures).slice(0, 5000));
await browser.close();
process.exitCode = failures.length ? 1 : 0;
