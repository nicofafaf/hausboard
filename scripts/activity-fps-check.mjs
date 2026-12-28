#!/usr/bin/env node
/**
 * Echte fps-Messung für Activity am TV: 2D-Rückfall und 3D-Ebene, je bei
 * 1920×1080 und 1280×720, auf dem Brett (Wurfschritt) und während des Zooms
 * (Figur läuft). Werkzeug: requestAnimationFrame-Sampler im headless Chromium
 * (Playwright) mit Median der Frame-Abstände; keine Schätzung.
 *
 * Server mit HAUSBOARD_TEST_WURF=6 starten, damit die Figur sechs Felder läuft.
 */
import { PrismaClient } from "@prisma/client";
import { createHash, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://127.0.0.1:3027";
const OUT = process.env.OUT ?? path.join("screenshots", "activity", "fps");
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
  } catch {}
}
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient();
const hash = (token) => createHash("sha256").update(`${process.env.SESSION_SECRET ?? ""}:${token}`).digest("hex");
const SESSIONS = [];
async function createTvSession() {
  const token = randomBytes(32).toString("base64url");
  await prisma.session.create({
    data: {
      tokenHash: hash(token),
      personId: null,
      role: "TV",
      deviceName: "Activity-FPS-Prüfung",
      expiresAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
      remembered: true,
    },
  });
  SESSIONS.push(token);
  return token;
}
const LAUNCH_ENV = { ...process.env };
if (existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
  LAUNCH_ENV.LD_LIBRARY_PATH =
    "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
}
if (existsSync("/tmp/fonts.conf")) LAUNCH_ENV.FONTCONFIG_FILE = "/tmp/fonts.conf";
const browser = await chromium.launch({
  headless: true,
  args: [
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
  ],
  env: LAUNCH_ENV,
});
const contexts = [];
const results = [];
let failed = 0;

async function makeContext(viewport, token, noWebgl) {
  const ctx = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    locale: "de-DE",
    ...(noWebgl ? {} : {}),
  });
  if (token) await ctx.addCookies([{ name: "hausboard_tv", value: token, url: BASE, httpOnly: true, sameSite: "Lax" }]);
  if (noWebgl) {
    await ctx.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...args) {
        if (/webgl/i.test(String(type))) return null;
        return original.call(this, type, ...args);
      };
    });
  }
  contexts.push(ctx);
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
const INSTALL_SAMPLER = () => {
  if (window.__fps?.raf) cancelAnimationFrame(window.__fps.raf);
  window.__fps = { active: false, last: 0, deltas: [], raf: 0 };
  const loop = (t) => {
    if (window.__fps.active) {
      if (window.__fps.last > 0) window.__fps.deltas.push(t - window.__fps.last);
      window.__fps.last = t;
    }
    window.__fps.raf = requestAnimationFrame(loop);
  };
  window.__fps.raf = requestAnimationFrame(loop);
};
async function measureFrames(page, ms) {
  if (!(await page.evaluate(() => Boolean(window.__fps?.raf)))) {
    await page.evaluate(INSTALL_SAMPLER);
  }
  await page.evaluate(() => {
    window.__fps.active = true;
    window.__fps.last = 0;
    window.__fps.deltas = [];
  });
  await page.waitForTimeout(ms);
  const raw = await page.evaluate(() => {
    window.__fps.active = false;
    return window.__fps.deltas.slice();
  });
  const sorted = [...raw].sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor(sorted.length / 2)] : 0;
  const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
  const sum = raw.reduce((a, b) => a + b, 0);
  const avg = raw.length ? sum / raw.length : 0;
  return {
    frames: raw.length,
    dauerMs: Math.round(sum),
    medianFrameMs: Number(median.toFixed(2)),
    p95FrameMs: Number(p95.toFixed(2)),
    medianFps: median > 0 ? Number((1000 / median).toFixed(1)) : 0,
    avgFps: avg > 0 ? Number((1000 / avg).toFixed(1)) : 0,
    slowFramesOver33ms: raw.filter((d) => d > 33.4).length,
  };
}
async function runScenario(mode, width, height) {
  const tvCtx = await makeContext({ width, height }, await createTvSession(), mode === "2d");
  const p1Ctx = await makeContext({ width: 390, height: 844 }, null, false);
  const p2Ctx = await makeContext({ width: 390, height: 844 }, null, false);
  const tv = await tvCtx.newPage();
  const a = await p1Ctx.newPage();
  const b = await p2Ctx.newPage();
  await tv.goto(`${BASE}/tv/activity`, { waitUntil: "domcontentloaded" });
  await tv.waitForSelector("[data-act-tv-phase='menue']", { timeout: 30000 });
  await tv.locator('[data-act-menu="neu"]').click();
  await tv.waitForSelector("[data-act-tv-phase='lobby']", { timeout: 15000 });
  const code = (await tv.locator("[data-act-lobby-code]").first().getAttribute("data-act-lobby-code")) ?? "";
  await joinPhone(a, code, "Nico");
  await joinPhone(b, code, "Selina");
  await pick(a, "feder", "messing");
  await pick(b, "laterne", "moos");
  await tv.waitForFunction(
    () => {
      const rows = [...document.querySelectorAll("[data-act-lobby-code] [data-act-player]")];
      return rows.length === 2 && rows.every((r) => r.getAttribute("data-act-player-ready") === "true");
    },
    null,
    { timeout: 15000 },
  );
  await tv.locator("[data-act-lobby-start]").click();
  await tv.waitForSelector("[data-act-tv-step='wurf']", { timeout: 15000 });
  await tv.waitForFunction(
    (want) => document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-ansicht") === want,
    mode === "2d" ? "2d" : "3d",
    { timeout: 15000 },
  );
  const ansicht = await tv.locator("[data-act-brett-ansicht]").getAttribute("data-act-brett-ansicht");
  if (mode === "3d") {
    await tv.waitForFunction(
      () => Number(document.querySelector("[data-act-brett-ansicht]")?.getAttribute("data-act-brett-drawcalls") ?? 0) > 0,
      null,
      { timeout: 15000 },
    );
  }
  // Kurze Beruhigung nach dem ersten Bild (Shader/3D-Start), dann erst die
  // Messung des laufenden Bretts; Start-Ruckler stehen getrennt im Bericht.
  await tv.waitForTimeout(500);
  const brett = await measureFrames(tv, 2000);
  await a.locator("[data-act-wurf]").click();
  await tv.waitForSelector("[data-act-tv-step='laufen']", { timeout: 10000 });
  const zoomAktiv = await tv.evaluate((want) => {
    const buehne = document.querySelector("[data-act-brett-ansicht]");
    const szene = document.querySelector("[data-act-brett-szene]");
    const feld = document.querySelector("[data-act-brett-feld-fokus='true']");
    return {
      zoom: buehne?.getAttribute("data-act-brett-zoom") ?? "",
      transform: szene ? getComputedStyle(szene).transform : "",
      feldFokus: Boolean(feld),
      feldAnimation: feld ? getComputedStyle(feld, "::after").animationName : "",
    };
  }, mode);
  const zoom = await measureFrames(tv, 1900);
  return { mode, viewport: `${width}x${height}`, ansicht, zoomAktiv, brett, zoom };
}

try {
  for (const [mode, width, height] of [
    ["3d", 1920, 1080],
    ["3d", 1280, 720],
    ["2d", 1920, 1080],
    ["2d", 1280, 720],
  ]) {
    const result = await runScenario(mode, width, height);
    const ok = result.ansicht === mode && result.brett.medianFps >= 50 && result.zoom.medianFps >= 50;
    if (!ok) failed += 1;
    results.push({ ...result, ok });
    console.log(
      `${ok ? "OK  " : "FAIL"} ${mode.toUpperCase()} ${result.viewport} · Brett Median ${result.brett.medianFps} fps (${result.brett.frames} Frames, Median ${result.brett.medianFrameMs} ms) · Zoom Median ${result.zoom.medianFps} fps (${result.zoom.frames} Frames, Median ${result.zoom.medianFrameMs} ms) · ansicht=${result.ansicht} zoom=${result.zoomAktiv.zoom} feld=${result.zoomAktiv.feldFokus} anim=${result.zoomAktiv.feldAnimation || "-"}`,
    );
    for (const ctx of contexts.splice(0)) await ctx.close().catch(() => undefined);
  }
} catch (error) {
  failed += 1;
  console.error("ABLAUF FEHLER", String(error?.stack ?? error).slice(0, 1200));
} finally {
  for (const ctx of contexts) await ctx?.close().catch(() => undefined);
  await browser.close().catch(() => undefined);
  await prisma.session.deleteMany({ where: { deviceName: { startsWith: "Activity-FPS-Prüfung" } } }).catch(() => undefined);
  await prisma.$disconnect().catch(() => undefined);
}
writeFileSync(
  path.join(OUT, "messung.json"),
  JSON.stringify(
    {
      tool: "Playwright headless Chromium, requestAnimationFrame-Sampler, Median der Frame-Abstände",
      ok: failed === 0,
      results,
    },
    null,
    2,
  ),
);
if (failed > 0) process.exit(1);
