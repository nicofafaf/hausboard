#!/usr/bin/env node
/**
 * Runde 38 – Welle 8: Abschluss Teil 1.
 *
 *   BASE=http://127.0.0.1:3012 FAMILY_STATE=tmp/r32-family-state.json \
 *   TV_STATE=tmp/r32-tv-state.json node scripts/runde-38-check.mjs
 *
 * Prüft:
 *   1. Sprachregel: keine alten Meldungen in API, Lib und Zielseiten;
 *      jede Nebenseite hat mindestens einen Treffer der neuen Regel.
 *   2. Doppelte Hinweise: 0 auf allen Nebenseiten (Handy 390x844).
 *   3. /tv/spiele: 200, Text >= 28 px, Ziele >= 56 px, keine Überlappung,
 *      kein Scrollen bei 1920x1080 und 1280x720; Screenshots.
 *   4. Root-JS vorher/nachher (initial bis load; gesamt inkl. 3D nach 1400 ms).
 *   5. CSS-Schichten: Vorher/Nachher-Scan (Referenzen in TSX/TS), gelöschte
 *      Zeilen und tote Regeln.
 *
 * Schreibt screenshots/runde-38/messung.json und die zwei TV-Screenshots.
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3012";
const FAMILY_STATE = process.env.FAMILY_STATE ?? "tmp/r32-family-state.json";
const TV_STATE = process.env.TV_STATE ?? "tmp/r32-tv-state.json";
const OUT = process.env.OUT ?? "screenshots/runde-38";
const JSON_OUT = process.env.OUT_JSON ?? `${OUT}/messung.json`;
fs.mkdirSync(OUT, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const failures = [];
const fail = (key, reasons) => failures.push({ key, reasons });

/* ---------- Quellen lesen (ohne Kommentare) ------------------------------ */

const SOURCE_EXT = /\.(tsx|ts|jsx|js)$/;
function walkFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (SOURCE_EXT.test(entry.name) && !/\.test\./.test(entry.name)) out.push(full);
  }
  return out;
}

function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|\s)\/\/.*$/gm, "");
}

const ALL_FILES = [...walkFiles("app"), ...walkFiles("components"), ...walkFiles("lib")].filter(
  (file) => !/\.test\./.test(file),
);
const ALL_TEXT = ALL_FILES.map((file) => stripComments(fs.readFileSync(file, "utf8"))).join("\n");

/* ---------- 1. Sprachregel ----------------------------------------------- */

const BANNED = /\bBitte\b|Nochmal|noch einmal|nochmal|\behrlich\b|Einen Moment|Nicht angemeldet\.|Nicht erlaubt\.|Raum nicht gefunden|Ungültiger Aufruf|Kein Zugang\.|Wird geladen …|Lädt …/;

const LANGUAGE_FILES = [
  ...walkFiles("app/api"),
  ...walkFiles("app/(shell)/verwalten"),
  ...walkFiles("app/(shell)/einstellungen"),
  ...walkFiles("app/(shell)/personen"),
  ...walkFiles("app/(shell)/kalender"),
  ...walkFiles("app/(shell)/meine"),
  ...walkFiles("app/(shell)/muell"),
  ...walkFiles("app/(shell)/woche"),
  ...walkFiles("app/essen"),
  ...walkFiles("app/packs"),
  ...walkFiles("app/chronik"),
  ...walkFiles("components/verwalten"),
  ...walkFiles("components/admin"),
  ...walkFiles("components/settings"),
  ...walkFiles("components/people"),
  ...walkFiles("components/reminders"),
  ...walkFiles("components/muell"),
  ...walkFiles("components/waste"),
  ...walkFiles("components/essen"),
  ...walkFiles("components/packs"),
  ...walkFiles("components/kochbuch"),
  ...walkFiles("components/wochenpack"),
  ...walkFiles("components/zug"),
  ...walkFiles("components/kisten"),
  ...walkFiles("components/shopping"),
  ...walkFiles("components/abend"),
  ...walkFiles("components/deintag"),
  ...walkFiles("components/auth"),
  ...walkFiles("lib/haushalt"),
  ...walkFiles("lib/settings"),
  ...walkFiles("lib/security"),
  ...walkFiles("lib/muell"),
  ...walkFiles("lib/taler"),
  ...walkFiles("lib/verwalten"),
  ...walkFiles("lib/wochenpack"),
  ...walkFiles("lib/zug"),
  ...walkFiles("lib/packs"),
  ...walkFiles("lib/onboarding"),
  ...["lib/auth.ts", "lib/authActions.ts", "lib/gameActions.ts", "lib/deintag/actions.ts"].filter((f) => fs.existsSync(f)),
];
const LANGUAGE_SOURCE = [...new Set(LANGUAGE_FILES)].map((file) => ({
  file,
  text: stripComments(fs.readFileSync(file, "utf8")),
}));

const bannedHits = [];
for (const { file, text } of LANGUAGE_SOURCE) {
  const lines = text.split("\n");
  lines.forEach((line, index) => {
    if (/action\s*===\s*"nochmal"/.test(line) || /action:\s*"nochmal"/.test(line)) return;
    const match = line.match(BANNED);
    if (match) bannedHits.push({ file, line: index + 1, hit: match[0], text: line.trim().slice(0, 120) });
  });
}
if (bannedHits.length > 0) fail("sprache-alt", bannedHits.slice(0, 20));

const RULE_HIT = /fehlt|Fehlt|Versuche es erneut|Melde dich|Frag eine|lade die Seite neu|Lade die Seite neu|Wähle|wähle|Trag |trag |Trage |Lege |lege |Kopiere|kopiere|Abonniere|abonniere|Speichere|speichere|Starte |starte |Prüfe |prüfe |Gib |Öffne|öffne|Tippe|tippe|Wird |Erneut|nicht angemeldet|nicht bestätigt|Noch |Nichts |Kein |Keine |gespeichert|abgelaufen/;
const PAGE_GROUPS = [
  ["/verwalten", ["app/(shell)/verwalten", "components/verwalten", "components/admin"]],
  ["/einstellungen", ["app/(shell)/einstellungen", "components/settings"]],
  ["/personen", ["app/(shell)/personen", "components/people", "components/settings"]],
  ["/kalender", ["app/(shell)/kalender", "components/reminders", "components/settings"]],
  ["/meine", ["app/(shell)/meine"]],
  ["/essen", ["app/essen", "components/essen"]],
  ["/essen/kisten", ["app/essen/kisten", "components/kisten"]],
  ["/essen/einkauf", ["app/essen/einkauf", "components/shopping"]],
  ["/essen/budget", ["app/essen/budget", "components/essen"]],
  ["/packs", ["app/packs", "components/packs", "components/kochbuch"]],
  ["/muell", ["app/(shell)/muell", "components/muell", "components/waste", "lib/haushalt/waste"]],
  ["/chronik", ["app/chronik", "components/chronik"]],
  ["/wochenzug", ["app/(shell)/woche", "components/zug", "components/wochenpack", "lib/zug", "lib/wochenpack"]],
];
const languagePages = PAGE_GROUPS.map(([route, dirs]) => {
  const files = [...new Set(dirs.flatMap((dir) => (fs.existsSync(dir) && fs.statSync(dir).isFile() ? [dir] : walkFiles(dir))))];
  let hits = 0;
  for (const file of files) {
    const text = stripComments(fs.readFileSync(file, "utf8"));
    for (const line of text.split("\n")) {
      if (!/^[^]*["`][^"`]*["`]/.test(line) && !/[A-Za-zÄÖÜäöü]/.test(line)) continue;
      if (RULE_HIT.test(line)) hits += 1;
    }
  }
  return { route, files: files.length, hits };
});
const pagesWithoutHit = languagePages.filter((page) => page.hits === 0);
if (pagesWithoutHit.length > 0) fail("seiten-ohne-treffer", pagesWithoutHit);

/* ---------- CSS-Scan (Vorher aus Git, Nachher aus Datei) ------------------ */

function scanCss(css) {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "));
  const rules = [];
  function parse(str, base) {
    let i = 0;
    while (i < str.length) {
      const s = str.indexOf("{", i);
      if (s < 0) break;
      const sel = str.slice(i, s).trim();
      let depth = 1;
      let j = s + 1;
      while (j < str.length && depth > 0) {
        if (str[j] === "{") depth += 1;
        else if (str[j] === "}") depth -= 1;
        j += 1;
      }
      if (/^@(media|supports|layer)/.test(sel)) parse(str.slice(s + 1, j - 1), base + s + 1);
      else if (sel && !sel.startsWith("@")) rules.push({ sel, start: base + i, end: base + j });
      i = j;
    }
  }
  parse(clean, 0);
  const hasClass = (name) =>
    new RegExp(`(^|[^A-Za-z0-9_-])${name.replace(/-/g, "\\-")}([^A-Za-z0-9_-]|$)`).test(ALL_TEXT);
  const classes = new Set();
  let dead = 0;
  let deadWithAnyRef = 0;
  for (const rule of rules) {
    const parts = rule.sel.split(",").map((x) => x.trim()).filter(Boolean);
    for (const part of parts) {
      for (const m of part.matchAll(/\.([A-Za-z_][A-Za-z0-9_-]*)/g)) classes.add(m[1]);
    }
    const kept = parts.filter((part) => {
      const cls = [...part.matchAll(/\.([A-Za-z_][A-Za-z0-9_-]*)/g)].map((m) => m[1]);
      const ids = [...part.matchAll(/#([A-Za-z_][A-Za-z0-9_-]*)/g)].map((m) => m[1]);
      if (cls.length === 0 && ids.length === 0) return true;
      return cls.every(hasClass);
    });
    if (kept.length === 0) {
      dead += 1;
      const anyPart = parts.some((part) =>
        [...part.matchAll(/\.([A-Za-z_][A-Za-z0-9_-]*)/g)].some((m) => hasClass(m[1])),
      );
      if (anyPart) deadWithAnyRef += 1;
    }
  }
  const referencedClasses = [...classes].filter(hasClass).length;
  const lines = css.endsWith("\n") ? css.split("\n").length - 1 : css.split("\n").length;
  return {
    lines,
    rules: rules.length,
    classes: classes.size,
    referencedClasses,
    deadRules: dead,
    deadRulesWithAnyRef: deadWithAnyRef,
  };
}

const CSS_FILES = [
  ["app/tv/tv-wave-i.css", 1369],
  ["app/tv/tv-hb.css", 647],
];
const cssLayers = CSS_FILES.map(([file, originalLines]) => {
  const beforeCss = execFileSync("git", ["show", `HEAD:${file}`], { encoding: "utf8", maxBuffer: 5_000_000 });
  const afterCss = fs.readFileSync(file, "utf8");
  const before = scanCss(beforeCss);
  const after = scanCss(afterCss);
  return { file, originalLines, before, after, deletedLines: originalLines - after.lines };
});
const cssSummary = {
  files: cssLayers.length,
  deletedLines: cssLayers.reduce((sum, item) => sum + item.deletedLines, 0),
  beforeDeadRules: cssLayers.reduce((sum, item) => sum + item.before.deadRules, 0),
  afterDeadRules: cssLayers.reduce((sum, item) => sum + item.after.deadRules, 0),
  afterLines: cssLayers.reduce((sum, item) => sum + item.after.lines, 0),
};
if (cssSummary.afterDeadRules > 0) fail("css-tote-regeln", cssLayers);

/* ---------- Browser: Hinweise, /tv/spiele, JS ----------------------------- */

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
});

const HINT_SELECTOR = [
  '[role="alert"]',
  '[role="status"]',
  ".startrow",
  ".hb-error",
  ".hb-empty",
  ".hb-hint",
  ".hb-notice",
  ".fehler",
  ".hinweis",
  ".hv-hinweis",
  ".pack-hint",
  ".packs__empty",
  ".muell-empty",
  ".weekpack-hint",
  ".zug-hint",
].join(",");

async function checkHints(route) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: fs.existsSync(FAMILY_STATE) ? FAMILY_STATE : undefined,
  });
  try {
    await ctx.addInitScript((key) => {
      try {
        localStorage.setItem(key, "1");
      } catch {}
    }, "hausboard.welcome.seen.v1");
    const page = await ctx.newPage();
    const response = await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded" });
    await sleep(900);
    const result = await page.evaluate((selector) => {
      const visible = (el) => {
        const rect = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return rect.width > 0 && rect.height > 0 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.02 && !el.closest('[aria-hidden="true"]');
      };
      const items = [...document.querySelectorAll(selector)]
        .filter(visible)
        .map((el) => (el.textContent || "").trim().replace(/\s+/g, " "))
        .filter((text) => text.length > 2);
      const seen = new Map();
      for (const text of items) seen.set(text, (seen.get(text) || 0) + 1);
      const duplicates = [...seen.entries()].filter(([, count]) => count > 1).map(([text, count]) => ({ text, count }));
      return { hintsVisible: items.length, duplicates };
    }, HINT_SELECTOR);
    return { route, status: response?.status() ?? 0, ...result };
  } finally {
    await ctx.close();
  }
}

const HINT_ROUTES = [
  "/verwalten",
  "/einstellungen",
  "/personen",
  "/kalender",
  "/meine",
  "/essen",
  "/essen/kisten",
  "/essen/einkauf",
  "/essen/budget",
  "/packs",
  "/muell",
  "/chronik",
  "/woche/zug",
];
const hintPages = [];
for (const route of HINT_ROUTES) hintPages.push(await checkHints(route));
const duplicateHints = hintPages.reduce((sum, page) => sum + page.duplicates.length, 0);
if (duplicateHints > 0) fail("doppelte-hinweise", hintPages.filter((p) => p.duplicates.length));
const badHintStatus = hintPages.filter((p) => p.status !== 200);
if (badHintStatus.length > 0) fail("seitenstatus", badHintStatus.map((p) => ({ route: p.route, status: p.status })));

async function measureSpiele(width, height) {
  const ctx = await browser.newContext({
    viewport: { width, height },
    storageState: fs.existsSync(TV_STATE) ? TV_STATE : undefined,
  });
  try {
    const page = await ctx.newPage();
    const response = await page.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await sleep(1500);
    const metrics = await page.evaluate(() => {
      const visible = (el) => {
        const rect = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return rect.width > 1 && rect.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.02 && !el.closest('[aria-hidden="true"]');
      };
      const parse = (raw) => {
        const m = (raw || "").match(/rgba?\(([^)]+)\)/);
        if (!m) return null;
        const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
        return { r: p[0], g: p[1], b: p[2], a: p.length > 3 ? p[3] : 1 };
      };
      const lum = (c) => {
        const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
        return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
      };
      const contrast = (fg, bg) => { const l1 = lum(fg), l2 = lum(bg); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
      const bgOf = (el) => {
        let cur = el;
        while (cur && cur !== document.documentElement) {
          const cs = getComputedStyle(cur);
          const c = parse(cs.backgroundColor);
          if (c && c.a > 0.01) {
            const under = { r: 11, g: 13, b: 16, a: 1 };
            return { r: c.r * c.a + under.r * (1 - c.a), g: c.g * c.a + under.g * (1 - c.a), b: c.b * c.a + under.b * (1 - c.a), a: 1 };
          }
          cur = cur.parentElement;
        }
        return { r: 11, g: 13, b: 16, a: 1 };
      };
      const texts = [...document.querySelectorAll(".tvspiele *")]
        .filter((el) => visible(el) && [...el.childNodes].some((node) => node.nodeType === 3 && node.textContent.trim()))
        .map((el) => {
          const cs = getComputedStyle(el);
          const px = parseFloat(cs.fontSize);
          const fg = parse(cs.color);
          const bg = bgOf(el);
          const large = px >= 24 || (px >= 18.66 && (parseInt(cs.fontWeight, 10) || 400) >= 700);
          return { text: (el.textContent || "").trim().slice(0, 40), px, ratio: fg ? Math.round(contrast(fg, bg) * 100) / 100 : 0, need: large ? 3 : 4.5 };
        });
      const smallText = texts.filter((item) => item.px < 28);
      const contrastFailures = texts.filter((item) => item.ratio < item.need);
      const minContrast = texts.length ? Math.min(...texts.map((item) => item.ratio)) : 0;
      const targets = [...document.querySelectorAll(".tvspiele a, .tvspiele button")]
        .filter(visible)
        .map((el) => {
          const rect = el.getBoundingClientRect();
          return { text: (el.textContent || "").trim().slice(0, 24), w: Math.round(rect.width), h: Math.round(rect.height) };
        });
      const smallTargets = targets.filter((item) => item.w < 56 || item.h < 56);
      const cards = [...document.querySelectorAll(".tvspiele__card")].filter(visible).map((el) => el.getBoundingClientRect());
      let overlaps = 0;
      for (let i = 0; i < cards.length; i += 1) {
        for (let j = i + 1; j < cards.length; j += 1) {
          const a = cards[i];
          const b = cards[j];
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlaps += 1;
        }
      }
      const frame = document.querySelector(".tvframe.tvspiele");
      return {
        viewport: `${innerWidth}x${innerHeight}`,
        textCount: texts.length,
        minTextPx: texts.length ? Math.min(...texts.map((item) => item.px)) : 0,
        smallText,
        minContrast,
        contrastFailures,
        targetCount: targets.length,
        minTargetH: targets.length ? Math.min(...targets.map((item) => item.h)) : 0,
        smallTargets,
        overlaps,
        cards: cards.length,
        scrollX: document.documentElement.scrollWidth > innerWidth + 1,
        scrollY: document.documentElement.scrollHeight > innerHeight + 1,
        frameScrolls: frame ? frame.scrollHeight > frame.clientHeight + 1 || frame.scrollWidth > frame.clientWidth + 1 : false,
      };
    });
    await page.screenshot({ path: `${OUT}/tv-spiele-${width}x${height}.png` });
    return { width, height, status: response?.status() ?? 0, ...metrics };
  } finally {
    await ctx.close();
  }
}

const spielePages = [await measureSpiele(1920, 1080), await measureSpiele(1280, 720)];
const spieleBad = spielePages.filter(
  (p) =>
    p.status !== 200 ||
    p.smallText.length > 0 ||
    p.minContrast < 3 ||
    p.smallTargets.length > 0 ||
    p.overlaps > 0 ||
    p.scrollX ||
    p.scrollY ||
    p.frameScrolls,
);
if (spieleBad.length > 0) fail("tv-spiele", spieleBad);

const spieleLinksInApp = ALL_FILES.filter((file) => /\/(tv\/)?spiele["`']/.test(fs.readFileSync(file, "utf8"))).length;

async function measureRootJs() {
  const runs = [];
  for (let i = 0; i < 3; i += 1) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      storageState: fs.existsSync(FAMILY_STATE) ? FAMILY_STATE : undefined,
    });
    try {
      await ctx.addInitScript((key) => {
        try {
          localStorage.setItem(key, "1");
        } catch {}
      }, "hausboard.welcome.seen.v1");
      const page = await ctx.newPage();
      await page.goto(`${BASE}/`, { waitUntil: "load" });
      await sleep(1400);
      const run = await page.evaluate(() => {
        const nav = performance.getEntriesByType("navigation")[0];
        const res = performance.getEntriesByType("resource").filter((r) => r.name.includes("/_next/static/chunks/"));
        const bytes = (r) => r.encodedBodySize || 0;
        return {
          load: Math.round(nav.loadEventEnd),
          initial: res.filter((r) => r.startTime < nav.loadEventEnd).reduce((sum, r) => sum + bytes(r), 0),
          total: res.reduce((sum, r) => sum + bytes(r), 0),
          late: res.filter((r) => r.startTime >= nav.loadEventEnd).map((r) => ({ name: r.name.split("/").pop(), bytes: bytes(r) })),
        };
      });
      runs.push(run);
    } finally {
      await ctx.close();
    }
  }
  const median = (field) => {
    const values = runs.map((run) => run[field]).sort((a, b) => a - b);
    return values[Math.floor(values.length / 2)];
  };
  return {
    runs,
    median: {
      rootInitialJs: median("initial"),
      totalWithLazy3dJs: median("total"),
      load: median("load"),
    },
  };
}

const rootJs = await measureRootJs();
rootJs.before = { rootInitialJs: 140515, totalWithLazy3dJs: 377161 };
rootJs.targetRootInitialJs = 300000;
rootJs.targetMet = rootJs.median.rootInitialJs < rootJs.targetRootInitialJs;
if (!rootJs.targetMet) fail("root-js", { initial: rootJs.median.rootInitialJs, target: rootJs.targetRootInitialJs });

await browser.close();

/* ---------- Ergebnis ----------------------------------------------------- */

const out = {
  rune: 38,
  zeit: new Date().toISOString(),
  sprache: {
    gescannteDateien: LANGUAGE_SOURCE.length,
    verboteneTreffer: bannedHits,
    seiten: languagePages,
    seitenOhneTreffer: pagesWithoutHit.length,
    doppelteMeldungen: duplicateHints,
  },
  doppelteMeldungen: {
    count: duplicateHints,
    pages: hintPages,
  },
  tvSpiele: {
    status: spielePages.every((p) => p.status === 200) ? 200 : spielePages[0].status,
    seiten: spielePages,
    verweiseInApp: spieleLinksInApp,
    ok: spieleBad.length === 0,
  },
  rootJs,
  css: {
    ...cssSummary,
    layers: cssLayers,
  },
  failures,
  summary: {
    doppelteMeldungen: duplicateHints,
    seitenOhneSprachregelTreffer: pagesWithoutHit.length,
    tvSpieleStatus: spielePages.every((p) => p.status === 200) ? 200 : spielePages[0].status,
    rootJsInitialVorher: rootJs.before.rootInitialJs,
    rootJsInitialNachher: rootJs.median.rootInitialJs,
    rootJsGesamtVorher: rootJs.before.totalWithLazy3dJs,
    rootJsGesamtNachher: rootJs.median.totalWithLazy3dJs,
    geloeschteCssZeilen: cssSummary.deletedLines,
    cssToteRegelnNachher: cssSummary.afterDeadRules,
    failures: failures.length,
  },
};
fs.writeFileSync(JSON_OUT, JSON.stringify(out, null, 2));

for (const page of languagePages) console.log(`SEITE ${page.route}: ${page.hits} Treffer (${page.files} Dateien)`);
console.log(`SPRACHE alt=${bannedHits.length} seitenOhneTreffer=${pagesWithoutHit.length}`);
for (const page of hintPages) console.log(`HINWEISE ${page.route}: status=${page.status} sichtbar=${page.hintsVisible} doppelt=${page.duplicates.length}`);
console.log("TV-SPIELE", JSON.stringify(spielePages.map((p) => ({ viewport: p.viewport, status: p.status, text: p.textCount, minTextPx: p.minTextPx, minTargetH: p.minTargetH, overlaps: p.overlaps, scrollX: p.scrollX, scrollY: p.scrollY, frameScrolls: p.frameScrolls }))));
console.log("ROOT-JS", JSON.stringify({ before: rootJs.before, after: rootJs.median, targetMet: rootJs.targetMet }));
console.log("CSS", JSON.stringify(cssLayers.map((item) => ({ file: item.file, before: item.before, after: item.after, deletedLines: item.deletedLines }))));
console.log("SUMMARY", JSON.stringify(out.summary));
if (failures.length) console.log("FAILURES", JSON.stringify(failures).slice(0, 2500));
process.exitCode = failures.length ? 1 : 0;
