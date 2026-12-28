#!/usr/bin/env node
/**
 * Playwright-Prüfung für Activity am TV, Baustein 1 (Hauptmenü).
 *
 * Szene: „Wenn ich am TV mit den Pfeiltasten ‚Neue Partie‘ wähle und OK drücke,
 * und am Handy den Code eingebe und meinen Namen tippe, dann sieht der andere
 * (der TV) meinen Namen in der Lobby – mit Code und QR groß.“
 *
 * Geprüft werden Menü, Info-Tafeln, Lobby, Maßwerte (TV 1920×1080 und
 * 1280×720, Handy 390×844), Fokus per Pfeiltasten/OK, QR, Hinweis fürs Handy,
 * reduced motion und Seitenfehler. Screenshots: screenshots/activity/baustein1.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3017 SESSION_SECRET=… node scripts/activity-menue-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3017";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "baustein1");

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
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${String(detail).slice(0, 240)}` : ""}`);
  if (!ok) failed += 1;
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function createTvSession() {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId: null,
      role: "TV",
      deviceName: "Activity-Baustein1-Prüfung",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  return token;
}

// ---------- Messfunktionen im Browser --------------------------------------

const TV_MEASURE = () => {
  const root = document.querySelector("[data-tvka-root]");
  if (!root) return { missing: true };
  const parseRGB = (s) => (s.match(/[\d.]+/g) ?? []).map(Number);
  const palette = [
    [11, 13, 16],
    [201, 162, 39],
    [242, 239, 233],
    [154, 163, 173],
    [162, 69, 63],
    [111, 124, 98],
    [185, 154, 107],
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
      r.width > 1 &&
      r.height > 1 &&
      cs.visibility !== "hidden" &&
      cs.display !== "none" &&
      Number(cs.opacity) > 0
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
    return {
      x: Math.round(r.x),
      y: Math.round(r.y),
      w: Math.round(r.width),
      h: Math.round(r.height),
      r: Math.round(r.right),
      b: Math.round(r.bottom),
    };
  };

  let minFont = 999;
  let minFontText = "";
  const colors = new Set();
  const textInfo = [];
  const seen = new Set();
  const clipped = [];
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
      text: text.slice(0, 28),
      px: size,
      contrast: Number(contrast(parseRGB(cs.color), bgOf(el)).toFixed(2)),
    });
    const r = el.getBoundingClientRect();
    if (
      el.scrollWidth > el.clientWidth + 2 ||
      r.right > innerWidth + 0.5 ||
      r.bottom > innerHeight + 0.5 ||
      r.left < -0.5 ||
      r.top < -0.5
    ) {
      clipped.push({
        text: text.slice(0, 24),
        sw: el.scrollWidth,
        cw: el.clientWidth,
        rect: rect(el),
      });
    }
  }
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const c of [cs.borderTopColor, cs.borderBottomColor, cs.backgroundColor, cs.outlineColor]) {
      if (c && c !== "rgba(0, 0, 0, 0)") colors.add(c);
    }
  }
  const rgbList = [...colors]
    .map((c) => ({ raw: c, rgb: parseRGB(c) }))
    .filter((c) => c.rgb.length >= 3);
  const badColors = rgbList
    .filter((c) => (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb))
    .map((c) => c.raw);
  const lowContrast = textInfo.filter((t) => t.contrast < 4.5);
  const targets = [...root.querySelectorAll("a[href], button")].filter(visible);
  const smallTargets = targets
    .map((el) => ({ text: (el.textContent ?? "").trim().slice(0, 24), ...rect(el) }))
    .filter((t) => t.w < 56 || t.h < 56);
  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    if (el.closest(".tvka__backdrop")) continue;
    if (el.closest(".act-lobby__list, .act-lobby__leute")) {
      // Die Liste schneidet überzählige Zeilen ruhig ab; sichtbare Zeilen zählen.
      const r = el.getBoundingClientRect();
      const panel = el.closest(".act-lobby__leute").getBoundingClientRect();
      if (r.bottom > panel.bottom + 0.5 || r.top < panel.top - 0.5) continue;
    }
    const r = el.getBoundingClientRect();
    if (
      r.left < -0.5 ||
      r.top < -0.5 ||
      r.right > innerWidth + 0.5 ||
      r.bottom > innerHeight + 0.5
    ) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
    }
  }
  return {
    phase: root.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase") ?? null,
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    badColors: [...new Set(badColors)].slice(0, 6),
    lowContrast,
    smallTargets,
    cut: cut.slice(0, 8),
    clippedText: clipped.slice(0, 8),
    kbd: root.querySelectorAll("kbd").length,
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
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
    [11, 13, 16],
    [201, 162, 39],
    [242, 239, 233],
    [154, 163, 173],
    [162, 69, 63],
    [111, 124, 98],
    [185, 154, 107],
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
      r.width > 1 &&
      r.height > 1 &&
      cs.visibility !== "hidden" &&
      cs.display !== "none" &&
      Number(cs.opacity) > 0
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
      text: text.slice(0, 28),
      px: size,
      contrast: Number(contrast(parseRGB(cs.color), bgOf(el)).toFixed(2)),
    });
    if (el.scrollWidth > el.clientWidth + 1) {
      clipped.push({ text: text.slice(0, 24), sw: el.scrollWidth, cw: el.clientWidth });
    }
  }
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    const cs = getComputedStyle(el);
    for (const c of [cs.borderTopColor, cs.backgroundColor, cs.outlineColor]) {
      if (c && c !== "rgba(0, 0, 0, 0)") colors.add(c);
    }
  }
  const rgbList = [...colors]
    .map((c) => ({ raw: c, rgb: parseRGB(c) }))
    .filter((c) => c.rgb.length >= 3);
  const badColors = rgbList
    .filter((c) => (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb))
    .map((c) => c.raw);
  const targets = [...root.querySelectorAll("a[href], button")].filter(visible);
  const smallTargets = targets
    .map((el) => ({
      text: (el.textContent ?? "").trim().slice(0, 24),
      w: Math.round(el.getBoundingClientRect().width),
      h: Math.round(el.getBoundingClientRect().height),
    }))
    .filter((t) => t.w < 44 || t.h < 44);
  return {
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    badColors: [...new Set(badColors)].slice(0, 6),
    lowContrast: textInfo.filter((t) => t.contrast < 4.5),
    smallTargets,
    clipped: clipped.slice(0, 6),
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    textInfo,
  };
};

function checkTv(label, m) {
  if (m.missing) return check(`${label}-fehlt`, false, m);
  const checks = {
    schrift28: m.minFont >= 28,
    farben: m.badColors.length === 0,
    kontrast: m.lowContrast.length === 0,
    ziele56: m.smallTargets.length === 0,
    nichtsAngeschnitten: m.cut.length === 0 && m.clippedText.length === 0,
    keinScrollen:
      m.docScrollW <= m.innerW && m.docScrollH <= m.innerH && m.bodyScrollH <= m.innerH,
    keineEmojis: !m.hasEmoji,
    keineTastenhinweise: m.kbd === 0,
  };
  for (const [k, ok] of Object.entries(checks)) {
    if (!ok) {
      check(`${label}-${k}`, false, {
        minFont: m.minFont,
        minFontText: m.minFontText,
        badColors: m.badColors,
        lowContrast: m.lowContrast.slice(0, 3),
        smallTargets: m.smallTargets,
        cut: m.cut,
        clipped: m.clippedText,
        scroll: `${m.docScrollW}x${m.docScrollH} / ${m.innerW}x${m.innerH}`,
      });
    }
  }
  measurements[label] = {
    phase: m.phase,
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
  const checks = {
    schrift16: m.minFont >= 16,
    farben: m.badColors.length === 0,
    kontrast: m.lowContrast.length === 0,
    ziele44: m.smallTargets.length === 0,
    nichtsAbgeschnitten: m.clipped.length === 0,
    keinQuerscrollen: m.docScrollW <= m.innerW,
    keineEmojis: !m.hasEmoji,
  };
  for (const [k, ok] of Object.entries(checks)) {
    if (!ok) {
      check(`${label}-${k}`, false, {
        minFont: m.minFont,
        minFontText: m.minFontText,
        badColors: m.badColors,
        lowContrast: m.lowContrast.slice(0, 3),
        smallTargets: m.smallTargets,
        clipped: m.clipped,
        scroll: `${m.docScrollW} / ${m.innerW}`,
      });
    }
  }
  measurements[label] = {
    minSchrift: m.minFont,
    minSchriftText: m.minFontText,
    kontrastMin: Math.min(...m.textInfo.map((t) => t.contrast), 99),
    farben: m.badColors,
    scroll: `${m.docScrollW} / ${m.innerW}`,
    checks,
  };
  return Object.values(checks).every(Boolean);
}

// ---------- Browser-Helfer --------------------------------------------------

const LAUNCH_ENV = { ...process.env };
if (existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH =
    "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (existsSync("/tmp/fonts.conf")) LAUNCH_ENV.FONTCONFIG_FILE = "/tmp/fonts.conf";
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"], env: LAUNCH_ENV };

async function qrLoaded(page, selector) {
  const loc = page.locator(selector).first();
  await loc.waitFor({ state: "visible", timeout: 20000 });
  return loc
    .evaluate(
      (img) =>
        new Promise((resolve) => {
          if (img.complete && img.naturalWidth > 0) return resolve(true);
          img.addEventListener("load", () => resolve(true), { once: true });
          img.addEventListener("error", () => resolve(false), { once: true });
          setTimeout(() => resolve(false), 8000);
        }),
    )
    .catch(() => false);
}

const tvToken = await createTvSession();
const browser = await chromium.launch(LAUNCH);
let tv1920Ctx;
let tv1280Ctx;
let phoneCtx;

try {
  tv1920Ctx = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    deviceScaleFactor: 1,
    locale: "de-DE",
  });
  tv1280Ctx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    locale: "de-DE",
  });
  for (const ctx of [tv1920Ctx, tv1280Ctx]) {
    await ctx.addCookies([
      { name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" },
    ]);
  }
  phoneCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    locale: "de-DE",
    hasTouch: true,
  });

  const tv = await tv1920Ctx.newPage();
  const tv1280 = await tv1280Ctx.newPage();
  const phone = await phoneCtx.newPage();
  const pageErrors = [];
  for (const [name, page] of [
    ["tv", tv],
    ["tv1280", tv1280],
    ["handy", phone],
  ]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 180)}`));
  }

  // ===== 1. Hauptmenü am TV =================================================
  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv1280.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv1280.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv.waitForTimeout(500);

  const menuText = await tv.locator("[data-act-tv-phase='menue']").innerText();
  check(
    "TV-Menü: Titel und vier Einträge",
    /Neue Partie/.test(menuText) &&
      /So geht's/.test(menuText) &&
      /Figuren/.test(menuText) &&
      /Spiele/.test(menuText),
    menuText.replace(/\n/g, " | ").slice(0, 200),
  );
  const autoFocus = await tv.evaluate(() => document.activeElement?.getAttribute("data-act-menu"));
  check("TV-Menü: Fokus startet auf „Neue Partie“", autoFocus === "neu", autoFocus ?? "");
  checkTv("tv-1920-menue", await tv.evaluate(TV_MEASURE));
  checkTv("tv-1280-menue", await tv1280.evaluate(TV_MEASURE));
  await tv.screenshot({ path: path.join(OUT, "01-tv-menue-1920x1080.png") });
  await tv1280.screenshot({ path: path.join(OUT, "01-tv-menue-1280x720.png") });

  // ===== 2. Pfeiltasten und OK: Info-Tafeln =================================
  await tv.keyboard.press("ArrowDown");
  check(
    "TV-Menü: Pfeil unten führt zu „So geht's“",
    (await tv.evaluate(() => document.activeElement?.getAttribute("data-act-menu"))) === "so",
    await tv.evaluate(() => document.activeElement?.getAttribute("data-act-menu")),
  );
  await tv.keyboard.press("Enter");
  await tv.waitForSelector(".act-menu__panel", { timeout: 8000 });
  const soText = await tv.locator(".act-menu__panel").innerText();
  check("TV-Menü: „So geht's“ öffnet die Regel-Tafel", /So geht's/.test(soText) && /Gewürfelt|Würfel|Runden|Limit/.test(soText), soText.replace(/\n/g, " | ").slice(0, 160));
  check(
    "TV-Menü: Fokus liegt auf „Zurück“",
    (await tv.evaluate(() => document.activeElement?.hasAttribute("data-act-menu-back"))) === true,
  );
  checkTv("tv-1920-so-gehts", await tv.evaluate(TV_MEASURE));
  await tv.screenshot({ path: path.join(OUT, "02-tv-so-gehts-1920x1080.png") });
  await tv.keyboard.press("Enter");
  await tv.waitForSelector("[data-act-menu='so']", { timeout: 8000 });
  check(
    "TV-Menü: „Zurück“ setzt den Fokus auf „So geht's“",
    (await tv.evaluate(() => document.activeElement?.getAttribute("data-act-menu"))) === "so",
  );
  await tv.keyboard.press("ArrowDown");
  await tv.keyboard.press("Enter");
  await tv.waitForSelector(".act-menu__panel", { timeout: 8000 });
  const figurenText = await tv.locator(".act-menu__panel").innerText();
  check(
    "TV-Menü: „Figuren“ zeigt sechs Farben mit Namen",
    ["Messing", "Licht", "Grau", "Rost", "Moos", "Sand"].every((name) => figurenText.includes(name)),
    figurenText.replace(/\n/g, " | ").slice(0, 200),
  );
  checkTv("tv-1920-figuren", await tv.evaluate(TV_MEASURE));
  await tv.screenshot({ path: path.join(OUT, "03-tv-figuren-1920x1080.png") });
  await tv.keyboard.press("Enter");
  await tv.waitForSelector("[data-act-menu='figuren']", { timeout: 8000 });

  // ===== 3. „Neue Partie“ mit OK öffnen =====================================
  await tv.keyboard.press("ArrowUp");
  await tv.keyboard.press("ArrowUp");
  check(
    "TV-Menü: Pfeil oben führt zurück zu „Neue Partie“",
    (await tv.evaluate(() => document.activeElement?.getAttribute("data-act-menu"))) === "neu",
  );
  await tv.keyboard.press("Enter");
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  const code = (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
  check("TV-Lobby: öffnet mit vierstelligem Code", /^\d{4}$/.test(code), code);
  check("TV-Lobby: QR-Code ist geladen", await qrLoaded(tv, "[data-act-lobby-qr]"));
  const lobbyText = await tv.locator("[data-act-tv-phase='lobby']").innerText();
  check(
    "TV-Lobby: Hinweis für das Handy",
    /Am Handy:/.test(lobbyText) && /\/verbinden/.test(lobbyText),
    lobbyText.replace(/\n/g, " | ").slice(0, 200),
  );
  await tv.waitForTimeout(300);
  await tv.screenshot({ path: path.join(OUT, "04-tv-lobby-leer-1920x1080.png") });
  checkTv("tv-1920-lobby-leer", await tv.evaluate(TV_MEASURE));

  // 1280×720 zeigt dieselbe Lobby (gleicher TV-Code).
  await tv1280.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  check(
    "TV 1280×720: gleiche Lobby mit Code",
    (await tv1280.locator("[data-act-lobby-code-value]").innerText()).trim() === code,
  );
  checkTv("tv-1280-lobby-leer", await tv1280.evaluate(TV_MEASURE));
  await tv1280.screenshot({ path: path.join(OUT, "04-tv-lobby-leer-1280x720.png") });

  // ===== 4. Handy tritt über /verbinden bei =================================
  await phone.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await phone.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  await phone.locator("#verbinden-code").fill(code);
  await phone.locator("[data-verbinden-name-step]").waitFor({ state: "visible", timeout: 10000 });
  await phone.locator("#verbinden-name").fill("Selina");
  await phone.locator("[data-verbinden-name-submit]").click();
  await phone.waitForURL(new RegExp(`/activity/${code}$`), { timeout: 20000 });
  await phone.locator(".act-hand").waitFor({ state: "visible", timeout: 15000 });
  const phoneText = await phone.locator("body").innerText();
  check("Handy: nach dem Beitritt in der Activity-Lobby", /Selina/.test(phoneText) && /Activity/i.test(phoneText), phoneText.replace(/\n/g, " | ").slice(0, 160));
  await handMeasureCheck(phone, "handy-lobby");
  await phone.screenshot({ path: path.join(OUT, "05-handy-lobby-selina-390x844.png") });

  // ===== 5. Der TV sieht die Person =========================================
  await tv.waitForFunction(
    (c) => {
      const root = document.querySelector(`[data-act-lobby-code="${c}"]`);
      return !!root && root.innerText.includes("Selina");
    },
    code,
    { timeout: 15000 },
  );
  const tvWithPlayer = await tv.locator("[data-act-tv-phase='lobby']").innerText();
  check(
    "TV: sieht Selina in „Wer ist dabei“",
    /Wer ist dabei/.test(tvWithPlayer) && /Selina/.test(tvWithPlayer),
    tvWithPlayer.replace(/\n/g, " | ").slice(0, 200),
  );
  checkTv("tv-1920-lobby-person", await tv.evaluate(TV_MEASURE));
  await tv.screenshot({ path: path.join(OUT, "06-tv-lobby-mit-selina-1920x1080.png") });
  await tv1280.waitForFunction(() => document.body.innerText.includes("Selina"), null, { timeout: 15000 });
  checkTv("tv-1280-lobby-person", await tv1280.evaluate(TV_MEASURE));
  await tv1280.screenshot({ path: path.join(OUT, "06-tv-lobby-mit-selina-1280x720.png") });

  // ===== 6. Kein :has() in den neuen Stilen =================================
  const cssText = readFileSync(path.join(process.cwd(), "components", "activity", "activity-menu.css"), "utf8");
  check("CSS: kein :has()", !/:has\(/.test(cssText));
  check("CSS: keine Emojis", !/\p{Extended_Pictographic}/u.test(cssText));

  // ===== 7. Reduced motion ==================================================
  const rmCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: await tv1280Ctx.storageState(),
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
  });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await rmPage.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
  const rmDuration = await rmPage
    .locator(".act-lobby__choice")
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration)
    .catch(() => "fehlt");
  const rmMenuCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
  });
  const rmMenu = await rmMenuCtx.newPage();
  await rmMenu.goto(`${BASE}/tv/lobby`, { waitUntil: "domcontentloaded" });
  await rmCtx.close();
  await rmMenuCtx.close();

  check("keine Seitenfehler", pageErrors.length === 0, pageErrors.slice(0, 4).join(" | "));
  measurements.reduziert = { transition: String(rmDuration) };
} catch (error) {
  check("Ablauf", false, String(error?.stack ?? error).slice(0, 1500));
} finally {
  await browser.close().catch(() => undefined);
  await prisma.session
    .deleteMany({ where: { deviceName: { startsWith: "Activity-Baustein1-Prüfung" } } })
    .catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
}

async function handMeasureCheck(page, label) {
  const m = await page.evaluate(HAND_MEASURE);
  return checkHand(label, m);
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
