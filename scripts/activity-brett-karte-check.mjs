#!/usr/bin/env node
/**
 * Playwright-Prüfung für Activity, Baustein 5 (Karte am Handy).
 *
 * Szene 1: „Wenn Nico auf ein Zeichnen-Feld läuft und der TV die Karte öffnet,
 * dann sieht nur Nicos Handy den Begriff und Lukas am TV sieht ihn nicht.“
 * Danach läuft der Timer ab, niemand tippt: TV fragt „Richtig?“, Richtig gibt
 * Nico einen Punkt, danach ist Lukas dran.
 * Szene 2: dasselbe ohne WebGL als 2D-Rückfall; Lukas beendet seine Karte mit
 * „Fertig“, am TV „Weiter“ gibt keinen Punkt, danach ist Nico dran.
 * Szene 3: 1280×720 mit 3D, Handys 390×844; reduced motion; CSS/CSS-Palette.
 *
 * Server für den festen Testwurf 1 und kurzen Karten-Timer starten:
 *   HAUSBOARD_TEST_WURF=1 HAUSBOARD_TEST_KARTE_MS=4500 npm run start -- -H 127.0.0.1 -p 3027
 * Aufruf:
 *   BASE=http://127.0.0.1:3027 SESSION_SECRET=… DATABASE_URL=… node scripts/activity-brett-karte-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "baustein5");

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
      deviceName: "Activity-Baustein5-Prüfung",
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
  const targets = [...root.querySelectorAll("a[href], button")].filter(visible);
  const smallTargets = targets
    .map((el) => ({ text: (el.textContent ?? "").trim().slice(0, 24), ...rect(el) }))
    .filter((t) => t.w < 56 || t.h < 56);
  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    if (el.classList.contains("act-brett__holz") || el.closest(".act-brett__szene")) continue;
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 48), ...rect(el) });
    }
  }
  return {
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    badColors: [...new Set(badColors)].slice(0, 6),
    lowContrast: textInfo.filter((t) => t.contrast < 4.5),
    smallTargets,
    cut: cut.slice(0, 6),
    clippedText: clipped.slice(0, 6),
    textInfo,
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    bodyScrollH: document.body.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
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
    docScrollH: document.documentElement.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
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
  };
  for (const [k, ok] of Object.entries(checks)) {
    if (!ok) {
      check(`${label}-${k}`, false, {
        minFont: m.minFont, minFontText: m.minFontText, badColors: m.badColors,
        lowContrast: m.lowContrast.slice(0, 3), smallTargets: m.smallTargets,
        cut: m.cut, clipped: m.clippedText,
        scroll: `${m.docScrollW}x${m.docScrollH} / ${m.innerW}x${m.innerH}`,
      });
    }
  }
  measurements[label] = {
    ansicht: info?.ansicht ?? null,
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
    farben: m.badColors,
    smallTargets: m.smallTargets,
    scrollW: `${m.docScrollW} / ${m.innerW}`,
    scrollH: `${m.docScrollH} / ${m.innerH}`,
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

async function startRound(tv, nico, lukas, label) {
  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv.keyboard.press("Enter");
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  const code = (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
  check(`${label}: Lobby öffnet mit vierstelligem Code`, /^\d{4}$/.test(code), code);
  await joinPhone(nico, code, "Nico");
  await pick(nico, "feder", "messing");
  await joinPhone(lukas, code, "Lukas");
  await pick(lukas, "laterne", "moos");
  await tv.waitForFunction(
    (c) => {
      const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
      return rows.length === 2 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
    },
    code,
    { timeout: 15000 },
  );
  await tv.locator("[data-act-lobby-start]").click();
  await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
  await tv.waitForSelector("[data-act-brett-board]", { timeout: 15000 });
  return code;
}

async function boardInfo(page) {
  return page.evaluate(() => {
    const root = document.querySelector("[data-act-brett]");
    if (!root) return null;
    const ansicht = root.querySelector("[data-act-brett-ansicht]");
    const punkte = {};
    for (const row of root.querySelectorAll("[data-act-brett-name]")) {
      const name = row.getAttribute("data-act-brett-name") ?? "";
      const value = row.querySelector("[data-act-brett-punkte]")?.getAttribute("data-act-brett-punkte");
      if (name && value !== null && value !== undefined) punkte[name] = Number(value);
    }
    return {
      phase: root.getAttribute("data-act-tv-phase"),
      ansicht: ansicht?.getAttribute("data-act-brett-ansicht") ?? null,
      drawCalls: ansicht?.getAttribute("data-act-brett-drawcalls") ?? "",
      canvas: root.querySelectorAll("canvas").length,
      holz2d: root.querySelectorAll('[data-act-brett-holz="2d"]').length,
      figuren: [...root.querySelectorAll("[data-act-brett-board-figur]")].map((el) => ({
        name: el.getAttribute("data-act-brett-board-name"),
        position: el.getAttribute("data-act-brett-position"),
        aktiv: el.getAttribute("data-act-brett-aktiv"),
      })),
      step: root.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step") ?? "",
      turn: root.querySelector("[data-act-tv-turn]")?.textContent ?? "",
      category: root.querySelector("[data-act-tv-category]")?.getAttribute("data-act-tv-category") ?? "",
      categoryText: root.querySelector("[data-act-tv-category]")?.textContent ?? "",
      feldart: root.querySelector("[data-act-tv-feldart]")?.getAttribute("data-act-tv-feldart") ?? "",
      timer: root.querySelector("[data-act-tv-timer]")?.getAttribute("data-act-tv-timer") ?? "",
      ask: root.querySelector("[data-act-tv-ask]")?.getAttribute("data-act-tv-ask") ?? "",
      answers: [...root.querySelectorAll("[data-act-tv-answer]")].map((el) => ({
        outcome: el.getAttribute("data-act-tv-answer"),
        text: (el.textContent ?? "").trim(),
      })),
      punkte,
      askText: root.querySelector(".act-brett__frage")?.textContent ?? "",
      bodyText: document.body.innerText,
      boardButtons: root.querySelectorAll("[data-act-wurf]").length,
    };
  });
}

async function answerInfo(page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-act-tv-answer]")].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        outcome: el.getAttribute("data-act-tv-answer"),
        text: (el.textContent ?? "").trim(),
        font: parseFloat(getComputedStyle(el).fontSize),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    }),
  );
}

// Begriffe wie „Zug“ stecken auch in festen Bedienexten („Zug 1“). Ein
// Begriff gilt nur dann als durchgesickert, wenn er nach dem Aufdecken
// häufiger vorkommt als vorher – so bleibt die Prüfung streng, ohne an
// festen UI-Wörtern zu scheitern.
function countTerm(haystack, term) {
  if (!term) return 0;
  let count = 0;
  let index = 0;
  while ((index = haystack.indexOf(term, index)) !== -1) {
    count += 1;
    index += term.length;
  }
  return count;
}
function leaked(before, after, term) {
  return countTerm(after, term) > countTerm(before, term);
}

const tvToken = await createTvSession();
const tvTokenB = await createTvSession();
const browser = await chromium.launch(LAUNCH);
const contexts = [];
const pageErrors = [];

try {
  // =======================================================================
  // 1. 1920×1080, 3D: Nico auf Zeichnen, Begriff nur am Handy, Timer, Richtig?
  // =======================================================================
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, locale: "de-DE" });
  await tvCtx.addCookies([{ name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  const phone1Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });
  const phone2Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });
  contexts.push(tvCtx, phone1Ctx, phone2Ctx);
  const tv = await tvCtx.newPage();
  const nico = await phone1Ctx.newPage();
  const lukas = await phone2Ctx.newPage();
  for (const [name, page] of [["tv", tv], ["nico", nico], ["lukas", lukas]]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 180)}`));
  }
  const code = await startRound(tv, nico, lukas, "1920");
  await tv.waitForFunction(
    () => document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-drawcalls"),
    null,
    { timeout: 15000 },
  );
  const start = await boardInfo(tv);
  check(
    "TV 1920 3D: Brett startet mit WebGL, Figuren auf Feld 1, kein Würfelknopf am TV",
    start?.ansicht === "3d" && start.canvas === 1 && Number(start.drawCalls) > 0 && start.boardButtons === 0 &&
      start.figuren?.length === 2 && start.figuren.every((f) => f.position === "1"),
    JSON.stringify({ ansicht: start?.ansicht, canvas: start?.canvas, figuren: start?.figuren }),
  );
  await nico.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 15000 });
  await tv.bringToFront();
  await nico.locator("[data-act-wurf]").click();

  await tv.waitForSelector("[data-act-tv-step='feld']", { timeout: 12000 });
  const landung = await boardInfo(tv);
  await tv.screenshot({ path: path.join(OUT, "00-tv-landung-zeichnen-1920x1080.png") });
  check(
    "Nico läuft auf Feld 2 (Zeichnen), Feldart sichtbar, Figur steht dort",
    landung?.feldart === "Zeichnen" && landung?.step === "feld" &&
      landung.figuren?.find((f) => f.name === "Nico")?.position === "2" &&
      landung.figuren?.find((f) => f.name === "Lukas")?.position === "1",
    JSON.stringify({ feldart: landung?.feldart, figuren: landung?.figuren }),
  );

  await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 12000 });
  await nico.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 10000 });
  await lukas.locator("[data-act-wurf-wait]").waitFor({ state: "visible", timeout: 10000 });
  const karte = await boardInfo(tv);
  const tvTimer = Number(karte.timer);
  const karteNochVerdeckt = await nico.evaluate(() => ({
    zeigen: document.querySelectorAll("[data-act-term-zeigen]").length,
    term: document.querySelectorAll("[data-act-term]").length,
    title: document.querySelector(".act-hand__title")?.textContent ?? "",
  }));
  const lukasVerdeckt = await lukas.evaluate(() => ({
    zeigen: document.querySelectorAll("[data-act-term-zeigen]").length,
    term: document.querySelectorAll("[data-act-term]").length,
    wait: document.querySelector("[data-act-wurf-wait]")?.textContent ?? "",
  }));
  check(
    "TV öffnet die Karte: nur Kategorie Zeichnen, Feldart Zeichnen und Timer, kein Begriff",
    karte?.step === "karte" && karte.category === "Zeichnen" && karte.categoryText.includes("Zeichnen") &&
      karte.feldart === "Zeichnen" && Number.isFinite(tvTimer) && tvTimer > 0 && tvTimer <= 5 &&
      !karte.bodyText.includes("Begriff zeigen") && karte.answers.length === 0,
    JSON.stringify({ step: karte?.step, category: karte?.category, feldart: karte?.feldart, timer: karte?.timer }),
  );
  check(
    "Begriff ist zuerst verdeckt: Nicos Handy hat „Begriff zeigen“, Lukas wartet ohne Karte",
    karteNochVerdeckt.zeigen === 1 && karteNochVerdeckt.term === 0 &&
      /Dein Begriff/.test(karteNochVerdeckt.title) &&
      lukasVerdeckt.zeigen === 0 && lukasVerdeckt.term === 0 && /Wartet/i.test(lukasVerdeckt.wait),
    JSON.stringify({ nico: karteNochVerdeckt, lukas: lukasVerdeckt }),
  );
  const lukasTextVorShow = await lukas.evaluate(() => document.body.innerText);
  await tv.screenshot({ path: path.join(OUT, "01-tv-karte-1920x1080.png") });
  await nico.screenshot({ path: path.join(OUT, "02-handy-nico-karte-verdeckt-390x844.png") });
  await lukas.screenshot({ path: path.join(OUT, "03-handy-lukas-wartet-390x844.png") });

  await nico.locator("[data-act-term-zeigen]").click();
  await nico.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 });
  const term = (await nico.locator("[data-act-term]").innerText()).trim();
  const termFont = await nico.locator("[data-act-term]").evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  const nicoTimer = Number(await nico.locator("[data-act-term-timer]").first().getAttribute("data-act-term-timer"));
  const lukasTimer = Number(await lukas.locator("[data-act-term-timer]").first().getAttribute("data-act-term-timer"));
  const tvNachShow = await boardInfo(tv);
  const lukasBody = await lukas.evaluate(() => document.body.innerText);
  check(
    "Nur Nicos Handy zeigt den Begriff, groß und ruhig; Lukas und der TV sehen ihn nicht",
    term.length > 0 && termFont >= 40 &&
      !leaked(karte.bodyText, tvNachShow.bodyText, term) && !leaked(lukasTextVorShow, lukasBody, term) &&
      (await tv.locator("[data-act-term]").count()) === 0 &&
      (await lukas.locator("[data-act-term]").count()) === 0 &&
      /Wartet/i.test(await lukas.locator("[data-act-wurf-wait]").innerText()),
    `begriff=${term} font=${termFont} aufTV=${leaked(karte.bodyText, tvNachShow.bodyText, term)} aufLukas=${leaked(lukasTextVorShow, lukasBody, term)}`,
  );
  check(
    "Timer steht am TV und auf beiden Handys gleich (Serverstand)",
    Math.abs(nicoTimer - tvTimer) <= 1 && Math.abs(lukasTimer - tvTimer) <= 1 && nicoTimer > 0,
    `tv=${tvTimer} nico=${nicoTimer} lukas=${lukasTimer}`,
  );
  const tvState = await tv.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" });
    return res.json();
  }, code);
  const lukasState = await lukas.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/state?view=play`, { cache: "no-store" });
    return res.json();
  }, code);
  const nicoState = await nico.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/state?view=play`, { cache: "no-store" });
    return res.json();
  }, code);
  check(
    "Serverautoritativ: TV- und Lukas-API liefern nie den Begriff, Nicos API schon",
    tvState?.step === "karte" && tvState?.term === null && tvState?.category === "zeichnen" &&
      lukasState?.term === null && nicoState?.term?.term === term &&
      tvState?.endsAt === nicoState?.endsAt && !JSON.stringify(tvState).includes(JSON.stringify(term)),
    JSON.stringify({ tvTerm: tvState?.term, lukasTerm: lukasState?.term, nicoTerm: nicoState?.term?.term, endsAt: tvState?.endsAt }),
  );
  await nico.screenshot({ path: path.join(OUT, "04-handy-nico-begriff-390x844.png") });
  checkTv("tv-1920-karte", await tv.evaluate(TV_MEASURE), { ansicht: karte.ansicht });
  checkHand("handy-390-nico-karte", await nico.evaluate(HAND_MEASURE));
  checkHand("handy-390-lukas-wartet", await lukas.evaluate(HAND_MEASURE));

  // Timer ablaufen lassen, niemand tippt.
  await tv.bringToFront();
  await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 15000 });
  const wertung = await boardInfo(tv);
  const frageText = await tv.locator(".act-brett__frage").innerText();
  check(
    "Timer abgelaufen: TV fragt Richtig? mit zwei klaren Zielen, Begriff ist weg",
    wertung?.step === "wertung" && /Richtig\?/.test(frageText) &&
      wertung.answers.length === 2 &&
      wertung.answers.some((a) => a.outcome === "richtig" && a.text === "Richtig") &&
      wertung.answers.some((a) => a.outcome === "weiter" && a.text === "Weiter") &&
      !leaked(karte.bodyText, wertung.bodyText, term) &&
      (await tv.locator("[data-act-term]").count()) === 0 &&
      (await nico.locator("[data-act-term]").count()) === 0 &&
      /Richtig/.test(await nico.locator("[data-act-wertung-wait]").innerText()) &&
      /Richtig/.test(await lukas.locator("[data-act-wertung-wait]").innerText()),
    JSON.stringify({ step: wertung?.step, frageText, answers: wertung?.answers }),
  );
  const antworten = await answerInfo(tv);
  const fokusRichtig = await tv.evaluate(() => document.activeElement?.getAttribute("data-act-tv-answer") ?? "");
  check(
    "TV-Ziele groß und bedienbar: ≥ 56 px, Schrift ≥ 28 px, Richtig hat Startfokus",
    antworten.length === 2 && antworten.every((a) => a.w >= 56 && a.h >= 56 && a.font >= 28) && fokusRichtig === "richtig",
    JSON.stringify({ antworten, fokusRichtig }),
  );
  await tv.screenshot({ path: path.join(OUT, "05-tv-wertung-1920x1080.png") });
  await nico.screenshot({ path: path.join(OUT, "06-handy-nico-wertung-390x844.png") });
  await lukas.screenshot({ path: path.join(OUT, "07-handy-lukas-wertung-390x844.png") });
  checkTv("tv-1920-wertung", await tv.evaluate(TV_MEASURE), { ansicht: wertung.ansicht });
  checkHand("handy-390-nico-wertung", await nico.evaluate(HAND_MEASURE));
  checkHand("handy-390-lukas-wertung", await lukas.evaluate(HAND_MEASURE));

  // Fernbedienung: Rechts wechselt auf Weiter, Links zurück, OK/Enter wählt Richtig.
  await tv.keyboard.press("ArrowRight");
  const fokusWeiter = await tv.evaluate(() => document.activeElement?.getAttribute("data-act-tv-answer") ?? "");
  await tv.keyboard.press("ArrowLeft");
  const fokusZurueck = await tv.evaluate(() => document.activeElement?.getAttribute("data-act-tv-answer") ?? "");
  check(
    "Fernbedienung: Links/Rechts wechselt zwischen Richtig und Weiter",
    fokusWeiter === "weiter" && fokusZurueck === "richtig",
    `rechts=${fokusWeiter} links=${fokusZurueck}`,
  );
  await tv.keyboard.press("Enter");
  await tv.waitForFunction(
    () => {
      const turn = document.querySelector("[data-act-tv-turn]")?.textContent ?? "";
      const step = document.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step");
      return /Lukas ist dran/.test(turn) && step === "wurf";
    },
    null,
    { timeout: 12000 },
  );
  const nachRichtig = await boardInfo(tv);
  check(
    "Richtig: Nico bekommt 1 Punkt, Figur bleibt auf Feld 2, danach ist Lukas dran",
    /Lukas ist dran/.test(nachRichtig.turn ?? "") && nachRichtig.step === "wurf" &&
      nachRichtig.punkte.Nico === 1 && nachRichtig.punkte.Lukas === 0 &&
      nachRichtig.figuren.find((f) => f.name === "Nico")?.position === "2" &&
      nachRichtig.figuren.find((f) => f.name === "Lukas")?.position === "1" &&
      nachRichtig.figuren.find((f) => f.name === "Lukas")?.aktiv === "true",
    JSON.stringify({ turn: nachRichtig.turn, punkte: nachRichtig.punkte, figuren: nachRichtig.figuren }),
  );
  await lukas.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 10000 });
  await nico.locator("[data-act-wurf-wait]").waitFor({ state: "visible", timeout: 10000 });
  check(
    "Nach dem Zugwechsel: Lukas hat den Würfelknopf, Nico wartet; Punktestand auf der Zugtafel",
    (await lukas.locator("[data-act-wurf]").count()) === 1 &&
      (await nico.locator("[data-act-wurf]").count()) === 0 &&
      (await tv.locator('[data-act-brett-name="Nico"] [data-act-brett-punkte="1"]').count()) === 1,
    `lukas=${await lukas.locator(".act-hand__title").innerText()} nico=${await nico.locator(".act-hand__title").innerText()}`,
  );
  const afterState = await tv.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" });
    return res.json();
  }, code);
  const afterNicoId = afterState?.players?.find((p) => p.name === "Nico")?.id;
  const afterLukasId = afterState?.players?.find((p) => p.name === "Lukas")?.id;
  check(
    "Serverstand nach Richtig: Lukas am Zug, Nico 1 Punkt auf Feld 2, kein Begriff mehr",
    afterState?.turnPlayerId === afterLukasId && afterState?.step === "wurf" &&
      afterState?.term === null && afterState?.players?.find((p) => p.id === afterNicoId)?.punkte === 1 &&
      afterState?.players?.find((p) => p.id === afterNicoId)?.feld === 1 &&
      afterState?.players?.find((p) => p.id === afterLukasId)?.feld === 0,
    JSON.stringify({ turn: afterState?.turnPlayerId, players: afterState?.players?.map((p) => ({ name: p.name, feld: p.feld, punkte: p.punkte })) }),
  );
  await tv.screenshot({ path: path.join(OUT, "08-tv-lukas-dran-nach-richtig-1920x1080.png") });
  await nico.screenshot({ path: path.join(OUT, "09-handy-nico-wartet-nach-richtig-390x844.png") });
  await tv.close();

  // =======================================================================
  // 2. 2D-Rückfall ohne WebGL (1280×720), gleiche Runde: Lukas Fertig/Weiter
  // =======================================================================
  const fbCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: "de-DE" });
  await fbCtx.addCookies([{ name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  fbCtx.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    // @ts-ignore
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (/webgl/i.test(String(type))) return null;
      return original.call(this, type, ...args);
    };
  });
  contexts.push(fbCtx);
  const fb = await fbCtx.newPage();
  fb.setDefaultTimeout(30000);
  fb.on("pageerror", (error) => pageErrors.push(`2d: ${String(error).slice(0, 180)}`));
  await fb.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await fb.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 20000 });
  await fb.waitForSelector('[data-act-brett-ansicht="2d"]', { timeout: 10000 });
  await fb.waitForSelector('[data-act-brett-holz="2d"]', { timeout: 10000 });
  const fbStart = await boardInfo(fb);
  check(
    "2D-Rückfall: dasselbe Brett ohne WebGL, Lukas ist dran, Nico steht auf Feld 2",
    fbStart?.ansicht === "2d" && fbStart.canvas === 0 && fbStart.holz2d === 1 &&
      /Lukas ist dran/.test(fbStart.turn ?? "") &&
      fbStart.figuren.find((f) => f.name === "Nico")?.position === "2" &&
      fbStart.figuren.find((f) => f.name === "Lukas")?.position === "1",
    JSON.stringify({ ansicht: fbStart?.ansicht, turn: fbStart?.turn, figuren: fbStart?.figuren }),
  );
  await fb.screenshot({ path: path.join(OUT, "10-tv-2d-lukas-dran-1280x720.png") });
  await fb.bringToFront();
  await lukas.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 10000 });
  await lukas.locator("[data-act-wurf]").click();
  await fb.waitForSelector("[data-act-tv-step='feld']", { timeout: 12000 });
  const fbLandung = await boardInfo(fb);
  check(
    "2D-Rückfall: Lukas würfelt 1 und landet auf Zeichnen (Feld 2)",
    fbLandung?.ansicht === "2d" && fbLandung.feldart === "Zeichnen" && fbLandung.step === "feld" &&
      fbLandung.figuren.find((f) => f.name === "Lukas")?.position === "2",
    JSON.stringify({ feldart: fbLandung?.feldart, figuren: fbLandung?.figuren }),
  );
  await fb.waitForSelector("[data-act-tv-step='karte']", { timeout: 12000 });
  await lukas.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 10000 });
  const fbKarte = await boardInfo(fb);
  const fbNicoHand = await nico.evaluate(() => ({
    zeigen: document.querySelectorAll("[data-act-term-zeigen]").length,
    term: document.querySelectorAll("[data-act-term]").length,
    wait: document.querySelector("[data-act-wurf-wait]")?.textContent ?? "",
  }));
  check(
    "2D-Karte: TV zeigt Kategorie, Feldart und Timer; Lukas hat die Karte, Nico wartet",
    fbKarte?.step === "karte" && fbKarte.category === "Zeichnen" && fbKarte.feldart === "Zeichnen" &&
      Number(fbKarte.timer) > 0 && fbKarte.answers.length === 0 &&
      fbNicoHand.zeigen === 0 && fbNicoHand.term === 0 && /Wartet/i.test(fbNicoHand.wait),
    JSON.stringify({ fbKarte: { step: fbKarte?.step, category: fbKarte?.category, timer: fbKarte?.timer }, nico: fbNicoHand }),
  );
  const nicoTextVor2D = await nico.evaluate(() => document.body.innerText);
  await fb.screenshot({ path: path.join(OUT, "11-tv-2d-karte-1280x720.png") });
  await lukas.screenshot({ path: path.join(OUT, "12-handy-lukas-karte-verdeckt-390x844.png") });
  await checkHand("handy-390-lukas-2d-karte", await lukas.evaluate(HAND_MEASURE));
  checkTv("tv-1280-2d-karte", await fb.evaluate(TV_MEASURE), { ansicht: fbKarte.ansicht });

  await lukas.locator("[data-act-term-zeigen]").click();
  await lukas.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 });
  const fbTerm = (await lukas.locator("[data-act-term]").innerText()).trim();
  const fbBody = await fb.evaluate(() => document.body.innerText);
  const nicoBody2 = await nico.evaluate(() => document.body.innerText);
  check(
    "2D-Rückfall: Begriff nur auf Lukas' Handy, nicht am TV und nicht auf Nicos Handy",
    fbTerm.length > 0 && !leaked(fbKarte.bodyText, fbBody, fbTerm) && !leaked(nicoTextVor2D, nicoBody2, fbTerm) &&
      (await fb.locator("[data-act-term]").count()) === 0 &&
      (await nico.locator("[data-act-term]").count()) === 0,
    `begriff=${fbTerm} aufTV=${leaked(fbKarte.bodyText, fbBody, fbTerm)} aufNico=${leaked(nicoTextVor2D, nicoBody2, fbTerm)}`,
  );
  await lukas.screenshot({ path: path.join(OUT, "13-handy-lukas-begriff-390x844.png") });
  await lukas.locator("[data-act-fertig]").click();
  await fb.waitForSelector("[data-act-tv-step='wertung']", { timeout: 10000 });
  const fbWertung = await boardInfo(fb);
  check(
    "Fertig am Presenter-Handy: TV fragt Richtig? mit zwei Zielen",
    fbWertung?.step === "wertung" && fbWertung.answers.length === 2 &&
      (await fb.locator(".act-brett__frage").innerText()).includes("Richtig?") &&
      !leaked(fbKarte.bodyText, fbWertung.bodyText, fbTerm),
    JSON.stringify({ step: fbWertung?.step, answers: fbWertung?.answers }),
  );
  await fb.screenshot({ path: path.join(OUT, "14-tv-2d-wertung-1280x720.png") });
  checkTv("tv-1280-2d-wertung", await fb.evaluate(TV_MEASURE), { ansicht: fbWertung.ansicht });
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
  const fbNachWeiter = await boardInfo(fb);
  check(
    "Weiter gibt keinen Punkt: Lukas 0 Punkte, Figur bleibt Feld 2, danach ist Nico dran",
    /Nico ist dran/.test(fbNachWeiter.turn ?? "") && fbNachWeiter.step === "wurf" &&
      fbNachWeiter.punkte.Nico === 1 && fbNachWeiter.punkte.Lukas === 0 &&
      fbNachWeiter.figuren.find((f) => f.name === "Lukas")?.position === "2" &&
      fbNachWeiter.figuren.find((f) => f.name === "Nico")?.aktiv === "true",
    JSON.stringify({ turn: fbNachWeiter.turn, punkte: fbNachWeiter.punkte, figuren: fbNachWeiter.figuren }),
  );
  await fb.screenshot({ path: path.join(OUT, "15-tv-2d-nico-dran-nach-weiter-1280x720.png") });
  checkTv("tv-1280-2d-nach-weiter", await fb.evaluate(TV_MEASURE), { ansicht: fbNachWeiter.ansicht });
  await nico.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 10000 });
  await lukas.locator("[data-act-wurf-wait]").waitFor({ state: "visible", timeout: 10000 });
  check(
    "2D-Rückfall: Handys wechseln korrekt (Nico würfelt, Lukas wartet)",
    (await nico.locator("[data-act-wurf]").count()) === 1 && (await lukas.locator("[data-act-wurf]").count()) === 0,
    `nico=${await nico.locator(".act-hand__title").innerText()} lukas=${await lukas.locator(".act-hand__title").innerText()}`,
  );
  await fb.close();

  // =======================================================================
  // 3. 1280×720, 3D: eigene Runde, gleiche Szene mit Timer-Ablauf und Richtig
  // =======================================================================
  const tv1280Ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: "de-DE" });
  await tv1280Ctx.addCookies([{ name: "hausboard_tv", value: tvTokenB, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  const phone3Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });
  const phone4Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });
  contexts.push(tv1280Ctx, phone3Ctx, phone4Ctx);
  const tv1280 = await tv1280Ctx.newPage();
  const nicoB = await phone3Ctx.newPage();
  const lukasB = await phone4Ctx.newPage();
  for (const [name, page] of [["tv1280", tv1280], ["nicoB", nicoB], ["lukasB", lukasB]]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 180)}`));
  }
  await startRound(tv1280, nicoB, lukasB, "1280");
  await tv1280.waitForFunction(
    () => document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-drawcalls"),
    null,
    { timeout: 15000 },
  );
  await tv1280.waitForTimeout(350);
  const startB = await boardInfo(tv1280);
  check(
    "TV 1280×720: 3D-Brett startet, Figuren auf Feld 1, Nico ist dran",
    startB?.ansicht === "3d" && startB.canvas === 1 && Number(startB.drawCalls) > 0 &&
      startB.figuren?.length === 2 && startB.figuren.every((f) => f.position === "1"),
    JSON.stringify({ ansicht: startB?.ansicht, drawCalls: startB?.drawCalls, figuren: startB?.figuren }),
  );
  await nicoB.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 10000 });
  await tv1280.bringToFront();
  await nicoB.locator("[data-act-wurf]").click();
  await tv1280.waitForSelector("[data-act-tv-step='feld']", { timeout: 12000 });
  const landB = await boardInfo(tv1280);
  await tv1280.waitForSelector("[data-act-tv-step='karte']", { timeout: 12000 });
  await nicoB.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 10000 });
  const karteB = await boardInfo(tv1280);
  check(
    "1280×720: Nico landet auf Zeichnen, TV zeigt Karte mit Kategorie, Feldart und Timer",
    landB?.feldart === "Zeichnen" && karteB?.step === "karte" && karteB.category === "Zeichnen" &&
      karteB.feldart === "Zeichnen" && Number(karteB.timer) > 0 && karteB.answers.length === 0,
    JSON.stringify({ landung: landB?.feldart, karte: karteB?.step, timer: karteB?.timer }),
  );
  const lukasTextVorB = await lukasB.evaluate(() => document.body.innerText);
  await tv1280.screenshot({ path: path.join(OUT, "16-tv-karte-1280x720.png") });
  await nicoB.locator("[data-act-term-zeigen]").click();
  await nicoB.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 });
  const termB = (await nicoB.locator("[data-act-term]").innerText()).trim();
  const tvBodyB = await tv1280.evaluate(() => document.body.innerText);
  const lukasBodyB = await lukasB.evaluate(() => document.body.innerText);
  const timerB = Number(karteB.timer);
  const nicoTimerB = Number(await nicoB.locator("[data-act-term-timer]").first().getAttribute("data-act-term-timer"));
  const lukasTimerB = Number(await lukasB.locator("[data-act-term-timer]").first().getAttribute("data-act-term-timer"));
  check(
    "1280×720: Begriff nur auf Nicos Handy, Lukas und TV sehen ihn nicht; Timer gleich",
    termB.length > 0 && !leaked(karteB.bodyText, tvBodyB, termB) && !leaked(lukasTextVorB, lukasBodyB, termB) &&
      (await tv1280.locator("[data-act-term]").count()) === 0 &&
      (await lukasB.locator("[data-act-term]").count()) === 0 &&
      Math.abs(nicoTimerB - timerB) <= 1 && Math.abs(lukasTimerB - timerB) <= 1,
    `begriff=${termB} tvTimer=${timerB} nicoTimer=${nicoTimerB} lukasTimer=${lukasTimerB}`,
  );
  await nicoB.screenshot({ path: path.join(OUT, "17-handy-nico-begriff-1280-390x844.png") });
  checkTv("tv-1280-karte", await tv1280.evaluate(TV_MEASURE), { ansicht: karteB.ansicht });
  checkHand("handy-390-nico-karte-1280", await nicoB.evaluate(HAND_MEASURE));
  checkHand("handy-390-lukas-karte-1280", await lukasB.evaluate(HAND_MEASURE));

  await tv1280.bringToFront();
  await tv1280.waitForSelector("[data-act-tv-step='wertung']", { timeout: 15000 });
  const wertungB = await boardInfo(tv1280);
  const antwortenB = await answerInfo(tv1280);
  check(
    "1280×720: Timer abgelaufen, TV fragt Richtig?, zwei Ziele ≥ 56 px, Begriff weg",
    wertungB?.step === "wertung" && wertungB.answers.length === 2 &&
      antwortenB.every((a) => a.w >= 56 && a.h >= 56 && a.font >= 28) &&
      !leaked(karteB.bodyText, wertungB.bodyText, termB) &&
      (await tv1280.locator(".act-brett__frage").innerText()).includes("Richtig?") &&
      (await nicoB.locator("[data-act-term]").count()) === 0,
    JSON.stringify({ antworten: antwortenB, step: wertungB?.step }),
  );
  await tv1280.screenshot({ path: path.join(OUT, "18-tv-wertung-1280x720.png") });
  checkTv("tv-1280-wertung", await tv1280.evaluate(TV_MEASURE), { ansicht: wertungB.ansicht });
  checkHand("handy-390-nico-wertung-1280", await nicoB.evaluate(HAND_MEASURE));
  checkHand("handy-390-lukas-wertung-1280", await lukasB.evaluate(HAND_MEASURE));
  await tv1280.keyboard.press("Enter");
  await tv1280.waitForFunction(
    () => {
      const turn = document.querySelector("[data-act-tv-turn]")?.textContent ?? "";
      const step = document.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step");
      return /Lukas ist dran/.test(turn) && step === "wurf";
    },
    null,
    { timeout: 12000 },
  );
  const nachB = await boardInfo(tv1280);
  check(
    "1280×720: Richtig gibt Nico 1 Punkt, Figur bleibt Feld 2, Lukas ist dran",
    /Lukas ist dran/.test(nachB.turn ?? "") && nachB.punkte.Nico === 1 && nachB.punkte.Lukas === 0 &&
      nachB.figuren.find((f) => f.name === "Nico")?.position === "2" &&
      nachB.figuren.find((f) => f.name === "Lukas")?.aktiv === "true",
    JSON.stringify({ turn: nachB.turn, punkte: nachB.punkte, figuren: nachB.figuren }),
  );
  await tv1280.screenshot({ path: path.join(OUT, "19-tv-lukas-dran-nach-richtig-1280x720.png") });
  checkTv("tv-1280-nach-richtig", await tv1280.evaluate(TV_MEASURE), { ansicht: nachB.ansicht });
  await lukasB.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 10000 });
  await nicoB.locator("[data-act-wurf-wait]").waitFor({ state: "visible", timeout: 10000 });

  // =======================================================================
  // 4. Reduced motion: ruhige 2D-Ansicht, keine Übergänge
  // =======================================================================
  const rmCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
    locale: "de-DE",
  });
  await rmCtx.addCookies([{ name: "hausboard_tv", value: tvTokenB, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  contexts.push(rmCtx);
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
  const rmHolz = await rm
    .locator('[data-act-brett-holz="2d"]')
    .evaluate((el) => getComputedStyle(el).transform)
    .catch(() => "fehlt");
  measurements.reduziert = { ansicht: rmInfo?.ansicht, transition: String(rmTransition), holz: String(rmHolz) };
  check(
    "reduced motion: ruhige 2D-Ansicht, Figur springt ohne Übergang, Kamera steht still",
    rmInfo?.ansicht === "2d" && /^0s/.test(String(rmTransition)) && String(rmHolz) === "none",
    JSON.stringify(measurements.reduziert),
  );

  // =======================================================================
  // 5. CSS und Seitenfehler
  // =======================================================================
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
  for (const ctx of contexts) {
    await ctx?.close().catch(() => undefined);
  }
  await browser.close().catch(() => undefined);
  await prisma.session
    .deleteMany({ where: { deviceName: { startsWith: "Activity-Baustein5-Prüfung" } } })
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
