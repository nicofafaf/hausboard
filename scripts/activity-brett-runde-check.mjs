#!/usr/bin/env node
/**
 * Playwright-Prüfung für Activity, Baustein 4 (Würfeln und Laufen).
 *
 * Szene: „Wenn Nico an seinem Handy würfelt, und eine 4 fällt, dann läuft
 * seine Figur vier Felder über das Brett, das Zielfeld wird markiert, die
 * Feldart steht am TV, und danach zeigt der TV Lukas als dran – Lukas' Handy
 * hat jetzt den Würfelknopf, Nicos Handy zeigt ‚Wartet‘.“
 *
 * Geprüft: nur das Handy der Person am Zug hat den Würfelknopf, Serverwurf
 * 1–6, großes ruhiges Würfelbild, Laufen Feld für Feld nach Serverzeit ohne
 * Überspringen, dezente Kamerafolge, markiertes Zielfeld mit Feldart,
 * Zugwechsel in Lobby-Reihenfolge, 1920×1080, 1280×720, Handy 390×844,
 * 3D und erzwungener 2D-Rückfall ohne WebGL, reduced motion, Paletten,
 * Schriftgrößen, Ziele, kein Scrollen, kein :has().
 *
 * Server für den festen Testwurf 4 starten:
 *   HAUSBOARD_TEST_WURF=4 npm run start -- -H 127.0.0.1 -p 3027
 * Aufruf:
 *   BASE=http://127.0.0.1:3027 SESSION_SECRET=… DATABASE_URL=… node scripts/activity-brett-runde-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "baustein4");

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
    // Ohne Datei gelten die gesetzten Umgebungsvariablen.
  }
}

mkdirSync(OUT, { recursive: true });

const prisma = new PrismaClient();
const hash = (token) =>
  createHash("sha256")
    .update(`${process.env.SESSION_SECRET ?? ""}:${token}`)
    .digest("hex");

const results = [];
const measurements = {};
let failed = 0;
function check(name, ok, detail = "") {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${String(detail).slice(0, 260)}` : ""}`);
  if (!ok) failed += 1;
}

async function createTvSession() {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId: null,
      role: "TV",
      deviceName: "Activity-Baustein4-Prüfung",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  return token;
}

// ---------- Messfunktionen im Browser --------------------------------------

const TV_MEASURE = () => {
  const root = document.querySelector("[data-act-brett]");
  if (!root) return { missing: true };
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const palette = [
    [11, 13, 16], [201, 162, 39], [242, 239, 233], [154, 163, 173],
    [162, 69, 63], [111, 124, 98], [185, 154, 107],
  ];
  const inPalette = (rgb) =>
    rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
  const lum = (rgb) => {
    const f = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  };
  const contrast = (a, b) => {
    const la = lum(a);
    const lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return (
      r.width > 1 && r.height > 1 && cs.visibility !== "hidden" &&
      cs.display !== "none" && Number(cs.opacity) > 0
    );
  };
  const bgOf = (el) => {
    let node = el;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      const rgb = parseRGB(cs.backgroundColor);
      if (rgb.length >= 3 && (rgb[3] ?? 1) > 0.6) return rgb;
      node = node.parentElement;
    }
    return [11, 13, 16];
  };
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) };
  };
  let minFont = 999;
  let minFontText = "";
  const colors = new Set();
  const textInfo = [];
  const clipped = [];
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = (t.textContent ?? "").trim();
    if (!text) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 30);
    }
    colors.add(cs.color);
    textInfo.push({
      text: text.slice(0, 26),
      px: size,
      contrast: Number(contrast(parseRGB(cs.color), bgOf(el)).toFixed(2)),
    });
    const r = el.getBoundingClientRect();
    if (
      el.scrollWidth > el.clientWidth + 2 ||
      r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5 ||
      r.left < -0.5 || r.top < -0.5
    ) {
      clipped.push({ text: text.slice(0, 24), sw: el.scrollWidth, cw: el.clientWidth, rect: rect(el) });
    }
  }
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const c of [cs.borderTopColor, cs.borderBottomColor, cs.backgroundColor, cs.outlineColor]) {
      if (c && c !== "rgba(0, 0, 0, 0)") colors.add(c);
    }
  }
  const badColors = [...colors]
    .map((c) => ({ raw: c, rgb: parseRGB(c) }))
    .filter((c) => c.rgb.length >= 3 && (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb))
    .map((c) => c.raw);
  const lowContrast = textInfo.filter((t) => t.contrast < 4.5);
  const targets = [...root.querySelectorAll("a[href], button")].filter(visible);
  const smallTargets = targets
    .map((el) => ({ text: (el.textContent ?? "").trim().slice(0, 24), ...rect(el) }))
    .filter((t) => t.w < 56 || t.h < 56);
  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    // Holz und 3D-Szene liegen absichtlich etwas größer hinter dem Brett
    // (sanfter Kamerafokus) und werden vom Rahmen beschnitten.
    if (el.classList.contains("act-brett__holz") || el.closest(".act-brett__szene")) continue;
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 48), ...rect(el) });
    }
  }
  const fieldLayout = [];
  for (const field of root.querySelectorAll("[data-act-brett-feld]")) {
    const fr = field.getBoundingClientRect();
    const symbol = field.querySelector("svg.act-brett__symbol");
    const name = field.querySelector(".act-brett__feldname");
    if (!symbol || !name) continue;
    const sr = symbol.getBoundingClientRect();
    const nr = name.getBoundingClientRect();
    if (nr.top < sr.bottom - 1 || nr.left < fr.left - 2 || nr.right > fr.right + 2 || nr.top < fr.top - 1 || nr.bottom > fr.bottom + 2) {
      fieldLayout.push({ field: field.getAttribute("data-act-brett-feld"), name: name.textContent });
    }
  }
  return {
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    badColors: [...new Set(badColors)].slice(0, 6),
    lowContrast,
    smallTargets,
    cut: cut.slice(0, 6),
    clippedText: clipped.slice(0, 6),
    fieldLayout: fieldLayout.slice(0, 6),
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    bodyScrollH: document.body.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
    textInfo,
  };
};

const HAND_MEASURE = () => {
  const root = document.querySelector(".act-page");
  if (!root) return { missing: true };
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const palette = [
    [11, 13, 16], [201, 162, 39], [242, 239, 233], [154, 163, 173],
    [162, 69, 63], [111, 124, 98], [185, 154, 107],
  ];
  const inPalette = (rgb) =>
    rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
  const lum = (rgb) => {
    const f = (v) => {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(rgb[0]) + 0.7152 * f(rgb[1]) + 0.0722 * f(rgb[2]);
  };
  const contrast = (a, b) => {
    const la = lum(a);
    const lb = lum(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
  };
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  const bgOf = (el) => {
    let node = el;
    while (node && node !== document.documentElement) {
      const cs = getComputedStyle(node);
      const rgb = parseRGB(cs.backgroundColor);
      if (rgb.length >= 3 && (rgb[3] ?? 1) > 0.6) return rgb;
      node = node.parentElement;
    }
    return [11, 13, 16];
  };
  let minFont = 999;
  const colors = new Set();
  const textInfo = [];
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = (t.textContent ?? "").trim();
    if (!text) continue;
    const el = t.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    minFont = Math.min(minFont, size);
    colors.add(cs.color);
    textInfo.push({ text: text.slice(0, 22), contrast: Number(contrast(parseRGB(cs.color), bgOf(el)).toFixed(2)) });
  }
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const c of [cs.borderTopColor, cs.backgroundColor, cs.outlineColor]) {
      if (c && c !== "rgba(0, 0, 0, 0)") colors.add(c);
    }
  }
  const badColors = [...colors]
    .map((c) => ({ raw: c, rgb: parseRGB(c) }))
    .filter((c) => c.rgb.length >= 3 && (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb))
    .map((c) => c.raw);
  const smallTargets = [...root.querySelectorAll("a[href], button")]
    .filter(visible)
    .map((el) => ({
      text: (el.textContent ?? "").trim().slice(0, 20),
      w: Math.round(el.getBoundingClientRect().width),
      h: Math.round(el.getBoundingClientRect().height),
    }))
    .filter((t) => t.w < 44 || t.h < 44);
  return {
    minFont,
    badColors,
    lowContrast: textInfo.filter((t) => t.contrast < 4.5),
    smallTargets,
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  };
};

function checkTv(label, m, info) {
  if (m.missing) return check(`${label}-fehlt`, false, m);
  const checks = {
    schrift28: m.minFont >= 28,
    farben: m.badColors.length === 0,
    kontrast: m.lowContrast.length === 0,
    ziele56: m.smallTargets.length === 0,
    nichtsAngeschnitten: m.cut.length === 0 && m.clippedText.length === 0,
    keinScrollen: m.docScrollW <= m.innerW && m.docScrollH <= m.innerH && m.bodyScrollH <= m.innerH,
    felderLesbar: m.fieldLayout.length === 0,
  };
  for (const [k, ok] of Object.entries(checks)) {
    if (!ok) {
      check(`${label}-${k}`, false, {
        minFont: m.minFont, minFontText: m.minFontText, badColors: m.badColors,
        lowContrast: m.lowContrast.slice(0, 3), smallTargets: m.smallTargets,
        cut: m.cut, clipped: m.clippedText, fieldLayout: m.fieldLayout,
        scroll: `${m.docScrollW}x${m.docScrollH} / ${m.innerW}x${m.innerH}`,
      });
    }
  }
  measurements[label] = {
    ansicht: info?.ansicht ?? null,
    drawCalls: info?.drawCalls || null,
    minSchrift: m.minFont,
    minSchriftText: m.minFontText,
    kontrastMin: Math.min(...m.textInfo.map((t) => t.contrast), 99),
    farben: m.badColors,
    scroll: `${m.docScrollW}x${m.docScrollH} / ${m.innerW}x${m.innerH}`,
    checks,
  };
  return Object.values(checks).every(Boolean);
}

function checkHand(label, m) {
  if (m.missing) return check(`${label}-fehlt`, false, m);
  const ok =
    m.minFont >= 16 &&
    m.badColors.length === 0 &&
    m.lowContrast.length === 0 &&
    m.smallTargets.length === 0 &&
    m.docScrollW <= m.innerW;
  if (!ok) {
    check(`${label}-werte`, false, {
      minFont: m.minFont, badColors: m.badColors, lowContrast: m.lowContrast.slice(0, 3),
      smallTargets: m.smallTargets, scroll: `${m.docScrollW} / ${m.innerW}`,
    });
  }
  measurements[label] = {
    minSchrift: m.minFont,
    kontrastMin: Math.min(...m.lowContrast.map((t) => t.contrast), 99),
    farben: m.badColors,
    smallTargets: m.smallTargets,
    scroll: `${m.docScrollW} / ${m.innerW}`,
  };
  return ok;
}

// ---------- Browser-Helfer --------------------------------------------------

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
    // Mehrere TV-/Handy-Seiten laufen parallel: Hintergrund-Drosselung würde
    // sonst die Bildschirmuhren verlangsamen und den Test verfälschen.
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
  ],
  env: LAUNCH_ENV,
};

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

async function pick(phone, figur, farbe) {
  await phone.locator(`[data-act-figur-option="${figur}"]`).click();
  await phone.locator(`[data-act-farbe-option="${farbe}"]`).click();
  await phone.locator("[data-act-figur-fertig]").click();
  await phone.waitForFunction(
    () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
    null,
    { timeout: 10000 },
  );
}

// Zeichnet jeden tatsächlichen DOM-Wechsel des TV-Bretts auf. Ein Timer im
// Test wäre in mehreren Browser-Kontexten gedrosselt und würde Felder
// übersehen; der MutationObserver sieht jeden gerenderten Zwischenschritt.
const START_SAMPLER = () => {
  window.__b4samples = [];
  window.__b4start = Date.now();
  const lies = () => {
    const root = document.querySelector("[data-act-brett]");
    if (!root) return null;
    const nico = root.querySelector('[data-act-brett-board-name="Nico"]');
    const lukas = root.querySelector('[data-act-brett-board-name="Lukas"]');
    const ziel = root.querySelector('[data-act-brett-ziel="true"]');
    const ansicht = root.querySelector("[data-act-brett-ansicht]");
    return {
      t: Date.now(),
      die: root.querySelector("[data-act-tv-die]")?.getAttribute("data-act-tv-die") ?? "",
      step: root.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step") ?? "",
      turn: root.querySelector("[data-act-tv-turn]")?.textContent ?? "",
      feldart: root.querySelector("[data-act-tv-feldart]")?.getAttribute("data-act-tv-feldart") ?? "",
      ziel: ziel?.getAttribute("data-act-brett-feld") ?? "",
      nico: nico?.getAttribute("data-act-brett-position") ?? "",
      lukas: lukas?.getAttribute("data-act-brett-position") ?? "",
      fokus: ansicht?.getAttribute("data-act-brett-fokus") ?? "",
      ansicht: ansicht?.getAttribute("data-act-brett-ansicht") ?? "",
    };
  };
  let letzter = "";
  const merke = () => {
    const s = lies();
    if (!s) return;
    const { t, ...rest } = s;
    const key = JSON.stringify(rest);
    if (key === letzter) return;
    letzter = key;
    window.__b4samples.push(s);
  };
  merke();
  window.__b4observer = new MutationObserver(merke);
  window.__b4observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: [
      "data-act-brett-position",
      "data-act-brett-aktiv",
      "data-act-tv-die",
      "data-act-tv-feldart",
      "data-act-tv-ziel",
      "data-act-brett-ziel",
      "data-act-brett-fokus",
      "data-act-tv-step",
    ],
  });
};

async function boardInfo(page) {
  return page.evaluate(() => {
    const root = document.querySelector("[data-act-brett]");
    if (!root) return null;
    const ansicht = root.querySelector("[data-act-brett-ansicht]");
    return {
      phase: root.getAttribute("data-act-tv-phase"),
      ansicht: ansicht?.getAttribute("data-act-brett-ansicht") ?? null,
      drawCalls: ansicht?.getAttribute("data-act-brett-drawcalls") ?? "",
      reduziert: ansicht?.getAttribute("data-act-brett-reduziert"),
      canvas: root.querySelectorAll("canvas").length,
      holz2d: root.querySelectorAll('[data-act-brett-holz="2d"]').length,
      figuren: [...root.querySelectorAll("[data-act-brett-board-figur]")].map((el) => ({
        name: el.getAttribute("data-act-brett-board-name"),
        position: el.getAttribute("data-act-brett-position"),
        farbe: el.getAttribute("data-act-brett-board-farbe"),
        aktiv: el.getAttribute("data-act-brett-aktiv"),
      })),
      step: root.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step") ?? "",
      turn: root.querySelector("[data-act-tv-turn]")?.textContent ?? "",
      die: root.querySelector("[data-act-tv-die]")?.getAttribute("data-act-tv-die") ?? "",
      feldart: root.querySelector("[data-act-tv-feldart]")?.getAttribute("data-act-tv-feldart") ?? "",
      ziel: root.querySelector('[data-act-brett-ziel="true"]')?.getAttribute("data-act-brett-feld") ?? "",
      diceFont: root.querySelector("[data-act-tv-die]")
        ? parseFloat(getComputedStyle(root.querySelector("[data-act-tv-die]")).fontSize)
        : 0,
      boardButtons: root.querySelectorAll("[data-act-wurf]").length,
    };
  });
}

const tvToken = await createTvSession();
const tvTokenB = await createTvSession();
const browser = await chromium.launch(LAUNCH);
let tv1920Ctx;
let tv1280Ctx;
let fallbackCtx;
let rmCtx;
let phone1Ctx;
let phone2Ctx;
let phone3Ctx;
let phone4Ctx;

try {
  tv1920Ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: "de-DE" });
  await tv1920Ctx.addCookies([{ name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  phone1Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });
  phone2Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });

  const tv = await tv1920Ctx.newPage();
  const phoneNico = await phone1Ctx.newPage();
  const phoneLukas = await phone2Ctx.newPage();
  const pageErrors = [];
  for (const [name, page] of [
    ["tv", tv], ["nico", phoneNico], ["lukas", phoneLukas],
  ]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 180)}`));
  }

  // ===== 1. Lobby öffnen, Nico und Lukas wählen Figur und Farbe ============
  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv.keyboard.press("Enter");
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  const code = (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
  check("TV-Lobby: öffnet mit vierstelligem Code", /^\d{4}$/.test(code), code);

  await joinPhone(phoneNico, code, "Nico");
  await pick(phoneNico, "feder", "messing");
  await joinPhone(phoneLukas, code, "Lukas");
  await pick(phoneLukas, "laterne", "moos");
  await tv.waitForFunction(
    (c) => {
      const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
      return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
    },
    code,
    { timeout: 15000 },
  );

  // ===== 2. Start: Brettrunde beginnt, Nico ist dran ========================
  await tv.locator("[data-act-lobby-start]").click();
  await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
  await tv.waitForSelector("[data-act-brett-board]", { timeout: 15000 });
  await tv.waitForFunction(
    () => document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-drawcalls"),
    null,
    { timeout: 15000 },
  );
  const start = await boardInfo(tv);
  check(
    "TV: Brettrunde startet, Figuren auf Feld 1, Nico ist dran, kein Würfelknopf am TV",
    start?.phase === "spiel" &&
      start.figuren.length === 2 &&
      start.figuren.every((f) => f.position === "1") &&
      /Nico ist dran/.test(start.turn ?? "") &&
      start.die === "" &&
      start.boardButtons === 0,
    JSON.stringify(start),
  );
  check(
    "TV 3D: Brett läuft mit WebGL und wenigen Draw Calls",
    start?.ansicht === "3d" && start.canvas === 1 && Number(start.drawCalls) > 0 && Number(start.drawCalls) <= 10,
    `ansicht=${start?.ansicht} drawCalls=${start?.drawCalls}`,
  );
  // ===== 3. Handys: nur Nico hat den Würfelknopf, Lukas sieht „Wartet“ ======
  await phoneNico.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 15000 });
  check(
    "Handy Nico: Würfelknopf sichtbar, Titel „Du bist dran“",
    (await phoneNico.locator("[data-act-wurf]").count()) === 1 &&
      /Du bist dran/.test(await phoneNico.locator(".act-hand__title").innerText()),
    await phoneNico.locator(".act-hand__title").innerText(),
  );
  check(
    "Handy Lukas: kein Würfelknopf, sieht „Wartet“",
    (await phoneLukas.locator("[data-act-wurf]").count()) === 0 &&
      /Wartet/i.test(await phoneLukas.locator("[data-act-wurf-wait]").innerText()),
    await phoneLukas.locator("[data-act-wurf-wait]").innerText(),
  );
  checkHand("handy-nico-dran", await phoneNico.evaluate(HAND_MEASURE));
  checkHand("handy-lukas-wartet", await phoneLukas.evaluate(HAND_MEASURE));
  await phoneNico.screenshot({ path: path.join(OUT, "01-handy-nico-dran-390x844.png") });
  await phoneLukas.screenshot({ path: path.join(OUT, "02-handy-lukas-wartet-390x844.png") });
  await tv.screenshot({ path: path.join(OUT, "03-tv-vor-dem-wurf-1920x1080.png") });

  // ===== 4. Nico würfelt: Server liefert 4, Figur läuft Feld für Feld ======
  await tv.bringToFront();
  await tv.evaluate(START_SAMPLER);
  await phoneNico.locator("[data-act-wurf]").click();

  await tv.waitForSelector("[data-act-tv-step='feld']", { timeout: 12000 });
  const landing = await boardInfo(tv);
  await tv.screenshot({ path: path.join(OUT, "04-tv-landung-4-felder-1920x1080.png") });

  const firstDie = (await tv.evaluate(() => window.__b4samples[0]?.die)) ?? "";
  check(
    "Serverwurf: eine 4 fällt, TV zeigt sie groß und ruhig",
    landing?.die === "4" &&
      Number(landing?.diceFont) >= 28 &&
      landing?.turn?.includes("Nico") === true &&
      landing?.figuren?.find((f) => f.name === "Nico")?.position === "5",
    JSON.stringify({
      die: landing?.die,
      diceFont: landing?.diceFont,
      figuren: landing?.figuren,
      firstSampleDie: firstDie,
      hint: landing?.die !== "4" ? "Server mit HAUSBOARD_TEST_WURF=4 starten" : "",
    }),
  );
  check(
    "Zielfeld markiert und Feldart sichtbar, bevor der Zug wechselt",
    landing?.ziel === "5" && landing?.feldart === "Doppel" && landing?.step === "feld",
    JSON.stringify({ step: landing?.step, ziel: landing?.ziel, feldart: landing?.feldart }),
  );

  // Feld 5 ist Doppel: Nico beendet die Karte, TV „Weiter“ gibt keinen Punkt.
  await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 12000 });
  await phoneNico.locator("[data-act-fertig]").waitFor({ state: "visible", timeout: 10000 });
  await phoneNico.locator("[data-act-fertig]").click();
  await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 10000 });
  await tv.locator("[data-act-tv-answer='weiter']").click();

  // ===== 5. Nach dem Lauf: Lukas ist dran ====================================
  await tv.waitForFunction(
    () => {
      const turn = document.querySelector("[data-act-tv-turn]")?.textContent ?? "";
      const step = document.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step");
      return /Lukas ist dran/.test(turn) && step === "wurf";
    },
    null,
    { timeout: 12000 },
  );
  const samples = await tv.evaluate(() => {
    window.__b4observer?.disconnect();
    return { start: window.__b4start, list: window.__b4samples };
  });
  const sampleLog = samples.list.map((s) => ({
    dt: s.t - samples.start,
    step: s.step,
    die: s.die,
    nico: s.nico,
    fokus: s.fokus,
    turn: /Lukas/.test(s.turn) ? "L" : "N",
  }));
  measurements.proben = sampleLog;
  const roh = samples.list;
  const uniqueNico = [];
  const uniqueFokus = [];
  for (const s of roh) {
    if (s.nico && uniqueNico.at(-1) !== s.nico) uniqueNico.push(s.nico);
    if (s.fokus && uniqueFokus.at(-1) !== s.fokus) uniqueFokus.push(s.fokus);
  }
  const stepsSeen = [...new Set(roh.map((s) => s.step).filter(Boolean))];
  const artSeen = [...new Set(roh.map((s) => s.feldart).filter(Boolean))];
  const zielSeen = [...new Set(roh.map((s) => s.ziel).filter(Boolean))];
  const turnSeen = roh.some((s) => /Nico ist dran/.test(s.turn)) && roh.some((s) => /Lukas ist dran/.test(s.turn));
  check(
    "Figur läuft Feld für Feld: 1 → 2 → 3 → 4 → 5, kein Sprung, kein Überspringen",
    uniqueNico.join(",") === "1,2,3,4,5",
    `stationen=${uniqueNico.join(" → ")} (${roh.length} Proben)`,
  );
  check(
    "Kamera folgt der Figur dezent: Fokus wandert mit (1 → 2 → 3 → 4 → 5), ohne Sprung",
    uniqueFokus.slice(0, 5).join(",") === "1,2,3,4,5",
    `fokus=${uniqueFokus.join(" → ")}`,
  );
  check(
    "TV zeigt während des Laufs Würfel, Lauf, Zielfeld und Feldart",
    roh.some((s) => s.die === "4") &&
      stepsSeen.includes("laufen") &&
      stepsSeen.includes("feld") &&
      zielSeen.includes("5") &&
      artSeen.includes("Doppel") &&
      turnSeen,
    JSON.stringify({ stepsSeen, artSeen, zielSeen, turnSeen }),
  );

  const after = await boardInfo(tv);
  check(
    "TV: danach ist Lukas dran, Figuren stehen auf 5 und 1, Würfel wieder leer",
    /Lukas ist dran/.test(after?.turn ?? "") &&
      after?.die === "" &&
      after?.figuren?.find((f) => f.name === "Nico")?.position === "5" &&
      after?.figuren?.find((f) => f.name === "Lukas")?.position === "1" &&
      after?.figuren?.find((f) => f.name === "Lukas")?.aktiv === "true",
    JSON.stringify(after),
  );
  // ===== 6. Handys wechseln: Lukas hat den Knopf, Nico wartet ================
  await phoneLukas.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 10000 });
  await phoneNico.locator("[data-act-wurf-wait]").waitFor({ state: "visible", timeout: 10000 });
  check(
    "Handy Lukas: Würfelknopf da; Handy Nico: kein Knopf, „Wartet“",
    (await phoneLukas.locator("[data-act-wurf]").count()) === 1 &&
      (await phoneNico.locator("[data-act-wurf]").count()) === 0 &&
      /Wartet/i.test(await phoneNico.locator("[data-act-wurf-wait]").innerText()) &&
      /Du bist dran/.test(await phoneLukas.locator(".act-hand__title").innerText()),
    `lukas=${await phoneLukas.locator(".act-hand__title").innerText()} nico=${await phoneNico.locator(".act-hand__title").innerText()}`,
  );
  const handAfterNico = await phoneNico.evaluate(HAND_MEASURE);
  const handAfterLukas = await phoneLukas.evaluate(HAND_MEASURE);
  check(
    "Handy 390×844: beide Zustände lesbar, Ziele ≥ 44 px, keine fremden Farben",
    handAfterNico.minFont >= 16 && handAfterNico.badColors.length === 0 && handAfterNico.lowContrast.length === 0 && handAfterNico.smallTargets.length === 0 &&
      handAfterLukas.minFont >= 16 && handAfterLukas.badColors.length === 0 && handAfterLukas.lowContrast.length === 0 && handAfterLukas.smallTargets.length === 0,
    JSON.stringify({ nico: handAfterNico, lukas: handAfterLukas }),
  );
  await phoneNico.screenshot({ path: path.join(OUT, "06-handy-nico-wartet-390x844.png") });
  await phoneLukas.screenshot({ path: path.join(OUT, "07-handy-lukas-dran-390x844.png") });
  await tv.waitForTimeout(250);
  await tv.screenshot({ path: path.join(OUT, "08-tv-lukas-dran-1920x1080.png") });
  checkTv("tv-1920-brettrunde", await tv.evaluate(TV_MEASURE), after);

  // ===== 7. Server bleibt maßgeblich: Nico darf nicht für Lukas würfeln =====
  const fremderWurf = await phoneNico.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/action`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "wurf" }),
    });
    return { status: res.status, body: await res.json().catch(() => ({})) };
  }, code);
  const stateNachFremd = await tv.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" });
    return res.ok ? res.json() : null;
  }, code);
  const lukasId = stateNachFremd?.players?.find((p) => p.name === "Lukas")?.id;
  check(
    "Nur die Person am Zug darf würfeln: Nicos Versuch wird abgelehnt, Lukas bleibt dran",
    fremderWurf.status === 409 &&
      /nicht dran/i.test(String(fremderWurf.body?.error ?? "")) &&
      stateNachFremd?.turnPlayerId === lukasId &&
      stateNachFremd?.step === "wurf" &&
      stateNachFremd?.die === null,
    JSON.stringify({ status: fremderWurf.status, error: fremderWurf.body?.error, turn: stateNachFremd?.turnPlayerId }),
  );

  // ===== 8. 2D-Rückfall ohne WebGL: Lukas würfelt, Figur läuft auch dort =====
  fallbackCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: "de-DE" });
  await fallbackCtx.addCookies([{ name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  fallbackCtx.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // @ts-ignore
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (/webgl/i.test(String(type))) return null;
      return original.call(this, type, ...args);
    };
  });
  const fb = await fallbackCtx.newPage();
  fb.setDefaultTimeout(30000);
  fb.on("pageerror", (error) => pageErrors.push(`fallback: ${String(error).slice(0, 180)}`));
  await fb.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await fb.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 20000 });
  await fb.waitForSelector("[data-act-brett-board]", { timeout: 15000 });
  await fb.waitForSelector('[data-act-brett-ansicht="2d"]', { timeout: 10000 });
  await fb.waitForSelector('[data-act-brett-holz="2d"]', { timeout: 10000 });
  const fbBefore = await boardInfo(fb);
  check(
    "Ohne WebGL: dasselbe Brett als 2D-Rückfall mit beiden Figuren",
    fbBefore?.ansicht === "2d" &&
      fbBefore?.canvas === 0 &&
      fbBefore?.holz2d === 1 &&
      fbBefore?.figuren?.length === 2 &&
      fbBefore?.figuren?.find((f) => f.name === "Nico")?.position === "5" &&
      fbBefore?.figuren?.find((f) => f.name === "Lukas")?.position === "1",
    JSON.stringify(fbBefore),
  );
  await fb.screenshot({ path: path.join(OUT, "10-tv-2d-rueckfall-lukas-dran-1280x720.png") });
  await fb.evaluate(START_SAMPLER);
  await phoneLukas.locator("[data-act-wurf]").click();
  await fb.waitForSelector("[data-act-tv-step='feld']", { timeout: 12000 });
  const fbLanding = await boardInfo(fb);
  await fb.screenshot({ path: path.join(OUT, "11-tv-2d-rueckfall-landung-1280x720.png") });
  check(
    "2D-Rückfall: Lukas würfelt 4, Figur läuft vier Felder auf Feld 5, Zielfeld markiert",
    fbLanding?.die === "4" &&
      fbLanding?.ziel === "5" &&
      fbLanding?.feldart === "Doppel" &&
      fbLanding?.figuren?.find((f) => f.name === "Lukas")?.position === "5" &&
      fbLanding?.ansicht === "2d",
    JSON.stringify({ die: fbLanding?.die, ziel: fbLanding?.ziel, feldart: fbLanding?.feldart, figuren: fbLanding?.figuren }),
  );
  await fb.waitForSelector("[data-act-tv-step='karte']", { timeout: 12000 });
  await phoneLukas.locator("[data-act-fertig]").waitFor({ state: "visible", timeout: 10000 });
  await phoneLukas.locator("[data-act-fertig]").click();
  await fb.waitForSelector("[data-act-tv-step='wertung']", { timeout: 10000 });
  await fb.locator("[data-act-tv-answer='weiter']").click();
  await fb.waitForFunction(
    () => {
      const turn = document.querySelector("[data-act-tv-turn]")?.textContent ?? "";
      const step = document.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step");
      return /Nico ist dran/.test(turn) && step === "wurf";
    },
    null,
    { timeout: 12000 },
  );
  const fbSamples = await fb.evaluate(() => {
    window.__b4observer?.disconnect();
    return window.__b4samples;
  });
  const fbUniqueLukas = [];
  for (const s of fbSamples) {
    if (s.lukas && fbUniqueLukas.at(-1) !== s.lukas) fbUniqueLukas.push(s.lukas);
  }
  check(
    "2D-Rückfall: Lukas läuft Feld für Feld 1 → 2 → 3 → 4 → 5, danach ist Nico wieder dran",
    fbUniqueLukas.join(",") === "1,2,3,4,5" &&
      (await boardInfo(fb))?.figuren?.find((f) => f.name === "Lukas")?.position === "5",
    `stationen=${fbUniqueLukas.join(" → ")}`,
  );
  await fb.waitForTimeout(200);
  const fbAfter = await boardInfo(fb);
  const fbMeasure = await fb.evaluate(TV_MEASURE);
  checkTv("tv-1280-brettrunde-2d", fbMeasure, fbAfter);
  await phoneNico.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 10000 });
  check(
    "Reihenfolge: nach Nico und Lukas ist in Runde 2 wieder Nico dran (Handy-Knopf da)",
    (await phoneNico.locator("[data-act-wurf]").count()) === 1 &&
      /Du bist dran/.test(await phoneNico.locator(".act-hand__title").innerText()) &&
      (await phoneLukas.locator("[data-act-wurf]").count()) === 0,
    `nico=${await phoneNico.locator(".act-hand__title").innerText()} lukas=${await phoneLukas.locator(".act-hand__title").innerText()}`,
  );

  // ===== 9. 1280×720: dieselbe Szene in einer eigenen Runde ================
  tv1280Ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: "de-DE" });
  await tv1280Ctx.addCookies([{ name: "hausboard_tv", value: tvTokenB, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  phone3Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });
  phone4Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });
  const tv1280 = await tv1280Ctx.newPage();
  const p3 = await phone3Ctx.newPage();
  const p4 = await phone4Ctx.newPage();
  for (const [name, page] of [["tv1280", tv1280], ["nico1280", p3], ["lukas1280", p4]]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 180)}`));
  }
  await tv1280.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv1280.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv1280.keyboard.press("Enter");
  await tv1280.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  const codeB = (await tv1280.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
  await joinPhone(p3, codeB, "Nico");
  await pick(p3, "feder", "messing");
  await joinPhone(p4, codeB, "Lukas");
  await pick(p4, "laterne", "moos");
  await tv1280.waitForFunction(
    (c) => {
      const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
      return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
    },
    codeB,
    { timeout: 15000 },
  );
  await tv1280.locator("[data-act-lobby-start]").click();
  await tv1280.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
  await tv1280.waitForSelector("[data-act-brett-board]", { timeout: 15000 });
  await tv1280.waitForFunction(
    () => document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-drawcalls"),
    null,
    { timeout: 15000 },
  );
  await tv1280.waitForTimeout(350);
  const startB = await boardInfo(tv1280);
  check(
    "TV 1280×720: Brettrunde startet mit 3D und beiden Figuren auf Feld 1",
    startB?.phase === "spiel" && startB?.ansicht === "3d" && startB?.canvas === 1 &&
      Number(startB?.drawCalls) > 0 && startB?.figuren?.length === 2 &&
      /Nico ist dran/.test(startB?.turn ?? ""),
    JSON.stringify({ ansicht: startB?.ansicht, drawCalls: startB?.drawCalls, figuren: startB?.figuren?.length }),
  );
  await tv1280.screenshot({ path: path.join(OUT, "12-tv-vor-dem-wurf-1280x720.png") });
  await p3.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 10000 });
  await tv1280.bringToFront();
  await tv1280.evaluate(START_SAMPLER);
  await p3.locator("[data-act-wurf]").click();
  await tv1280.waitForSelector("[data-act-tv-step='feld']", { timeout: 12000 });
  const landB = await boardInfo(tv1280);
  await tv1280.screenshot({ path: path.join(OUT, "13-tv-landung-4-felder-1280x720.png") });
  await tv1280.waitForSelector("[data-act-tv-step='karte']", { timeout: 12000 });
  await p3.locator("[data-act-fertig]").waitFor({ state: "visible", timeout: 10000 });
  await p3.locator("[data-act-fertig]").click();
  await tv1280.waitForSelector("[data-act-tv-step='wertung']", { timeout: 10000 });
  await tv1280.locator("[data-act-tv-answer='weiter']").click();
  await tv1280.waitForFunction(
    () => {
      const turn = document.querySelector("[data-act-tv-turn]")?.textContent ?? "";
      const step = document.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step");
      return /Lukas ist dran/.test(turn) && step === "wurf";
    },
    null,
    { timeout: 12000 },
  );
  const samplesB = await tv1280.evaluate(() => {
    window.__b4observer?.disconnect();
    return { start: window.__b4start, list: window.__b4samples };
  });
  const nicoB = [];
  const fokusB = [];
  for (const s of samplesB.list) {
    if (s.nico && nicoB.at(-1) !== s.nico) nicoB.push(s.nico);
    if (s.fokus && fokusB.at(-1) !== s.fokus) fokusB.push(s.fokus);
  }
  const afterB = await boardInfo(tv1280);
  check(
    "1280×720: Nico würfelt 4, Figur läuft 1 → 2 → 3 → 4 → 5, Zielfeld markiert, danach Lukas dran",
    nicoB.join(",") === "1,2,3,4,5" &&
      fokusB.slice(0, 5).join(",") === "1,2,3,4,5" &&
      landB?.die === "4" &&
      landB?.step === "feld" &&
      landB?.ziel === "5" &&
      landB?.feldart === "Doppel" &&
      /Lukas ist dran/.test(afterB?.turn ?? "") &&
      afterB?.figuren?.find((f) => f.name === "Nico")?.position === "5" &&
      afterB?.figuren?.find((f) => f.name === "Lukas")?.position === "1" &&
      afterB?.figuren?.find((f) => f.name === "Lukas")?.aktiv === "true",
    JSON.stringify({
      stationen: nicoB.join(" → "),
      fokus: fokusB.join(" → "),
      landung: { die: landB?.die, step: landB?.step, ziel: landB?.ziel, feldart: landB?.feldart },
      danach: afterB?.turn,
    }),
  );
  await tv1280.waitForTimeout(250);
  await tv1280.screenshot({ path: path.join(OUT, "14-tv-lukas-dran-1280x720.png") });
  checkTv("tv-1280-brettrunde", await tv1280.evaluate(TV_MEASURE), afterB);

  // ===== 10. Reduced motion: ruhige 2D-Ansicht, keine Übergänge =============
  rmCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
    locale: "de-DE",
  });
  await rmCtx.addCookies([{ name: "hausboard_tv", value: tvTokenB, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  const rm = await rmCtx.newPage();
  rm.setDefaultTimeout(30000);
  rm.on("pageerror", (error) => pageErrors.push(`reduziert: ${String(error).slice(0, 180)}`));
  await rm.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await rm.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 20000 });
  await rm.waitForSelector('[data-act-brett-ansicht="2d"]', { timeout: 10000 });
  const rmInfo = await boardInfo(rm);
  const rmTransition = await rm
    .locator(".act-brett__boardfigur")
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration)
    .catch(() => "fehlt");
  const rmHolzTransform = await rm
    .locator('[data-act-brett-holz="2d"]')
    .evaluate((el) => getComputedStyle(el).transform)
    .catch(() => "fehlt");
  measurements.reduziert = {
    ansicht: rmInfo?.ansicht,
    reduziert: rmInfo?.reduziert,
    transition: String(rmTransition),
    holz: String(rmHolzTransform),
  };
  check(
    "reduced motion: ruhige 2D-Ansicht, Figur springt ohne Übergang, Kamera steht still",
    rmInfo?.reduziert === "true" &&
      rmInfo?.ansicht === "2d" &&
      /^0s/.test(String(rmTransition)) &&
      String(rmHolzTransform) === "none",
    JSON.stringify(measurements.reduziert),
  );

  // ===== 11. CSS und Seitenfehler ===========================================
  for (const file of [
    path.join("components", "activity", "brett", "activity-brett.css"),
    path.join("components", "activity", "tv-activity.css"),
    path.join("app", "activity", "activity.css"),
    path.join("components", "activity", "activity-menu.css"),
  ]) {
    const css = readFileSync(path.join(process.cwd(), file), "utf8");
    check(`CSS ${path.basename(file)}: kein :has()`, !/:has\(/.test(css));
    check(`CSS ${path.basename(file)}: keine Emojis`, !/\p{Extended_Pictographic}/u.test(css));
  }
  check("Keine Seitenfehler", pageErrors.length === 0, pageErrors.slice(0, 4).join(" | "));
} catch (error) {
  check("Ablauf", false, String(error?.stack ?? error).slice(0, 1500));
} finally {
  for (const ctx of [tv1920Ctx, tv1280Ctx, fallbackCtx, rmCtx, phone1Ctx, phone2Ctx, phone3Ctx, phone4Ctx]) {
    await ctx?.close().catch(() => undefined);
  }
  await browser.close().catch(() => undefined);
  await prisma.session
    .deleteMany({ where: { deviceName: { startsWith: "Activity-Baustein4-Prüfung" } } })
    .catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
}

const report = {
  generatedAt: new Date().toISOString(),
  base: BASE,
  ok: failed === 0,
  measurements,
  results,
};
writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(`\n${results.length - failed} von ${results.length} Prüfungen grün.`);
if (failed > 0) process.exit(1);
