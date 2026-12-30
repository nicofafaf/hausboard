#!/usr/bin/env node
/**
 * Alle TV-Seiten in der ruhigen Runde.
 *
 * Jede Seite unter app/tv (inkl. /tv selbst, Koppeln, Erinnerung, Zug, Budget,
 * Sonntag, Übersicht, Kisten, Pack, Rückblick, Chronik, Activity, Kopfgeld,
 * Nullstunde, Lobby, FamilieParty, Koch-Duell, Sammlung und Kiste) wird mit
 * denselben Grenzen geprüft wie runde-ruhe2:
 *  - 1280×720 und 1920×1080: kein Scrollen, Schrift ab 28 px, Ziele ab 56 px,
 *    Kontrast (4,5:1 bzw. 3:1 für großen Text), kein Blau, keine Emojis,
 *    keine laufende Animation bei prefers-reduced-motion
 *  - 390×844: Schrift ab 16 px, Ziele ab 44 px, kein waagerechtes Scrollen
 *  - dazu einmalig: kein :has(), kein color-mix(), kein subgrid in den CSS-Dateien
 *
 * Aufruf: node scripts/tv-alle-seiten-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const kit = await startTvCheck({
  stateSpecs: { TV_STATE: "tv" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const TV_STATE = kit.states.TV_STATE;
const OUT = path.join("screenshots", "tv-alle-seiten");
fs.mkdirSync(OUT, { recursive: true });

const AREA_HREFS = ["/tv/buehne", "/tv/muell", "/tv/essen", "/tv/spiele", "/tv/haus"];
const ROUTES = [
  ["/tv", "Start"],
  ["/tv/uebersicht", "Übersicht"],
  ["/tv/buehne", "Bühne"],
  ["/tv/muell", "Müll"],
  ["/tv/essen", "Essen"],
  ["/tv/essen/duell", "Koch-Duell"],
  ["/tv/essen/sammlung", "Sammlung"],
  ["/tv/essen/alltag", "Alltagskiste"],
  ["/tv/spiele", "Spiele"],
  ["/tv/haus", "Haus"],
  ["/tv/koppeln", "Koppeln"],
  ["/tv/offen", "Offen"],
  ["/tv/erinnerung", "Erinnerung"],
  ["/tv/erinnerung/abend", "Erinnerung Abend"],
  ["/tv/zug", "Wochenzug"],
  ["/tv/zug/ziehen", "Wochenzug Ziehen"],
  ["/tv/budget", "Budget"],
  ["/tv/chronik", "Hauschronik"],
  ["/tv/kisten", "Kistenstaffel"],
  ["/tv/pack", "Pack"],
  ["/tv/rueckblick", "Rückblick"],
  ["/tv/sonntag", "Sonntag"],
  ["/tv/sonntag/ritual", "Sonntagsritual"],
  ["/tv/activity", "Activity"],
  ["/tv/kopfgeld", "Kopfgeld"],
  ["/tv/nullstunde", "Nullstunde"],
  ["/tv/lobby", "Lobby"],
  ["/tv/familieparty", "FamilieParty"],
];
// Diese beiden Kisten leiten ohne freien Platz am TV ruhig auf /tv/essen um.
const REDIRECT_ROUTES = ["/tv/essen/feierabend", "/tv/essen/festtag"];

const results = [];
const failures = [];
const screenshots = [];

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

function cssViolations() {
  const files = [];
  for (const dir of ["components", "app"]) {
    const stack = [dir];
    while (stack.length) {
      const current = stack.pop();
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.isFile() && entry.name.endsWith(".css")) files.push(full);
      }
    }
  }
  const bad = [];
  for (const file of files) {
    const text = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    for (const pattern of [/:has\(/, /color-mix\(/, /subgrid/]) {
      const m = text.match(pattern);
      if (m) bad.push({ file, pattern: String(pattern), line: text.slice(0, m.index).split("\n").length });
    }
  }
  return { files: files.length, bad };
}

async function main() {
  const css = cssViolations();
  check(
    "Wenn die CSS-Dateien durchsucht werden, dann nutzt keine Seite :has(), color-mix() oder subgrid.",
    css.bad.length === 0,
    { dateien: css.files, treffer: css.bad },
  );

  const browser = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-dev-shm-usage",
      "--disable-webgl",
      "--disable-webgl2",
      "--disable-gpu",
      "--disable-software-rasterizer",
    ],
    env: {
      ...process.env,
      LD_LIBRARY_PATH:
        process.env.LD_LIBRARY_PATH ||
        "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu",
      FONTCONFIG_PATH: process.env.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts",
    },
  });

  async function open(route, width, height) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      storageState: TV_STATE,
      reducedMotion: "reduce",
    });
    await ctx.addInitScript(() => {
      try {
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {}
    });
    const page = await ctx.newPage();
    const pageerrors = [];
    let crashed = false;
    page.on("pageerror", (e) => pageerrors.push(String(e).slice(0, 180)));
    page.on("crash", () => {
      crashed = true;
    });
    const res = await page.goto(`${BASE}${route}`, { waitUntil: "domcontentloaded", timeout: 30000 }).catch((e) => {
      pageerrors.push(String(e).slice(0, 160));
      return null;
    });
    await page.waitForTimeout(800);
    return { ctx, page, res, pageerrors, crashed };
  }

  async function analyse(page) {
    return page.evaluate(() => {
      const root = document.body;
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0;
      };
      const parse = (v) => {
        const m = String(v).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?/);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : null;
      };
      const lum = (c) => {
        const f = (x) => {
          x /= 255;
          return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
      };
      const bgOf = (el) => {
        let cur = el;
        const layers = [];
        while (cur && cur !== document.documentElement) {
          const c = parse(getComputedStyle(cur).backgroundColor);
          if (c && c[3] > 0) {
            layers.push(c);
            if (c[3] >= 0.999) break;
          }
          cur = cur.parentElement;
        }
        let base = [11, 13, 16];
        for (let i = layers.length - 1; i >= 0; i--) {
          const c = layers[i];
          base = [c[0] * c[3] + base[0] * (1 - c[3]), c[1] * c[3] + base[1] * (1 - c[3]), c[2] * c[3] + base[2] * (1 - c[3])];
        }
        return base;
      };

      const fonts = [];
      const lowContrast = [];
      const seen = new Set();
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const text = (node.textContent || "").trim();
        if (!text) continue;
        const el = node.parentElement;
        if (!el || seen.has(el) || el.closest(".tvlive") || !visible(el)) continue;
        seen.add(el);
        const cs = getComputedStyle(el);
        fonts.push({ text: text.slice(0, 30), size: parseFloat(cs.fontSize) });
        if (el.closest("[disabled]") || el.closest("[aria-hidden='true']")) continue;
        const fg = parse(cs.color);
        if (!fg) continue;
        const bg = bgOf(el);
        const mixed = [fg[0] * fg[3] + bg[0] * (1 - fg[3]), fg[1] * fg[3] + bg[1] * (1 - fg[3]), fg[2] * fg[3] + bg[2] * (1 - fg[3])];
        const L1 = lum(mixed);
        const L2 = lum(bg);
        const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
        const fs = parseFloat(cs.fontSize);
        const bold = Number(cs.fontWeight) >= 700;
        const need = fs >= 24 || (bold && fs >= 18.66) ? 3 : 4.5;
        if (ratio < need - 0.02) {
          lowContrast.push({ text: text.slice(0, 22), cls: String(el.className || el.tagName).slice(0, 26), fs, ratio: Number(ratio.toFixed(2)), need, fg: cs.color, bg: `rgb(${bg.map((x) => Math.round(x)).join(",")})` });
        }
      }
      const minFont = fonts.length ? Math.min(...fonts.map((f) => f.size)) : 0;
      const smallFonts = fonts.filter((f) => f.size === minFont).slice(0, 5);
      const targets = [...root.querySelectorAll("a[href], button, [role='button'], input, select, textarea")]
        .filter((el) => visible(el) && !el.closest(".tvlive"))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return { label: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 28), w: Math.round(r.width), h: Math.round(r.height) };
        });
      const blue = [];
      for (const el of [root, ...root.querySelectorAll("*")]) {
        if (!visible(el)) continue;
        const cs = getComputedStyle(el);
        for (const prop of ["color", "backgroundColor", "borderTopColor", "borderLeftColor", "borderRightColor", "borderBottomColor", "outlineColor"]) {
          if (prop === "outlineColor" && cs.outlineStyle === "none") continue;
          const c = parse(cs[prop]);
          if (c && c[2] > 120 && c[2] > c[0] + 40 && c[2] > c[1] + 20) {
            blue.push({ cls: String(el.className || el.tagName).slice(0, 28), prop, value: cs[prop] });
            break;
          }
        }
        if (blue.length >= 4) break;
      }
      const running = document.getAnimations().filter((a) => a.playState === "running").length;
      const hasEmoji = /\p{Extended_Pictographic}|\uFE0F/u.test(root.textContent || "");
      return {
        scrollW: document.documentElement.scrollWidth,
        scrollH: document.documentElement.scrollHeight,
        minFont,
        smallFonts,
        targets,
        blue,
        running,
        hasEmoji,
        lowContrast: lowContrast.slice(0, 5),
        lowContrastCount: lowContrast.length,
      };
    });
  }

  async function shot(page, name) {
    await page.screenshot({ path: path.join(OUT, name) });
    screenshots.push(name);
  }

  for (const [route, label] of ROUTES) {
    const slug = route === "/tv" ? "tv-start" : route.replace(/^\/tv\//, "tv-").replace(/\//g, "-");
    const wantsShot = !AREA_HREFS.includes(route);
    for (const [w, h] of [
      [1280, 720],
      [1920, 1080],
    ]) {
      const { ctx, page, res, pageerrors, crashed } = await open(route, w, h);
      const data = await analyse(page);
      if (wantsShot) await shot(page, `${slug}-${w}x${h}.png`);
      const finalPath = await page.evaluate(() => location.pathname);
      const small = data.targets.filter((t) => t.w < 56 || t.h < 56);
      // W2: Die Dia-Show am TV hat laut Pflichtenheft kleine Beschriftungen (16/20/24 px);
      // überall sonst gilt weiter Schrift ab 28 px.
      const minSchrift = route === "/tv" ? 16 : 28;
      check(
        route === "/tv"
          ? `Wenn ${label} (${route}) bei ${w}×${h} öffnet, dann steht die W2-Dia-Show ohne Scrollen, mit Schrift ab 16 px (kleine Beschriftungen laut W2), Zielen ab 56 px, Kontrast, ohne Blau und ohne Emojis da.`
          : `Wenn ${label} (${route}) bei ${w}×${h} öffnet, dann steht die Seite ohne Scrollen, mit Schrift ab 28 px, Zielen ab 56 px, Kontrast, ohne Blau und ohne Emojis da.`,
        res?.status() === 200 &&
          !crashed &&
          pageerrors.length === 0 &&
          finalPath === route &&
          data.scrollW <= w &&
          data.scrollH <= h &&
          data.minFont >= minSchrift &&
          small.length === 0 &&
          data.lowContrast.length === 0 &&
          data.blue.length === 0 &&
          data.hasEmoji === false &&
          data.running === 0,
        {
          status: res?.status(),
          finalPath,
          pageerrors,
          crashed,
          minFont: data.minFont,
          smallFonts: data.minFont >= minSchrift ? undefined : data.smallFonts,
          minTarget: data.targets.reduce((a, t) => ({ w: Math.min(a.w, t.w), h: Math.min(a.h, t.h) }), { w: 9999, h: 9999 }),
          small: small.slice(0, 4),
          scroll: `${data.scrollW}x${data.scrollH}/${w}x${h}`,
          lowContrast: data.lowContrast,
          blue: data.blue,
          running: data.running,
        },
      );
      await ctx.close();
    }

    {
      const { ctx, page, res, pageerrors, crashed } = await open(route, 390, 844);
      const data = await analyse(page);
      if (wantsShot) await shot(page, `${slug}-390x844.png`);
      const finalPath = await page.evaluate(() => location.pathname);
      const small = data.targets.filter((t) => t.w < 44 || t.h < 44);
      check(
        `Wenn ${label} (${route}) am Handy bei 390×844 öffnet, dann gibt es kein waagerechtes Scrollen, Schrift ab 16 px, Ziele ab 44 px, Kontrast, kein Blau und keine Emojis.`,
        res?.status() === 200 &&
          !crashed &&
          pageerrors.length === 0 &&
          finalPath === route &&
          data.scrollW <= 390 &&
          data.minFont >= 16 &&
          small.length === 0 &&
          data.lowContrast.length === 0 &&
          data.blue.length === 0 &&
          data.hasEmoji === false &&
          data.running === 0,
        {
          status: res?.status(),
          finalPath,
          pageerrors,
          crashed,
          minFont: data.minFont,
          minTarget: data.targets.reduce((a, t) => ({ w: Math.min(a.w, t.w), h: Math.min(a.h, t.h) }), { w: 9999, h: 9999 }),
          small: small.slice(0, 4),
          scrollW: data.scrollW,
          scrollH: data.scrollH,
          lowContrast: data.lowContrast,
          blue: data.blue,
          running: data.running,
        },
      );
      await ctx.close();
    }
  }

  // Die beiden weiteren Kisten leiten ohne freien Platz ruhig auf /tv/essen um.
  for (const route of REDIRECT_ROUTES) {
    const { ctx, page, res, pageerrors, crashed } = await open(route, 1280, 720);
    const finalPath = await page.evaluate(() => location.pathname);
    const data = await analyse(page);
    check(
      `Wenn ${route} ohne freien Platz am TV geöffnet wird, dann leitet die Seite ruhig auf /tv/essen um und dort gilt 28 px/56 px ohne Scrollen.`,
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        finalPath === "/tv/essen" &&
        data.scrollW <= 1280 &&
        data.scrollH <= 720 &&
        data.minFont >= 28 &&
        data.targets.every((t) => t.w >= 56 && t.h >= 56) &&
        data.lowContrast.length === 0 &&
        data.blue.length === 0 &&
        data.hasEmoji === false,
      { finalPath, minFont: data.minFont, scroll: `${data.scrollW}x${data.scrollH}`, pageerrors },
    );
    await ctx.close();
  }

  await browser.close();

  const report = {
    ok: failures.length === 0,
    checkedAt: new Date().toISOString(),
    base: BASE,
    counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
    failures,
    results,
    screenshots,
  };
  fs.writeFileSync(path.join("tmp", "tv-alle-seiten-check.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.counts));
  if (failures.length) {
    console.error(JSON.stringify(failures, null, 2));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error("FAIL", err);
  process.exit(1);
});
