#!/usr/bin/env node
/**
 * Fernbedienung ruhig halten (Teil 1): Abfragetakt im echten Browser belegen.
 *
 * Geprüft wird mit einer echten Kopplung über /tv/koppeln und /fernbedienung:
 *  - sichtbar: Abfragen etwa alle 400 ms; Antwort ist klein und ohne Aufgabenliste
 *  - verborgen (visibilitychange): keine Abfragen; zurück: eine sofort, dann weiter
 *  - pagehide: keine Abfragen; pageshow: sofort wieder da
 *  - langsame Antwort: nie zwei Abfragen gleichzeitig
 *  - Fehler: ruhiger Hinweis „Verbindung weg … neuer Versuch“, wachsender Abstand
 *    (Backoff), danach automatisch zurück und wieder im 400-ms-Takt
 *  - Handy 390×844: Schrift ab 16 px, Ziele ab 44 px, kein Scrollen, keine Emojis
 *
 * Aufruf: node scripts/fernbedienung-ruhig-check.mjs
 * oder alle TV-Prüfungen: npm run check:tv
 */
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";
import { startTvCheck } from "./lib/tv-check-env.mjs";
import { pairRemote } from "./lib/tv-remote-pair.mjs";

const OUT = path.join("screenshots", "fernbedienung-ruhig");
fs.mkdirSync(OUT, { recursive: true });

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

async function waitFor(fn, timeoutMs, stepMs = 100) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await fn()) return true;
    await sleep(stepMs);
  }
  return false;
}

const kit = await startTvCheck({
  stateSpecs: { AUTH_STATE: "admin", TV_STATE: "tv" },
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
  const { phone, phoneCtx, tvCtx } = await pairRemote(browser, kit.base, {
    adminState: kit.states.AUTH_STATE,
    tvState: kit.states.TV_STATE,
  });
  // Zusätzlich im Browser messen: Die Ruhe ist die Zeit von der verarbeiteten
  // Antwort (res.json() fertig, dort startet der 400-ms-Timer) bis zum Start
  // der nächsten Abfrage. Die Node-Ereignisse response/request liegen davor
  // (Kopfzeilen empfangen) und danach (Anfrage gesendet); bei langsamer
  // Antwort misst Node die Ruhe dadurch um die Body-Übertragung zu kurz.
  await phone.evaluate(() => {
    window.__hbTakt = [];
    const orig = window.fetch.bind(window);
    window.fetch = async (...args) => {
      const url = typeof args[0] === "string" ? args[0] : args[0]?.url ?? "";
      const method = String(args[1]?.method ?? "GET").toUpperCase();
      if (method !== "GET" || !/\/api\/tv\/remote(\?|$)/.test(url)) return orig(...args);
      const rec = { t0: performance.now(), t1: null };
      window.__hbTakt.push(rec);
      const res = await orig(...args);
      const origJson = res.json.bind(res);
      res.json = async () => {
        const data = await origJson();
        rec.t1 = performance.now();
        return data;
      };
      return res;
    };
  });
  const pageErrors = [];
  const consoleErrors = [];
  phone.on("pageerror", (e) => pageErrors.push(String(e)));
  phone.on("console", (m) => {
    if (m.type() === "error") consoleErrors.push(m.text().slice(0, 160));
  });

  // GET-Abfragen der Fernbedienung zählen – mit Start und Ende je Abfrage.
  // Der Takt der Fernbedienung ist „400 ms Ruhe nach der Antwort“: der Abstand
  // zwischen zwei Anfragen ist 400 ms + Antwortzeit. Deshalb wird die Ruhe
  // zwischen Antwortende und nächster Anfrage gemessen, nicht eine feste
  // Zeitfenster-Zählung (die bei langsamer Antwort zu wenige Abfragen sieht).
  const polls = [];
  phone.on("request", (req) => {
    try {
      const u = new URL(req.url());
      if (u.pathname === "/api/tv/remote" && req.method() === "GET") {
        polls.push({ req, start: Date.now(), end: null, failed: false });
      }
    } catch {
      // Fremde URL: egal.
    }
  });
  phone.on("requestfailed", (req) => {
    const rec = polls.find((p) => p.req === req);
    if (rec && rec.end === null) {
      rec.end = Date.now();
      rec.failed = true;
    }
  });
  const lastPollBody = { text: "", bytes: 0 };
  phone.on("response", async (res) => {
    try {
      const u = new URL(res.url());
      if (u.pathname === "/api/tv/remote" && res.request().method() === "GET") {
        const rec = polls.find((p) => p.req === res.request());
        if (rec && rec.end === null) rec.end = Date.now();
        if (res.ok()) {
          const text = await res.text().catch(() => "");
          if (text) {
            lastPollBody.text = text;
            lastPollBody.bytes = Buffer.byteLength(text, "utf8");
          }
        }
      }
    } catch {
      // Antwort kann beim Schließen abbrechen.
    }
  });
  /**
   * Ruhe zwischen Antwortende und nächster Anfrage, plus Anfrageabstand und
   * Antwortzeit. Liegen Browser-Stempel für dieselbe Folge vor, wird die Ruhe
   * im Browser gemessen (t0 der nächsten Abfrage minus t1 nach res.json()).
   */
  const takt = (folge, browser = null) => {
    const b = browser && browser.length === folge.length ? browser : null;
    const ruheMs = b
      ? b.slice(1).map((r, i) => Math.round((r.t0 - b[i].t1) * 10) / 10)
      : folge.slice(1).map((p, i) => p.start - folge[i].end);
    const abstandMs = folge.slice(1).map((p, i) => p.start - folge[i].start);
    const antwortMs = b
      ? b.map((r) => Math.round((r.t1 - r.t0) * 10) / 10)
      : folge.map((p) => (p.end === null ? null : p.end - p.start));
    return { anfragen: folge.length, ruheMs, abstandMs, antwortMs };
  };
  const setHidden = (value) =>
    phone.evaluate((v) => {
      window.__hbVisibility = v;
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => window.__hbVisibility,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    }, value);
  const connection = () =>
    phone.evaluate(() => document.querySelector("[data-tvrc]")?.getAttribute("data-tvrc-connection") ?? null);

  // ------------------------------------------------------------ sichtbar -----
  // Aufwärmen: die erste Abfrage nach dem Koppeln kann durch Seitenaufbau und
  // erste Hydrierung später kommen. Danach wird ereignisbasiert auf sechs
  // aufeinanderfolgende Abfragen (fünf volle Takte) gewartet – hartes Timeout
  // 8 s –, statt ein festes Zeitfenster zu zählen.
  await waitFor(() => polls.length > 0, 3000, 50);
  await sleep(300);
  polls.length = 0;
  await phone.evaluate(() => {
    if (Array.isArray(window.__hbTakt)) window.__hbTakt.length = 0;
  });
  const SICHTBAR_TAKTE = 5;
  let browserFolge = [];
  const sichtbarDa = await waitFor(
    async () => {
      if (
        polls.length < SICHTBAR_TAKTE + 1 ||
        polls.slice(0, SICHTBAR_TAKTE + 1).some((p) => p.end === null)
      ) {
        return false;
      }
      browserFolge = await phone.evaluate(() =>
        (window.__hbTakt ?? []).filter((r) => r.t1 !== null),
      );
      return browserFolge.length >= SICHTBAR_TAKTE + 1;
    },
    8000,
    20,
  );
  const sichtbarFolge = polls.slice(0, SICHTBAR_TAKTE + 1);
  const sichtbar = takt(sichtbarFolge, browserFolge.slice(0, SICHTBAR_TAKTE + 1));
  const taktOk =
    sichtbarDa &&
    sichtbar.ruheMs.length === SICHTBAR_TAKTE &&
    sichtbar.ruheMs.every((r) => r >= 380 && r <= 700) &&
    sichtbar.antwortMs.every((a) => a !== null) &&
    sichtbarFolge.every((p) => !p.failed);
  metrics.sichtbar = { ereignisse: sichtbarDa, timeoutMs: 8000, ...sichtbar };
  check(
    "Wenn die Fernbedienung sichtbar offen ist, dann fragt sie im Takt ab: nach jeder Antwort 400 ms Ruhe (gemessen 380–700 ms), sechs Abfragen in Folge in unter 8 s, nie eine neue Anfrage vor dem Antwortende (die Ruhe liegt nie unter 380 ms).",
    taktOk,
    metrics.sichtbar,
  );
  await phone.waitForTimeout(200);
  const bodyText = lastPollBody.text;
  let parsed = null;
  try {
    parsed = JSON.parse(bodyText);
  } catch {
    // Bleibt null.
  }
  metrics.antwort = {
    bytes: lastPollBody.bytes,
    hatAufgabenliste: /"tasks"\s*:/.test(bodyText),
    schluessel: parsed ? Object.keys(parsed).sort() : [],
  };
  check(
    "Wenn die Fernbedienung den Stand abfragt, dann ist die Antwort klein und enthält keine Aufgabenliste mehr.",
    lastPollBody.bytes > 0 && lastPollBody.bytes <= 1400 && !/"tasks"\s*:/.test(bodyText),
    metrics.antwort,
  );

  // ------------------------------------------------------------ verborgen ---
  await setHidden("hidden");
  await sleep(250);
  polls.length = 0;
  await sleep(1600);
  const hiddenPolls = polls.length;
  metrics.verborgen = { anfragen: hiddenPolls };
  check(
    "Wenn das Fenster verborgen wird und 1,6 s vergehen, dann schickt die Fernbedienung keine Abfrage.",
    hiddenPolls === 0,
    metrics.verborgen,
  );

  polls.length = 0;
  const returnedAt = Date.now();
  await setHidden("visible");
  await waitFor(() => polls.length > 0, 900, 20);
  const firstAfterReturn = polls.length > 0 ? polls[0].start - returnedAt : null;
  // Auf die zweite Abfrage warten (ereignisbasiert, hartes Timeout 3 s).
  const zweiteDa = await waitFor(() => polls.length >= 2 && polls[1].end !== null, 3000, 20);
  const afterReturn = polls.length;
  metrics.zurueck = { ersteMs: firstAfterReturn, zweiteDa, anfragenInFolge: afterReturn, takt: takt(polls.slice(0, 2)) };
  check(
    "Wenn das Fenster zurückkommt, dann lädt die Fernbedienung sofort einmal nach (unter 500 ms) und fragt danach weiter ab.",
    firstAfterReturn !== null && firstAfterReturn < 500 && afterReturn >= 2 && zweiteDa,
    metrics.zurueck,
  );

  // -------------------------------------------------------------- pagehide ---
  await phone.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide")));
  await sleep(250);
  polls.length = 0;
  await sleep(1600);
  const pageHidePolls = polls.length;
  polls.length = 0;
  const shownAt = Date.now();
  await phone.evaluate(() => {
    window.__hbVisibility = "visible";
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new PageTransitionEvent("pageshow"));
  });
  await waitFor(() => polls.length > 0, 900, 20);
  const firstAfterShow = polls.length > 0 ? polls[0].start - shownAt : null;
  metrics.pagehide = { anfragenVersteckt: pageHidePolls, ersteNachShowMs: firstAfterShow };
  check(
    "Wenn die Seite pagehide sieht und 1,6 s vergehen, dann gibt es keine Abfrage; nach pageshow kommt sofort eine (unter 500 ms).",
    pageHidePolls === 0 && firstAfterShow !== null && firstAfterShow < 500,
    metrics.pagehide,
  );

  // ------------------------------------------------ nie zwei gleichzeitig ----
  let active = 0;
  let maxActive = 0;
  const slowStarts = [];
  const slowRoute = async (route) => {
    if (route.request().method() !== "GET") return route.continue();
    active += 1;
    maxActive = Math.max(maxActive, active);
    slowStarts.push(Date.now());
    await sleep(900);
    try {
      const response = await route.fetch();
      await route.fulfill({ response });
    } catch {
      // Route kann beim Aufräumen schon abgebrochen sein.
    } finally {
      active -= 1;
    }
  };
  await phoneCtx.route("**/api/tv/remote", slowRoute);
  await sleep(300);
  slowStarts.length = 0;
  // Auf zwei langsame Abfragen warten (ereignisbasiert, hartes Timeout 5 s).
  const langsamDa = await waitFor(() => slowStarts.length >= 2, 5000, 20);
  await sleep(150);
  await phoneCtx.unroute("**/api/tv/remote", slowRoute);
  await sleep(200);
  metrics.langsam = { maxGleichzeitig: maxActive, anfragen: slowStarts.length, langsamDa };
  check(
    "Wenn eine Abfrage 900 ms braucht, dann läuft nie eine zweite gleichzeitig; die nächste wartet auf die Antwort.",
    maxActive === 1 && langsamDa && slowStarts.length >= 2 && slowStarts.length <= 4,
    metrics.langsam,
  );

  // ------------------------------------------------------ Fehler und Backoff -
  const errorRoute = (route) => {
    if (route.request().method() !== "GET") return route.continue();
    return route.abort();
  };
  await phoneCtx.route("**/api/tv/remote", errorRoute);
  await sleep(350);
  const lostOk = await waitFor(async () => (await connection()) === "lost", 3000, 50);
  const lostText = await phone.evaluate(
    () => (document.querySelector("[data-tvrc-lost]")?.innerText ?? "").replace(/\s+/g, " ").trim(),
  );
  const errorStart = Date.now();
  polls.length = 0;
  await sleep(4200);
  const errorTimes = polls.filter((p) => p.start >= errorStart).map((p) => p.start - errorStart);
  const errorGaps = errorTimes.slice(1).map((t, i) => t - errorTimes[i]);
  metrics.fehler = {
    zustand: lostOk ? "lost" : await connection(),
    text: lostText,
    anfragenMs: errorTimes,
    intervalleMs: errorGaps,
  };
  check(
    "Wenn die Abfrage scheitert, dann zeigt die Fernbedienung ruhig „Verbindung weg. Neuer Versuch läuft automatisch.“",
    lostOk && lostText.includes("Verbindung weg") && lostText.includes("Neuer Versuch"),
    { zustand: metrics.fehler.zustand, text: lostText },
  );
  const backoffOk =
    errorTimes.length >= 2 &&
    errorTimes.length <= 4 &&
    errorGaps.length >= 1 &&
    errorGaps[0] >= 650 &&
    (errorGaps.length < 2 || errorGaps[1] >= 1300);
  check(
    "Wenn die Abfrage weiter scheitert, dann werden die Abstände größer (Backoff) statt weiter alle 400 ms zu fragen.",
    backoffOk,
    { anfragenMs: errorTimes, intervalleMs: errorGaps },
  );

  // Route entfernen: die Fernbedienung kommt von selbst zurück.
  await phoneCtx.unroute("**/api/tv/remote", errorRoute);
  const recoverAt = Date.now();
  const recovered = await waitFor(async () => (await connection()) === "ok", 9000, 80);
  const recoveryMs = Date.now() - recoverAt;
  polls.length = 0;
  await sleep(1300);
  const afterRecovery = polls.length;
  const bannerGone = await phone.evaluate(() => !document.querySelector("[data-tvrc-lost]"));
  metrics.rueckkehr = { wiederOk: recovered, dauerMs: recoveryMs, anfragenDanach: afterRecovery, hinweisWeg: bannerGone };
  check(
    "Wenn die Verbindung zurück ist, dann lädt die Fernbedienung automatisch nach, der Hinweis verschwindet und der Takt liegt wieder bei etwa 400 ms.",
    recovered && bannerGone && afterRecovery >= 2,
    metrics.rueckkehr,
  );

  // ------------------------------------------------------------- Handy-Maße --
  const layout = await phone.evaluate(() => {
    const visible = (el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return r.width > 1 && r.height > 1 && cs.display !== "none" && cs.visibility !== "hidden" && Number(cs.opacity) > 0;
    };
    const fonts = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const seen = new Set();
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = (node.textContent ?? "").trim();
      if (!text) continue;
      const el = node.parentElement;
      if (!el || seen.has(el) || !visible(el) || el.closest("script") || el.closest("style")) continue;
      seen.add(el);
      fonts.push({ size: parseFloat(getComputedStyle(el).fontSize), text: text.slice(0, 24) });
    }
    const minFont = fonts.length ? Math.min(...fonts.map((f) => f.size)) : 0;
    const targets = [...document.querySelectorAll("[data-tvrc] a[href], [data-tvrc] button, [data-tvrc] input")]
      .filter(visible)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { label: (el.textContent || el.getAttribute("aria-label") || el.tagName).trim().slice(0, 24), w: Math.round(r.width), h: Math.round(r.height) };
      });
    const small = targets.filter((t) => t.w < 44 || t.h < 44);
    const blue = [];
    for (const el of [document.querySelector("[data-tvrc]"), ...document.querySelectorAll("[data-tvrc] *")]) {
      if (!el || !visible(el)) continue;
      const cs = getComputedStyle(el);
      for (const prop of ["color", "backgroundColor", "borderTopColor"]) {
        if (/\bblue\b/.test(cs[prop]) || cs[prop] === "rgb(0, 0, 238)") {
          blue.push({ cls: String(el.className || el.tagName).slice(0, 30), prop, value: cs[prop] });
          break;
        }
      }
      if (blue.length >= 3) break;
    }
    return {
      scrollW: document.documentElement.scrollWidth,
      scrollH: document.documentElement.scrollHeight,
      innerW: innerWidth,
      innerH: innerHeight,
      minFont,
      minFontText: fonts.find((f) => f.size === minFont)?.text ?? "",
      small,
      targets: targets.length,
      blue,
      hasEmoji: /\p{Extended_Pictographic}|\uFE0F/u.test(document.body.innerText),
      locked: document.querySelector("[data-tvrc]")?.getAttribute("data-locked"),
      hatSpiegel: Boolean(document.querySelector("[data-tvrc-mirror]")),
    };
  });
  await phone.screenshot({ path: path.join(OUT, "fernbedienung-ruhig-390x844.png") });
  metrics.handy = layout;
  check(
    "Wenn die Fernbedienung bei 390×844 offen ist, dann scrollt die Seite nicht, Schrift ist ab 16 px, Ziele ab 44 px, keine Emojis und kein Blau.",
    layout.scrollW <= 390 &&
      layout.scrollH <= 844 &&
      layout.minFont >= 16 &&
      layout.small.length === 0 &&
      layout.blue.length === 0 &&
      layout.hasEmoji === false &&
      layout.hatSpiegel,
    layout,
  );
  check(
    "Wenn die Fernbedienung offen ist, dann gibt es im Browser keine Seitefehler.",
    pageErrors.length === 0,
    { pageErrors, consoleErrors },
  );

  await tvCtx.close();
  await phoneCtx.close();
  await browser.close();
  browser = null;
} catch (error) {
  check("Wenn der Prüflauf durchläuft, dann endet er ohne unerwarteten Fehler.", false, { error: String(error?.stack ?? error) });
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
fs.writeFileSync(path.join("tmp", "fernbedienung-ruhig-check.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report.counts));
if (failures.length) {
  console.error(JSON.stringify(failures, null, 2));
  process.exit(1);
}
