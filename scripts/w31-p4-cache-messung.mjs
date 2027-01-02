#!/usr/bin/env node
/**
 * W31 P4: Messung des dauerhaften Standard-Cache-Ordners, der Trefferquote
 * und der Lock-Altersgrenze. Aufruf: node scripts/w31-p4-cache-messung.mjs
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  PG_TEMPLATE_LOCK_MAX_MS,
  PG_TEMPLATE_VERSION,
  pgTemplateCacheDir,
  pgTemplateStatistik,
  raeumePgTemplatesAuf,
  setzePgTemplateStatistikZurueck,
  waermePgTemplateVor,
} from "./lib/tv-check-env.mjs";

const OUT = "/tmp/w31-p4-cache.json";
const bericht = { ok: false, zeit: new Date().toISOString() };
delete process.env.HAUSBOARD_TV_DB_CACHE;
const standard = pgTemplateCacheDir();
bericht.standardCacheDir = standard;
bericht.ausserhalbTmp = !path.resolve(standard).startsWith(path.resolve(os.tmpdir()) + path.sep);
bericht.lockMaxMs = PG_TEMPLATE_LOCK_MAX_MS;

try {
  setzePgTemplateStatistikZurueck();
  const laeufe = [];
  for (let i = 1; i <= 3; i += 1) {
    const r = await waermePgTemplateVor();
    laeufe.push({ lauf: i, gebaut: r.gebaut, ms: r.ms, pfad: r.pfad, cacheDir: r.cacheDir });
  }
  const stats = pgTemplateStatistik();
  bericht.laeufe = laeufe;
  bericht.statistik = stats;
  bericht.hitQuote = stats.trefferquote;

  // Lock-Alter isoliert messen: alter Lock + altes Template, frischer Lock bleibt.
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "w31-p4-lock-"));
  try {
    const alt = path.join(tmp, "hausboard-tv-db-template-alt");
    fs.mkdirSync(alt, { recursive: true });
    fs.writeFileSync(path.join(alt, "template.json"), JSON.stringify({ version: "w28-pg-template-1", erstelltMs: Date.now() }));
    const altLock = `${alt}.lock`;
    fs.mkdirSync(altLock);
    const altZeit = new Date(Date.now() - PG_TEMPLATE_LOCK_MAX_MS - 10000);
    fs.utimesSync(altLock, altZeit, altZeit);
    const frisch = path.join(tmp, "hausboard-tv-db-template-frisch");
    fs.mkdirSync(frisch, { recursive: true });
    fs.writeFileSync(path.join(frisch, "template.json"), JSON.stringify({ version: "w28-pg-template-1", erstelltMs: Date.now() }));
    fs.mkdirSync(`${frisch}.lock`);
    const aktuell = path.join(tmp, `hausboard-tv-db-template-${PG_TEMPLATE_VERSION}`);
    fs.mkdirSync(aktuell, { recursive: true });
    fs.writeFileSync(path.join(aktuell, "template.json"), JSON.stringify({ version: PG_TEMPLATE_VERSION, erstelltMs: Date.now() }));
    const tClean = Date.now();
    const entfernt = raeumePgTemplatesAuf({ tmpDir: tmp, aktuell, version: PG_TEMPLATE_VERSION });
    bericht.lockTest = {
      ms: Date.now() - tClean,
      entfernt,
      alterLockWeg: !fs.existsSync(altLock),
      altesTemplateWeg: !fs.existsSync(alt),
      frischerLockBleibt: fs.existsSync(`${frisch}.lock`),
      frischesTemplateBleibt: fs.existsSync(frisch),
      aktuellBleibt: fs.existsSync(aktuell),
    };
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }

  bericht.ok =
    bericht.ausserhalbTmp &&
    bericht.standardCacheDir.endsWith(path.join(".cache", "tv-db")) &&
    stats.zugriffe === 3 &&
    stats.treffer >= 2 &&
    stats.trefferquote >= 0.667 &&
    stats.aufraeumenAufrufe >= 3 &&
    bericht.lockTest.alterLockWeg &&
    bericht.lockTest.altesTemplateWeg &&
    bericht.lockTest.frischerLockBleibt &&
    bericht.lockTest.frischesTemplateBleibt &&
    bericht.lockTest.aktuellBleibt;
  fs.writeFileSync(OUT, JSON.stringify(bericht, null, 2));
  console.log(JSON.stringify(bericht, null, 2));
  console.log(`Bericht: ${OUT}, ok=${bericht.ok}`);
  process.exitCode = bericht.ok ? 0 : 1;
} catch (error) {
  bericht.fehler = String(error?.stack ?? error);
  fs.writeFileSync(OUT, JSON.stringify(bericht, null, 2));
  console.error(bericht.fehler);
  process.exitCode = 1;
}
