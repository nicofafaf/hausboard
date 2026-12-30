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
 *  - Sperren mitten in der Kartenwahl: Der Gast wählt gerade eine Karte, der
 *    Schalter sperrt → der Gast fliegt von selbst aus der Fernbedienung.
 *  - Bewohner-Cookie im TV-Browser: /tv/koppeln zeigt trotzdem Code, QR und
 *    Gastschalter; der Schalter sperrt und erlaubt den Gast weiter.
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
const geraete = { tvCtx: null, handyCtx: null, gastCtx: null, tvBewohnerCtx: null };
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

  // -------------------- 5. Sperren mitten in der Kartenwahl: Gast fliegt raus --
  // Der Gast ist auf der Fernbedienung und wählt gerade eine Karte: „Spiele“.
  await gast.locator('[data-tvrc-card="spiele"]').click();
  await tv.waitForURL((u) => u.pathname === "/tv/spiele", { timeout: 8000 }).catch(() => undefined);
  // Der Abfragetakt der Gast-Fernbedienung wird künstlich auf 3 s verlangsamt:
  // GET /api/tv/remote (ohne ?sofort=1) wartet 3 s. Die Sperre muss trotzdem
  // über das SSE-Signal sofort ankommen; der langsame Takt ist nur Rückfall.
  let langsamAbrufe = 0;
  await gast.route("**/api/tv/remote*", async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (req.method() === "GET" && url.pathname === "/api/tv/remote" && !url.searchParams.has("sofort")) {
      langsamAbrufe += 1;
      await sleep(3000);
    }
    await route.continue().catch(() => undefined);
  });
  await waitFor(() => langsamAbrufe >= 1, 2000, 50);
  const tvVorSperre = new URL(tv.url()).pathname;
  // Gemessen wird ab dem Herunterdrücken am Handy (pointerdown am Schalter)
  // bis der Sperrtext im Gast-Browser im DOM steht (MutationObserver) – ohne
  // die Vorbereitungszeit des Klick-Werkzeugs davor und ohne Abfrage-Raster.
  await handy.evaluate(() => {
    window.__tippAt = null;
    if (!window.__tippHaken) {
      window.__tippHaken = true;
      document.addEventListener(
        "pointerdown",
        (ev) => {
          const t = ev.target instanceof Element ? ev.target.closest("[data-tvrc-guest-toggle]") : null;
          if (t) window.__tippAt = Date.now();
        },
        true,
      );
    }
  });
  await gast.evaluate(() => {
    window.__gastGesperrtAt = null;
    if (window.__gastHaken) return;
    window.__gastHaken = true;
    const merke = () => {
      if (!window.__gastGesperrtAt && document.querySelector(".tvrc__text")) window.__gastGesperrtAt = Date.now();
    };
    merke();
    new MutationObserver(merke).observe(document.body, { childList: true, subtree: true });
  });
  const tKick = Date.now();
  await setzeGast(false);
  let gastKick = false;
  try {
    await gast.waitForSelector(".tvrc__text", { timeout: 6000 });
    gastKick = true;
  } catch {
    gastKick = false;
  }
  const [tippAt, gastAt] = await Promise.all([
    handy.evaluate(() => window.__tippAt ?? null),
    gast.evaluate(() => window.__gastGesperrtAt ?? null),
  ]);
  const gastKickMs = tippAt && gastAt ? gastAt - tippAt : Date.now() - tKick;
  const gastKickText = gastKick
    ? await textVon(gast, ".tvrc__text")
    : await gast.evaluate(() => (document.body.innerText || "").replace(/\s+/g, " ").trim().slice(0, 120));
  const gastKickUi = await gast.evaluate(() => ({
    fernbedienung: document.querySelectorAll("[data-tvrc]").length,
    karten: document.querySelectorAll("[data-tvrc-card]").length,
  }));
  await gast.waitForTimeout(900);
  const tvNachSperre = new URL(tv.url()).pathname;
  await gast.screenshot({ path: path.join(OUT, "gast-raus-tv-kartenwahl-390x844.png") });
  metrics.kartenwahlSperre = { tvVorSperre, gastKickMs, tippAt, gastAt, gastKickText, gastKickUi, tvNachSperre, langsamerTakt: true, langsamAbrufe };
  check(
    "Wenn ich am Handy „Gäste sperren“ drücke, während der Gast auf der Fernbedienung eine Karte wählt, dann fliegt der Gast auch bei künstlich langsamem Abfragetakt (3 s) über das SSE-Signal in unter 400 ms aus der Fernbedienung (Sperrtext, keine Karten), und der TV bleibt auf seiner Seite stehen – ohne dass der Gast noch etwas drücken muss.",
    tvVorSperre === "/tv/spiele" &&
      langsamAbrufe >= 1 &&
      gastKick &&
      gastKickMs < 400 &&
      gastKickText === GESPERRT &&
      gastKickUi.fernbedienung === 0 &&
      gastKickUi.karten === 0 &&
      tvNachSperre === "/tv/spiele",
    metrics.kartenwahlSperre,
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

  // ------------- 6. Bewohner-Cookie im TV-Browser: Gastschalter greift trotzdem --
  // Ein Fernseher, auf dem Nico angemeldet ist: Bewohner-Cookie plus das
  // Geräte-Cookie der TV-Seite. Der Gastschalter am TV muss trotzdem greifen.
  const tvBewohnerCtx = await neuerKontext(browser, {
    storageState: AUTH_STATE,
    viewport: { width: 1280, height: 720 },
  });
  geraete.tvBewohnerCtx = tvBewohnerCtx;
  const tvb = await tvBewohnerCtx.newPage();
  tvb.on("pageerror", (e) => pageErrors.push(`TV-Bewohner: ${String(e).slice(0, 160)}`));
  await tvb.goto(`${base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tvb.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  const tvbCookieDa = await waitFor(async () => {
    const cs = await tvBewohnerCtx.cookies(base);
    return (
      cs.some((c) => c.name === "hausboard_tv" && c.value.length > 20) &&
      cs.some((c) => c.name === "hausboard_session")
    );
  }, 8000, 150);
  await tvb
    .waitForFunction(
      () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") !== "unknown",
      undefined,
      { timeout: 10000 },
    )
    .catch(() => undefined);
  const tvbCookies = (await tvBewohnerCtx.cookies(base)).map((c) => c.name).sort();
  const tvbBild = await tvb.evaluate(() => ({
    pfad: location.pathname,
    code: (document.querySelector("[data-tv-connect-code]")?.textContent ?? "").replace(/\D/g, "").slice(0, 4),
    qr: Boolean(document.querySelector("[data-tv-pair-qr]")),
    gast: document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") ?? null,
    zustand: (document.querySelector("[data-tv-guest-state]")?.textContent ?? "").trim(),
    knopf: (document.querySelector("[data-tv-guest-toggle]")?.textContent ?? "").trim(),
  }));
  const tvbGet = await tvb.evaluate(async () => {
    const r = await fetch("/api/tv/remote/guest", { cache: "no-store" });
    const b = await r.json().catch(() => null);
    return { status: r.status, guestControl: b?.guestControl ?? null };
  });
  await tvb.screenshot({ path: path.join(OUT, "bewohner-tv-koppeln-1280x720.png") });

  // Am TV freigeben (Bewohner-Cookie + Geräte-Cookie) → der Gast darf wieder steuern.
  await tvb.locator("[data-tv-guest-toggle]").click();
  await tvb
    .waitForFunction(
      () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "true",
      undefined,
      { timeout: 8000 },
    )
    .catch(() => undefined);
  const tvbFrei = await tvb.evaluate(() => ({
    gast: document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") ?? null,
    zustand: (document.querySelector("[data-tv-guest-state]")?.textContent ?? "").trim(),
    knopf: (document.querySelector("[data-tv-guest-toggle]")?.textContent ?? "").trim(),
  }));
  // Der zuvor gesperrte Gast kommt von selbst zurück in die Fernbedienung.
  let gastZurueck = false;
  try {
    await gast.waitForSelector("[data-tvrc]", { timeout: 8000 });
    gastZurueck = true;
  } catch {
    gastZurueck = false;
  }
  const gastNachFrei = await gast.evaluate(async () => {
    const r = await fetch("/api/tv/remote", { cache: "no-store" });
    const b = await r.json().catch(() => null);
    return {
      status: r.status,
      allowed: b?.allowed ?? null,
      guestControl: b?.guestControl ?? null,
      fernbedienung: document.querySelectorAll("[data-tvrc]").length,
      schalter: document.querySelectorAll("[data-tvrc-guest]").length,
    };
  });

  // Am TV wieder sperren → der Gast fliegt wieder raus, der Schalter steht auf gesperrt.
  await tvb.locator("[data-tv-guest-toggle]").click();
  await tvb
    .waitForFunction(
      () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "false",
      undefined,
      { timeout: 8000 },
    )
    .catch(() => undefined);
  const tvbGesperrt = await tvb.evaluate(() => ({
    gast: document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") ?? null,
    zustand: (document.querySelector("[data-tv-guest-state]")?.textContent ?? "").trim(),
    knopf: (document.querySelector("[data-tv-guest-toggle]")?.textContent ?? "").trim(),
  }));
  let gastWiederRaus = false;
  try {
    await gast.waitForSelector(".tvrc__text", { timeout: 6000 });
    gastWiederRaus = true;
  } catch {
    gastWiederRaus = false;
  }
  const gastWiederText = gastWiederRaus ? await textVon(gast, ".tvrc__text") : "";
  metrics.bewohnerCookie = {
    cookies: tvbCookies,
    cookieDa: tvbCookieDa,
    bild: tvbBild,
    get: tvbGet,
    frei: tvbFrei,
    gastZurueck,
    gastNachFrei,
    gesperrt: tvbGesperrt,
    gastWiederRaus,
    gastWiederText,
  };
  check(
    "Wenn im TV-Browser ein Bewohner-Cookie liegt (Nico angemeldet) und die TV-Seite ihr Geräte-Cookie setzt, dann zeigt /tv/koppeln trotzdem Code, QR und Gastschalter; der Schalter sperrt und erlaubt den Gast weiter (Gast fällt in die Sperre und kommt nach der Freigabe von selbst zurück).",
    tvbCookieDa &&
      tvbCookies.includes("hausboard_session") &&
      tvbCookies.includes("hausboard_tv") &&
      tvbBild.pfad === "/tv/koppeln" &&
      tvbBild.code.length === 4 &&
      tvbBild.qr === true &&
      tvbBild.gast === "false" &&
      tvbBild.zustand === "Gäste sind gesperrt" &&
      tvbBild.knopf === "Gast freigeben" &&
      tvbGet.status === 200 &&
      tvbGet.guestControl === false &&
      tvbFrei.gast === "true" &&
      tvbFrei.zustand === "Gäste dürfen steuern" &&
      tvbFrei.knopf === "Gäste sperren" &&
      gastZurueck &&
      gastNachFrei.allowed === true &&
      gastNachFrei.guestControl === true &&
      gastNachFrei.fernbedienung === 1 &&
      gastNachFrei.schalter === 0 &&
      tvbGesperrt.gast === "false" &&
      tvbGesperrt.zustand === "Gäste sind gesperrt" &&
      tvbGesperrt.knopf === "Gast freigeben" &&
      gastWiederRaus &&
      gastWiederText === GESPERRT,
    metrics.bewohnerCookie,
  );

  check("Geräteweg: keine Seitenfehler auf TV, Handy und Gast.", pageErrors.length === 0, { pageErrors });
} catch (error) {
  check("Wenn die Prüfung durchläuft, dann endet sie ohne unerwarteten Fehler.", false, {
    error: String(error?.stack ?? error).slice(0, 700),
  });
} finally {
  for (const key of ["gastCtx", "handyCtx"]) await geraete[key]?.close().catch(() => undefined);
  // Auch das TV-Gerät mit Bewohner-Cookie meldet sein Geräte-Cookie wieder ab.
  if (geraete.tvBewohnerCtx) {
    try {
      const p = geraete.tvBewohnerCtx.pages()[0] ?? (await geraete.tvBewohnerCtx.newPage());
      await p.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
      metrics.tvAbmeldenBewohner = await p.evaluate(async () => {
        const r = await fetch("/api/tv/geraet", { method: "DELETE", cache: "no-store" });
        const body = await r.json().catch(() => null);
        return { status: r.status, body };
      });
    } catch {
      metrics.tvAbmeldenBewohner = { status: 0, fehler: "nicht erreichbar" };
    }
    await geraete.tvBewohnerCtx.close().catch(() => undefined);
  }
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
