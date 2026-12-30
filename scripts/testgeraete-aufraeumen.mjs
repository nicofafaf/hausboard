#!/usr/bin/env node
/**
 * Räumt Kopplungen von Testläufen auf – auf der Live-Seite oder einer anderen
 * Instanz, gegen die eine Admin-Anmeldung vorliegt.
 *
 * Entfernt nur Geräte mit der Kennung „HausBoard-Test-…“ oder „HeadlessChrome“
 * (alte Prüfläufe); echte Handys bleiben gekoppelt. Nutzt den Endpunkt
 * GET/DELETE /api/tv/remote/testgeraete (nur Admin). Auf einem Live-Stand ohne
 * diesen Endpunkt kommt 404 – dann erst ausrollen.
 *
 * Aufruf: LIVE_ADMIN_STATE=<state.json> node scripts/testgeraete-aufraeumen.mjs
 *         mit --zeigen : nur zählen, nichts löschen
 */
import { chromium } from "playwright";
import fs from "node:fs";
import { ensureChromium } from "./lib/tv-check-env.mjs";

const BASE = (process.env.LIVE_BASE ?? "https://hausnsu.de").replace(/\/+$/, "");
const ADMIN_STATE = process.env.LIVE_ADMIN_STATE ?? "tmp/am-live-state.json";
const NUR_ZEIGEN = process.argv.includes("--zeigen");

if (!fs.existsSync(ADMIN_STATE)) {
  console.error(`FEHLER: Admin-Zustand fehlt: ${ADMIN_STATE}`);
  process.exit(1);
}

await ensureChromium();
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
let exitCode = 0;
try {
  const ctx = await browser.newContext({ storageState: ADMIN_STATE, userAgent: "HausBoard-Test-Handy/1.0 (aufraeumen)" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });

  const rufen = (methode) =>
    page.evaluate(async (m) => {
      const r = await fetch("/api/tv/remote/testgeraete", { method: m, cache: "no-store" });
      const text = await r.text();
      let body = null;
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
      return { status: r.status, body };
    }, methode);

  const vorher = await rufen("GET");
  console.log(`[testgeraete] GET ${vorher.status}: ${JSON.stringify(vorher.body)}`);
  if (vorher.status === 404) {
    console.log("[testgeraete] Endpunkt fehlt auf dieser Instanz (Live-Stand ohne Aufräumen). Erst ausrollen.");
    exitCode = 2;
  } else if (vorher.status !== 200) {
    exitCode = 1;
  } else if (!NUR_ZEIGEN) {
    const geloescht = await rufen("DELETE");
    console.log(`[testgeraete] DELETE ${geloescht.status}: ${JSON.stringify(geloescht.body)}`);
    if (geloescht.status !== 200) exitCode = 1;
  }
  await ctx.close();
} catch (error) {
  console.error(`FEHLER: ${String(error?.stack ?? error).slice(0, 500)}`);
  exitCode = 1;
}
await browser.close();
process.exit(exitCode);
