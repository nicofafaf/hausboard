#!/usr/bin/env node
/**
 * Runde 35 – Welle 5 (Handy-Seiten auf Fernbedienungs-Basis).
 *
 *   BASE=http://127.0.0.1:3012 FAMILY_STATE=tmp/r32-family-state.json \
 *   node scripts/runde-35-check.mjs
 *
 * Prüft:
 *   1. Statischer CSS-Scan: kein :has(), color-mix(), oklch(), @container.
 *      Die neue Handy-Schicht nutzt nur die vier Palettenfarben.
 *   2. Alter-Browser-Parser: keine Regel braucht die verbotenen Konstrukte.
 *   3. Start, /tag, /haus, /essen, /spiele, /mehr bei 390x844:
 *      Text >= 16 px, Ziele >= 44 px, 0 Überlappungen, 0 abgeschnitten,
 *      kein Querscrollen, Grund dunkel, 0 Blau-/Neon-Hintergründe.
 *   4. Start: 3D-Haus (Canvas oder SVG-Rückfall), Familie als Figuren am
 *      Haus, höchstens zwei ruhige Zeilen, keine alte Kartenreihe.
 *   5. Start mit prefers-reduced-motion: Figuren und Zeilen stehen still.
 *
 * Screenshots und Messung: screenshots/runde-35/
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const FAMILY_STATE = process.env.FAMILY_STATE ?? "tmp/r32-family-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-35";
const JSON_OUT = process.env.OUT_JSON ?? `${OUT}/messung.json`;
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const WELCOME_KEY = "hausboard.welcome.seen.v1";
const ROUTES = [
  { key: "start", route: "/", title: "Start" },
  { key: "tag", route: "/tag", title: "Dein Tag" },
  { key: "haus", route: "/haus", title: "Haus" },
  { key: "essen", route: "/essen", title: "Essen" },
  { key: "spiele", route: "/spiele", title: "Spiele" },
  { key: "mehr", route: "/mehr", title: "Mehr" },
];
const PALETTE = ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"];
const FORBIDDEN = [
  [":has(", "has"],
  ["color-mix(", "color-mix"],
  ["oklch(", "oklch"],
  ["@container", "container"],
];

/* ---------- 1. Statischer Scan ------------------------------------------- */

function walkCss(dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkCss(p, list);
    else if (entry.name.endsWith(".css")) list.push(p);
  }
  return list;
}

function scanCss() {
  const allFiles = [...walkCss("app"), ...walkCss("components")].sort();
  // Welle 5 umfasst den Start und die fünf Handy-Seiten; Altfarben in
  // anderen Modulen (Spiele-Welt, FamilieParty) gehören zu Welle 6.
  const waveFiles = new Set([
    "app/handy-welle5.css",
    "app/tag/tag.css",
    "app/haus/haus.css",
    "app/essen/essen.css",
    "app/essen/essen-welle-e.css",
    "app/essen/essen-budget-fix.css",
    "app/(shell)/mehr/mehr.css",
  ]);
  const report = {
    files: allFiles.length,
    forbidden: [],
    oldBlueNeon: [],
    backlogBlueNeon: [],
    paletteViolations: [],
  };
  for (const file of allFiles) {
    const raw = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [needle, kind] of FORBIDDEN) {
      let idx = raw.indexOf(needle);
      while (idx !== -1) {
        report.forbidden.push({ file, kind, line: raw.slice(0, idx).split("\n").length });
        idx = raw.indexOf(needle, idx + needle.length);
      }
    }
    for (const m of raw.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
      const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const blueish = b > r + 25 && b > g + 5 && b > 60;
      const turquoise = g > 180 && b > 140 && r < 160;
      const neon = r > 215 && g > 180 && b < 90 && !(r >= 195 && r <= 210 && g >= 155 && g <= 170 && b >= 30 && b <= 50);
      const isGray = r === 154 && g === 163 && b === 173;
      if ((blueish || turquoise || neon) && !isGray) {
        if (waveFiles.has(file)) report.oldBlueNeon.push({ file, rgb: `rgb(${r},${g},${b})` });
        else report.backlogBlueNeon.push({ file, rgb: `rgb(${r},${g},${b})` });
      }
    }
  }
  // Die neue Schicht ist streng auf die vier Palettenfarben beschränkt.
  const newFile = "app/handy-welle5.css";
  const text = fs.readFileSync(newFile, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  for (const m of text.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const hex = m[0].toLowerCase();
    const base = hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex.slice(0, 7);
    if (!PALETTE.includes(base)) {
      report.paletteViolations.push({ file: newFile, hex: m[0], line: text.slice(0, m.index).split("\n").length });
    }
  }
  for (const m of text.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*[\d.]+)?\s*\)/g)) {
    const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const ok =
      (r === 11 && g === 13 && b === 16) ||
      (r === 201 && g === 162 && b === 39) ||
      (r === 242 && g === 239 && b === 233) ||
      (r === 154 && g === 163 && b === 173) ||
      false;
    if (!ok) {
      report.paletteViolations.push({
        file: newFile,
        rgb: `rgb(${r},${g},${b})`,
        line: text.slice(0, m.index).split("\n").length,
      });
    }
  }
  return report;
}

/* ---------- 2. Parser ohne :has / color-mix / oklch / @container ---------- */

function stripUnsupported(cssText) {
  const stats = { has: 0, mix: 0, oklch: 0, container: 0 };

  function splitDecls(body) {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < body.length; i += 1) {
      const ch = body[i];
      if (ch === "(") depth += 1;
      else if (ch === ")") depth = Math.max(0, depth - 1);
      else if (ch === ";" && depth === 0) {
        parts.push(body.slice(start, i + 1));
        start = i + 1;
      }
    }
    if (start < body.length) parts.push(body.slice(start));
    return parts;
  }

  function parse(text) {
    let out = "";
    let k = 0;
    const L = text.length;
    while (k < L) {
      const ws = text.slice(k).match(/^\s+/);
      if (ws) {
        out += ws[0];
        k += ws[0].length;
        continue;
      }
      if (text.startsWith("/*", k)) {
        const e = text.indexOf("*/", k);
        const end = e === -1 ? L : e + 2;
        out += text.slice(k, end);
        k = end;
        continue;
      }
      const b = text.indexOf("{", k);
      if (b === -1) {
        out += text.slice(k);
        break;
      }
      const semi = text.indexOf(";", k);
      if (semi !== -1 && semi < b) {
        out += text.slice(k, semi + 1);
        k = semi + 1;
        continue;
      }
      const prelude = text.slice(k, b);
      let depth = 1;
      let q = b + 1;
      while (q < L && depth > 0) {
        if (text[q] === "{") depth += 1;
        else if (text[q] === "}") depth -= 1;
        q += 1;
      }
      const body = text.slice(b + 1, q - 1);
      const pre = prelude.trim();
      if (/^@container\b/i.test(pre)) {
        stats.container += 1;
      } else if (pre.includes(":has(")) {
        stats.has += 1;
      } else if (/^@(media|supports|layer)\b/i.test(pre)) {
        out += prelude + "{" + parse(body) + "}";
      } else if (pre.startsWith("@")) {
        out += text.slice(k, q);
      } else {
        const decls = splitDecls(body);
        const kept = [];
        let dropped = false;
        for (const d of decls) {
          if (/color-mix\(/i.test(d)) {
            stats.mix += 1;
            dropped = true;
          } else if (/oklch\(/i.test(d)) {
            stats.oklch += 1;
            dropped = true;
          } else {
            kept.push(d);
          }
        }
        const newBody = kept.join("");
        if (!dropped || newBody.trim()) out += prelude + "{" + newBody + "}";
      }
      k = q;
    }
    return out;
  }

  const css = parse(cssText);
  return { css, stats };
}

function parseAllCss() {
  const allFiles = [...walkCss("app"), ...walkCss("components")].sort();
  const total = { has: 0, mix: 0, oklch: 0, container: 0 };
  for (const file of allFiles) {
    const raw = fs.readFileSync(file, "utf8");
    const { stats } = stripUnsupported(raw);
    total.has += stats.has;
    total.mix += stats.mix;
    total.oklch += stats.oklch;
    total.container += stats.container;
  }
  return { files: allFiles.length, stats: total };
}

/* ---------- 3. Messung im Browser --------------------------------------- */

const measure = (page, isStart) =>
  page.evaluate((isStart) => {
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
    const textEls = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const t = node.textContent.trim();
      if (!t) continue;
      const el = node.parentElement;
      if (!el || !vis(el) || el instanceof SVGElement) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      const rects = [...range.getClientRects()]
        .filter((r) => r.width > 1 && r.height > 1)
        .map((r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom }));
      if (rects.length === 0) continue;
      const cs = getComputedStyle(el);
      textEls.push({
        el,
        t: t.slice(0, 44),
        px: Math.round(parseFloat(cs.fontSize) * 10) / 10,
        cls: (el.className?.toString?.() || "").slice(0, 50),
        rects,
      });
    }
    const focusables = [
      ...document.querySelectorAll(
        'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])',
      ),
    ].filter((el) => vis(el));
    const targets = focusables.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        t: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 36),
        w: Math.round(r.width),
        h: Math.round(r.height),
        cls: (el.className?.toString?.() || "").slice(0, 44),
      };
    });

    const overlaps = [];
    for (let i = 0; i < textEls.length; i += 1) {
      for (let j = i + 1; j < textEls.length; j += 1) {
        const a = textEls[i];
        const b = textEls[j];
        if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
        for (const ra of a.rects) {
          for (const rb of b.rects) {
            const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
            const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
            if (ix > 3 && iy > 3) {
              overlaps.push({ a: a.t, b: b.t, ix: Math.round(ix), iy: Math.round(iy) });
            }
          }
        }
      }
    }

    const clipped = [...document.querySelectorAll("*")]
      .filter((el) => {
        if (el.tagName === "HTML" || el.tagName === "BODY" || !vis(el)) return false;
        if (el.closest('[aria-hidden="true"]')) return false;
        const cs = getComputedStyle(el);
        const clipY = ["hidden", "clip"].includes(cs.overflowY) && el.scrollHeight - el.clientHeight > 4;
        const clipX = ["hidden", "clip"].includes(cs.overflowX) && el.scrollWidth - el.clientWidth > 4;
        return clipY || clipX;
      })
      .slice(0, 10)
      .map((el) => ({
        cls: (el.className?.toString?.() || "").slice(0, 50),
        t: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 34),
        sw: el.scrollWidth,
        cw: el.clientWidth,
        sh: el.scrollHeight,
        ch: el.clientHeight,
      }));

    const clippedByAncestor = (el) => {
      let cur = el.parentElement;
      while (cur && cur !== document.documentElement) {
        const cs = getComputedStyle(cur);
        if (["hidden", "auto", "scroll", "clip"].includes(cs.overflowX)) return true;
        cur = cur.parentElement;
      }
      return false;
    };
    const outside = [...document.querySelectorAll("body *")]
      .filter((el) => {
        if (el.tagName === "HTML" || el.tagName === "BODY" || !vis(el)) return false;
        if (el.closest('[aria-hidden="true"]')) return false;
        if (clippedByAncestor(el)) return false;
        const r = el.getBoundingClientRect();
        return r.right > innerWidth + 1 || r.left < -1;
      })
      .slice(0, 10)
      .map((el) => ({
        cls: (el.className?.toString?.() || "").slice(0, 50),
        tag: el.tagName,
        l: Math.round(el.getBoundingClientRect().left),
        r: Math.round(el.getBoundingClientRect().right),
      }));

    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const bc = parse(bodyBg);
    const bgDark = Boolean(bc && Math.max(bc.r, bc.g, bc.b) <= 32 && bc.b <= bc.r + 8);
    const badBackgrounds = [];
    for (const el of [document.documentElement, document.body, ...document.querySelectorAll("*")]) {
      if (el !== document.body && el !== document.documentElement && !vis(el)) continue;
      const cs = getComputedStyle(el);
      const c = parse(cs.backgroundColor);
      if (!c || c.a <= 0.05) continue;
      const max = Math.max(c.r, c.g, c.b);
      const min = Math.min(c.r, c.g, c.b);
      if (max - min <= 14) continue; // warme/neutrale Fläche
      if (max <= 40 && c.b <= c.r + 12) continue; // dunkle neutrale Fläche
      const blueish = c.b > c.r + 12 && c.b > c.g + 4;
      const neon = c.r > 215 && c.g > 180 && c.b < 90;
      if (blueish || neon) {
        badBackgrounds.push({
          cls: (el.className?.toString?.() || el.tagName).slice(0, 50),
          value: cs.backgroundColor,
        });
      }
      if (badBackgrounds.length >= 8) break;
    }

    const sorted = [...textEls].sort((a, b) => a.px - b.px);
    const below16 = [...new Map(textEls.filter((x) => x.px < 16).map((x) => [`${x.cls}|${x.px}|${x.t}`, { t: x.t, px: x.px, cls: x.cls }])).values()].slice(0, 8);
    const below44 = targets.filter((t) => t.w < 44 || t.h < 44);
    const headers = [...document.querySelectorAll(".start__head, .tagpage__head, .ess__head, .stage__head")].filter(vis).length;

    const data = {
      title: document.title,
      path: location.pathname,
      bodyClasses: document.body.className,
      bodyBg,
      bgDark,
      docWidth: document.documentElement.scrollWidth,
      scrollX: document.documentElement.scrollWidth > innerWidth + 1,
      scrollY: document.documentElement.scrollHeight > innerHeight + 1,
      minText: sorted[0] ? { t: sorted[0].t, px: sorted[0].px, cls: sorted[0].cls } : null,
      below16,
      targetCount: targets.length,
      minTarget: [...targets].sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h))[0] ?? null,
      below44: below44.slice(0, 8),
      below44Count: below44.length,
      overlapCount: overlaps.length,
      overlaps: overlaps.slice(0, 8),
      clipped,
      outside,
      badBackgrounds,
      headerCount: headers,
    };

    if (isStart) {
      const house = document.querySelector("[data-start-house]");
      const stage = house ? house.querySelector(".start__stage, [data-3d-ready]") : null;
      const ready = stage ? stage.getAttribute("data-3d-ready") : null;
      const canvas = house ? house.querySelector("canvas") : null;
      const fallback = house ? house.querySelector(".start__fallback svg") : null;
      data.start = {
        hasHouse: Boolean(house),
        stageReady: ready,
        hasCanvas: Boolean(canvas),
        hasFallback: Boolean(fallback),
        sceneOk: ready === "true" ? Boolean(canvas) : Boolean(fallback) || Boolean(canvas),
        figureCount: house ? house.querySelectorAll("[data-start-figure]").length : 0,
        figureNames: house ? [...house.querySelectorAll(".startfig__name")].map((n) => n.textContent?.trim()) : [],
        rows: document.querySelectorAll(".startrow").length,
        rowTexts: [...document.querySelectorAll(".startrow")].map((n) => n.innerText.trim().replace(/\s+/g, " ")),
        oldBlocks: document.querySelectorAll(".homeblock, .homeblocks").length,
      };
    }
    return data;
  }, isStart);

/* ---------- 4. Durchlauf ------------------------------------------------- */

const scanned = scanCss();
const parsed = parseAllCss();
const out = {
  round: 35,
  base: BASE,
  scanned,
  parsed,
  pages: [],
  reducedMotion: null,
  failures: [],
};

if (scanned.forbidden.length) out.failures.push({ key: "css-scan", reasons: [`verbotene Konstrukte (${scanned.forbidden.length})`] });
if (scanned.oldBlueNeon.length) out.failures.push({ key: "css-scan", reasons: [`alte Blau/Neon-Werte (${scanned.oldBlueNeon.length})`] });
if (scanned.paletteViolations.length) out.failures.push({ key: "css-scan", reasons: [`Palette in app/handy-welle5.css (${scanned.paletteViolations.length})`] });
if (Object.values(parsed.stats).some((n) => n > 0)) out.failures.push({ key: "parser", reasons: [JSON.stringify(parsed.stats)] });

const browser = await chromium.launch({
  headless: true,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
  ],
});

try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: fs.existsSync(FAMILY_STATE) ? FAMILY_STATE : undefined,
  });
  await ctx.addInitScript((key) => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
  }, WELCOME_KEY);
  const page = await ctx.newPage();

  for (const entry of ROUTES) {
    let response;
    try {
      response = await page.goto(`${BASE}${entry.route}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    } catch (error) {
      out.failures.push({ key: entry.key, reasons: [`Ladefehler ${String(error).slice(0, 120)}`] });
      console.log(`${entry.key.padEnd(6)} ERROR ${String(error).slice(0, 150)}`);
      continue;
    }
    if (entry.key === "start") {
      try {
        await page.waitForSelector('[data-start-house] [data-3d-ready="true"], [data-start-house] .start__fallback, [data-start-house] canvas', { timeout: 6000 });
      } catch {}
    }
    await sleep(900);
    const data = await measure(page, entry.key === "start");
    const reasons = [];
    if (response?.status() !== 200) reasons.push(`status ${response?.status()}`);
    if (!data.bgDark) reasons.push(`bg ${data.bodyBg}`);
    if (data.scrollX) reasons.push(`scrollX ${data.docWidth}`);
    if (data.below16.length) reasons.push(`unter16 ${data.below16.length}`);
    if (data.below44Count) reasons.push(`unter44 ${data.below44Count}`);
    if (data.overlapCount) reasons.push(`ueberlappung ${data.overlapCount}`);
    if (data.clipped.length) reasons.push(`abgeschnitten ${data.clipped.length}`);
    if (data.outside.length) reasons.push(`ausserhalb ${data.outside.length}`);
    if (data.badBackgrounds.length) reasons.push(`blau/neon ${data.badBackgrounds.length}`);
    if (data.headerCount !== 1) reasons.push(`kopf ${data.headerCount}`);
    if (entry.key === "start") {
      const s = data.start;
      if (!s || !s.hasHouse) reasons.push("kein Haus");
      if (s && !s.sceneOk) reasons.push("3D weder Canvas noch Rückfall");
      if (s && s.figureCount < 2) reasons.push(`Figuren ${s.figureCount}`);
      if (s && (s.rows < 1 || s.rows > 2)) reasons.push(`Zeilen ${s.rows}`);
      if (s && s.oldBlocks > 0) reasons.push(`alte Karten ${s.oldBlocks}`);
    }
    data.status = response?.status();
    data.ok = reasons.length === 0;
    data.reasons = reasons;
    out.pages.push({ key: entry.key, ...data });
    if (reasons.length) out.failures.push({ key: entry.key, reasons });

    const shot = path.join(OUT, `runde-35-${entry.key}-390x844.png`);
    await page.screenshot({ path: shot });
    console.log(
      `${entry.key.padEnd(6)} ${data.ok ? "OK  " : "FAIL"} ${data.path.padEnd(16)} h=${await page.evaluate(() => document.documentElement.scrollHeight)} minText=${data.minText?.px ?? "-"} unter16=${data.below16.length} minTarget=${data.minTarget ? `${data.minTarget.w}x${data.minTarget.h}` : "-"} unter44=${data.below44Count} overlaps=${data.overlapCount} clipped=${data.clipped.length} outside=${data.outside.length} badBg=${data.badBackgrounds.length} bg=${data.bodyBg}${data.reasons.length ? " reasons=" + reasons.join(",") : ""}`,
    );
    if (reasons.length) {
      if (data.below16.length) console.log("  unter16", JSON.stringify(data.below16.slice(0, 3)));
      if (data.below44.length) console.log("  unter44", JSON.stringify(data.below44.slice(0, 4)));
      if (data.overlaps.length) console.log("  overlaps", JSON.stringify(data.overlaps.slice(0, 4)));
      if (data.clipped.length) console.log("  clipped", JSON.stringify(data.clipped.slice(0, 3)));
      if (data.outside.length) console.log("  outside", JSON.stringify(data.outside.slice(0, 3)));
      if (data.badBackgrounds.length) console.log("  badBg", JSON.stringify(data.badBackgrounds.slice(0, 3)));
      if (data.start && reasons.some((r) => /Haus|3D|Figuren|Zeilen|Karten/.test(r))) console.log("  start", JSON.stringify(data.start));
    }
  }
  await ctx.close();

  // Start mit reduzierter Bewegung: Figuren und Zeilen stehen still.
  const calmCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    storageState: fs.existsSync(FAMILY_STATE) ? FAMILY_STATE : undefined,
  });
  await calmCtx.addInitScript((key) => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
  }, WELCOME_KEY);
  const calmPage = await calmCtx.newPage();
  await calmPage.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(1200);
  const calm = await calmPage.evaluate(() => {
    const pick = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { animationName: cs.animationName, transitionDuration: cs.transitionDuration };
    };
    return {
      prefersReduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      figureAnim: pick(".startfig"),
      artAnim: pick(".startfig__art"),
      rowAnim: pick(".startrow"),
    };
  });
  const calmOk =
    calm.prefersReduced &&
    calm.figureAnim?.animationName === "none" &&
    calm.artAnim?.animationName === "none" &&
    calm.rowAnim?.animationName === "none";
  out.reducedMotion = { ...calm, ok: calmOk };
  if (!calmOk) out.failures.push({ key: "reduced-motion", reasons: [JSON.stringify(calm)] });
  await calmPage.screenshot({ path: path.join(OUT, "runde-35-start-ruhig-390x844.png") });
  console.log(`ruhig  ${calmOk ? "OK  " : "FAIL"} Figur=${calm.figureAnim?.animationName} Kunst=${calm.artAnim?.animationName} Zeile=${calm.rowAnim?.animationName}`);
  await calmCtx.close();
} finally {
  await browser.close();
}

out.summary = {
  routes: out.pages.length,
  pagesOk: out.pages.filter((p) => p.ok).length,
  failed: out.failures.length,
  cssFiles: scanned.files,
  forbidden: scanned.forbidden.length,
  oldBlueNeon: scanned.oldBlueNeon.length,
  backlogBlueNeon: scanned.backlogBlueNeon.length,
  paletteViolations: scanned.paletteViolations.length,
  parser: parsed.stats,
  minTextPx: Math.min(...out.pages.map((p) => p.minText?.px ?? 99)),
  minTargetPx: Math.min(...out.pages.map((p) => Math.min(p.minTarget?.w ?? 99, p.minTarget?.h ?? 99))),
  overlaps: out.pages.reduce((n, p) => n + p.overlapCount, 0),
  clipped: out.pages.reduce((n, p) => n + p.clipped.length, 0),
  outside: out.pages.reduce((n, p) => n + p.outside.length, 0),
  badBackgrounds: out.pages.reduce((n, p) => n + p.badBackgrounds.length, 0),
  start: out.pages.find((p) => p.key === "start")?.start ?? null,
  reducedMotion: out.reducedMotion?.ok ?? false,
};
fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));
console.log(`SCAN ${JSON.stringify(out.summary)}`);
if (out.failures.length) console.log(`FAILURES ${JSON.stringify(out.failures).slice(0, 1800)}`);
process.exit(out.failures.length ? 1 : 0);
