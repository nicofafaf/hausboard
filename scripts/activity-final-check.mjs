#!/usr/bin/env node
/**
 * Playwright-Abschlussprüfung Activity (Dezember 2026).
 *
 * Deckt in einem Durchgang ab: TV-Hauptmenü, Lobby mit 4 Handys, Klassik-Runde
 * bis zum Sieg, Solo mit stiller Kontrollansicht, 2D-Rückfall, reduced motion,
 * Gänsehaut-Intro, Podium mit Licht und Tonfolge, großen Handy-Kartenrücken bei
 * 390×844 und 360×740 sowie die Sony-Silk-Abnahme (statisch + echte Messwerte).
 *
 * Server für den festen Testwurf 6 und die Startfelder starten:
 *   HAUSBOARD_TEST_WURF=6 \
 *   HAUSBOARD_TEST_START_FELD="Nico=5,Selina=29,Lukas=29,Mia=29" \
 *   npm run start -- -H 127.0.0.1 -p 3027
 * Aufruf:
 *   BASE=http://127.0.0.1:3027 SESSION_SECRET=… DATABASE_URL=… \
 *     node scripts/activity-final-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "final");

for (const file of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const i = line.indexOf("=");
      if (i > 0 && !process.env[line.slice(0, i).trim()]) {
        process.env[line.slice(0, i).trim()] = line
          .slice(i + 1)
          .trim()
          .replace(/^["']|["']$/g, "");
      }
    }
  } catch {
    // Nur gesetzte Umgebung gilt.
  }
}
mkdirSync(OUT, { recursive: true });

const prisma = new PrismaClient();
const hash = (token) =>
  createHash("sha256").update(`${process.env.SESSION_SECRET ?? ""}:${token}`).digest("hex");
const results = [];
const measurements = {};
let failed = 0;
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${String(detail).slice(0, 360)}` : ""}`);
  if (!ok) failed += 1;
}

// ---------------------------------------------------------------- Sony-Silk-Scan
function scanSonySilk() {
  const roots = ["app/activity", "components/activity", "lib/activity"];
  const files = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir)) {
      const full = path.join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (/\.(css|tsx?|mjs)$/.test(entry)) files.push(full);
    }
  };
  for (const root of roots) if (existsSync(root)) walk(root);
  const exts = { ":has(": 0, "color-mix(": 0, "subgrid": 0 };
  const transitions = [];
  const keyframeProps = [];
  const animationNames = [];
  let cssFiles = 0;
  let keyframes = 0;
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const key of Object.keys(exts)) {
      const matches = text.split(key).length - 1;
      exts[key] += matches;
    }
    if (file.endsWith(".css")) {
      cssFiles += 1;
      for (const match of text.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
        animationNames.push(match[1]);
        keyframes += 1;
        let depth = 1;
        let i = (match.index ?? 0) + match[0].length;
        const start = i;
        while (i < text.length && depth > 0) {
          if (text[i] === "{") depth += 1;
          else if (text[i] === "}") depth -= 1;
          i += 1;
        }
        const body = text.slice(start, i - 1);
        for (const block of body.matchAll(/\{([^{}]*)\}/g)) {
          for (const decl of block[1].split(";")) {
            const prop = decl.split(":")[0].trim().toLowerCase();
            if (prop) keyframeProps.push({ file, prop });
          }
        }
      }
      for (const match of text.matchAll(/transition\s*:\s*([^;]+);/g)) {
        const value = match[1].trim();
        if (/^none\b/i.test(value)) continue;
        const withoutFns = value.replace(/\([^)]*\)/g, "");
        for (const part of withoutFns.split(",")) {
          const prop = part.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
          if (prop && !/^[\d.]+m?s$/.test(prop)) transitions.push({ file, prop, value: part.trim() });
        }
      }
      for (const match of text.matchAll(/animation-name\s*:\s*([^;]+);/g)) {
        if (!/^none\b/i.test(match[1].trim())) transitions.push({ file, prop: "animation-name", value: match[1].trim() });
      }
    } else {
      for (const match of text.matchAll(/transition\s*:\s*["']([^"']+)["']/g)) {
        const withoutFns = match[1].replace(/\([^)]*\)/g, "");
        for (const part of withoutFns.split(",")) {
          const prop = part.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
          if (prop) transitions.push({ file, prop, value: part.trim() });
        }
      }
    }
  }
  const allowed = new Set(["transform", "opacity"]);
  const badTransitions = transitions.filter((entry) => !allowed.has(entry.prop));
  const badKeyframes = keyframeProps.filter((entry) => !allowed.has(entry.prop));
  return {
    files: files.length,
    cssFiles,
    exts,
    transitions: transitions.map((entry) => `${path.basename(entry.file)}:${entry.prop}`),
    transitionsCount: transitions.length,
    badTransitions,
    keyframes,
    keyframePropsCount: keyframeProps.length,
    keyframePropSet: [...new Set(keyframeProps.map((entry) => entry.prop))].sort(),
    animationNames: [...new Set(animationNames)].sort(),
    badKeyframes,
  };
}

const staticScan = scanSonySilk();
measurements.sonySilk = staticScan;
check(
  "Wenn die Activity-Quellen durchsucht werden, und der Sony-Silk-Scan läuft, dann gibt es kein :has(), kein color-mix() und kein Subgrid",
  staticScan.exts[":has("] === 0 &&
    staticScan.exts["color-mix("] === 0 &&
    staticScan.exts["subgrid"] === 0,
  JSON.stringify({ dateien: staticScan.files, css: staticScan.cssFiles, ...staticScan.exts }),
);
check(
  "Wenn Activity animiert oder überblendet, und die CSS-/Inline-Eigenschaften gelesen werden, dann sind es nur transform und opacity",
  staticScan.badTransitions.length === 0 &&
    staticScan.badKeyframes.length === 0 &&
    staticScan.transitionsCount > 0 &&
    staticScan.keyframePropsCount > 0,
  JSON.stringify({
    transitionen: staticScan.transitionsCount,
    transitionEigenschaften: [...new Set(staticScan.transitions.map((t) => t.split(":")[1]))],
    keyframes: staticScan.keyframes,
    keyframeEigenschaften: staticScan.keyframePropSet,
    unerlaubt: [...staticScan.badTransitions, ...staticScan.badKeyframes].slice(0, 6),
  }),
);

// ---------------------------------------------------------------- Browser-Setup
const LAUNCH_ENV = { ...process.env };
if (existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH =
    "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (existsSync("/tmp/fonts.conf")) LAUNCH_ENV.FONTCONFIG_FILE = "/tmp/fonts.conf";
const LAUNCH = {
  headless: true,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
  ],
  env: LAUNCH_ENV,
};

const SESSIONS = [];
async function createTvSession() {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId: null,
      role: "TV",
      deviceName: "Activity-Final-Prüfung",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  SESSIONS.push(token);
  return token;
}

const browser = await chromium.launch(LAUNCH);
const contexts = [];
const pageErrors = [];

async function makeContext(viewport, token, opts = {}) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: "de-DE",
    ...(opts.touch ? { hasTouch: true } : {}),
    ...(opts.reducedMotion ? { reducedMotion: opts.reducedMotion } : {}),
  });
  if (token) {
    await ctx.addCookies([
      { name: "hausboard_tv", value: token, url: BASE, httpOnly: true, sameSite: "Lax" },
    ]);
  }
  if (opts.noWebgl) {
    await ctx.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (/webgl/i.test(String(type))) return null;
        return original.call(this, type, ...args);
      };
    });
  }
  if (opts.audioStub) {
    await ctx.addInitScript(() => {
      window.__oscStarts = 0;
      window.__oscFreqs = [];
      class FakeOsc {
        constructor() {
          this.type = "sine";
          this.frequency = { setValueAtTime: (f) => window.__oscFreqs.push(f) };
        }
        connect() {}
        start() {
          window.__oscStarts += 1;
        }
        stop() {}
      }
      class FakeGain {
        constructor() {
          this.gain = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
        }
        connect() {}
      }
      class FakeCtx {
        constructor() {
          this.currentTime = 0;
          this.destination = {};
        }
        createOscillator() {
          return new FakeOsc();
        }
        createGain() {
          return new FakeGain();
        }
        close() {
          return Promise.resolve();
        }
      }
      window.AudioContext = FakeCtx;
      window.webkitAudioContext = FakeCtx;
    });
  }
  contexts.push(ctx);
  return ctx;
}
async function newPage(ctx, name) {
  const page = await ctx.newPage();
  page.setDefaultTimeout(30000);
  page.setDefaultNavigationTimeout(45000);
  page.on("pageerror", (e) => pageErrors.push(`${name}: ${String(e).slice(0, 160)}`));
  return page;
}

async function joinPhone(page, code, name) {
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  await page.locator("#verbinden-code").fill(code);
  await page.locator("[data-verbinden-name-step]").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("#verbinden-name").fill(name);
  await page.locator("[data-verbinden-name-submit]").click();
  await page.waitForURL(new RegExp(`/activity/${code}$`), { timeout: 20000 });
  await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
}
async function pick(page, figur, farbe) {
  await page.locator(`[data-act-figur-option="${figur}"]`).click();
  await page.locator(`[data-act-farbe-option="${farbe}"]`).click();
  await page.locator("[data-act-figur-fertig]").click();
  await page.waitForFunction(
    () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
    null,
    { timeout: 10000 },
  );
}
async function openLobby(tv) {
  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv.locator('[data-act-menu="neu"]').click();
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  return (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
}
async function visiblePhone(phones, selector) {
  for (const phone of phones) {
    if ((await phone.locator(selector).count()) > 0) {
      const vis = await phone.locator(selector).first().isVisible().catch(() => false);
      if (vis) return phone;
    }
  }
  return null;
}

/** Echte TV-Messung: Schrift, Ziele, Scrollen, Kontrast, Überlappung. */
async function measureTv(page) {
  return page.evaluate(() => {
    const root = document.querySelector(".act-brett") ?? document.body;
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return (
        r.width > 1 &&
        r.height > 1 &&
        cs.visibility !== "hidden" &&
        cs.display !== "none" &&
        Number(cs.opacity) > 0 &&
        r.bottom > 0 &&
        r.right > 0 &&
        r.top < window.innerHeight &&
        r.left < window.innerWidth
      );
    };
    const parseRGB = (str) => {
      const nums = (str.match(/[\d.]+/g) ?? []).map(Number);
      if (nums.length < 3) return null;
      return [nums[0], nums[1], nums[2], nums[3] ?? 1];
    };
    const lum = (rgb) => {
      const f = (v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
    };
    const ratio = (a, b) => {
      const la = lum(a);
      const lb = lum(b);
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
    };
    const blend = (top, bottom) => {
      const a = top[3] ?? 1;
      return [0, 1, 2].map((i) => Math.round(top[i] * a + bottom[i] * (1 - a)));
    };
    const bgOf = (el) => {
      const layers = [];
      let node = el;
      while (node && node !== document.documentElement) {
        const cs = getComputedStyle(node);
        const rgb = parseRGB(cs.backgroundColor);
        if (rgb && rgb[3] > 0.01) layers.push(rgb);
        node = node.parentElement;
      }
      let bg = [11, 13, 16];
      for (let i = layers.length - 1; i >= 0; i -= 1) bg = blend(layers[i], bg);
      return bg;
    };

    let minFont = 999;
    let minText = "";
    let minContrast = 999;
    let minContrastText = "";
    let textsChecked = 0;
    const seen = new Set();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = (walker.currentNode.textContent ?? "").trim();
      const el = walker.currentNode.parentElement;
      if (!text || !el || seen.has(el) || !visible(el)) continue;
      seen.add(el);
      const cs = getComputedStyle(el);
      const size = parseFloat(cs.fontSize);
      if (size < minFont) {
        minFont = size;
        minText = text.slice(0, 28);
      }
      const fgRaw = parseRGB(cs.color);
      if (fgRaw) {
        const bg = bgOf(el);
        const fg = blend(fgRaw, bg);
        const c = ratio(fg, bg);
        textsChecked += 1;
        if (c < minContrast) {
          minContrast = c;
          minContrastText = text.slice(0, 28);
        }
      }
    }
    const targets = [...root.querySelectorAll("button, a[href], [role='button']")]
      .filter(visible)
      .map((b) => {
        const r = b.getBoundingClientRect();
        return {
          text: (b.textContent ?? "").trim().slice(0, 24),
          w: Math.round(r.width),
          h: Math.round(r.height),
        };
      });
    const smallTargets = targets.filter((b) => b.w < 56 || b.h < 56);
    return {
      minFont: Math.round(minFont * 10) / 10,
      minText,
      minContrast: Math.round(minContrast * 100) / 100,
      minContrastText,
      textsChecked,
      targets: targets.length,
      smallTargets,
      scrollH: document.scrollingElement.scrollHeight,
      clientH: document.scrollingElement.clientHeight,
      scrollW: document.scrollingElement.scrollWidth,
      innerW: window.innerWidth,
    };
  });
}

/** Echte Handy-Messung für die verdeckte Karte mit Kartenrücken. */
async function measureHandCard(page) {
  return page.evaluate(() => {
    const wrap = document.querySelector("[data-act-kartenruecken]");
    const svg = wrap?.querySelector("svg[data-kartenruecken-thema]");
    const wr = wrap?.getBoundingClientRect();
    const sr = svg?.getBoundingClientRect();
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none";
    };
    let minFont = 999;
    let minText = "";
    const seen = new Set();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = (walker.currentNode.textContent ?? "").trim();
      const el = walker.currentNode.parentElement;
      if (!text || !el || seen.has(el) || !visible(el)) continue;
      seen.add(el);
      const size = parseFloat(getComputedStyle(el).fontSize);
      if (size < minFont) {
        minFont = size;
        minText = text.slice(0, 24);
      }
    }
    const targets = [...document.querySelectorAll("button, a[href], [role='button']")]
      .filter(visible)
      .map((b) => {
        const r = b.getBoundingClientRect();
        return { text: (b.textContent ?? "").trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
      });
    return {
      theme: svg?.getAttribute("data-kartenruecken-thema") ?? "",
      wrapTheme: wrap?.getAttribute("data-kartenruecken-thema") ?? "",
      viewBox: svg?.getAttribute("viewBox") ?? "",
      wrap: wr ? { w: Math.round(wr.width), h: Math.round(wr.height) } : null,
      svg: sr ? { w: Math.round(sr.width), h: Math.round(sr.height) } : null,
      minFont: Math.round(minFont * 10) / 10,
      minText,
      smallTargets: targets.filter((b) => b.w < 44 || b.h < 44),
      scrollH: document.scrollingElement.scrollHeight,
      clientH: document.scrollingElement.clientHeight,
      scrollW: document.scrollingElement.scrollWidth,
      innerW: window.innerWidth,
    };
  });
}

let lastTv = null;
try {
  // ---------------------------------------------------------------- 1. TV-Hauptmenü
  {
    const tvCtx = await makeContext({ width: 1920, height: 1080 }, await createTvSession(), { audioStub: true });
    const tv = await newPage(tvCtx, "tv-menue");
    lastTv = tv;
    await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
    await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
    await tv.waitForTimeout(300);
    const menu = await tv.evaluate(() => ({
      text: document.body.innerText,
      meldungen: document.querySelectorAll("[data-act-menu]").length,
    }));
    check(
      "Wenn der TV /tv/activity öffnet, und kein Raum läuft, dann sieht der TV das Hauptmenü mit Neuer Partie, So geht's, Figuren und Spiele",
      /Neue Partie/i.test(menu.text) &&
        /So geht's/i.test(menu.text) &&
        /Figuren/i.test(menu.text) &&
        /Spiele/i.test(menu.text) &&
        menu.meldungen === 4,
      JSON.stringify(menu).slice(0, 240),
    );
    const m1920 = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "01-menue-1920x1080.png") });
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(300);
    const m1280 = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "02-menue-1280x720.png") });
    measurements.menue = { m1920, m1280 };
    check(
      "Wenn das TV-Hauptmenü bei 1920×1080 und 1280×720 offen ist, und gemessen wird, dann bleibt Text ab 28 px, Ziele ab 56 px, Kontrast ab 4,5:1, ohne Scrollen",
      m1920.minFont >= 28 &&
        m1280.minFont >= 28 &&
        m1920.smallTargets.length === 0 &&
        m1280.smallTargets.length === 0 &&
        m1920.minContrast >= 4.5 &&
        m1280.minContrast >= 4.5 &&
        m1920.scrollH <= m1920.clientH + 1 &&
        m1280.scrollH <= m1280.clientH + 1 &&
        m1280.scrollW <= m1280.innerW,
      JSON.stringify({
        "1920": { font: m1920.minFont, ziele: m1920.targets, klein: m1920.smallTargets.length, kontrast: m1920.minContrast, scroll: `${m1920.scrollH}/${m1920.clientH}` },
        "1280": { font: m1280.minFont, ziele: m1280.targets, klein: m1280.smallTargets.length, kontrast: m1280.minContrast, scroll: `${m1280.scrollH}/${m1280.clientH}` },
      }),
    );
    await tvCtx.close();
  }

  // ---------------------------------------------------------------- 2.+3. Lobby 4 Handys → Klassik bis Sieg
  {
    const tvCtx = await makeContext({ width: 1920, height: 1080 }, await createTvSession(), { audioStub: true });
    const phoneCtxs = await Promise.all(
      [0, 1, 2, 3].map(() => makeContext({ width: 390, height: 844 }, null, { touch: true })),
    );
    const tv = await newPage(tvCtx, "tv-klassik");
    lastTv = tv;
    const phones = await Promise.all(phoneCtxs.map((ctx, i) => newPage(ctx, `klassik-phone${i + 1}`)));
    const [nico, selina, lukas, mia] = phones;
    const code = await openLobby(tv);
    const names = ["Nico", "Selina", "Lukas", "Mia"];
    const figuren = [
      ["feder", "messing"],
      ["laterne", "moos"],
      ["tinte", "sand"],
      ["funke", "licht"],
    ];
    for (let i = 0; i < 3; i += 1) {
      await joinPhone(phones[i], code, names[i]);
      await pick(phones[i], figuren[i][0], figuren[i][1]);
    }
    await tv.waitForFunction(
      () => document.querySelectorAll("[data-act-mode]").length === 3,
      null,
      { timeout: 10000 },
    );
    const mode3 = await tv.locator("[data-act-mode-anzeige]").getAttribute("data-act-mode-anzeige");
    await joinPhone(mia, code, names[3]);
    await pick(mia, figuren[3][0], figuren[3][1]);
    await tv.waitForFunction(
      () => {
        const klassik =
          document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik";
        const rows = [...document.querySelectorAll("[data-act-lobby-code] [data-act-player]")];
        return (
          klassik &&
          rows.length === 4 &&
          rows.every((r) => r.getAttribute("data-act-player-ready") === "true")
        );
      },
      null,
      { timeout: 12000 },
    );
    const mode4 = await tv.locator("[data-act-mode-anzeige]").getAttribute("data-act-mode-anzeige");
    const lobbyRows = await tv.evaluate(() => {
      const rows = [...document.querySelectorAll("[data-act-lobby-code] [data-act-player]")];
      return rows.map((r) => ({
        name: r.getAttribute("data-act-player-name") ?? "",
        ready: r.getAttribute("data-act-player-ready") ?? "",
      }));
    });
    check(
      "Wenn im TV-Hauptmenü eine Lobby geöffnet wird, und 4 Handys beitreten, dann sieht der TV Klassik vorausgewählt und alle vier bereit",
      mode3 === "solo" &&
        mode4 === "klassik" &&
        lobbyRows.length === 4 &&
        lobbyRows.every((r) => r.ready === "true") &&
        (await tv.locator("[data-act-mode='klassik']").getAttribute("aria-pressed")) === "true",
      JSON.stringify({ mode3, mode4, lobbyRows, code }),
    );
    await tv.waitForTimeout(250);
    const lobby1920 = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "03-lobby-4-klassik-1920x1080.png") });
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(250);
    const lobby1280 = await measureTv(tv);
    const lobbyUeberlappung = await tv.evaluate(() => {
      const pill = document.querySelector(".tvka__pill")?.getBoundingClientRect();
      const status = document.querySelector(".tvka__status")?.getBoundingClientRect();
      const karten = document.querySelector(".act-lobby__karten")?.getBoundingClientRect();
      const ueber = (a, b) =>
        Boolean(a && b && a.bottom > b.top + 1 && a.top < b.bottom - 1 && a.right > b.left + 1 && a.left < b.right - 1);
      return {
        statusKarten: ueber(status, karten),
        pillKarten: ueber(pill, karten),
        pillVisible: pill ? getComputedStyle(pill.parentElement ?? document.body).display !== "none" && pill.height > 0 : false,
        statusSichtbar: status ? getComputedStyle(status.parentElement ?? document.body).display !== "none" && status.height > 0 : false,
      };
    });
    await tv.screenshot({ path: path.join(OUT, "04-lobby-4-klassik-1280x720.png") });
    measurements.lobby = { lobby1920, lobby1280, lobbyUeberlappung };
    check(
      "Wenn die 4er-Lobby bei 1920×1080 und 1280×720 steht, und gemessen wird, dann überlappt nichts, alles bleibt ab 28 px und ohne Scrollen",
      lobby1920.minFont >= 28 &&
        lobby1280.minFont >= 28 &&
        lobby1920.minContrast >= 4.5 &&
        lobby1280.minContrast >= 4.5 &&
        lobby1920.smallTargets.length === 0 &&
        lobby1280.smallTargets.length === 0 &&
        lobby1920.scrollH <= lobby1920.clientH + 1 &&
        lobby1280.scrollH <= lobby1280.clientH + 1 &&
        lobby1280.scrollW <= lobby1280.innerW &&
        !lobbyUeberlappung.statusKarten &&
        !lobbyUeberlappung.pillKarten,
      JSON.stringify({
        "1920": { font: lobby1920.minFont, kontrast: lobby1920.minContrast, scroll: `${lobby1920.scrollH}/${lobby1920.clientH}` },
        "1280": { font: lobby1280.minFont, kontrast: lobby1280.minContrast, scroll: `${lobby1280.scrollH}/${lobby1280.clientH}` },
        ueberlappung: lobbyUeberlappung,
      }),
    );

    await tv.setViewportSize({ width: 1920, height: 1080 });
    await tv.waitForTimeout(150);
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 15000 });
    const risikoT1 = await visiblePhone([nico, lukas], "[data-act-risiko='4']");
    check(
      "Wenn die Klassik-Runde in der 4er-Lobby startet, und Team 1 am Zug ist, dann sieht der TV die Risikowahl und das Handy von Team 1 die Stufen 3, 4, 5",
      Boolean(risikoT1) && (await risikoT1.locator("[data-act-risiko]").count()) === 3,
      JSON.stringify({ risikoT1: Boolean(risikoT1), code }),
    );
    await risikoT1.locator("[data-act-risiko='4']").click();
    await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 12000 });
    const presenter = await visiblePhone([nico, lukas], "[data-act-term-zeigen]");
    check("Wenn Team 1 Risiko 4 wählt, und der Begriff verdeckt ist, dann sieht der TV die Themenkarte und das Darsteller-Handy den Kartenrücken", Boolean(presenter), String(Boolean(presenter)));
    // Großer Kartenrücken: 360×740 und 390×844
    await presenter.setViewportSize({ width: 360, height: 740 });
    await presenter.waitForTimeout(250);
    const hand360 = await measureHandCard(presenter);
    measurements.hand360 = hand360;
    await presenter.screenshot({ path: path.join(OUT, "05-hand-kartenruecken-360x740.png") });
    check(
      "Wenn das Darsteller-Handy 360×740 groß ist, und die Karte verdeckt ist, dann sieht die Person einen Kartenrücken ab 96 px Breite ohne Scrollen",
      (hand360.wrap?.w ?? 0) >= 96 &&
        (hand360.svg?.w ?? 0) >= 96 &&
        hand360.svg?.h > hand360.svg?.w &&
        hand360.theme.length > 0 &&
        hand360.theme === hand360.wrapTheme &&
        hand360.minFont >= 16 &&
        hand360.smallTargets.length === 0 &&
        hand360.scrollW <= hand360.innerW &&
        hand360.scrollH <= hand360.clientH + 1,
      JSON.stringify(hand360),
    );
    await presenter.setViewportSize({ width: 390, height: 844 });
    await presenter.waitForTimeout(250);
    const hand390 = await measureHandCard(presenter);
    measurements.hand390 = hand390;
    await presenter.screenshot({ path: path.join(OUT, "06-hand-kartenruecken-390x844.png") });
    check(
      "Wenn das Darsteller-Handy 390×844 groß ist, und die Karte verdeckt ist, dann sieht die Person einen Kartenrücken ab 96 px Breite ohne Scrollen",
      (hand390.wrap?.w ?? 0) >= 96 &&
        (hand390.svg?.w ?? 0) >= 96 &&
        hand390.svg?.h > hand390.svg?.w &&
        hand390.theme.length > 0 &&
        hand390.minFont >= 16 &&
        hand390.smallTargets.length === 0 &&
        hand390.scrollW <= hand390.innerW &&
        hand390.scrollH <= hand390.clientH + 1,
      JSON.stringify(hand390),
    );

    await presenter.locator("[data-act-term-zeigen]").click();
    await presenter.locator("[data-act-fertig]").click();
    await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 10000 });
    await tv.locator("[data-act-tv-verstoss]").click();
    await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 10000 });
    // Team 2 (Selina/Mia, Startfeld 29) wählt Risiko 3 und gewinnt.
    const risikoT2 = await visiblePhone([selina, mia], "[data-act-risiko='3']");
    check("Wenn Team 1 einen Verstoß hat, und Team 2 am Zug ist, dann sieht der TV wieder die Risikowahl und Team 2 das Handy mit Risiko 3", Boolean(risikoT2), String(Boolean(risikoT2)));
    await risikoT2.locator("[data-act-risiko='3']").click();
    await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 10000 });
    let presenter2 = null;
    for (let i = 0; i < 20 && !presenter2; i += 1) {
      presenter2 = await visiblePhone([selina, mia], "[data-act-fertig]");
      if (!presenter2) await tv.waitForTimeout(150);
    }
    await presenter2.locator("[data-act-fertig]").click();
    await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 8000 });
    const oscVorSieg = await tv.evaluate(() => window.__oscStarts ?? 0);
    await tv.locator("[data-act-tv-answer='richtig']").click();
    await tv.waitForSelector("[data-act-brett-sieg]", { timeout: 12000 });
    await tv.waitForTimeout(1700);
    const podium = await tv.evaluate(() => {
      const root = document.querySelector("[data-act-brett-sieg]");
      const light = root?.querySelector("[data-act-podestlicht]");
      const cs = light ? getComputedStyle(light) : null;
      const ol = root?.querySelector("[data-act-podium]");
      const olr = ol?.getBoundingClientRect();
      const rows = [...(root?.querySelectorAll("[data-act-sieg-rang]") ?? [])].map((row) => {
        const r = row.getBoundingClientRect();
        return {
          rang: Number(row.getAttribute("data-act-sieg-rang")),
          platz: row.getAttribute("data-act-podium-platz"),
          name: row.getAttribute("data-act-sieg-name"),
          punkte: Number(row.getAttribute("data-act-sieg-punkte-wert")),
          gewinner: row.getAttribute("data-act-sieg-gewinner") === "true",
          punkteText: row.querySelector(".act-brett__rangpunkte")?.textContent?.trim() ?? "",
          rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
          animation: getComputedStyle(row).animationName,
          transform: getComputedStyle(row).transform,
        };
      });
      const sieger = root?.querySelector(".act-brett__siegerblock");
      return {
        text: root?.innerText ?? "",
        winner: root?.querySelector("[data-act-tv-winner]")?.textContent?.trim() ?? "",
        ansage: root?.querySelector("[data-act-tv-ansage]")?.textContent?.trim() ?? "",
        korona: root?.querySelector("[data-act-tv-korona]")?.getBoundingClientRect().height ?? 0,
        rows,
        ol: olr ? { x: Math.round(olr.x), w: Math.round(olr.width), center: Math.round(olr.x + olr.width / 2) } : null,
        light: light
          ? {
              vorhanden: true,
              opacity: Number(cs?.opacity ?? 0),
              animation: cs?.animationName ?? "",
              background: cs?.backgroundImage ?? "",
              position: cs?.position ?? "",
            }
          : { vorhanden: false },
        siegerAnimation: sieger ? getComputedStyle(sieger).animationName : "",
        strahlen: root?.querySelectorAll("[data-act-podeststrahl]").length ?? 0,
        konfetti: root ? /konfetti/i.test(root.innerHTML) : false,
      };
    });
    const osc = await tv.evaluate(() => ({ starts: window.__oscStarts ?? 0, freqs: window.__oscFreqs ?? [] }));
    const siegOsc = { starts: osc.starts - oscVorSieg, freqs: osc.freqs.slice(-6), vorher: oscVorSieg };
    measurements.podium1920 = { podium, osc, siegOsc };
    check(
      "Wenn Team 2 mit Risiko 3 das Ziel erreicht, und die Partie endet, dann sieht der TV den Sieger mit Namen, Punkten und Reihenfolge auf dem Podium",
      podium.rows.length === 4 &&
        podium.winner === podium.rows[0].name &&
        new RegExp(`${podium.rows[0].name} gewinnt`).test(podium.ansage) &&
        podium.rows[0].punkte === 3 &&
        podium.rows[0].gewinner &&
        podium.rows.every((r, i) => r.rang === i + 1 && /^\d+ (Punkt|Punkte)$/.test(r.punkteText)) &&
        podium.rows.filter((r) => r.platz !== null).length === 3 &&
        podium.rows.every((r) => r.name && podium.text.includes(r.name)),
      JSON.stringify(podium.rows.map((r) => ({ rang: r.rang, platz: r.platz, name: r.name, punkte: r.punkte, text: r.punkteText }))),
    );
    const platz1 = podium.rows.find((r) => r.platz === "1");
    const platz2 = podium.rows.find((r) => r.platz === "2");
    const platz3 = podium.rows.find((r) => r.platz === "3");
    const platz1Center = platz1 ? platz1.rect.x + platz1.rect.w / 2 : 0;
    const platz2Center = platz2 ? platz2.rect.x + platz2.rect.w / 2 : 0;
    const platz3Center = platz3 ? platz3.rect.x + platz3.rect.w / 2 : 0;
    check(
      "Wenn der Podiumsmoment steht, und die Platzierungen gemessen werden, dann steht Platz 1 mittig erhöht, Platz 2 links und Platz 3 rechts, mit warmem Licht von oben",
      Boolean(platz1 && platz2 && platz3) &&
        Math.abs(platz1Center - (podium.ol?.center ?? 0)) <= 8 &&
        platz2Center < platz1Center &&
        platz3Center > platz1Center &&
        platz1.rect.y < platz2.rect.y &&
        podium.light.vorhanden &&
        podium.light.opacity >= 0.95 &&
        podium.light.animation === "act-podestlicht" &&
        /gradient/.test(podium.light.background) &&
        !podium.konfetti,
      JSON.stringify({
        ol: podium.ol,
        platz1: { center: platz1Center, rect: platz1?.rect },
        platz2: { center: platz2Center, rect: platz2?.rect },
        platz3: { center: platz3Center, rect: platz3?.rect },
        licht: podium.light,
      }),
    );
    check(
      "Wenn die Partie endet, und der TV den Sieg zeigt, dann hört man eine kurze Tonfolge aus sechs ruhigen Tönen",
      siegOsc.starts === 6 && siegOsc.freqs.length === 6,
      JSON.stringify({ neueToene: siegOsc.starts, toene: siegOsc.freqs }),
    );
    const pod1920 = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "07-podium-1920x1080.png") });
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(300);
    const pod1280 = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "08-podium-1280x720.png") });
    measurements.podium = { pod1920, pod1280 };
    check(
      "Wenn das Podium bei 1920×1080 und 1280×720 steht, und gemessen wird, dann bleibt Text ab 28 px, Ziele ab 56 px, Kontrast ab 4,5:1, ohne Scrollen",
      pod1920.minFont >= 28 &&
        pod1280.minFont >= 28 &&
        pod1920.smallTargets.length === 0 &&
        pod1280.smallTargets.length === 0 &&
        pod1920.minContrast >= 4.5 &&
        pod1280.minContrast >= 4.5 &&
        pod1920.scrollH <= pod1920.clientH + 1 &&
        pod1280.scrollH <= pod1280.clientH + 1 &&
        pod1280.scrollW <= pod1280.innerW,
      JSON.stringify({
        "1920": { font: pod1920.minFont, kontrast: pod1920.minContrast, texte: pod1920.textsChecked, ziele: pod1920.targets, scroll: `${pod1920.scrollH}/${pod1920.clientH}` },
        "1280": { font: pod1280.minFont, kontrast: pod1280.minContrast, texte: pod1280.textsChecked, ziele: pod1280.targets, scroll: `${pod1280.scrollH}/${pod1280.clientH}` },
      }),
    );
    await tvCtx.close();
  }

  // ---------------------------------------------------------------- Solo-Helfer
  async function soloRoom(opts) {
    const tvCtx = await makeContext(
      opts.viewport ?? { width: 1920, height: 1080 },
      await createTvSession(),
      {
        audioStub: opts.audioStub,
        reducedMotion: opts.reducedMotion,
        noWebgl: opts.noWebgl,
      },
    );
    const p1Ctx = await makeContext(
      opts.phoneViewport ?? { width: 390, height: 844 },
      null,
      { touch: true },
    );
    const p2Ctx = await makeContext({ width: 390, height: 844 }, null, { touch: true });
    const tv = await newPage(tvCtx, `tv-${opts.name}`);
    lastTv = tv;
    const a = await newPage(p1Ctx, `${opts.name}-a`);
    const b = await newPage(p2Ctx, `${opts.name}-b`);
    const code = await openLobby(tv);
    const first = opts.first ?? "Nico";
    const second = opts.second ?? "Selina";
    await joinPhone(a, code, first);
    await pick(a, "feder", "messing");
    await joinPhone(b, code, second);
    await pick(b, "laterne", "moos");
    await tv.waitForFunction(
      () => {
        const rows = [...document.querySelectorAll("[data-act-lobby-code] [data-act-player]")];
        return rows.length === 2 && rows.every((r) => r.getAttribute("data-act-player-ready") === "true");
      },
      null,
      { timeout: 15000 },
    );
    await tv.bringToFront();
    await tv.locator("[data-act-lobby-start]").click();
    await tv.waitForSelector("[data-act-tv-step='wurf']", { timeout: 15000 });
    return { tv, a, b, code, tvCtx };
  }

  // ---------------------------------------------------------------- 4. Intro, Solo, Kontrollansicht
  {
    const { tv, a, tvCtx } = await soloRoom({ name: "solo", audioStub: true });
    const introStart = await tv.evaluate(() => {
      const buehne = document.querySelector("[data-act-brett-ansicht]");
      const einfahrt = document.querySelector("[data-act-brett-einfahrt]");
      const licht = document.querySelector("[data-act-brett-introlicht]");
      const ecs = einfahrt ? getComputedStyle(einfahrt) : null;
      const lcs = licht ? getComputedStyle(licht) : null;
      const kamera = einfahrt?.getAnimations?.()?.[0] ?? null;
      const kf = kamera?.effect?.getKeyframes?.() ?? [];
      const t = Number(kamera?.currentTime ?? NaN);
      return {
        intro: buehne?.getAttribute("data-act-brett-intro") ?? "",
        dauerAttr: buehne?.getAttribute("data-act-brett-intro-dauer") ?? "",
        animation: ecs?.animationName ?? "",
        animationDuration: ecs?.animationDuration ?? "",
        transitionProperty: ecs?.transitionProperty ?? "",
        transitionDuration: ecs?.transitionDuration ?? "",
        transform: ecs?.transform ?? "",
        lichtAnimation: lcs?.animationName ?? "",
        lichtDuration: lcs?.animationDuration ?? "",
        animationen: (einfahrt?.getAnimations().length ?? 0) + (licht?.getAnimations().length ?? 0),
        kameraStart: String(kf[0]?.transform ?? "").replace(/\s+/g, ""),
        kameraEnde: String(kf[kf.length - 1]?.transform ?? "").replace(/\s+/g, ""),
        kameraLaeuft: kamera?.playState === "running" && Number.isFinite(t) && t >= 0 && t < 1050,
      };
    });
    await tv.waitForTimeout(320);
    const introMid = await tv.evaluate(() => {
      const einfahrt = document.querySelector("[data-act-brett-einfahrt]");
      const licht = document.querySelector("[data-act-brett-introlicht]");
      const ecs = einfahrt ? getComputedStyle(einfahrt) : null;
      const lcs = licht ? getComputedStyle(licht) : null;
      return {
        transform: ecs?.transform ?? "",
        opacity: Number(ecs?.opacity ?? 0),
        lichtOpacity: Number(lcs?.opacity ?? 0),
      };
    });
    await tv.waitForFunction(
      () => document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-intro") === "aus",
      null,
      { timeout: 3000 },
    ).catch(() => undefined);
    await tv.waitForTimeout(150);
    const introEnd = await tv.evaluate(() => {
      const buehne = document.querySelector("[data-act-brett-ansicht]");
      const einfahrt = document.querySelector("[data-act-brett-einfahrt]");
      const licht = document.querySelector("[data-act-brett-introlicht]");
      const ecs = einfahrt ? getComputedStyle(einfahrt) : null;
      const lcs = licht ? getComputedStyle(licht) : null;
      return {
        intro: buehne?.getAttribute("data-act-brett-intro") ?? "",
        transform: ecs?.transform ?? "",
        opacity: Number(ecs?.opacity ?? 0),
        lichtOpacity: Number(lcs?.opacity ?? 0),
      };
    });
    measurements.intro = { introStart, introMid, introEnd };
    const dauerS = parseFloat(introStart.animationDuration || "0");
    const liveScale = parseFloat((introStart.transform.match(/matrix\(([-0-9.]+)/) ?? [])[1] ?? "0");
    check(
      "Wenn der TV die Partie öffnet, und das Brett einfährt, dann sieht der TV eine Kameraeinfahrt von 900 bis 1200 ms mit einmal aufziehendem Messinglicht, nur transform und opacity",
      introStart.intro === "an" &&
        introStart.dauerAttr === "1050" &&
        introStart.animation === "act-kamera-einfahrt" &&
        dauerS >= 0.9 &&
        dauerS <= 1.2 &&
        introStart.lichtAnimation === "act-introlicht" &&
        parseFloat(introStart.lichtDuration || "0") >= 0.9 &&
        parseFloat(introStart.lichtDuration || "0") <= 1.2 &&
        introStart.transitionDuration === "0s" &&
        introStart.animationen >= 2 &&
        introStart.kameraLaeuft &&
        introStart.kameraStart === "scale(1.14)" &&
        introStart.kameraEnde === "scale(1)" &&
        liveScale > 1 &&
        liveScale <= 1.141 &&
        introEnd.intro === "aus" &&
        (introEnd.transform === "none" || /matrix\(1, 0, 0, 1/.test(introEnd.transform)) &&
        introEnd.opacity === 1 &&
        introEnd.lichtOpacity === 0,
      JSON.stringify({
        dauer: introStart.animationDuration,
        lichtDauer: introStart.lichtDuration,
        animationen: introStart.animationen,
        transformStart: introStart.transform,
        kamera: {
          start: introStart.kameraStart,
          ende: introStart.kameraEnde,
          laeuft: introStart.kameraLaeuft,
        },
        transformMitte: introMid.transform,
        lichtMitte: introMid.lichtOpacity,
        ende: { transform: introEnd.transform, opacity: introEnd.opacity, licht: introEnd.lichtOpacity, intro: introEnd.intro },
      }),
    );

    // Stille Kontrollansicht
    const beforeAudio = await tv.evaluate(() => window.__oscStarts ?? 0);
    await tv.locator("[data-act-kontrollansicht]").click();
    await tv.waitForSelector("[data-act-tv-kontrollansicht]", { timeout: 8000 });
    const kontrolle = await tv.evaluate(() => {
      const root = document.querySelector("[data-act-tv-kontrollansicht]");
      const anim = root
        ? [...root.querySelectorAll("*")].map((el) => {
            const cs = getComputedStyle(el);
            return `${cs.animationName}/${cs.transitionDuration}`;
          })
        : [];
      return {
        spieler: [...document.querySelectorAll("[data-act-kontroll-spieler]")].map((el) =>
          (el.textContent ?? "").replace(/\s+/g, " ").trim(),
        ),
        next: document.querySelector("[data-act-kontroll-next]")?.textContent ?? "",
        danach: document.querySelector("[data-act-kontroll-danach]")?.textContent ?? "",
        canvas: document.querySelectorAll("[data-act-brett] canvas").length,
        szene: Boolean(document.querySelector("[data-act-brett-szene]")),
        animationen: anim.filter((x) => !x.startsWith("none/0s")),
        pressed: document.querySelector("[data-act-kontrollansicht]")?.getAttribute("aria-pressed") ?? "",
      };
    });
    const phoneWurf = await a.locator("[data-act-wurf]").isVisible();
    await a.locator("[data-act-wurf]").click();
    await tv.waitForFunction(
      () => !/würfelt am Handy/.test(document.querySelector("[data-act-kontroll-next]")?.textContent ?? ""),
      null,
      { timeout: 8000 },
    );
    await tv.waitForTimeout(1300);
    const kontrolle2 = await tv.evaluate(() => ({
      next: document.querySelector("[data-act-kontroll-next]")?.textContent ?? "",
      osc: window.__oscStarts ?? 0,
      still: Boolean(document.querySelector("[data-act-tv-kontrollansicht]")),
    }));
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(250);
    const kontrolleM = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "09-kontrollansicht-1280x720.png") });
    measurements.kontrolle = { kontrolle, kontrolle2, kontrolleM };
    check(
      "Wenn Solo läuft und der TV die Kontrollansicht öffnet, dann sieht der TV Stand und nächsten Schritt ohne Ton und Animation, das Handy weiter seinen Würfelknopf",
      kontrolle.spieler.length === 2 &&
        kontrolle.spieler.some((s) => /^Nico/.test(s) && /Feld \d+/.test(s)) &&
        kontrolle.spieler.some((s) => /^Selina/.test(s) && /Feld \d+/.test(s)) &&
        /würfelt am Handy/.test(kontrolle.next) &&
        /Danach: Selina/.test(kontrolle.danach) &&
        kontrolle.canvas === 0 &&
        kontrolle.szene === false &&
        kontrolle.animationen.length === 0 &&
        kontrolle.pressed === "true" &&
        phoneWurf &&
        beforeAudio === 0 &&
        kontrolle2.osc === 0 &&
        kontrolle2.still &&
        kontrolle2.next.length > 4,
      JSON.stringify({ kontrolle, kontrolle2, beforeAudio, phoneWurf }),
    );
    check(
      "Wenn die Kontrollansicht bei 1280×720 steht, und gemessen wird, dann bleibt Text ab 28 px, Ziele ab 56 px, Kontrast ab 4,5:1, ohne Scrollen",
      kontrolleM.minFont >= 28 &&
        kontrolleM.smallTargets.length === 0 &&
        kontrolleM.minContrast >= 4.5 &&
        kontrolleM.scrollH <= kontrolleM.clientH + 1 &&
        kontrolleM.scrollW <= kontrolleM.innerW,
      JSON.stringify({ font: kontrolleM.minFont, kontrast: kontrolleM.minContrast, ziele: kontrolleM.targets, scroll: `${kontrolleM.scrollH}/${kontrolleM.clientH}` }),
    );
    await tv.locator("[data-act-kontrollansicht]").click();
    await tv.waitForSelector("[data-act-brett-ansicht]", { timeout: 8000 });
    const zurueck = await tv.evaluate(() => ({
      kontroll: Boolean(document.querySelector("[data-act-tv-kontrollansicht]")),
      ansicht: Boolean(document.querySelector("[data-act-brett-ansicht]")),
      intro: document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-intro") ?? "",
    }));
    check(
      "Wenn der TV aus der Kontrollansicht zurückgeht, dann sieht der TV wieder das Brett ohne zweite Kameraeinfahrt",
      zurueck.kontroll === false && zurueck.ansicht === true && zurueck.intro === "aus",
      JSON.stringify(zurueck),
    );
    await tvCtx.close();
  }

  // ---------------------------------------------------------------- 5. 2D-Rückfall
  {
    const { tv, a, tvCtx } = await soloRoom({ name: "2d", noWebgl: true });
    const intro2d = await tv.evaluate(() => {
      const buehne = document.querySelector("[data-act-brett-ansicht]");
      const h = document.querySelector("[data-act-brett-holz='2d']");
      return {
        ansicht: buehne?.getAttribute("data-act-brett-ansicht") ?? "",
        intro: buehne?.getAttribute("data-act-brett-intro") ?? "",
        holz: Boolean(h),
        canvas: document.querySelectorAll("[data-act-brett] canvas").length,
      };
    });
    await tv.waitForTimeout(1150);
    await a.locator("[data-act-wurf]").click();
    await tv.waitForSelector("[data-act-tv-step='laufen']", { timeout: 10000 });
    await tv.waitForTimeout(200);
    const info2d = await tv.evaluate(() => {
      const buehne = document.querySelector("[data-act-brett-ansicht]");
      const feld = document.querySelector("[data-act-brett-feld-fokus='true']");
      const fcs = feld ? getComputedStyle(feld, "::after") : null;
      const szene = document.querySelector("[data-act-brett-szene]");
      const scs = szene ? getComputedStyle(szene) : null;
      return {
        ansicht: buehne?.getAttribute("data-act-brett-ansicht") ?? "",
        zoom: buehne?.getAttribute("data-act-brett-zoom") ?? "",
        reduziert: buehne?.getAttribute("data-act-brett-reduziert") ?? "",
        szene: Boolean(szene),
        szeneTransition: scs?.transitionProperty ?? "",
        feldFokus: Boolean(feld),
        feldAnimation: fcs?.animationName ?? "",
        feldOpacity: Number(fcs?.opacity ?? 0),
        canvas: document.querySelectorAll("[data-act-brett] canvas").length,
        holz: Boolean(document.querySelector("[data-act-brett-holz='2d']")),
      };
    });
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(200);
    const m2d = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "10-2d-rueckfall-1280x720.png") });
    measurements.rueckfall2d = { intro2d, info2d, m2d };
    check(
      "Wenn kein WebGL verfügbar ist, und die Figur in Solo läuft, dann sieht der TV das 2D-Holzbrett ohne Zoom, mit kurz hervorgehobenem Feld",
      intro2d.ansicht === "2d" &&
        intro2d.intro === "an" &&
        intro2d.holz &&
        intro2d.canvas === 0 &&
        info2d.ansicht === "2d" &&
        info2d.zoom === "aus" &&
        info2d.szene === false &&
        info2d.canvas === 0 &&
        info2d.holz &&
        info2d.feldFokus &&
        info2d.feldAnimation === "act-feld-fokus" &&
        info2d.feldOpacity > 0,
      JSON.stringify(info2d),
    );
    check(
      "Wenn der 2D-Rückfall bei 1280×720 läuft, und gemessen wird, dann bleibt Text ab 28 px, Ziele ab 56 px, Kontrast ab 4,5:1, ohne Scrollen",
      m2d.minFont >= 28 &&
        m2d.smallTargets.length === 0 &&
        m2d.minContrast >= 4.5 &&
        m2d.scrollH <= m2d.clientH + 1 &&
        m2d.scrollW <= m2d.innerW,
      JSON.stringify({ font: m2d.minFont, kontrast: m2d.minContrast, ziele: m2d.targets, scroll: `${m2d.scrollH}/${m2d.clientH}` }),
    );
    await tvCtx.close();
  }

  // ---------------------------------------------------------------- 6. reduced motion (Intro, Brett, Podium)
  {
    const { tv, a, tvCtx } = await soloRoom({ name: "reduziert", reducedMotion: "reduce" });
    const ruhigStart = await tv.evaluate(() => {
      const buehne = document.querySelector("[data-act-brett-ansicht]");
      const einfahrt = document.querySelector("[data-act-brett-einfahrt]");
      const licht = document.querySelector("[data-act-brett-introlicht]");
      const ecs = einfahrt ? getComputedStyle(einfahrt) : null;
      const lcs = licht ? getComputedStyle(licht) : null;
      return {
        intro: buehne?.getAttribute("data-act-brett-intro") ?? "",
        ansicht: buehne?.getAttribute("data-act-brett-ansicht") ?? "",
        reduziert: buehne?.getAttribute("data-act-brett-reduziert") ?? "",
        einfahrtAnimation: ecs?.animationName ?? "",
        transform: ecs?.transform ?? "",
        lichtAnimation: lcs?.animationName ?? "",
        lichtOpacity: Number(lcs?.opacity ?? 1),
      };
    });
    await a.locator("[data-act-wurf]").click();
    await tv.waitForSelector("[data-act-tv-step='laufen']", { timeout: 10000 });
    await tv.waitForTimeout(150);
    const ruhigLauf = await tv.evaluate(() => {
      const buehne = document.querySelector("[data-act-brett-ansicht]");
      const feld = document.querySelector("[data-act-brett-feld-fokus='true']");
      const fcs = feld ? getComputedStyle(feld, "::after") : null;
      return {
        zoom: buehne?.getAttribute("data-act-brett-zoom") ?? "",
        ansicht: buehne?.getAttribute("data-act-brett-ansicht") ?? "",
        szene: Boolean(document.querySelector("[data-act-brett-szene]")),
        feldAnimation: fcs?.animationName ?? "",
        feldOpacity: Number(fcs?.opacity ?? 0),
      };
    });
    measurements.reduziert = { ruhigStart, ruhigLauf };
    check(
      "Wenn prefers-reduced-motion an ist, und Solo startet, dann steht das Brett sofort ruhig da ohne Intro, ohne Zoom und ohne Feld-Animation",
      ruhigStart.intro === "aus" &&
        ruhigStart.ansicht === "2d" &&
        ruhigStart.reduziert === "true" &&
        ruhigStart.einfahrtAnimation === "none" &&
        ruhigStart.transform === "none" &&
        ruhigStart.lichtAnimation === "none" &&
        ruhigStart.lichtOpacity === 0 &&
        ruhigLauf.zoom === "aus" &&
        ruhigLauf.ansicht === "2d" &&
        ruhigLauf.szene === false &&
        ruhigLauf.feldAnimation === "none" &&
        ruhigLauf.feldOpacity >= 0.5,
      JSON.stringify({ ruhigStart, ruhigLauf }),
    );
    await tv.setViewportSize({ width: 1280, height: 720 });
    await tv.waitForTimeout(200);
    await tv.screenshot({ path: path.join(OUT, "11-reduziert-1280x720.png") });
    await tvCtx.close();
  }
  {
    // Podium bei reduced motion: nur das Licht, keine Bewegung.
    const { tv, a, tvCtx } = await soloRoom({
      name: "reduziert-podium",
      reducedMotion: "reduce",
      viewport: { width: 1280, height: 720 },
      first: "Selina",
      second: "Nico",
    });
    await a.locator("[data-act-wurf]").click();
    await tv.waitForSelector("[data-act-brett-sieg]", { timeout: 12000 });
    await tv.waitForTimeout(300);
    const rp = await tv.evaluate(() => {
      const root = document.querySelector("[data-act-brett-sieg]");
      const light = root?.querySelector("[data-act-podestlicht]");
      const lcs = light ? getComputedStyle(light) : null;
      const sieger = root?.querySelector(".act-brett__siegerblock");
      const rows = [...(root?.querySelectorAll("[data-act-sieg-rang]") ?? [])].map((el) => {
        const cs = getComputedStyle(el);
        return { animation: cs.animationName, transition: cs.transitionDuration, transform: cs.transform };
      });
      const winnerEl = root?.querySelector("[data-act-tv-winner]");
      const r = winnerEl?.getBoundingClientRect();
      const mr = root?.querySelector("[data-act-tv-ansage]");
      return {
        winner: winnerEl?.textContent?.trim() ?? "",
        ansage: mr?.textContent?.trim() ?? "",
        lichtVorhanden: Boolean(light),
        lichtAnimation: lcs?.animationName ?? "",
        lichtOpacity: Number(lcs?.opacity ?? 0),
        lichtBackground: lcs?.backgroundImage ?? "",
        siegerAnimation: sieger ? getComputedStyle(sieger).animationName : "",
        rows,
        winnerFont: winnerEl ? parseFloat(getComputedStyle(winnerEl).fontSize) : 0,
        winnerRect: r ? { w: Math.round(r.width), h: Math.round(r.height) } : null,
      };
    });
    const mRed = await measureTv(tv);
    await tv.screenshot({ path: path.join(OUT, "12-reduziert-podium-1280x720.png") });
    measurements.reduziertPodium = { rp, mRed };
    check(
      "Wenn prefers-reduced-motion an ist, und die Partie endet, dann sieht der TV das Podium ruhig mit Licht von oben, ohne Bewegung, aber mit Namen, Punkten und Tonfolge",
      rp.winner === "Selina" &&
        /Selina gewinnt/.test(rp.ansage) &&
        rp.lichtVorhanden &&
        rp.lichtOpacity >= 0.9 &&
        rp.lichtAnimation === "none" &&
        /gradient/.test(rp.lichtBackground) &&
        rp.siegerAnimation === "none" &&
        rp.rows.length === 2 &&
        rp.rows.every((r) => r.animation === "none" && r.transition === "0s" && r.transform === "none") &&
        rp.winnerFont >= 56 &&
        mRed.minFont >= 28 &&
        mRed.smallTargets.length === 0 &&
        mRed.minContrast >= 4.5 &&
        mRed.scrollH <= mRed.clientH + 1,
      JSON.stringify({ rp, mRed }),
    );
    await tvCtx.close();
  }

  check("Keine Seitenfehler", pageErrors.length === 0, pageErrors.slice(0, 5).join(" | "));
} catch (error) {
  check("Ablauf", false, String(error?.stack ?? error).slice(0, 1800));
  try {
    lastTv = lastTv ?? null;
  } catch {}
} finally {
  for (const ctx of contexts) await ctx?.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  await prisma.session
    .deleteMany({ where: { deviceName: { startsWith: "Activity-Final-Prüfung" } } })
    .catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
}

const report = { ok: failed === 0, results, measurements };
writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(`\n${results.length - failed} von ${results.length} Prüfungen grün.`);
console.log("Messwerte:", JSON.stringify({
  sonySilk: {
    dateien: staticScan.files,
    verboten: staticScan.exts,
    transitionen: staticScan.transitionsCount,
    keyframes: staticScan.keyframes,
    keyframeEigenschaften: staticScan.keyframePropSet,
  },
  handy390: measurements.hand390,
  handy360: measurements.hand360,
  intro: measurements.intro,
  podium: measurements.podium ? { pod1920: measurements.podium.pod1920, pod1280: measurements.podium.pod1280 } : null,
  reduziert: measurements.reduziert,
}, null, 2));
if (failed > 0) process.exit(1);
