#!/usr/bin/env node
/**
 * Runde 36 – Welle 6 (Spiele- und FamilieParty-Flächen auf Welle-5-Niveau).
 *
 *   BASE=http://127.0.0.1:3012 FAMILY_STATE=tmp/r32-family-state.json \
 *   TV_STATE=tmp/r32-tv-state.json node scripts/runde-36-check.mjs
 *
 * Prüft:
 *   1. Farb-Scan (scripts/runde-36-scan.mjs): 0 alte Blau-/Türkis-/Neon-Werte
 *      und 0 Fremdfarben in den Welle-6-Dateien; Assets nur in Palettenfarben.
 *   2. Kein :has(), color-mix(), oklch(), @container; Parser für Alt-Browser.
 *   3. Handy 390x844: /spiele/solo, /bereich/spiele, /familieparty/brett.
 *      Text >= 16 px, Ziele >= 44 px, 0 Überlappungen, 0 abgeschnitten,
 *      0 Querscrollen, dunkler Grund, 0 alte Blau-/Neonflächen.
 *   4. TV 1920x1080: /tv/familieparty, /tv/kisten.
 *      Text >= 28 px, Ziele >= 56 px, 0 Überlappungen, 0 abgeschnitten,
 *      0 Querscrollen. /tv/spiele existiert nicht und wird als fehlend notiert.
 *   5. Alter Engine-UA (Sony Silk, ohne :has/CSS-Neuheiten): Flächen rendern
 *      vollständig mit Kopf, dunklem Grund und eingehaltenen Zielen.
 *   6. prefers-reduced-motion: Memory-Karten und Brett-Kacheln stehen still.
 *
 * Screenshots und Messung: screenshots/runde-36/
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const FAMILY_STATE = process.env.FAMILY_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-36";
const JSON_OUT = process.env.OUT_JSON ?? `${OUT}/messung.json`;
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const WELCOME_KEY = "hausboard.welcome.seen.v1";
const OLD_UA =
  "Mozilla/5.0 (Linux; Android 5.1.1; SOV32 Build/LMY47X) AppleWebKit/537.36 (KHTML, like Gecko) Silk/47.2.2.1 like Chrome/47.0.2526.83 Safari/537.36";

const MOBILE_CASES = [
  { key: "solo", route: "/spiele/solo", title: "Memory", minText: 16, minTarget: 44 },
  { key: "spiele-hub", route: "/bereich/spiele", title: "Spiele", minText: 16, minTarget: 44 },
  { key: "brett", route: "/familieparty/brett", title: "FamilieParty", minText: 16, minTarget: 44 },
  { key: "familieparty", route: "/familieparty", title: "FamilieParty", minText: 16, minTarget: 44 },
];
const TV_CASES = [
  { key: "tv-familieparty", route: "/tv/familieparty", title: "FamilieParty am TV", minText: 28, minTarget: 56 },
  { key: "tv-kisten", route: "/tv/kisten", title: "Kisten am TV", minText: 28, minTarget: 56 },
];
const PALETTE = ["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad"];
const PALETTE_RGB = [
  [11, 13, 16],
  [201, 162, 39],
  [242, 239, 233],
  [154, 163, 173],
];
const FORBIDDEN = [
  [":has(", "has"],
  ["color-mix(", "color-mix"],
  ["oklch(", "oklch"],
  ["@container", "container"],
];

function walkCss(dir, list = []) {
  if (!fs.existsSync(dir)) return list;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkCss(p, list);
    else if (entry.name.endsWith(".css")) list.push(p);
  }
  return list;
}

/* ---------- 1. Farb-Scan + Asset-Palette -------------------------------- */

function runColorScan() {
  const tmp = "tmp/r36-check-scan.json";
  fs.mkdirSync("tmp", { recursive: true });
  const res = spawnSync(process.execPath, ["scripts/runde-36-scan.mjs", "--json", tmp], { encoding: "utf8" });
  const report = fs.existsSync(tmp) ? JSON.parse(fs.readFileSync(tmp, "utf8")) : null;
  return { ...report, exitCode: res.status, stdout: (res.stdout || "").trim() };
}

function scanAssets() {
  const dir = "public/assets/familieparty";
  const files = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".svg")) files.push(p);
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  const bad = [];
  for (const file of files) {
    const raw = fs.readFileSync(file, "utf8");
    for (const m of raw.matchAll(/#[0-9a-fA-F]{6}\b/g)) {
      if (!PALETTE.includes(m[0].toLowerCase())) bad.push({ file, color: m[0] });
    }
  }
  return { files: files.length, violations: bad.length, sample: bad.slice(0, 5) };
}

/* ---------- 2. Verbotene Konstrukte + Alt-Browser-Parser ----------------- */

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
      if (/^@container\b/i.test(pre)) stats.container += 1;
      else if (pre.includes(":has(")) stats.has += 1;
      else if (/^@(media|supports|layer)\b/i.test(pre)) out += prelude + "{" + parse(body) + "}";
      else if (pre.startsWith("@")) out += text.slice(k, q);
      else {
        const kept = [];
        let dropped = false;
        for (const d of splitDecls(body)) {
          if (/color-mix\(/i.test(d)) {
            stats.mix += 1;
            dropped = true;
          } else if (/oklch\(/i.test(d)) {
            stats.oklch += 1;
            dropped = true;
          } else kept.push(d);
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

function scanCss() {
  const allFiles = [...walkCss("app"), ...walkCss("components")].sort();
  const forbidden = [];
  const parser = { files: 0, stats: { has: 0, mix: 0, oklch: 0, container: 0 } };
  for (const file of allFiles) {
    const raw = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [needle, kind] of FORBIDDEN) {
      let idx = raw.indexOf(needle);
      while (idx !== -1) {
        forbidden.push({ file, kind, line: raw.slice(0, idx).split("\n").length });
        idx = raw.indexOf(needle, idx + needle.length);
      }
    }
    const parsed = stripUnsupported(fs.readFileSync(file, "utf8"));
    parser.files += 1;
    for (const key of Object.keys(parser.stats)) parser.stats[key] += parsed.stats[key];
  }
  return { files: allFiles.length, forbidden, parser };
}

/* ---------- 3. Messung im Browser --------------------------------------- */

const measure = (page) =>
  page.evaluate(() => {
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
    const badRgb = (c) => {
      if (!c || c.a <= 0.02) return false;
      const { r, g, b } = c;
      const blueish = b > r + 25 && b > g + 5 && b > 60;
      const turquoise = g > 180 && b > 140 && r < 160;
      const neon =
        r > 215 && g > 180 && b < 90 && !(r >= 195 && r <= 210 && g >= 155 && g <= 170 && b >= 30 && b <= 50);
      const isGray = r === 154 && g === 163 && b === 173;
      return (blueish || turquoise || neon) && !isGray;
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
        cls: (el.className?.toString?.() || "").slice(0, 60),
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
        cls: (el.className?.toString?.() || "").slice(0, 50),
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
            if (ix > 3 && iy > 3) overlaps.push({ a: a.t, b: b.t, ix: Math.round(ix), iy: Math.round(iy) });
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
        cls: (el.className?.toString?.() || "").slice(0, 60),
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
        t: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 30),
      }));

    const badBackgrounds = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!vis(el)) continue;
      const cs = getComputedStyle(el);
      const bg = parse(cs.backgroundColor);
      if (badRgb(bg)) {
        badBackgrounds.push({ cls: (el.className?.toString?.() || "").slice(0, 40), color: cs.backgroundColor });
      }
      const img = cs.backgroundImage || "";
      if (img.includes("gradient")) {
        for (const m of img.matchAll(/rgba?\(([^)]+)\)/g)) {
          const p = m[1].split(",").map((v) => parseFloat(v));
          if (badRgb({ r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 })) {
            badBackgrounds.push({ cls: (el.className?.toString?.() || "").slice(0, 40), color: m[0] });
            break;
          }
        }
      }
    }

    const bodyBg = getComputedStyle(document.body).backgroundColor;
    const bodyParsed = parse(bodyBg);
    const bgDark = !bodyParsed || bodyParsed.a === 0 || Math.max(bodyParsed.r, bodyParsed.g, bodyParsed.b) <= 40;
    const sorted = [...textEls].sort((a, b) => a.px - b.px);
    const data = {
      viewport: { w: innerWidth, h: innerHeight },
      bodyBg,
      bgDark,
      docWidth: document.documentElement.scrollWidth,
      docHeight: document.documentElement.scrollHeight,
      scrollX: document.documentElement.scrollWidth > innerWidth + 1,
      scrollY: document.documentElement.scrollHeight > innerHeight + 1,
      minText: sorted[0] ? { t: sorted[0].t, px: sorted[0].px, cls: sorted[0].cls } : null,
      textCount: textEls.length,
      targetCount: targets.length,
      minTarget: [...targets].sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h))[0] ?? null,
      targets,
      textSizes: sorted.slice(0, 8),
      overlapCount: overlaps.length,
      overlaps: overlaps.slice(0, 8),
      clipped,
      outside,
      badBackgrounds: badBackgrounds.slice(0, 8),
      headerCount: document.querySelectorAll(".stage__head, .tvgate__head, .tvframe__head, .sitehead").length,
      routeClass: document.body.className
        .split(/\s+/)
        .filter((c) => c.startsWith("r-"))
        .join(" "),
    };
    return data;
  });

function evaluateCase(data, c, responseStatus) {
  const reasons = [];
  if (responseStatus !== 200) reasons.push(`status ${responseStatus}`);
  if (!data.bgDark) reasons.push(`bg ${data.bodyBg}`);
  if (data.scrollX) reasons.push(`scrollX ${data.docWidth}`);
  if (!data.minText || data.minText.px < c.minText) reasons.push(`minText ${data.minText?.px ?? "-"} < ${c.minText}`);
  if (!data.minTarget || Math.min(data.minTarget.w, data.minTarget.h) < c.minTarget) {
    reasons.push(`minTarget ${data.minTarget ? `${data.minTarget.w}x${data.minTarget.h}` : "-"} < ${c.minTarget}`);
  }
  const belowTarget = data.targets.filter((t) => Math.min(t.w, t.h) < c.minTarget);
  if (belowTarget.length) reasons.push(`Ziele<${c.minTarget} (${belowTarget.length})`);
  const belowText = data.textSizes.filter((t) => t.px < c.minText);
  if (belowText.length) reasons.push(`Text<${c.minText} (${belowText.length})`);
  if (data.overlapCount) reasons.push(`Ueberlappung ${data.overlapCount}`);
  if (data.clipped.length) reasons.push(`abgeschnitten ${data.clipped.length}`);
  if (data.outside.length) reasons.push(`ausserhalb ${data.outside.length}`);
  if (data.badBackgrounds.length) reasons.push(`Altfarbe ${data.badBackgrounds.length}`);
  if (!data.headerCount) reasons.push("Kopfzeile fehlt");
  return { reasons, belowTarget: belowTarget.slice(0, 6) };
}

/* ---------- 4. Durchlauf ------------------------------------------------- */

const colorScan = runColorScan();
const assets = scanAssets();
const css = scanCss();
const out = {
  round: 36,
  base: BASE,
  colorScan: {
    cssFiles: colorScan.cssFiles,
    oldHits: colorScan.oldHits,
    oldByFile: colorScan.oldByFile,
    strictFiles: colorScan.strictFiles,
    strictForeign: colorScan.strictForeign,
    strictByFile: colorScan.strictByFile,
    exitCode: colorScan.exitCode,
  },
  assets,
  css: { files: css.files, forbidden: css.forbidden, parser: css.parser },
  pages: [],
  missing: [],
  oldEngine: [],
  reducedMotion: null,
  failures: [],
};

if (colorScan.oldHits !== 0) out.failures.push({ key: "scan", reasons: [`Altfarben ${colorScan.oldHits}`] });
if (colorScan.strictForeign !== 0) out.failures.push({ key: "scan", reasons: [`Fremdfarben ${colorScan.strictForeign}`] });
if (assets.violations !== 0) out.failures.push({ key: "assets", reasons: [`Fremdfarben in SVG ${assets.violations}`] });
if (css.forbidden.length) out.failures.push({ key: "css", reasons: [`verbotene Konstrukte ${css.forbidden.length}`] });
if (Object.values(css.parser.stats).some((n) => n > 0)) {
  out.failures.push({ key: "parser", reasons: [JSON.stringify(css.parser.stats)] });
}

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

async function makeContext({ viewport, storageState, reducedMotion = "no-preference", oldEngine = false, userAgent }) {
  const ctx = await browser.newContext({
    viewport,
    storageState: storageState && fs.existsSync(storageState) ? storageState : undefined,
    reducedMotion,
    userAgent,
  });
  await ctx.addInitScript((key) => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
  }, WELCOME_KEY);
  if (oldEngine) {
    await ctx.route("**/*.css", async (route) => {
      try {
        const response = await route.fetch();
        const body = await response.text();
        const { css: stripped } = stripUnsupported(body);
        await route.fulfill({
          response,
          body: stripped,
          headers: { ...response.headers(), "content-type": "text/css; charset=utf-8" },
        });
      } catch {
        await route.continue();
      }
    });
  }
  return ctx;
}

async function runCase(ctx, c, viewport, prefix, recordMain = true) {
  const page = await ctx.newPage();
  let status = 0;
  try {
    const response = await page.goto(`${BASE}${c.route}`, { waitUntil: "domcontentloaded", timeout: 30000 });
    status = response?.status() ?? 0;
    await sleep(900);
    const data = await measure(page);
    const shot = path.join(OUT, `${prefix}${c.key}-${viewport.width}x${viewport.height}.png`);
    await page.screenshot({ path: shot });
    const { reasons, belowTarget } = evaluateCase(data, c, status);
    const record = {
      key: c.key,
      route: c.route,
      viewport: `${viewport.width}x${viewport.height}`,
      status,
      ok: reasons.length === 0,
      reasons,
      shot,
      minText: data.minText,
      minTarget: data.minTarget,
      targetCount: data.targetCount,
      textCount: data.textCount,
      belowTarget,
      belowText: data.textSizes.filter((t) => t.px < c.minText),
      overlapCount: data.overlapCount,
      overlaps: data.overlaps,
      clipped: data.clipped,
      outside: data.outside,
      badBackgrounds: data.badBackgrounds,
      scrollX: data.scrollX,
      scrollY: data.scrollY,
      docWidth: data.docWidth,
      bodyBg: data.bodyBg,
      headerCount: data.headerCount,
      routeClass: data.routeClass,
    };
    if (recordMain) out.pages.push(record);
    if (!record.ok) out.failures.push({ key: `${prefix}${c.key}`, reasons });
    console.log(
      `${`${prefix}${c.key}`.padEnd(20)} ${record.ok ? "OK  " : "FAIL"} minText=${data.minText?.px ?? "-"} minTarget=${data.minTarget ? `${data.minTarget.w}x${data.minTarget.h}` : "-"} overlaps=${data.overlapCount} clipped=${data.clipped.length} outside=${data.outside.length} scrollX=${data.scrollX} alt=${data.badBackgrounds.length} head=${data.headerCount}${reasons.length ? " => " + reasons.join(", ") : ""}`,
    );
    if (!record.ok) {
      if (record.belowTarget.length) console.log("  belowTarget", JSON.stringify(record.belowTarget.slice(0, 4)));
      if (record.overlaps.length) console.log("  overlaps", JSON.stringify(record.overlaps.slice(0, 4)));
      if (record.clipped.length) console.log("  clipped", JSON.stringify(record.clipped.slice(0, 4)));
      if (record.outside.length) console.log("  outside", JSON.stringify(record.outside.slice(0, 4)));
      if (record.badBackgrounds.length) console.log("  alt", JSON.stringify(record.badBackgrounds.slice(0, 4)));
    }
    return record;
  } catch (error) {
    const reasons = [`Ladefehler ${String(error).slice(0, 140)}`];
    out.failures.push({ key: `${prefix}${c.key}`, reasons });
    console.log(`${`${prefix}${c.key}`.padEnd(20)} ERROR ${reasons[0]}`);
    return { key: c.key, route: c.route, viewport: `${viewport.width}x${viewport.height}`, status, ok: false, reasons };
  } finally {
    await page.close();
  }
}

try {
  /* 3a. Handy 390x844 */
  const mobile = await makeContext({ viewport: { width: 390, height: 844 }, storageState: FAMILY_STATE });
  const mobilePages = {};
  for (const c of MOBILE_CASES) mobilePages[c.key] = await runCase(mobile, c, { width: 390, height: 844 }, "");
  await mobile.close();

  /* 3b. TV 1920x1080 */
  const tv = await makeContext({ viewport: { width: 1920, height: 1080 }, storageState: TV_STATE });
  for (const c of TV_CASES) await runCase(tv, c, { width: 1920, height: 1080 }, "");
  const missingRes = await tv.request.get(`${BASE}/tv/spiele`);
  out.missing.push({
    route: "/tv/spiele",
    status: missingRes.status(),
    note: missingRes.status() === 404 ? "Route existiert nicht (404), daher übersprungen" : "Route vorhanden",
  });
  console.log(`tv/spiele            ${missingRes.status()}  ${out.missing[0].note}`);
  await tv.close();

  /* 4. Alter Engine-UA (Sony Silk, gestripptes CSS) */
  const oldPhone = await makeContext({
    viewport: { width: 390, height: 844 },
    storageState: FAMILY_STATE,
    oldEngine: true,
    userAgent: OLD_UA,
  });
  for (const c of MOBILE_CASES) {
    const rec = await runCase(oldPhone, c, { width: 390, height: 844 }, "alt-", false);
    out.oldEngine.push({ mode: "handy", ua: OLD_UA, ...rec });
  }
  await oldPhone.close();

  const oldTv = await makeContext({
    viewport: { width: 1920, height: 1080 },
    storageState: TV_STATE,
    oldEngine: true,
    userAgent: OLD_UA,
  });
  for (const c of TV_CASES) {
    const rec = await runCase(oldTv, c, { width: 1920, height: 1080 }, "alt-", false);
    out.oldEngine.push({ mode: "tv", ua: OLD_UA, ...rec });
  }
  await oldTv.close();

  /* 5. prefers-reduced-motion */
  const calm = await makeContext({
    viewport: { width: 390, height: 844 },
    storageState: FAMILY_STATE,
    reducedMotion: "reduce",
  });
  const calmPage = await calm.newPage();
  await calmPage.goto(`${BASE}/spiele/solo`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(700);
  const calmSolo = await calmPage.evaluate(() => {
    const cs = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const s = getComputedStyle(el);
      return { animationName: s.animationName, transitionDuration: s.transitionDuration };
    };
    return {
      prefersReduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      card: cs(".memory__card"),
      button: cs(".memory__meta .hb-btn"),
    };
  });
  await calmPage.goto(`${BASE}/familieparty/brett`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(700);
  const calmBrett = await calmPage.evaluate(() => {
    const cs = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const s = getComputedStyle(el);
      return { animationName: s.animationName, transitionDuration: s.transitionDuration };
    };
    return {
      prefersReduced: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      tile: cs(".brett__tile"),
      button: cs(".brett__btn"),
    };
  });
  await calmPage.screenshot({ path: path.join(OUT, "runde-36-brett-ruhig-390x844.png") });
  await calm.close();
  const still = (v) => !v || parseFloat(v.transitionDuration) <= 0.01;
  const calmOk =
    calmSolo.prefersReduced &&
    calmSolo.card?.animationName === "none" &&
    still(calmSolo.card) &&
    still(calmSolo.button) &&
    calmBrett.prefersReduced &&
    calmBrett.tile?.animationName === "none" &&
    still(calmBrett.tile) &&
    still(calmBrett.button);
  out.reducedMotion = { ok: calmOk, solo: calmSolo, brett: calmBrett };
  if (!calmOk) out.failures.push({ key: "reduced-motion", reasons: [JSON.stringify(out.reducedMotion)] });
  console.log(`reduced-motion       ${calmOk ? "OK  " : "FAIL"} ${JSON.stringify(out.reducedMotion)}`);
} finally {
  await browser.close();
}

/* ---------- 5. Zusammenfassung ------------------------------------------ */

const allPages = out.pages;
out.summary = {
  scanOldColors: colorScan.oldHits,
  scanStrictForeign: colorScan.strictForeign,
  scanCssFiles: colorScan.cssFiles,
  strictFiles: colorScan.strictFiles,
  assetFiles: assets.files,
  assetForeign: assets.violations,
  forbidden: css.forbidden.length,
  parser: css.parser.stats,
  pages: allPages.length,
  pagesOk: allPages.filter((p) => p.ok).length,
  mobilePages: allPages.filter((p) => p.viewport === "390x844").length,
  tvPages: allPages.filter((p) => p.viewport === "1920x1080").length,
  overlaps: allPages.reduce((n, p) => n + (p.overlapCount ?? 0), 0),
  clipped: allPages.reduce((n, p) => n + (p.clipped?.length ?? 0), 0),
  outside: allPages.reduce((n, p) => n + (p.outside?.length ?? 0), 0),
  scrollX: allPages.filter((p) => p.scrollX).length,
  oldBackgrounds: allPages.reduce((n, p) => n + (p.badBackgrounds?.length ?? 0), 0),
  mobileMinTextPx: Math.min(...allPages.filter((p) => p.viewport === "390x844").map((p) => p.minText?.px ?? 99)),
  mobileMinTargetPx: Math.min(
    ...allPages
      .filter((p) => p.viewport === "390x844")
      .map((p) => Math.min(p.minTarget?.w ?? 99, p.minTarget?.h ?? 99)),
  ),
  tvMinTextPx: Math.min(...allPages.filter((p) => p.viewport === "1920x1080").map((p) => p.minText?.px ?? 99)),
  tvMinTargetPx: Math.min(
    ...allPages
      .filter((p) => p.viewport === "1920x1080")
      .map((p) => Math.min(p.minTarget?.w ?? 99, p.minTarget?.h ?? 99)),
  ),
  oldEngineOk: out.oldEngine.length > 0 && out.oldEngine.every((p) => p.ok),
  oldEngineCases: out.oldEngine.length,
  reducedMotion: out.reducedMotion?.ok ?? false,
  missingRoutes: out.missing,
  failed: out.failures.length,
};

fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));
console.log(`SCAN ${JSON.stringify(out.summary)}`);
if (out.failures.length) console.log(`FAILURES ${JSON.stringify(out.failures).slice(0, 2200)}`);
process.exit(out.failures.length ? 1 : 0);
