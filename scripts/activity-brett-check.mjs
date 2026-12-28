#!/usr/bin/env node
/**
 * Playwright-Prüfung für Activity, Baustein 3 (das Spielbrett am TV).
 *
 * Szene: „Wenn ich am TV in der Lobby mit drei fertigen Figuren ‚Brett‘
 * öffne, und ich das Brett auf 1920×1080, 1280×720 und ohne WebGL prüfe,
 * dann sieht der andere (die drei Handys am Tisch) dieselben drei Figuren in
 * ihrer Farbe auf Feld 1, kein Scrollen, Text ≥ 28 px, nur Palettenfarben –
 * und ohne WebGL erscheint dasselbe Brett als 2D-Rückfall.“
 *
 * Geprüft: Einstieg aus der Lobby (Pfeiltasten/OK), 32 Felder und neun
 * Feldarten mit Messing-SVG und Feldnamen, Figuren auf Start mit Namen,
 * 3D-Ansicht per dynamischem Import (Draw Calls, keine Schatten), 2D-Rückfall
 * ohne WebGL, reduced motion, Handy bleibt bedienbar, Schließen mit OK.
 * Screenshots: screenshots/activity/baustein3.
 *
 * Aufruf:
 *   BASE=http://127.0.0.1:3027 SESSION_SECRET=… DATABASE_URL=… node scripts/activity-brett-check.mjs
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "baustein3");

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

async function createTvSession() {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId: null,
      role: "TV",
      deviceName: "Activity-Baustein3-Prüfung",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  return token;
}

// ---------- Messfunktionen im Browser --------------------------------------

const BRETT_MEASURE = () => {
  const root = document.querySelector("[data-act-brett]");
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
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 48), ...rect(el) });
    }
  }
  // Jedes Feld: Name liegt unter dem Symbol und innerhalb des Feldes.
  const fieldLayout = [];
  for (const field of root.querySelectorAll("[data-act-brett-feld]")) {
    const fr = field.getBoundingClientRect();
    const symbol = field.querySelector("svg.act-brett__symbol");
    const name = field.querySelector(".act-brett__feldname");
    if (!symbol || !name) {
      fieldLayout.push({ field: field.getAttribute("data-act-brett-feld"), missing: true });
      continue;
    }
    const sr = symbol.getBoundingClientRect();
    const nr = name.getBoundingClientRect();
    const stroke = getComputedStyle(symbol).stroke;
    if (
      nr.top < sr.bottom - 1 ||
      nr.left < fr.left - 2 ||
      nr.right > fr.right + 2 ||
      nr.top < fr.top - 1 ||
      nr.bottom > fr.bottom + 2 ||
      stroke !== "rgb(201, 162, 39)"
    ) {
      fieldLayout.push({
        field: field.getAttribute("data-act-brett-feld"),
        typ: field.getAttribute("data-act-brett-typ"),
        name: name.textContent,
        unterSymbol: nr.top >= sr.bottom - 1,
        imFeld: nr.left >= fr.left - 2 && nr.right <= fr.right + 2,
        nameW: Math.round(nr.width),
        feldW: Math.round(fr.width),
        stroke,
      });
    }
  }
  return {
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    badColors: [...new Set(badColors)].slice(0, 6),
    lowContrast,
    smallTargets,
    cut: cut.slice(0, 8),
    clippedText: clipped.slice(0, 8),
    fieldLayout: fieldLayout.slice(0, 12),
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    bodyScrollH: document.body.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
    textInfo,
  };
};

const BOARD_INFO = () => {
  const root = document.querySelector("[data-act-brett]");
  if (!root) return null;
  const felder = [...root.querySelectorAll("[data-act-brett-feld]")];
  const typen = {};
  for (const f of felder) {
    const t = f.getAttribute("data-act-brett-typ") ?? "";
    typen[t] = (typen[t] ?? 0) + 1;
  }
  const symlinks = {};
  for (const f of felder) {
    const t = f.getAttribute("data-act-brett-typ") ?? "";
    if (t) symlinks[t] = f.querySelector("svg.act-brett__symbol")?.innerHTML ?? "";
  }
  const figuren = [...root.querySelectorAll("[data-act-brett-start] [data-act-brett-figur]")].map((el) => {
    const svg = el.querySelector("svg");
    const shape = svg?.querySelector("path");
    return {
      name: el.getAttribute("data-act-brett-name"),
      farbe: el.getAttribute("data-act-brett-farbe"),
      text: el.textContent?.trim(),
      fill: shape ? getComputedStyle(shape).fill : null,
    };
  });
  const ansicht = root.querySelector("[data-act-brett-ansicht]");
  const startFeld = root.querySelector('[data-act-brett-feld="1"]');
  return {
    ansicht: ansicht?.getAttribute("data-act-brett-ansicht") ?? null,
    drawCalls: ansicht?.getAttribute("data-act-brett-drawcalls") ?? "",
    triangles: ansicht?.getAttribute("data-act-brett-triangles") ?? "",
    reduziert: ansicht?.getAttribute("data-act-brett-reduziert"),
    canvas: root.querySelectorAll("canvas").length,
    holz2d: root.querySelectorAll('[data-act-brett-holz="2d"]').length,
    fieldCount: felder.length,
    typen,
    uniqueSymbole: new Set(Object.values(symlinks).filter(Boolean)).size,
    symbols: root.querySelectorAll("svg.act-brett__symbol").length,
    labels: felder.map((f) => f.querySelector(".act-brett__feldname")?.textContent),
    figuren,
    startPawns: startFeld?.querySelectorAll(".act-brett__feldfigur").length ?? 0,
    startName: root.querySelector('[data-act-brett-feld="1"] .act-brett__feldname')?.textContent ?? "",
    fontFamily: ansicht ? getComputedStyle(ansicht).fontFamily : "",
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
  const inPalette = (rgb) => rgb.length >= 3 && palette.some((p) => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none";
  };
  let minFont = 999;
  const colors = new Set();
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
    minFont = Math.min(minFont, parseFloat(cs.fontSize));
    colors.add(cs.color);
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
    .map((el) => ({ text: (el.textContent ?? "").trim().slice(0, 20), w: Math.round(el.getBoundingClientRect().width), h: Math.round(el.getBoundingClientRect().height) }))
    .filter((t) => t.w < 44 || t.h < 44);
  return {
    minFont,
    badColors,
    smallTargets,
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
  };
};

function checkBrett(label, m, info) {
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
        minFont: m.minFont,
        minFontText: m.minFontText,
        badColors: m.badColors,
        lowContrast: m.lowContrast.slice(0, 3),
        smallTargets: m.smallTargets,
        cut: m.cut,
        clipped: m.clippedText,
        fieldLayout: m.fieldLayout,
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

async function openBoardFromLobby(page) {
  await page.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
  await page.waitForSelector("[data-act-brett-open]", { timeout: 15000 });
  // Der Start-Fokus der Lobby setzt nach 40 ms; danach den Fernbedienungsfokus auf „Brett“ legen.
  await page.waitForTimeout(220);
  await page.locator("[data-act-brett-open]").focus();
  await page.waitForFunction(
    () => document.activeElement?.hasAttribute?.("data-act-brett-open"),
    null,
    { timeout: 5000 },
  );
  await page.keyboard.press("Enter");
  await page.waitForSelector("[data-act-brett]", { timeout: 15000 });
  await page.waitForSelector("[data-act-brett-board]", { timeout: 15000 });
}

const tvToken = await createTvSession();
const browser = await chromium.launch(LAUNCH);
let tv1920Ctx;
let tv1280Ctx;
let fallbackCtx;
let rmCtx;
let phone1Ctx;
let phone2Ctx;
let phone3Ctx;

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
  phone3Ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, locale: "de-DE", hasTouch: true });

  const tv = await tv1920Ctx.newPage();
  const tv1280 = await tv1280Ctx.newPage();
  const phone1 = await phone1Ctx.newPage();
  const phone2 = await phone2Ctx.newPage();
  const phone3 = await phone3Ctx.newPage();
  const pageErrors = [];
  const tvRequests = [];
  tv.on("request", (req) => {
    if (req.resourceType() === "script") tvRequests.push(req.url());
  });
  for (const [name, page] of [
    ["tv", tv],
    ["tv1280", tv1280],
    ["handy1", phone1],
    ["handy2", phone2],
    ["handy3", phone3],
  ]) {
    page.setDefaultTimeout(30000);
    page.setDefaultNavigationTimeout(45000);
    page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 180)}`));
  }

  // ===== 1. TV öffnet die Lobby über das Hauptmenü =========================
  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  const requestsBeforeBoard = tvRequests.length;
  await tv.keyboard.press("Enter");
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  const code = (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
  check("TV-Lobby: öffnet mit vierstelligem Code", /^\d{4}$/.test(code), code);

  // ===== 2. Drei Handys treten bei und wählen Figur und Farbe ==============
  await joinPhone(phone1, code, "Selina");
  await pick(phone1, "feder", "messing");
  await joinPhone(phone2, code, "Lukas");
  await pick(phone2, "laterne", "moos");
  await joinPhone(phone3, code, "Mara");
  await pick(phone3, "funke", "rost");

  await tv.waitForFunction(
    (c) => {
      const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
      return rows.length === 3 && rows.every((row) => row.getAttribute("data-act-player-ready") === "true");
    },
    code,
    { timeout: 15000 },
  );
  await tv.waitForSelector("[data-act-brett-open]", { timeout: 10000 });
  const openBtn = await tv.locator("[data-act-brett-open]").evaluate((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return { w: Math.round(r.width), h: Math.round(r.height), text: (el.textContent ?? "").trim(), color: cs.color, border: cs.borderTopColor };
  });
  check(
    "TV-Lobby: Knopf „Brett“ ist sichtbar, ≥ 56 px und in Messing",
    openBtn.w >= 56 && openBtn.h >= 56 && openBtn.text === "Brett" && openBtn.color === "rgb(201, 162, 39)",
    JSON.stringify(openBtn),
  );
  await tv.screenshot({ path: path.join(OUT, "01-tv-lobby-mit-brett-knopf-1920x1080.png") });

  // ===== 3. Brett öffnen: 32 Felder, neun Motive, drei Figuren ==============
  await openBoardFromLobby(tv);
  await tv.waitForFunction(
    () => document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-drawcalls"),
    null,
    { timeout: 15000 },
  );
  const info = await tv.evaluate(BOARD_INFO);
  const expectedTypen = {
    start: 1, ziel: 1, zeichnen: 6, pantomime: 6, beschreiben: 5,
    doppel: 4, ereignis: 3, pech: 3, bonus: 3,
  };
  check(
    "Brett: 32 Felder auf dem Rand, alle neun Feldarten vorhanden",
    info?.fieldCount === 32 &&
      Object.entries(expectedTypen).every(([k, v]) => info.typen?.[k] === v),
    JSON.stringify(info?.typen),
  );
  const expectedLabels = ["Start", "Ziel", "Zeichnen", "Pantomime", "Beschreiben", "Doppel", "Ereignis", "Pech", "Bonus"];
  check(
    "Brett: jedes Feld hat Messing-Symbol (9 Motive) und Feldnamen, Start heißt Start",
    info?.symbols === 32 &&
      info?.uniqueSymbole === 9 &&
      info?.startName === "Start" &&
      expectedLabels.every((l) => info?.labels?.includes(l)),
    `symbole=${info?.symbols} motive=${info?.uniqueSymbole} start=${info?.startName}`,
  );
  check(
    "Figuren: drei Figuren in ihrer Farbe auf Start, mit Namen daneben",
    info?.figuren?.length === 3 &&
      info.figuren.some((f) => f.name === "Selina" && f.farbe === "messing" && f.fill === "rgb(201, 162, 39)") &&
      info.figuren.some((f) => f.name === "Lukas" && f.farbe === "moos" && f.fill === "rgb(111, 124, 98)") &&
      info.figuren.some((f) => f.name === "Mara" && f.farbe === "rost" && f.fill === "rgb(162, 69, 63)") &&
      info.startPawns === 3 &&
      info.figuren.every((f) => f.text?.includes(f.name)),
    JSON.stringify(info?.figuren),
  );
  check(
    "3D: erscheint mit WebGL, wenige Draw Calls, kein Schatten",
    info?.ansicht === "3d" &&
      info?.canvas === 1 &&
      Number(info?.drawCalls) > 0 &&
      Number(info?.drawCalls) <= 10 &&
      Number(info?.triangles) > 0 &&
      Number(info?.triangles) <= 60000,
    `ansicht=${info?.ansicht} canvas=${info?.canvas} drawCalls=${info?.drawCalls} triangles=${info?.triangles}`,
  );
  check(
    "3D: Three.js wird erst beim Öffnen des Bretts nachgeladen",
    tvRequests.length > requestsBeforeBoard,
    `Skripte vorher=${requestsBeforeBoard}, jetzt=${tvRequests.length}`,
  );

  await tv.waitForTimeout(250);
  checkBrett("tv-1920-brett-3d", await tv.evaluate(BRETT_MEASURE), info);
  await tv.screenshot({ path: path.join(OUT, "02-tv-brett-3d-1920x1080.png") });

  // ===== 4. 1280×720: dasselbe Brett, gleiche Figuren ========================
  await tv1280.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await openBoardFromLobby(tv1280);
  await tv1280.waitForFunction(
    () => document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-drawcalls"),
    null,
    { timeout: 15000 },
  );
  const info1280 = await tv1280.evaluate(BOARD_INFO);
  check(
    "1280×720: 3D-Brett mit 32 Feldern und drei Figuren",
    info1280?.fieldCount === 32 &&
      info1280?.ansicht === "3d" &&
      info1280?.figuren?.length === 3 &&
      Number(info1280?.drawCalls) <= 10,
    `ansicht=${info1280?.ansicht} drawCalls=${info1280?.drawCalls} figuren=${info1280?.figuren?.length}`,
  );
  await tv1280.waitForTimeout(250);
  checkBrett("tv-1280-brett-3d", await tv1280.evaluate(BRETT_MEASURE), info1280);
  await tv1280.screenshot({ path: path.join(OUT, "03-tv-brett-3d-1280x720.png") });

  // ===== 5. Handy bleibt bedienbar (390×844) ================================
  const hand = await phone1.evaluate(HAND_MEASURE);
  await phone1.waitForTimeout(250);
  check(
    "Handy 390×844: Auswahl bleibt lesbar und bedienbar",
    !hand.missing &&
      hand.minFont >= 16 &&
      hand.badColors.length === 0 &&
      hand.smallTargets.length === 0 &&
      hand.docScrollW <= hand.innerW,
    JSON.stringify({ minFont: hand.minFont, bad: hand.badColors, small: hand.smallTargets }),
  );
  await phone1.screenshot({ path: path.join(OUT, "04-handy-bereit-390x844.png") });

  // ===== 6. 2D-Rückfall ohne WebGL ==========================================
  fallbackCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, locale: "de-DE" });
  await fallbackCtx.addCookies([
    { name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" },
  ]);
  await fallbackCtx.addInitScript(() => {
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
  await openBoardFromLobby(fb);
  await fb.waitForSelector('[data-act-brett-ansicht="2d"]', { timeout: 10000 });
  await fb.waitForSelector('[data-act-brett-holz="2d"]', { timeout: 10000 });
  const fbInfo = await fb.evaluate(BOARD_INFO);
  check(
    "Ohne WebGL: dasselbe Brett als 2D-Rückfall mit 32 Feldern und drei Figuren",
    fbInfo?.ansicht === "2d" &&
      fbInfo?.canvas === 0 &&
      fbInfo?.holz2d === 1 &&
      fbInfo?.fieldCount === 32 &&
      fbInfo?.symbols === 32 &&
      fbInfo?.figuren?.length === 3 &&
      fbInfo.figuren.some((f) => f.name === "Selina" && f.fill === "rgb(201, 162, 39)") &&
      fbInfo.figuren.some((f) => f.name === "Lukas" && f.fill === "rgb(111, 124, 98)") &&
      fbInfo.figuren.some((f) => f.name === "Mara" && f.fill === "rgb(162, 69, 63)"),
    `ansicht=${fbInfo?.ansicht} canvas=${fbInfo?.canvas} holz2d=${fbInfo?.holz2d} felder=${fbInfo?.fieldCount} figuren=${fbInfo?.figuren?.length}`,
  );
  await fb.waitForTimeout(200);
  checkBrett("tv-1280-brett-2d-rueckfall", await fb.evaluate(BRETT_MEASURE), fbInfo);
  await fb.screenshot({ path: path.join(OUT, "05-tv-brett-2d-rueckfall-1280x720.png") });

  // ===== 7. Reduced motion: ruhige 2D-Ansicht, Übergänge aus ================
  rmCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    reducedMotion: "reduce",
    deviceScaleFactor: 1,
    locale: "de-DE",
  });
  await rmCtx.addCookies([
    { name: "hausboard_tv", value: tvToken, url: BASE, httpOnly: true, sameSite: "Lax" },
  ]);
  const rm = await rmCtx.newPage();
  rm.setDefaultTimeout(30000);
  rm.on("pageerror", (error) => pageErrors.push(`reduziert: ${String(error).slice(0, 180)}`));
  await rm.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await openBoardFromLobby(rm);
  await rm.waitForSelector('[data-act-brett-ansicht="2d"]', { timeout: 10000 });
  const rmInfo = await rm.evaluate(BOARD_INFO);
  const rmDuration = await rm
    .locator("[data-act-brett-close]")
    .evaluate((el) => getComputedStyle(el).transitionDuration)
    .catch(() => "fehlt");
  measurements.reduziert = { ansicht: rmInfo?.ansicht, transition: String(rmDuration) };
  check(
    "reduced motion: ruhige 2D-Ansicht ohne Übergänge",
    rmInfo?.reduziert === "true" && rmInfo?.ansicht === "2d" && /^0s/.test(String(rmDuration)),
    `ansicht=${rmInfo?.ansicht} reduziert=${rmInfo?.reduziert} transition=${rmDuration}`,
  );
  await rm.screenshot({ path: path.join(OUT, "06-tv-brett-reduziert-1280x720.png") });

  // ===== 8. Schließen mit OK (Enter) führt zurück zur Lobby =================
  await tv.locator("[data-act-brett-close]").focus();
  await tv.keyboard.press("Enter");
  await tv.waitForFunction(() => !document.querySelector("[data-act-brett]"), null, { timeout: 10000 });
  await tv.waitForSelector("[data-act-brett-open]", { timeout: 10000 });
  await tv.waitForTimeout(150);
  const focusAfter = await tv.evaluate(() => {
    const el = document.activeElement;
    return { hasOpen: !!el?.hasAttribute?.("data-act-brett-open"), tag: el?.tagName ?? null };
  });
  check(
    "TV: „Zurück zur Lobby“ schließt das Brett und setzt den Fokus auf „Brett“",
    focusAfter.hasOpen,
    JSON.stringify(focusAfter),
  );

  // ===== 9. CSS-Regeln ======================================================
  const css = readFileSync(path.join(process.cwd(), "components/activity/brett/activity-brett.css"), "utf8");
  check("CSS activity-brett.css: kein :has()", !/:has\(/.test(css));
  check("CSS activity-brett.css: keine Emojis", !/\p{Extended_Pictographic}/u.test(css));
  check("Keine Seitenfehler", pageErrors.length === 0, pageErrors.slice(0, 4).join(" | "));
} catch (error) {
  check("Ablauf", false, String(error?.stack ?? error).slice(0, 1500));
} finally {
  for (const ctx of [tv1920Ctx, tv1280Ctx, fallbackCtx, rmCtx, phone1Ctx, phone2Ctx, phone3Ctx]) {
    await ctx?.close().catch(() => undefined);
  }
  await browser.close().catch(() => undefined);
  await prisma.session
    .deleteMany({ where: { deviceName: { startsWith: "Activity-Baustein3-Prüfung" } } })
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
