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

  // /tv/spiele am niedrigen und hohen TV-Viewport (400 bis 1080 px Höhe):
  // TvSpieleStart mit TvKeyart (Kopf `.tvka__hero--kopf`) und Karussell (`.tvs`).
  const messeSpieleEng = () => {
    const W = innerWidth;
    const H = innerHeight;
    const root = document.querySelector("[data-tvka-root][data-tvka-page='spiele']");
    if (!root) return { missing: true };
    const vis = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
    };
    const rect = (el) => {
      const b = el.getBoundingClientRect();
      return { l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) };
    };
    const ueber = (a, b) => Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2;
    const hero = root.querySelector(".tvka__hero--kopf");
    const stage = root.querySelector(".tvka__stage");
    const dateEl = hero?.querySelector(".tvka__date");
    const titleEl = hero?.querySelector(".tvka__title");
    const clockEl = hero?.querySelector(".tvka__clock");
    const pillEl = hero?.querySelector(".tvka__pill");
    const statusEl = hero?.querySelector(".tvka__status");
    const hb = vis(hero) ? rect(hero) : null;
    const sb = vis(stage) ? rect(stage) : null;
    // Elementrechtecke (nicht Text-Range): die Zeilenhöhe 1.0 lässt die
    // Glyphenboxen sonst um 3 px überlappen, obwohl Text und Titel getrennt stehen.
    const kopfTexte = {
      date: vis(dateEl) ? rect(dateEl) : null,
      title: vis(titleEl) ? rect(titleEl) : null,
      clock: vis(clockEl) ? rect(clockEl) : null,
      pill: vis(pillEl) ? rect(pillEl) : null,
    };
    const namen = ["date", "title", "clock", "pill"];
    const kopfDa = Boolean(hb) && namen.every((n) => kopfTexte[n] && kopfTexte[n].w > 4 && kopfTexte[n].h > 4);
    const kopfImBild = kopfDa && namen.every((n) => {
      const t = kopfTexte[n];
      return t.l >= 0 && t.t >= 0 && t.r <= W && t.b <= H;
    });
    const kopfFrei = kopfDa && namen.every((a, i) => namen.every((b, j) => i === j || !ueber(kopfTexte[a], kopfTexte[b])));
    const datumUeberTitel = kopfDa && kopfTexte.date.b <= kopfTexte.title.t + 2 && Math.abs(kopfTexte.date.l - kopfTexte.title.l) <= 3;
    const uhrPillRechts = kopfDa && kopfTexte.clock.l > kopfTexte.title.r && kopfTexte.pill.l > kopfTexte.clock.r;
    const uhrPillZeile = kopfDa && Math.min(kopfTexte.clock.b, kopfTexte.pill.b) - Math.max(kopfTexte.clock.t, kopfTexte.pill.t) >= Math.min(kopfTexte.clock.h, kopfTexte.pill.h) * 0.4;
    const titelText = (titleEl?.innerText || "").trim();
    const pillText = (pillEl?.innerText || "").trim();
    const clockText = (clockEl?.innerText || "").trim();
    const dateText = (dateEl?.innerText || "").trim();
    const statusText = (statusEl?.innerText || "").trim();
    const pillBox = vis(pillEl) ? rect(pillEl) : null;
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
    const active = root.querySelector("[data-tvs-card].is-active");
    const bild = active?.querySelector(".tvs__img");
    const bb = vis(bild) ? rect(bild) : null;
    const punkte = [...root.querySelectorAll(".tvs__punkt")];
    const punkteWrap = root.querySelector("[data-tvs-punkte], .tvs__punkte");
    const punkteRect = vis(punkteWrap) ? rect(punkteWrap) : null;
    const acs = active ? getComputedStyle(active) : null;
    const cb = vis(active) ? rect(active) : null;
    const scroll = { sw: document.documentElement.scrollWidth, sh: document.documentElement.scrollHeight, w: W, h: H };
    return {
      missing: false,
      kopfDa,
      kopfImBild,
      kopfFrei,
      kopfUeberStage: Boolean(hb && sb && hb.b > sb.t + 1),
      datumUeberTitel,
      uhrPillRechts,
      uhrPillZeile,
      kopfDunkel: /^linear-gradient\(rgb\(11, 13, 16\)/.test(scrimBg),
      scrimBg: scrimBg.slice(0, 80),
      titelOk: titelText === "Spiele",
      pillTextOk: /^\d+ Spiele$/.test(pillText),
      zeitOk: /^\d{1,2}:\d{2}$/.test(clockText),
      datumOk: dateText.length >= 4,
      pillHoehe: pillBox ? pillBox.b - pillBox.t : 0,
      statusLeer: !vis(statusEl) || statusText === "",
      brandDa: root.querySelectorAll(".tvka__brand").length > 0,
      beschreibungen: root.querySelectorAll(".tvs__beschreibung, [data-tvs-beschreibung]").length,
      kopfTexte,
      card: cb,
      cardInStage: Boolean(cb && sb && cb.t >= sb.t - 1 && cb.b <= sb.b + 1 && cb.l >= 0 && cb.r <= W && cb.b <= H),
      sichtbar,
      activeSlug: active?.getAttribute("data-tvs-card") ?? null,
      punkte: punkte.length,
      punkteAktiv: punkte.filter((p) => p.classList.contains("is-active")).length,
      punkteRect,
      punkteUnterKarte: Boolean(cb && punkteRect && punkteRect.t >= cb.b - 1 && punkteRect.b <= H && punkteRect.b >= punkteRect.t),
      pfeile: root.querySelectorAll("[data-tvs-pfeil], .tvs__pfeil, .tvs__zaehler").length,
      cardBg: acs ? acs.backgroundColor : "",
      cardBorder: acs ? acs.borderTopColor : "",
      cardBorderBreite: acs ? acs.borderTopWidth : "",
      bildGeladen: Boolean(bild && bild.complete && bild.naturalWidth > 0),
      bildRechts: Boolean(cb && bb && bb.l >= cb.l + (cb.r - cb.l) * 0.45 && bb.r <= cb.r && bb.b <= cb.b),
      treffer: treffer.slice(0, 4),
      trefferN: treffer.length,
      ausserhalb: ausserhalb.slice(0, 4),
      ausserhalbN: ausserhalb.length,
      schnitte: schnitte.slice(0, 4),
      schnitteN: schnitte.length,
      scroll,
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
      `Wenn /tv/spiele bei ${w}×${h} öffnet, dann steht im Kopf links das Datum über dem Titel „Spiele“ und rechts die Uhrzeit mit dem Pill „7 Spiele“ (ohne HAUSBOARD-Leiste, ohne Statuszeile, dunkler Grund dahinter, kein Textüberlapp), steht genau ein Spiel groß und allein in seiner Karte (#14181d, 2 px Messingrahmen, Charakterbild rechts, ohne Beschreibung), stehen sieben Punkte mit aktivem Balken darunter, liegen Karte und Punkte ganz im Bild, gibt es keine Pfeile, keinen abgeschnittenen oder überlappenden Text, Schrift ≥ 28 px, Ziele ≥ 56 px, kein Scrollen, Kontrast, kein Blau, keine Emojis.`,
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
        eng.kopfDa === true &&
        eng.kopfImBild === true &&
        eng.kopfFrei === true &&
        eng.kopfUeberStage === false &&
        eng.datumUeberTitel === true &&
        eng.uhrPillRechts === true &&
        eng.uhrPillZeile === true &&
        eng.kopfDunkel === true &&
        eng.titelOk === true &&
        eng.pillTextOk === true &&
        eng.zeitOk === true &&
        eng.datumOk === true &&
        eng.pillHoehe >= 48 &&
        eng.statusLeer === true &&
        eng.brandDa === false &&
        eng.beschreibungen === 0 &&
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
        eng.punkteRect &&
        eng.punkteRect.t >= 0 &&
        eng.punkteRect.b <= h - 2 &&
        eng.card &&
        eng.card.b <= h - 2 &&
        eng.scroll.sw <= w &&
        eng.scroll.sh <= h,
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

  // Activity-Lobby am TV (TvKeyart-Menü -> „Neue Partie“ -> ActivityPartyLobby):
  // links QR, Code, Team-Anzahl, Spielzeit und die Knöpfe „Zufällig mischen“/„Start“,
  // rechts die Live-Spalten der Teams. Geprüft bei 960×540, 1280×600 und 1280×720.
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
    await page.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded", timeout: 30000 }).catch((e) => {
      pageerrors.push(String(e).slice(0, 160));
    });
    await page.waitForSelector("[data-act-menu='neu']", { timeout: 25000 });
    await page.waitForTimeout(300);
    await page.locator("[data-act-menu='neu']").focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await page.waitForSelector("[data-act-lobby-code-value]", { timeout: 10000 });
    await page.waitForTimeout(600);
    const code = ((await page.locator("[data-act-lobby-code-value]").innerText().catch(() => "")) || "").trim();

    const lobbyBild = () =>
      page.evaluate(() => {
        const root = document.querySelector(".act-salon");
        const vis = (el) => {
          if (!el) return false;
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05;
        };
        const box = (el) => {
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { l: +r.left.toFixed(1), t: +r.top.toFixed(1), r: +r.right.toFixed(1), b: +r.bottom.toFixed(1), w: Math.round(r.width), h: Math.round(r.height) };
        };
        const q = (sel) => (root ? root.querySelector(sel) : null);
        const blocks = {
          kopf: box(q(".act-salon__kopf")),
          marke: box(q(".act-salon__marke")),
          raster: box(q(".act-salon__raster")),
          beitritt: box(q(".act-salon__beitritt")),
          qr: box(q("[data-act-lobby-qr]")),
          code: box(q("[data-act-lobby-code-value]")),
          teams: box(q(".act-salon__teams")),
          fuss: box(q("[data-act-lobby-fuss]")),
        };
        const namen = Object.keys(blocks).filter((k) => blocks[k]);
        const overlaps = [];
        const verschachtelt = new Set(["kopf|marke", "marke|kopf", "kopf|raster", "raster|kopf", "raster|beitritt", "beitritt|raster", "raster|teams", "teams|raster", "raster|qr", "qr|raster", "raster|code", "code|raster", "raster|fuss", "fuss|raster", "beitritt|code", "code|beitritt", "beitritt|qr", "qr|beitritt", "beitritt|fuss", "fuss|beitritt"]);
        for (let i = 0; i < namen.length; i++) {
          for (let j = i + 1; j < namen.length; j++) {
            const a = namen[i];
            const b = namen[j];
            if (verschachtelt.has(`${a}|${b}`)) continue;
            const A = blocks[a];
            const B = blocks[b];
            const ox = Math.min(A.r, B.r) - Math.max(A.l, B.l);
            const oy = Math.min(A.b, B.b) - Math.max(A.t, B.t);
            if (ox > 1 && oy > 1) overlaps.push([a, b, Math.round(Math.min(ox, oy))]);
          }
        }
        const offscreen = namen.filter((k) => {
          const b = blocks[k];
          return b.l < -1 || b.t < -1 || b.r > innerWidth + 1 || b.b > innerHeight + 1;
        });
        const fuss = q("[data-act-lobby-fuss]");
        const btns = fuss ? [...fuss.querySelectorAll("button")].filter(vis).map(box) : [];
        const btnTexte = fuss ? [...fuss.querySelectorAll("button")].filter(vis).map((b) => (b.textContent || "").replace(/\s+/g, " ").trim()) : [];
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
        const btnAbstand = btns.length > 1 ? Math.min(...btns.slice(1).map((b, i) => b.l - btns[i].r)) : 0;
        const gruppe = (sel) => [...(root ? root.querySelectorAll(sel) : [])].map((el) => ({
          ...box(el),
          aktiv: el.getAttribute("aria-pressed") === "true",
          text: (el.textContent || "").replace(/\s+/g, " ").trim(),
          disabled: el.disabled === true,
        }));
        const teamBtns = gruppe("[data-act-team-count]");
        const zeitBtns = gruppe("[data-act-spielzeit]");
        const reiheOk = (liste) =>
          liste.length >= 2 &&
          new Set(liste.map((b) => Math.round(b.t))).size === 1 &&
          liste.every((b, i) => i === 0 || b.l > liste[i - 1].r + 1) &&
          liste.every((b) => b.w >= 56 && b.h >= 56);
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
        const startBtn = q("[data-act-lobby-start]");
        const zufallBtn = q("[data-act-team-zufall]");
        return {
          root: !!root,
          blocks,
          overlaps,
          offscreen,
          btnOverlaps,
          btnReihen,
          btnReihenfolge,
          btnAbstand,
          btnTexte,
          teamBtns,
          zeitBtns,
          teamReiheOk: reiheOk(teamBtns),
          zeitReiheOk: reiheOk(zeitBtns),
          teamAnzahl: q("[data-act-lobby-players]")?.getAttribute("data-act-teams") ?? "",
          teamSpalten: [...(root ? root.querySelectorAll("[data-act-party-team]") : [])].length,
          startBereit: q("[data-act-lobby-status]")?.getAttribute("data-act-start-bereit") ?? "",
          startDisabled: startBtn ? startBtn.disabled === true : null,
          zufallDisabled: zufallBtn ? zufallBtn.disabled === true : null,
          klein: klein.slice(0, 6),
          zieleZuKlein: zieleZuKlein.slice(0, 6),
          gapQrKopf: blocks.qr && blocks.kopf ? +(blocks.qr.t - blocks.kopf.b).toFixed(1) : null,
          gapQrCode: blocks.qr && blocks.code ? +(blocks.code.l - blocks.qr.r).toFixed(1) : null,
          gapBeitrittTeams: blocks.beitritt && blocks.teams ? +(blocks.teams.l - blocks.beitritt.r).toFixed(1) : null,
          gapCodeFuss: blocks.code && blocks.fuss ? +(blocks.fuss.t - blocks.code.b).toFixed(1) : null,
          kopfUeberRaster: Boolean(blocks.kopf && blocks.raster && blocks.kopf.b > blocks.raster.t + 1),
          codeFont: q("[data-act-lobby-code-value]") ? parseFloat(getComputedStyle(q("[data-act-lobby-code-value]")).fontSize) : 0,
          codeText: (q("[data-act-lobby-code-value]")?.innerText || "").trim(),
          qrOk: !!q("[data-act-lobby-qr]") && q("[data-act-lobby-qr]").naturalWidth > 100,
          text,
          keinActivityWort: !/activity/i.test(text),
          scrollW: document.documentElement.scrollWidth,
          scrollH: document.documentElement.scrollHeight,
          innerW: innerWidth,
          innerH: innerHeight,
        };
      });

    let erstesBild = null;
    for (const [w, h] of [[960, 540], [1280, 600], [1280, 720]]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(450);
      const d = await lobbyBild();
      if (!erstesBild) erstesBild = d;
      await shot(page, `tv-activity-lobby-${w}x${h}.png`);
      const btnOk = d.btnTexte.length === 2 && d.btnTexte[0] === "Zufällig mischen" && d.btnTexte[1] === "Start";
      check(
        `Wenn die Activity-Lobby am TV bei ${w}×${h} öffnet, dann stehen Kopf (Marke, Status, Uhr), QR-Code, Raumcode, Team-/Spielzeitwahl, die Knöpfe „Zufällig mischen“ und „Start“ sowie die Teamspalten ganz im Bild, ohne Überlappung, ohne Scrollen, mit Schrift ab 28 px und Zielen ab 56 px, und das Wort „Activity“ erscheint nicht am TV.`,
        d.root === true &&
          d.blocks.kopf &&
          d.blocks.marke &&
          d.blocks.qr &&
          d.blocks.code &&
          d.blocks.teams &&
          d.blocks.fuss &&
          d.overlaps.length === 0 &&
          d.offscreen.length === 0 &&
          d.scrollW <= d.innerW &&
          d.scrollH <= d.innerH &&
          d.klein.length === 0 &&
          d.zieleZuKlein.length === 0 &&
          d.qrOk === true &&
          /^\d{4}$/.test(d.codeText) &&
          d.codeFont >= 44 &&
          d.keinActivityWort === true &&
          pageerrors.length === 0 &&
          crashed === false,
        d,
      );
      check(
        `Wenn die Activity-Lobby am TV bei ${w}×${h} steht, dann hat der QR-Code Abstand zum Kopf und zum Code, der linke Beitrittsblock Abstand zu den Teamspalten und den Knöpfen, und die Knöpfe stehen in einer festen Reihe in der Reihenfolge „Zufällig mischen“, „Start“; Team-Anzahl (2/3/4) und Spielzeit (20/40/60 min) stehen in je einer eigenen Reihe.`,
        d.gapQrKopf !== null &&
          d.gapQrKopf >= 8 &&
          d.gapQrCode !== null &&
          d.gapQrCode >= 8 &&
          d.gapBeitrittTeams !== null &&
          d.gapBeitrittTeams >= 8 &&
          d.gapCodeFuss !== null &&
          d.gapCodeFuss >= 8 &&
          d.kopfUeberRaster === false &&
          d.btnReihen === 1 &&
          d.btnReihenfolge === true &&
          d.btnAbstand >= 8 &&
          btnOk &&
          d.teamReiheOk === true &&
          d.zeitReiheOk === true &&
          d.teamBtns.length === 3 &&
          d.zeitBtns.length === 3 &&
          d.teamBtns.filter((b) => b.aktiv).length === 1 &&
          d.zeitBtns.filter((b) => b.aktiv).length === 1 &&
          d.teamBtns.every((b) => b.disabled === false) &&
          d.zeitBtns.every((b) => b.disabled === false),
        { gapQrKopf: d.gapQrKopf, gapQrCode: d.gapQrCode, gapBeitrittTeams: d.gapBeitrittTeams, gapCodeFuss: d.gapCodeFuss, kopfUeberRaster: d.kopfUeberRaster, btnReihen: d.btnReihen, btnReihenfolge: d.btnReihenfolge, btnAbstand: d.btnAbstand, btnTexte: d.btnTexte, teamReiheOk: d.teamReiheOk, zeitReiheOk: d.zeitReiheOk },
      );
    }
    await page.setViewportSize({ width: 960, height: 540 });
    await page.waitForTimeout(300);
    const start = await lobbyBild();
    check(
      "Wenn die Activity-Lobby am TV ohne Spieler öffnet, dann nennt der Status „Noch niemand da“, Start und „Zufällig mischen“ sind deaktiviert, die Startbereitschaft ist „false“, zwei Teamspalten stehen bereit, und der Raumcode hat vier Ziffern.",
      /Noch niemand da/.test(start.text) &&
        start.startBereit === "false" &&
        start.startDisabled === true &&
        start.zufallDisabled === true &&
        start.teamSpalten === 2 &&
        /^\d{4}$/.test(start.codeText) &&
        start.overlaps.length === 0,
      { statusStart: start.text.slice(0, 60), startBereit: start.startBereit, startDisabled: start.startDisabled, zufallDisabled: start.zufallDisabled, teamSpalten: start.teamSpalten, code: start.codeText },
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
