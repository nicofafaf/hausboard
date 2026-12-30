#!/usr/bin/env node
/**
 * Gäste-Freigabe: Gast freigeben und sperren – am TV und in der Fernbedienung.
 *
 * Aufbau (eigener lokaler Prüf-Server, TV- und Admin-Zustand):
 *  - Am TV steht /tv/koppeln mit Code und Gastschalter („Gäste sind gesperrt“ /
 *    „Gast freigeben“, 56 px hoch, 28 px Schrift).
 *  - Ein Gast ohne Anmeldung gibt den Code am Handy ein und liest:
 *    „Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.“
 *  - Der Bewohner (Admin-Fernbedienung) hat denselben Schalter („Gäste sind
 *    gesperrt.“ / „Gast freigeben“, 44 px hoch, 16 px Schrift).
 *  - Freigabe in der Fernbedienung → der Schalter am TV zeigt es (Takt 2,5 s).
 *  - Der Gast tritt mit dem Code bei, seine Fernbedienung ist frei, er drückt
 *    „Spiele“ → der TV wechselt auf Spiele.
 *  - Sperren in der Fernbedienung → der Gast drückt „Heute“ → der TV bleibt
 *    auf Spiele stehen, der Gast liest wieder die Sperre.
 *  - Der Schalter am TV selbst gibt frei und sperrt wieder.
 *
 * Aufruf: node scripts/gaeste-freigabe-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 *
 * Gegen die Live-Seite: LIVE_BASE=https://hausnsu.de LIVE_ADMIN_STATE=tmp/am-live-state.json
 * node scripts/gaeste-freigabe-check.mjs
 * (dann ohne eigenen Server und ohne Prisma: der Anfangszustand kommt vom TV-Schalter,
 *  Test-Handys tragen die Kennung „HausBoard-Test-Handy/1.0 (gaeste-freigabe)“ und werden
 *  am Ende über DELETE /api/tv/remote/testgeraete entfernt)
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

const LIVE_BASE = process.env.LIVE_BASE ? process.env.LIVE_BASE.replace(/\/+$/, "") : null;
const LIVE = LIVE_BASE !== null;
const LIVE_ADMIN_STATE = process.env.LIVE_ADMIN_STATE ?? "tmp/am-live-state.json";
const TEST_HANDY_UA = "HausBoard-Test-Handy/1.0 (gaeste-freigabe)";

if (LIVE && !fs.existsSync(LIVE_ADMIN_STATE)) {
  console.error(`FEHLER: Admin-Zustand fehlt: ${LIVE_ADMIN_STATE}`);
  process.exit(1);
}

let kit = null;
let prisma = null;
let base;
let TV_STATE;
let AUTH_STATE;
if (LIVE) {
  base = LIVE_BASE;
  // Ohne TV-Geräte-Cookie auf der Live-Seite tritt der TV-Kontext als
  // angemeldeter Bewohner an (derselbe Schalter, dieselbe Seite /tv/koppeln).
  // Den reinen TV-Geräteweg deckt der lokale Lauf mit TV_STATE ab.
  TV_STATE = LIVE_ADMIN_STATE;
  AUTH_STATE = LIVE_ADMIN_STATE;
} else {
  kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } }).catch((err) => {
    console.error(`FEHLER: ${err.message}`);
    process.exit(1);
  });
  base = kit.base;
  TV_STATE = kit.states.TV_STATE;
  AUTH_STATE = kit.states.AUTH_STATE;
  prisma = new PrismaClient({ datasourceUrl: kit.env.DATABASE_URL });
}

/** Standard ist gesperrt: Einstellung entfernen (kein Wert = gesperrt). Live: nur über den Schalter. */
async function sperren() {
  if (prisma) await prisma.setting.deleteMany({ where: { key: "tv.guestControl" } }).catch(() => undefined);
}

const guestStand = (page) =>
  page.evaluate(() => document.querySelector("[data-tvrc-guest]")?.getAttribute("data-guest-allowed") ?? null);
const tvStand = (page) =>
  page.evaluate(() => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") ?? null);
const textVon = (page, sel) =>
  page.evaluate((s) => (document.querySelector(s)?.textContent ?? "").replace(/\s+/g, " ").trim(), sel);

/** Kleide den TV wie im Betrieb an (Gerätezustand), Handy wie ein Gast ohne Anmeldung. */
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

let browser;
try {
  await sperren();
  await ensureChromium();
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const pageErrors = [];

  // ------------------------------------------------------------------ TV -----
  const tvCtx = await neuerKontext(browser, {
    storageState: TV_STATE,
    viewport: { width: 1280, height: 720 },
  });
  const tv = await tvCtx.newPage();
  tv.on("pageerror", (e) => pageErrors.push(`TV: ${String(e).slice(0, 160)}`));
  await tv.goto(`${base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  await tv.waitForFunction(
    () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") !== "unknown",
    undefined,
    { timeout: 10000 },
  );
  // Live gibt es keine Prüf-Datenbank: Steht der Schalter auf frei, sperrt ihn
  // der TV einmal über seinen eigenen Knopf (derselbe Weg wie im Betrieb).
  if (LIVE && (await tvStand(tv)) === "true") {
    await tv.locator("[data-tv-guest-toggle]").click();
    await tv.waitForFunction(
      () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "false",
      undefined,
      { timeout: 8000 },
    );
    await tv.waitForTimeout(300);
  }
  const code1 = (await tv.locator("[data-tv-connect-code]").innerText()).replace(/\D/g, "").slice(0, 4);
  const tvBild = await tv.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), font: parseFloat(getComputedStyle(el).fontSize) };
    };
    return {
      zustand: (document.querySelector("[data-tv-guest-state]")?.textContent ?? "").trim(),
      knopf: (document.querySelector("[data-tv-guest-toggle]")?.textContent ?? "").trim(),
      zustandMass: box("[data-tv-guest-state]"),
      knopfMass: box("[data-tv-guest-toggle]"),
      scrollH: document.documentElement.scrollHeight,
      innerH: innerHeight,
      erlaubt: document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed"),
    };
  });
  metrics.tvSchalter = tvBild;
  check(
    "Am TV (Koppeln-Seite) steht der Gastschalter mit sichtbarem Zustand: „Gäste sind gesperrt“ und der Knopf „Gast freigeben“, 56 px hoch, Schrift 28 px, kein Scrollen.",
    tvBild.erlaubt === "false" &&
      tvBild.zustand === "Gäste sind gesperrt" &&
      tvBild.knopf === "Gast freigeben" &&
      tvBild.knopfMass?.h >= 56 &&
      tvBild.knopfMass?.font >= 28 &&
      tvBild.zustandMass?.font >= 28 &&
      tvBild.scrollH <= tvBild.innerH,
    tvBild,
  );

  // --------------------------------------------------------------- Gast ------
  // Ein Gast ohne Anmeldung (frischer Browser ohne Konto) gibt den Code ein.
  const gastCtx = await neuerKontext(browser, {
    viewport: { width: 390, height: 844 },
    ...(LIVE ? { userAgent: TEST_HANDY_UA } : {}),
  });
  const gast = await gastCtx.newPage();
  gast.on("pageerror", (e) => pageErrors.push(`Gast: ${String(e).slice(0, 160)}`));
  await gast.goto(`${base}/fernbedienung?code=${code1}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await gast.waitForSelector(".koppel__error", { timeout: 15000 });
  const gastGesperrtText = (await gast.locator(".koppel__error").innerText()).replace(/\s+/g, " ").trim();
  await gast.goto(`${base}/fernbedienung/steuern`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await gast.waitForSelector(".tvrc__text", { timeout: 15000 });
  const gastSteuernText = await textVon(gast, ".tvrc__text");
  metrics.gastGesperrt = { koppelSeite: gastGesperrtText, steuernSeite: gastSteuernText };
  check(
    "Solange Gäste gesperrt sind, liest ein Gast ohne Anmeldung sowohl beim Verbinden als auch auf der Fernbedienung: „Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.“",
    gastGesperrtText === GESPERRT && gastSteuernText === GESPERRT,
    metrics.gastGesperrt,
  );

  // ---------------------------------------------------- Bewohner (Handy) -----
  const adminCtx = await neuerKontext(browser, {
    storageState: AUTH_STATE,
    viewport: { width: 390, height: 844 },
    ...(LIVE ? { userAgent: TEST_HANDY_UA } : {}),
  });
  const admin = await adminCtx.newPage();
  admin.on("pageerror", (e) => pageErrors.push(`Bewohner: ${String(e).slice(0, 160)}`));
  await admin.goto(`${base}/fernbedienung?code=${code1}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await admin.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 30000 });
  await admin.waitForSelector("[data-tvrc-guest]", { timeout: 15000 });
  await admin.waitForFunction(
    () => document.querySelector("[data-tvrc-guest]")?.getAttribute("data-guest-allowed") !== "unknown",
    undefined,
    { timeout: 10000 },
  );
  const handyBild = await admin.evaluate(() => {
    const box = (sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { w: Math.round(r.width), h: Math.round(r.height), font: parseFloat(getComputedStyle(el).fontSize) };
    };
    return {
      zustand: (document.querySelector("[data-tvrc-guest-state]")?.textContent ?? "").trim(),
      knopf: (document.querySelector("[data-tvrc-guest-toggle]")?.textContent ?? "").trim(),
      zustandMass: box("[data-tvrc-guest-state]"),
      knopfMass: box("[data-tvrc-guest-toggle]"),
      erlaubt: document.querySelector("[data-tvrc-guest]")?.getAttribute("data-guest-allowed"),
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
    };
  });
  metrics.handySchalter = handyBild;
  check(
    "In der Bewohner-Fernbedienung steht der Gastschalter mit sichtbarem Zustand: „Gäste sind gesperrt.“ und der Knopf „Gast freigeben“, 44 px hoch, Schrift 16 px.",
    handyBild.erlaubt === "false" &&
      handyBild.zustand === "Gäste sind gesperrt." &&
      handyBild.knopf === "Gast freigeben" &&
      handyBild.knopfMass?.h >= 44 &&
      handyBild.knopfMass?.font >= 16 &&
      handyBild.zustandMass?.font >= 16 &&
      handyBild.scrollW <= 390 &&
      handyBild.scrollH <= 844,
    handyBild,
  );

  // Der TV zeigt nach dem Koppeln wieder die Koppeln-Seite mit frischem Code.
  await tv.goto(`${base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  const code2 = (await tv.locator("[data-tv-connect-code]").innerText()).replace(/\D/g, "").slice(0, 4);
  await tv.waitForFunction(
    () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "false",
    undefined,
    { timeout: 10000 },
  );

  // --------------------------------------------- Freigeben in der Fernbedienung
  await admin.locator("[data-tvrc-guest-toggle]").click();
  await admin.waitForFunction(
    () => document.querySelector("[data-tvrc-guest]")?.getAttribute("data-guest-allowed") === "true",
    undefined,
    { timeout: 8000 },
  );
  const adminFrei = {
    zustand: await textVon(admin, "[data-tvrc-guest-state]"),
    knopf: await textVon(admin, "[data-tvrc-guest-toggle]"),
    erlaubt: await guestStand(admin),
  };
  metrics.adminFrei = adminFrei;
  check(
    "Wenn ich in der Fernbedienung „Gast freigeben“ drücke, dann zeigt der Schalter sofort „Gäste dürfen den TV steuern.“ und den Knopf „Gäste sperren“.",
    adminFrei.erlaubt === "true" && adminFrei.zustand === "Gäste dürfen den TV steuern." && adminFrei.knopf === "Gäste sperren",
    adminFrei,
  );

  // Der TV bekommt die Freigabe im Takt (2,5 s) mit.
  let tvFrei = null;
  try {
    await tv.waitForFunction(
      () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "true",
      undefined,
      { timeout: 8000 },
    );
    tvFrei = { zustand: await textVon(tv, "[data-tv-guest-state]"), knopf: await textVon(tv, "[data-tv-guest-toggle]") };
  } catch {
    tvFrei = { zustand: await textVon(tv, "[data-tv-guest-state]"), knopf: await textVon(tv, "[data-tv-guest-toggle]") };
  }
  metrics.tvFrei = tvFrei;
  check(
    "Wenn ich in der Fernbedienung freigebe, dann zeigt der Schalter am TV innerhalb von 8 s „Gäste dürfen steuern“ und den Knopf „Gäste sperren“.",
    (await tvStand(tv)) === "true" && tvFrei.zustand === "Gäste dürfen steuern" && tvFrei.knopf === "Gäste sperren",
    tvFrei,
  );

  // ------------------------------------------------- Gast tritt bei und drückt --
  await gast.goto(`${base}/fernbedienung?code=${code2}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await gast.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 30000 });
  await gast.waitForSelector("[data-tvrc]", { timeout: 15000 });
  await gast.waitForFunction(
    () => document.querySelector("[data-tvrc]")?.getAttribute("data-locked") === "false",
    undefined,
    { timeout: 10000 },
  );
  const gastDarf = await gast.evaluate(() => ({
    locked: document.querySelector("[data-tvrc]")?.getAttribute("data-locked"),
    schalter: document.querySelectorAll("[data-tvrc-guest]").length,
    erlaubt: document.querySelector("[data-tvrc-guest]")?.getAttribute("data-guest-allowed") ?? null,
  }));
  // Der TV springt nach dem Beitritt auf die Haushalts-Übersicht (/tv).
  await tv.waitForURL((u) => u.pathname === "/tv", { timeout: 15000 });
  await tv.waitForSelector("[data-tvs-root]", { timeout: 15000 });
  await tv.waitForTimeout(600);
  const vorher = new URL(tv.url()).pathname;
  await gast.locator('[data-tvrc-card="spiele"]').click();
  // Die Karte „Spiele“ öffnet am TV die Seite /tv/spiele (Signal, kein Takt).
  try {
    await tv.waitForURL((u) => u.pathname === "/tv/spiele", { timeout: 3000 });
  } catch {
    // gleich unten ausgewertet
  }
  const nachSpiele = new URL(tv.url()).pathname;
  metrics.gastDrueckt = { gastDarf, vorher, nachSpiele, schalterAmGast: gastDarf.schalter };
  check(
    "Wenn ich einen Gast freigebe und er danach am Handy auf „Spiele“ drückt, dann darf er steuern: Die Fernbedienung des Gastes ist frei, und der TV wechselt auf /tv/spiele.",
    gastDarf.locked === "false" && gastDarf.schalter === 0 && vorher === "/tv" && nachSpiele === "/tv/spiele",
    metrics.gastDrueckt,
  );

  // ------------------------------------------------ Sperren in der Fernbedienung
  await admin.locator("[data-tvrc-guest-toggle]").click();
  await admin.waitForFunction(
    () => document.querySelector("[data-tvrc-guest]")?.getAttribute("data-guest-allowed") === "false",
    undefined,
    { timeout: 8000 },
  );
  await admin.waitForTimeout(150);
  // Der Gast war gerade der steuernde: Nach dem Sperren zeigt seine
  // Fernbedienung beim nächsten Nachfragen (≤ 400 ms) die Sperre. Danach
  // drückt er „Heute“ – denselben Aufruf, den der Knopf schickt; der Server
  // muss ihn mit 403 abweisen, und der TV bleibt stehen, wo er war.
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
    return { status: r.status, error: b?.error ?? null, reason: b?.reason ?? null, ok: b?.ok === true };
  });
  await tv.waitForTimeout(1200);
  const nachSperre = new URL(tv.url()).pathname;
  metrics.gastGesperrtDanach = { gastSperrtext, gastDruck, nachSperre };
  check(
    "Wenn ich die Gäste wieder sperre und der Gast danach auf „Heute“ drückt, dann darf er nicht mehr steuern: Seine Fernbedienung zeigt wieder „Der TV ist für Gäste gesperrt. Ein Bewohner kann ihn freigeben.“, sein Drücken wird mit 403 abgelehnt, und der TV bleibt auf /tv/spiele stehen.",
    nachSperre === "/tv/spiele" &&
      gastSperrtext === GESPERRT &&
      gastDruck.status === 403 &&
      gastDruck.reason === "locked" &&
      gastDruck.error === GESPERRT &&
      gastDruck.ok === false,
    metrics.gastGesperrtDanach,
  );

  // ------------------------------------------------------ Schalter am TV ------
  await tv.goto(`${base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  await tv.waitForFunction(
    () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "false",
    undefined,
    { timeout: 10000 },
  );
  await tv.locator("[data-tv-guest-toggle]").click();
  await tv.waitForFunction(
    () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "true",
    undefined,
    { timeout: 8000 },
  );
  const tvGibtFrei = {
    zustand: await textVon(tv, "[data-tv-guest-state]"),
    knopf: await textVon(tv, "[data-tv-guest-toggle]"),
    erlaubt: await tvStand(tv),
  };
  let handySieht = null;
  try {
    await admin.waitForFunction(
      () => document.querySelector("[data-tvrc-guest]")?.getAttribute("data-guest-allowed") === "true",
      undefined,
      { timeout: 8000 },
    );
  } catch {
    // gleich unten ausgewertet
  }
  handySieht = {
    erlaubt: await guestStand(admin),
    zustand: await textVon(admin, "[data-tvrc-guest-state]"),
  };
  metrics.tvGibtFrei = { tv: tvGibtFrei, handy: handySieht };
  check(
    "Wenn ich am TV „Gast freigeben“ drücke, dann zeigt der TV „Gäste dürfen steuern“ mit dem Knopf „Gäste sperren“, und die Bewohner-Fernbedienung zieht mit („Gäste dürfen den TV steuern.“).",
    tvGibtFrei.erlaubt === "true" &&
      tvGibtFrei.zustand === "Gäste dürfen steuern" &&
      tvGibtFrei.knopf === "Gäste sperren" &&
      handySieht.erlaubt === "true" &&
      handySieht.zustand === "Gäste dürfen den TV steuern.",
    metrics.tvGibtFrei,
  );

  await tv.locator("[data-tv-guest-toggle]").click();
  await tv.waitForFunction(
    () => document.querySelector("[data-tv-guest]")?.getAttribute("data-guest-allowed") === "false",
    undefined,
    { timeout: 8000 },
  );
  const tvSperrt = {
    zustand: await textVon(tv, "[data-tv-guest-state]"),
    knopf: await textVon(tv, "[data-tv-guest-toggle]"),
    erlaubt: await tvStand(tv),
  };
  metrics.tvSperrt = tvSperrt;
  check(
    "Wenn ich am TV „Gäste sperren“ drücke, dann steht dort wieder „Gäste sind gesperrt“ mit dem Knopf „Gast freigeben“.",
    tvSperrt.erlaubt === "false" && tvSperrt.zustand === "Gäste sind gesperrt" && tvSperrt.knopf === "Gast freigeben",
    tvSperrt,
  );

  check("Gäste-Freigabe: keine Seitenfehler auf TV, Gast-Handy und Bewohner-Handy.", pageErrors.length === 0, { pageErrors });

  for (const ctx of [tvCtx, gastCtx, adminCtx]) await ctx.close().catch(() => undefined);
  await browser.close();
  browser = null;
} catch (error) {
  check("Wenn die Prüfung durchläuft, dann endet sie ohne unerwarteten Fehler.", false, {
    error: String(error?.stack ?? error).slice(0, 700),
  });
  if (browser) await browser.close().catch(() => undefined);
}
await sperren().catch(() => undefined);
if (prisma) await prisma.$disconnect().catch(() => undefined);
await kit?.cleanup?.();

// Live: Test-Handys (Kennung „HausBoard-Test-Handy/…“) wieder entfernen, echte bleiben.
if (LIVE) {
  let b = null;
  try {
    b = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
    const c = await b.newContext({ storageState: AUTH_STATE });
    const p = await c.newPage();
    await p.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
    const auf = await p.evaluate(async () => {
      const r = await fetch("/api/tv/remote/testgeraete", { method: "DELETE", cache: "no-store" });
      const body = await r.json().catch(() => null);
      return { status: r.status, body };
    });
    metrics.liveAufraeumen = auf;
    console.log(`[live] Testkopplungen aufgeräumt: ${JSON.stringify(auf)}`);
  } catch (error) {
    console.error(`[live] Aufräumen fehlgeschlagen: ${String(error?.message ?? error).slice(0, 200)}`);
  } finally {
    await b?.close().catch(() => undefined);
  }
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
const OUT = process.env.LIVE_OUT ?? (LIVE ? "tmp/gaeste-freigabe-live.json" : "tmp/gaeste-freigabe-check.json");
fs.writeFileSync(OUT, JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}
