#!/usr/bin/env node
/**
 * W2-Vorlagen: 30 Aufgabenpakete, 10 Belohnungen, Sonntagsrückblick.
 * Szenarien 8–10: Einspielen idempotent (Paketkennung + Aufgabenschlüssel),
 * alle Pakete = 30 Aufgaben + 10 Belohnungen, Sonntagsrückblick zeigt
 * gespeicherte Werte der Vorwoche.
 *
 * Aufruf: node scripts/vorlagen-check.mjs
 */
import path from "node:path";
import { chromium } from "playwright";
import { startTvCheck } from "./lib/tv-check-env.mjs";

const results = [];
const failures = [];
function check(sentence, cond, detail) {
  const ok = Boolean(cond);
  results.push({ sentence, ok, detail });
  if (!ok) failures.push({ sentence, detail });
  console.log(`${ok ? "OK  " : "FAIL"} ${sentence}${detail === undefined ? "" : ` ${JSON.stringify(detail).slice(0, 700)}`}`);
}
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const kit = await startTvCheck({ stateSpecs: { TV_STATE: "tv", AUTH_STATE: "admin" } }).catch((err) => {
  console.error(`FEHLER: ${err.message}`);
  process.exit(1);
});
const BASE = kit.base;
const ADMIN = kit.states.AUTH_STATE;
const TV = kit.states.TV_STATE;

const api = async (request, method, url, body) => {
  const headers = { ...(await request.storageState()).cookies?.length ? {} : {} };
  const cookieText = ((await request.storageState()).cookies || [])
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  const res = await request.fetch(`${BASE}${url}`, {
    method,
    headers: { ...headers, cookie: cookieText, "content-type": "application/json" },
    data: body === undefined ? undefined : body,
  });
  return res.json();
};

let browser = null;
try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    storageState: ADMIN,
    locale: "de-DE",
  });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e).slice(0, 160)));

  const getApi = () => api(page.request, "GET", "/api/vorlagen");
  const postApi = (body) => api(page.request, "POST", "/api/vorlagen", body);

  // ---------- Szenario 8: ein Paket, zweimal einspielen ----------
  await page.goto(`${BASE}/vorlagen`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-vorlage-option]", { timeout: 20000 });
  await sleep(400);
  const vorher = await getApi();
  const offenKeys = await page.$$eval("[data-vorlage-option]", (els) =>
    els.filter((el) => !el.disabled).map((el) => el.getAttribute("data-vorlage-option")),
  );
  const wahl = offenKeys[0] ?? "kueche.arbeitsflaechen";
  if (offenKeys.length > 0) {
    await page.locator(`[data-vorlage-option="${wahl}"]`).check();
  }
  await page.locator("[data-vorlage-einspielen]").click();
  await page.waitForFunction(
    (alt) => Number(document.querySelector("[data-vorlage-anzahl-pakete]")?.textContent) >= 0 &&
      document.querySelector("[data-vorlage-meldung]")?.textContent?.includes("eingespielt"),
    null,
    { timeout: 15000 },
  ).catch(() => {});
  await sleep(400);
  const nachErstem = await getApi();
  const paketeNachErstem = Number(await page.textContent("[data-vorlage-anzahl-pakete]"));
  const aufgabenNachErstem = Number(await page.textContent("[data-vorlage-anzahl-aufgaben]"));

  await page.locator("[data-vorlage-einspielen]").click();
  await sleep(600);
  const nachZweitem = await getApi();
  const paketeNachZweitem = Number(await page.textContent("[data-vorlage-anzahl-pakete]"));
  const aufgabenNachZweitem = Number(await page.textContent("[data-vorlage-anzahl-aufgaben]"));

  const einmal = await postApi({ pakete: [wahl] });
  check(
    `Szenario 8: Paket „${wahl}“ einspielen legt Paket und Aufgabe an; zweimal einspielen verdoppelt nichts.`,
    nachErstem.anzahl.aufgaben === vorher.anzahl.aufgaben + (vorher.stand.aufgaben.includes(wahl) ? 0 : 1) &&
      paketeNachErstem === nachErstem.anzahl.pakete &&
      aufgabenNachErstem === nachErstem.anzahl.aufgaben &&
      JSON.stringify(nachZweitem.anzahl) === JSON.stringify(nachErstem.anzahl) &&
      paketeNachZweitem === paketeNachErstem &&
      aufgabenNachZweitem === aufgabenNachErstem &&
      einmal.neu.pakete === 0 &&
      einmal.neu.aufgaben === 0 &&
      pageErrors.length === 0,
    {
      vorher: vorher.anzahl,
      nachErstem: nachErstem.anzahl,
      nachZweitem: nachZweitem.anzahl,
      einmalNeu: einmal.neu,
    },
  );

  // ---------- Szenario 9: alle Pakete + Belohnungen + Sonntagsrückblick ----------
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("[data-vorlage-option]", { timeout: 20000 });
  await sleep(400);
  await page.locator("[data-vorlage-alle]").click();
  await sleep(150);
  const angekreuzt = await page.$$eval("input[data-vorlage-option]:checked, input[data-vorlage-belohnung]:checked", (els) => els.length);
  await page.locator("[data-vorlage-einspielen]").click();
  await page.waitForFunction(
    () => document.querySelector("[data-vorlage-meldung]")?.textContent?.includes("eingespielt"),
    null,
    { timeout: 15000 },
  ).catch(() => {});
  await sleep(500);
  const alle = await getApi();
  const pageZahlen = await page.evaluate(() => ({
    pakete: Number(document.querySelector("[data-vorlage-anzahl-pakete]")?.textContent),
    aufgaben: Number(document.querySelector("[data-vorlage-anzahl-aufgaben]")?.textContent),
    belohnungen: Number(document.querySelector("[data-vorlage-anzahl-belohnungen]")?.textContent),
    optionen: document.querySelectorAll("[data-vorlage-option]").length,
    belohnungOptionen: document.querySelectorAll("[data-vorlage-belohnung]").length,
    sonntag: Boolean(document.querySelector("[data-vorlage-sonntag]")?.checked),
  }));
  const nochmal = await postApi({
    pakete: await page.$$eval("[data-vorlage-option]", (els) => els.map((el) => el.getAttribute("data-vorlage-option"))),
    belohnungen: await page.$$eval("[data-vorlage-belohnung]", (els) => els.map((el) => el.getAttribute("data-vorlage-belohnung"))),
    sonntag: true,
  });
  check(
    "Szenario 9: Alle Pakete wählen ergibt 30 Pakete mit 30 Aufgaben und 10 Belohnungen; nochmal einspielen doppelt nichts.",
    pageZahlen.pakete === 30 &&
      pageZahlen.aufgaben === 30 &&
      pageZahlen.belohnungen === 10 &&
      pageZahlen.optionen === 30 &&
      pageZahlen.belohnungOptionen === 10 &&
      pageZahlen.sonntag &&
      alle.anzahl.pakete === 30 &&
      alle.anzahl.aufgaben === 30 &&
      alle.anzahl.belohnungen === 10 &&
      alle.stand.sonntag === true &&
      alle.belohnungen.length === 10 &&
      alle.belohnungen.find((b) => b.key === "filmabend")?.cost === 60 &&
      alle.belohnungen.find((b) => b.key === "ausflug")?.cost === 120 &&
      alle.belohnungen.find((b) => b.key === "talerbonus")?.cost === 90 &&
      nochmal.neu.pakete === 0 &&
      nochmal.neu.aufgaben === 0 &&
      nochmal.neu.belohnungen === 0 &&
      JSON.stringify(nochmal.anzahl) === JSON.stringify(alle.anzahl),
    { pageZahlen, anzahl: alle.anzahl, nochmalNeu: nochmal.neu, angekreuzt },
  );

  // ---------- Szenario 10: Sonntagsrückblick – Woche gewechselt → gespeicherte Vorwoche ----------
  const sonntagA = "2026-12-27"; // KW 2026-W52
  const montagB = "2026-12-28"; // KW 2026-W53
  const gespeichert = await api(page.request, "POST", `/api/wochenrueckblick?tag=${sonntagA}`);
  const statsA = gespeichert.stats;
  await page.goto(`${BASE}/wochenrueckblick?tag=${montagB}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await page.waitForSelector("[data-rueckblick]", { timeout: 20000 });
  await sleep(250);
  const ansicht = await page.evaluate(() => {
    const root = document.querySelector("[data-rueckblick]");
    const personen = [...document.querySelectorAll("[data-rueckblick-person]")].map((el) => ({
      id: el.getAttribute("data-rueckblick-person"),
      done: el.getAttribute("data-rueckblick-done"),
      punkte: el.getAttribute("data-rueckblick-punkte"),
    }));
    return {
      woche: root?.getAttribute("data-rueckblick-woche"),
      von: root?.getAttribute("data-rueckblick-von"),
      bis: root?.getAttribute("data-rueckblick-bis"),
      gespeichert: root?.getAttribute("data-rueckblick-gespeichert"),
      vorwoche: root?.getAttribute("data-rueckblick-vorwoche"),
      geschafft: (document.querySelector("[data-rueckblick-geschafft]")?.textContent || "").trim(),
      taler: (document.querySelector("[data-rueckblick-taler]")?.textContent || "").trim(),
      top: (document.querySelector("[data-rueckblick-top]")?.textContent || "").trim(),
      personen,
    };
  });
  check(
    "Szenario 10: Nach dem Wochenwechsel zeigt der Sonntagsrückblick die gespeicherten Werte der Vorwoche (nicht die Live-Rechnung).",
    statsA.weekKey === "2026-W52" &&
      ansicht.woche === statsA.weekKey &&
      ansicht.von === statsA.from &&
      ansicht.bis === statsA.to &&
      ansicht.gespeichert === "true" &&
      ansicht.vorwoche === "true" &&
      ansicht.geschafft === String(statsA.totalDone) &&
      ansicht.taler === String(statsA.totalTaler) &&
      ansicht.personen.length === statsA.people.length &&
      ansicht.personen.every((p, i) => p.id === statsA.people[i].personId && p.done === String(statsA.people[i].done)),
    { statsA: { weekKey: statsA.weekKey, from: statsA.from, to: statsA.to, totalDone: statsA.totalDone, totalTaler: statsA.totalTaler }, ansicht },
  );

  // Dieselbe gespeicherte Woche als Folie am TV (Sonntag).
  const ctxTv = await browser.newContext({ viewport: { width: 1920, height: 1080 }, storageState: TV, locale: "de-DE" });
  const tv = await ctxTv.newPage();
  await tv.goto(`${BASE}/tv?tag=${sonntagA}`, { waitUntil: "domcontentloaded", timeout: 30000 });
  await tv.waitForSelector("[data-tvh-folie='rueckblick']", { state: "attached", timeout: 30000 });
  const tvFolie = await tv.evaluate(() => {
    const el = document.querySelector("[data-tvh-folie='rueckblick']");
    return {
      taler: (el?.querySelector("[data-tvh-rueckblick-taler]")?.textContent || "").trim(),
      geschafft: (el?.querySelector("[data-tvh-rueckblick-geschafft]")?.textContent || "").trim(),
    };
  });
  check(
    "Szenario 10: Die Sonntagsfolie am TV zeigt dieselbe gespeicherte Wochenstatistik.",
    tvFolie.taler === `Taler gesamt: ${statsA.totalTaler}` &&
      (statsA.totalDone === 0 || tvFolie.geschafft === `Diese Woche geschafft: ${statsA.totalDone}`),
    { tvFolie, statsA: { totalDone: statsA.totalDone, totalTaler: statsA.totalTaler } },
  );
  await ctxTv.close();

  check("Keine Fehler im Browser.", pageErrors.length === 0, pageErrors);
  await ctx.close();
} finally {
  await browser?.close().catch(() => {});
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} grün`);
if (failed.length > 0) process.exit(1);
