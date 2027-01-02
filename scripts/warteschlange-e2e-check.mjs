#!/usr/bin/env node
/**
 * W24 P3: Echter Browser-E2E-Lauf fuer die Queue-Haltezeit.
 * Ein Halter haengt in einem echten Seitenaufruf (HAUSBOARD_PRUEF_VERZOEGERUNG=1,
 * Zeitlimit 120 s) und haelt die Warteschlange per Heartbeat. Nach maxHalteMs
 * (45 s) stoppt der Heartbeat; die Lease (30 s) laeuft aus; ein wartender
 * Browser-Lauf bekommt die Sperre erst danach und laedt die Seite.
 *
 * Aufruf: node scripts/warteschlange-e2e-check.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { chromium } from "playwright";

const ROOT = process.cwd();
const CHROME_LIBS = "/tmp/chromedeps/root/usr/lib/x86_64-linux-gnu";
if (fs.existsSync(CHROME_LIBS)) {
  process.env.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH || `${CHROME_LIBS}:/tmp/chromedeps/root/lib/x86_64-linux-gnu`;
  process.env.FONTCONFIG_PATH = process.env.FONTCONFIG_PATH || "/tmp/chromedeps/etc/fonts";
}
const { startSharedCheck } = await import("./lib/tv-check-env.mjs");
const { limitiereSeite } = await import("./lib/eval-limit.mjs");
const { mitSwWarteschlange } = await import("./lib/pool.mjs");
const { queueE2eOptionen } = await import("./lib/queue-e2e.mjs");

const istHalter = process.argv.includes("--halter");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (istHalter) {
  // Echter Halter: echte Seite, echter haengender Aufruf durch den Vorlauf.
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const ctx = await browser.newContext();
  const page = limitiereSeite(await ctx.newPage());
  try {
    const halteMs = Number(process.env.HAUSBOARD_QUEUE_E2E_HALTE_MS) > 0 ? Number(process.env.HAUSBOARD_QUEUE_E2E_HALTE_MS) : 45000;
    await mitSwWarteschlange(async () => {
      fs.writeSync(1, "HALTER_DRIN\n");
      await page.goto(`${process.env.BASE}/`, { waitUntil: "domcontentloaded" });
    }, { maxHalteMs: halteMs });
  } catch {
    // Wird vom Elternprozess nach dem Nachweis beendet.
  }
  process.exit(0);
}

let shared = null;
let browser = null;
let kind = null;
let ok = false;
const optionen = queueE2eOptionen(process.env.HAUSBOARD_QUEUE_E2E_KURZ === "1");
const bericht = { ...optionen, verzoegerung: true };
const tGesamt = Date.now();
const geteilt = process.env.HAUSBOARD_QUEUE_SHARED === "1" && Boolean(process.env.BASE) && Boolean(process.env.SW_BASE);
try {
  process.env.HAUSBOARD_QUEUE_LEASE_MS = String(optionen.leaseMs);
  process.env.HAUSBOARD_SW_LEASE_MS = String(optionen.leaseMs);
  if (geteilt) {
    // W28 P4: Gemeinsamen Pruefserver/SW-Proxy aus check-wellens nutzen;
    // DB/Server-Start wurde dort gemessen und nicht doppelt gestartet.
    bericht.geteilt = true;
    bericht.dbMs = Number(process.env.HAUSBOARD_SHARED_DB_MS) || 0;
    bericht.serverMs = Number(process.env.HAUSBOARD_SHARED_SERVER_MS) || 0;
    shared = {
      base: process.env.BASE,
      swBase: process.env.SW_BASE,
      timings: { dbMs: bericht.dbMs, serverMs: bericht.serverMs },
      cleanup: async () => undefined,
    };
    process.env.SW_QUEUE_BASE = shared.swBase;
    process.env.SW_BASE = shared.swBase;
    process.env.HAUSBOARD_SHARED_CHECK = "1";
  } else {
    shared = await startSharedCheck();
    bericht.dbMs = Math.round(shared.timings?.dbMs ?? 0);
    bericht.serverMs = Math.round(shared.timings?.serverMs ?? 0);
    // Der wartende Lauf im Elternprozess nutzt dieselbe Server-Warteschlange.
    process.env.SW_QUEUE_BASE = shared.swBase;
    process.env.SW_BASE = shared.swBase;
    process.env.HAUSBOARD_SHARED_CHECK = "1";
  }
  const tBrowser = Date.now();
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  bericht.browserMs = Date.now() - tBrowser;
  bericht.vorlaufMs = Date.now() - tGesamt;
  const kindEnv = {
    ...process.env,
    ...shared.env,
    BASE: shared.base,
    SW_QUEUE_BASE: shared.swBase,
    HAUSBOARD_SHARED_CHECK: "1",
    HAUSBOARD_BILD_CACHE: "",
    HAUSBOARD_PRUEF_VERZOEGERUNG: "1",
    HAUSBOARD_PRUEF_LIMIT_MS: "120000",
    HAUSBOARD_QUEUE_E2E_HALTE_MS: String(optionen.maxHalteMs),
    HAUSBOARD_QUEUE_LEASE_MS: String(optionen.leaseMs),
    HAUSBOARD_SW_LEASE_MS: String(optionen.leaseMs),
  };
  kind = spawn(process.execPath, [path.join(ROOT, "scripts", "warteschlange-e2e-check.mjs"), "--halter"], {
    cwd: ROOT,
    env: kindEnv,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let ausgabe = "";
  let fehler = "";
  kind.stdout.on("data", (d) => (ausgabe += String(d)));
  kind.stderr.on("data", (d) => (fehler += String(d)));
  const tStart = Date.now();
  while (!ausgabe.includes("HALTER_DRIN") && Date.now() - tStart < 45000 && kind.exitCode === null) {
    await sleep(100);
  }
  if (!ausgabe.includes("HALTER_DRIN")) {
    throw new Error(`Halter hat die Queue nicht genommen: ${ausgabe.slice(-300)} ${fehler.slice(-300)}`);
  }
  const tHalter = Date.now();
  bericht.halterDrinMs = tHalter - tStart;
  // W27 P3: E2E getrennt vom Server-/Browser-Vorlauf messen (Halter drin bis Seite geladen).
  const tE2e = Date.now();

  // Wartender Browser-Lauf ohne kuenstliche Verzoegerung.
  const ctx = await browser.newContext();
  const page = limitiereSeite(await ctx.newPage());
  let tErteilt = 0;
  let seiteMs = 0;
  let textLaenge = 0;
  const tWarten = Date.now();
  await mitSwWarteschlange(async () => {
    tErteilt = Date.now();
    const t0 = Date.now();
    await page.goto(`${shared.base}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
    textLaenge = await page.evaluate(() => (document.body?.innerText || "").trim().length);
    seiteMs = Date.now() - t0;
  });
  const e2eMs = Date.now() - tE2e;
  const halterLebt = kind.exitCode === null;
  const warteMs = tErteilt - tWarten;
  const seitHalterMs = tErteilt - tHalter;
  bericht.warteMs = warteMs;
  bericht.seitHalterMs = seitHalterMs;
  bericht.halterLebtBeiErteilung = halterLebt;
  bericht.seiteMs = seiteMs;
  bericht.textLaenge = textLaenge;
  // Heartbeat muss die Lease ueber maxHalteMs hinaus verlaengert haben; nach
  // maxHalteMs + Restlease wird die Sperre frei (Standard ~70 s, kurz ~3-4 s).
  bericht.e2eMs = e2eMs;
  bericht.gesamtMs = Date.now() - tGesamt;
  bericht.zielMs = optionen.zielMs;
  bericht.zielErreicht = optionen.zielMs == null ? null : e2eMs < optionen.zielMs;
  ok =
    seitHalterMs >= optionen.minWarteMs &&
    seitHalterMs <= optionen.maxWarteMs &&
    halterLebt &&
    textLaenge > 0 &&
    bericht.zielErreicht !== false;
  bericht.ok = ok;
  console.log(
    `W24/W26/W27 Warteschlange (${optionen.kurz ? "kurz" : "lang"}): Halter hing ${seitHalterMs} ms (${(seitHalterMs / 1000).toFixed(2)} s), ` +
      `Halter lebte bei Erteilung=${halterLebt}, Seite lud in ${seiteMs} ms (${textLaenge} Zeichen), ` +
      `E2E ${(e2eMs / 1000).toFixed(2)} s` +
      (optionen.zielMs == null ? "" : ` (Ziel < ${(optionen.zielMs / 1000).toFixed(1)} s: ${bericht.zielErreicht ? "erreicht" : "verfehlt"})`) +
      `, Vorlauf ${(Number(bericht.vorlaufMs) / 1000).toFixed(2)} s (DB ${(Number(bericht.dbMs) / 1000).toFixed(2)} s, Server ${(Number(bericht.serverMs) / 1000).toFixed(2)} s, Browser ${(Number(bericht.browserMs) / 1000).toFixed(2)} s), ok=${ok}`,
  );
} catch (error) {
  bericht.fehler = String(error?.stack ?? error);
  console.error(bericht.fehler);
} finally {
  try {
    kind?.kill("SIGKILL");
  } catch {
    // egal
  }
  await browser?.close().catch(() => undefined);
  await shared?.cleanup().catch(() => undefined);
}
try {
  fs.mkdirSync(path.join(ROOT, "screenshots", "wellen"), { recursive: true });
  fs.writeFileSync(path.join(ROOT, "screenshots", "wellen", "w24-p3.json"), JSON.stringify(bericht, null, 2));
} catch {
  // egal
}
process.exit(ok ? 0 : 1);
