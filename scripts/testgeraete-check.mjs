#!/usr/bin/env node
/**
 * Testkopplungen aufräumen: Der Endpunkt /api/tv/remote/testgeraete entfernt
 * nur Kopplungen von Testläufen und lässt echte Handys in Ruhe.
 *
 * Aufbau (eigener lokaler Prüf-Server): zwei Test-Handys mit der Kennung
 * „HausBoard-Test-Handy/1.0 (check)“ und ein „echtes“ Handy mit iPhone-Kennung
 * werden über /tv/koppeln und /fernbedienung?code=… gekoppelt. Dann:
 *  - GET (Admin): Kopplungen gesamt und Testkopplungen, Namen der Testgeräte
 *  - eine TV-Seite (TV-Rolle) bekommt 403 – nur Admin darf das
 *  - DELETE (Admin): entfernt genau die zwei Testkopplungen
 *  - danach: Test = 0, gesamt um 2 kleiner, das echte Handy bleibt gekoppelt,
 *    die Test-Handys sind nicht mehr gekoppelt
 *
 * Aufruf: node scripts/testgeraete-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const TEST_UA = "HausBoard-Test-Handy/1.0 (check)";
const ECHT_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

const results = [];
const failures = [];
const metrics = {};

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});

/** Koppelt ein Handy mit eigener Browser-Kennung über die echten Seiten. */
async function koppeln(browser, base, adminState, userAgent) {
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const tv = await tvCtx.newPage();
  await tv.goto(`${base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  const code = (await tv.locator("[data-tv-connect-code]").innerText()).replace(/\D/g, "").slice(0, 4);
  const phoneCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: adminState, userAgent });
  await phoneCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // Ohne Speicher bleibt der Zustand lokal.
    }
  });
  const phone = await phoneCtx.newPage();
  await phone.goto(`${base}/fernbedienung?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await phone.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 30000 });
  await phone.waitForSelector("[data-tvrc]", { timeout: 30000 });
  await phone.waitForTimeout(400);
  return { tvCtx, phoneCtx, phone };
}

const rufen = (page, methode) =>
  page.evaluate(async (m) => {
    const r = await fetch("/api/tv/remote/testgeraete", { method: m, cache: "no-store" });
    const body = await r.json().catch(() => null);
    return { status: r.status, body };
  }, methode);

const gepaart = (page) =>
  page.evaluate(async () => {
    const r = await fetch("/api/tv/remote", { cache: "no-store" });
    const body = await r.json().catch(() => null);
    return r.ok && body ? body.paired === true : null;
  });

let browser;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

  // Ein „echtes“ Handy koppeln und den Ausgangsstand lesen (die Prüf-Datenbank
  // enthält Kopplungen anderer Prüfungen – gezählt wird deshalb der Unterschied).
  const echt = await koppeln(browser, kit.base, kit.states.AUTH_STATE, ECHT_UA);
  // Das echte Handy ist Admin und fragt ab hier ab.
  const admin = echt.phone;
  const basis = await rufen(admin, "GET");
  if (basis.status !== 200 || !basis.body) {
    throw new Error(`GET /api/tv/remote/testgeraete (Admin) liefert ${basis.status}`);
  }
  metrics.basis = basis.body;

  const testA = await koppeln(browser, kit.base, kit.states.AUTH_STATE, TEST_UA);
  const testB = await koppeln(browser, kit.base, kit.states.AUTH_STATE, TEST_UA);

  const vorher = await rufen(admin, "GET");
  metrics.vorher = vorher.body;
  check(
    "GET /api/tv/remote/testgeraete (Admin) zeigt die Kopplungen: zwei Test-Handys mit Kennung „HausBoard-Test-Handy/1.0 (check)“ kommen dazu, das echte Handy bleibt echt.",
    vorher.status === 200 &&
      vorher.body?.test === basis.body.test + 2 &&
      vorher.body?.gesamt === basis.body.gesamt + 2 &&
      vorher.body?.testNamen?.length === vorher.body?.test &&
      vorher.body?.testNamen?.filter((n) => n === TEST_UA).length === 2,
    { basis: basis.body, vorher: vorher.body },
  );

  // Nur Admin: die TV-Seite (TV-Rolle) bekommt 403.
  const tvCtx = await browser.newContext({ viewport: { width: 1280, height: 720 }, storageState: kit.states.TV_STATE });
  const tvPage = await tvCtx.newPage();
  await tvPage.goto(`${kit.base}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  const tvGet = await rufen(tvPage, "GET");
  const tvDelete = await rufen(tvPage, "DELETE");
  await tvCtx.close();
  metrics.fremd = { getStatus: tvGet.status, deleteStatus: tvDelete.status };
  check(
    "Der TV (TV-Rolle, kein Admin) darf weder lesen noch aufräumen: GET und DELETE bekommen 403.",
    tvGet.status === 403 && tvDelete.status === 403,
    metrics.fremd,
  );

  // Aufräumen.
  const geloescht = await rufen(admin, "DELETE");
  metrics.aufraeumen = geloescht.body;
  check(
    "DELETE (Admin) entfernt genau die zwei Testkopplungen und meldet Stand vorher/nachher.",
    geloescht.status === 200 &&
      geloescht.body?.ok === true &&
      geloescht.body?.entfernt === 2 &&
      geloescht.body?.vorher?.test === basis.body.test + 2 &&
      geloescht.body?.nachher?.test === basis.body.test &&
      geloescht.body?.nachher?.gesamt === basis.body.gesamt,
    geloescht.body,
  );

  const nachher = await rufen(admin, "GET");
  const echtGepaart = await gepaart(admin);
  const testAGepaart = await gepaart(testA.phone);
  const testBGepaart = await gepaart(testB.phone);
  metrics.nachher = { stand: nachher.body, echtGepaart, testAGepaart, testBGepaart };
  check(
    "Nach dem Aufräumen bleibt das echte Handy gekoppelt, die Test-Handys sind getrennt, und keine der beiden Testkopplungen steht mehr in der Liste.",
    nachher.status === 200 &&
      nachher.body?.test === basis.body.test &&
      nachher.body?.gesamt === basis.body.gesamt &&
      echtGepaart === true &&
      testAGepaart === false &&
      testBGepaart === false,
    metrics.nachher,
  );

  for (const ctx of [echt.tvCtx, echt.phoneCtx, testA.tvCtx, testA.phoneCtx, testB.tvCtx, testB.phoneCtx]) {
    await ctx.close().catch(() => undefined);
  }
  await browser.close();
  browser = null;
} catch (error) {
  check("Wenn die Prüfung durchläuft, dann endet sie ohne unerwarteten Fehler.", false, {
    error: String(error?.stack ?? error).slice(0, 700),
  });
  if (browser) await browser.close().catch(() => undefined);
}
await kit.cleanup?.();

const report = {
  ok: failures.length === 0,
  checkedAt: new Date().toISOString(),
  base: kit.base,
  counts: { checks: results.length, ok: results.length - failures.length, failed: failures.length },
  metrics,
  failures,
  results,
};
fs.mkdirSync("tmp", { recursive: true });
fs.writeFileSync(path.join("tmp", "testgeraete-check.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}
