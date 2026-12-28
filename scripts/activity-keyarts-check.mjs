#!/usr/bin/env node
/**
 * Keyart-/Kartenrücken-Prüfung Activity: Screenshots 1920x1080, 1280x720,
 * 390x844; misst Schriftgrößen, Scrollen, Überlappung und geladene Bilder.
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "keyarts");
for (const file of [".env.local", ".env"]) {
  try {
    for (const line of readFileSync(file, "utf8").split("\n")) {
      const i = line.indexOf("=");
      if (i > 0 && !process.env[line.slice(0, i).trim()]) {
        process.env[line.slice(0, i).trim()] = line.slice(i + 1).trim().replace(/^["']|["']$/g, "");
      }
    }
  } catch {}
}
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient();
const hash = (token) => createHash("sha256").update(`${process.env.SESSION_SECRET ?? ""}:${token}`).digest("hex");
const results = [];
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
      deviceName: "Activity-Keyart-Prüfung",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  return token;
}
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
async function makeContext(browser, viewport, token, opts = {}) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: "de-DE",
    ...(opts.touch ? { hasTouch: true } : {}),
  });
  if (token) await ctx.addCookies([{ name: "hausboard_tv", value: token, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  if (opts.noWebgl) {
    await ctx.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (/webgl/i.test(String(type))) return null;
        return original.call(this, type, ...args);
      };
    });
  }
  return ctx;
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
const MEASURE = () => {
  const root = document.querySelector("[data-act-brett]") ?? document.body;
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none" && Number(cs.opacity) > 0;
  };
  let minFont = 999;
  let minText = "";
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const seen = new Set();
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
  const seiten = document.querySelector(".act-brett") ? document.querySelector(".act-brett") : document.scrollingElement;
  const card = document.querySelector("[data-act-tv-kartenruecken]");
  const cardSvg = card?.querySelector("svg[data-kartenruecken-thema]");
  const textBox = document.querySelector(".act-brett__wurftext");
  const cr = card?.getBoundingClientRect();
  const tr = textBox?.getBoundingClientRect();
  const overlap =
    cr && tr ? !(cr.left >= tr.right - 1 || cr.right <= tr.left + 1 || cr.top >= tr.bottom - 1 || cr.bottom <= tr.top + 1) : null;
  const buehne = document.querySelector(".act-brett__buehne");
  return {
    minFont,
    minText,
    scrollH: seiten?.scrollHeight ?? 0,
    clientH: seiten?.clientHeight ?? 0,
    scrollW: seiten?.scrollWidth ?? 0,
    clientW: seiten?.clientWidth ?? 0,
    docScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    cardBack: card
      ? {
          thema: card.getAttribute("data-kartenruecken-thema"),
          svgThema: cardSvg?.getAttribute("data-kartenruecken-thema") ?? null,
          viewBox: cardSvg?.getAttribute("viewBox") ?? null,
          w: Math.round(cr.width),
          h: Math.round(cr.height),
          visible: visible(card) && Boolean(cardSvg),
        }
      : null,
    cardTextOverlap: overlap,
    buehneBg: buehne ? getComputedStyle(buehne).backgroundImage : "",
  };
};
const browser = await chromium.launch(LAUNCH);
const tvToken = await createTvSession();
const contexts = [];
const errors = [];
let report = null;
try {
  const tvCtx = await makeContext(browser, { width: 1920, height: 1080 }, tvToken);
  const phoneACtx = await makeContext(browser, { width: 390, height: 844 }, null, { touch: true });
  const phoneBCtx = await makeContext(browser, { width: 390, height: 844 }, null, { touch: true });
  contexts.push(tvCtx, phoneACtx, phoneBCtx);
  const tv = await tvCtx.newPage();
  const a = await phoneACtx.newPage();
  const b = await phoneBCtx.newPage();
  for (const [name, page] of [["tv", tv], ["a", a], ["b", b]]) {
    page.setDefaultTimeout(30000);
    page.on("pageerror", (e) => errors.push(`${name}: ${String(e).slice(0, 160)}`));
  }

  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  const menu = await tv.evaluate(() => {
    const img = document.querySelector(".tvka__bgimg");
    const r = img?.getBoundingClientRect();
    return {
      src: img?.getAttribute("src") ?? "",
      complete: img?.complete ?? false,
      naturalW: img?.naturalWidth ?? 0,
      naturalH: img?.naturalHeight ?? 0,
      visible: r ? r.width > 100 && r.height > 100 : false,
    };
  });
  check(
    "TV-Hauptmenü: mainmenu.jpg als Keyart geladen und sichtbar",
    menu.src === "/assets/activity/mainmenu.jpg" && menu.complete && menu.naturalW === 1392 && menu.visible,
    JSON.stringify(menu),
  );
  await tv.screenshot({ path: path.join(OUT, "00-mainmenu-1920x1080.png") });

  await tv.locator('[data-act-menu="neu"]').click();
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  const code = (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
  await tv.locator("[data-act-mode='klassik']").click();
  await tv.waitForFunction(
    () => document.querySelector("[data-act-mode-anzeige]")?.getAttribute("data-act-mode-anzeige") === "klassik",
    null,
    { timeout: 8000 },
  );
  await joinPhone(a, code, "Nico");
  await joinPhone(b, code, "Selina");
  await pick(a, "feder", "messing");
  await pick(b, "laterne", "moos");
  await tv.waitForFunction(() => {
    const rows = [...document.querySelectorAll("[data-act-lobby-code] [data-act-player]")];
    return rows.length === 2 && rows.every((r) => r.getAttribute("data-act-player-ready") === "true");
  }, null, { timeout: 15000 });
  await tv.locator("[data-act-lobby-start]").click();
  await tv.waitForSelector("[data-act-tv-step='risiko']", { timeout: 15000 });
  await a.locator("[data-act-risiko='3']").waitFor({ state: "visible", timeout: 10000 });
  await a.locator("[data-act-risiko='3']").click();
  await tv.waitForSelector("[data-act-tv-step='karte']", { timeout: 10000 });
  await a.locator("[data-act-kartenruecken] svg[data-kartenruecken-thema]").waitFor({ state: "visible", timeout: 10000 });

  const tv1920 = await tv.evaluate(MEASURE);
  check(
    "TV 1920: Themen-Kartenrücken sichtbar, Brett-Hintergrund gesetzt, Schrift >= 28 px, kein Scrollen/Überlappen",
    tv1920.cardBack?.visible &&
      tv1920.cardBack.thema &&
      tv1920.cardBack.thema === tv1920.cardBack.svgThema &&
      tv1920.cardBack.viewBox === "0 0 660 880" &&
      tv1920.cardBack.w >= 60 &&
      tv1920.cardTextOverlap === false &&
      /board-topdown\.jpg/.test(tv1920.buehneBg) &&
      tv1920.minFont >= 28 &&
      tv1920.docScrollW <= tv1920.innerW &&
      tv1920.scrollH <= tv1920.clientH + 1,
    JSON.stringify(tv1920),
  );
  await tv.screenshot({ path: path.join(OUT, "01-karte-1920x1080.png") });

  const hand = await a.evaluate(() => {
    const wrap = document.querySelector("[data-act-kartenruecken]");
    const img = wrap?.querySelector("svg[data-kartenruecken-thema]");
    const r = img?.getBoundingClientRect();
    const visible = (el) => {
      const b = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return b.width > 1 && b.height > 1 && cs.visibility !== "hidden" && cs.display !== "none";
    };
    let minFont = 999;
    let minText = "";
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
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
    return {
      theme: img?.getAttribute("data-kartenruecken-thema") ?? "",
      viewBox: img?.getAttribute("viewBox") ?? "",
      wrapTheme: wrap?.getAttribute("data-kartenruecken-thema") ?? "",
      rect: r ? { w: Math.round(r.width), h: Math.round(r.height) } : null,
      minFont,
      minText,
      scrollH: document.scrollingElement.scrollHeight,
      clientH: document.scrollingElement.clientHeight,
      scrollW: document.scrollingElement.scrollWidth,
      innerW: window.innerWidth,
    };
  });
  check(
    "Handy 390: Themen-Kartenrücken sichtbar, Schrift >= 16 px, kein Scrollen",
    hand.theme === hand.wrapTheme &&
      hand.theme.length > 0 &&
      hand.viewBox === "0 0 660 880" &&
      (hand.rect?.w ?? 0) >= 48 &&
      hand.minFont >= 16 &&
      hand.scrollW <= hand.innerW &&
      hand.scrollH <= hand.clientH + 1,
    JSON.stringify(hand),
  );
  await a.screenshot({ path: path.join(OUT, "03-hand-kartenruecken-390x844.png"), fullPage: false });

  await tv.setViewportSize({ width: 1280, height: 720 });
  await tv.waitForTimeout(400);
  const tv1280 = await tv.evaluate(MEASURE);
  check(
    "TV 1280: Kartenrücken sichtbar, Text >= 28 px, kein Überlappen/Scrollen",
    tv1280.cardBack?.visible &&
      tv1280.cardTextOverlap === false &&
      tv1280.minFont >= 28 &&
      tv1280.docScrollW <= tv1280.innerW &&
      tv1280.scrollH <= tv1280.clientH + 1,
    JSON.stringify(tv1280),
  );
  await tv.screenshot({ path: path.join(OUT, "02-karte-1280x720.png") });

  // 2D-Rückfall: gleiche Keyart unter der Spielebene.
  const fbCtx = await makeContext(browser, { width: 1280, height: 720 }, tvToken, { noWebgl: true });
  contexts.push(fbCtx);
  const fb = await fbCtx.newPage();
  await fb.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await fb.waitForSelector("[data-act-tv-step='karte']", { timeout: 15000 });
  await fb.waitForSelector('[data-act-brett-holz="2d"]', { timeout: 10000 });
  const fbInfo = await fb.evaluate(() => {
    const holz = document.querySelector('[data-act-brett-holz="2d"]');
    const buehne = document.querySelector(".act-brett__buehne");
    const card = document.querySelector("[data-act-tv-kartenruecken]");
    return {
      ansicht: buehne?.getAttribute("data-act-brett-ansicht") ?? "",
      holzBg: holz ? getComputedStyle(holz).backgroundImage : "",
      cardBack: Boolean(
        card?.querySelector("svg[data-kartenruecken-thema]") &&
          card.getAttribute("data-kartenruecken-thema") ===
            card.querySelector("svg[data-kartenruecken-thema]").getAttribute("data-kartenruecken-thema"),
      ),
    };
  });
  check(
    "2D-Rückfall: board-topdown.jpg unter der Spielebene, Kartenrücken sichtbar",
    fbInfo.ansicht === "2d" && /board-topdown\.jpg/.test(fbInfo.holzBg) && fbInfo.cardBack,
    JSON.stringify(fbInfo),
  );
  await fb.screenshot({ path: path.join(OUT, "04-karte-2d-1280x720.png") });
  check("Keine Seitenfehler", errors.length === 0, errors.slice(0, 4).join(" | "));
  report = { ok: failed === 0, results };
} catch (error) {
  check("Ablauf", false, String(error?.stack ?? error).slice(0, 1200));
  report = { ok: false, results };
} finally {
  for (const ctx of contexts) await ctx?.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  await prisma.session.deleteMany({ where: { deviceName: { startsWith: "Activity-Keyart-Prüfung" } } }).catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
}
writeFileSync(path.join(OUT, "messung.json"), JSON.stringify(report, null, 2));
console.log(`\n${results.length - failed} von ${results.length} Prüfungen grün.`);
if (failed > 0) process.exit(1);
