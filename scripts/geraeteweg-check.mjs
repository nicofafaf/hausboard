#!/usr/bin/env node
/**
 * Geräteweg am TV: von null bis zum steuernden Fernseher, ohne Bewohner-Konto.
 *
 * Der Unterschied zu `gaeste-freigabe-check`: Der TV ist hier kein angemeldeter
 * Bewohner, sondern ein frischer Browser ohne jedes Konto. Er bekommt beim
 * Öffnen von /tv/koppeln das TV-Geräte-Cookie (`hausboard_tv`, 180 Tage) und
 * tritt damit als TV-Gerät auf. Das Handy verbindet sich über den QR-Weg
 * (`/verbinden?code=…`) wie ein Bewohner.
 *
 * Sätze:
 *  - Wenn ich am TV /tv/koppeln ohne Konto öffne, dann bekommt das Gerät das
 *    TV-Cookie (180 Tage), sieht einen 4-stelligen Code mit QR-Code und den
 *    Gastschalter, und /verbinden leitet es als TV-Gerät auf /tv um.
 *  - Wenn das Handy /verbinden?code=… öffnet, dann tritt es bei und landet auf
 *    /fernbedienung/steuern; der TV wechselt von selbst auf die Bühne /tv.
 *  - Karte wählen: „Spiele“ am Handy → TV auf /tv/spiele.
 *  - Gast freigeben: Schalter am Handy → TV zeigt „Gäste dürfen steuern“; ein
 *    Gast ohne Konto tritt bei und darf steuern.
 *  - Gast sperren: Schalter am Handy → TV zeigt „Gäste sind gesperrt“, der Gast
 *    liest die Sperre.
 *  - Aufräumen: Testkopplungen und das TV-Testgerät sind danach weg.
 *
 * Aufruf: node scripts/geraeteweg-check.mjs (eigener Prüf-Server, lokal)
 * oder alle TV-Prüfungen: npm run check:tv
 *
 * Gegen die Live-Seite (Cloud-Prüfung):
 *   LIVE_BASE=https://hausnsu.de LIVE_ADMIN_STATE=tmp/am-live-state.json node scripts/geraeteweg-check.mjs
 * (Test-Handys tragen „HausBoard-Test-Handy/1.0 (geraeteweg)“ und werden am Ende
 *  über DELETE /api/tv/remote/testgeraete entfernt; das TV-Testgerät meldet sich
 *  über DELETE /api/tv/geraet ab.)
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { ensureChromium, startTvCheck } from "./lib/tv-check-env.mjs";

const GESPERRT = "Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.";
const results = [];
const failures = [];
const metrics = {};

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function waitFor(fn, timeoutMs = 8000, stepMs = 100) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return true;
    await sleep(stepMs);
  }
  return false;
}

const LIVE_BASE = process.env.LIVE_BASE ? process.env.LIVE_BASE.replace(/\/+$/, "") : null;
const LIVE = LIVE_BASE !== null;
const LIVE_ADMIN_STATE = process.env.LIVE_ADMIN_STATE ?? "tmp/am-live-state.json";
const TEST_HANDY_UA = "HausBoard-Test-Handy/1.0 (geraeteweg)";
const OUT_DIR = path.join("screenshots", "geraeteweg");
const LIVE_OUT_DIR = path.join("tmp", "geraeteweg-live");

if (LIVE && !fs.existsSync(LIVE_ADMIN_STATE)) {
  console.error(`FEHLER: Admin-Zustand fehlt: ${LIVE_ADMIN_STATE}`);
  process.exit(1);
}

let kit = null;
let prisma = null;
let base;
let AUTH_STATE;
if (LIVE) {
  base = LIVE_BASE;
  AUTH_STATE = LIVE_ADMIN_STATE;
} else {
  kit = await startTvCheck({ stateSpecs: { AUTH_STATE: "admin" } }).catch((err) => {
    console.error(`FEHLER: ${err.message}`);
    process.exit(1);
  });
  base = kit.base;
  AUTH_STATE = kit.states.AUTH_STATE;
  prisma = new PrismaClient({ datasourceUrl: kit.env.DATABASE_URL });
}
fs.mkdirSync(LIVE ? LIVE_OUT_DIR : OUT_DIR, { recursive: true });
const OUT = LIVE ? LIVE_OUT_DIR : OUT_DIR;

async function neuerKontext(browser, { storageState, viewport, userAgent }) {
  const ctx = await browser.newContext({
    viewport,
    ...(storageState ? { storageState } : {}),
    ...(userAgent ? { userAgent } : {}),
  });
  await ctx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // Ohne Speicher bleibt der Zustand lokal.
    }
  });
  return ctx;
}

const textVon = (page, sel) =>
  page.evaluate((s) => (document.querySelector(s)?.textContent ?? "").replace(/\s+/g, " ").trim(), sel);
const guestStand = (page, sel) =>
  page.evaluate((s) => document.querySelector(s)?.getAttribute("data-guest-allowed") ?? null, sel);

async function adminAufraeumen(browser, aktion) {
  const ctx = await browser.newContext({ storageState: AUTH_STATE });
  const page = await ctx.newPage();
  try {
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
    return await page.evaluate(async (method) => {
      const r = await fetch("/api/tv/remote/testgeraete", { method, cache: "no-store" });
      const body = await r.json().catch(() => null);
      return { status: r.status, body };
    }, aktion);
  } finally {
    await ctx.close().catch(() => undefined);
  }
}

let browser;
const geraete = { tvCtx: null, handyCtx: null, gastCtx: null };
const pageErrors = [];
try {
  await ensureChromium();
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const vorher = LIVE ? await adminAufraeumen(browser, "GET") : null;

  // ------------------------------------------------- 1. TV-Gerät ohne Konto ---
  const tvCtx = await neuerKontext(browser, { viewport: { width: 1280, height: 720 } });
  geraete.tvCtx = tvCtx;
  const tv = await tvCtx.newPage();
  tv.on("pageerror", (e) => pageErrors.push(`TV: ${String(e).slice(0, 160)}`));
  const tvRes = await tv.goto(`${base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  // Das Geräte-Cookie kommt leise beim Öffnen der TV-Seite (POST /api/tv/geraet).
  const cookieDa = await waitFor(
    async () => (await tvCtx.cookies(base)).some((c) => c.name === "hausboard_tv" && c.value.length > 20),
    8000,
    150,
  );
  // Der Gastschalter kommt einen Moment nach dem Code (GET /api/tv/remote/guest).
  await tv.waitForFunction(
    () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") !== "unknown",
    undefined,
    { timeout: 10000 },
  ).catch(() => undefined);
  const cookies = await tvCtx.cookies(base);
  const tvCookie = cookies.find((c) => c.name === "hausboard_tv") ?? null;
  const jetzt = Date.now() / 1000;
  const code1 = (await tv.locator("[data-tv-connect-code]").innerText()).replace(/\D/g, "").slice(0, 4);
  const qrSrc = (await tv.locator("[data-tv-pair-qr]").getAttribute("src").catch(() => "")) ?? "";
  const tvBild = await tv.evaluate(() => ({
    code: (document.querySelector("[data-tv-connect-code]")?.textContent ?? "").replace(/\D/g, "").slice(0, 4),
    qr: Boolean(document.querySelector("[data-tv-pair-qr]")),
    gast: document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") ?? null,
    zustand: (document.querySelector("[data-tv-guest-state]")?.textContent ?? "").trim(),
    scrollH: document.documentElement.scrollHeight,
    innerH: innerHeight,
  }));
  const tvDeviceOk =
    tvRes?.status() === 200 &&
    cookieDa &&
    tvCookie !== null &&
    tvCookie.httpOnly === true &&
    tvCookie.expires - jetzt >= 170 * 86400 &&
    code1.length === 4 &&
    qrSrc.startsWith("/api/qr?text=") &&
    decodeURIComponent(qrSrc).includes(`/verbinden?code=${code1}`) &&
    tvBild.qr === true &&
    tvBild.gast !== "unknown" &&
    tvBild.scrollH <= tvBild.innerH;
  metrics.tvGeraet = {
    status: tvRes?.status(),
    cookie: tvCookie ? { name: tvCookie.name, httpOnly: tvCookie.httpOnly, tage: Math.round((tvCookie.expires - jetzt) / 86400) } : null,
    code: code1,
    qr: qrSrc.slice(0, 70),
    bild: tvBild,
  };
  await tv.screenshot({ path: path.join(OUT, "koppeln-tv-1280x720.png") });
  check(
    "Wenn ich am TV /tv/koppeln ohne Konto öffne, dann tritt das Gerät als TV-Gerät auf: Es bekommt das TV-Cookie (180 Tage), sieht einen 4-stelligen Code mit QR-Code und den Gastschalter, und die Seite scrollt nicht.",
    tvDeviceOk,
    metrics.tvGeraet,
  );

  // Als TV-Gerät erkannt: /verbinden leitet auf /tv um (kein Bewohner-Beitritt).
  await tv.goto(`${base}/verbinden?code=${code1}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForTimeout(300);
  const tvVerbindenPfad = new URL(tv.url()).pathname;
  metrics.tvAlsGeraet = { verbindenPfad: tvVerbindenPfad, tvKoppelnUrl: `${base}/tv/koppeln` };
  check(
    "Wenn das TV-Gerät /verbinden öffnet, dann wird es als TV-Gerät erkannt und auf /tv umgeleitet, statt als Bewohner beizutreten.",
    tvVerbindenPfad === "/tv",
    metrics.tvAlsGeraet,
  );
  await tv.goto(`${base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  const code = (await tv.locator("[data-tv-connect-code]").innerText()).replace(/\D/g, "").slice(0, 4);

  // ------------------------------------ 2. Handy über /verbinden beitreten ----
  const handyCtx = await neuerKontext(browser, {
    storageState: AUTH_STATE,
    viewport: { width: 390, height: 844 },
    ...(LIVE ? { userAgent: TEST_HANDY_UA } : {}),
  });
  geraete.handyCtx = handyCtx;
  const handy = await handyCtx.newPage();
  handy.on("pageerror", (e) => pageErrors.push(`Handy: ${String(e).slice(0, 160)}`));
  await handy.goto(`${base}/verbinden?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  let handyZiel = "";
  try {
    await handy.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 30000 });
    handyZiel = new URL(handy.url()).pathname;
  } catch {
    handyZiel = new URL(handy.url()).pathname;
  }
  await handy.waitForSelector("[data-tvrc]", { timeout: 15000 });
  await handy.waitForFunction(
    () => document.querySelector("[data-tvrc-guest]")?.getAttribute("data-guest-allowed") !== "unknown",
    undefined,
    { timeout: 10000 },
  );
  const handyBild = await handy.evaluate(() => ({
    pfad: location.pathname,
    gast: document.querySelector("[data-tvrc-guest]")?.getAttribute("data-guest-allowed") ?? null,
    karten: [...document.querySelectorAll("[data-tvrc-card]")].map((el) => el.getAttribute("data-tvrc-card")),
  }));

  // Der TV wechselt nach dem Beitritt von selbst auf die Bühne.
  try {
    await tv.waitForURL((u) => u.pathname === "/tv", { timeout: 15000 });
  } catch {
    // gleich ausgewertet
  }
  await tv.waitForSelector("[data-tvh-root], [data-tvs-root]", { timeout: 15000 }).catch(() => undefined);
  await tv.waitForTimeout(600);
  const tvNachBeitritt = new URL(tv.url()).pathname;
  await handy.screenshot({ path: path.join(OUT, "fernbedienung-handy-390x844.png") });
  await tv.screenshot({ path: path.join(OUT, "nach-beitritt-tv-1280x720.png") });
  metrics.beitritt = { handy: handyBild, handyZiel, tvPfad: tvNachBeitritt, code };
  check(
    "Wenn das Handy über den QR-Weg /verbinden?code=… beitritt, dann landet es auf /fernbedienung/steuern mit Karten, und der TV wechselt von selbst auf die Bühne /tv.",
    handyZiel === "/fernbedienung/steuern" &&
      handyBild.pfad === "/fernbedienung/steuern" &&
      handyBild.gast !== "unknown" &&
      handyBild.karten.includes("spiele") &&
      handyBild.karten.includes("heute") &&
      tvNachBeitritt === "/tv",
    metrics.beitritt,
  );

  // ------------------------------------------------------- 3. Karte wählen -----
  const tKarte = Date.now();
  await handy.locator('[data-tvrc-card="spiele"]').click();
  let tvSpiele = "";
  try {
    await tv.waitForURL((u) => u.pathname === "/tv/spiele", { timeout: 3000 });
    tvSpiele = new URL(tv.url()).pathname;
  } catch {
    tvSpiele = new URL(tv.url()).pathname;
  }
  const karteMs = Date.now() - tKarte;
  await tv.waitForTimeout(900);
  const tvSpieleText = (await tv.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").trim();
  metrics.karte = { karte: "spiele", tvPfad: tvSpiele, ms: karteMs, text: tvSpieleText.slice(0, 90) };
  await tv.screenshot({ path: path.join(OUT, "karte-spiele-tv-1280x720.png") });
  check(
    "Wenn das gekoppelte Handy die Karte „Spiele“ drückt, dann wechselt der TV auf /tv/spiele (unter 1,5 s) und zeigt die Spiele („FamilieParty“, „Activity“ …).",
    tvSpiele === "/tv/spiele" && karteMs < 1500 && tvSpieleText.includes("Spiele") && tvSpieleText.includes("Activity"),
    metrics.karte,
  );

  // ------------------------------------------ 4. Gast freigeben und sperren ----
  await tv.goto(`${base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  await tv.waitForFunction(
    () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") !== "unknown",
    undefined,
    { timeout: 10000 },
  );
  const codeGast = (await tv.locator("[data-tv-connect-code]").innerText()).replace(/\D/g, "").slice(0, 4);

  const handyToggle = handy.locator("[data-tvrc-guest-toggle]");
  const handyErlaubt = async () => (await guestStand(handy, "[data-tvrc-guest]")) === "true";
  const setzeGast = async (ziel) => {
    const jetztErlaubt = await handyErlaubt();
    if (jetztErlaubt === ziel) return;
    await handyToggle.click();
    await handy.waitForFunction(
      (w) => document.querySelector("[data-tvrc-guest]")?.getAttribute("data-guest-allowed") === w,
      ziel ? "true" : "false",
      { timeout: 8000 },
    );
  };

  // Ausgangslage herstellen: gesperrt.
  await setzeGast(false);
  await tv.waitForFunction(
    () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "false",
    undefined,
    { timeout: 10000 },
  );

  // Freigeben am Handy → TV zieht nach.
  const tFrei = Date.now();
  await setzeGast(true);
  let tvFrei = false;
  try {
    await tv.waitForFunction(
      () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "true",
      undefined,
      { timeout: 8000 },
    );
    tvFrei = true;
  } catch {
    tvFrei = false;
  }
  const tvFreiMs = Date.now() - tFrei;
  const tvFreiText = { zustand: await textVon(tv, "[data-tv-guest-state]"), knopf: await textVon(tv, "[data-tv-guest-toggle]") };
  const handyFreiText = { zustand: await textVon(handy, "[data-tvrc-guest-state]"), knopf: await textVon(handy, "[data-tvrc-guest-toggle]") };
  await tv.screenshot({ path: path.join(OUT, "gast-frei-tv-koppeln-1280x720.png") });

  // Gast ohne Konto tritt über /verbinden bei und darf steuern.
  const gastCtx = await neuerKontext(browser, {
    viewport: { width: 390, height: 844 },
    ...(LIVE ? { userAgent: TEST_HANDY_UA } : {}),
  });
  geraete.gastCtx = gastCtx;
  const gast = await gastCtx.newPage();
  gast.on("pageerror", (e) => pageErrors.push(`Gast: ${String(e).slice(0, 160)}`));
  await gast.goto(`${base}/verbinden?code=${codeGast}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  // Ein Gast ohne Konto sagt am QR-Weg einmal seinen Namen („Gast“).
  await gast.waitForSelector("[data-verbinden-name-input]", { timeout: 8000 }).catch(() => undefined);
  if ((await gast.locator("[data-verbinden-name-input]").count()) > 0) {
    await gast.locator("[data-verbinden-name-input]").fill("Gast");
    await gast.locator("[data-verbinden-name-submit]").click();
  }
  let gastPfad = "";
  try {
    await gast.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 15000 });
    gastPfad = new URL(gast.url()).pathname;
  } catch {
    gastPfad = new URL(gast.url()).pathname;
  }
  let gastFrei = { pfad: gastPfad, locked: null, schalter: null };
  if (gastPfad === "/fernbedienung/steuern") {
    await gast.waitForSelector("[data-tvrc]", { timeout: 10000 }).catch(() => undefined);
    await waitFor(async () => (await gast.evaluate(() => document.querySelector("[data-tvrc]")?.getAttribute("data-locked"))) === "false", 4000);
    gastFrei = await gast.evaluate(() => ({
      pfad: location.pathname,
      locked: document.querySelector("[data-tvrc]")?.getAttribute("data-locked") ?? null,
      schalter: document.querySelectorAll("[data-tvrc-guest]").length,
    }));
  }
  metrics.freigabe = { tvFrei, tvFreiMs, tvFreiText, handyFreiText, gast: gastFrei };
  check(
    "Wenn ich am Handy „Gast freigeben“ drücke, dann zeigt der TV binnen 8 s „Gäste dürfen steuern“ mit dem Knopf „Gäste sperren“, und ein Gast ohne Konto tritt über /verbinden bei und darf steuern (ohne Gastschalter).",
    tvFrei &&
      tvFreiText.zustand === "Gäste dürfen steuern" &&
      tvFreiText.knopf === "Gäste sperren" &&
      handyFreiText.zustand === "Gäste dürfen den TV steuern." &&
      handyFreiText.knopf === "Gäste sperren" &&
      gastFrei.pfad === "/fernbedienung/steuern" &&
      gastFrei.locked === "false" &&
      gastFrei.schalter === 0,
    metrics.freigabe,
  );

  // Der Gast tritt bei → der TV wechselt auf /tv. Für den Schalter wieder
  // zurück auf /tv/koppeln (gleiches Gerät, gleiches Cookie).
  await tv.goto(`${base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  await tv.waitForFunction(
    () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") !== "unknown",
    undefined,
    { timeout: 10000 },
  );

  // Sperren am Handy → TV und Gast ziehen nach.
  const tSperre = Date.now();
  await setzeGast(false);
  let tvGesperrt = false;
  try {
    await tv.waitForFunction(
      () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "false",
      undefined,
      { timeout: 8000 },
    );
    tvGesperrt = true;
  } catch {
    tvGesperrt = false;
  }
  const tvSperreMs = Date.now() - tSperre;
  const tvSperrText = { zustand: await textVon(tv, "[data-tv-guest-state]"), knopf: await textVon(tv, "[data-tv-guest-toggle]") };
  let gastSperrtext = "";
  try {
    await gast.waitForSelector(".tvrc__text", { timeout: 6000 });
    gastSperrtext = await textVon(gast, ".tvrc__text");
  } catch {
    gastSperrtext = "";
  }
  const gastDruck = await gast.evaluate(async () => {
    const r = await fetch("/api/tv/remote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ command: { kind: "open", card: "heute" } }),
      cache: "no-store",
    });
    const b = await r.json().catch(() => null);
    return { status: r.status, ok: b?.ok === true, reason: b?.reason ?? null };
  });
  await tv.screenshot({ path: path.join(OUT, "gast-gesperrt-tv-koppeln-1280x720.png") });
  metrics.sperre = { tvGesperrt, tvSperreMs, tvSperrText, gastSperrtext, gastDruck };
  check(
    "Wenn ich am Handy „Gäste sperren“ drücke, dann zeigt der TV binnen 8 s wieder „Gäste sind gesperrt“, der Gast liest die Sperre und sein Drücken wird mit 403 abgelehnt.",
    tvGesperrt &&
      tvSperrText.zustand === "Gäste sind gesperrt" &&
      tvSperrText.knopf === "Gast freigeben" &&
      gastSperrtext === GESPERRT &&
      gastDruck.status === 403 &&
      gastDruck.ok === false,
    metrics.sperre,
  );

  check("Geräteweg: keine Seitenfehler auf TV, Handy und Gast.", pageErrors.length === 0, { pageErrors });
} catch (error) {
  check("Wenn die Prüfung durchläuft, dann endet sie ohne unerwarteten Fehler.", false, {
    error: String(error?.stack ?? error).slice(0, 700),
  });
} finally {
  for (const key of ["gastCtx", "handyCtx"]) await geraete[key]?.close().catch(() => undefined);
  // TV-Testgerät meldet sich ab (Sitzung + Cookie weg).
  if (geraete.tvCtx) {
    try {
      const p = geraete.tvCtx.pages()[0] ?? (await geraete.tvCtx.newPage());
      await p.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
      metrics.tvAbmelden = await p.evaluate(async () => {
        const r = await fetch("/api/tv/geraet", { method: "DELETE", cache: "no-store" });
        const body = await r.json().catch(() => null);
        return { status: r.status, body };
      });
    } catch {
      metrics.tvAbmelden = { status: 0, fehler: "nicht erreichbar" };
    }
    await geraete.tvCtx.close().catch(() => undefined);
  }
  if (browser && LIVE) {
    try {
      metrics.liveAufraeumen = await adminAufraeumen(browser, "DELETE");
    } catch (error) {
      metrics.liveAufraeumen = { fehler: String(error?.message ?? error).slice(0, 160) };
    }
  }
  if (browser) await browser.close().catch(() => undefined);
  if (prisma) await prisma.$disconnect().catch(() => undefined);
  await kit?.cleanup?.().catch(() => undefined);
}

const report = {
  ok: failures.length === 0,
  checkedAt: new Date().toISOString(),
  base,
  counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
  metrics,
  failures,
  results,
};
fs.mkdirSync("tmp", { recursive: true });
const JSON_OUT = process.env.LIVE_OUT ?? (LIVE ? "tmp/geraeteweg-live.json" : "tmp/geraeteweg-check.json");
fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures.map((f) => f.sentence), null, 2));
  process.exit(1);
}
