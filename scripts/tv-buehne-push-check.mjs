#!/usr/bin/env node
/**
 * TV-Bühne: Der TV fragt nicht mehr im 150-ms-Takt, er bekommt ein Signal.
 *
 * Gemessen wird am echten TV-Bildschirm (/tv, 1920×1080) mit gekoppeltem Handy
 * (echte Kopplung über /tv/koppeln und /fernbedienung):
 *  - im Leerlauf (10 s, niemand drückt etwas): höchstens 6 Abfragen an
 *    /api/tv/buehne (Sicherheitstakt 10 s; vorher 150-ms-Takt = ~60)
 *  - eine Kartenwahl am Handy (Wischen: „Spiele“ ↔ „Heute“) wechselt die
 *    Ansicht am TV: alle sechs Eingaben kommen an, im Median höchstens 60 ms
 *    nach der Antwort an das Handy (oft davor) – der TV wartet nicht auf
 *    einen 150-ms-Takt (der läge im Median bei ~75 ms danach). Einzelne
 *    Ausreißer durch Rechenlast sind erlaubt, die Gesamtzeit bleibt ≤ 600 ms.
 *    Der Wechsel wird mit einem MutationObserver am TV-Bildschirm gestempelt
 *    (nicht erst nach einer Abfrage-Schleife), der POST mit der Uhr im
 *    Handy-Browser gemessen – die Zahl enthält nur noch das Signal selbst.
 *  - eine Bereicheingabe („Spiele“) führt den TV in unter 1,5 s auf /tv/spiele
 *  - keine Seiten- oder Konsolenfehler auf TV und Handy
 *
 * Aufruf: node scripts/tv-buehne-push-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { pairRemote } from "./lib/tv-remote-pair.mjs";

const results = [];
const failures = [];
const metrics = {};

function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail)}`}`);
}

const median = (werte) => {
  const s = [...werte].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const kit = await startTvCheck({
  stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" },
}).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});

let browser;
try {
  browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  const { phone, tvCtx } = await pairRemote(browser, kit.base, {
    adminState: kit.states.AUTH_STATE,
    tvState: kit.states.TV_STATE,
  });
  const pageErrors = [];
  const tv = tvCtx.pages()[0] ?? (await tvCtx.newPage());
  await tv.setViewportSize({ width: 1920, height: 1080 });
  tv.on("pageerror", (e) => pageErrors.push(`TV: ${String(e).slice(0, 160)}`));
  phone.on("pageerror", (e) => pageErrors.push(`Handy: ${String(e).slice(0, 160)}`));

  await tv.goto(`${kit.base}/tv`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tvh-root]", { timeout: 30000 });
  // Einschwingen: der SSE-Strom ist offen, der erste Abruf ist gelaufen.
  await tv.waitForTimeout(2000);

  // ------------------------------------------------------------ Leerlauf -----
  const buehneCalls = [];
  tv.on("request", (req) => {
    try {
      const u = new URL(req.url());
      if (u.pathname === "/api/tv/buehne" && req.method() === "GET") buehneCalls.push(Date.now());
    } catch {
      // Fremde URL: egal.
    }
  });
  await tv.waitForTimeout(10000);
  const leerlauf = {
    abfragen10s: buehneCalls.length,
    proSekunde: Number((buehneCalls.length / 10).toFixed(2)),
    abstaendeMs: buehneCalls.slice(1).map((t, i) => t - buehneCalls[i]),
  };
  metrics.leerlauf = leerlauf;
  check(
    "Im Leerlauf (10 s auf /tv, niemand drückt etwas) fragt der TV /api/tv/buehne höchstens 6-mal ab – Sicherheitstakt statt 150-ms-Takt (vorher ~60 Abfragen); null Abfragen sind erlaubt, wenn der 10-s-Takt nicht in das Fenster fällt.",
    leerlauf.abfragen10s <= 6 && leerlauf.abstaendeMs.every((a) => a >= 1500),
    leerlauf,
  );

  // ------------------------------------------------------------ Kartenwahl ---
  // Gemessen wird der Augenblick des Wechsels selbst: Ein MutationObserver am
  // TV-Bildschirm hält den Zeitstempel fest, sobald sich die Ansicht ändert
  // (gleiche Systemuhr wie am Handy, beide im selben Browser). Vorher lief
  // nach dem Wechsel noch eine Abfrage-Schleife (10-ms-Raster) plus eine
  // weitere Messung – unter Rechenlast kamen dadurch 20–40 ms Zusammenbauzeit
  // dazu, die mit dem Signal nichts zu tun haben. Die Grenze bleibt bei
  // 60 ms nach der Server-Antwort an das Handy, die Gesamtzeit bei 600 ms.
  await tv.evaluate(() => {
    const root = document.querySelector("[data-tvh-root]");
    if (!root) return;
    window.__hbWechsel = [];
    new MutationObserver(() => {
      window.__hbWechsel.push({
        at: Date.now(),
        view: root.getAttribute("data-tvh-view-index"),
      });
    }).observe(root, { attributes: true, attributeFilter: ["data-tvh-view-index", "data-tvh-view"] });
  });
  /** Leert die Wechsel-Liste am TV und gibt die aktuelle Ansicht zurück. */
  const bereit = () =>
    tv.evaluate(() => {
      window.__hbWechsel = [];
      return document.querySelector("[data-tvh-root]")?.getAttribute("data-tvh-view-index") ?? null;
    });
  /** Drückt am Handy; die Uhr läuft im Handy-Browser um den POST herum. */
  const druecke = async (command) => {
    const r = await phone.evaluate(async (cmd) => {
      const a0 = Date.now();
      const res = await fetch("/api/tv/remote", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ command: cmd }),
        cache: "no-store",
      });
      const a1 = Date.now();
      return { res: res.ok ? "ok" : `status ${res.status}`, a0, a1 };
    }, command);
    return { a0: r.a0, a1: r.a1, res: r.res, postMs: r.a1 - r.a0 };
  };
  // Aufwärmen: Der erste Fokuswechsel setzt am TV nur den Ausgangspunkt.
  await druecke({ kind: "card", card: "heute" });
  await tv.waitForTimeout(400);
  const dpad = [];
  for (let i = 0; i < 6; i += 1) {
    const vor = await bereit();
    const { a0, a1, res, postMs } = await druecke({ kind: "card", card: i % 2 === 0 ? "spiele" : "heute" });
    let angekommen = true;
    try {
      await tv.waitForFunction(
        (prev) => (window.__hbWechsel ?? []).some((w) => w.view !== prev),
        vor,
        { timeout: 3000, polling: 20 },
      );
    } catch {
      angekommen = false;
    }
    const treffer = await tv.evaluate(
      (prev) => (window.__hbWechsel ?? []).find((w) => w.view !== prev) ?? null,
      vor,
    );
    const nach = treffer?.view ?? vor;
    // ms: vom Drücken bis zum Wechsel am TV; nachAntwort: Wechsel minus
    // Server-Antwort an das Handy (negativ = der TV war schneller).
    const ms = treffer ? treffer.at - a0 : null;
    dpad.push({
      i,
      res,
      postMs,
      ms,
      nachAntwortMs: treffer ? treffer.at - a1 : null,
      von: vor,
      nach,
      angekommen: angekommen && treffer !== null && nach !== vor,
    });
    await tv.waitForTimeout(250);
  }
  const angekommenListe = dpad.filter((p) => p.angekommen);
  const dpadMs = angekommenListe.map((p) => p.ms);
  // „nach Antwort“: Der TV wechselt, bevor oder kurz nachdem der Server dem
  // Handy geantwortet hat (negativ = der TV war schneller als die Antwort).
  const nachAntwortMs = dpad.map((p) => p.nachAntwortMs);
  metrics.kartenwahl = {
    ankuenfte: dpadMs,
    medianMs: dpadMs.length ? median(dpadMs) : null,
    maxMs: dpadMs.length ? Math.max(...dpadMs) : null,
    nachAntwortMs,
    nachAntwortMedianMs: nachAntwortMs.every((v) => v !== null) ? median(nachAntwortMs) : null,
    nachAntwortMaxMs: nachAntwortMs.every((v) => v !== null) ? Math.max(...nachAntwortMs) : null,
    liste: dpad,
    alleAngekommen: dpad.every((p) => p.angekommen && p.res === "ok"),
  };
  check(
    "Eine Kartenwahl am Handy („Spiele“ ↔ „Heute“) wechselt die Ansicht am TV: alle sechs Eingaben kommen an, im Median höchstens 60 ms nach der Server-Antwort an das Handy (oft davor; ein 150-ms-Takt läge im Median bei ~75 ms danach), Gesamtzeit je Eingabe höchstens 600 ms.",
    metrics.kartenwahl.alleAngekommen &&
      dpadMs.length === 6 &&
      metrics.kartenwahl.nachAntwortMedianMs <= 60 &&
      metrics.kartenwahl.maxMs <= 600,
    metrics.kartenwahl,
  );

  // ------------------------------------------------------------ Bereich ------
  const { a0: tBereich, res: bereichRes } = await druecke({ kind: "goto", href: "/tv/spiele" });
  let bereichOk = true;
  try {
    await tv.waitForURL((u) => u.pathname === "/tv/spiele", { timeout: 1500 });
  } catch {
    bereichOk = false;
  }
  metrics.bereich = {
    res: bereichRes,
    ms: Date.now() - tBereich,
    wechsel: bereichOk,
    pfad: new URL(tv.url()).pathname,
  };
  check(
    "Eine Bereicheingabe am Handy („Spiele“) führt den TV in unter 1,5 s auf /tv/spiele – die Bühne kommt als Signal, nicht erst mit dem nächsten Takt.",
    bereichRes === "ok" && bereichOk,
    metrics.bereich,
  );

  await tv.waitForTimeout(400);
  check(
    "TV-Bühne per Signal: keine Seiten- oder Konsolenfehler auf TV und Handy.",
    pageErrors.length === 0,
    { pageErrors },
  );
  await tvCtx.close();
  await phone.context().close();
  await browser.close();
  browser = null;
} catch (error) {
  check("Wenn der Prüflauf durchläuft, dann endet er ohne unerwarteten Fehler.", false, { error: String(error?.stack ?? error).slice(0, 700) });
  if (browser) await browser.close().catch(() => undefined);
}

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
fs.writeFileSync(path.join("tmp", "tv-buehne-push-check.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}
