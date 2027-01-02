#!/usr/bin/env node
/**
 * W30 P3: Isolierte Messung des DB-Template-Caches und des Vorwaermpfads.
 * Baut ein Template im konfigurierten Cache-Ordner, prueft zwei Treffer und
 * misst das Aufraeumen alter Eintraege.
 * Aufruf: node scripts/w30-p3-cache-messung.mjs
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  PG_TEMPLATE_VERSION,
  pgTemplateCacheDir,
  pgTemplateKey,
  raeumePgTemplatesAuf,
  waermePgTemplateVor,
} from "./lib/tv-check-env.mjs";

const OUT = "/tmp/w30-p3-cache.json";
const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "hausboard-w30-cache-"));
process.env.HAUSBOARD_TV_DB_CACHE = cacheDir;
const bericht = { cacheDir, konfiguriert: pgTemplateCacheDir(), version: PG_TEMPLATE_VERSION, ok: false };
try {
  const laeufe = [];
  for (let i = 1; i <= 3; i += 1) {
    const t0 = Date.now();
    const r = await waermePgTemplateVor();
    laeufe.push({ lauf: i, gebaut: r.gebaut, ms: r.ms, wandMs: Date.now() - t0, pfad: r.pfad, cacheDir: r.cacheDir });
  }
  bericht.laeufe = laeufe;
  bericht.bauten = laeufe.filter((l) => l.gebaut).length;
  bericht.treffer = laeufe.filter((l) => !l.gebaut).length;
  bericht.hitQuote = Number((bericht.treffer / laeufe.length).toFixed(3));
  bericht.buildMs = laeufe[0]?.ms ?? null;
  bericht.hitMs = laeufe.slice(1).map((l) => l.ms);
  bericht.vorwaermPfad = {
    ok: laeufe[0]?.gebaut === true && laeufe[1]?.gebaut === false && laeufe[2]?.gebaut === false,
    key: pgTemplateKey(),
    datei: path.join(cacheDir, `hausboard-tv-db-template-${pgTemplateKey()}`, "template.json"),
  };
  // Aufraeumen messen: alte Version, altes Template mit Meta, alter Build-Ordner, Lock.
  const jetzt = Date.now();
  const alt = path.join(cacheDir, "hausboard-tv-db-template-alteversion");
  fs.mkdirSync(path.join(alt, "pgdata"), { recursive: true });
  fs.writeFileSync(path.join(alt, "template.json"), JSON.stringify({ version: "w28-pg-template-1", erstelltMs: jetzt - 1000 }));
  const altLock = path.join(cacheDir, "hausboard-tv-db-template-altlock");
  fs.mkdirSync(altLock, { recursive: true });
  fs.writeFileSync(path.join(altLock, "template.json"), JSON.stringify({ version: "w28-pg-template-1", erstelltMs: jetzt - 1000 }));
  fs.mkdirSync(`${altLock}.lock`);
  const altBuild = path.join(cacheDir, "hausboard-tv-db-build-alt");
  fs.mkdirSync(altBuild, { recursive: true });
  const altZeit = new Date(jetzt - 3 * 3600 * 1000);
  fs.utimesSync(altBuild, altZeit, altZeit);
  const aktuell = path.join(cacheDir, `hausboard-tv-db-template-${pgTemplateKey()}`);
  const tClean = Date.now();
  const entfernt = raeumePgTemplatesAuf({ tmpDir: cacheDir, aktuell });
  bericht.aufraeumen = {
    ms: Date.now() - tClean,
    entfernt,
    alterWeg: !fs.existsSync(alt),
    lockWeg: !fs.existsSync(altLock),
    buildWeg: !fs.existsSync(altBuild),
    aktuellBleibt: fs.existsSync(aktuell),
  };
  bericht.ok =
    bericht.vorwaermPfad.ok &&
    bericht.hitQuote === 0.667 &&
    bericht.aufraeumen.alterWeg &&
    bericht.aufraeumen.buildWeg &&
    bericht.aufraeumen.aktuellBleibt;
  fs.writeFileSync(OUT, JSON.stringify(bericht, null, 2));
  console.log(JSON.stringify(bericht, null, 2));
  console.log(`Bericht: ${OUT}, ok=${bericht.ok}`);
  process.exitCode = bericht.ok ? 0 : 1;
} catch (error) {
  bericht.fehler = String(error?.stack ?? error);
  fs.writeFileSync(OUT, JSON.stringify(bericht, null, 2));
  console.error(bericht.fehler);
  process.exitCode = 1;
} finally {
  delete process.env.HAUSBOARD_TV_DB_CACHE;
  fs.rmSync(cacheDir, { recursive: true, force: true });
}
