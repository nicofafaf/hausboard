#!/usr/bin/env node
/**
 * Live-Prüfung des TV-Bühnen-Signals gegen https://hausnsu.de.
 *
 * Nicht Teil von `check:tv` (braucht Netz und eine gültige Admin-Anmeldung
 * auf der Live-Seite). Der TV-Bereich öffnet live ohne Anmeldung; die
 * Fernbedienung wird echt über /tv/koppeln und /fernbedienung?code=… gekoppelt.
 *
 * Gemessen wird am echten TV-Bildschirm (/tv, 1920×1080) mit gekoppeltem Handy:
 *  - 10 s Leerlauf: Abfragen an /api/tv/buehne, Abstände, offene /api/events-Ströme
 *  - 5 Kartenwahlen am Handy („Spiele“ ↔ „Heute“): Zeit bis die Ansicht am TV
 *    wechselt (Median / größter Wert), Zeit nach der Server-Antwort an das
 *    Handy, und wie schnell nach dem Drücken die nächste Bühnenabfrage des TV
 *    läuft (Signal statt Takt)
 *  - eine Bereicheingabe („Spiele“) bis der TV auf /tv/spiele ist
 *  - Testkopplung: Das Test-Handy schickt die Kennung
 *    „HausBoard-Test-Handy/1.0 (live-push-check)“, die beim Koppeln als
 *    Gerätename gespeichert wird. Am Ende trennt es sich selbst über
 *    POST /api/connect/unbind (funktioniert auf jedem Live-Stand). Zusätzlich
 *    räumt es vorher/nachher über DELETE /api/tv/remote/testgeraete auf, wenn
 *    der Live-Stand diesen Endpunkt schon hat (alle Testkopplungen, auch von
 *    früheren Läufen mit „HeadlessChrome“-Kennung).
 *
 * Aufruf: LIVE_ADMIN_STATE=<state.json> node scripts/live-push-check.mjs
 *         (Standard: tmp/am-live-state.json; optional LIVE_BASE für eine
 *         andere Instanz, Standard https://hausnsu.de)
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { ensureChromium } from "./lib/tv-check-env.mjs";

const BASE = (process.env.LIVE_BASE ?? "https://hausnsu.de").replace(/\/+$/, "");
const ADMIN_STATE = process.env.LIVE_ADMIN_STATE ?? "tmp/am-live-state.json";
const OUT = process.env.LIVE_OUT ?? "tmp/live-push-check.json";
/** Kennung des Test-Handys (gleich wie lib/tv/testgeraete.ts TEST_HANDY_KENNUNG). */
const TEST_HANDY_UA = "HausBoard-Test-Handy/1.0 (live-push-check)";

const median = (werte) => {
  const s = [...werte].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const round = (n) => Math.round(n * 10) / 10;

const report = {
  ok: false,
  checkedAt: new Date().toISOString(),
  base: BASE,
  checks: [],
  failures: [],
  metrics: {},
};

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  report.checks.push({ sentence, ok, detail });
  if (!ok) report.failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

if (!fs.existsSync(ADMIN_STATE)) {
  console.error(`FEHLER: Admin-Zustand fehlt: ${ADMIN_STATE}`);
  process.exit(1);
}

let browser;
try {
  await ensureChromium();
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

  // ---------------------------------------------------------- TV + Kopplung ---
  const tvCtx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const tv = await tvCtx.newPage();
  const pageErrors = [];
  tv.on("pageerror", (e) => pageErrors.push(`TV: ${String(e).slice(0, 200)}`));

  // Laufende Zählung aller Bühnenabfragen und Ereignisströme des TV.
  const buehneCalls = [];
  const eventStreams = [];
  tv.on("request", (req) => {
    try {
      const u = new URL(req.url());
      if (u.pathname === "/api/tv/buehne" && req.method() === "GET") buehneCalls.push(Date.now());
      if (u.pathname === "/api/events") eventStreams.push({ art: "start", t: Date.now() });
    } catch {
      // Fremde URL: egal.
    }
  });
  tv.on("requestfinished", (req) => {
    try {
      if (new URL(req.url()).pathname === "/api/events") eventStreams.push({ art: "ende", t: Date.now() });
    } catch {
      // egal.
    }
  });
  tv.on("requestfailed", (req) => {
    try {
      if (new URL(req.url()).pathname === "/api/events") eventStreams.push({ art: "fehler", t: Date.now() });
    } catch {
      // egal.
    }
  });

  await tv.goto(`${BASE}/tv/koppeln`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tv-connect-code]", { timeout: 30000 });
  const code = (await tv.locator("[data-tv-connect-code]").innerText()).replace(/\D/g, "").slice(0, 4);

  // Admin-Seite nur zum Aufräumen der Testkopplungen (gleiche Anmeldung).
  const adminCtx = await browser.newContext({ storageState: ADMIN_STATE, userAgent: TEST_HANDY_UA });
  const adminPage = await adminCtx.newPage();
  await adminPage.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 30000 });
  const aufraeumen = async (schritt) => {
    const res = await adminPage.evaluate(async () => {
      const r = await fetch("/api/tv/remote/testgeraete", { method: "DELETE", cache: "no-store" });
      const text = await r.text();
      let body = null;
      try {
        body = JSON.parse(text);
      } catch {
        body = null;
      }
      return { status: r.status, body };
    });
    const eintrag =
      res.status === 404
        ? { schritt, endpunkt: "fehlt im Live-Stand", status: 404 }
        : res.status === 200 && res.body
          ? {
              schritt,
              status: 200,
              vorher: res.body.vorher,
              entfernt: res.body.entfernt,
              nachher: res.body.nachher,
            }
          : { schritt, status: res.status, body: res.body };
    console.log(`[live] Aufräumen ${schritt}: ${JSON.stringify(eintrag)}`);
    return eintrag;
  };
  report.metrics.aufraeumen = { vorDemLauf: await aufraeumen("vor dem Lauf") };

  const phoneCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: ADMIN_STATE,
    userAgent: TEST_HANDY_UA,
  });
  await phoneCtx.addInitScript(() => {
    try {
      window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    } catch {
      // Ohne Speicher bleibt der Zustand lokal.
    }
  });
  const phone = await phoneCtx.newPage();
  phone.on("pageerror", (e) => pageErrors.push(`Handy: ${String(e).slice(0, 200)}`));
  await phone.goto(`${BASE}/fernbedienung?code=${code}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  let gekoppelt = true;
  try {
    await phone.waitForURL((u) => u.pathname === "/fernbedienung/steuern", { timeout: 30000 });
    await phone.waitForSelector("[data-tvrc]", { timeout: 30000 });
  } catch {
    gekoppelt = false;
  }
  report.metrics.kopplung = { codeLaenge: code.length, gekoppelt, handyUrl: new URL(phone.url()).pathname };
  check(
    "Das Handy tritt über den Kopplungscode auf der Live-Seite bei und landet auf /fernbedienung/steuern.",
    gekoppelt && new URL(phone.url()).pathname === "/fernbedienung/steuern",
    report.metrics.kopplung,
  );
  if (!gekoppelt) throw new Error("Kopplung auf der Live-Seite fehlgeschlagen");

  // TV auf die Bühne (heute), einschwingen lassen.
  // Der TV kann nach erfolgreicher Kopplung von selbst weiterwechseln; dann
  // bricht ein goto mit ERR_ABORTED ab. Deshalb bis zu dreimal versuchen.
  for (let versuch = 0; versuch < 3; versuch += 1) {
    try {
      await tv.goto(`${BASE}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await tv.waitForSelector("[data-tvh-root]", { timeout: 15000 });
      break;
    } catch (error) {
      if (versuch === 2) throw error;
      await tv.waitForTimeout(1500);
    }
  }
  await tv.waitForTimeout(3000);

  // Die Fernbedienung darf auf „heute“ stehen; Kartenwahl wechselt danach.
  const ansicht = () =>
    tv.evaluate(() => document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view-index") ?? null);
  const druecke = async (command) => {
    const t0 = Date.now();
    const res = await phone.evaluate(async (cmd) => {
      const r = await fetch("/api/tv/remote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ command: cmd }),
        cache: "no-store",
      });
      return r.ok ? "ok" : `status ${r.status}`;
    }, command);
    return { t0, res, postMs: Date.now() - t0 };
  };

  // Aufwärmen (erster Fokuswechsel setzt am TV nur den Ausgangspunkt).
  await druecke({ kind: "card", card: "heute" });
  await tv.waitForTimeout(600);

  // ------------------------------------------------------------ Leerlauf -----
  const idleStart = buehneCalls.length;
  const streamsVorher = eventStreams.length;
  await tv.waitForTimeout(10000);
  const idleCalls = buehneCalls.slice(idleStart);
  report.metrics.leerlauf = {
    abfragen10s: idleCalls.length,
    proSekunde: round(idleCalls.length / 10),
    abstaendeMs: idleCalls.slice(1).map((t, i) => t - idleCalls[i]),
    ssestromEreignisse: eventStreams.slice(streamsVorher).length,
  };
  check(
    "Live im Leerlauf (10 s auf /tv, niemand drückt etwas): höchstens 6 Abfragen an /api/tv/buehne, Abstände mindestens 1,5 s (Sicherheitstakt 10 s, kein 150-ms-Takt; null Abfragen in 10 s sind erlaubt, wenn der Takt gerade nicht in das Fenster fällt).",
    idleCalls.length <= 6 &&
      idleCalls.slice(1).every((t, i) => t - idleCalls[i] >= 1500),
    report.metrics.leerlauf,
  );

  // ------------------------------------------------------------ Kartenwahl ---
  const laeufe = [];
  for (let i = 0; i < 5; i += 1) {
    const vor = await ansicht();
    const vorCall = buehneCalls.length;
    const { t0, res, postMs } = await druecke({ kind: "card", card: i % 2 === 0 ? "spiele" : "heute" });
    let angekommen = true;
    try {
      await tv.waitForFunction(
        (prev) => (document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view-index") ?? null) !== prev,
        vor,
        { timeout: 4000, polling: 10 },
      );
    } catch {
      angekommen = false;
    }
    const ms = Date.now() - t0;
    const nach = await ansicht();
    // Wann lief die erste Bühnenabfrage des TV nach dem Drücken (Signal)?
    const abfrageNachMs = buehneCalls.length > vorCall ? buehneCalls[vorCall] - t0 : null;
    laeufe.push({
      i,
      res,
      postMs,
      ms,
      von: vor,
      nach,
      angekommen: angekommen && nach !== vor,
      abfrageNachMs,
      nachAntwortMs: ms - postMs,
    });
    await tv.waitForTimeout(350);
  }
  const msWerte = laeufe.filter((l) => l.angekommen).map((l) => l.ms);
  report.metrics.kartenwahl = {
    laeufe,
    ankunftMs: msWerte,
    medianMs: msWerte.length ? round(median(msWerte)) : null,
    maxMs: msWerte.length ? Math.max(...msWerte) : null,
    nachAntwortMs: laeufe.map((l) => l.nachAntwortMs),
    nachAntwortMedianMs: round(median(laeufe.map((l) => l.nachAntwortMs))),
    abfrageNachDrueckenMs: laeufe.map((l) => l.abfrageNachMs),
    alleAngekommen: laeufe.every((l) => l.angekommen && l.res === "ok"),
  };
  check(
    "Live: alle fünf Kartenwahlen am Handy kommen am TV an; je Eingabe höchstens 1,5 s bis zum Wechsel.",
    report.metrics.kartenwahl.alleAngekommen && report.metrics.kartenwahl.maxMs <= 1500,
    report.metrics.kartenwahl,
  );

  // ------------------------------------------------------------ Bereich ------
  const { t0: tBereich, res: bereichRes } = await druecke({ kind: "goto", href: "/tv/spiele" });
  let bereichOk = true;
  try {
    await tv.waitForURL((u) => u.pathname === "/tv/spiele", { timeout: 1500 });
  } catch {
    bereichOk = false;
  }
  report.metrics.bereich = {
    res: bereichRes,
    ms: Date.now() - tBereich,
    wechsel: bereichOk,
    pfad: new URL(tv.url()).pathname,
  };
  check(
    "Live: eine Bereicheingabe („Spiele“) führt den TV in unter 1,5 s auf /tv/spiele.",
    bereichRes === "ok" && bereichOk,
    report.metrics.bereich,
  );

  // Aufräumen: TV zurück auf /tv (die Bühne steht danach wieder auf „heute“).
  await druecke({ kind: "goto", href: "/tv" }).catch(() => undefined);
  await tv.waitForTimeout(500);

  check("Live: keine Seitenfehler auf TV und Handy.", pageErrors.length === 0, { pageErrors });

  // ---------------------------------------------------------- Aufräumen ------
  // 1) Das Test-Handy trennt sich selbst (funktioniert auf jedem Live-Stand).
  const unbind = await phone.evaluate(async () => {
    const r = await fetch("/api/connect/unbind", { method: "POST", cache: "no-store" });
    const body = await r.json().catch(() => null);
    return { status: r.status, body };
  });
  // 2) Danach direkt fragen: ist dieses Handy wirklich nicht mehr gekoppelt?
  const paarNachTrennen = await phone.evaluate(async () => {
    const r = await fetch("/api/tv/remote", { cache: "no-store" });
    const body = await r.json().catch(() => null);
    return r.ok && body ? body.paired === true : null;
  });
  report.metrics.aufraeumen.trennen = {
    status: unbind.status,
    body: unbind.body,
    gekoppeltNachTrennen: paarNachTrennen,
  };
  check(
    "Testkopplung entfernt: Das Test-Handy („HausBoard-Test-Handy/1.0 (live-push-check)“) trennt sich am Ende selbst über /api/connect/unbind und ist danach nicht mehr gekoppelt.",
    unbind.status === 200 && unbind.body?.ok === true && paarNachTrennen === false,
    report.metrics.aufraeumen.trennen,
  );

  await tvCtx.close();
  await phoneCtx.close();
  // 3) Endpunkt-Aufräumen nach dem Lauf (falls der Live-Stand ihn hat).
  report.metrics.aufraeumen.nachDemLauf = await aufraeumen("nach dem Lauf");
  const nach = report.metrics.aufraeumen.nachDemLauf;
  if (nach.status === 200) {
    // Das Test-Handy trennt sich am Ende selbst; der Endpunkt räumt nur Reste
    // früherer Läufe. Deshalb zählt hier das Ergebnis: null Testkopplungen
    // übrig und genauso viele echte Handys wie vor dem Lauf.
    const vorDemLauf = report.metrics.aufraeumen.vorDemLauf;
    const echteVorher = vorDemLauf.status === 200 ? vorDemLauf.nachher?.gesamt : null;
    check(
      "Aufräum-Endpunkt: Nach dem Lauf sind null Testkopplungen übrig, und es sind genauso viele echte Handys gekoppelt wie vor dem Lauf.",
      nach.nachher?.test === 0 &&
        nach.nachher?.testNamen?.length === 0 &&
        (echteVorher === null || nach.nachher?.gesamt === echteVorher),
      { vorher: nach.vorher, entfernt: nach.entfernt, nachher: nach.nachher, echteVorher },
    );
  } else {
    console.log("[live] Aufräum-Endpunkt im Live-Stand noch nicht vorhanden – Selbst-Trennen hat gegriffen.");
  }
  await adminCtx.close();
} catch (error) {
  check("Wenn die Live-Prüfung durchläuft, dann endet sie ohne unerwarteten Fehler.", false, {
    error: String(error?.stack ?? error).slice(0, 700),
  });
} finally {
  if (browser) await browser.close().catch(() => undefined);
}

report.ok = report.failures.length === 0;
const counts = {
  checks: report.checks.length,
  ok: report.checks.length - report.failures.length,
  failed: report.failures.length,
};
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify({ ...report, counts }, null, 2));
console.log(JSON.stringify(counts));
if (report.failures.length) {
  console.error(JSON.stringify(report.failures, null, 2));
  process.exit(1);
}
