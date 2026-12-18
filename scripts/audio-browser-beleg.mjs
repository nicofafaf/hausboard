/**
 * Browser-Audio-Beleg (Politur-Runde 2, Punkt 1).
 *
 * Prüft in Headless-Chromium (Playwright) alle 22 Clips in OGG und MP3:
 * - WebAudio decodeAudioData ohne Fehler,
 * - HTMLAudioElement spielt ab, currentTime steigt,
 * - Dauer passt zu public/assets/familieparty/audio/messung.json.
 * Danach prüft es die WebAudio-Synthese, wenn die Audiodateien fehlen.
 *
 * Start: node scripts/audio-browser-beleg.mjs --base http://127.0.0.1:3017
 * Voraussetzung: laufender Server mit FP_DEV_ROUTE=1 (Produktion oder Dev).
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const ROOT = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const AUDIO_DIR = path.join(ROOT, "public", "assets", "familieparty", "audio");
const args = process.argv.slice(2);
const baseIndex = args.indexOf("--base");
const BASE = baseIndex >= 0 ? args[baseIndex + 1] : "http://127.0.0.1:3017";
const outIndex = args.indexOf("--out");
const OUT = outIndex >= 0 ? args[outIndex + 1] : "";

const messung = JSON.parse(readFileSync(path.join(AUDIO_DIR, "messung.json"), "utf8"));
const clipIds = Object.keys(messung.clips);
const matrixIds = Array.from({ length: 12 }, (_, index) => `A-${String(index + 1).padStart(2, "0")}`);
const matrixAbgedeckt = [
  ...new Set(matrixIds.filter((id) => clipIds.some((clipId) => messung.clips[clipId].art === id))),
];
const MATRIX_VOLLSTAENDIG =
  matrixIds.length === matrixAbgedeckt.length && matrixIds.every((id, index) => id === matrixAbgedeckt[index]);

const KLANG_KNOPF = [
  "Würfel",
  "Schritt",
  "Taler",
  "Schlüssel",
  "Ereigniskarte",
  "Aussetzen",
  "Zoll",
  "Duell",
  "Schleuse",
  "Shop",
  "Gabelung",
  "Handkarte",
];

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--autoplay-policy=no-user-gesture-required"],
});

const ergebnis = {
  basis: BASE,
  werkzeug: `Playwright/Chromium ${browser.version()}, headless`,
  clips: clipIds.length,
  dateien: clipIds.length * 2,
  matrix: { soll: matrixIds, abgedeckt: matrixAbgedeckt, vollstaendig: MATRIX_VOLLSTAENDIG },
  decode: [],
  htmlAudio: [],
  syntheseFallback: null,
  klangTestMitDateien: null,
  fehler: [],
};

function fehlerText(error) {
  return error instanceof Error ? error.message : String(error);
}

/* --- 1. WebAudio decodeAudioData + HTMLAudioElement für alle 44 Dateien --- */
try {
  const page = await browser.newPage();
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(fehlerText(error)));
  await page.goto(`${BASE}/dev/styleguide`, { waitUntil: "domcontentloaded" });

  for (const clipId of clipIds) {
    const eintrag = messung.clips[clipId];
    for (const fmt of ["ogg", "mp3"]) {
      const sollDauer = eintrag.files[fmt].duration;
      const url = `/assets/familieparty/audio/${clipId}.${fmt}`;
      const probe = await page.evaluate(
        async ({ url, token, timeoutMs }) => {
          const out = { decode: null, html: null };
          try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const roh = await response.arrayBuffer();
            const Ctor = window.AudioContext ?? window.webkitAudioContext;
            if (!window.__audioTestCtx) window.__audioTestCtx = new Ctor();
            const ctx = window.__audioTestCtx;
            if (ctx.state === "suspended") await ctx.resume();
            const t0 = performance.now();
            try {
              const puffer = await ctx.decodeAudioData(roh.slice(0));
              out.decode = {
                ok: true,
                dauer: puffer.duration,
                kanaele: puffer.numberOfChannels,
                sampleRate: puffer.sampleRate,
                ms: Math.round((performance.now() - t0) * 10) / 10,
                ctxZustand: ctx.state,
              };
            } catch (error) {
              out.decode = {
                ok: false,
                fehler: String(error?.message ?? error),
                ms: Math.round((performance.now() - t0) * 10) / 10,
                ctxZustand: ctx.state,
              };
            }
          } catch (error) {
            out.decode = { ok: false, fehler: String(error?.message ?? error) };
          }

          try {
            const audio = new Audio();
            audio.preload = "auto";
            audio.volume = 0.001;
            audio.src = url;
            const messung = await new Promise((resolve) => {
              const zeiten = [];
              let beendet = false;
              let fehler = null;
              let erstesBild = null;
              const start = performance.now();
              const fertig = () => {
                cleanup();
                resolve({ zeiten, beendet, fehler, dauer: Number.isFinite(audio.duration) ? audio.duration : null, ersteLatenzMs: erstesBild, gesamtMs: Math.round(performance.now() - start) });
              };
              const cleanup = () => {
                audio.removeEventListener("timeupdate", onTime);
                audio.removeEventListener("ended", onEnded);
                audio.removeEventListener("error", onError);
                window.clearTimeout(timeout);
                window.clearInterval(poll);
              };
              const onTime = () => {
                if (erstesBild === null && audio.currentTime > 0) erstesBild = Math.round(performance.now() - start);
                zeiten.push(Math.round(audio.currentTime * 1000) / 1000);
              };
              const onEnded = () => {
                beendet = true;
                zeiten.push(Math.round(audio.currentTime * 1000) / 1000);
                fertig();
              };
              const onError = () => {
                fehler = audio.error ? `MediaError ${audio.error.code}: ${audio.error.message}` : "Audio-Fehler";
                fertig();
              };
              const timeout = window.setTimeout(fertig, timeoutMs);
              const poll = window.setInterval(() => {
                if (audio.currentTime > 0) zeiten.push(Math.round(audio.currentTime * 1000) / 1000);
              }, 25);
              audio.addEventListener("timeupdate", onTime);
              audio.addEventListener("ended", onEnded);
              audio.addEventListener("error", onError);
              audio.play().catch((error) => {
                fehler = String(error?.message ?? error);
                fertig();
              });
            });
            const eindeutig = [...new Set(messung.zeiten)];
            const max = eindeutig.length ? Math.max(...eindeutig) : 0;
            out.html = {
              ok: !messung.fehler && max > 0 && messung.beendet,
              currentTimeStart: eindeutig[0] ?? 0,
              currentTimeMax: max,
              steigt: eindeutig.length > 1 || (max > 0 && messung.beendet),
              beendet: messung.beendet,
              dauer: messung.dauer,
              ersteLatenzMs: messung.ersteLatenzMs,
              gesamtMs: messung.gesamtMs,
              fehler: messung.fehler,
            };
          } catch (error) {
            out.html = { ok: false, fehler: String(error?.message ?? error) };
          }
          return out;
        },
        { url, token: `${clipId}-${fmt}`, timeoutMs: Math.max(3500, Math.ceil(sollDauer * 1000 + 1500)) },
      );

      const decode = probe.decode;
      const html = probe.html;
      const decodeDiff = decode?.ok ? Math.abs(decode.dauer - sollDauer) : null;
      const htmlDiff = html?.ok && html.dauer !== null ? Math.abs(html.dauer - sollDauer) : null;
      const decodeOk = Boolean(decode?.ok && decodeDiff !== null && decodeDiff <= 0.1);
      const htmlOk = Boolean(html?.ok && htmlDiff !== null && htmlDiff <= 0.15);
      ergebnis.decode.push({
        clip: clipId,
        format: fmt,
        ok: decodeOk,
        dauer: decode?.dauer ?? null,
        soll: sollDauer,
        diff: decodeDiff === null ? null : Math.round(decodeDiff * 1000) / 1000,
        ...decode,
      });
      ergebnis.htmlAudio.push({
        clip: clipId,
        format: fmt,
        ok: htmlOk,
        dauer: html?.dauer ?? null,
        soll: sollDauer,
        diff: htmlDiff === null ? null : Math.round(htmlDiff * 1000) / 1000,
        ...html,
      });
    }
  }
  ergebnis.seitenfehlerDateien = pageErrors;
  await page.close();
} catch (error) {
  ergebnis.fehler.push(`Dateiprüfung: ${fehlerText(error)}`);
}

/* --- 2. Synthese-Fallback ohne Audiodateien (klangtest=1, 404 für Audio) --- */
async function klangTest({ dateienFehlen }) {
  const page = await browser.newPage();
  const pageErrors = [];
  const audioAnfragen = [];
  page.on("pageerror", (error) => pageErrors.push(fehlerText(error)));
  if (dateienFehlen) {
    await page.route("**/assets/familieparty/audio/**", async (route) => {
      audioAnfragen.push(route.request().url());
      await route.fulfill({ status: 404, contentType: "text/plain", body: "Datei fehlt (Test)" });
    });
  }
  await page.goto(`${BASE}/dev/familieparty?klangtest=1&spieler=4&neu=1&only=tv`, {
    waitUntil: "domcontentloaded",
  });
  await page.waitForSelector('[role="dialog"][aria-label="Klangprüfung"]', { timeout: 10000 });
  const werte = [];
  for (const label of KLANG_KNOPF) {
    const button = page.locator('[role="dialog"] button', { hasText: new RegExp(`^${label}$`) });
    await button.click();
    let maxRms = 0;
    let zustand = null;
    const start = Date.now();
    for (let i = 0; i < 14; i += 1) {
      await page.waitForTimeout(30);
      const zustandJetzt = await page.evaluate(() => {
        const fn = window.__fpKlangState;
        return typeof fn === "function" ? fn() : null;
      });
      zustand = zustandJetzt;
      if (zustandJetzt && Number.isFinite(zustandJetzt.rms)) maxRms = Math.max(maxRms, zustandJetzt.rms);
    }
    werte.push({
      klang: label,
      maxRms: Math.round(maxRms * 100000) / 100000,
      zustand: zustand?.state ?? null,
      ms: Date.now() - start,
    });
  }
  const spuren = await page.evaluate(() => (window.__fpKlang ?? []).map((eintrag) => eintrag.clip ?? null));
  await page.close();
  return {
    dateienFehlen,
    audioAnfragen: audioAnfragen.length,
    klaenge: werte,
    alleMitPegel: werte.every((eintrag) => eintrag.maxRms > 0),
    spurenGezaehlt: spuren.length,
    spurenClips: [...new Set(spuren.filter(Boolean))],
    seitenfehler: pageErrors.length,
    seitenfehlerTexte: pageErrors,
  };
}

try {
  ergebnis.syntheseFallback = await klangTest({ dateienFehlen: true });
} catch (error) {
  ergebnis.fehler.push(`Synthese-Fallback: ${fehlerText(error)}`);
}

try {
  ergebnis.klangTestMitDateien = await klangTest({ dateienFehlen: false });
} catch (error) {
  ergebnis.fehler.push(`Klangtest mit Dateien: ${fehlerText(error)}`);
}

await browser.close();

/* --- Zusammenfassung --- */
const decodeOk = ergebnis.decode.filter((e) => e.ok).length;
const htmlOk = ergebnis.htmlAudio.filter((e) => e.ok).length;
const maxDecodeDiff = Math.max(...ergebnis.decode.filter((e) => e.ok).map((e) => e.diff ?? 0));
const maxHtmlDiff = Math.max(...ergebnis.htmlAudio.filter((e) => e.ok).map((e) => e.diff ?? 0));
ergebnis.zusammenfassung = {
  decodeOk,
  htmlOk,
  dateien: ergebnis.dateien,
  maxDecodeDiff: Math.round(maxDecodeDiff * 1000) / 1000,
  maxHtmlDiff: Math.round(maxHtmlDiff * 1000) / 1000,
  matrixVollstaendig: MATRIX_VOLLSTAENDIG,
  fallbackOk: Boolean(ergebnis.syntheseFallback?.alleMitPegel && ergebnis.syntheseFallback?.seitenfehler === 0),
  bestanden:
    decodeOk === ergebnis.dateien &&
    htmlOk === ergebnis.dateien &&
    MATRIX_VOLLSTAENDIG &&
    Boolean(ergebnis.syntheseFallback?.alleMitPegel) &&
    ergebnis.fehler.length === 0,
};

if (OUT) writeFileSync(OUT, JSON.stringify(ergebnis, null, 2));
console.log(JSON.stringify(ergebnis.zusammenfassung, null, 2));
for (const e of ergebnis.decode.filter((x) => !x.ok)) console.log("DECODE-FEHLER", e.clip, e.format, e.fehler ?? e.diff);
for (const e of ergebnis.htmlAudio.filter((x) => !x.ok)) console.log("HTML-FEHLER", e.clip, e.format, e.fehler ?? `${e.dauer} vs ${e.soll} (max ${e.currentTimeMax})`);
if (ergebnis.syntheseFallback) console.log("FALLBACK", ergebnis.syntheseFallback.alleMitPegel, ergebnis.syntheseFallback.seitenfehler);
if (ergebnis.fehler.length) console.log("FEHLER", ergebnis.fehler);
process.exit(ergebnis.zusammenfassung.bestanden ? 0 : 1);
