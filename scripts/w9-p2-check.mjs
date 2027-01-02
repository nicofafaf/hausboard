#!/usr/bin/env node
/**
 * Welle W9 – P2: Echte Sichtprüfung (ohne echtes Gerät).
 *
 * Prüft im echten Browser (Harness mit DB, Build, Server, Chromium):
 *  (a) Update-Hinweis in emulierter installierter PWA (display-mode: standalone):
 *      echter neuer Service Worker (erhöhter Cache-Name), Banner
 *      „Neue Fassung bereit.", Knöpfe ≥ 44×44, „Später" ohne Neuladen,
 *      „Neu laden" lädt neu und aktiviert den neuen Cache.
 *  (b) Flugmodus-Simulation (ctx.setOffline) für ALLE erreichbaren Shell-Routen
 *      unter app/(shell)/: online einmal laden, dann offline jede Route:
 *      letzter guter Stand oder ruhige Offline-Seite, keine Browser-
 *      Fehlerseite, kein Überlauf; ruhiger Offline-Streifen sichtbar; eine nie
 *      besuchte Shell-Route zeigt die ruhige Offline-Seite; /api bleibt im Netz.
 *      W10 P4: dazu die dynamische Einzelspiel-Route (offlinefähig, letzter
 *      guter Stand), die 4 Umleitungs-Aliasse (offline letzter guter Stand des
 *      Ziels statt ruhiger Offline-Seite) und /dev/* (bewusst ausgenommen,
 *      nie im Cache, immer Netz).
 *  (c) Nach Reconnect (ctx.setOffline(false)): navigator.onLine true, Streifen
 *      verschwindet ohne Neuladen, /api/events antwortet wieder 200, Seite neu
 *      geladen zeigt den aktuellen Stand.
 *
 * Protokoll: docs/pwa-pruefung-ergebnis.md
 * Aufruf: node scripts/w9-p2-check.mjs
 */
import { evalMitLimit, limitiereSeite } from "./lib/eval-limit.mjs";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { klickeSicher, warteAufOverlay, warteBis } from "./lib/warte.mjs";

const ROOT = process.cwd();
const DEPS = "/tmp/chromedeps/root";
if (fs.existsSync(`${DEPS}/usr/lib/x86_64-linux-gnu`)) {
  process.env.LD_LIBRARY_PATH =
    process.env.LD_LIBRARY_PATH || `${DEPS}/usr/lib/x86_64-linux-gnu:${DEPS}/lib/x86_64-linux-gnu`;
  process.env.FONTCONFIG_PATH =
    process.env.FONTCONFIG_PATH || (fs.existsSync("/tmp/chromedeps/etc/fonts") ? "/tmp/chromedeps/etc/fonts" : `${DEPS}/etc/fonts`);
}

const { chromium } = await import("playwright");
const { startTvCheck } = await import("./lib/tv-check-env.mjs");
const { mitSwSperre } = await import("./lib/sw-sperre.mjs");
const { pool, mitSwWarteschlange } = await import("./lib/pool.mjs");
const { leseLast, zaehleEigeneBurner } = await import("./lib/lastmessung.mjs");
const { FORTSCHRITT_SCHEMA_VERSION, teileOfflineRouten, w9p2FremdLast, w9p2OfflineBudgetMs, offlineResumePlan, resumeFortschrittText, teilFortschrittEintrag, ladeTeilFortschritt, ladeFortschritt, teilRoteGruende, schreibeRotgruendeVerlauf, resumeTeilText, mitNavigationsRetry } = await import("./lib/w9p2-offline.mjs");

const { W9P2_BUDGET_STANDARD_MS, W9P2_TEILE, W9P2_TEIL_LABEL, w9p2TeilBudgetMs, zeitlimitMs, zeitlimitText } = await import("./lib/skript-limit.mjs");

const startedAt = Date.now();
// W33 P2: Der bestehende Check teilt sich in drei Teile (Update-Banner,
// Offline, Reconnect). Jeder Teil laeuft als eigener Prozess mit eigenem
// Zeitbudget; der Elternprozess misst die Gesamtzeit und fasst zusammen.
const TEIL = String(process.env.W9P2_TEIL || "alle").trim();
const FORTSETZEN = process.env.W9P2_FORTSETZEN === "1" || process.argv.includes("--fortsetzen");
if (TEIL !== "alle" && !W9P2_TEILE.includes(TEIL)) {
  console.error(`W9 P2: unbekannter Teil „${TEIL}“ (erlaubt: ${W9P2_TEILE.join(", ")})`);
  process.exit(1);
}
const istTeil = TEIL !== "alle";
const standardBudget = istTeil ? w9p2TeilBudgetMs(TEIL, undefined) : W9P2_BUDGET_STANDARD_MS;
// W32 P2/W33 P2/W34 P1: Budget je Teil aus HAUSBOARD_W9P2_BUDGET_MS. Der
// Offline-Teil koppelt sein Budget an die Fremdlast (eigene Burner werden
// abgezogen); bei hoher Fremdlast darf er laenger laufen.
const BUDGET_BASIS_MS = istTeil ? zeitlimitMs(process.env.HAUSBOARD_W9P2_BUDGET_MS, standardBudget) : null;
const offlineFremdLast = TEIL === "offline" ? w9p2FremdLast(leseLast(), zaehleEigeneBurner()) : null;
const BUDGET_MS = !istTeil ? null : TEIL === "offline" ? w9p2OfflineBudgetMs(BUDGET_BASIS_MS, offlineFremdLast) : BUDGET_BASIS_MS;
const OFFLINE_ZWISCHEN_DATEI = TEIL === "offline"
  ? process.env.W9P2_OFFLINE_ZWISCHEN || path.join(ROOT, "screenshots", "wellen", "w9-p2-offline-zwischen.json")
  : null;
// W37 P3: Fortschritt fuer alle drei Teile (Update-Banner, Offline, Reconnect).
const FORTSCHRITT_DATEI = process.env.W9P2_FORTSCHRITT_DATEI || path.join(ROOT, "screenshots", "wellen", "w9-p2-fortschritt.json");
// W39 P3: Verlauf der roten Fortschrittsgruende ueber Wellen.
const ROTGRUENDE_DATEI = process.env.W9P2_ROTGRUENDE_DATEI || path.join(ROOT, "screenshots", "wellen", "w9-p2-rotgruende-verlauf.json");
// W38 P3: Build-ID des aktuellen Builds bindet den Fortschritt an diesen Stand.
let FORTSCHRITT_BUILD_ID = null;
try {
  FORTSCHRITT_BUILD_ID = fs.readFileSync(path.join(ROOT, ".next", "BUILD_ID"), "utf8").trim() || null;
} catch {
  FORTSCHRITT_BUILD_ID = null;
}
const results = [];
const details = {
  phasen: {},
  budgetMs: BUDGET_MS,
  budgetBasisMs: BUDGET_BASIS_MS,
  fremdLast: offlineFremdLast,
  teil: TEIL,
  verschoben: false,
};
let letzterZwischenstand = null;
function teilAusgabe(extra = {}) {
  const dauer = Number(((Date.now() - startedAt) / 1000).toFixed(2));
  const rot = results.filter((r) => !r.ok);
  return { ok: results.length - rot.length, rot: rot.length, dauerSekunden: dauer, results, details, ...extra };
}
function schreibeTeilAusgabe(ausgabe) {
  if (!process.env.W9P2_TEIL_AUSGABE) return;
  try {
    const ziel = process.env.W9P2_TEIL_AUSGABE;
    const tmp = `${ziel}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(ausgabe, null, 2));
    fs.renameSync(tmp, ziel);
  } catch {
    // Elternprozess meldet dann einen fehlenden Teilbericht.
  }
}
function speichereOfflineZwischen(stand) {
  if (!OFFLINE_ZWISCHEN_DATEI) return;
  try {
    fs.mkdirSync(path.dirname(OFFLINE_ZWISCHEN_DATEI), { recursive: true });
    const tmp = `${OFFLINE_ZWISCHEN_DATEI}.tmp-${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(stand, null, 2));
    fs.renameSync(tmp, OFFLINE_ZWISCHEN_DATEI);
  } catch {
    // Zwischenstand ist Zusatzinformation; der Lauf laeuft weiter.
  }
}
function merkeOfflineZwischenstand(stand) {
  letzterZwischenstand = stand;
  details.zwischenstand = {
    zeit: stand.zeit,
    phase: stand.phase,
    gruppe: stand.gruppe ?? null,
    gruppen: Object.keys(stand.gruppen ?? {}),
  };
  speichereOfflineZwischen(stand);
}
function markiereOfflineVerschoben(grund) {
  if (!istTeil || TEIL !== "offline" || details.verschoben) return;
  details.verschoben = true;
  details.verschobenGrund = grund;
  pruefe("W9 P2 Teil Offline: verschoben", true, grund);
  const ausgabe = teilAusgabe({ verschoben: true, verschobenGrund: grund });
  schreibeTeilAusgabe(ausgabe);
  if (letzterZwischenstand) {
    speichereOfflineZwischen({
      ...letzterZwischenstand,
      verschoben: true,
      verschobenGrund: grund,
      details: { ...letzterZwischenstand.details, verschoben: true, verschobenGrund: grund },
    });
  }
  console.error(`W9 P2 [Offline]: verschoben: ${grund}`);
  process.exit(0);
}
const budgetTimer = istTeil
  ? setTimeout(() => {
      const grund = `Zeitbudget ${zeitlimitText(BUDGET_MS)} ueberschritten`;
      if (TEIL === "offline") {
        markiereOfflineVerschoben(grund);
        return;
      }
      console.error(`W9 P2 [${W9P2_TEIL_LABEL[TEIL]}]: ${grund}, Abbruch.`);
      process.exit(1);
    }, BUDGET_MS)
  : null;
budgetTimer?.unref?.();
let phasenMarke = startedAt;
function phaseFertig(name) {
  const jetzt = Date.now();
  details.phasen[name] = Number(((jetzt - phasenMarke) / 1000).toFixed(2));
  phasenMarke = jetzt;
}
// W17 P1: Mehrere Seiten teilen sich einen Kontext und Service Worker. Die
// Zahl ist über die Umgebung einstellbar. Gemessen (Einzellauf, 2. Januar
// 2027): 3 Seiten 37,0 s (online 8,75 s, offline 3,88 s), 4 Seiten 43,1 s
// (online 7,95 s, offline 3,02 s, Update-Phase schwankt), 5 Seiten hängen in
// der Online-Runde. Deshalb bleibt 3 der Standard, aber jede Seite bekommt
// feste Routen (keine zwei Arbeiter auf derselben Seite).
const SEITEN = Math.max(1, Math.min(4, Number(process.env.W9_P2_SEITEN ?? 4) || 4));
function pruefe(name, ok, info) {
  results.push({ name, ok: Boolean(ok), info: String(info ?? "") });
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${info ? ` · ${info}` : ""}`);
}

if (TEIL === "alle") {
  const gesamtStart = Date.now();
  const teileErgebnis = {};
  let fortschritt = {};
  let roteGruende = {};
  let fortschrittStatus = FORTSETZEN ? null : "neu";
  if (FORTSETZEN) {
    const geladen = ladeFortschritt(FORTSCHRITT_DATEI, { buildId: FORTSCHRITT_BUILD_ID });
    if (geladen.ok) {
      fortschritt = geladen.teile;
      roteGruende = geladen.roteGruende ?? {};
      fortschrittStatus = "gueltig";
      console.log(`W9 P2 Fortschritt: gueltig (Schema ${geladen.schemaVersion}, Build-ID ${geladen.buildId}).`);
    } else {
      fortschrittStatus = geladen.grund;
      if (geladen.grund !== "fehlt") {
        console.log(`W9 P2 Fortschritt: verworfen (${geladen.grund}); Datei ${FORTSCHRITT_DATEI} wird nicht verwendet.`);
      }
    }
  } else {
    try {
      fs.rmSync(FORTSCHRITT_DATEI, { force: true });
    } catch {
      // egal
    }
  }
  console.log("W9 P2: Teile Update-Banner, Offline, Reconnect mit je eigenem Zeitbudget.");
  for (const teil of W9P2_TEILE) {
    // W37 P3: gruenen Teil aus dem Zwischenstand uebernehmen und ueberspringen.
    const gespeichert = FORTSETZEN
      ? ladeTeilFortschritt({ teile: fortschritt }, teil, {
          buildId: FORTSCHRITT_BUILD_ID,
          schemaVersion: FORTSCHRITT_SCHEMA_VERSION,
        })
      : null;
    if (gespeichert) {
      const dauerS = Number.isFinite(Number(gespeichert.dauerS)) ? Number(gespeichert.dauerS) : 0;
      for (const r of gespeichert.results) results.push(r);
      const resume = {
        aktiv: true,
        quelle: "zwischenstand",
        uebersprungen: true,
        ergebnisse: gespeichert.ergebnisse,
        dauerS,
        zeit: gespeichert.zeit ?? null,
      };
      teileErgebnis[teil] = {
        label: W9P2_TEIL_LABEL[teil],
        ok: true,
        dauerS,
        budgetMs: gespeichert.budgetMs ?? null,
        budgetBasisMs: gespeichert.budgetMs ?? null,
        fremdLast: gespeichert.details?.fremdLast ?? null,
        ergebnisse: gespeichert.ergebnisse,
        gruen: gespeichert.gruen,
        rot: 0,
        verschoben: false,
        verschobenGrund: null,
        phasen: gespeichert.details?.phasen ?? null,
        resume: teil === "offline" ? (gespeichert.details?.offline?.resume ?? resume) : resume,
        schemaVersion: gespeichert.schemaVersion ?? null,
        buildId: gespeichert.buildId ?? null,
        roteGruende: Array.isArray(gespeichert.roteGruende) ? gespeichert.roteGruende : (roteGruende[teil] ?? []),
        uebersprungen: true,
      };
      console.log(`W9 P2 [${W9P2_TEIL_LABEL[teil]}] ${resumeTeilText(teil, gespeichert, W9P2_TEIL_LABEL[teil])}`);
      continue;
    }
    const t0 = Date.now();
    // W36 P3: optionales Teil-Budget HAUSBOARD_W9P2_BUDGET_<TEIL>_MS fuer den Elternprozess.
    const spezBudget = Number(process.env[`HAUSBOARD_W9P2_BUDGET_${teil.toUpperCase()}_MS`]);
    const budget = Number.isFinite(spezBudget) && spezBudget >= 1000
      ? w9p2TeilBudgetMs(teil, spezBudget)
      : w9p2TeilBudgetMs(teil, process.env.HAUSBOARD_W9P2_BUDGET_MS);
    const datei = path.join(os.tmpdir(), `w9-p2-teil-${process.pid}-${teil}.json`);
    try {
      fs.rmSync(datei, { force: true });
    } catch {
      // egal
    }
    const spawnBudget = teil === "offline"
      ? w9p2OfflineBudgetMs(budget, w9p2FremdLast(leseLast(), zaehleEigeneBurner()))
      : budget;
    const lauf = spawnSync(process.execPath, [path.join(ROOT, "scripts", "w9-p2-check.mjs")], {
      cwd: ROOT,
      env: {
        ...process.env,
        W9P2_TEIL: teil,
        W9P2_TEIL_AUSGABE: datei,
        W9P2_FORTSETZEN: FORTSETZEN ? "1" : (process.env.W9P2_FORTSETZEN ?? ""),
        ...(Number.isFinite(spezBudget) && spezBudget >= 1000
          ? { HAUSBOARD_W9P2_BUDGET_MS: String(w9p2TeilBudgetMs(teil, spezBudget)) }
          : {}),
      },
      encoding: "utf8",
      timeout: spawnBudget + 45000,
      maxBuffer: 16 * 1024 * 1024,
    });
    for (const zeile of String(lauf.stdout ?? "").split("\n")) {
      if (/^(OK|FAIL)\s/.test(zeile)) console.log(zeile);
    }
    if (lauf.stderr) {
      for (const zeile of String(lauf.stderr).trim().split("\n").slice(-3)) {
        if (zeile.trim()) console.error(zeile);
      }
    }
    let teilOut = null;
    try {
      teilOut = JSON.parse(fs.readFileSync(datei, "utf8"));
    } catch {
      teilOut = null;
    }
    try {
      fs.rmSync(datei, { force: true });
    } catch {
      // egal
    }
    const dauerS = Number(((Date.now() - t0) / 1000).toFixed(2));
    const okTeil = Boolean(teilOut && lauf.status === 0 && Number(teilOut.rot) === 0);
    if (teilOut && Array.isArray(teilOut.results)) {
      for (const r of teilOut.results) results.push(r);
    } else {
      pruefe(
        `W9 P2 Teil ${W9P2_TEIL_LABEL[teil]}`,
        false,
        `kein Ergebnis (Exit ${lauf.status ?? "?"}${lauf.error ? `, ${String(lauf.error.message ?? lauf.error).slice(0, 80)}` : ""})`,
      );
    }
    const verschoben = Boolean(teilOut?.verschoben);
    const keinErgebnis = teilOut
      ? null
      : `kein Ergebnis (Exit ${lauf.status ?? "?"}${lauf.error ? `, ${String(lauf.error.message ?? lauf.error).slice(0, 80)}` : ""})`;
    const teilRote = teilOut
      ? teilRoteGruende(teilOut)
      : [{ name: `W9 P2 Teil ${W9P2_TEIL_LABEL[teil]}`, info: keinErgebnis ?? "kein Ergebnis" }];
    if (okTeil || teilRote.length > 0) roteGruende[teil] = teilRote;
    if (okTeil && !verschoben) {
      const eintrag = teilFortschrittEintrag(teil, teilOut, dauerS, { buildId: FORTSCHRITT_BUILD_ID });
      if (eintrag) {
        fortschritt[teil] = eintrag;
        roteGruende[teil] = eintrag.roteGruende;
        try {
          fs.mkdirSync(path.dirname(FORTSCHRITT_DATEI), { recursive: true });
          const tmp = `${FORTSCHRITT_DATEI}.tmp-${process.pid}`;
          fs.writeFileSync(
            tmp,
            JSON.stringify(
              {
                hinweis:
                  "W38 P3: Zwischenstand der Teile Update-Banner, Offline, Reconnect mit Schema-Version und Build-ID; gruene Teile werden bei --fortsetzen nur bei passendem Build uebernommen und uebersprungen; rote Gruende je Teil werden mitgespeichert.",
                schemaVersion: FORTSCHRITT_SCHEMA_VERSION,
                buildId: FORTSCHRITT_BUILD_ID,
                teil,
                zeit: new Date().toISOString(),
                teile: fortschritt,
                roteGruende,
              },
              null,
              2,
            ),
          );
          fs.renameSync(tmp, FORTSCHRITT_DATEI);
        } catch {
          // Fortschritt ist Zusatzinformation; der Lauf laeuft weiter.
        }
      }
    }
    teileErgebnis[teil] = {
      label: W9P2_TEIL_LABEL[teil],
      ok: okTeil,
      dauerS,
      budgetMs: Number(teilOut?.details?.budgetMs) || spawnBudget,
      budgetBasisMs: budget,
      fremdLast: teilOut?.details?.fremdLast ?? null,
      ergebnisse: teilOut?.results?.length ?? 0,
      gruen: Number(teilOut?.ok) || 0,
      rot: Number(teilOut?.rot) || 0,
      verschoben,
      verschobenGrund: teilOut?.verschobenGrund ?? null,
      phasen: teilOut?.details?.phasen ?? null,
      resume: teilOut?.details?.offline?.resume ?? null,
      navigationsRetries: Array.isArray(teilOut?.details?.offline?.navigationsRetries) ? teilOut.details.offline.navigationsRetries : [],
      schemaVersion: FORTSCHRITT_SCHEMA_VERSION,
      buildId: FORTSCHRITT_BUILD_ID,
      roteGruende: teilRote,
    };
    console.log(
      `W9 P2 [${W9P2_TEIL_LABEL[teil]}]: ${verschoben ? "verschoben" : okTeil ? "grün" : "rot"}, ${dauerS} s (Budget ${zeitlimitText(Number(teilOut?.details?.budgetMs) || spawnBudget)}), ${teilOut?.ok ?? 0}/${teilOut?.results?.length ?? 0} grün${verschoben ? `; ${teilOut?.verschobenGrund ?? "kein Grund"}` : ""}.`,
    );
    if (teilOut?.details?.offline?.resume?.aktiv) {
      console.log(`W9 P2 [Offline] ${resumeFortschrittText(teilOut.details.offline.resume)}`);
    }
    const retries = Array.isArray(teilOut?.details?.offline?.navigationsRetries) ? teilOut.details.offline.navigationsRetries : [];
    if (retries.length > 0) {
      console.log(
        `W9 P2 [Offline] Navigations-Retries: ${retries.slice(0, 8).map((r) => `${r.route ?? r.url} (${r.url ?? "-"}, ${r.versuche} Versuche, ${r.retryDauerMs ?? "?"} ms Retry: ${r.fehlversuche.map((f) => `#${f.versuch}${f.url ? ` ${f.url}` : ""} ${f.dauerMs ?? "?"} ms`).join(",")})`).join("; ")}.`,
      );
    }
  }
  const gesamtS = Number(((Date.now() - gesamtStart) / 1000).toFixed(2));
  details.teile = teileErgebnis;
  details.navigationsRetries = teileErgebnis.offline?.navigationsRetries ?? [];
  details.resume = teileErgebnis.offline?.resume ?? null;
  details.resumeText = resumeFortschrittText(details.resume);
  details.teileResume = Object.fromEntries(
    W9P2_TEILE.map((teil) => [teil, teileErgebnis[teil]?.uebersprungen === true ? teileErgebnis[teil].resume : null]),
  );
  details.fortschrittDatei = FORTSCHRITT_DATEI;
  details.fortschrittSchemaVersion = FORTSCHRITT_SCHEMA_VERSION;
  details.fortschrittBuildId = FORTSCHRITT_BUILD_ID;
  details.fortschrittStatus = fortschrittStatus;
  details.roteGruende = roteGruende;
  details.gesamtS = gesamtS;
  try {
    const rv = schreibeRotgruendeVerlauf(ROTGRUENDE_DATEI, {
      zeit: new Date().toISOString(),
      buildId: FORTSCHRITT_BUILD_ID,
      roteGruende,
      gesamtS,
    });
    details.rotgruendeVerlauf = {
      datei: ROTGRUENDE_DATEI,
      laeufe: rv.verlauf.laeufe.length,
      gesamtAnzahl: rv.verlauf.gesamtAnzahl,
      jeTeil: rv.verlauf.jeTeil,
    };
  } catch (error) {
    details.rotgruendeFehler = String(error?.message ?? error).slice(0, 180);
  }
  for (const teil of W9P2_TEILE) {
    if (teileErgebnis[teil]?.phasen) details.phasen[teil] = teileErgebnis[teil].phasen;
  }
  console.log(`W9 P2 Teile gesamt: ${gesamtS} s (Update-Banner ${teileErgebnis.update?.dauerS ?? "?"} s, Offline ${teileErgebnis.offline?.dauerS ?? "?"} s, Reconnect ${teileErgebnis.reconnect?.dauerS ?? "?"} s).`);
}

/** Alle erreichbaren Shell-Seiten (app/(shell)/…/page.tsx, ohne /dev und ohne [game]). */
const SHELL_ROUTES = [
  "/",
  "/activity-begriffe",
  "/alltag",
  "/ausgaben",
  "/bereich/charaktere",
  "/bereich/einkauf",
  "/bereich/einstellungen",
  "/bereich/haushalt",
  "/bereich/muell",
  "/bereich/spiele",
  "/bereich/spiele/einzelspiel",
  "/bereich/verwaltung",
  "/bestaetigen",
  "/einkauf",
  "/einstellungen",
  "/figur",
  "/gast-info",
  "/haushalt",
  "/heute",
  "/kalender",
  "/konto",
  "/mehr",
  "/meine",
  "/muell",
  "/papierkorb",
  "/personen",
  "/rueckblick",
  "/tage",
  "/verwalten",
  "/verwaltung",
  "/vorlagen",
  "/woche",
  "/woche/pack",
  "/woche/zug",
  "/wochenrueckblick",
  "/zuruecksetzen",
];
// Nur offline getestet, nie vorher online besucht: muss die ruhige Offline-Seite zeigen.
const UNBESUCHT = "/papierkorb";
// W10 P4: dynamische Route (Einzelspiel) – offlinefähig als letzter guter Stand.
const DYNAMIC_ROUTE = "/bereich/spiele/einzelspiel/karte-01-hafen-blitz";
const ALLE_ROUTEN = [...SHELL_ROUTES, DYNAMIC_ROUTE];
// W10 P4: Umleitungs-Aliasse → Zielpfad (wie ALIAS_ZIELE in public/sw.js).
const ALIASSE = {
  "/heute": "/",
  "/rueckblick": "/verlauf",
  "/verwaltung": "/verwalten",
  "/zuruecksetzen": "/einstellungen",
};
// W10 P4: /dev/* ist bewusst ausgenommen: nie im Cache, immer Netz. Im
// Produktions-Build liefern die Dev-Seiten 404 (Styleguide ist nur Admin).
const DEV_ROUTEN = ["/dev/heute", "/dev/styleguide"];

if (istTeil) {
const { base, swPfad, states, cleanup } = await startTvCheck({
  stateSpecs: { W9_ADMIN: "admin" },
  swKopie: true,
});

const HEUTE = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(new Date());
const HIDE_ON_START = (dayKey) => {
  try {
    window.localStorage.setItem("hausboard.welcome.seen.v1", "1");
    window.sessionStorage.setItem("hausboard.auftritt.v1", "1");
    window.localStorage.setItem("hausboard.auftritt.tag.v1", dayKey);
    for (const id of ["nico", "selina", "lukas", "gast"]) {
      window.localStorage.setItem(`hausboard.begruessung.handy.${id}`, dayKey);
      window.localStorage.setItem(`hausboard.begruessung.tv.${id}`, dayKey);
    }
  } catch {
    // egal
  }
};

let swPath = path.join(ROOT, "public", "sw.js");
if (swPfad) swPath = swPfad;
let swOriginal = null;
let browser;

/**
 * W14: Mobile Breite ohne waagerechten Überlauf. Früher war exakt „412/412“
 * gefordert; offline kann der Layout-Viewport je nach gecachter Seite anders
 * skaliert sein (z. B. 766/766). Entscheidend ist: kein Überlauf und eine
 * echte Handy-Breite.
 */
function breiteOkMobile(breite) {
  const [scroll, inner] = String(breite ?? "").split("/").map(Number);
  if (!Number.isFinite(scroll) || !Number.isFinite(inner)) return false;
  if (inner < 360) return false;
  return scroll <= inner + 1;
}

const handyOptions = {
  viewport: { width: 412, height: 915 },
  deviceScaleFactor: 2.625,
  isMobile: true,
  hasTouch: true,
  locale: "de-DE",
};

async function waitController(page) {
  return page
    .evaluate(async () => {
      if (!("serviceWorker" in navigator)) return false;
      // W32 P2: Auch das Warten auf den Service Worker ist zeitlich begrenzt,
      // damit ein fehlender Worker den Lauf nicht unbegrenzt haengen laesst.
      const bereit = await Promise.race([
        navigator.serviceWorker.ready.then(() => true),
        new Promise((resolve) => setTimeout(() => resolve(false), 8000)),
      ]);
      if (!bereit) return false;
      if (navigator.serviceWorker.controller) return true;
      await new Promise((resolve) => {
        const t = setTimeout(resolve, 6000);
        navigator.serviceWorker.addEventListener(
          "controllerchange",
          () => {
            clearTimeout(t);
            resolve();
          },
          { once: true },
        );
      });
      return Boolean(navigator.serviceWorker.controller);
    })
    .catch(() => false);
}

async function ensureController(page) {
  await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
  let controlled = await waitController(page);
  if (!controlled) {
    await page.reload({ waitUntil: "domcontentloaded", timeout: 20000 });
    controlled = await waitController(page);
  }
  if (controlled) {
    // Eine Navigation mit steuerndem Service Worker, damit der Cache sicher gefüllt ist.
    await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(500);
  }
  return controlled;
}

const schlaf = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Liest den Seitentext; wartet, wenn eine Umleitung den Kontext neu aufbaut. */
async function leseTextSicher(page) {
  for (let versuch = 0; versuch < 4; versuch += 1) {
    try {
      return await leseText(page);
    } catch (error) {
      if (!/Execution context was destroyed|Cannot find context|navigation/i.test(String(error?.message ?? error))) throw error;
      await schlaf(350);
      await page.waitForLoadState("domcontentloaded", { timeout: 8000 }).catch(() => undefined);
    }
  }
  return null;
}

const leseText = (page) =>
  evalMitLimit(page, () => {
    const text = (document.body?.innerText ?? "").replace(/\s+/g, " ").trim();
    return {
      text: text.slice(0, 240),
      len: text.length,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      titel: document.title,
      offstreif: Boolean(document.querySelector("[data-offline-streifen]")),
      onLine: navigator.onLine,
      url: location.pathname,
    };
  });

function istBrowserFehler(text) {
  return /This site can.t be reached|ERR_INTERNET_DISCONNECTED|ERR_FAILED|Nicht erreichbar|Diese Seite kann nicht|Error 404|404 This page/i.test(text);
}

function istRuhigeOfflineSeite(text) {
  return /^Offline\b/.test(text) && /Kein Netz/i.test(text);
}

try {
  browser = await chromium.launch({ headless: true, args: ["--no-sandbox", "--disable-dev-shm-usage"] });

  // -------------------------------------------------------------------------
  // (a) Update-Hinweis in emulierter installierter PWA (standalone)
  // -------------------------------------------------------------------------
  if (TEIL === "update") {
    swOriginal = fs.readFileSync(swPath, "utf8");
    const originalName = (swOriginal.match(/const CACHE_NAME = "([^"]+)"/) ?? [])[1];
    if (!originalName) throw new Error("CACHE_NAME in public/sw.js nicht gefunden.");
    const bump = (name, plus) => name.replace(/v(\d+)$/, (_, n) => `v${Number(n) + plus}`);
    const nextName = bump(originalName, 1);
    const thirdName = bump(originalName, 2);

    const ctx = await browser.newContext({ ...handyOptions, storageState: states.W9_ADMIN });
    await ctx.addInitScript(HIDE_ON_START, HEUTE);
    await ctx.addInitScript(() => {
      const original = window.matchMedia.bind(window);
      window.matchMedia = (query) => {
        if (typeof query === "string" && query.includes("display-mode: standalone")) {
          return {
            matches: true,
            media: query,
            onchange: null,
            addListener() {},
            removeListener() {},
            addEventListener() {},
            removeEventListener() {},
            dispatchEvent() {
              return false;
            },
          };
        }
        return original(query);
      };
      try {
        Object.defineProperty(navigator, "standalone", { get: () => true, configurable: true });
      } catch {
        // egal
      }
    });
    const page = limitiereSeite(await ctx.newPage());
    try {
      const controlled = await ensureController(page);
      const standalone = await evalMitLimit(page, () => window.matchMedia("(display-mode: standalone)").matches);
      await page.waitForTimeout(900);
      const cacheVorher = await evalMitLimit(page, async () => (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")));
      pruefe(
        "PWA-Emulation standalone aktiv",
        controlled && standalone === true && cacheVorher.includes(originalName),
        `controller=${controlled}, standalone=${standalone}, Cache=${cacheVorher.join(",") || "keine"}`,
      );

      await evalMitLimit(page, () => {
        window.__w9Marker = "alt";
      });
      await mitSwWarteschlange(async () => {
        fs.writeFileSync(swPath, swOriginal.replace(originalName, nextName));
        await page.waitForTimeout(1100);
        await evalMitLimit(page, async () => {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) await reg.update();
        });
      });
      let banner = false;
      try {
        await page.waitForSelector("[data-update-hinweis]", { state: "visible", timeout: 15000 });
        await warteAufOverlay(page, "[data-update-hinweis]");
        banner = true;
      } catch {
        banner = false;
      }
      const bannerText = banner
        ? (await page.locator("[data-update-hinweis]").innerText()).replace(/\s+/g, " ").trim()
        : "";
      const knoepfe = banner
        ? await evalMitLimit(page, () =>
            Array.from(document.querySelectorAll("[data-update-hinweis] button")).map((el) => {
              const r = el.getBoundingClientRect();
              return { text: el.textContent?.trim(), w: Math.round(r.width), h: Math.round(r.height) };
            }),
          )
        : [];
      details.update = { originalName, nextName, thirdName, bannerText, knoepfe };
      pruefe(
        "Update-Banner in installierter PWA",
        banner && /Neue Fassung bereit/.test(bannerText),
        `Banner: „${bannerText}“ (neue Fassung ${nextName})`,
      );
      pruefe(
        "Update-Knöpfe ≥ 44×44",
        knoepfe.length >= 2 && knoepfe.every((b) => b.w >= 44 && b.h >= 44),
        knoepfe.map((b) => `${b.text} ${b.w}×${b.h}`).join(", ") || "keine Knöpfe",
      );

      if (banner) {
        await klickeSicher(page, "[data-update-spaeter]");
        await page.waitForTimeout(400);
        const nachSpaeter = await evalMitLimit(page, () => ({
          banner: Boolean(document.querySelector("[data-update-hinweis]")),
          marker: window.__w9Marker ?? null,
          onLine: navigator.onLine,
        }));
        details.update.spaeter = nachSpaeter;
        pruefe(
          "Später schließt das Banner ohne Neuladen",
          !nachSpaeter.banner && nachSpaeter.marker === "alt" && nachSpaeter.onLine === true,
          `Banner=${nachSpaeter.banner}, Marker=${nachSpaeter.marker}, onLine=${nachSpaeter.onLine}`,
        );

        // Zweite neue Fassung anbieten, dann „Neu laden“.
        await mitSwWarteschlange(async () => {
          await page.reload({ waitUntil: "domcontentloaded" });
        });
        await page.waitForTimeout(900);
        await mitSwWarteschlange(async () => {
          fs.writeFileSync(swPath, swOriginal.replace(originalName, thirdName));
          await page.waitForTimeout(1100);
          await evalMitLimit(page, async () => {
            const reg = await navigator.serviceWorker.getRegistration();
            if (reg) await reg.update();
          });
        });
        let banner2 = false;
        try {
          await page.waitForSelector("[data-update-hinweis]", { state: "visible", timeout: 15000 });
          await warteAufOverlay(page, "[data-update-hinweis]");
          banner2 = true;
        } catch {
          banner2 = false;
        }
        pruefe("Zweites Update-Banner erscheint", banner2, `sichtbar=${banner2}, neue Fassung ${thirdName}`);
        if (banner2) {
          await evalMitLimit(page, () => {
            window.__w9ReloadMarker = "da";
          });
          await mitSwWarteschlange(async () => {
            await Promise.all([
              page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => null),
              klickeSicher(page, "[data-update-neu]"),
            ]);
          });
          await page.waitForTimeout(1600);
          let nach = await evalMitLimit(page, async () => ({
            marker: window.__w9ReloadMarker ?? null,
            caches: (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")),
            controller: Boolean(navigator.serviceWorker.controller),
          }));
          // Der neue Worker kann direkt nach dem Neuladen aktiv werden und den
          // alten Cache räumen; ein weiterer Aufruf füllt seinen Cache wieder.
          // W19: Unter Last kann der neue Worker laenger brauchen; bis 30 s
          // nachfassen und bei Bedarf mehrfach neu laden.
          for (let versuch = 0; versuch < 60; versuch += 1) {
            if (nach.marker === null && nach.caches.includes(thirdName)) break;
            if ([6, 20, 40].includes(versuch) && nach.marker === null && !nach.caches.includes(thirdName)) {
              await page.reload({ waitUntil: "domcontentloaded", timeout: 20000 }).catch(() => undefined);
            }
            await page.waitForTimeout(250);
            nach = await evalMitLimit(page, async () => ({
              marker: window.__w9ReloadMarker ?? null,
              caches: (await caches.keys()).filter((n) => n.startsWith("hausboard-shell")),
              controller: Boolean(navigator.serviceWorker.controller),
            }));
          }
          details.update.neuLaden = nach;
          pruefe(
            "Neu laden lädt neu und aktiviert den neuen Cache",
            nach.marker === null && nach.caches.includes(thirdName) && nach.controller === true,
            `Marker=${nach.marker ?? "weg"}, Caches=${nach.caches.join(",") || "keine"}, controller=${nach.controller}`,
          );
        }
      }
    } catch (error) {
      pruefe("Update-Hinweis in installierter PWA", false, String(error?.message ?? error).slice(0, 180));
    } finally {
      if (swOriginal) fs.writeFileSync(swPath, swOriginal);
    }
    phaseFertig("update");
    await ctx.close().catch(() => undefined);
  }

  // -------------------------------------------------------------------------
  // (b) Flugmodus-Simulation offline für alle Shell-Routen
  // -------------------------------------------------------------------------
  if (TEIL === "offline") {
    const ctx = await browser.newContext({ ...handyOptions, storageState: states.W9_ADMIN });
    await ctx.addInitScript(HIDE_ON_START, HEUTE);
    const page = limitiereSeite(await ctx.newPage());
    try {
      const controlled = await ensureController(page);
      const shellCache = await evalMitLimit(page, async () => {
        const names = (await caches.keys()).filter((n) => n.startsWith("hausboard-shell"));
        return names;
      });

      // Online: jede Shell-Route einmal laden, damit der letzte gute Stand im Cache liegt.
      const online = {};
      // W34 P1: Zwei Gruppen mit Zwischenergebnissen; nach jeder Gruppe wird
      // der Stand gesichert, damit ein Budgetende nicht alles verliert.
      const offlineGruppen = teileOfflineRouten(ALLE_ROUTEN);
      // W35 P3: verschobenen Zwischenstand als Resume-Punkt lesen; gruene
      // Gruppen werden aus dem Stand wiederhergestellt und nicht erneut gefahren.
      let resume = { aktiv: false, skip: [], offen: offlineGruppen.map((g) => g.id), verschobenGrund: null };
      let resumeStand = null;
      if (FORTSETZEN && OFFLINE_ZWISCHEN_DATEI && fs.existsSync(OFFLINE_ZWISCHEN_DATEI)) {
        try {
          const stand = JSON.parse(fs.readFileSync(OFFLINE_ZWISCHEN_DATEI, "utf8"));
          const plan = offlineResumePlan(stand, offlineGruppen);
          if (plan.aktiv) {
            resume = plan;
            resumeStand = stand;
          }
        } catch {
          resumeStand = null;
        }
      }
      const resumeSkip = new Set(resume.skip);
      const zwischenOnline = {};
      const zwischenOffline = {};
      const resumeInfo = {
        aktiv: resume.aktiv,
        skip: resume.skip,
        offen: resume.offen,
        quelle: resumeStand ? OFFLINE_ZWISCHEN_DATEI : null,
        verschobenGrund: resume.verschobenGrund ?? null,
        uebernommen: { online: 0, offline: 0 },
        gerannt: [],
      };
      if (FORTSETZEN) {
        console.log(
          `W9 P2 [Offline]: Fortsetzen ${resume.aktiv ? `aktiv, uebersprungen ${resume.skip.join(",") || "keine"}, offen ${resume.offen.join(",")}` : "inaktiv (kein verschobener Zwischenstand)"}.`,
        );
      }
      details.offline = {
        cacheVorher: shellCache,
        shellsImCache: 0,
        online: {},
        gruppen: {},
        phase: "online",
        zwischenDatei: OFFLINE_ZWISCHEN_DATEI,
        resume: resumeInfo,
        navigationsRetries: [],
      };
      merkeOfflineZwischenstand({
        zeit: new Date().toISOString(),
        phase: "online",
        gruppe: null,
        gruppen: {},
        details: { budgetBasisMs: BUDGET_BASIS_MS, budgetMs: BUDGET_MS, fremdLast: offlineFremdLast },
      });
      // W15 P2: Drei Seiten im selben Kontext laden die Routen gleichzeitig;
      // der Service Worker teilt sich einen Cache, jede Seite prüft nur ihre Route.
      const onlineSeiten = await Promise.all(Array.from({ length: SEITEN }, async () => limitiereSeite(await ctx.newPage())));
      // W17 P1: Jede Seite bekommt einen festen Streifen der Routenliste.
      // Früher konnten zwei Arbeiter dieselbe Seite gleichzeitig benutzen; bei
      // mehr als drei Seiten führte das zu hängenden Navigationen.
      for (const gruppe of offlineGruppen) {
        if (resumeSkip.has(gruppe.id) && resumeStand) {
          for (const route of gruppe.routen) {
            if (resumeStand.online?.[route]) {
              online[route] = { ...resumeStand.online[route] };
              zwischenOnline[route] = online[route];
              resumeInfo.uebernommen.online += 1;
            }
          }
          details.offline.gruppen[gruppe.id] = { ...(resumeStand.gruppen?.[gruppe.id] ?? {}) };
          continue;
        }
        resumeInfo.gerannt.push(`${gruppe.id}:online`);
        await pool(onlineSeiten, SEITEN, async (wpage, nr) => {
        for (let idx = nr; idx < gruppe.routen.length; idx += SEITEN) {
          const route = gruppe.routen[idx];
          let status = 0;
          let info = null;
          let err = null;
          // W15: Bei mehreren parallelen Seiten kann eine Route unter Last einmal
          // anlaufen; gleiche Prüfung mit zweitem Versuch (kein Abschwächen).
          for (let versuch = 0; versuch < 3; versuch += 1) {
            status = 0;
            info = null;
            err = null;
            try {
              const res = await wpage.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 20000 });
              status = res?.status() ?? 0;
              // W16: unter Last auf load + echten Inhalt warten; die Prüfung
              // bleibt dieselbe, nur der zweite/dritte Versuch bekommt Zeit.
              // W32 P2: Fristen und Wiederholungen begrenzt (Gesamtbudget 4 min).
              await wpage.waitForLoadState("load", { timeout: 15000 }).catch(() => undefined);
              await wpage
                .waitForFunction(() => (document.body?.innerText || "").trim().length >= 20, null, { timeout: 10000 })
                .catch(() => undefined);
              info = await leseTextSicher(wpage);
              if (info && info.len < 20) {
                await wpage.waitForTimeout(600);
                info = await leseTextSicher(wpage);
              }
            } catch (e) {
              err = String(e?.message ?? e).slice(0, 120);
            }
            if (!err && status < 400 && info && info.len >= 20) break;
            await wpage.waitForTimeout(300);
          }
          online[route] = {
            status,
            len: info?.len ?? 0,
            titel: info?.titel ?? "",
            url: info?.url ?? "",
            err,
          };
        }
        return null;
      });
        const onlineOk = gruppe.routen.filter((r) => online[r] && !online[r].err && online[r].status < 400 && online[r].len >= 20).length;
        details.offline.gruppen[gruppe.id] = {
          ...(details.offline.gruppen[gruppe.id] ?? {}),
          online: { routen: gruppe.routen.length, ok: onlineOk },
        };
        for (const r of gruppe.routen) if (online[r]) zwischenOnline[r] = online[r];
        merkeOfflineZwischenstand({
          zeit: new Date().toISOString(),
          phase: "online",
          gruppe: gruppe.id,
          gruppen: details.offline.gruppen,
          online: { ...zwischenOnline },
          offline: { ...zwischenOffline },
          details: { budgetBasisMs: BUDGET_BASIS_MS, budgetMs: BUDGET_MS, fremdLast: offlineFremdLast },
        });
      }
      phaseFertig("online");
      const onlineFehler = ALLE_ROUTEN.filter((r) => online[r].err || online[r].status >= 400 || online[r].len < 20);
      const shellsImCache = await evalMitLimit(page, async () => {
        const names = (await caches.keys()).filter((n) => n.startsWith("hausboard-shell"));
        const pfade = new Set();
        for (const name of names) {
          const cache = await caches.open(name);
          for (const req of await cache.keys()) {
            try {
              pfade.add(new URL(req.url).pathname);
            } catch {
              // egal
            }
          }
        }
        return [...pfade];
      });
      details.offline.shellsImCache = shellsImCache.length;
      details.offline.online = {};

      pruefe(
        "Online: alle Shell-Routen laden",
        controlled && onlineFehler.length === 0,
        `${ALLE_ROUTEN.length - onlineFehler.length}/${ALLE_ROUTEN.length} Routen mit Inhalt${
          onlineFehler.length ? ` (Fehler: ${onlineFehler.join(", ")})` : ""
        }; Cache hält ${shellsImCache.length} Pfade`,
      );
      const dynOnline = online[DYNAMIC_ROUTE];
      details.offline.dynamic = { route: DYNAMIC_ROUTE, online: dynOnline, imCache: shellsImCache.includes(DYNAMIC_ROUTE) };
      pruefe(
        "Online: dynamische Einzelspiel-Route lädt und liegt im Cache",
        dynOnline.status === 200 && !dynOnline.err && dynOnline.len >= 20 && shellsImCache.includes(DYNAMIC_ROUTE),
        `${DYNAMIC_ROUTE}: Status ${dynOnline.status}, ${dynOnline.len} Zeichen, im Cache=${shellsImCache.includes(DYNAMIC_ROUTE)}`,
      );
      details.offline.aliase = { imCache: Object.fromEntries(Object.keys(ALIASSE).map((a) => [a, shellsImCache.includes(a)])), zieleImCache: Object.fromEntries(Object.values(ALIASSE).map((z) => [z, shellsImCache.includes(z)])) };

      // W10 P4: /dev/* online prüfen (im Produktions-Build 404, nicht im Cache).
      // W15: Eigener, frischer Kontext ohne Service-Worker-Kontrolle. Im
      // gesteuerten Seiten-Kontext konnte der Worker unter Last den Shell-Fallback
      // der vorigen Seite liefern, statt die echte 404-Antwort des Servers zu zeigen.
      const devOnline = {};
      {
        // W18 P1: Service Worker in diesem Kontext blockieren, damit ein
        // Neuladen nicht den Shell-Fallback des Workers statt der 404-Seite lädt.
        const devCtx = await browser.newContext({
          ...handyOptions,
          storageState: states.W9_ADMIN,
          serviceWorkers: "block",
        });
        try {
          for (const route of DEV_ROUTEN) {
            let status = 0;
            let err = null;
            let info = null;
            try {
              const dp = limitiereSeite(await devCtx.newPage());
              const res = await dp.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 15000 });
              status = res?.status() ?? 0;
              // Auf die echte 404-Seite warten (Streaming unter Last), nicht auf alte DOM-Reste.
              // W18 P1: Unter Last kann die gestreamte 404-Seite laenger brauchen;
              // bis 30 s warten und einmal frisch laden, statt nur 3 s.
              const ist404 = () => /404/.test(info?.text ?? "") && /could not be found/i.test(info?.text ?? "");
              // W18 P1: Die 404-Seite kommt im Server-HTML bereits als
              // Fehler-Fallback an; unter Last kann die Hydration lange dauern.
              // Deshalb zählt beides: sichtbarer 404-Text oder der 404-Fallback
              // im HTML (Template/RSC), nicht ein Warten auf die Hydration.
              let html404 = route !== "/dev/heute";
              if (route === "/dev/heute") {
                const html = await dp.content().catch(() => "");
                html404 =
                  html.includes("NEXT_HTTP_ERROR_FALLBACK;404") ||
                  /404: This page could not be found/.test(html);
              }
              for (let versuch = 0; versuch < 15; versuch += 1) {
                info = await leseTextSicher(dp);
                if (route !== "/dev/heute" || ist404()) break;
                await dp.waitForTimeout(100);
              }
              info = info ?? { text: "", len: 0, url: dp.url(), titel: "" };
              await dp.close().catch(() => undefined);
              info.html404 = html404;
            } catch (e) {
              err = String(e?.message ?? e).slice(0, 100);
            }
            devOnline[route] = { status, err, url: info?.url ?? "", titel: info?.titel ?? "", len: info?.len ?? 0, text: info?.text?.slice(0, 60) ?? "", html404: info?.html404 ?? false };
          }
        } finally {
          await devCtx.close().catch(() => undefined);
        }
      }

      // Offline: Flugmodus-Simulation in zwei Gruppen mit Zwischenstand.
      await ctx.setOffline(true);
      const offline = {};
      const offlineRoh = new Array(ALLE_ROUTEN.length);
      details.offline.phase = "offline";
      for (const gruppe of offlineGruppen) {
        const gruppenIndizes = gruppe.routen.map((route) => ALLE_ROUTEN.indexOf(route)).filter((idx) => idx >= 0);
        if (resumeSkip.has(gruppe.id) && resumeStand) {
          for (const idx of gruppenIndizes) {
            const route = ALLE_ROUTEN[idx];
            const s = resumeStand.offline?.[route] ?? null;
            offlineRoh[idx] = { route, info: null, err: null, saved: s ? { ...s } : null };
            if (s) resumeInfo.uebernommen.offline += 1;
          }
          details.offline.gruppen[gruppe.id] = { ...(resumeStand.gruppen?.[gruppe.id] ?? {}) };
          continue;
        }
        resumeInfo.gerannt.push(`${gruppe.id}:offline`);
        await pool(onlineSeiten, SEITEN, async (wpage, nr) => {
        for (let gi = nr; gi < gruppenIndizes.length; gi += SEITEN) {
          const idx = gruppenIndizes[gi];
          const route = ALLE_ROUTEN[idx];
          let info = null;
          let err = null;
          try {
            // W40 P5: Offline-Navigation mit Retry nur bei Navigationsabbruch und Diagnose.
            const nav = await mitNavigationsRetry(
              () => wpage.goto(`${base}${route}`, { waitUntil: "domcontentloaded", timeout: 15000 }),
              { maxVersuche: 4, warteMs: 300, url: `${base}${route}`, schlaf: (ms) => wpage.waitForTimeout(ms) },
            );
            if (nav.fehlversuche.length > 0) {
              details.offline.navigationsRetries.push({
                route,
                url: nav.url ?? `${base}${route}`,
                versuche: nav.versuche,
                ok: nav.ok,
                retryDauerMs: nav.retryDauerMs,
                gesamtDauerMs: nav.gesamtDauerMs,
                fehlversuche: nav.fehlversuche,
              });
            }
            if (!nav.ok) throw new Error(nav.fehler ?? "Navigation fehlgeschlagen");
            info = await leseTextSicher(wpage);
            // W10: ruhiges Nachfassen, falls die Seite noch einblendet (z. B. Shell-Übergang).
            // W32 P2: hoechstens 8 x 150 ms statt 12 x 200 ms.
            for (let versuch = 0; versuch < 8 && info && info.len < 40 && !istRuhigeOfflineSeite(info.text); versuch += 1) {
              await wpage.waitForTimeout(150);
              info = await leseTextSicher(wpage);
            }
            // W11: Unter Last kann das Nachrüsten (Skripte, Offline-Streifen) etwas dauern.
            // W32 P2: hoechstens 10 x 150 ms statt 15 x 200 ms.
            for (let versuch = 0; versuch < 10 && info && !istRuhigeOfflineSeite(info.text) && !info.offstreif; versuch += 1) {
              await wpage.waitForTimeout(150);
              info = await leseTextSicher(wpage);
            }
          } catch (e) {
            err = String(e?.message ?? e).slice(0, 140);
          }
          offlineRoh[idx] = { route, info, err };
        }
        return null;
      });
        const offlineOk = gruppenIndizes.filter((idx) => {
          const x = offlineRoh[idx];
          if (!x || x.err || !x.info) return false;
          const art = x.info.art;
          return x.info.len >= 40 && x.info.scrollWidth <= x.info.innerWidth + 1 && (art === "ruhige Offline-Seite" || x.info.offstreif);
        }).length;
        details.offline.gruppen[gruppe.id] = {
          ...(details.offline.gruppen[gruppe.id] ?? {}),
          offline: { routen: gruppenIndizes.length, ok: offlineOk },
        };
        for (const idx of gruppenIndizes) {
          const x = offlineRoh[idx];
          zwischenOffline[ALLE_ROUTEN[idx]] = x
            ? {
                art: !x.info || x.err ? "Fehler" : istRuhigeOfflineSeite(x.info.text) ? "ruhige Offline-Seite" : "letzter guter Stand",
                len: x.info?.len ?? 0,
                breite: x.info ? `${x.info.scrollWidth}/${x.info.innerWidth}` : "—",
                streifen: Boolean(x.info?.offstreif),
                titel: x.info?.titel ?? "",
                text: x.info?.text?.slice(0, 160) ?? "",
                fehler: x.err ?? null,
              }
            : null;
        }
        merkeOfflineZwischenstand({
          zeit: new Date().toISOString(),
          phase: "offline",
          gruppe: gruppe.id,
          gruppen: details.offline.gruppen,
          online: { ...zwischenOnline },
          offline: { ...zwischenOffline },
          details: { budgetBasisMs: BUDGET_BASIS_MS, budgetMs: BUDGET_MS, fremdLast: offlineFremdLast },
        });
      }
      let okCount = 0;
      let letzterStand = 0;
      let offlineSeite = 0;
      const offlineFehler = [];
      for (const eintrag of offlineRoh) {
        if (!eintrag) continue;
        const { route } = eintrag;
        const err = eintrag.saved ? (eintrag.saved.fehler ?? null) : (eintrag.err ?? null);
        let info = eintrag.info;
        let art;
        let ok;
        if (eintrag.saved) {
          const s = eintrag.saved;
          const [sw, iw] = String(s.breite ?? "0/0").split("/").map(Number);
          info = {
            len: Number(s.len) || 0,
            scrollWidth: Number.isFinite(sw) ? sw : 0,
            innerWidth: Number.isFinite(iw) ? iw : 0,
            offstreif: Boolean(s.streifen),
            titel: s.titel ?? "",
            text: s.text ?? (s.art === "ruhige Offline-Seite" ? "Offline" : "Text"),
          };
          art = String(s.art ?? "letzter guter Stand");
          ok = !err && info.len >= 40 && s.streifen === true && breiteOkMobile(s.breite) && art !== "Fehler";
        } else {
          art = !info || err ? "Fehler" : istRuhigeOfflineSeite(info.text) ? "ruhige Offline-Seite" : "letzter guter Stand";
          // Letzter guter Stand: mindestens 40 Zeichen Seite (nicht leer, keine
          // Browser-Fehlerseite). Umleitungs-Aliasse liefern seit W10 P4 den
          // letzten guten Stand ihres Ziels aus dem Cache.
          const textOk = Boolean(info) && info.len >= 40 && !istBrowserFehler(info.text);
          const breiteOk = Boolean(info) && info.scrollWidth <= info.innerWidth + 1;
          // Die ruhige Offline-Seite bringt ihre eigene Meldung mit; der ruhige
          // Streifen über dem letzten guten Stand muss dort sichtbar sein.
          const streifenOk = art === "ruhige Offline-Seite" ? true : Boolean(info?.offstreif);
          ok = !err && textOk && breiteOk && streifenOk;
        }
        if (ok) okCount += 1;
        if (art === "letzter guter Stand") letzterStand += 1;
        if (art === "ruhige Offline-Seite") offlineSeite += 1;
        if (!ok) offlineFehler.push(`${route}: ${err ?? `len=${info?.len}, breite=${info?.scrollWidth}/${info?.innerWidth}, streifen=${info?.offstreif}, art=${art}`}`);
        offline[route] = {
          art,
          len: info?.len ?? 0,
          breite: info ? `${info.scrollWidth}/${info.innerWidth}` : "—",
          streifen: Boolean(info?.offstreif),
          titel: info?.titel ?? "",
          text: info?.text?.slice(0, 70) ?? "",
          fehler: err,
        };
      }
      phaseFertig("offline");
      for (const wp of onlineSeiten.slice(1)) await wp.close().catch(() => undefined);
      details.offline.online = online;
      details.offline.offline = offline;
      details.offline.cacheNach = shellsImCache.length;
      details.offline.okCount = okCount;
      details.offline.letzterStand = letzterStand;
      details.offline.offlineSeite = offlineSeite;
      details.offline.resume = { ...resumeInfo, erfolgreich: true };
      pruefe(
        "Offline: alle Shell-Routen liefern letzten Stand oder ruhige Offline-Seite",
        okCount === ALLE_ROUTEN.length,
        `${okCount}/${ALLE_ROUTEN.length} grün (${letzterStand} letzter guter Stand, ${offlineSeite} ruhige Offline-Seite, Streifen überall)${
          offlineFehler.length ? `; rot: ${offlineFehler.slice(0, 4).join(" | ")}` : ""
        }${details.offline.navigationsRetries.length > 0 ? `; Retry: ${details.offline.navigationsRetries.slice(0, 6).map((r) => `${r.route} ${r.versuche}x${r.ok ? "ok" : "rot"}`).join(", ")}` : ""}`,
      );

      // W10 P4: dynamische Einzelspiel-Route offline → letzter guter Stand.
      const dynOff = offline[DYNAMIC_ROUTE];
      details.offline.dynamic.offline = dynOff;
      pruefe(
        "Offline: dynamische Einzelspiel-Route zeigt letzten guten Stand",
        dynOff.art === "letzter guter Stand" && dynOff.len >= 40 && dynOff.streifen === true && breiteOkMobile(dynOff.breite),
        `${DYNAMIC_ROUTE}: ${dynOff.art}, ${dynOff.len} Zeichen, Breite ${dynOff.breite}, Streifen=${dynOff.streifen}`,
      );

      // W10 P4: 4 Umleitungs-Aliasse offline → letzter guter Stand statt ruhiger Offline-Seite.
      details.offline.aliase.offline = Object.fromEntries(Object.keys(ALIASSE).map((a) => [a, offline[a]]));
      const aliasFehler = Object.keys(ALIASSE).filter((a) => {
        const o = offline[a];
        return !(o && o.art === "letzter guter Stand" && o.len >= 40 && o.streifen === true && breiteOkMobile(o.breite));
      });
      pruefe(
        "Offline: 4 Umleitungs-Aliasse zeigen letzten guten Stand",
        aliasFehler.length === 0,
        Object.keys(ALIASSE)
          .map((a) => `${a}→${ALIASSE[a]}: ${offline[a]?.art ?? "?"}, ${offline[a]?.len ?? 0} Zeichen, Streifen=${offline[a]?.streifen ?? "?"}`)
          .join("; ") + (aliasFehler.length ? `; rot: ${aliasFehler.join(", ")}` : ""),
      );

      // Eine nie besuchte Shell-Route offline → ruhige Offline-Seite.
      const unbesuchtCtx = await browser.newContext({ ...handyOptions, storageState: states.W9_ADMIN });
      await unbesuchtCtx.addInitScript(HIDE_ON_START, HEUTE);
      const uPage = limitiereSeite(await unbesuchtCtx.newPage());
      try {
        const uControlled = await ensureController(uPage);
        const cachePfade = await evalMitLimit(uPage, async () => {
          const names = (await caches.keys()).filter((n) => n.startsWith("hausboard-shell"));
          const out = [];
          for (const name of names) {
            const cache = await caches.open(name);
            for (const req of await cache.keys()) out.push(new URL(req.url).pathname);
          }
          return out;
        });
        await unbesuchtCtx.setOffline(true);
        await uPage.goto(`${base}${UNBESUCHT}`, { waitUntil: "domcontentloaded", timeout: 15000 });
        await uPage.waitForTimeout(300);
        const uInfo = await leseTextSicher(uPage);
        const warImCache = cachePfade.includes(UNBESUCHT);
        details.offline.unbesucht = { route: UNBESUCHT, warImCache, len: uInfo.len, breite: `${uInfo.scrollWidth}/${uInfo.innerWidth}`, text: uInfo.text.slice(0, 90) };
        pruefe(
          "Offline: nie besuchte Shell-Route zeigt die ruhige Offline-Seite",
          uControlled && !warImCache && istRuhigeOfflineSeite(uInfo.text) && uInfo.scrollWidth <= uInfo.innerWidth + 1,
          `${UNBESUCHT}: „${uInfo.text.slice(0, 60)}…“, ${uInfo.len} Zeichen, Breite ${uInfo.scrollWidth}/${uInfo.innerWidth}, im Cache vorher=${warImCache}`,
        );
      } catch (error) {
        pruefe("Offline: nie besuchte Shell-Route zeigt die ruhige Offline-Seite", false, String(error?.message ?? error).slice(0, 160));
      }
      await unbesuchtCtx.close().catch(() => undefined);

      // W10 P4: /dev/* ist bewusst ausgenommen (nie im Cache, immer Netz).
      {
        await ctx.setOffline(true);
        await page.waitForTimeout(150);
        const devImCache = await evalMitLimit(page, async (dev) => {
          const names = (await caches.keys()).filter((n) => n.startsWith("hausboard-shell"));
          const treffer = [];
          for (const name of names) {
            const cache = await caches.open(name);
            for (const req of await cache.keys()) {
              const pfad = new URL(req.url).pathname;
              if (dev.some((d) => pfad === d || pfad.startsWith(`${d}/`))) treffer.push(pfad);
            }
          }
          return treffer;
        }, DEV_ROUTEN);
        const holeDevOffline = () =>
          evalMitLimit(page, async (dev) => {
            const out = {};
            for (const route of dev) {
              try {
                const res = await fetch(route, { cache: "no-store" });
                out[route] = `antwort:${res.status}`;
              } catch {
                out[route] = "offline";
              }
            }
            return out;
          }, DEV_ROUTEN);
        let devOfflineFetch = await holeDevOffline();
        for (let versuch = 0; versuch < 3 && !Object.values(devOfflineFetch).every((v) => v === "offline"); versuch += 1) {
          await page.waitForTimeout(200);
          devOfflineFetch = await holeDevOffline();
        }
        details.offline.dev = { online: devOnline, imCache: devImCache, offlineFetch: devOfflineFetch };
        const devHeute = devOnline["/dev/heute"] ?? {};
        // Next liefert die 404-Seite im Produktions-Build mit Status 200 und dem Text
        // „404 This page could not be found.“ (Streaming); geprüft wird der sichtbare Inhalt.
        const devHeute404 =
          (/404/.test(devHeute.text ?? "") && /could not be found/i.test(devHeute.text ?? "")) || devHeute.html404 === true;
        pruefe(
          "Offline ausgenommen: /dev/* nie im Cache, immer Netz (online /dev/heute zeigt 404-Seite)",
          devHeute404 && devImCache.length === 0 && Object.values(devOfflineFetch).every((v) => v === "offline"),
          `/dev/heute online: „${devHeute.text ?? "?"}“${devHeute.html404 ? " (HTML-Fallback 404)" : ""} (Status ${devHeute.status ?? 0}), /dev/styleguide online Status ${devOnline["/dev/styleguide"]?.status ?? 0} (nur Admin), im Cache: ${devImCache.join(",") || "keine"}, offline fetch: ${Object.entries(devOfflineFetch).map(([k, v]) => `${k}=${v}`).join(", ")}`,
        );
      }

      // API bleibt im Netz (kein Cache): offline muss fetch('/api/events') scheitern.
      await ctx.setOffline(true);
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 15000 }).catch(() => undefined);
      const holeApiOffline = () =>
        page
          .evaluate(async () => {
            try {
              const res = await fetch("/api/events", { cache: "no-store" });
              return `antwort:${res.status}`;
            } catch {
              return "offline";
            }
          })
          .catch(() => "seite-ohne-js");
      let apiOffline = await holeApiOffline();
      for (let versuch = 0; versuch < 3 && apiOffline !== "offline"; versuch += 1) {
        await page.waitForTimeout(200);
        apiOffline = await holeApiOffline();
      }
      details.offline.apiOffline = apiOffline;
      pruefe("Offline: /api bleibt im Netz", apiOffline === "offline", `fetch('/api/events') → ${apiOffline}`);

      phaseFertig("offline");
      merkeOfflineZwischenstand({
        zeit: new Date().toISOString(),
        phase: "abschluss",
        gruppe: null,
        verschoben: false,
        gruppen: details.offline.gruppen,
        online: { ...online },
        offline: Object.fromEntries(
          ALLE_ROUTEN.map((r) => [
            r,
            offline[r]
              ? {
                  art: offline[r].art,
                  len: offline[r].len,
                  breite: offline[r].breite,
                  streifen: offline[r].streifen,
                  titel: offline[r].titel ?? "",
                  text: offline[r].text ?? "",
                  fehler: offline[r].fehler ?? null,
                }
              : null,
          ]),
        ),
        details: { budgetBasisMs: BUDGET_BASIS_MS, budgetMs: BUDGET_MS, fremdLast: offlineFremdLast },
      });
    } catch (error) {
      if (TEIL === "offline" && details.verschoben) {
        // Schon als verschoben gemeldet; kein harter Fehler.
      } else {
        pruefe("Offline-Runde", false, String(error?.message ?? error).slice(0, 180));
      }
    }
    await ctx.close().catch(() => undefined);
  }

  // -------------------------------------------------------------------------
  // (c) Reconnect (eigener Teil mit eigenem Kontext)
  // -------------------------------------------------------------------------
  if (TEIL === "reconnect") {
    const ctx = await browser.newContext({ ...handyOptions, storageState: states.W9_ADMIN });
    await ctx.addInitScript(HIDE_ON_START, HEUTE);
    const page = limitiereSeite(await ctx.newPage());
    try {
      const controlled = await ensureController(page);
      // Online-Basis fuer /einkauf merken, damit der Vergleich nach dem
      // Reconnect denselben Massstab wie im gemeinsamen Lauf hat.
      await page.goto(`${base}/einkauf`, { waitUntil: "domcontentloaded", timeout: 20000 });
      await page.waitForLoadState("load", { timeout: 15000 }).catch(() => undefined);
      await page
        .waitForFunction(() => (document.body?.innerText || "").trim().length >= 40, null, { timeout: 10000 })
        .catch(() => undefined);
      const onlineEinkaufInfo = await leseTextSicher(page);
      const onlineEinkauf = { len: onlineEinkaufInfo?.len ?? 0 };
      // Offline-Streifen auf / zeigen, dann Reconnect ohne Neuladen pruefen.
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 15000 });
      await page.waitForTimeout(500);
      await ctx.setOffline(true);
      await page.goto(`${base}/`, { waitUntil: "domcontentloaded", timeout: 15000 });
      await page.waitForSelector("[data-offline-streifen]", { timeout: 10000 }).catch(() => undefined);
      await page.waitForTimeout(300);
      const vorReconnect = await leseText(page);
      await ctx.setOffline(false);
      await page.waitForTimeout(900);
      const nachReconnect = await evalMitLimit(page, async () => {
        let api = "";
        try {
          const res = await fetch("/api/events", { cache: "no-store" });
          api = `antwort:${res.status}`;
        } catch {
          api = "fehler";
        }
        const strip = document.querySelector("[data-offline-streifen]");
        return {
          onLine: navigator.onLine,
          streifen: Boolean(strip),
          api,
          text: (document.body?.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 120),
        };
      });
      details.reconnect = { vorReconnect: { onLine: vorReconnect.onLine, streifen: vorReconnect.offstreif }, nachReconnect };
      pruefe(
        "Reconnect: Streifen verschwindet ohne Neuladen, onLine true",
        controlled && nachReconnect.onLine === true && nachReconnect.streifen === false,
        `controller=${controlled}, onLine=${nachReconnect.onLine}, Streifen=${nachReconnect.streifen}`,
      );
      pruefe(
        "Reconnect: /api/events antwortet wieder 200",
        nachReconnect.api === "antwort:200",
        `fetch('/api/events') → ${nachReconnect.api}`,
      );

      await page.goto(`${base}/einkauf`, { waitUntil: "domcontentloaded", timeout: 15000 });
      // W32 P2: Unter Last begrenzt auf echten Inhalt warten (hoechstens 5 s)
      // statt fester 600 ms; die Pruefung bleibt dieselbe.
      await page
        .waitForFunction(
          () => {
            const text = (document.body?.innerText ?? "").replace(/\s+/g, " ").trim();
            return text.length >= 40 && !/^Offline/.test(text);
          },
          null,
          { timeout: 5000 },
        )
        .catch(() => undefined);
      await page.waitForTimeout(200);
      const frisch = await evalMitLimit(page, () => {
        const text = (document.body?.innerText ?? "").replace(/\s+/g, " ").trim();
        return {
          len: text.length,
          streifen: Boolean(document.querySelector("[data-offline-streifen]")),
          hatListe: /Einkauf/i.test(text),
          titel: document.title,
          text: text.slice(0, 160),
        };
      });
      phaseFertig("reconnect");
      details.reconnect.einkauf = { frisch, onlineLen: onlineEinkauf.len };
      pruefe(
        "Reconnect: Seite neu geladen zeigt den aktuellen Stand",
        frisch.streifen === false && frisch.hatListe && frisch.len >= 40 && !/^Offline/.test(frisch.text ?? ""),
        `/einkauf: ${frisch.len} Zeichen (online vorher ${onlineEinkauf.len}), Streifen=${frisch.streifen}`,
      );
    } catch (error) {
      pruefe("Reconnect-Runde", false, String(error?.message ?? error).slice(0, 180));
    }
    await ctx.close().catch(() => undefined);
  }
} finally {
  if (swOriginal) {
    try {
      await mitSwSperre(async () => {
        fs.writeFileSync(swPath, swOriginal);
      });
    } catch {
      // egal
    }
  }
  await browser?.close().catch(() => undefined);
  await cleanup();
}
}
if (istTeil) {
  try {
    if (budgetTimer) clearTimeout(budgetTimer);
    const dauer = Number(((Date.now() - startedAt) / 1000).toFixed(2));
    const rot = results.filter((r) => !r.ok);
    const ausgabe = teilAusgabe({});
    schreibeTeilAusgabe(ausgabe);
    console.log(`\nW9 P2 [${W9P2_TEIL_LABEL[TEIL]}]: ${results.length - rot.length}/${results.length} grün, ${rot.length} rot, ${dauer} s.`);
    if (rot.length > 0) {
      for (const r of rot) console.error(`  - ${r.name}: ${r.info}`);
      process.exit(1);
    }
    process.exit(0);
  } catch (error) {
    console.error(`W9 P2 [${W9P2_TEIL_LABEL[TEIL]}]: Ausgabe fehlgeschlagen: ${String(error?.message ?? error)}`);
    process.exit(1);
  }
}

// ---------------------------------------------------------------------------
// W11 P5 / W12 P3: Abweichungs- und Vollständigkeits-Prüfpunkte zu den Geräte-Checks G1–G10.
// Vorbereitet und leer, solange docs/pwa-geraetemessungen.json keine Einträge
// enthält. Dann heißt es klar: nicht am Gerät getestet. Einträge nur nach
// echtem Test am iPhone/Android (siehe docs/pwa-geraeteprotokoll.md).
// ---------------------------------------------------------------------------
const GERAETE_SOLL = {
  G1: "App öffnet im eigenen Fenster ohne Adressleiste, angemeldet",
  G2: "Start zeigt Aufgaben und Navigation, nichts bleibt leer",
  G3: "Einkaufsliste ist sichtbar",
  G4: "Flugmodus an, Start offline: letzter Stand oder ruhige Offline-Seite, kein Browserfehler",
  G5: "Einkauf offline: letzter Stand mit Streifen, kein leerer Bildschirm",
  G6: "Offline abhaken ohne Fehlermeldung, Stand wird nicht gespeichert",
  G7: "Flugmodus aus, neu laden: aktueller Stand, Streifen weg",
  G8: "Update-Banner erscheint, „Später“ schließt ohne Neuladen",
  G9: "Zweite Fassung, „Neu laden“ aktiviert die neue Fassung",
  G10: "TV zeigt keinen Update-Hinweis",
};
const GERAETE_DATEI = path.join(ROOT, "docs", "pwa-geraetemessungen.json");
let geraeteMessungen = {};
let geraeteDatei = {};
let geraeteFehler = null;
try {
  if (fs.existsSync(GERAETE_DATEI)) {
    const roh = JSON.parse(fs.readFileSync(GERAETE_DATEI, "utf8"));
    geraeteDatei = roh && typeof roh === "object" ? roh : {};
    geraeteMessungen = roh && typeof roh === "object" && roh.messungen && typeof roh.messungen === "object" ? roh.messungen : {};
  }
} catch (error) {
  geraeteFehler = String(error?.message ?? error).slice(0, 140);
}
const GERAETE_ZEILEN = Object.keys(GERAETE_SOLL);
const GERAETE_ARTEN = [
  { name: "iPhone", test: /iphone|ipad|\bios\b/i },
  { name: "Android", test: /android|pixel|galaxy|samsung|oneplus|xiaomi/i },
];
function geraeteArt(geraet) {
  for (const art of GERAETE_ARTEN) if (art.test.test(geraet)) return art.name;
  return "unbekannt";
}
function geraeteEintraege(zeile) {
  const roh = geraeteMessungen[zeile];
  const liste = Array.isArray(roh) ? roh : roh ? [roh] : [];
  return liste.map((e) => ({
    datum: String(e?.datum ?? "").trim(),
    geraet: String(e?.geraet ?? "").trim(),
    version: String(e?.version ?? "").trim(),
    ergebnis: String(e?.ergebnis ?? "").trim().toUpperCase(),
    abweichung: String(e?.abweichung ?? "").trim(),
  }));
}
function hatAbweichungText(eintrag) {
  return Boolean(eintrag.abweichung && eintrag.abweichung !== "—" && eintrag.abweichung !== "-");
}
const geraeteDetails = {};
for (const [zeile, soll] of Object.entries(GERAETE_SOLL)) {
  if (geraeteFehler) {
    pruefe(`Abweichung ${zeile}: ${soll}`, false, `docs/pwa-geraetemessungen.json nicht lesbar: ${geraeteFehler}`);
    continue;
  }
  const eintraege = geraeteEintraege(zeile);
  if (eintraege.length === 0) {
    geraeteDetails[zeile] = { eintraege: 0 };
    pruefe(`Abweichung ${zeile}: ${soll}`, true, "keine Abweichung eingetragen (nicht am Gerät getestet)");
    continue;
  }
  const befunde = [];
  const gueltig = [];
  for (const e of eintraege) {
    const { datum, geraet, version, ergebnis, abweichung } = e;
    const hatAbweichung = hatAbweichungText(e);
    if (!datum || !geraet || !version || !["B", "NB", "NZ"].includes(ergebnis)) {
      befunde.push(`unvollständig: ${geraet || "?"} ${version || "?"} (${datum || "kein Datum"}, Ergebnis „${ergebnis || "?"}“)`);
    } else if (ergebnis === "NB" || hatAbweichung) {
      befunde.push(`${geraet} ${version} (${datum}, ${ergebnis}): ${abweichung || "nicht bestanden"}`);
    } else {
      gueltig.push(`${geraet} ${version} (${datum}, ${ergebnis})`);
    }
  }
  geraeteDetails[zeile] = { eintraege: eintraege.length, gueltig, befunde };
  pruefe(
    `Abweichung ${zeile}: ${soll}`,
    befunde.length === 0,
    befunde.length > 0
      ? `Abweichung laut Geräteprotokoll: ${befunde.join("; ")}`
      : `bestanden laut Geräteprotokoll: ${gueltig.join("; ")}`,
  );
}
// W12 P3: Vollständigkeits-Prüfpunkte je Gerät (jede Zeile G1–G10 mit Datum,
// Gerät, Version, Ergebnis B/NB/NZ) und Abgleich mit dem Skript-Protokoll.
// Ohne Einträge grün mit klarem Hinweis: nicht am Gerät getestet.
const geraeteVollstaendig = {};
for (const art of GERAETE_ARTEN) {
  if (geraeteFehler) {
    pruefe(
      `Geräteprotokoll ${art.name} vollständig (G1–G10)`,
      false,
      `docs/pwa-geraetemessungen.json nicht lesbar: ${geraeteFehler}`,
    );
    continue;
  }
  const vorhanden = new Set();
  const abweichend = [];
  const unvollstaendig = [];
  for (const zeile of GERAETE_ZEILEN) {
    const treffer = geraeteEintraege(zeile).filter((e) => geraeteArt(e.geraet) === art.name);
    for (const e of treffer) {
      if (!e.datum || !e.geraet || !e.version || !["B", "NB", "NZ"].includes(e.ergebnis)) {
        unvollstaendig.push(
          `${zeile} (${e.datum || "kein Datum"}, ${e.geraet || "kein Gerät"}, ${e.version || "keine Version"}, Ergebnis „${e.ergebnis || "?"}“)`,
        );
        continue;
      }
      vorhanden.add(zeile);
      if (e.ergebnis === "NB" || hatAbweichungText(e)) {
        abweichend.push(`${zeile}: ${e.abweichung || "nicht bestanden"}`);
      }
    }
  }
  const fehlend = GERAETE_ZEILEN.filter((zeile) => !vorhanden.has(zeile));
  geraeteVollstaendig[art.name] = {
    eingetragen: vorhanden.size,
    fehlend,
    unvollstaendig,
    abweichend,
  };
  if (vorhanden.size === 0 && unvollstaendig.length === 0) {
    pruefe(
      `Geräteprotokoll ${art.name} vollständig (G1–G10)`,
      true,
      "nicht am Gerät getestet (0 von 10 Zeilen eingetragen)",
    );
    continue;
  }
  const befunde = [];
  if (fehlend.length > 0) befunde.push(`fehlende Zeilen: ${fehlend.join(", ")}`);
  if (unvollstaendig.length > 0) befunde.push(`unvollständig: ${unvollstaendig.join("; ")}`);
  if (abweichend.length > 0) befunde.push(`Abweichung: ${abweichend.join("; ")}`);
  pruefe(
    `Geräteprotokoll ${art.name} vollständig (G1–G10)`,
    befunde.length === 0,
    befunde.length > 0
      ? befunde.join(" · ")
      : `${vorhanden.size}/10 Zeilen vollständig eingetragen (laut Geräteprotokoll)`,
  );
}

const abgleichRoh =
  geraeteDatei && typeof geraeteDatei.abgleich === "object" && geraeteDatei.abgleich ? geraeteDatei.abgleich : {};
const abgleichAbweichend = String(abgleichRoh.abweichend ?? "").trim().toLowerCase();
const abgleichZeile = String(abgleichRoh.zeile ?? "").trim().toUpperCase();
const abgleichSkriptDatum = String(abgleichRoh.skriptDatum ?? "").trim();
if (geraeteFehler) {
  pruefe(
    "Abgleich mit dem Skript-Protokoll",
    false,
    `docs/pwa-geraetemessungen.json nicht lesbar: ${geraeteFehler}`,
  );
} else if (!abgleichAbweichend && !abgleichZeile && !abgleichSkriptDatum) {
  pruefe(
    "Abgleich mit dem Skript-Protokoll",
    true,
    "nicht am Gerät getestet (kein Abgleich eingetragen)",
  );
} else {
  const abgleichFehler = [];
  const eintragAbweichungen = [];
  for (const zeile of GERAETE_ZEILEN) {
    for (const e of geraeteEintraege(zeile)) {
      if (e.ergebnis === "NB" || hatAbweichungText(e)) {
        eintragAbweichungen.push(`${zeile} (${e.geraet || "?"}): ${e.abweichung || "nicht bestanden"}`);
      }
    }
  }
  if (!["ja", "nein"].includes(abgleichAbweichend)) {
    abgleichFehler.push(`Feld abgleich.abweichend muss „ja“ oder „nein“ sein (jetzt „${abgleichRoh.abweichend ?? ""}“)`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(abgleichSkriptDatum)) {
    abgleichFehler.push(`Feld abgleich.skriptDatum fehlt oder nicht JJJJ-MM-TT (jetzt „${abgleichSkriptDatum}“)`);
  }
  if (abgleichAbweichend === "ja" && !GERAETE_ZEILEN.includes(abgleichZeile)) {
    abgleichFehler.push(`Feld abgleich.zeile muss eine Zeile G1–G10 sein (jetzt „${abgleichZeile}“)`);
  }
  if (abgleichAbweichend === "nein" && eintragAbweichungen.length > 0) {
    abgleichFehler.push(`abgleich.abweichend ist „nein“, aber Einträge melden Abweichung: ${eintragAbweichungen.join("; ")}`);
  }
  const okAbgleich = abgleichFehler.length === 0 && abgleichAbweichend === "nein" && eintragAbweichungen.length === 0;
  let infoAbgleich;
  if (abgleichFehler.length > 0) {
    infoAbgleich = abgleichFehler.join(" · ");
  } else if (abgleichAbweichend === "nein") {
    infoAbgleich = `kein Gerät weicht ab laut Abgleich (Skriptlauf ${abgleichSkriptDatum})`;
  } else if (eintragAbweichungen.length > 0) {
    infoAbgleich = `Abweichung laut Abgleich: Zeile ${abgleichZeile} (Skriptlauf ${abgleichSkriptDatum}) · ${eintragAbweichungen.join("; ")}`;
  } else {
    infoAbgleich = `Abweichung laut Abgleich: Zeile ${abgleichZeile} (Skriptlauf ${abgleichSkriptDatum}), kein Abweichungstext in den Messungen`;
  }
  pruefe("Abgleich mit dem Skript-Protokoll", okAbgleich, infoAbgleich);
}

details.geraeteAbweichungen = geraeteDetails;
details.geraeteVollstaendig = geraeteVollstaendig;

clearTimeout(budgetTimer);
const dauer = ((Date.now() - startedAt) / 1000).toFixed(1);
details.dauerSekunden = Number(dauer);
const rot = results.filter((r) => !r.ok);
console.log("");
console.log(JSON.stringify({ ok: results.length - rot.length, rot: rot.length, dauerSekunden: Number(dauer), results, details }, null, 2));
if (TEIL === "alle") console.log(`W9P2_RETRY_DIAGNOSE ${JSON.stringify(details.navigationsRetries ?? [])}`);
console.log(`\nW9 P2: ${results.length - rot.length}/${results.length} grün, ${rot.length} rot, ${dauer} s.`);
if (rot.length > 0) {
  for (const r of rot) console.error(`  - ${r.name}: ${r.info}`);
  process.exit(1);
}
