#!/usr/bin/env node
/**
 * Playwright-Prüfung für Activity, Baustein 6 (Abschluss und Sieg).
 *
 * Szene 1 (1920×1080, 3D): „So geht's“ erklärt das Ende im Ziel und keine
 * Rundenanzeige; Lukas überschreitet mit einer 5 das Ziel und gewinnt sofort;
 * der TV zeigt seinen Namen groß, die Rangliste bleibt der Punktestand.
 * „Nochmal“ startet mit denselben Figuren und Farben neu: alle auf Start,
 * null Punkte. Danach „Zur Lobby“ und „Lobby schließen“.
 * Szene 2 (1280×720, 2D-Rückfall ohne WebGL): Siegesbild mit SVG-Figur,
 * Name groß, Rangliste, Nochmal.
 * Szene 3 (1280×720, 3D): Siegesbild mit 3D-Avatar, Name groß, Rangliste, Nochmal.
 * Szene 4 (reduziert): ruhiges Siegesbild mit SVG-Figur, kein Übergang.
 *
 * Server für den festen Testwurf 5 und Lukas auf Feld 28 (Index 27) starten:
 *   HAUSBOARD_TEST_WURF=5 HAUSBOARD_TEST_START_FELD=Lukas=27 npm run start -- -H 127.0.0.1 -p 3027
 * Aufruf:
 *   BASE=http://127.0.0.1:3027 SESSION_SECRET=… DATABASE_URL=… node scripts/activity-brett-sieg-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "baustein6");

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
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${String(detail).slice(0, 280)}` : ""}`);
  if (!ok) failed += 1;
}

async function createTvSession() {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId: null,
      role: "TV",
      deviceName: "Activity-Baustein6-Prüfung",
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
    // Die Hintergrundbühne (2D-Holz, 3D-Szene, Intro-Einfahrt) ragt absichtlich
    // über den Rahmen hinaus und wird vom Brett beschnitten; sichtbarer Inhalt
    // ist davon nicht betroffen.
    if (el.closest(".act-brett__hintergrund")) continue;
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

async function openLobby(tv, label) {
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv.locator('[data-act-menu="neu"]').click();
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  const code = (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
  check(`${label}: Lobby öffnet mit vierstelligem Code`, /^\d{4}$/.test(code), code);
  return code;
}

async function joinAndStart(tv, nico, lukas, label) {
  const code = await openLobby(tv, label);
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

async function apiState(page, code) {
  return page.evaluate(async (c) => {
    const res = await fetch(`/api/activity/${c}/state?view=tv`, { cache: "no-store" });
    return res.json();
  }, code);
}

async function boardInfo(page) {
  return page.evaluate(() => {
    const root = document.querySelector("[data-act-brett]");
    if (!root) return null;
    const ansicht = root.querySelector("[data-act-brett-ansicht]");
    const startRows = [...root.querySelectorAll("[data-act-brett-figur]")].map((row) => ({
      name: row.getAttribute("data-act-brett-name"),
      farbe: row.getAttribute("data-act-brett-farbe"),
      figur: row.getAttribute("data-act-brett-figurkey"),
      punkte: Number(row.querySelector("[data-act-brett-punkte]")?.getAttribute("data-act-brett-punkte") ?? NaN),
      feldText: row.querySelector(".act-brett__startfeld")?.textContent ?? "",
    }));
    const figuren = [...root.querySelectorAll("[data-act-brett-board-figur]")].map((el) => ({
      name: el.getAttribute("data-act-brett-board-name"),
      position: el.getAttribute("data-act-brett-position"),
      aktiv: el.getAttribute("data-act-brett-aktiv"),
    }));
    return {
      phase: root.getAttribute("data-act-tv-phase"),
      ansicht: ansicht?.getAttribute("data-act-brett-ansicht") ?? null,
      drawCalls: ansicht?.getAttribute("data-act-brett-drawcalls") ?? "",
      canvas: root.querySelectorAll("canvas").length,
      figuren,
      startRows,
      step: root.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step") ?? "",
      turn: root.querySelector("[data-act-tv-turn]")?.textContent ?? "",
      bodyText: document.body.innerText,
    };
  });
}

async function siegInfo(page) {
  return page.evaluate(() => {
    const root = document.querySelector("[data-act-brett-sieg]");
    if (!root) return null;
    const winnerEl = root.querySelector("[data-act-tv-winner]");
    const ansageEl = root.querySelector("[data-act-tv-ansage]");
    const rang = [...root.querySelectorAll("[data-act-sieg-rang]")].map((row) => ({
      rang: Number(row.getAttribute("data-act-sieg-rang")),
      name: row.getAttribute("data-act-sieg-name"),
      figur: row.getAttribute("data-act-sieg-figur"),
      farbe: row.getAttribute("data-act-sieg-farbe"),
      punkte: Number(row.getAttribute("data-act-sieg-punkte-wert")),
      gewinner: row.getAttribute("data-act-sieg-gewinner") === "true",
      punkteText: row.querySelector(".act-brett__rangpunkte")?.textContent ?? "",
    }));
    const buttons = [...root.querySelectorAll("[data-sieg-focus]")].map((el) => {
      const r = el.getBoundingClientRect();
      return {
        id: el.getAttribute("data-act-sieg-nochmal") !== null ? "nochmal"
          : el.getAttribute("data-act-sieg-lobby") !== null ? "zurLobby" : "close",
        text: (el.textContent ?? "").trim(),
        font: parseFloat(getComputedStyle(el).fontSize),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
    const winnerRect = winnerEl?.getBoundingClientRect();
    return {
      text: root.innerText,
      bodyText: document.body.innerText,
      winner: (winnerEl?.textContent ?? "").trim(),
      winnerFont: winnerEl ? parseFloat(getComputedStyle(winnerEl).fontSize) : 0,
      winnerW: winnerRect ? Math.round(winnerRect.width) : 0,
      winnerH: winnerRect ? Math.round(winnerRect.height) : 0,
      ansage: (ansageEl?.textContent ?? "").trim(),
      rang,
      buttons,
      canvas: root.querySelectorAll("canvas").length,
      fallbackSvg: root.querySelectorAll(".act-brett__siegerfig").length,
      stageSvg: root.querySelectorAll(".act-brett__siegerbuehne svg").length,
      activeNochmal: Boolean(document.activeElement?.hasAttribute("data-act-sieg-nochmal")),
      activeLobby: Boolean(document.activeElement?.hasAttribute("data-act-sieg-lobby")),
      activeClose: Boolean(document.activeElement?.hasAttribute("data-act-sieg-close")),
      onlyOnePage: document.body.querySelectorAll("[data-act-brett]").length,
    };
  });
}

const NO_ROUND = /\bRunde\b|\bRunden\b|Rundenlimit/i;

async function playToLukasWin(tv, nico, lukas, label) {
  await nico.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 15000 });
  await tv.bringToFront();
  await nico.locator("[data-act-wurf]").click();
  await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 12000 });
  await nico.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 10000 });
  await nico.locator("[data-act-term-zeigen]").click();
  await nico.locator("[data-act-term]").waitFor({ state: "visible", timeout: 5000 });
  await nico.locator("[data-act-fertig]").click();
  await tv.waitForSelector("[data-act-tv-step='wertung']", { timeout: 10000 });
  await tv.locator("[data-act-tv-answer='richtig']").click();
  await tv.waitForFunction(
    () => {
      const turn = document.querySelector("[data-act-tv-turn]")?.textContent ?? "";
      const step = document.querySelector("[data-act-tv-step]")?.getAttribute("data-act-tv-step");
      return /Lukas ist dran/.test(turn) && step === "wurf";
    },
    null,
    { timeout: 12000 },
  );
  await lukas.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 10000 });
  const vorLukas = await boardInfo(tv);
  check(
    `${label}: Lukas steht auf Feld 28 (Index 27), Nico hat 1 Punkt, Lukas ist dran`,
    vorLukas?.figuren.find((f) => f.name === "Lukas")?.position === "28" &&
      vorLukas?.startRows.find((p) => p.name === "Nico")?.punkte === 1 &&
      vorLukas?.startRows.find((p) => p.name === "Lukas")?.punkte === 0 &&
      vorLukas?.figuren.find((f) => f.name === "Lukas")?.aktiv === "true",
    JSON.stringify({ figuren: vorLukas?.figuren, startRows: vorLukas?.startRows }),
  );
  await tv.bringToFront();
  const t0 = Date.now();
  await lukas.locator("[data-act-wurf]").click();
  await tv.waitForSelector("[data-act-brett-sieg]", { timeout: 12000 });
  const dauer = Date.now() - t0;
  const s = await siegInfo(tv);
  check(
    `${label}: Lukas gewinnt mit der 5 sofort, ohne Extrarunde oder Zurückzählen; TV zeigt „Lukas“ groß`,
    s?.winner === "Lukas" && s.winnerFont >= 56 && /Lukas gewinnt/.test(s.ansage) && dauer < 5000,
    JSON.stringify({ winner: s?.winner, font: s?.winnerFont, ansage: s?.ansage, dauer }),
  );
  check(
    `${label}: Rangliste – Sieger Lukas steht oben (0 Punkte), danach Nico mit 1 Punkt`,
    s?.rang?.length === 2 &&
      s.rang[0].name === "Lukas" && s.rang[0].punkte === 0 && s.rang[0].gewinner &&
      s.rang[1].name === "Nico" && s.rang[1].punkte === 1 && !s.rang[1].gewinner,
    JSON.stringify(s?.rang),
  );
  check(
    `${label}: Siegesbild ist ruhig und klar – drei Türen ≥ 56 px, Schrift ≥ 28 px, keine Rundenzahl`,
    s?.buttons?.length === 3 &&
      s.buttons.every((b) => b.w >= 56 && b.h >= 56 && b.font >= 28) &&
      s.buttons.map((b) => b.id).join(",") === "nochmal,zurLobby,close" &&
      !NO_ROUND.test(s.text) && !NO_ROUND.test(s.bodyText),
    JSON.stringify({ buttons: s?.buttons, runde: NO_ROUND.test(s?.bodyText ?? "") }),
  );
  return { sieg: s, dauer };
}

async function checkRestart(tv, nico, lukas, code, vorherFiguren, label, opts = {}) {
  await tv.waitForSelector("[data-act-brett-sieg]", { state: "detached", timeout: 12000 });
  await tv.waitForSelector("[data-act-brett-board]", { timeout: 12000 });
  if (opts.twoD) {
    await tv.waitForSelector('[data-act-brett-ansicht="2d"]', { timeout: 12000 });
  } else {
    await tv.waitForFunction(
      () => Number(document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-drawcalls") ?? 0) > 0,
      null,
      { timeout: 15000 },
    );
  }
  await tv.waitForFunction(
    () => {
      const figuren = [...document.querySelectorAll("[data-act-brett-board-figur]")];
      const rows = [...document.querySelectorAll("[data-act-brett-figur]")];
      return (
        figuren.length === 2 &&
        figuren.every((figur) => figur.getAttribute("data-act-brett-position") === "1") &&
        rows.length === 2 &&
        rows.every((row) => row.querySelector("[data-act-brett-punkte]")?.getAttribute("data-act-brett-punkte") === "0")
      );
    },
    null,
    { timeout: 15000 },
  );
  const board = await boardInfo(tv);
  const state = await apiState(tv, code);
  const startFiguren = board.startRows.map((row) => ({
    name: row.name,
    figur: row.figur,
    farbe: row.farbe,
    feld: row.feldText,
    punkte: row.punkte,
  }));
  const apiFiguren = state.players.map((p) => ({ name: p.name, figur: p.figur, farbe: p.farbe, feld: p.feld, punkte: p.punkte }));
  check(
    `${label}: Nochmal – alle auf Start (Feld 1), null Punkte, dieselben Figuren und Farben`,
    board.figuren.length === 2 && board.figuren.every((f) => f.position === "1") &&
      startFiguren.length === 2 && startFiguren.every((p) => p.punkte === 0 && p.feld === "Feld 1") &&
      JSON.stringify(startFiguren.map((p) => ({ name: p.name, figur: p.figur, farbe: p.farbe }))) ===
        JSON.stringify(vorherFiguren) &&
      JSON.stringify(apiFiguren.map((p) => ({ name: p.name, figur: p.figur, farbe: p.farbe }))) ===
        JSON.stringify(vorherFiguren) &&
      apiFiguren.every((p) => p.feld === 0 && p.punkte === 0) &&
      state.phase === "spiel" && state.step === "wurf" && state.winnerPlayerId === null &&
      state.turnPlayerId === state.players[0].id && state.totalRounds === 0,
    JSON.stringify({ startFiguren, apiFiguren, state: { phase: state.phase, step: state.step, turn: state.turnPlayerId, totalRounds: state.totalRounds } }),
  );
  check(
    `${label}: Nochmal – keine Rundenzahl am TV oder Handy, Nico würfelt, Lukas wartet`,
    !NO_ROUND.test(board.bodyText) &&
      (await nico.locator("[data-act-wurf]").count()) === 1 &&
      (await lukas.locator("[data-act-wurf-wait]").count()) === 1 &&
      !NO_ROUND.test(await nico.evaluate(() => document.body.innerText)) &&
      !NO_ROUND.test(await lukas.evaluate(() => document.body.innerText)),
    `rundeTV=${NO_ROUND.test(board.bodyText)} nico=${await nico.locator(".act-hand__title").innerText()} lukas=${await lukas.locator(".act-hand__title").innerText()}`,
  );
  return { board, state };
}

async function makeContext(browser, viewport, token, opts = {}) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: "de-DE",
    ...(opts.touch ? { hasTouch: true } : {}),
    ...(opts.reducedMotion ? { reducedMotion: opts.reducedMotion } : {}),
  });
  if (token) {
    await ctx.addCookies([{ name: "hausboard_tv", value: token, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  }
  if (opts.noWebgl) {
    await ctx.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      // @ts-ignore
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (/webgl/i.test(String(type))) return null;
        return original.call(this, type, ...args);
      };
    });
  }
  return ctx;
}

const tvToken = await createTvSession();
const tvTokenB = await createTvSession();
const tvTokenC = await createTvSession();
const browser = await chromium.launch(LAUNCH);
const contexts = [];
const pageErrors = [];

try {
  // =======================================================================
  // 1. 1920×1080, 3D: So geht's, Sieg mit Überschuss, Nochmal, Zur Lobby, schließen
  // =======================================================================
  const tvCtx = await makeContext(browser, { width: 1920, height: 1080 }, tvToken);
  const phone1Ctx = await makeContext(browser, { width: 390, height: 844 }, null, { touch: true });
  const phone2Ctx = await makeContext(browser, { width: 390, height: 844 }, null, { touch: true });
  contexts.push(tvCtx, phone1Ctx, phone2Ctx);
  const tv = await tvCtx.newPage();
  const nico = await phone1Ctx.newPage();
  const lukas = await phone2Ctx.newPage();
  for (const [name, page] of [["tv", tv], ["nico", nico], ["lukas", lukas]]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 180)}`));
  }

  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  const menuText = await tv.locator("[data-act-tv-phase='menue']").innerText();
  check("TV-Menü 1920: keine Rundenzahl im Hauptmenü", !NO_ROUND.test(menuText), menuText.slice(0, 120));
  await tv.locator('[data-act-menu="so"]').click();
  await tv.waitForSelector(".act-menu__panel", { timeout: 8000 });
  const soText = await tv.locator(".act-menu__panel").innerText();
  check(
    "„So geht's“ erklärt das Ende im Ziel ohne Rundenlimit und ohne Rundenzahl",
    /Ziel/.test(soText) && /gewinnt sofort/.test(soText) && /ohne Limit/.test(soText) && !NO_ROUND.test(soText),
    soText.replace(/\n/g, " | ").slice(0, 300),
  );
  await tv.screenshot({ path: path.join(OUT, "00-tv-so-gehts-1920x1080.png") });
  await tv.locator("[data-act-menu-back]").click();
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 8000 });

  const code = await openLobby(tv, "1920");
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
  const lobbyText = await tv.evaluate(() => document.body.innerText);
  check(
    "TV-Lobby 1920: keine Runden-Einstellung, keine Rundenzahl",
    (await tv.locator("[data-act-rounds]").count()) === 0 && !NO_ROUND.test(lobbyText),
    JSON.stringify({ rundenButtons: await tv.locator("[data-act-rounds]").count(), text: lobbyText.slice(0, 180) }),
  );
  await tv.screenshot({ path: path.join(OUT, "01-tv-lobby-ohne-runden-1920x1080.png") });
  await tv.locator("[data-act-lobby-start]").click();
  await tv.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 15000 });
  await tv.waitForSelector("[data-act-brett-board]", { timeout: 15000 });
  await tv.waitForFunction(
    () => Number(document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-drawcalls") ?? 0) > 0,
    null,
    { timeout: 15000 },
  );
  const initial = await apiState(tv, code);
  const vorherFiguren = initial.players.map((p) => ({ name: p.name, figur: p.figur, farbe: p.farbe }));
  const start1920 = await boardInfo(tv);
  check(
    "TV 1920 3D: Brett startet ohne Rundenzahl, Lukas auf Feld 28, Figuren gesetzt",
    start1920?.ansicht === "3d" && Number(start1920.drawCalls) > 0 &&
      !NO_ROUND.test(start1920.bodyText) &&
      start1920.figuren.find((f) => f.name === "Lukas")?.position === "28" &&
      start1920.figuren.find((f) => f.name === "Nico")?.position === "1",
    JSON.stringify({ ansicht: start1920?.ansicht, figuren: start1920?.figuren, runde: NO_ROUND.test(start1920?.bodyText ?? "") }),
  );
  await nico.locator("[data-act-wurf]").waitFor({ state: "visible", timeout: 15000 });
  checkHand("handy-390-nico-start", await nico.evaluate(HAND_MEASURE));
  checkHand("handy-390-lukas-wartet", await lukas.evaluate(HAND_MEASURE));

  const main = await playToLukasWin(tv, nico, lukas, "1920");
  const resultState = await apiState(tv, code);
  check(
    "Serverstand nach Überschuss: Ergebnis, Lukas Sieger, Figur auf Ziel (Index 31), kein Schritt/Zug mehr",
    resultState?.phase === "ergebnis" && resultState?.closed === false && resultState?.step === null &&
      resultState?.move === null && resultState?.turnPlayerId === null &&
      resultState?.winnerPlayerId === resultState?.players?.find((p) => p.name === "Lukas")?.id &&
      resultState?.players?.find((p) => p.name === "Lukas")?.feld === 31 &&
      resultState?.players?.find((p) => p.name === "Nico")?.feld === 5 &&
      resultState?.players?.find((p) => p.name === "Nico")?.punkte === 1 &&
      resultState?.players?.find((p) => p.name === "Lukas")?.punkte === 0,
    JSON.stringify({ phase: resultState?.phase, step: resultState?.step, winner: resultState?.winnerPlayerId, players: resultState?.players?.map((p) => ({ name: p.name, feld: p.feld, punkte: p.punkte })) }),
  );
  await tv.bringToFront();
  await tv.waitForSelector("[data-act-brett-sieg] canvas", { timeout: 15000 }).catch(() => undefined);
  const sieg1920 = await siegInfo(tv);
  check(
    "1920 3D: Siegesbild zeigt 3D-Avatar (WebGL-Canvas), Name groß und ruhig",
    sieg1920?.canvas === 1 && sieg1920.fallbackSvg === 0 && sieg1920.winner === "Lukas" && sieg1920.winnerFont >= 56,
    JSON.stringify({ canvas: sieg1920?.canvas, fallback: sieg1920?.fallbackSvg, winner: sieg1920?.winner, font: sieg1920?.winnerFont }),
  );
  await tv.waitForTimeout(500);
  await tv.screenshot({ path: path.join(OUT, "02-tv-sieg-3d-1920x1080.png") });
  await nico.screenshot({ path: path.join(OUT, "03-handy-nico-sieg-390x844.png") });
  await lukas.screenshot({ path: path.join(OUT, "04-handy-lukas-sieg-390x844.png") });
  checkTv("tv-1920-sieg", await tv.evaluate(TV_MEASURE), { ansicht: "3d" });
  checkHand("handy-390-nico-sieg", await nico.evaluate(HAND_MEASURE));
  checkHand("handy-390-lukas-sieg", await lukas.evaluate(HAND_MEASURE));
  const handResult = await nico.evaluate(() => ({
    text: document.body.innerText,
    winner: document.querySelector("[data-act-hand-winner]")?.textContent ?? "",
    punkte: [...document.querySelectorAll("[data-act-hand-punkte] li")].map((el) => ({
      name: el.getAttribute("data-act-hand-player"),
      points: el.getAttribute("data-act-hand-points"),
    })),
  }));
  check(
    "Handy 390: Ergebnis zeigt Sieger und Rangliste, keine Rundenzahl",
    /Lukas gewinnt/.test(handResult.winner) && handResult.punkte.length === 2 &&
      handResult.punkte[0].name === "Nico" && handResult.punkte[0].points === "1" &&
      handResult.punkte[1].name === "Lukas" && handResult.punkte[1].points === "0" &&
      !NO_ROUND.test(handResult.text),
    JSON.stringify(handResult),
  );

  // Fernbedienung: Fokus auf Nochmal, Rechts zu Zur Lobby, Links zurück, Enter drückt Nochmal.
  await tv.bringToFront();
  const fokusNochmal = (await siegInfo(tv))?.activeNochmal === true;
  await tv.keyboard.press("ArrowRight");
  const fokusLobby = (await siegInfo(tv))?.activeLobby === true;
  await tv.keyboard.press("ArrowLeft");
  const fokusZurueck = (await siegInfo(tv))?.activeNochmal === true;
  check(
    "Fernbedienung: Fokus startet auf „Nochmal“, Links/Rechts wechselt zu „Zur Lobby“ und zurück",
    fokusNochmal && fokusLobby && fokusZurueck,
    JSON.stringify({ fokusNochmal, fokusLobby, fokusZurueck }),
  );
  await tv.keyboard.press("Enter");
  const restartMain = await checkRestart(tv, nico, lukas, code, vorherFiguren, "1920");
  await tv.screenshot({ path: path.join(OUT, "05-tv-nochmal-start-1920x1080.png") });
  await nico.screenshot({ path: path.join(OUT, "06-handy-nico-nochmal-390x844.png") });
  checkTv("tv-1920-nochmal", await tv.evaluate(TV_MEASURE), { ansicht: "3d" });
  checkHand("handy-390-nico-nochmal", await nico.evaluate(HAND_MEASURE));
  checkHand("handy-390-lukas-nochmal", await lukas.evaluate(HAND_MEASURE));

  // „Zur Lobby“ über vorzeitiges Ende: Ende am Brett, dann Zur Lobby.
  await tv.locator('.act-brett [data-act-stage-action="end"]').click();
  await tv.waitForSelector("[data-act-brett-sieg]", { timeout: 12000 });
  const ende1920 = await siegInfo(tv);
  check(
    "Vorzeitiges Ende am TV: „Partie beendet“ statt Sieger, Rangliste und drei Türen bleiben",
    /Partie beendet/.test(ende1920?.winner ?? "") && ende1920?.rang?.length === 2 &&
      ende1920?.buttons?.length === 3 && !NO_ROUND.test(ende1920?.bodyText ?? ""),
    JSON.stringify({ winner: ende1920?.winner, rang: ende1920?.rang }),
  );
  await tv.locator("[data-act-tv-zur-lobby]").click();
  await tv.waitForSelector("[data-act-lobby-code]", { timeout: 12000 });
  const lobbyBack = await tv.evaluate(() => ({
    code: document.querySelector("[data-act-lobby-code]")?.getAttribute("data-act-lobby-code"),
    text: document.body.innerText,
    runden: document.querySelectorAll("[data-act-rounds]").length,
    rows: [...document.querySelectorAll("[data-act-player]")].map((row) => ({
      name: row.querySelector(".act-lobby__name")?.textContent ?? "",
      figur: row.getAttribute("data-act-player-figur"),
      farbe: row.getAttribute("data-act-player-farbe"),
      bereit: row.getAttribute("data-act-player-ready"),
    })),
  }));
  check(
    "Zur Lobby: zurück in derselben Lobby, dieselben Figuren/Farben, alle bereit, keine Rundenzahl",
    lobbyBack.code === code && lobbyBack.rows.length === 2 &&
      lobbyBack.rows.every((r) => r.bereit === "true") &&
      JSON.stringify(lobbyBack.rows.map((r) => ({ name: r.name, figur: r.figur, farbe: r.farbe }))) ===
        JSON.stringify(vorherFiguren) &&
      lobbyBack.runden === 0 && !NO_ROUND.test(lobbyBack.text),
    JSON.stringify(lobbyBack),
  );
  await tv.screenshot({ path: path.join(OUT, "07-tv-zur-lobby-1920x1080.png") });

  // Wieder starten, vorzeitig beenden, über das Siegesbild „Lobby schließen“.
  await tv.locator("[data-act-lobby-start]").click();
  await tv.waitForSelector("[data-act-brett-board]", { timeout: 15000 });
  await tv.locator('.act-brett [data-act-stage-action="end"]').click();
  await tv.waitForSelector("[data-act-brett-sieg]", { timeout: 12000 });
  await tv.locator("[data-act-tv-close]").click();
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 15000 });
  const closedState = await apiState(tv, code);
  check(
    "Lobby schließen am Siegesbild beendet die Partie und führt zurück ins Hauptmenü",
    closedState?.closed === true && (await tv.locator("[data-act-menu='neu']").count()) === 1,
    JSON.stringify({ closed: closedState?.closed }),
  );
  await tv.close();
  await nico.close();
  await lukas.close();

  // =======================================================================
  // 2. 1280×720, 2D-Rückfall ohne WebGL: Siegesbild mit SVG, Name, Rangliste, Nochmal
  // =======================================================================
  const fbCtx = await makeContext(browser, { width: 1280, height: 720 }, tvTokenB, { noWebgl: true });
  const phone3Ctx = await makeContext(browser, { width: 390, height: 844 }, null, { touch: true });
  const phone4Ctx = await makeContext(browser, { width: 390, height: 844 }, null, { touch: true });
  contexts.push(fbCtx, phone3Ctx, phone4Ctx);
  const fb = await fbCtx.newPage();
  const nicoB = await phone3Ctx.newPage();
  const lukasB = await phone4Ctx.newPage();
  for (const [name, page] of [["fb", fb], ["nicoB", nicoB], ["lukasB", lukasB]]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 180)}`));
  }
  await fb.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  const codeB = await joinAndStart(fb, nicoB, lukasB, "1280-2D");
  await fb.waitForSelector('[data-act-brett-ansicht="2d"]', { timeout: 12000 });
  const start2D = await boardInfo(fb);
  const initB = await apiState(fb, codeB);
  const figurenB = initB.players.map((p) => ({ name: p.name, figur: p.figur, farbe: p.farbe }));
  check(
    "1280 2D: Brett ohne WebGL startet, Lukas auf Feld 28, keine Rundenzahl",
    start2D?.ansicht === "2d" && start2D.canvas === 0 && !NO_ROUND.test(start2D.bodyText) &&
      start2D.figuren.find((f) => f.name === "Lukas")?.position === "28",
    JSON.stringify({ ansicht: start2D?.ansicht, canvas: start2D?.canvas, figuren: start2D?.figuren }),
  );
  await playToLukasWin(fb, nicoB, lukasB, "1280-2D");
  await fb.waitForSelector(".act-brett__siegerfig", { timeout: 12000 });
  await fb.waitForTimeout(350);
  const sieg2D = await siegInfo(fb);
  check(
    "1280 2D-Rückfall: Siegesbild nutzt die SVG-Figur (kein Canvas), Name „Lukas“ groß, Rangliste stimmt",
    sieg2D?.canvas === 0 && sieg2D.fallbackSvg >= 1 && sieg2D.stageSvg >= 1 &&
      sieg2D.winner === "Lukas" && sieg2D.winnerFont >= 56 &&
      sieg2D.rang[0].name === "Lukas" && sieg2D.rang[0].punkte === 0 && sieg2D.rang[0].gewinner &&
      sieg2D.rang[1].name === "Nico" && sieg2D.rang[1].punkte === 1 && !sieg2D.rang[1].gewinner,
    JSON.stringify({ canvas: sieg2D?.canvas, fallback: sieg2D?.fallbackSvg, stageSvg: sieg2D?.stageSvg, winner: sieg2D?.winner, font: sieg2D?.winnerFont }),
  );
  await fb.screenshot({ path: path.join(OUT, "08-tv-2d-sieg-1280x720.png") });
  await nicoB.screenshot({ path: path.join(OUT, "09-handy-nico-2d-sieg-390x844.png") });
  await lukasB.screenshot({ path: path.join(OUT, "10-handy-lukas-2d-sieg-390x844.png") });
  checkTv("tv-1280-2d-sieg", await fb.evaluate(TV_MEASURE), { ansicht: "2d" });
  checkHand("handy-390-nico-2d-sieg", await nicoB.evaluate(HAND_MEASURE));
  checkHand("handy-390-lukas-2d-sieg", await lukasB.evaluate(HAND_MEASURE));

  await fb.bringToFront();
  await fb.locator("[data-act-tv-nochmal]").click();
  await checkRestart(fb, nicoB, lukasB, codeB, figurenB, "1280-2D", { twoD: true });
  await fb.screenshot({ path: path.join(OUT, "11-tv-2d-nochmal-start-1280x720.png") });
  await nicoB.screenshot({ path: path.join(OUT, "12-handy-nico-2d-nochmal-390x844.png") });
  checkTv("tv-1280-2d-nochmal", await fb.evaluate(TV_MEASURE), { ansicht: "2d" });
  checkHand("handy-390-nico-2d-nochmal", await nicoB.evaluate(HAND_MEASURE));
  await fb.close();
  await nicoB.close();
  await lukasB.close();

  // =======================================================================
  // 3. 1280×720, 3D: Siegesbild mit 3D-Avatar, Name, Rangliste, Nochmal
  // =======================================================================
  const tv1280Ctx = await makeContext(browser, { width: 1280, height: 720 }, tvTokenC);
  const phone5Ctx = await makeContext(browser, { width: 390, height: 844 }, null, { touch: true });
  const phone6Ctx = await makeContext(browser, { width: 390, height: 844 }, null, { touch: true });
  contexts.push(tv1280Ctx, phone5Ctx, phone6Ctx);
  const tv1280 = await tv1280Ctx.newPage();
  const nicoC = await phone5Ctx.newPage();
  const lukasC = await phone6Ctx.newPage();
  for (const [name, page] of [["tv1280", tv1280], ["nicoC", nicoC], ["lukasC", lukasC]]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 180)}`));
  }
  await tv1280.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  const codeC = await joinAndStart(tv1280, nicoC, lukasC, "1280-3D");
  await tv1280.waitForFunction(
    () => Number(document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-drawcalls") ?? 0) > 0,
    null,
    { timeout: 15000 },
  );
  const initC = await apiState(tv1280, codeC);
  const figurenC = initC.players.map((p) => ({ name: p.name, figur: p.figur, farbe: p.farbe }));
  await playToLukasWin(tv1280, nicoC, lukasC, "1280-3D");
  await tv1280.waitForSelector("[data-act-brett-sieg] canvas", { timeout: 15000 }).catch(() => undefined);
  await tv1280.waitForTimeout(450);
  const sieg1280 = await siegInfo(tv1280);
  check(
    "1280 3D: Siegesbild zeigt 3D-Avatar (Canvas), Name „Lukas“ groß, Rangliste stimmt",
    sieg1280?.canvas === 1 && sieg1280.fallbackSvg === 0 && sieg1280.winner === "Lukas" && sieg1280.winnerFont >= 56 &&
      sieg1280.rang[0].name === "Lukas" && sieg1280.rang[0].punkte === 0 && sieg1280.rang[0].gewinner &&
      sieg1280.rang[1].name === "Nico" && sieg1280.rang[1].punkte === 1 && !sieg1280.rang[1].gewinner,
    JSON.stringify({ canvas: sieg1280?.canvas, fallback: sieg1280?.fallbackSvg, winner: sieg1280?.winner, font: sieg1280?.winnerFont }),
  );
  await tv1280.screenshot({ path: path.join(OUT, "13-tv-sieg-3d-1280x720.png") });
  await nicoC.screenshot({ path: path.join(OUT, "14-handy-nico-sieg-1280-390x844.png") });
  await lukasC.screenshot({ path: path.join(OUT, "15-handy-lukas-sieg-1280-390x844.png") });
  checkTv("tv-1280-3d-sieg", await tv1280.evaluate(TV_MEASURE), { ansicht: "3d" });
  checkHand("handy-390-nico-3d-sieg", await nicoC.evaluate(HAND_MEASURE));
  checkHand("handy-390-lukas-3d-sieg", await lukasC.evaluate(HAND_MEASURE));

  // =======================================================================
  // 4. Reduced motion (1280×720) auf demselben Siegesbild: ruhige SVG-Figur
  // =======================================================================
  await tv1280.bringToFront();
  await tv1280.emulateMedia({ reducedMotion: "reduce" });
  await tv1280.waitForSelector(".act-brett__siegerfig", { timeout: 10000 });
  const rmSieg = await siegInfo(tv1280);
  const rmTransition = await tv1280
    .locator(".act-brett__siegbtn")
    .first()
    .evaluate((el) => getComputedStyle(el).transitionDuration)
    .catch(() => "fehlt");
  const rmWinnerFont = await tv1280
    .locator("[data-act-tv-winner]")
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
    .catch(() => 0);
  measurements.reduziert = {
    ansicht: "2d",
    canvas: rmSieg?.canvas,
    fallbackSvg: rmSieg?.fallbackSvg,
    transition: String(rmTransition),
    winnerFont: rmWinnerFont,
  };
  check(
    "reduced motion: ruhiges Siegesbild mit SVG-Figur, kein Canvas, keine Übergänge, Name ≥ 56 px",
    rmSieg?.canvas === 0 && rmSieg.fallbackSvg >= 1 && /^0s/.test(String(rmTransition)) && rmWinnerFont >= 56,
    JSON.stringify(measurements.reduziert),
  );
  await tv1280.screenshot({ path: path.join(OUT, "18-tv-reduziert-sieg-1280x720.png") });
  checkTv("tv-1280-reduziert-sieg", await tv1280.evaluate(TV_MEASURE), { ansicht: "2d" });
  await tv1280.emulateMedia({ reducedMotion: "no-preference" });

  await tv1280.bringToFront();
  await tv1280.locator("[data-act-tv-nochmal]").click();
  await checkRestart(tv1280, nicoC, lukasC, codeC, figurenC, "1280-3D");
  await tv1280.screenshot({ path: path.join(OUT, "16-tv-nochmal-start-1280x720.png") });
  await nicoC.screenshot({ path: path.join(OUT, "17-handy-nico-nochmal-1280-390x844.png") });
  checkTv("tv-1280-3d-nochmal", await tv1280.evaluate(TV_MEASURE), { ansicht: "3d" });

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
  const brettCss = readFileSync(path.join(process.cwd(), "components", "activity", "brett", "activity-brett.css"), "utf8");
  check(
    "CSS activity-brett.css: reduzierter Modus schaltet Übergänge und Animationen ab",
    /prefers-reduced-motion:\s*reduce/.test(brettCss) && /transition:\s*none\s*!important/.test(brettCss),
  );
  check("Keine Seitenfehler", pageErrors.length === 0, pageErrors.slice(0, 4).join(" | "));
} catch (error) {
  check("Ablauf", false, String(error?.stack ?? error).slice(0, 1500));
} finally {
  for (const ctx of contexts) {
    await ctx?.close().catch(() => undefined);
  }
  await browser.close().catch(() => undefined);
  await prisma.session
    .deleteMany({ where: { deviceName: { startsWith: "Activity-Baustein6-Prüfung" } } })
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
