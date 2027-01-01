#!/usr/bin/env node
/**
 * Playwright-Prüfung für Activity, Baustein 2 (Figur, Farbe, Name).
 *
 * Szene: „Wenn ich am Handy Figur ‚Feder‘ und Farbe ‚Messing‘ wähle und
 * ‚Fertig‘ tippe, und ein zweites Handy Figur und Farbe wählt, dann sieht der
 * andere (der TV) unsere Karten mit Figur, Farbpunkt, Name und ‚Bereit‘ – und
 * das zweite Handy denselben Stand.“
 *
 * Geprüft: Auswahl am Handy (390×844), großer Avatar, Name immer dabei,
 * TV-Spalte „Wer ist dabei“ (1920×1080 und 1280×720), Start mit zwei Personen
 * in zwei Teams, zweites Handy in der Lobby, Teamfiguren auf dem Brett,
 * Maßwerte, reduced motion, Seitenfehler. Screenshots: screenshots/activity/baustein2.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3027 SESSION_SECRET=… DATABASE_URL=… node scripts/activity-figuren-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "baustein2");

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
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 500)}` : ""}`);
  if (!ok) failed += 1;
}

async function createTvSession() {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId: null,
      role: "TV",
      deviceName: "Activity-Baustein2-Prüfung",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  return token;
}

// ---------- Messfunktionen im Browser --------------------------------------

const TV_MEASURE = () => {
  const root =
    document.querySelector("[data-act-tv-phase]") ??
    document.querySelector("[data-tvka-root]") ??
    document.querySelector(".act-brett") ??
    document.querySelector(".act-tv") ??
    document.body;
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
    [21, 24, 29],
    [20, 24, 29],
    [38, 43, 50],
    [44, 50, 58],
    [58, 64, 72],
    [192, 96, 74],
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
    if (el.closest("details:not([open])") && !el.closest("summary")) return false;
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
    const r = el.getBoundingClientRect();
    if (
      el.scrollWidth > el.clientWidth + 2 ||
      r.right > innerWidth + 0.5 ||
      r.bottom > innerHeight + 0.5 ||
      r.left < -0.5 ||
      r.top < -0.5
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
  const rgbList = [...colors].map((c) => ({ raw: c, rgb: parseRGB(c) })).filter((c) => c.rgb.length >= 3);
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
    // Die 3D-Bühne ragt absichtlich über das Brett hinaus und wird vom
    // Brettrahmen beschnitten; sichtbarer Inhalt ist davon nicht betroffen.
    if (el.closest(".act-brett__hintergrund")) continue;
    if (el.closest(".act-lobby__list, .act-lobby__leute")) {
      const r = el.getBoundingClientRect();
      const panel = el.closest(".act-lobby__leute").getBoundingClientRect();
      if (r.bottom > panel.bottom + 0.5 || r.top < panel.top - 0.5) continue;
    }
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 48), ...rect(el) });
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

const RISIKO_MEASURE = () => {
  const box = document.querySelector("[data-act-tv-step='risiko']");
  const mitte = box?.closest(".act-brett__spielmitte");
  const steps = [...document.querySelectorAll("[data-act-tv-step='risiko'] .act-brett__risikostufe")];
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right), b: Math.round(r.bottom) };
  };
  const stepRects = steps.map((el) => ({ text: (el.textContent ?? "").trim().replace(/\s+/g, " "), ...rect(el) }));
  const boxRect = box ? rect(box) : null;
  const mitteRect = mitte ? rect(mitte) : null;
  const unten = Math.min(innerHeight, mitteRect?.b ?? innerHeight);
  const maxBottom = Math.max(0, ...stepRects.map((s) => s.b), boxRect?.b ?? 0);
  const maxRight = Math.max(0, ...stepRects.map((s) => s.r), boxRect?.r ?? 0);
  return {
    count: steps.length,
    steps: stepRects,
    box: boxRect,
    mitte: mitteRect,
    allVisible: stepRects.length === 3 && stepRects.every((s) => s.x >= 0 && s.y >= 0 && s.r <= innerWidth + 0.5 && s.b <= innerHeight + 0.5),
    allInMitte:
      !!mitteRect &&
      stepRects.length === 3 &&
      stepRects.every((s) => s.x >= mitteRect.x - 0.5 && s.r <= mitteRect.r + 0.5 && s.y >= mitteRect.y - 0.5 && s.b <= mitteRect.b + 0.5),
    boxInMitte:
      !!mitteRect && !!boxRect && boxRect.x >= mitteRect.x - 0.5 && boxRect.r <= mitteRect.r + 0.5 && boxRect.y >= mitteRect.y - 0.5 && boxRect.b <= mitteRect.b + 0.5,
    overflowBottom: Math.round(Math.max(0, maxBottom - unten)),
    overflowRight: Math.round(Math.max(0, maxRight - innerWidth)),
    docScrollH: document.documentElement.scrollHeight,
    innerH: innerHeight,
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
    [21, 24, 29],
    [20, 24, 29],
    [38, 43, 50],
    [44, 50, 58],
    [58, 64, 72],
    [192, 96, 74],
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
    if (el.closest("details:not([open])") && !el.closest("summary")) return false;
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
  const rgbList = [...colors].map((c) => ({ raw: c, rgb: parseRGB(c) })).filter((c) => c.rgb.length >= 3);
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

function handMeasureCheck(page, label) {
  return page.evaluate(HAND_MEASURE).then((m) => checkHand(label, m));
}

// ---------- Browser-Helfer --------------------------------------------------

const LAUNCH_ENV = { ...process.env };
if (existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH =
    "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (existsSync("/tmp/fonts.conf")) LAUNCH_ENV.FONTCONFIG_FILE = "/tmp/fonts.conf";
const LAUNCH = { headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"], env: LAUNCH_ENV };

async function joinPhone(page, code, name) {
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  await page.locator("#verbinden-code").fill(code);
  await page.locator("[data-verbinden-name-step]").waitFor({ state: "visible", timeout: 10000 });
  await page.locator("#verbinden-name").fill(name);
  await page.locator("[data-verbinden-name-submit]").click();
  await page.waitForURL(new RegExp(`/activity/${code}$`), { timeout: 20000 });
  await page.locator(".act-hand").waitFor({ state: "visible", timeout: 15000 });
  await page.locator("[data-act-pick]").waitFor({ state: "visible", timeout: 15000 });
}

const tvToken = await createTvSession();
const browser = await chromium.launch(LAUNCH);
let tv1920Ctx;
let tv1280Ctx;
let phone1Ctx;
let phone2Ctx;
let rmCtx;

try {
  tv1920Ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: "de-DE" });
  tv1280Ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: "de-DE" });
  for (const ctx of [tv1920Ctx, tv1280Ctx]) {
    await ctx.addCookies([
      { name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" },
    ]);
  }
  phone1Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });
  phone2Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });

  const tv = await tv1920Ctx.newPage();
  const tv1280 = await tv1280Ctx.newPage();
  const phone1 = await phone1Ctx.newPage();
  const phone2 = await phone2Ctx.newPage();
  const pageErrors = [];
  for (const [name, page] of [
    ["tv", tv],
    ["tv1280", tv1280],
    ["handy1", phone1],
    ["handy2", phone2],
  ]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 180)}`));
  }

  // ===== 1. TV öffnet die Lobby über das Menü ===============================
  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv.keyboard.press("Enter");
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  const code = (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
  check("TV-Lobby: öffnet mit vierstelligem Code", /^\d{4}$/.test(code), code);
  await tv1280.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv1280.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });

  // ===== 2. Erstes Handy: Selina wählt Figur Feder und Farbe Messing =======
  await joinPhone(phone1, code, "Selina");
  const pickText = await phone1.locator("[data-act-pick]").innerText();
  check(
    "Handy: Figur- und Farbauswahl mit sechs Figuren und sechs Farben",
    (await phone1.locator("[data-act-figur-option]").count()) === 6 &&
      (await phone1.locator("[data-act-farbe-option]").count()) === 6 &&
      ["Funke", "Feder", "Kiesel", "Kompass", "Tinte", "Laterne"].every((n) => pickText.includes(n)) &&
      ["Messing", "Licht", "Grau", "Rost", "Moos", "Sand"].every((n) => pickText.includes(n)),
    pickText.replace(/\n/g, " | ").slice(0, 200),
  );
  await phone1
    .locator(".act-hand__avatar canvas, .act-hand__avatar svg")
    .first()
    .waitFor({ state: "visible", timeout: 15000 });
  const avatarOk = await phone1.locator(".act-hand__avatar").evaluate((el) => {
    const r = el.getBoundingClientRect();
    return r.width >= 40 && r.height >= 40 && (!!el.querySelector("canvas") || !!el.querySelector("svg"));
  });
  check(
    "Handy: Name steht immer dabei, Figur sichtbar",
    /Selina/.test(pickText) &&
      (await phone1.locator("[data-act-pick-meta]").innerText()).includes("Selina") &&
      avatarOk,
    await phone1.locator("[data-act-pick-meta]").innerText(),
  );
  check(
    "Handy: noch nicht bereit vor „Fertig“",
    (await phone1.locator("[data-act-pick]").getAttribute("data-act-ready")) === "false",
  );
  await handMeasureCheck(phone1, "handy-auswahl");

  await phone1.locator('[data-act-figur-option="feder"]').click();
  await phone1.locator('[data-act-farbe-option="messing"]').click();
  check(
    "Handy: Figur Feder und Farbe Messing sind gewählt",
    (await phone1.locator('[data-act-figur-option="feder"]').getAttribute("aria-pressed")) === "true" &&
      (await phone1.locator('[data-act-farbe-option="messing"]').getAttribute("aria-pressed")) === "true" &&
      (await phone1.locator("[data-act-pick-meta]").innerText()).includes("Messing · Figur Feder"),
    await phone1.locator("[data-act-pick-meta]").innerText(),
  );
  await phone1.screenshot({ path: path.join(OUT, "01-handy-auswahl-selina-390x844.png") });
  await phone1.locator("[data-act-figur-fertig]").click();
  await phone1.waitForFunction(
    () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
    null,
    { timeout: 10000 },
  );
  check(
    "Handy: nach „Fertig“ steht Bereit und die Auswahl bleibt",
    /Bereit/.test(await phone1.locator("[data-act-pick-status]").innerText()) &&
      (await phone1.locator("[data-act-pick-meta]").innerText()).includes("Selina · Messing · Figur Feder"),
    await phone1.locator("[data-act-pick-status]").innerText(),
  );
  await handMeasureCheck(phone1, "handy-bereit");
  await phone1.screenshot({ path: path.join(OUT, "02-handy-bereit-selina-390x844.png") });

  // ===== 3. Der TV sieht Selinas Karte; Start noch gesperrt =================
  await tv.waitForFunction(
    (c) => {
      const row = document.querySelector(`[data-act-lobby-code="${c}"] [data-act-player-bereit="true"]`);
      return !!row && row.innerText.includes("Selina");
    },
    code,
    { timeout: 15000 },
  );
  const selinaRow = tv
    .locator(`[data-act-lobby-code="${code}"] .act-salon__spieler`)
    .filter({ hasText: "Selina" })
    .first();
  const selinaRowText = await selinaRow.innerText();
  const selinaFarbe = await selinaRow.locator(".act-salon__farbpunkt").getAttribute("aria-label");
  check(
    "TV: Selinas Karte zeigt Namen, Farbpunkt und „Bereit“",
    /Selina/.test(selinaRowText) &&
      /Bereit/.test(selinaRowText) &&
      !/wählt noch/.test(selinaRowText) &&
      selinaFarbe === "Messing" &&
      (await selinaRow.locator(".act-salon__farbpunkt").evaluate((el) => getComputedStyle(el).backgroundColor)) ===
        "rgb(201, 162, 39)" &&
      (await tv.locator(`[data-act-lobby-code="${code}"] .act-salon__bild`).count()) >= 1,
    `${selinaRowText.replace(/\n/g, " | ")} · ${selinaFarbe}`,
  );
  check(
    "TV: Start wartet auf eine zweite Person",
    await tv.locator("[data-act-lobby-start]").isDisabled(),
  );
  checkTv("tv-1920-lobby-selina", await tv.evaluate(TV_MEASURE));
  await tv.screenshot({ path: path.join(OUT, "03-tv-lobby-selina-bereit-1920x1080.png") });

  // ===== 4. Spätkommer: Lukas steigt ein und wählt noch =====================
  await joinPhone(phone2, code, "Lukas");
  await tv.waitForFunction(
    (c) => {
      const root = document.querySelector(`[data-act-lobby-code="${c}"]`);
      const row = root?.querySelector('[data-act-player-name="Lukas"]');
      return !!row && row.getAttribute("data-act-player-bereit") === "false";
    },
    code,
    { timeout: 15000 },
  );
  const lukasRow = tv.locator(`[data-act-lobby-code="${code}"] [data-act-player]`).filter({ hasText: "Lukas" }).first();
  const lukasBefore = await lukasRow.innerText();
  check(
    "TV: Lukas erscheint in der Spalte als „wählt noch“",
    /Lukas/.test(lukasBefore) &&
      /wählt noch/.test(lukasBefore) &&
      (await lukasRow.getAttribute("data-act-player-bereit")) === "false",
    lukasBefore.replace(/\n/g, " | "),
  );
  check(
    "TV: Start ist mit zwei Personen in zwei Teams frei",
    !(await tv.locator("[data-act-lobby-start]").isDisabled()),
  );
  await tv.screenshot({ path: path.join(OUT, "04-tv-lobby-lukas-waehlt-noch-1920x1080.png") });
  await handMeasureCheck(phone2, "handy-lukas-auswahl");
  await phone2.screenshot({ path: path.join(OUT, "05-handy-auswahl-lukas-390x844.png") });

  // ===== 5. Zweites Handy wählt Figur und Farbe ============================
  await phone2.locator('[data-act-figur-option="laterne"]').click();
  await phone2.locator('[data-act-farbe-option="moos"]').click();
  await phone2.screenshot({ path: path.join(OUT, "06-handy-auswahl-lukas-moos-390x844.png") });
  await phone2.locator("[data-act-figur-fertig]").click();
  await phone2.waitForFunction(
    () => document.querySelector("[data-act-pick]")?.getAttribute("data-act-ready") === "true",
    null,
    { timeout: 10000 },
  );

  await tv.waitForFunction(
    (c) => {
      const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
      return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-bereit") === "true");
    },
    code,
    { timeout: 15000 },
  );
  const tvRows = await tv.locator(`[data-act-lobby-code="${code}"] .act-salon__spieler`).allInnerTexts();
  const farbLabels = await tv
    .locator(`[data-act-lobby-code="${code}"] .act-salon__farbpunkt`)
    .evaluateAll((els) => els.map((el) => el.getAttribute("aria-label")));
  check(
    "TV: beide Karten stehen in der Spalte, beide „Bereit“ mit Farbe",
    tvRows.length === 2 &&
      tvRows.some((t) => /Selina/.test(t) && /Bereit/.test(t)) &&
      tvRows.some((t) => /Lukas/.test(t) && /Bereit/.test(t)) &&
      farbLabels.includes("Messing") &&
      farbLabels.includes("Moos"),
    `${tvRows.map((t) => t.replace(/\n/g, " ")).join(" || ")} · Farben ${farbLabels.join(",")}`,
  );
  check(
    "TV: Start ist nach zwei fertigen Personen frei",
    !(await tv.locator("[data-act-lobby-start]").isDisabled()),
  );
  const secondHandyState = await phone2.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/state?view=play`, { cache: "no-store" });
    return res.ok ? res.json() : null;
  }, code);
  const stateSelina = secondHandyState?.players?.find((p) => p.name === "Selina");
  check(
    "Zweites Handy: sieht Selinas Stand mit Figur Feder, Farbe Messing und bereit",
    stateSelina?.figur === "feder" &&
      stateSelina?.farbe === "messing" &&
      stateSelina?.bereit === true &&
      (await phone2.locator("[data-act-pick-meta]").innerText()).includes("Lukas · Moos · Figur Laterne"),
    JSON.stringify(stateSelina ?? null),
  );
  await tv.waitForTimeout(350);
  checkTv("tv-1920-lobby-beide", await tv.evaluate(TV_MEASURE));
  await tv.screenshot({ path: path.join(OUT, "07-tv-lobby-beide-bereit-1920x1080.png") });

  await tv1280.waitForFunction(
    (c) => {
      const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
      return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-bereit") === "true");
    },
    code,
    { timeout: 15000 },
  );
  await tv1280.waitForTimeout(450);
  checkTv("tv-1280-lobby-beide", await tv1280.evaluate(TV_MEASURE));
  await tv1280.screenshot({ path: path.join(OUT, "08-tv-lobby-beide-bereit-1280x720.png") });

  // ===== 5b. Reduced motion am Handy =======================================
  rmCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: await phone1Ctx.storageState(),
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
  });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto(`${BASE}/activity/${code}`, { waitUntil: "domcontentloaded" });
  await rmPage.waitForSelector(".act-hand__figoption", { timeout: 20000 });
  const rmDuration = await rmPage
    .locator(".act-hand__figoption")
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration)
    .catch(() => "fehlt");
  measurements.reduziert = { transition: String(rmDuration) };
  check("reduced motion: Übergänge aus", /^0s/.test(String(rmDuration)), String(rmDuration));
  await rmCtx.close();
  rmCtx = null;

  // ===== 6. Klassik starten: Intro, Spielbrett, Figur auf dem Brett, Handkarte
  // Die Salon-Lobby wählt Klassik heute automatisch ab vier Personen. Für den
  // Klassik-Ablauf mit zwei Handys setzt der TV den Modus wie zuvor über die
  // Leitungs-Aktion; die alte Modus-Schaltfläche gibt es in der Lobby nicht mehr.
  const modeRes = await tv.evaluate(async (c) => {
    const res = await fetch("/api/lobby/control", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ code: c, action: "modus", modus: "klassik" }),
      cache: "no-store",
    });
    return { ok: res.ok, body: await res.json().catch(() => null) };
  }, code);
  await tv.waitForFunction(
    async (c) => {
      const res = await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" });
      if (!res.ok) return false;
      const state = await res.json();
      return state?.modus === "klassik";
    },
    code,
    { timeout: 10000 },
  );
  const lobbyState = await tv.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" });
    return res.ok ? res.json() : null;
  }, code);
  check(
    "TV: Klassik ist in der Lobby gesetzt und Start ist frei",
    modeRes.ok && lobbyState?.modus === "klassik" && (await tv.locator("[data-act-lobby-start]").isEnabled()),
    JSON.stringify({ set: modeRes.ok, modus: lobbyState?.modus, canStart: lobbyState?.canStart }),
  );
  await tv.locator("[data-act-lobby-start]").click();
  await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 20000 });
  const intro = await tv.evaluate(() => {
    const buehne = document.querySelector("[data-act-brett-intro]");
    return {
      an: buehne?.getAttribute("data-act-brett-intro") ?? "",
      dauer: buehne?.getAttribute("data-act-brett-intro-dauer") ?? "",
      einfahrt: document.querySelector("[data-act-brett-einfahrt]")?.getAttribute("data-act-brett-einfahrt") ?? "",
    };
  });
  check(
    "TV: Intro läuft beim Start (1050 ms, Einfahrt an)",
    intro.an === "an" && intro.dauer === "1050" && intro.einfahrt === "an",
    JSON.stringify(intro),
  );
  await tv.screenshot({ path: path.join(OUT, "09-tv-intro-1920x1080.png") });
  await tv.waitForFunction(
    () => document.querySelector("[data-act-brett-intro]")?.getAttribute("data-act-brett-intro") === "aus",
    null,
    { timeout: 6000 },
  );
  check(
    "TV: Intro endet und das Spielbrett bleibt stehen",
    (await tv.locator("[data-act-brett]").count()) === 1 &&
      (await tv.locator("[data-act-brett-feld]").count()) === 32,
  );

  await tv.waitForSelector("[data-act-brett-board-figur]", { timeout: 15000 });
  const brett = await tv.evaluate(() => {
    const figuren = [...document.querySelectorAll("[data-act-brett-board-figur]")].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        name: el.getAttribute("data-act-brett-board-name") ?? "",
        farbe: el.getAttribute("data-act-brett-board-farbe") ?? "",
        position: el.getAttribute("data-act-brett-position") ?? "",
        aktiv: el.getAttribute("data-act-brett-aktiv") === "true",
        bild: !!el.querySelector("svg, img"),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
    return {
      felder: document.querySelectorAll("[data-act-brett-feld]").length,
      figuren,
    };
  });
  check(
    "TV: Teamfiguren stehen auf dem Spielbrett (Wettmeister, Kleine Flamme)",
    brett.felder === 32 &&
      brett.figuren.length === 2 &&
      brett.figuren.every((f) => f.bild && f.w >= 20 && f.h >= 20 && Number(f.position) >= 1 && Number(f.position) <= 32) &&
      brett.figuren.every((f) => f.position === brett.figuren[0].position) &&
      brett.figuren.some((f) => f.name === "Wettmeister" && f.farbe === "messing") &&
      brett.figuren.some((f) => f.name === "Kleine Flamme" && f.farbe === "rost") &&
      brett.figuren.filter((f) => f.aktiv).length === 1,
    JSON.stringify(brett),
  );
  // Beide TV-Größen werden in der Klassik-Risikophase gemessen.
  await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 15000 });
  await tv1280.waitForSelector("[data-act-tv-step='risiko']", { timeout: 15000 });
  await tv.waitForTimeout(350);
  checkTv("tv-1920-brett", await tv.evaluate(TV_MEASURE));
  await tv.screenshot({ path: path.join(OUT, "10-tv-brett-figuren-1920x1080.png") });
  await tv1280.waitForTimeout(350);
  checkTv("tv-1280-brett", await tv1280.evaluate(TV_MEASURE));
  await tv1280.screenshot({ path: path.join(OUT, "11-tv-brett-figuren-1280x720.png") });

  const risiko1920 = await tv.evaluate(RISIKO_MEASURE);
  check(
    "TV 1920x1080: alle drei Risikostufen vollständig sichtbar, kein Überlauf unten",
    risiko1920.allVisible && risiko1920.allInMitte && risiko1920.boxInMitte && risiko1920.overflowBottom === 0 && risiko1920.overflowRight === 0 && risiko1920.docScrollH <= risiko1920.innerH,
    JSON.stringify(risiko1920),
  );
  const risiko1280 = await tv1280.evaluate(RISIKO_MEASURE);
  check(
    "TV 1280x720: alle drei Risikostufen vollständig sichtbar, kein Überlauf unten",
    risiko1280.allVisible && risiko1280.allInMitte && risiko1280.boxInMitte && risiko1280.overflowBottom === 0 && risiko1280.overflowRight === 0 && risiko1280.docScrollH <= risiko1280.innerH,
    JSON.stringify(risiko1280),
  );
  check(
    "TV 1280x720: Risikostufen nicht gequetscht, Ziele mindestens 56 px",
    risiko1280.steps.length === 3 && risiko1280.steps.every((s) => s.w >= 56 && s.h >= 56),
    JSON.stringify(risiko1280.steps),
  );

  // Aktive Person wählt Risiko 3; danach steht die verdeckte Handkarte bereit.
  let risikoPhone = null;
  for (let i = 0; i < 30 && !risikoPhone; i += 1) {
    if (await phone1.locator("[data-act-risiko='3']").isVisible().catch(() => false)) risikoPhone = phone1;
    else if (await phone2.locator("[data-act-risiko='3']").isVisible().catch(() => false)) risikoPhone = phone2;
    else await tv.waitForTimeout(150);
  }
  check("TV: Klassik-Runde startet mit der Risikowahl", Boolean(risikoPhone));
  const risikoZiele = await risikoPhone.locator("[data-act-risiko]").evaluateAll((els) =>
    els.map((el) => {
      const r = el.getBoundingClientRect();
      return { stufe: el.getAttribute("data-act-risiko"), w: Math.round(r.width), h: Math.round(r.height) };
    }),
  );
  check(
    "Handy: drei Risikostufen als Klickziele mindestens 56 px",
    risikoZiele.length === 3 && risikoZiele.every((t) => t.w >= 56 && t.h >= 56),
    JSON.stringify(risikoZiele),
  );
  await risikoPhone.locator("[data-act-risiko='3']").click();
  await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 12000 });
  const presenter =
    risikoPhone === phone1 ? phone1 : phone2;
  await presenter.locator("[data-act-kartenruecken]").waitFor({ state: "visible", timeout: 15000 });
  await presenter.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 15000 });
  const karten = await presenter.evaluate(() => {
    const wrap = document.querySelector("[data-act-kartenruecken]");
    const r = wrap?.getBoundingClientRect();
    return {
      w: Math.round(r?.width ?? 0),
      h: Math.round(r?.height ?? 0),
      svg: !!wrap?.querySelector("svg, img"),
      thema: wrap?.getAttribute("data-kartenruecken-thema") ?? "",
      zeigeKnopf: document.querySelector("[data-act-term-zeigen]")?.textContent?.trim() ?? "",
      begriffVerdeckt: !document.querySelector("[data-act-term]"),
    };
  });
  check(
    "Handy: verdeckte Handkarte mit großem Kartenrücken und „Begriff zeigen“",
    karten.w >= 96 && karten.h > karten.w && karten.svg && karten.thema.length > 0 && karten.begriffVerdeckt && karten.zeigeKnopf.length > 0,
    JSON.stringify(karten),
  );
  const tvRuecken = await tv.locator("[data-act-tv-kartenruecken]").isVisible().catch(() => false);
  check("TV: zeigt in der Kartenphase den Kartenrücken", tvRuecken);
  await handMeasureCheck(presenter, "handy-kartenruecken");
  await presenter.screenshot({ path: path.join(OUT, "12-handy-kartenruecken-390x844.png") });
  await tv.screenshot({ path: path.join(OUT, "13-tv-karte-1920x1080.png") });

  await presenter.locator("[data-act-term-zeigen]").click();
  await presenter.locator("[data-act-term]").waitFor({ state: "visible", timeout: 15000 });
  const begriff = (await presenter.locator("[data-act-term]").innerText()).trim();
  const handyKategorie = (await presenter.locator("[data-act-term-category]").innerText()).trim();
  const tvKategorie = (await tv.locator("[data-act-tv-category]").innerText()).trim();
  const tvText = await tv.locator("body").innerText();
  check(
    "Handy: Begriff und Kategorie stehen auf der Handkarte, der TV zeigt den Begriff nie",
    begriff.length >= 2 &&
      handyKategorie.toLowerCase() === tvKategorie.toLowerCase() &&
      !tvText.includes(begriff),
    JSON.stringify({ begriff, handyKategorie, tvKategorie }),
  );
  await handMeasureCheck(presenter, "handy-begriff");
  await presenter.screenshot({ path: path.join(OUT, "14-handy-begriff-390x844.png") });

  // ===== 7. CSS und reduced motion =========================================
  for (const file of [
    path.join("components", "activity", "activity-menu.css"),
    path.join("components", "activity", "tv-activity.css"),
    path.join("app", "activity", "activity.css"),
  ]) {
    const text = readFileSync(path.join(process.cwd(), file), "utf8");
    check(`CSS ${path.basename(file)}: kein :has()`, !/:has\(/.test(text));
    check(`CSS ${path.basename(file)}: keine Emojis`, !/\p{Extended_Pictographic}/u.test(text));
  }

  check("keine Seitenfehler", pageErrors.length === 0, pageErrors.slice(0, 4).join(" | "));
} catch (error) {
  check("Ablauf", false, String(error?.stack ?? error).slice(0, 1500));
} finally {
  await browser.close().catch(() => undefined);
  await prisma.session
    .deleteMany({ where: { deviceName: { startsWith: "Activity-Baustein2-Prüfung" } } })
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
