/**
 * Runde 33: Welle 3 (gemeinsame Basis) und alte TV-Browser belegen.
 *
 * 1. Statischer Scan: Die TV-CSS (app/tv/**, components/tv/**, tokens.css)
 *    enthält kein :has(), kein color-mix(), kein oklch(), kein @container.
 *    Dazu alte Blau-/Türkis-/Neon-Werte und feste Rahmen pruefen.
 * 2. CSS-Parser-Test: Ein eigener Parser entfernt wie ein alter Chromium-
 *    Browser alle Regeln mit :has(), @container sowie Deklarationen mit
 *    color-mix()/oklch(). Jede TV-Seite wird mit diesem gefilterten CSS
 *    geladen. Trotzdem muessen Hintergrund dunkel, Rahmen nicht fixed,
 *    Text >= 28 px, Ziele >= 56 px, keine Ueberlappung und kein Scrollen da sein.
 * 3. Screenshots in screenshots/runde-33/ (1920x1080, 1280x720, 390x844),
 *    Messwerte in screenshots/runde-33/messung.json.
 *
 * Aufruf (Server laeuft, TV- und Familien-State vorhanden):
 *   BASE=http://127.0.0.1:3012 TV_STATE=tmp/r32-tv-state.json \
 *     FAMILY_STATE=tmp/r32-family-state.json node scripts/runde-33-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const FAMILY_STATE = process.env.FAMILY_STATE ?? "tmp/r32-family-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-33";
const JSON_OUT = process.env.OUT_JSON ?? `${OUT}/messung.json`;
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const prisma = new PrismaClient();

async function setStage(stage) {
  await prisma.tvStage.upsert({
    where: { id: "haushalt" },
    create: { id: "haushalt", stage, updatedAt: new Date() },
    update: { stage, updatedAt: new Date() },
  });
}

/* ---------- 1. Statischer Scan ------------------------------------------- */

function walkCss(dir, list = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walkCss(p, list);
    else if (entry.name.endsWith(".css")) list.push(p);
  }
  return list;
}

const PALETTE = ["#0b0d10", "#12161c", "#1e252e", "#c9a227", "#f2efe9", "#9aa3ad", "#7bbf9a", "#d98c5f"];
const FORBIDDEN = [
  [":has(", "has"],
  ["color-mix(", "color-mix"],
  ["oklch(", "oklch"],
  ["@container", "container"],
];

function scanCss() {
  const files = [
    ...walkCss("app/tv"),
    ...walkCss("components/tv"),
    "app/design/tokens.css",
  ].sort();
  const report = {
    files: files.length,
    forbidden: [],
    oldBlueNeon: [],
    foreignHex: [],
    fixedInFrame: [],
    imported: {},
  };
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const [needle, kind] of FORBIDDEN) {
      let idx = text.indexOf(needle);
      while (idx !== -1) {
        const line = text.slice(0, idx).split("\n").length;
        report.forbidden.push({ file, kind, line });
        idx = text.indexOf(needle, idx + needle.length);
      }
    }
    for (const m of text.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
      const hex = m[0].toLowerCase();
      const short = hex.length === 4;
      const base = (short ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex.slice(0, 7));
      if (!PALETTE.includes(base)) report.foreignHex.push({ file, hex: m[0] });
    }
    for (const m of text.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
      const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
      const blueish = b > r + 25 && b > g + 5 && b > 60;
      const turquoise = g > 180 && b > 140 && r < 160;
      const neon = r > 215 && g > 180 && b < 90 && !(r >= 195 && r <= 210 && g >= 155 && g <= 170 && b >= 30 && b <= 50);
      const isGray = r === 154 && g === 163 && b === 173;
      const isSuccess = r === 123 && g === 191 && b === 154;
      const isWarning = r === 217 && g === 140 && b === 95;
      if ((blueish || turquoise || neon) && !isGray && !isSuccess && !isWarning) {
        report.oldBlueNeon.push({ file, rgb: `rgb(${r},${g},${b})` });
      }
    }
    if (["tv-frame.css", "tv-base.css", "tvstart.css", "koppeln-tv.css"].includes(path.basename(file))) {
      text.split("\n").forEach((line, i) => {
        if (/position:\s*fixed/.test(line)) report.fixedInFrame.push({ file, line: i + 1 });
      });
    }
  }
  // Per TV-Seiten importierte CSS: keine TV-Elternteil-Regeln und keine Mischfunktionen mehr.
  const imported = [
    "app/globals.css",
    "app/(shell)/shell.css",
    "app/wochenpack.css",
    "app/essen/essen.css",
    "app/essen/duell/duell.css",
    "components/kisten/kisten.css",
  ];
  const tvRoot = /\.(tv-root|tv-shell|tvstart|tvk|tvb|tvu|tvzug|tvrev|tvw|k?tv|etv|kkv|chrontv|budtv|stv|tvgate|tvfp|mtv|tvhaus)\b/;
  for (const file of imported) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const lines = text.split("\n");
    const hits = [];
    const tvFiles = ["app/wochenpack.css", "app/essen/essen.css", "app/essen/duell/duell.css", "components/kisten/kisten.css"];
    lines.forEach((line, i) => {
      if (line.includes(":has(") && tvRoot.test(line)) hits.push({ line: i + 1, text: line.trim().slice(0, 90) });
      if (tvFiles.includes(file) && /color-mix\(|oklch\(|@container/.test(line)) hits.push({ line: i + 1, text: line.trim().slice(0, 90) });
    });
    // body:has(...) mit TV-Klasse (auch ueber Zeilen).
    for (const m of text.matchAll(/body:has\(([^)]*)\)/g)) {
      if (tvRoot.test(m[1])) {
        const line = text.slice(0, m.index).split("\n").length;
        hits.push({ line, text: `body:has(${m[1].slice(0, 50)})` });
      }
    }
    report.imported[file] = hits;
  }
  return report;
}

/* ---------- 2. CSS-Parser ohne :has / color-mix / oklch / @container ------- */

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
      // ; vor { (z. B. @charset/@import) durchreichen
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
        // @keyframes/@font-face: color-mix/oklch kommen dort nicht vor.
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
        else if (!dropped) out += text.slice(k, q);
      }
      k = q;
    }
    return out;
  }

  const css = parse(cssText);
  return { css, stats };
}

/* ---------- 3. Messung im Browser --------------------------------------- */

const measure = (page, mode) =>
  page.evaluate((mode) => {
    const minFont = mode === "phone" ? 14 : 28;
    const minTarget = mode === "phone" ? 44 : 56;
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
    const isGray = (c) => Math.round(c.r) === 154 && Math.round(c.g) === 163 && Math.round(c.b) === 173;

    const textEls = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      const t = n.textContent.trim();
      if (!t) continue;
      const el = n.parentElement;
      if (!el || !vis(el) || el instanceof SVGElement) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
      if (rects.length === 0) continue;
      const cs = getComputedStyle(el);
      textEls.push({
        el,
        t: t.slice(0, 60),
        px: Math.round(parseFloat(cs.fontSize) * 10) / 10,
        cls: (el.className?.toString?.() || "").slice(0, 60),
        rects,
      });
    }

    const focusables = [
      ...document.querySelectorAll(
        'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),summary,[tabindex]:not([tabindex="-1"])',
      ),
    ].filter(vis);
    const targets = focusables.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        t: (el.getAttribute("aria-label") || el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 44),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });

    const overlaps = [];
    for (let i = 0; i < textEls.length; i += 1) {
      for (let j = i + 1; j < textEls.length; j += 1) {
        const a = textEls[i];
        const b = textEls[j];
        if (a.el.contains(b.el) || b.el.contains(a.el) || a.el === b.el) continue;
        for (const ra of a.rects) {
          for (const rb of b.rects) {
            const ix = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
            const iy = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
            if (ix > 3 && iy > 3) {
              overlaps.push({
                a: a.t.slice(0, 40),
                aCls: a.cls,
                b: b.t.slice(0, 40),
                bCls: b.cls,
                ix: Math.round(ix),
                iy: Math.round(iy),
              });
            }
          }
        }
      }
    }

    const clipped = [...document.querySelectorAll("*")]
      .filter((el) => {
        if (el.tagName === "HTML" || el.tagName === "BODY" || !vis(el)) return false;
        if (el.closest(".tvkeys") || el.closest(".tvb__dock")) return false;
        const cs = getComputedStyle(el);
        const clipY = ["hidden", "clip"].includes(cs.overflowY) && el.scrollHeight - el.clientHeight > 4;
        const clipX = ["hidden", "clip"].includes(cs.overflowX) && el.scrollWidth - el.clientWidth > 4;
        return clipY || clipX;
      })
      .slice(0, 12)
      .map((el) => ({
        cls: (el.className?.toString?.() || "").slice(0, 60),
        t: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 40),
      }));

    const offscreen = [...document.querySelectorAll("*")]
      .filter((el) => {
        if (el.tagName === "HTML" || el.tagName === "BODY" || !vis(el)) return false;
        if (el.closest(".tvkeys") || el.closest(".tvb__dock")) return false;
        const r = el.getBoundingClientRect();
        return r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.left < -1 || r.top < -1;
      })
      .slice(0, 12)
      .map((el) => ({ cls: (el.className?.toString?.() || "").slice(0, 60) }));

    const shellEl = document.querySelector(".tv-shell");
    const shellCs = shellEl ? getComputedStyle(shellEl) : null;
    const bg = shellCs ? parse(shellCs.backgroundColor) : null;

    // Helle Blau-/Neon-Hintergruende sichtbarer Elemente (Palette-Grau ausgenommen).
    const badBackgrounds = [];
    for (const el of [document.documentElement, document.body, ...document.querySelectorAll("*")]) {
      if (el !== document.body && el !== document.documentElement && !vis(el)) continue;
      const cs = getComputedStyle(el);
      const c = parse(cs.backgroundColor);
      if (!c || c.a <= 0.05) continue;
      if (isGray(c)) continue;
      // Dunkle Palettenflaechen (#0b0d10, #12161c, #1e252e) sind erlaubt.
      const surface =
        (Math.round(c.r) === 11 && Math.round(c.g) === 13 && Math.round(c.b) === 16) ||
        (Math.round(c.r) === 18 && Math.round(c.g) === 22 && Math.round(c.b) === 28) ||
        (Math.round(c.r) === 30 && Math.round(c.g) === 37 && Math.round(c.b) === 46);
      if (surface) continue;
      const blueish = c.b > c.r + 8;
      const neon = c.r > 215 && c.g > 180 && c.b < 90;
      if (blueish || neon) {
        badBackgrounds.push({
          cls: (el.className?.toString?.() || el.tagName).slice(0, 50),
          value: cs.backgroundColor,
        });
      }
      if (badBackgrounds.length >= 8) break;
    }

    // Rahmen: nie fixed. Zusaetzlich alle fixed-Elemente innerhalb der TV-Huelle zaehlen.
    const frameSel = ".tv-shell, .tv-shell__main, .tvframe, .tvstart, .tvb, .tvu, .tvzug";
    const frameFixed = [...document.querySelectorAll(frameSel)]
      .filter(vis)
      .filter((el) => getComputedStyle(el).position === "fixed")
      .map((el) => ({
        cls: (el.className?.toString?.() || "").slice(0, 70),
        position: getComputedStyle(el).position,
      }));
    const fixedInside = [...document.querySelectorAll(".tv-shell *")]
      .filter(vis)
      .filter((el) => getComputedStyle(el).position === "fixed")
      .slice(0, 8)
      .map((el) => ({
        cls: (el.className?.toString?.() || "").slice(0, 50),
        t: (el.innerText || "").trim().replace(/\s+/g, " ").slice(0, 30),
      }));

    const classNames = shellEl ? shellEl.className.toString() : "";
    const routeClass =
      /(^|\s)(tv-start|tv-koppeln|tv-buehne|tv-haus|tv-uebersicht|tv-route)(\s|$)/.exec(classNames) !== null;
    const rootRouteClass =
      [...document.querySelectorAll('[class*="tv-"]')]
        .map((el) => el.className.toString())
        .find((c) => /(^|\s)tv-(start|koppeln|buehne|haus|uebersicht)(\s|$)/.test(c)) ?? null;

    return {
      path: location.pathname + location.search,
      shellBg: shellCs ? shellCs.backgroundColor : null,
      bodyBg: getComputedStyle(document.body).backgroundColor,
      bgDark: bg ? Math.max(bg.r, bg.g, bg.b) <= 32 && bg.b <= bg.r + 8 : false,
      badBackgrounds,
      minText: [...textEls].sort((a, b) => a.px - b.px)[0] ?? null,
      belowMin: textEls.filter((x) => x.px < minFont).map((x) => ({ t: x.t.slice(0, 30), px: x.px, cls: x.cls })).slice(0, 8),
      minTarget: [...targets].sort((a, b) => Math.min(a.w, a.h) - Math.min(b.w, b.h))[0] ?? null,
      belowTarget: targets.filter((t) => t.w < minTarget || t.h < minTarget).slice(0, 8),
      overlapCount: overlaps.length,
      overlaps: overlaps.slice(0, 8),
      clipped,
      offscreen,
      scroll: document.documentElement.scrollHeight > innerHeight + 1 || document.documentElement.scrollWidth > innerWidth + 1,
      scrollX: document.documentElement.scrollWidth > innerWidth + 1,
      frameFixed,
      fixedInside,
      routeClass,
      rootRouteClass,
      shellClasses: classNames.slice(0, 160),
      title: document.title,
    };
  }, mode);

/* ---------- 4. Faelle: alle TV-Flaechen im alten-Browser-Modus ------------ */

const CASES = [
  { label: "heute", route: "/tv", stage: "heute" },
  { label: "buehne", route: "/tv/buehne", stage: "heute" },
  { label: "haushalt", route: "/tv/buehne", stage: "haushalt" },
  { label: "haus3d", route: "/tv/buehne", stage: "haus3d" },
  { label: "spiele", route: "/tv/buehne", stage: "spiele" },
  { label: "essen-buehne", route: "/tv/buehne", stage: "essen" },
  { label: "haus", route: "/tv/haus", stage: "haus" },
  { label: "muell", route: "/tv/muell", stage: "muell" },
  { label: "essen", route: "/tv/essen", stage: "essen" },
  { label: "essen-alltag", route: "/tv/essen/alltag", stage: "essen" },
  { label: "essen-duell", route: "/tv/essen/duell", stage: "essen" },
  { label: "essen-sammlung", route: "/tv/essen/sammlung", stage: "essen" },
  { label: "zug", route: "/tv/zug", stage: "zug" },
  { label: "kisten", route: "/tv/kisten", stage: "kisten" },
  { label: "chronik", route: "/tv/chronik", stage: "chronik" },
  { label: "rueckblick", route: "/tv/rueckblick", stage: "chronik" },
  { label: "budget", route: "/tv/budget", stage: "budget" },
  { label: "sonntag", route: "/tv/sonntag", stage: "sonntag" },
  { label: "koppeln", route: "/tv/koppeln", stage: "heute" },
  { label: "familieparty", route: "/tv/familieparty", stage: "spiele" },
  { label: "uebersicht", route: "/tv/uebersicht", stage: "uebersicht" },
];

const SHOT_1920 = new Set([
  "heute",
  "koppeln",
  "haus3d",
  "haus",
  "uebersicht",
  "essen",
  "kisten",
  "budget",
  "chronik",
  "sonntag",
  "familieparty",
  "zug",
]);
const SHOT_1280 = new Set(["heute", "koppeln", "haus3d"]);

const scanned = scanCss();
const out = {
  scanned,
  parser: { files: 0, stats: { has: 0, mix: 0, oklch: 0, container: 0 } },
  cases: {},
  phone: null,
  failures: [],
};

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

async function makeOldContext(viewport, storageState) {
  const ctx = await browser.newContext({
    viewport: { width: viewport[0], height: viewport[1] },
    storageState,
    reducedMotion: "no-preference",
  });
  await ctx.route("**/*.css", async (route) => {
    try {
      const response = await route.fetch();
      const body = await response.text();
      const { css, stats } = stripUnsupported(body);
      out.parser.files += 1;
      for (const k of Object.keys(stats)) out.parser.stats[k] += stats[k];
      await route.fulfill({ response, body: css, headers: { ...response.headers(), "content-type": "text/css; charset=utf-8" } });
    } catch {
      await route.continue();
    }
  });
  return ctx;
}

for (const [w, h] of [[1920, 1080], [1280, 720]]) {
  const ctx = await makeOldContext([w, h], TV_STATE);
  const page = await ctx.newPage();
  for (const c of CASES) {
    const key = `old-${c.label}-${w}`;
    try {
      await setStage(c.stage);
      await page.goto(BASE + c.route, { waitUntil: "domcontentloaded", timeout: 30000 });
      await sleep(1700);
      const data = await measure(page, "tv");
      const needShot = (w === 1920 && SHOT_1920.has(c.label)) || (w === 1280 && SHOT_1280.has(c.label));
      if (needShot) {
        const file = `${OUT}/runde-33-${c.label}-${w}x${h}.png`;
        await page.screenshot({ path: file });
        data.shot = file;
      }
      const reasons = [];
      if (!data.bgDark) reasons.push(`bg(${data.shellBg})`);
      if (data.badBackgrounds.length) reasons.push(`badBg(${data.badBackgrounds.length})`);
      if (data.frameFixed.length) reasons.push(`frameFixed(${data.frameFixed.length})`);
      if (data.belowMin.length) reasons.push(`text<28 (${data.belowMin.length})`);
      if (data.belowTarget.length) reasons.push(`target<56 (${data.belowTarget.length})`);
      if (data.overlapCount) reasons.push(`overlaps (${data.overlapCount})`);
      if (data.clipped.length) reasons.push(`clipped (${data.clipped.length})`);
      if (data.offscreen.length) reasons.push(`offscreen (${data.offscreen.length})`);
      if (data.scroll) reasons.push("scroll");
      if (!data.routeClass) reasons.push("routeClass");
      data.ok = reasons.length === 0;
      data.reasons = reasons;
      out.cases[key] = data;
      if (reasons.length) out.failures.push({ key, reasons });
      console.log(
        `${key} ${data.ok ? "OK" : "FAIL"} bg=${data.shellBg} dark=${data.bgDark} badBg=${data.badBackgrounds.length} fixed=${data.frameFixed.length}/${data.fixedInside.length} minText=${data.minText?.px ?? "-"} below=${data.belowMin.length} minTarget=${data.minTarget ? `${data.minTarget.w}x${data.minTarget.h}` : "-"} belowT=${data.belowTarget.length} overlaps=${data.overlapCount} clipped=${data.clipped.length} offscreen=${data.offscreen.length} scroll=${data.scroll} route=${data.rootRouteClass ?? "-"}${reasons.length ? " reasons=" + reasons.join(",") : ""}`,
      );
      if (reasons.length) {
        if (data.overlaps.length) console.log("  overlaps", JSON.stringify(data.overlaps.slice(0, 3)));
        if (data.badBackgrounds.length) console.log("  badBg", JSON.stringify(data.badBackgrounds.slice(0, 3)));
        if (data.frameFixed.length) console.log("  frameFixed", JSON.stringify(data.frameFixed));
        if (data.belowMin.length) console.log("  belowMin", JSON.stringify(data.belowMin.slice(0, 3)));
        if (data.belowTarget.length) console.log("  belowTarget", JSON.stringify(data.belowTarget.slice(0, 3)));
      }
    } catch (err) {
      out.failures.push({ key, reasons: [String(err).slice(0, 200)] });
      console.log(`${key} ERROR ${String(err).slice(0, 180)}`);
    }
  }
  // Infos nach dem Haus-3D-Einstieg auf /tv (erste Eingabe beendet ihn).
  if (w === 1920) {
    try {
      await setStage("heute");
      await page.goto(BASE + "/tv", { waitUntil: "domcontentloaded", timeout: 30000 });
      await sleep(1200);
      await page.keyboard.press("Escape");
      await sleep(600);
      const data = await measure(page, "tv");
      const file = `${OUT}/runde-33-heute-infos-1920x1080.png`;
      await page.screenshot({ path: file });
      data.shot = file;
      const reasons = [];
      if (!data.bgDark) reasons.push(`bg(${data.shellBg})`);
      if (data.frameFixed.length) reasons.push(`frameFixed(${data.frameFixed.length})`);
      if (data.belowMin.length) reasons.push(`text<28 (${data.belowMin.length})`);
      if (data.belowTarget.length) reasons.push(`target<56 (${data.belowTarget.length})`);
      if (data.overlapCount) reasons.push(`overlaps (${data.overlapCount})`);
      if (data.clipped.length) reasons.push(`clipped (${data.clipped.length})`);
      if (data.offscreen.length) reasons.push(`offscreen (${data.offscreen.length})`);
      if (data.scroll) reasons.push("scroll");
      data.ok = reasons.length === 0;
      data.reasons = reasons;
      out.cases["old-heute-infos-1920"] = data;
      if (reasons.length) out.failures.push({ key: "old-heute-infos-1920", reasons });
      console.log(`old-heute-infos-1920 ${data.ok ? "OK" : "FAIL"} bg=${data.shellBg} minText=${data.minText?.px} overlaps=${data.overlapCount} scroll=${data.scroll}${reasons.length ? " reasons=" + reasons.join(",") : ""}`);
    } catch (err) {
      out.failures.push({ key: "old-heute-infos-1920", reasons: [String(err).slice(0, 200)] });
    }
  }
  await ctx.close();
}

/* ---------- 5. Handy 390x844 -------------------------------------------- */

try {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: FAMILY_STATE,
    reducedMotion: "no-preference",
  });
  const page = await ctx.newPage();
  await page.goto(BASE + "/fernbedienung", { waitUntil: "domcontentloaded", timeout: 30000 });
  await sleep(1600);
  const data = await measure(page, "phone");
  const file = `${OUT}/runde-33-handy-fernbedienung-390x844.png`;
  await page.screenshot({ path: file });
  data.shot = file;
  const reasons = [];
  if (data.badBackgrounds.length) reasons.push(`badBg(${data.badBackgrounds.length})`);
  if (data.belowMin.length) reasons.push(`text<14 (${data.belowMin.length})`);
  if (data.belowTarget.length) reasons.push(`target<44 (${data.belowTarget.length})`);
  if (data.overlapCount) reasons.push(`overlaps (${data.overlapCount})`);
  if (data.scrollX) reasons.push("scrollX");
  data.ok = reasons.length === 0;
  data.reasons = reasons;
  out.phone = data;
  if (reasons.length) out.failures.push({ key: "phone-fernbedienung", reasons });
  console.log(`phone-fernbedienung ${data.ok ? "OK" : "FAIL"} minText=${data.minText?.px ?? "-"} below=${data.belowMin.length} minTarget=${data.minTarget ? `${data.minTarget.w}x${data.minTarget.h}` : "-"} belowT=${data.belowTarget.length} overlaps=${data.overlapCount} scrollX=${data.scrollX}${reasons.length ? " reasons=" + reasons.join(",") : ""}`);
  await ctx.close();
} catch (err) {
  out.failures.push({ key: "phone-fernbedienung", reasons: [String(err).slice(0, 200)] });
}

/* ---------- 6. Abschluss ------------------------------------------------- */

// imported-Scan: nur leere Listen erlauben.
const importedBad = Object.entries(scanned.imported).filter(([, hits]) => hits.length > 0);
if (scanned.forbidden.length) out.failures.push({ key: "css-scan", reasons: [`verbotene Konstrukte (${scanned.forbidden.length})`] });
if (scanned.oldBlueNeon.length) out.failures.push({ key: "css-scan", reasons: [`alte Blau/Neon (${scanned.oldBlueNeon.length})`] });
if (scanned.fixedInFrame.length) out.failures.push({ key: "css-scan", reasons: [`fixed im Rahmen (${scanned.fixedInFrame.length})`] });
if (importedBad.length) out.failures.push({ key: "css-import-scan", reasons: importedBad.map(([f, h]) => `${f} (${h.length})`) });

out.summary = {
  cssFiles: scanned.files,
  forbidden: scanned.forbidden.length,
  oldBlueNeon: scanned.oldBlueNeon.length,
  fixedInFrame: scanned.fixedInFrame.length,
  importedBad: importedBad.map(([f]) => f),
  parserStripped: out.parser.stats,
  cases: Object.keys(out.cases).length,
  failed: out.failures.length,
};

fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));
console.log(`SCAN ${JSON.stringify(out.summary)}`);
console.log(`FAILURES ${JSON.stringify(out.failures).slice(0, 1500)}`);
await prisma.$disconnect();
await browser.close();
process.exit(out.failures.length ? 1 : 0);
