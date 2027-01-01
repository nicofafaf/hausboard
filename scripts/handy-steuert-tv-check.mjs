#!/usr/bin/env node
/**
 * Handy steuert, Fernseher zeigt: Playwright-Prüfung für den neuen Einstieg.
 *
 * 1. TV öffnet hausnsu.de ("/") und landet auf der reinen Verbindungsseite
 *    /empfang: nur Code und QR, keine Kacheln, keine Bereichsmenüs. Neuladen
 *    zeigt denselben Code, der QR bleibt sichtbar. Messung bei 1280×720 und
 *    1920×1080 (Text ≥ 28 px, kein Scrollen, keine Überlappung).
 * 2. Admin-Handy scannt den QR, ist sofort in der Steuerung und sieht den
 *    Gast-Schalter. Ein neues Öffnen von "/" landet direkt in der Steuerung.
 * 3. Gast ohne Konto scannt denselben QR und ist sofort dabei, ohne
 *    Leitungs-Knöpfe. Am Handy: Text ≥ 16 px, Ziele ≥ 44 px, kein Querscrollen.
 * 4. Das Handy wählt Spiele, Activity, Haus, Essen und Einstellungen; der TV
 *    folgt jeweils. Die letzte Wahl bleibt gespeichert: nach Neuladen von "/"
 *    steht am Handy wieder Einstellungen aktiv, der TV bleibt dort.
 * 5. TV-Einstellungen (/tv/einstellungen): nur Anzeige, Text ≥ 28 px, kein
 *    Scrollen, keine Überlappung bei 1280×720 und 1920×1080.
 *
 * Aufruf: node scripts/handy-steuert-tv-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { PrismaClient } from "@prisma/client";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const OUT = path.join(process.cwd(), "screenshots", "handy-steuert-tv");
const REPORT = path.join(process.cwd(), "tmp", "handy-steuert-tv-check.json");
fs.mkdirSync(OUT, { recursive: true });
fs.mkdirSync(path.dirname(REPORT), { recursive: true });

const report = {
  generatedAt: new Date().toISOString(),
  base: "",
  checks: [],
  measurements: {},
  screenshots: [],
  failures: [],
};
let failed = 0;

function check(name, ok, detail = "") {
  report.checks.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${detail ? ` · ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
  if (!ok) {
    failed += 1;
    report.failures.push({ name, detail });
  }
}

async function shot(page, name) {
  const file = path.join(OUT, name);
  await page.screenshot({ path: file, fullPage: false });
  report.screenshots.push(path.relative(process.cwd(), file));
}

/** Text-, Ziel-, Überlappungs- und Overflow-Messung im sichtbaren Bereich. */
function measureInPage({ rootSelector, minFont, minTarget = 0 }) {
  const root = (rootSelector && document.querySelector(rootSelector)) || document.body;
  const visible = (el) => {
    if (!el || el.closest('[aria-hidden="true"], script, style, noscript, template')) return false;
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) <= 0.02) return false;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  };
  const rectOf = (el) => {
    const r = el.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom };
  };
  const overlap = (a, b) => {
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l);
    const h = Math.min(a.b, b.b) - Math.max(a.t, b.t);
    return w > 2 && h > 2 ? Math.round(w * h) : 0;
  };

  const texts = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode;
    const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
    if (!txt) continue;
    const el = node.parentElement;
    if (!el || !visible(el)) continue;
    if (texts.some((entry) => entry.el === el)) continue;
    const cs = getComputedStyle(el);
    texts.push({
      el,
      txt: txt.slice(0, 48),
      fs: parseFloat(cs.fontSize),
      rect: rectOf(el),
    });
  }
  const textEls = texts.map((entry) => entry.el);
  const overlaps = [];
  for (let i = 0; i < texts.length; i += 1) {
    for (let j = i + 1; j < texts.length; j += 1) {
      const a = texts[i];
      const b = texts[j];
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      const area = overlap(a.rect, b.rect);
      if (area > 0) overlaps.push({ a: a.txt, b: b.txt, area });
    }
  }

  const targets = [...root.querySelectorAll("a, button, input, select, textarea, summary, [role='button']")]
    .filter(visible)
    .map((el) => {
      const r = el.getBoundingClientRect();
      return {
        label: (el.getAttribute("aria-label") || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 36),
        w: Math.round(r.width),
        h: Math.round(r.height),
      };
    });
  const smallTargets = targets.filter((t) => t.w < minTarget || t.h < minTarget);
  const smallText = texts.filter((t) => t.fs < minFont);
  const minFontValue = texts.reduce((min, t) => Math.min(min, t.fs), 999);
  const minTargetW = targets.reduce((min, t) => Math.min(min, t.w), 9999);
  const minTargetH = targets.reduce((min, t) => Math.min(min, t.h), 9999);

  return {
    minFont: texts.length ? Math.round(minFontValue * 10) / 10 : null,
    minFontText: texts.sort((a, b) => a.fs - b.fs)[0]?.txt ?? null,
    smallText,
    targetCount: targets.length,
    minTargetW: targets.length ? minTargetW : null,
    minTargetH: targets.length ? minTargetH : null,
    smallTargets,
    overlaps,
    overflowX: Math.max(0, document.documentElement.scrollWidth - window.innerWidth),
    overflowY: Math.max(0, document.documentElement.scrollHeight - window.innerHeight),
    bodyScrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    bodyScrollH: document.documentElement.scrollHeight,
    innerH: window.innerHeight,
    rootVisible: visible(root),
  };
}

const kit = await startTvCheck({
  stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" },
}).catch((error) => {
  console.error(`FEHLER: ${error.message}`);
  process.exit(1);
});
report.base = kit.base;
const prisma = new PrismaClient({ datasourceUrl: kit.env.DATABASE_URL });
let browser = null;

try {
  await prisma.tvRemote.deleteMany({});
  await prisma.tvRemoteState.deleteMany({});
  await prisma.setting.deleteMany({ where: { key: "tv.guestControl" } });

  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });

  const newContext = async (options = {}) => {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: "de-DE",
      hasTouch: true,
      ...options,
    });
    await ctx.addInitScript(() => {
      try {
        localStorage.setItem("hausboard.welcome.seen.v1", "1");
      } catch {
        // Ohne Speicher bleibt der Zustand lokal.
      }
    });
    return ctx;
  };

  // ------------------------------------------------------------------ TV 1280
  const tvCtx = await newContext({
    viewport: { width: 1280, height: 720 },
    hasTouch: false,
    storageState: kit.states.TV_STATE,
  });
  const tv = await tvCtx.newPage();
  tv.setDefaultTimeout(30000);
  await tv.goto(`${kit.base}/`, { waitUntil: "domcontentloaded" });
  await tv.waitForURL((u) => u.pathname === "/empfang", { timeout: 15000 });
  await tv.waitForSelector("[data-tv-pair-code]", { timeout: 20000 });
  await tv.waitForSelector("[data-tv-pair-qr]", { timeout: 20000 });
  const code = (await tv.locator("[data-tv-connect-code]").first().getAttribute("data-tv-connect-code")) || "";
  const qrSrc = (await tv.locator("[data-tv-pair-qr]").first().getAttribute("src")) || "";
  const qrUrl = new URL(qrSrc, kit.base).searchParams.get("text") || "";
  const tvEntry = await tv.evaluate((selList) => {
    const vis = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden";
    };
    return {
      path: location.pathname,
      hasBar: vis(".tvbar"),
      hasKeys: vis(".tvkeys"),
      hasTiles: vis("[data-tvh-root], [data-tvt-root]"),
      hasGuestToggle: Boolean(document.querySelector("[data-tv-guest-toggle]")),
      hasQr: Boolean(document.querySelector("[data-tv-pair-qr]")),
      hasCode: Boolean(document.querySelector("[data-tv-pair-code]")),
      text: (document.body.innerText || "").replace(/\s+/g, " ").trim(),
    };
  }, []);
  report.measurements.empfang = {};
  check("TV öffnet / und landet auf der Verbindungsseite /empfang.", tvEntry.path === "/empfang", tvEntry.path);
  check(
    "TV-Verbindungsseite: nur Code und QR, keine Kacheln, keine Bereichsmenüs, kein Gast-Schalter.",
    tvEntry.hasQr && tvEntry.hasCode && !tvEntry.hasBar && !tvEntry.hasKeys && !tvEntry.hasTiles && !tvEntry.hasGuestToggle,
    tvEntry,
  );
  check("QR-Code am TV führt auf /verbinden und markiert Gäste (gast=1).", /\/verbinden\?code=\d{4}&gast=1$/.test(qrUrl), qrUrl);

  const measureTv = async (page, minFont, rootSelector) => {
    const m = await page.evaluate(measureInPage, { rootSelector, minFont, minTarget: 0 });
    return { ...m, _minFont: minFont };
  };

  // 1280×720
  let m = await measureTv(tv, 28, ".tvpair");
  report.measurements.empfang.tv1280 = m;
  await shot(tv, "tv-empfang-1280x720.png");
  check(
    "TV /empfang bei 1280×720: Text ≥ 28 px, keine Überlappung, kein Scrollen.",
    m.minFont >= 28 && m.smallText.length === 0 && m.overlaps.length === 0 && m.overflowX === 0 && m.overflowY === 0,
    { minFont: m.minFont, text: m.minFontText, overlaps: m.overlaps, overflowX: m.overflowX, overflowY: m.overflowY },
  );

  // Neuladen: derselbe Code, QR bleibt sichtbar.
  await tv.reload({ waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tv-pair-qr]", { timeout: 20000 });
  const codeNachReload = (await tv.locator("[data-tv-connect-code]").first().getAttribute("data-tv-connect-code")) || "";
  const qrNachReload = await tv.locator("[data-tv-pair-qr]").first().isVisible();
  check(
    "TV neu geladen: derselbe Code und QR bleibt sichtbar.",
    codeNachReload === code && code.length === 4 && qrNachReload,
    { vorher: code, nachher: codeNachReload, qr: qrNachReload },
  );

  // ------------------------------------------------------------- Admin-Handy
  const adminCtx = await newContext({ storageState: kit.states.AUTH_STATE });
  const admin = await adminCtx.newPage();
  admin.setDefaultTimeout(30000);
  await admin.goto(qrUrl, { waitUntil: "domcontentloaded" });
  await admin.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 30000 });
  await admin.waitForSelector('[data-tvrc][data-locked="false"]', { timeout: 20000 });
  const adminHatSchalter = (await admin.locator("[data-tvrc-guest-toggle]").count()) > 0;
  check("Admin-Handy scannt QR und ist sofort in der Steuerung, mit Gast-Schalter.", adminHatSchalter, { adminHatSchalter });
  await admin.goto(`${kit.base}/`, { waitUntil: "domcontentloaded" });
  await admin.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 15000 });
  check("Admin-Handy: neues Öffnen von / landet direkt in der Steuerung.", new URL(admin.url()).pathname === "/fernbedienung/steuern", admin.url());
  await adminCtx.close();

  // -------------------------------------------------------------- Gast-Handy
  const guestCtx = await newContext();
  const guest = await guestCtx.newPage();
  guest.setDefaultTimeout(30000);
  await guest.goto(qrUrl, { waitUntil: "domcontentloaded" });
  await guest.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 30000 });
  await guest.waitForSelector("[data-tvrc]", { timeout: 20000 });
  await guest.waitForFunction(
    () => document.querySelector("[data-tvrc]")?.getAttribute("data-locked") === "false",
    undefined,
    { timeout: 15000 },
  );
  await guest.waitForSelector("[data-tvrc-quick-btn]", { timeout: 15000 });
  const gast = await guest.evaluate(() => ({
    gastSchalter: document.querySelectorAll("[data-tvrc-guest]").length,
    gastToggle: document.querySelectorAll("[data-tvrc-guest-toggle]").length,
    aufgaben: document.querySelectorAll("[data-tvrc-tasks-open], [data-tvrc-open-offen]").length,
    verbundenHinweis: Boolean(document.querySelector("[data-tvrc-lost]")),
    quick: [...document.querySelectorAll("[data-tvrc-quick-btn]")].map((el) => el.getAttribute("data-tvrc-quick-btn")),
  }));
  check(
    "Gast scannt den QR und ist sofort dabei, ohne Konto.",
    gast.quick.length === 5 && gast.quick.includes("activity"),
    gast.quick,
  );
  check(
    "Gast sieht keine Leitungs-Knöpfe (kein Gast-Schalter, keine Aufgaben-Knöpfe).",
    gast.gastSchalter === 0 && gast.gastToggle === 0 && gast.aufgaben === 0 && gast.verbundenHinweis === false,
    gast,
  );

  const measurePhone = async (page) => {
    const res = await page.evaluate(measureInPage, { rootSelector: "[data-tvrc]", minFont: 16, minTarget: 44 });
    return res;
  };
  const phoneM = await measurePhone(guest);
  report.measurements.handy = phoneM;
  await shot(guest, "handy-steuerung-gast-390x844.png");
  check(
    "Handy-Steuerung bei 390×844: Text ≥ 16 px, Ziele ≥ 44 px, keine Überlappung, kein Querscrollen.",
    phoneM.minFont >= 16 &&
      phoneM.smallText.length === 0 &&
      phoneM.smallTargets.length === 0 &&
      phoneM.overlaps.length === 0 &&
      phoneM.overflowX === 0,
    {
      minFont: phoneM.minFont,
      minFontText: phoneM.minFontText,
      minTargetW: phoneM.minTargetW,
      minTargetH: phoneM.minTargetH,
      smallTargets: phoneM.smallTargets,
      overlaps: phoneM.overlaps.slice(0, 5),
      overflowX: phoneM.overflowX,
      scrollH: phoneM.bodyScrollH,
    },
  );

  // -------------------------------------------------------- Handy wählt, TV folgt
  const ziele = [
    ["spiele", "/tv/spiele"],
    ["activity", "/tv/activity"],
    ["haus", "/tv/haus"],
    ["essen", "/tv/essen"],
    ["einstellungen", "/tv/einstellungen"],
  ];
  const folge = [];
  for (const [id, pfad] of ziele) {
    await guest.locator(`[data-tvrc-quick-btn="${id}"]`).click();
    let erreicht = "";
    try {
      await tv.waitForURL((u) => u.pathname === pfad, { timeout: 8000 });
      erreicht = new URL(tv.url()).pathname;
      // Die neue TV-Seite braucht einen Moment, bis ihre Brücke wieder hört.
      await tv.waitForTimeout(800);
    } catch {
      erreicht = new URL(tv.url()).pathname;
    }
    folge.push({ id, erwartet: pfad, erreicht });
  }
  report.measurements.folge = folge;
  check(
    "Handy wählt Spiele, Activity, Haus, Essen, Einstellungen; der TV folgt jedem Ziel.",
    folge.every((eintrag) => eintrag.erreicht === eintrag.erwartet),
    folge,
  );

  // Einstellungen am TV: Inhalt, Maße, kein Scrollen, keine Überlappung.
  await tv.waitForSelector("[data-tv-einstellungen]", { timeout: 15000 });
  const settingsText = (await tv.locator("[data-tv-einstellungen]").innerText()).replace(/\s+/g, " ").trim();
  check(
    "TV zeigt Einstellungen als reine Anzeige (Handy, Gäste, Letzte Wahl, Ruhebildschirm).",
    ["Handy", "Gäste", "Letzte Wahl", "Ruhebildschirm"].every((wort) => settingsText.includes(wort)),
    settingsText,
  );
  m = await measureTv(tv, 28, "[data-tv-einstellungen]");
  report.measurements.einstellungen = { tv1280: m };
  await shot(tv, "tv-einstellungen-1280x720.png");
  check(
    "TV-Einstellungen bei 1280×720: Text ≥ 28 px, keine Überlappung, kein Scrollen.",
    m.minFont >= 28 && m.smallText.length === 0 && m.overlaps.length === 0 && m.overflowX === 0 && m.overflowY === 0,
    { minFont: m.minFont, text: m.minFontText, overlaps: m.overlaps, overflowX: m.overflowX, overflowY: m.overflowY },
  );

  // Letzte Wahl bleibt gespeichert: Handy neu über / öffnen.
  await guest.goto(`${kit.base}/`, { waitUntil: "domcontentloaded" });
  await guest.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 15000 });
  await guest.waitForSelector('[data-tvrc-quick-btn="einstellungen"][data-active="true"]', { timeout: 15000 });
  const gespeichert = await guest.evaluate(() => ({
    choice: document.querySelector("[data-tvrc]")?.getAttribute("data-tvrc-last-choice"),
    active: document.querySelector('[data-tvrc-quick-btn="einstellungen"]')?.getAttribute("data-active"),
    pfad: location.pathname,
  }));
  check(
    "Letzte Wahl bleibt gespeichert: neues Öffnen von / landet in der Steuerung mit Einstellungen aktiv.",
    gespeichert.pfad === "/fernbedienung/steuern" &&
      gespeichert.choice === "/tv/einstellungen" &&
      gespeichert.active === "true" &&
      new URL(tv.url()).pathname === "/tv/einstellungen",
    gespeichert,
  );
  const phoneLetzte = await measurePhone(guest);
  report.measurements.handyLetzteWahl = phoneLetzte;
  await shot(guest, "handy-steuerung-letzte-wahl-390x844.png");
  check(
    "Handy-Steuerung mit letzter Wahl: Text ≥ 16 px, Ziele ≥ 44 px, kein Querscrollen.",
    phoneLetzte.minFont >= 16 &&
      phoneLetzte.smallText.length === 0 &&
      phoneLetzte.smallTargets.length === 0 &&
      phoneLetzte.overflowX === 0,
    {
      minFont: phoneLetzte.minFont,
      minTargetH: phoneLetzte.minTargetH,
      smallTargets: phoneLetzte.smallTargets,
      overflowX: phoneLetzte.overflowX,
    },
  );

  // ------------------------------------------------------------- TV 1920×1080
  await tv.setViewportSize({ width: 1920, height: 1080 });
  await tv.goto(`${kit.base}/empfang`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tv-pair-code]", { timeout: 20000 });
  await tv.waitForSelector("[data-tv-pair-qr]", { timeout: 20000 });
  m = await measureTv(tv, 28, ".tvpair");
  report.measurements.empfang.tv1920 = m;
  await shot(tv, "tv-empfang-1920x1080.png");
  check(
    "TV /empfang bei 1920×1080: Text ≥ 28 px, keine Überlappung, kein Scrollen.",
    m.minFont >= 28 && m.smallText.length === 0 && m.overlaps.length === 0 && m.overflowX === 0 && m.overflowY === 0,
    { minFont: m.minFont, text: m.minFontText, overlaps: m.overlaps, overflowX: m.overflowX, overflowY: m.overflowY },
  );

  await tv.goto(`${kit.base}/tv/einstellungen`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-tv-einstellungen]", { timeout: 15000 });
  m = await measureTv(tv, 28, "[data-tv-einstellungen]");
  report.measurements.einstellungen.tv1920 = m;
  await shot(tv, "tv-einstellungen-1920x1080.png");
  check(
    "TV-Einstellungen bei 1920×1080: Text ≥ 28 px, keine Überlappung, kein Scrollen.",
    m.minFont >= 28 && m.smallText.length === 0 && m.overlaps.length === 0 && m.overflowX === 0 && m.overflowY === 0,
    { minFont: m.minFont, text: m.minFontText, overlaps: m.overlaps, overflowX: m.overflowX, overflowY: m.overflowY },
  );

  // Design-Regeln in den neuen CSS-Dateien.
  const neuenCss = [
    "components/tv/tv-einstellungen.css",
    "components/tv/tv-remote-start.css",
    "components/tv/tvpair.css",
  ];
  const cssText = neuenCss.map((file) => fs.readFileSync(file, "utf8")).join("\n");
  check(
    "Neue CSS-Regeln ohne :has(), color-mix() und Subgrid.",
    !cssText.includes(":has(") && !cssText.includes("color-mix(") && !cssText.includes("subgrid"),
  );

  await guestCtx.close();
  await tvCtx.close();
} catch (error) {
  check("Ablauf ohne Ausnahme", false, String(error?.stack || error).slice(0, 1200));
} finally {
  await prisma.tvRemote.deleteMany({}).catch(() => undefined);
  await prisma.tvRemoteState.deleteMany({}).catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
  if (browser) await browser.close().catch(() => undefined);
  await kit.cleanup().catch(() => undefined);
  report.ok = failed === 0;
  fs.writeFileSync(REPORT, JSON.stringify(report, null, 2));
  console.log(`\n${report.checks.length} Prüfungen, ${failed} Fehler. Bericht: ${path.relative(process.cwd(), REPORT)}`);
  process.exit(failed === 0 ? 0 : 1);
}
