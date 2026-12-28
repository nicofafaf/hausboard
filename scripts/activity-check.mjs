#!/usr/bin/env node
/**
 * Activity am TV (/tv/activity) und am Handy (/verbinden, /activity/[code]):
 * ein echter Durchlauf mit zwei Familien-Handys und zwei Fernsehern
 * (1920 × 1080 und 1280 × 720). Geprüft werden:
 * - eigener Server auf freiem Port, eigene TV-Session und TV_STATE-Datei
 * - Familien-Anmeldung per PIN (Nico/Selina), Lobby öffnen, Beitritt mit Code,
 *   Figur/Farbe wählen, Klassik starten
 * - Begriff nur am Handy der darstellenden Person – nie am TV, nie am anderen
 *   Handy, nie in der TV-/fremden API
 * - Richtig auf der Handkarte, Figur läuft ins Ziel, Sieg mit Podium
 * - Maßwerte am TV (Schrift >= 28 px, Ziele >= 56 px, Kontrast >= 4,5:1, Palette,
 *   kein Scrollen, nichts angeschnitten, keine Emojis, keine Tastenhinweise)
 *   und am Handy (Schrift >= 16 px, Ziele >= 44 px)
 * - reduced motion am Brett
 * - /tv/spiele zeigt Activity als Karte, /bereich/spiele als eigenes Spiel
 * Screenshots und Messwerte landen unter screenshots/activity.
 *
 * Aufruf (startet und räumt alles selbst auf):
 *   node scripts/activity-check.mjs
 */
import fs from "node:fs";
import net from "node:net";
import path from "node:path";
import { spawn } from "node:child_process";
import { createHash, randomBytes, scryptSync } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";

for (const file of [".env.local", ".env"]) {
  try {
    for (const line of fs.readFileSync(file, "utf8").split("\n")) {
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

const DATABASE_URL =
  process.env.DATABASE_URL ?? "postgresql://postgres:postgres@localhost:5433/hausboard?schema=public";
const SESSION_SECRET =
  process.env.SESSION_SECRET ?? "test-secret-fuer-pruefung-mindestens-32-zeichen";
process.env.DATABASE_URL = DATABASE_URL;
process.env.SESSION_SECRET = SESSION_SECRET;

const OUT = path.join(process.cwd(), "screenshots", "activity");
const TV_STATE = path.join("/tmp", `activity-check-tv-state-${process.pid}.json`);
const DEVICE = "Activity-Check-Prüfung";
const PINS = JSON.parse(process.env.ACTIVITY_PINS ?? '{"nico":"22012","selina":"22811"}');

const report = {
  generatedAt: new Date().toISOString(),
  base: null,
  ok: true,
  zahlen: { gesamt: 0, gruen: 0, rot: 0 },
  failures: [],
  schritte: [],
  privacy: [],
  messungen: {},
};
function fail(key, detail) {
  report.ok = false;
  report.failures.push({ key, detail });
  console.log("FAIL", key, String(JSON.stringify(detail) ?? String(detail)).slice(0, 700));
}
function check(key, ok, detail) {
  report.zahlen.gesamt += 1;
  if (ok) report.zahlen.gruen += 1;
  else {
    report.zahlen.rot += 1;
    fail(key, detail);
  }
  return Boolean(ok);
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ---------- Server, TV_STATE und Test-PINs ----------------------------------

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      const port = typeof address === "object" && address ? address.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

async function startServer(port) {
  const log = [];
  const child = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", String(port)],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "production",
        DATABASE_URL,
        SESSION_SECRET,
        HAUSBOARD_TEST_WURF: "6",
        HAUSBOARD_TEST_START_FELD: "Selina=29",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  child.stdout?.on("data", (chunk) => log.push(String(chunk).slice(0, 400)));
  child.stderr?.on("data", (chunk) => log.push(String(chunk).slice(0, 400)));
  const base = `http://127.0.0.1:${port}`;
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Server vorzeitig beendet (${child.exitCode}): ${log.join("").slice(-800)}`);
    }
    try {
      const res = await fetch(`${base}/tv/activity`, { redirect: "manual" });
      if (res.status < 500) return { child, base, log };
    } catch {
      // Server startet noch.
    }
    await sleep(250);
  }
  child.kill("SIGKILL");
  throw new Error(`Server nicht erreichbar: ${log.join("").slice(-800)}`);
}

const SCRYPT = { N: 16384, r: 8, p: 1 };
function codeHashFor(code) {
  const salt = randomBytes(16);
  const hash = scryptSync(code, salt, 32, SCRYPT);
  return ["s1", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64url"), hash.toString("base64url")].join("$");
}
const hashToken = (token) =>
  createHash("sha256").update(`${SESSION_SECRET}:${token}`).digest("hex");

// ---------- Messfunktionen im Browser --------------------------------------

const TV_MEASURE = () => {
  const root =
    document.querySelector(".act-brett") ??
    document.querySelector("[data-act-brett-sieg]") ??
    document.querySelector("[data-tvka-root]") ??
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
      Number(cs.opacity) > 0 &&
      r.bottom > 0 &&
      r.right > 0 &&
      r.top < window.innerHeight &&
      r.left < window.innerWidth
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
  let maxFont = 0;
  const colors = new Set();
  const textInfo = [];
  const clippedText = [];
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const text = (walker.currentNode.textContent ?? "").trim();
    if (!text) continue;
    const el = walker.currentNode.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 30);
    }
    if (size > maxFont) maxFont = size;
    colors.add(cs.color);
    textInfo.push({ text: text.slice(0, 28), px: size, contrast: Number(contrast(parseRGB(cs.color), bgOf(el)).toFixed(2)) });
    const r = el.getBoundingClientRect();
    if (
      el.scrollWidth > el.clientWidth + 2 ||
      r.right > innerWidth + 0.5 ||
      r.bottom > innerHeight + 0.5 ||
      r.left < -0.5 ||
      r.top < -0.5
    ) {
      clippedText.push({ text: text.slice(0, 24), sw: el.scrollWidth, cw: el.clientWidth, rect: rect(el) });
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
    .map((raw) => ({ raw, rgb: parseRGB(raw) }))
    .filter((c) => c.rgb.length >= 3 && (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb))
    .map((c) => c.raw);
  const lowContrast = textInfo.filter((t) => t.contrast < 4.5);
  const targets = [...root.querySelectorAll("a[href], button, [role='button']")].filter(visible);
  const smallTargets = targets
    .map((el) => ({ text: (el.textContent ?? "").trim().slice(0, 24), ...rect(el) }))
    .filter((t) => t.w < 56 || t.h < 56);
  const cut = [];
  for (const el of root.querySelectorAll("*")) {
    if (!visible(el)) continue;
    if (el.closest(".tvka__backdrop")) continue;
    if (el.closest(".act-brett__hintergrund")) continue;
    if (el.closest(".act-lobby__list, .act-lobby__leute")) {
      const panel = el.closest(".act-lobby__leute")?.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      if (panel && (r.bottom > panel.bottom + 0.5 || r.top < panel.top - 0.5)) continue;
    }
    const r = el.getBoundingClientRect();
    if (r.left < -0.5 || r.top < -0.5 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) {
      cut.push({ cls: String(el.className || el.tagName).slice(0, 40), ...rect(el) });
    }
  }
  return {
    phase: root.querySelector("[data-act-tv-phase]")?.getAttribute("data-act-tv-phase") ?? null,
    minFont: Number(minFont.toFixed(2)),
    minFontText,
    maxFont: Number(maxFont.toFixed(2)),
    badColors: [...new Set(badColors)].slice(0, 6),
    lowContrast,
    smallTargets,
    cut,
    clippedText: clippedText.slice(0, 6),
    hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(root.innerText + root.innerHTML),
    kbd: root.querySelectorAll("kbd").length,
    docScrollW: document.documentElement.scrollWidth,
    docScrollH: document.documentElement.scrollHeight,
    bodyScrollH: document.body.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
    textInfo,
  };
};

const HAND_MEASURE = () => {
  const root = document.querySelector(".act-page") ?? document.querySelector(".act-hand") ?? document.body;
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
    const text = (walker.currentNode.textContent ?? "").trim();
    if (!text) continue;
    const el = walker.currentNode.parentElement;
    if (!el || seen.has(el) || !visible(el)) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const size = parseFloat(cs.fontSize);
    if (size < minFont) {
      minFont = size;
      minFontText = text.slice(0, 30);
    }
    colors.add(cs.color);
    textInfo.push({ text: text.slice(0, 28), px: size, contrast: Number(contrast(parseRGB(cs.color), bgOf(el)).toFixed(2)) });
    if (el.scrollWidth > el.clientWidth + 2) {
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
  const badColors = [...colors]
    .map((raw) => ({ raw, rgb: parseRGB(raw) }))
    .filter((c) => c.rgb.length >= 3 && (c.rgb[3] ?? 1) > 0.05 && !inPalette(c.rgb))
    .map((c) => c.raw);
  const targets = [...root.querySelectorAll("a[href], button, [role='button']")].filter(visible);
  const smallTargets = targets
    .map((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el.textContent ?? "").trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
    })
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
    check(`${label}-${k}`, ok, {
      minFont: m.minFont,
      minFontText: m.minFontText,
      badColors: m.badColors,
      lowContrast: m.lowContrast.slice(0, 4),
      smallTargets: m.smallTargets.slice(0, 4),
      cut: m.cut.slice(0, 4),
      clipped: m.clippedText,
      scroll: `${m.docScrollW}x${m.docScrollH} / ${m.innerW}x${m.innerH}`,
    });
  }
  report.messungen[label] = {
    phase: m.phase,
    minSchrift: m.minFont,
    minSchriftText: m.minFontText,
    groessteSchrift: m.maxFont,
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
    check(`${label}-${k}`, ok, {
      minFont: m.minFont,
      minFontText: m.minFontText,
      badColors: m.badColors,
      lowContrast: m.lowContrast.slice(0, 4),
      smallTargets: m.smallTargets.slice(0, 4),
      clipped: m.clipped,
      scroll: `${m.docScrollW} / ${m.innerW}`,
    });
  }
  report.messungen[label] = {
    minSchrift: m.minFont,
    minSchriftText: m.minFontText,
    kontrastMin: Math.min(...m.textInfo.map((t) => t.contrast), 99),
    farben: m.badColors,
    scroll: `${m.docScrollW} / ${m.innerW}`,
    checks,
  };
  return Object.values(checks).every(Boolean);
}

async function tvMeasure(page, label) {
  const m = await page.evaluate(TV_MEASURE);
  report.schritte.push({ schritt: `messen-${label}`, phase: m.phase, minFont: m.minFont, minFontText: m.minFontText });
  return checkTv(label, m);
}

async function handMeasure(page, label) {
  const m = await page.evaluate(HAND_MEASURE);
  return checkHand(label, m);
}

// ---------- Browser-Helfer --------------------------------------------------

const LAUNCH_ENV = { ...process.env };
if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH =
    "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (fs.existsSync("/tmp/fonts.conf")) LAUNCH_ENV.FONTCONFIG_FILE = "/tmp/fonts.conf";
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

let BASE = "";

async function login(context, person, pin) {
  const page = await context.newPage();
  page.setDefaultTimeout(30000);
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => !!document.querySelector(".firstvisit__action") || !!document.querySelector("[data-person-id]"),
    null,
    { timeout: 30000 },
  );
  await page.waitForTimeout(900);
  const firstVisit = page.locator(".firstvisit__action");
  if (await firstVisit.isVisible().catch(() => false)) {
    await firstVisit.click().catch(() => undefined);
    await page.waitForTimeout(600);
  }
  await page.locator(`[data-person-id="${person}"]`).waitFor({ state: "visible", timeout: 20000 });
  let opened = false;
  for (let attempt = 0; attempt < 12 && !opened; attempt += 1) {
    await page.waitForTimeout(attempt === 0 ? 900 : 400);
    await page.locator(`[data-person-id="${person}"]`).click({ timeout: 5000 }).catch(() => {});
    opened = await page
      .locator('[data-login-step="code"]')
      .waitFor({ state: "visible", timeout: 1500 })
      .then(() => true)
      .catch(() => false);
  }
  if (!opened) throw new Error(`Anmeldung ${person}: Code-Schritt erschien nicht.`);
  for (const digit of pin) {
    await page.locator(`button[aria-label="Ziffer ${digit}"]`).first().click();
    await page.waitForTimeout(80);
  }
  await page.getByRole("button", { name: /Öffnen/ }).click();
  await page
    .waitForFunction(
      () => !document.querySelector('[data-login-step="code"]') && !document.querySelector("[data-person-id]"),
      null,
      { timeout: 20000 },
    )
    .catch(() => {});
  await page.waitForFunction(() => location.pathname !== "/", null, { timeout: 8000 }).catch(() => {});
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  if (new URL(page.url()).pathname === "/willkommen") {
    const skip = page.locator("button", { hasText: "Später" }).first();
    if (await skip.count().catch(() => 0)) {
      await skip.click().catch(() => undefined);
      await page.waitForURL((url) => url.pathname !== "/willkommen", { timeout: 10000 }).catch(() => {});
      await page.waitForTimeout(400);
    }
  }
  const loggedIn = (await page.locator("[data-person-id]").count()) === 0;
  const cookies = await context.cookies();
  return { page, loggedIn, hasSession: cookies.some((c) => c.name === "hausboard_session") };
}

async function joinLoggedIn(page, code) {
  await page.goto(`${BASE}/verbinden`, { waitUntil: "domcontentloaded" });
  await page.locator('[data-verbinden-ready="true"]').waitFor({ state: "attached", timeout: 20000 });
  await page.locator("#verbinden-code").fill(code);
  await page.waitForURL(new RegExp(`/activity/${code}$`), { timeout: 20000, waitUntil: "domcontentloaded" });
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

// Der Begriff als ganzes Wort, nicht als Teilstring.
function hasTerm(haystack, term) {
  const norm = (value) => " " + value.toLowerCase().replace(/[^a-z0-9äöüß]+/g, " ").trim() + " ";
  return norm(haystack).includes(norm(term));
}

async function assertNoTermAnywhere(label, term, tvPages, otherPhone, presenterContext, validator) {
  for (const [name, page] of Object.entries(tvPages)) {
    const text = await page.locator("body").innerText();
    const html = await page.content();
    const imText = hasTerm(text, term);
    const imHtml = hasTerm(html, term);
    const ok = !imText && !imHtml;
    report.privacy.push({ label, kanal: name, term, sichtbar: !ok });
    check(`privacy-${label}-${name}`, ok, { term, imText, imHtml });
  }
  if (otherPhone) {
    const text = await otherPhone.locator("body").innerText();
    const html = await otherPhone.content();
    const visibleTerm = await otherPhone.locator("[data-act-term]").count();
    const imText = hasTerm(text, term);
    const imHtml = hasTerm(html, term);
    const ok = !imText && !imHtml && visibleTerm === 0;
    report.privacy.push({ label, kanal: "anderes-handy", term, sichtbar: !ok });
    check(`privacy-${label}-anderes-handy`, ok, { term, imText, imHtml, termFeld: visibleTerm });
  }
  const tvApi = await (await fetch(`${BASE}/api/activity/${validator.code}/state?view=tv`, { cache: "no-store" })).text();
  report.privacy.push({ label, kanal: "api-tv", term, sichtbar: hasTerm(tvApi, term) });
  check(`privacy-${label}-api-tv`, !hasTerm(tvApi, term), { term });
  if (validator.otherContext) {
    const otherApi = await (await validator.otherContext.request.get(`${BASE}/api/activity/${validator.code}/state?view=play`)).text();
    report.privacy.push({ label, kanal: "api-anderes-handy", term, sichtbar: hasTerm(otherApi, term) });
    check(`privacy-${label}-api-anderes-handy`, !hasTerm(otherApi, term), { term });
  }
  if (validator.presenterContext) {
    const ownApi = await (await validator.presenterContext.request.get(`${BASE}/api/activity/${validator.code}/state?view=play`)).json().catch(() => null);
    const ownTerm = ownApi?.term?.term ?? ownApi?.current?.term?.term ?? null;
    report.privacy.push({ label, kanal: "api-darsteller", term, sichtbar: ownTerm === term });
    check(`privacy-${label}-api-darsteller`, ownTerm === term, { term, ownTerm });
  }
}

// ---------- Ablauf -----------------------------------------------------------

fs.mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient();
let server = null;
let browser = null;
let tvToken = null;
let pinsChanged = [];

try {
  const port = await freePort();
  server = await startServer(port);
  BASE = server.base;
  report.base = BASE;
  console.log(`Eigener Server: ${BASE}`);

  // Familien-PINs aus denselben Testdaten wie die übrigen Skripte setzen.
  const people = await prisma.person.findMany({ where: { name: { in: ["Nico", "Selina"] } } });
  for (const [key, pin] of Object.entries(PINS)) {
    const name = key.charAt(0).toUpperCase() + key.slice(1).toLowerCase();
    const person = people.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (!person) throw new Error(`Testperson ${name} fehlt in der Datenbank.`);
    pinsChanged.push({ id: person.id, codeHash: person.codeHash });
    await prisma.person.update({ where: { id: person.id }, data: { codeHash: codeHashFor(String(pin)) } });
  }
  check("test-pins-gesetzt", pinsChanged.length === Object.keys(PINS).length, Object.keys(PINS));

  // Eigene TV-Session und TV_STATE-Datei anlegen.
  await prisma.session.deleteMany({ where: { deviceName: { startsWith: DEVICE } } });
  tvToken = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hashToken(tvToken),
      personId: null,
      role: "TV",
      deviceName: DEVICE,
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  const portUrl = new URL(BASE);
  fs.writeFileSync(
    TV_STATE,
    JSON.stringify(
      {
        cookies: [
          {
            name: "hausboard_tv",
            value: tvToken,
            domain: portUrl.hostname,
            path: "/",
            expires: -1,
            httpOnly: true,
            secure: false,
            sameSite: "Lax",
          },
        ],
        origins: [],
      },
      null,
      2,
    ),
  );
  check("tv-state-datei", fs.existsSync(TV_STATE), TV_STATE);

  browser = await chromium.launch(LAUNCH);
  const tvCtx1920 = await browser.newContext({
    viewport: { width: 1920, height: 1080 },
    storageState: TV_STATE,
    deviceScaleFactor: 1,
    locale: "de-DE",
  });
  const tvCtx1280 = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    storageState: TV_STATE,
    deviceScaleFactor: 1,
    locale: "de-DE",
  });
  let selCtx = null;
  let nicoCtx = null;

  try {
    const tv1920 = await tvCtx1920.newPage();
    const tv1280 = await tvCtx1280.newPage();
    const pageErrors = [];
    for (const [name, page] of [["1920", tv1920], ["1280", tv1280]]) {
      page.setDefaultTimeout(30000);
      page.setDefaultNavigationTimeout(45000);
      page.on("pageerror", (error) => pageErrors.push(`${name}: ${String(error).slice(0, 200)}`));
    }

    // 1. TV öffnet /tv/activity im Hauptmenü.
    await tv1920.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
    await tv1920.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
    const tvMenu = await tv1920.locator("body").innerText();
    check("tv-menue", /Activity/.test(tvMenu) && /Neue Partie/.test(tvMenu), tvMenu.slice(0, 200));
    await tvMeasure(tv1920, "1920-menue");
    await tv1920.screenshot({ path: path.join(OUT, "check-01-tv-menue-1920x1080.png") });

    // 2. Nico/Selina: Lobby öffnen.
    await tv1920.locator('[data-act-menu="neu"]').click();
    await tv1920.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
    const code =
      (await tv1920.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
    check("code-vierstellig", /^\d{4}$/.test(code), code);
    report.code = code;

    await tv1280.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
    await tv1280.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 20000 });
    await tv1280.waitForFunction(
      (c) => (document.querySelector("[data-act-tv-code]")?.textContent ?? "").replace(/\s/g, "") === c,
      code,
      { timeout: 15000 },
    );
    await tv1280.waitForFunction(() => /Activity/.test(document.body.innerText), null, { timeout: 10000 }).catch(() => {});
    const tvLobby1280 = await tv1280.locator("body").innerText();
    check(
      "tv-lobby-1280",
      /Neue Partie/.test(tvLobby1280) && tvLobby1280.replace(/\s/g, "").includes(code),
      tvLobby1280.slice(0, 200),
    );

    // 3. Selina und Nico melden sich mit PIN an und treten mit dem Code bei.
    selCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      locale: "de-DE",
      hasTouch: true,
    });
    nicoCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 1,
      locale: "de-DE",
      hasTouch: true,
    });
    const selLogin = await login(selCtx, "selina", PINS.selina);
    check("pin-anmeldung-selina", selLogin.loggedIn && selLogin.hasSession);
    const selina = selLogin.page;
    await joinLoggedIn(selina, code);
    await handMeasure(selina, "handy-auswahl-selina");
    await pick(selina, "feder", "messing");
    await selina.screenshot({ path: path.join(OUT, "check-02-handy-selina-bereit-390x844.png") });

    const nicoLogin = await login(nicoCtx, "nico", PINS.nico);
    check("pin-anmeldung-nico", nicoLogin.loggedIn && nicoLogin.hasSession);
    const nico = nicoLogin.page;
    await joinLoggedIn(nico, code);
    await handMeasure(nico, "handy-auswahl-nico");
    await pick(nico, "laterne", "moos");

    await tv1920.waitForFunction(
      (c) => {
        const rows = [...document.querySelectorAll(`[data-act-lobby-code="${c}"] [data-act-player]`)];
        return (
          rows.length === 2 &&
          rows.every((row) => row.getAttribute("data-act-player-ready") === "true")
        );
      },
      code,
      { timeout: 15000 },
    );
    const lobbyText = await tv1920.locator("body").innerText();
    check(
      "tv-lobby-beide-bereit",
      /Selina/.test(lobbyText) && /Nico/.test(lobbyText) && /Bereit/.test(lobbyText),
      lobbyText.slice(0, 300),
    );

    // 4. Klassik wählen und Lobby messen.
    await tv1920.locator("[data-act-mode='klassik']").click();
    await tv1920.waitForFunction(
      () =>
        document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") ===
        "klassik",
      null,
      { timeout: 10000 },
    );
    check(
      "klassik-gewaehlt",
      (await tv1920.locator("[data-act-mode='klassik']").getAttribute("aria-pressed")) === "true" &&
        (await tv1920.locator("[data-act-lobby-start]").isEnabled()),
    );
    await tv1920.waitForTimeout(400);
    await tvMeasure(tv1920, "1920-lobby");
    await tv1280.waitForFunction(
      () =>
        document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") ===
        "klassik",
      null,
      { timeout: 10000 },
    );
    await tv1280.waitForTimeout(400);
    await tvMeasure(tv1280, "1280-lobby");
    await handMeasure(selina, "handy-lobby");
    await tv1920.screenshot({ path: path.join(OUT, "check-03-tv-lobby-1920x1080.png") });
    await tv1280.screenshot({ path: path.join(OUT, "check-03-tv-lobby-1280x720.png") });
    await selina.screenshot({ path: path.join(OUT, "check-04-handy-lobby-selina-390x844.png") });
    report.schritte.push({ schritt: "lobby", code, spieler: ["Selina", "Nico"], modus: "klassik" });

    // 5. Start: Brett, Figur am Zug, reduced motion.
    await tv1920.locator("[data-act-lobby-start]").click();
    await tv1920.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 20000 });
    await tv1280.waitForSelector("[data-act-tv-phase='spiel']", { timeout: 20000 });
    await tv1920.waitForSelector("[data-act-tv-step='risiko']", { timeout: 15000 });
    await tv1920.waitForSelector("[data-act-brett-board-figur]", { timeout: 15000 });
    const brett = await tv1920.evaluate(() => ({
      felder: document.querySelectorAll("[data-act-brett-feld]").length,
      figuren: [...document.querySelectorAll("[data-act-brett-board-figur]")].map((el) => ({
        name: el.getAttribute("data-act-brett-board-name"),
        farbe: el.getAttribute("data-act-brett-board-farbe"),
        aktiv: el.getAttribute("data-act-brett-aktiv") === "true",
      })),
      risikoTeam: document.querySelector("[data-act-tv-risiko-team]")?.textContent?.trim() ?? "",
    }));
    check(
      "brett-figuren",
      brett.felder === 32 &&
        brett.figuren.length === 2 &&
        brett.figuren.some((f) => f.name === "Selina" && f.farbe === "messing") &&
        brett.figuren.some((f) => f.name === "Nico" && f.farbe === "moos") &&
        /Selina/.test(brett.risikoTeam),
      brett,
    );

    const rmCtx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      storageState: TV_STATE,
      reducedMotion: "reduce",
      deviceScaleFactor: 1,
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
    await rmPage.waitForSelector("[data-act-brett-ansicht]", { timeout: 20000 });
    const ruhig = await rmPage.evaluate(() => {
      const buehne = document.querySelector("[data-act-brett-ansicht]");
      const einfahrt = document.querySelector("[data-act-brett-einfahrt]");
      return {
        intro: buehne?.getAttribute("data-act-brett-intro") ?? "",
        ansicht: buehne?.getAttribute("data-act-brett-ansicht") ?? "",
        reduziert: buehne?.getAttribute("data-act-brett-reduziert") ?? "",
        einfahrtAnimation: einfahrt ? getComputedStyle(einfahrt).animationName : "",
      };
    });
    await rmCtx.close();
    report.messungen.reduziert = ruhig;
    check(
      "reduziert-bewegung",
      ruhig.reduziert === "true" &&
        ruhig.ansicht === "2d" &&
        ruhig.intro === "aus" &&
        ruhig.einfahrtAnimation === "none",
      ruhig,
    );
    await tvMeasure(tv1920, "1920-risiko");
    await tvMeasure(tv1280, "1280-risiko");
    await tv1920.screenshot({ path: path.join(OUT, "check-05-tv-risiko-1920x1080.png") });

    // 6. Selina wählt Risiko 3, Karte erscheint verdeckt.
    await selina.locator("[data-act-risiko='3']").click();
    await tv1920.waitForSelector("[data-act-tv-step='karte']", { timeout: 15000 });
    await tv1280.waitForSelector("[data-act-tv-step='karte']", { timeout: 15000 });
    await selina.locator("[data-act-kartenruecken]").waitFor({ state: "visible", timeout: 15000 });
    await selina.locator("[data-act-term-zeigen]").waitFor({ state: "visible", timeout: 15000 });
    check(
      "karte-verdeckt",
      (await tv1920.locator("[data-act-tv-kartenruecken]").isVisible().catch(() => false)) &&
        (await selina.locator("[data-act-term]").count()) === 0 &&
        (await nico.locator("[data-act-term]").count()) === 0,
    );
    await handMeasure(selina, "handy-kartenruecken");
    await tvMeasure(tv1920, "1920-karte");
    await tvMeasure(tv1280, "1280-karte");
    await selina.screenshot({ path: path.join(OUT, "check-06-handy-kartenruecken-390x844.png") });
    await tv1920.screenshot({ path: path.join(OUT, "check-07-tv-karte-1920x1080.png") });

    // 7. Begriff zeigen: nur am Handy der darstellenden Person.
    await selina.locator("[data-act-term-zeigen]").click();
    await selina.locator("[data-act-term]").waitFor({ state: "visible", timeout: 15000 });
    const term = (await selina.locator("[data-act-term]").innerText()).trim();
    const handyCategory = (await selina.locator("[data-act-term-category]").innerText()).trim();
    const tvCategory = (await tv1920.locator("[data-act-tv-category]").innerText()).trim();
    check("begriff-sichtbar", term.length >= 2, term);
    check(
      "kategorie-handy-tv",
      handyCategory.toLowerCase() === tvCategory.toLowerCase(),
      { handy: handyCategory, tv: tvCategory },
    );
    await assertNoTermAnywhere(
      "karte",
      term,
      { tv1920, tv1280 },
      nico,
      selCtx,
      { code, otherContext: nicoCtx },
    );
    await handMeasure(selina, "handy-begriff");
    await selina.screenshot({ path: path.join(OUT, "check-08-handy-begriff-390x844.png") });
    report.schritte.push({ schritt: "karte", begriffLaenge: term.length, kategorie: handyCategory });

    // 8. Karte fertig, TV wertet „Richtig“, Figur erreicht mit Risiko 3 das Ziel.
    await selina.locator("[data-act-fertig]").click();
    await tv1920.waitForSelector("[data-act-tv-step='wertung']", { timeout: 15000 });
    await tv1280.waitForSelector("[data-act-tv-step='wertung']", { timeout: 15000 });
    await tv1920.locator("[data-act-tv-answer='richtig']").click();
    await tv1920.waitForSelector("[data-act-brett-sieg]", { timeout: 15000 });
    await tv1280.waitForSelector("[data-act-brett-sieg]", { timeout: 15000 });
    await sleep(1200);
    const sieg = await tv1920.evaluate(() => {
      const root = document.querySelector("[data-act-brett-sieg]");
      return {
        winner: root?.querySelector("[data-act-tv-winner]")?.textContent?.trim() ?? "",
        ansage: root?.querySelector("[data-act-tv-ansage]")?.textContent?.trim() ?? "",
        namen: [...(root?.querySelectorAll("[data-act-sieg-name]") ?? [])].map((el) => el.getAttribute("data-act-sieg-name")),
        text: root?.innerText ?? "",
      };
    });
    check(
      "sieger-tv",
      sieg.winner === "Selina" && /Selina gewinnt/.test(sieg.ansage) && sieg.namen.includes("Selina") && sieg.namen.includes("Nico"),
      { winner: sieg.winner, ansage: sieg.ansage, namen: sieg.namen },
    );
    check(
      "ergebnis-ohne-begriff",
      !hasTerm(await tv1920.content(), term) && !hasTerm(await tv1280.content(), term),
      term,
    );
    await tvMeasure(tv1920, "1920-ergebnis");
    await tvMeasure(tv1280, "1280-ergebnis");
    await tv1920.screenshot({ path: path.join(OUT, "check-09-tv-ergebnis-1920x1080.png") });
    await tv1280.screenshot({ path: path.join(OUT, "check-09-tv-ergebnis-1280x720.png") });
    await selina.waitForFunction(
      () => /Selina/.test(document.body.innerText) && /Nochmal/.test(document.body.innerText),
      null,
      { timeout: 15000 },
    );
    await nico.waitForFunction(
      () => /Selina/.test(document.body.innerText) && /Nochmal/.test(document.body.innerText),
      null,
      { timeout: 15000 },
    );
    const handEnde = await selina.locator("body").innerText();
    check("ergebnis-handy", /Selina/.test(handEnde) && !hasTerm(handEnde, term), handEnde.slice(0, 240));
    await handMeasure(selina, "handy-ergebnis");
    await handMeasure(nico, "handy-ergebnis-anderes");
    await selina.screenshot({ path: path.join(OUT, "check-10-handy-ergebnis-selina-390x844.png") });
    check(
      "tv-kein-ruhebild",
      (await tv1920.locator("[data-tv-idle]").count()) === 0,
    );
    report.schritte.push({ schritt: "ende", sieger: "Selina", punkte: sieg.winner ? 3 : 0 });
    check("keine-seitenfehler", pageErrors.length === 0, pageErrors.slice(0, 4));

    // 9. /tv/spiele: Activity als Karte.
    const tvSpieleCtx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      storageState: TV_STATE,
      deviceScaleFactor: 1,
    });
    const tvSpiele = await tvSpieleCtx.newPage();
    await tvSpiele.goto(`${BASE}/tv/spiele`, { waitUntil: "domcontentloaded" });
    await tvSpiele.waitForSelector("[data-tvs-card]", { timeout: 30000 });
    await sleep(500);
    const slugs = await tvSpiele
      .locator("[data-tvs-card]")
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-tvs-card")));
    const activityCard = tvSpiele.locator('[data-tvs-card="activity"]');
    const art = await activityCard.locator(".tvs__img").getAttribute("src");
    const href = await activityCard.getAttribute("href");
    check(
      "tv-spiele-karten",
      slugs.length === 7 &&
        slugs[0] === "familieparty" &&
        slugs[1] === "activity" &&
        slugs.includes("nullstunde") &&
        slugs.includes("schwarzmarkt"),
      slugs,
    );
    check(
      "tv-spiele-activity-karte",
      art === "/art/keyart/start/spiele/activity.jpg" && href === "/tv/activity",
      { art, href },
    );
    await tvSpiele.keyboard.press("ArrowRight");
    await sleep(350);
    const aktiv = await tvSpiele.locator(".tvs__card.is-active").getAttribute("data-tvs-card");
    check("tv-spiele-fokus-activity", aktiv === "activity", aktiv);
    await tvSpiele.screenshot({ path: path.join(OUT, "check-11-tv-spiele-1920x1080.png") });
    await tvSpiele.keyboard.press("Enter");
    const geoeffnet = await tvSpiele
      .waitForURL("**/tv/activity", { timeout: 15000 })
      .then(() => true)
      .catch(() => false);
    check("tv-spiele-oeffnet-activity", geoeffnet && new URL(tvSpiele.url()).pathname === "/tv/activity", tvSpiele.url());
    await tvSpieleCtx.close();

    // 10. /bereich/spiele: Activity als eigenes Spiel in der Handy-Reihe.
    await nico.setViewportSize({ width: 390, height: 844 });
    await nico.goto(`${BASE}/bereich/spiele`, { waitUntil: "domcontentloaded" });
    await nico.waitForSelector('a[href="/activity"]', { timeout: 20000 });
    const hubText = await nico.locator('a[href="/activity"]').innerText();
    const hubArt = await nico.locator('a[href="/activity"] img').first().getAttribute("src").catch(() => null);
    check("handy-spiele-activity", /Activity/.test(hubText), hubText);
    check("handy-spiele-activity-bild", String(hubArt).includes("/art/karten/activity-v2.jpg"), hubArt);
    const hubCards = await nico
      .locator(".bp__card")
      .evaluateAll((els) => els.map((el) => el.getAttribute("data-bp-card")));
    check(
      "handy-spiele-activity-position",
      hubCards.join(",") === "familieparty,activity,solo,partie,bestenliste",
      hubCards,
    );
    const hubImg = await nico.locator('.bp__card[data-bp-card="activity"] img').evaluate((el) => ({
      src: el.getAttribute("src"),
      w: el.naturalWidth,
      h: el.naturalHeight,
    }));
    check("handy-spiele-activity-bildgroesse", hubImg.w === 768 && hubImg.h === 1024, hubImg);
    await nico.screenshot({ path: path.join(OUT, "check-12-handy-spiele-hub-390x844.png") });
  } finally {
    await selCtx?.close().catch(() => undefined);
    await nicoCtx?.close().catch(() => undefined);
    await tvCtx1920.close().catch(() => undefined);
    await tvCtx1280.close().catch(() => undefined);
  }
} catch (error) {
  fail("ablauf", String(error?.stack ?? error).slice(0, 1200));
} finally {
  await browser?.close().catch(() => undefined);
  if (tvToken) {
    await prisma.session.deleteMany({ where: { deviceName: { startsWith: DEVICE } } }).catch(() => undefined);
  }
  for (const entry of pinsChanged) {
    await prisma.person.update({ where: { id: entry.id }, data: { codeHash: entry.codeHash } }).catch(() => undefined);
  }
  await prisma.$disconnect().catch(() => undefined);
  try {
    fs.rmSync(TV_STATE, { force: true });
  } catch {
    // Datei war schon weg.
  }
  if (server?.child && server.child.exitCode === null) {
    server.child.kill("SIGTERM");
    await sleep(400);
    if (server.child.exitCode === null) server.child.kill("SIGKILL");
  }
}

fs.writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(
  JSON.stringify({
    ok: report.ok,
    checks: report.zahlen,
    failures: report.failures.map((f) => f.key),
    code: report.code ?? null,
    schritte: report.schritte.length,
    privacy: report.privacy.length,
    eigenerServer: report.base !== null,
    tvStateAufgeraeumt: !fs.existsSync(TV_STATE),
    serverBeendet: !server?.child || server.child.exitCode !== null,
  }),
);
if (!report.ok) process.exit(1);
