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

const istHalter = process.argv.includes("--halter");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (istHalter) {
  // Echter Halter: echte Seite, echter haengender Aufruf durch den Vorlauf.
  const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const ctx = await browser.newContext();
  const page = limitiereSeite(await ctx.newPage());
  try {
    await mitSwWarteschlange(async () => {
      fs.writeSync(1, "HALTER_DRIN\n");
      await page.goto(`${process.env.BASE}/`, { waitUntil: "domcontentloaded" });
    });
  } catch {
    // Wird vom Elternprozess nach dem Nachweis beendet.
  }
  process.exit(0);
}

let shared = null;
let browser = null;
let kind = null;
let ok = false;
const bericht = { leaseMs: 30000, maxHalteMs: 45000, verzoegerung: true };
try {
  shared = await startSharedCheck();
  // Der wartende Lauf im Elternprozess nutzt dieselbe Server-Warteschlange.
  process.env.SW_QUEUE_BASE = shared.swBase;
  process.env.SW_BASE = shared.swBase;
  process.env.HAUSBOARD_SHARED_CHECK = "1";
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const kindEnv = {
    ...process.env,
    ...shared.env,
    BASE: shared.base,
    SW_QUEUE_BASE: shared.swBase,
    HAUSBOARD_SHARED_CHECK: "1",
    HAUSBOARD_BILD_CACHE: "",
    HAUSBOARD_PRUEF_VERZOEGERUNG: "1",
    HAUSBOARD_PRUEF_LIMIT_MS: "120000",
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
  const halterLebt = kind.exitCode === null;
  const warteMs = tErteilt - tWarten;
  const seitHalterMs = tErteilt - tHalter;
  bericht.warteMs = warteMs;
  bericht.seitHalterMs = seitHalterMs;
  bericht.halterLebtBeiErteilung = halterLebt;
  bericht.seiteMs = seiteMs;
  bericht.textLaenge = textLaenge;
  // Heartbeat muss die 30-s-Lease ueber 45 s hinaus verlaengert haben; nach
  // maxHalteMs 45 s + Restlease 30 s wird die Sperre um etwa 70 s frei.
  ok = seitHalterMs >= 55000 && seitHalterMs <= 90000 && halterLebt && textLaenge > 0;
  bericht.ok = ok;
  console.log(
    `W24 P3 Warteschlange: Halter hing ${seitHalterMs} ms (${(seitHalterMs / 1000).toFixed(2)} s), ` +
      `Halter lebte bei Erteilung=${halterLebt}, Seite lud in ${seiteMs} ms (${textLaenge} Zeichen), ok=${ok}`,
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
