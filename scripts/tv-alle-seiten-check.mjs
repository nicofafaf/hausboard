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
 *  - Activity-Lobby bei 960×540, 1280×600 und 1280×720: Kopf, QR, Code,
 *    Zielvorschau und Knopfreihe überlappen nicht, halten Abstand, die Knöpfe
 *    stehen in fester Reihenfolge und der Begriff erscheint nicht am TV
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
        // W13: Begrüßung/Auftritt als gesehen markieren wie in den aktuellen TV-Prüfungen.
        const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        window.localStorage.setItem("hausboard.auftritt.tv.v1", tag);
        window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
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
      // W13: Auch die Dia-Show am TV nutzt jetzt überall Schrift ab 28 px (tv-diashow.css).
      const minSchrift = 28;
      check(
        `Wenn ${label} (${route}) bei ${w}×${h} öffnet, dann steht die Seite ohne Scrollen, mit Schrift ab 28 px, Zielen ab 56 px, Kontrast, ohne Blau und ohne Emojis da.`,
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

  // /tv/spiele am niedrigen TV-Viewport (Fire TV unter 720 px): Karussell mit
  // einer großen Karte, Kopf und Bühne sauber getrennt, kein Scrollen.
  const messeSpieleEng = () => {
    const W = innerWidth;
    const H = innerHeight;
    const root = document.querySelector("[data-tvka-root]");
    if (!root) return { missing: true };
    const vis = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
    };
    const rect = (el) => {
      const b = el.getBoundingClientRect();
      return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom) };
    };
    const ueber = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
    const hero = root.querySelector(".tvka__hero");
    const stage = root.querySelector(".tvka__stage");
    const kopf = root.querySelector(".tvka__kopfzeile");
    const active = root.querySelector("[data-tvs-card].is-active");
    const hb = vis(hero) ? rect(hero) : null;
    const sb = vis(stage) ? rect(stage) : null;
    const kb = vis(kopf) ? rect(kopf) : null;
    const cb = vis(active) ? rect(active) : null;
    const kopfEls = [
      root.querySelector(".tvka__kopfzeile .tvka__title"),
      root.querySelector(".tvka__kopfzeile .tvka__date"),
      root.querySelector(".tvka__kopfzeile .tvka__clock"),
      root.querySelector(".tvka__kopfzeile .tvka__pill"),
    ];
    const kopfRects = kopfEls.map((el) => {
      if (!vis(el)) return null;
      const r = rect(el);
      return { text: (el.textContent || "").trim(), ...r, cy: (r.t + r.b) / 2 };
    });
    const kopfDa = kopfRects.every(Boolean);
    const kopfEinzeilig = kopfDa && Math.max(...kopfRects.map((r) => r.t)) < Math.min(...kopfRects.map((r) => r.b)) - 2;
    const kopfFrei = kopfDa && kopfRects.every((a, i) => kopfRects.every((b, j) => i === j || a.r <= b.l + 1 || b.r <= a.l + 1));
    const scrim = root.querySelector(".tvka__scrim");
    const scrimBg = scrim ? getComputedStyle(scrim).backgroundImage : "";
    const innen = { l: 0, t: 0, r: W, b: H };
    const texte = [];
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) {
      const node = tw.currentNode;
      const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
      if (!txt) continue;
      const el = node.parentElement;
      if (!el || el.closest("script,style,noscript,template,[aria-hidden='true']") || !vis(el)) continue;
      let clip = innen;
      for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
        const p = getComputedStyle(n);
        if (/(hidden|clip|auto|scroll)/.test(`${p.overflowX} ${p.overflowY}`)) {
          const b = n.getBoundingClientRect();
          clip = { l: Math.max(clip.l, b.left), t: Math.max(clip.t, b.top), r: Math.min(clip.r, b.right), b: Math.min(clip.b, b.bottom) };
        }
        if (p.position === "fixed") break;
      }
      texte.push({ el, txt, rect: rect(el), clip });
    }
    const treffer = [];
    for (let i = 0; i < texte.length; i += 1) {
      for (let j = i + 1; j < texte.length; j += 1) {
        const a = texte[i];
        const b = texte[j];
        if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
        if (ueber(a.rect, b.rect)) treffer.push({ a: a.txt.slice(0, 22), b: b.txt.slice(0, 22) });
      }
    }
    const ausserhalb = texte.filter((t) => t.rect.l < -1 || t.rect.t < -1 || t.rect.r > W + 1 || t.rect.b > H + 1).map((t) => t.txt.slice(0, 24));
    const schnitte = texte
      .filter((t) => t.rect.l < t.clip.l - 2 || t.rect.t < t.clip.t - 2 || t.rect.r > t.clip.r + 2 || t.rect.b > t.clip.b + 2)
      .map((t) => t.txt.slice(0, 24));
    const sichtbar = [...root.querySelectorAll("[data-tvs-card]")]
      .filter((el) => {
        const cs = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        const vp = el.closest(".tvs__viewport")?.getBoundingClientRect();
        return Boolean(vp) && cs.visibility !== "hidden" && Math.min(b.right, vp.right) - Math.max(b.left, vp.left) > 8;
      })
      .map((el) => el.getAttribute("data-tvs-card"));
    const bild = active?.querySelector(".tvs__img");
    const bb = vis(bild) ? rect(bild) : null;
    const punkte = [...root.querySelectorAll(".tvs__punkt")];
    const punkteWrap = root.querySelector(".tvs__punkte");
    const punkteRect = punkteWrap ? rect(punkteWrap) : null;
    const acs = active ? getComputedStyle(active) : null;
    const ry = root.getBoundingClientRect();
    return {
      heroUnten: hb ? hb.b : -1,
      stageTop: sb ? sb.t : -1,
      stageUnten: sb ? sb.b : -1,
      stageUeberHero: Boolean(hb && sb && sb.t < hb.b - 1),
      kopf: kb,
      kopfRects,
      kopfDa,
      kopfEinzeilig,
      kopfFrei,
      kopfUeberStage: Boolean(kb && sb && kb.b > sb.t + 1),
      kopfDunkel: /^linear-gradient\(rgb\(11, 13, 16\), rgb\(11, 13, 16\) [\d.]+px/.test(scrimBg),
      scrimBg: scrimBg.slice(0, 80),
      brandDa: root.querySelectorAll(".tvka__brand").length > 0,
      statusDa: root.querySelectorAll(".tvka__status").length > 0,
      beschreibungen: root.querySelectorAll(".tvs__beschreibung").length,
      obenLuft: Math.round(((kopfRects[0] || kb || { t: 0 }).t) - ry.top),
      untenLuft: punkteRect ? Math.round(H - punkteRect.b) : -1,
      card: cb,
      cardInStage: Boolean(cb && sb && cb.t >= sb.t - 1 && cb.b <= sb.b + 1 && cb.l >= 0 && cb.r <= W && cb.b <= H),
      sichtbar,
      activeSlug: active?.getAttribute("data-tvs-card") ?? null,
      punkte: punkte.length,
      punkteAktiv: punkte.filter((p) => p.classList.contains("is-active")).length,
      punkteRect,
      punkteUnterKarte: Boolean(cb && punkteRect && punkteRect.t >= cb.b - 1 && punkteRect.b <= H),
      pfeile: root.querySelectorAll("[data-tvs-pfeil], .tvs__pfeil, .tvs__zaehler").length,
      cardBg: acs ? acs.backgroundColor : "",
      cardBorder: acs ? acs.borderTopColor : "",
      cardBorderBreite: acs ? acs.borderTopWidth : "",
      bildGeladen: Boolean(bild && bild.complete && bild.naturalWidth > 0),
      bildRechts: Boolean(cb && bb && bb.l >= cb.l + (cb.r - cb.l) * 0.45 && bb.r <= cb.r && bb.b <= cb.b),
      bild: bild ? bild.getAttribute("src") : "",
      treffer: treffer.slice(0, 4),
      trefferN: treffer.length,
      ausserhalb: ausserhalb.slice(0, 4),
      ausserhalbN: ausserhalb.length,
      schnitte: schnitte.slice(0, 4),
      schnitteN: schnitte.length,
    };
  };
  for (const [w, h] of [[960, 400], [1024, 480], [1280, 520], [1280, 600], [1280, 720], [1366, 650], [1920, 900], [1920, 1080]]) {
    const { ctx, page, res, pageerrors, crashed } = await open("/tv/spiele", w, h);
    await page.waitForSelector("[data-salon-root] [data-tvs-card]", { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(500);
    const data = await analyse(page);
    const eng = await page.evaluate(messeSpieleEng);
    await shot(page, `tv-spiele-${w}x${h}.png`);
    const small = data.targets.filter((t) => t.w < 56 || t.h < 56);
    check(
      `Wenn /tv/spiele bei ${w}×${h} öffnet, dann steht der Kopf einzeilig (Spiele mit Datum links, Uhrzeit und 7 Spiele rechts, ohne HAUSBOARD und ohne Letzte Partie, Grund dahinter dunkel), genau ein Spiel groß und allein in seiner Karte (#14181d, 2 px Messingrahmen, Text links, Charakterbild rechts, ohne Beschreibung), sieben Punkte mit aktivem Balken darunter, Karte und Punkte ganz im Bild, keine Pfeile, kein Text abgeschnitten oder überlappend, Schrift ≥ 28 px, Ziele ≥ 56 px, kein Scrollen, Kontrast, kein Blau, keine Emojis.`,
      res?.status() === 200 &&
        !crashed &&
        pageerrors.length === 0 &&
        data.scrollW <= w &&
        data.scrollH <= h &&
        data.minFont >= 28 &&
        small.length === 0 &&
        data.lowContrast.length === 0 &&
        data.blue.length === 0 &&
        data.hasEmoji === false &&
        data.running === 0 &&
        !eng.missing &&
        eng.stageUeberHero === false &&
        eng.cardInStage === true &&
        eng.sichtbar.length === 1 &&
        eng.sichtbar[0] === eng.activeSlug &&
        eng.trefferN === 0 &&
        eng.ausserhalbN === 0 &&
        eng.schnitteN === 0 &&
        eng.punkte === 7 &&
        eng.punkteAktiv === 1 &&
        eng.punkteUnterKarte === true &&
        eng.pfeile === 0 &&
        eng.cardBg === "rgb(20, 24, 29)" &&
        eng.cardBorder === "rgb(201, 162, 39)" &&
        eng.cardBorderBreite === "2px" &&
        eng.bildGeladen === true &&
        eng.bildRechts === true &&
        eng.kopfDa === true &&
        eng.kopfEinzeilig === true &&
        eng.kopfFrei === true &&
        eng.kopfUeberStage === false &&
        eng.kopfDunkel === true &&
        eng.brandDa === false &&
        eng.statusDa === false &&
        eng.beschreibungen === 0 &&
        eng.punkteRect &&
        eng.punkteRect.t >= 0 &&
        eng.punkteRect.b <= h - 2 &&
        eng.card.b <= h - 2,
      {
        status: res?.status(),
        scroll: `${data.scrollW}x${data.scrollH}`,
        minFont: data.minFont,
        small: small.slice(0, 4),
        lowContrast: data.lowContrast,
        blue: data.blue,
        running: data.running,
        eng,
        pageerrors,
      },
    );
    await ctx.close();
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

  // Activity-Lobby am TV bei niedriger Fire-TV-Höhe: feste Blöcke ohne Überlappung.
  {
    const ctx = await browser.newContext({
      viewport: { width: 960, height: 540 },
      storageState: TV_STATE,
      reducedMotion: "reduce",
      locale: "de-DE",
    });
    await ctx.addInitScript(() => {
      try {
        const tag = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
        window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
        window.localStorage.setItem("hausboard.auftritt.tv.v1", tag);
        window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
      } catch {}
    });
    const page = await ctx.newPage();
    const pageerrors = [];
    let crashed = false;
    page.on("pageerror", (e) => pageerrors.push(String(e).slice(0, 180)));
    page.on("crash", () => {
      crashed = true;
    });
    const res = await page
      .goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 })
      .catch((e) => {
        pageerrors.push(String(e).slice(0, 160));
        return null;
      });
    await page.waitForSelector("[data-act-menu='neu']", { timeout: 25000 });
    await page.waitForTimeout(500);
    await page.locator("[data-act-menu='neu']").focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await page.waitForTimeout(500);
    const code = ((await page.locator("[data-act-lobby-code-value]").innerText().catch(() => "")) || "").trim();

    const lobbyBild = () =>
      page.evaluate(() => {
        const root = document.querySelector(".act-party");
        const vis = (el) => {
          if (!el) return false;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0;
        };
        const box = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1), w: Math.round(r.width), h: Math.round(r.height) };
        };
        const q = (sel) => (root ? root.querySelector(sel) : null);
        const blocks = {
          kopf: box(q(".act-party__kopf")),
          marke: box(q(".act-party__marke")),
          qr: box(q("[data-act-lobby-qr]")),
          codebox: box(q("[data-act-lobby-codebox]")),
          leute: box(q(".act-party__leute")),
          vorschau: box(q("[data-act-party-vorschau]")),
          fuss: box(q("[data-act-lobby-fuss]")),
        };
        const namen = Object.keys(blocks).filter((k) => blocks[k]);
        const overlaps = [];
        for (let i = 0; i < namen.length; i++) {
          for (let j = i + 1; j < namen.length; j++) {
            const a = blocks[namen[i]];
            const b = blocks[namen[j]];
            if (namen[i] === "kopf" && namen[j] === "marke") continue;
            if (namen[i] === "marke" && namen[j] === "kopf") continue;
            const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
            const oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
            if (ox > 1 && oy > 1) overlaps.push([namen[i], namen[j], Math.round(Math.min(ox, oy))]);
          }
        }
        const offscreen = namen.filter((k) => {
          const b = blocks[k];
          return b.l < -1 || b.t < -1 || b.r > innerWidth + 1 || b.b > innerHeight + 1;
        });
        const fuss = q("[data-act-lobby-fuss]");
        const btns = fuss ? [...fuss.querySelectorAll("button")].filter(vis).map(box) : [];
        const btnTexte = fuss ? [...fuss.querySelectorAll("button")].filter(vis).map((b) => (b.textContent || "").trim()) : [];
        const btnOverlaps = [];
        for (let i = 0; i < btns.length; i++) {
          for (let j = i + 1; j < btns.length; j++) {
            const a = btns[i];
            const b = btns[j];
            if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) {
              btnOverlaps.push([btnTexte[i], btnTexte[j]]);
            }
          }
        }
        const btnReihen = new Set(btns.map((b) => Math.round(b.t))).size;
        const btnReihenfolge = btns.every((b, i) => i === 0 || b.l > btns[i - 1].l + 1);
        const klein = [];
        const zieleZuKlein = [];
        if (root) {
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            const text = (node.textContent || "").replace(/\s+/g, " ").trim();
            if (!text) continue;
            const el = node.parentElement;
            if (!el || !vis(el) || el.closest("svg") || el.closest("[aria-hidden='true']")) continue;
            const size = parseFloat(getComputedStyle(el).fontSize || "0");
            if (size < 27.95) klein.push({ text: text.slice(0, 28), size, cls: String(el.className || el.tagName).slice(0, 30) });
          }
          for (const el of root.querySelectorAll("button, a[href]")) {
            if (!vis(el)) continue;
            const b = box(el);
            if (b.w < 55.5 || b.h < 55.5) zieleZuKlein.push({ text: (el.textContent || "").trim().slice(0, 24), w: b.w, h: b.h });
          }
        }
        const text = (root?.innerText || "").replace(/\s+/g, " ").trim();
        return {
          root: !!root,
          blocks,
          overlaps,
          offscreen,
          btnOverlaps,
          btnReihen,
          btnReihenfolge,
          btnTexte,
          klein: klein.slice(0, 6),
          zieleZuKlein: zieleZuKlein.slice(0, 6),
          gapQrKopf: blocks.marke && blocks.qr ? +(blocks.qr.t - blocks.marke.b).toFixed(1) : null,
          gapQrCode: blocks.qr && blocks.codebox ? +(blocks.codebox.t - blocks.qr.b).toFixed(1) : null,
          gapCodeVorschau: blocks.codebox && blocks.vorschau ? +(blocks.vorschau.t - blocks.codebox.b).toFixed(1) : null,
          codeFont: q("[data-act-lobby-code-value]") ? parseFloat(getComputedStyle(q("[data-act-lobby-code-value]")).fontSize) : 0,
          codeText: (q("[data-act-lobby-code-value]")?.innerText || "").trim(),
          qrOk: !!q("[data-act-lobby-qr]") && q("[data-act-lobby-qr]").naturalWidth > 100,
          termEl: !!document.querySelector("[data-act-term], [data-act-tv-aufloesung], [data-act-tv-jury-term], [data-act-jury-term]"),
          gesuchtWar: /Gesucht war/.test(text),
          noEmoji: !/\p{Extended_Pictographic}|\uFE0F/u.test(text),
          scrollW: document.documentElement.scrollWidth,
          scrollH: document.documentElement.scrollHeight,
          innerW: innerWidth,
          innerH: innerHeight,
        };
      });

    const sollFolge = ["Begriff in Pause: Aus", "Teams", "Zufall", "Testrunde", "Start"];
    for (const [w, h] of [
      [960, 540],
      [1280, 600],
      [1280, 720],
    ]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(450);
      const d = await lobbyBild();
      await shot(page, `tv-activity-lobby-${w}x${h}.png`);
      const btnOk =
        d.btnTexte.length === 5 &&
        d.btnTexte.every((t, i) => t === sollFolge[i] || (i === 0 && /^Begriff in Pause: (An|Aus)$/.test(t)));
      check(
        `Wenn die Activity-Lobby am TV bei ${w}×${h} öffnet, dann stehen Kopf, QR, Code, Personen, Zielvorschau und Knöpfe ganz im Bild, ohne Überlappung, ohne Scrollen, mit Schrift ab 28 px und Zielen ab 56 px.`,
        res?.status() === 200 &&
          !crashed &&
          pageerrors.length === 0 &&
          d.root &&
          d.qrOk &&
          /^\d{4}$/.test(d.codeText) &&
          d.codeText === code &&
          d.codeFont >= 88 &&
          d.overlaps.length === 0 &&
          d.offscreen.length === 0 &&
          d.btnOverlaps.length === 0 &&
          d.klein.length === 0 &&
          d.zieleZuKlein.length === 0 &&
          d.scrollW <= d.innerW &&
          d.scrollH <= d.innerH,
        d,
      );
      check(
        `Wenn die Activity-Lobby am TV bei ${w}×${h} steht, dann hat der QR-Code Abstand zum HAUSBOARD-Logo, der Code einen eigenen Block mit Abstand darunter zur Ziel-/Sieg-Zeile, und die Knöpfe stehen in einer festen Reihe in der Reihenfolge Begriff in Pause, Teams, Zufall, Testrunde, Start.`,
        d.gapQrKopf !== null &&
          d.gapQrKopf >= 8 &&
          d.gapQrCode !== null &&
          d.gapQrCode >= 8 &&
          d.gapCodeVorschau !== null &&
          d.gapCodeVorschau >= 8 &&
          d.btnReihen === 1 &&
          d.btnReihenfolge &&
          btnOk,
        { gapQrKopf: d.gapQrKopf, gapQrCode: d.gapQrCode, gapCodeVorschau: d.gapCodeVorschau, btnReihen: d.btnReihen, btnReihenfolge: d.btnReihenfolge, btnTexte: d.btnTexte },
      );
    }

    // „Begriff in Pause: An“: der Begriff erscheint weiterhin nirgends am TV.
    await page.setViewportSize({ width: 960, height: 540 });
    await page.waitForTimeout(300);
    const pauseIstAn = await page
      .locator("[data-act-pause-aufloesung]")
      .getAttribute("aria-pressed");
    if (pauseIstAn !== "true") {
      await page.locator("[data-act-pause-aufloesung]").click();
      await page.waitForFunction(
        () => document.querySelector("[data-act-pause-aufloesung]")?.getAttribute("aria-pressed") === "true",
        null,
        { timeout: 8000 },
      );
    }
    await page.waitForTimeout(400);
    const mitPause = await lobbyBild();
    check(
      "Wenn am TV in der Activity-Lobby „Begriff in Pause: An“ gewählt ist, dann steht der Begriff weiterhin nirgends am TV (kein Begriff, keine Auflösung, kein „Gesucht war“).",
      mitPause.termEl === false &&
        mitPause.gesuchtWar === false &&
        mitPause.overlaps.length === 0 &&
        mitPause.offscreen.length === 0 &&
        mitPause.scrollW <= mitPause.innerW &&
        mitPause.scrollH <= mitPause.innerH &&
        mitPause.btnTexte[0] === "Begriff in Pause: An",
      { termEl: mitPause.termEl, gesuchtWar: mitPause.gesuchtWar, overlaps: mitPause.overlaps, btnTexte: mitPause.btnTexte },
    );

    await page
      .evaluate(async (c) => {
        await fetch("/api/lobby/control", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code: c, action: "close" }),
          cache: "no-store",
        });
      }, code)
      .catch(() => undefined);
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
