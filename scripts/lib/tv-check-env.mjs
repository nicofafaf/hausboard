/**
 * Gemeinsame Vorbereitung für alle TV-Prüfskripte.
 *
 * Ein Skript soll ohne Vorwissen laufen: Es besorgt sich selbst
 *  - eine Datenbank (eigene eingebettete Postgres-Instanz, wenn keine
 *    erreichbare DATABASE_URL gesetzt ist), inklusive Migrationen und Seed,
 *  - einen Produktions-Build und Server (mit HAUSBOARD_FERNBED_TESTFEHLER=1,
 *    wenn der Testfehler-Weg gebraucht wird),
 *  - Anmeldezustände für Admin, Familie und TV (Sitzungen in der Datenbank,
 *    Cookie-Dateien in einem temporären Ordner),
 *  - einen startfähigen Chromium-Browser (installiert ihn bei Bedarf nach).
 * Alles, was das Skript selbst angelegt hat, räumt es beim Beenden wieder auf.
 *
 * Wird BASE und AUTH_STATE von außen gesetzt, werden diese benutzt und nicht
 * angefasst. Ein gesetztes BASE ohne Testfehler-Weg wird für runde-ruhe2 nicht
 * verwendet: das Skript startet dann einen eigenen Server mit der Variablen.
 */
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { chromium } from "playwright";
import { createSwWarteschlange } from "./sw-warteschlange.mjs";

export const ROOT = process.cwd();
const DEFAULT_SECRET = "hausboard-tv-check-secret-mindestens-32-zeichen";
const NEXT_BIN = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");

const cleanups = [];
let exitHookInstalled = false;
let dbInfo = null;
let chromiumReady = false;

const log = (message) => console.log(`[tv-check] ${message}`);

function registerCleanup(fn) {
  cleanups.push(fn);
  if (!exitHookInstalled) {
    exitHookInstalled = true;
    process.once("exit", () => {
      // Bei process.exit() bleiben nur synchrone Aufräumarbeiten möglich.
      for (const entry of [...cleanups].reverse()) {
        try {
          entry.sync?.();
        } catch {
          // Beim Beenden nicht mehr weiter wichtig.
        }
      }
    });
  }
}

/** Lädt .env.local und .env, ohne gesetzte Variablen zu überschreiben. */
function loadDotEnv() {
  for (const file of [".env.local", ".env"]) {
    try {
      for (const line of fs.readFileSync(path.join(ROOT, file), "utf8").split("\n")) {
        const i = line.indexOf("=");
        if (i <= 0 || line.trimStart().startsWith("#")) continue;
        const key = line.slice(0, i).trim();
        if (!process.env[key]) {
          process.env[key] = line
            .slice(i + 1)
            .trim()
            .replace(/^["']|["']$/g, "");
        }
      }
    } catch {
      // Ohne Datei gelten die gesetzten Umgebungsvariablen.
    }
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const address = srv.address();
      const port = typeof address === "object" && address ? address.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function urlPort(rawUrl) {
  try {
    const u = new URL(rawUrl);
    return { host: u.hostname, port: Number(u.port || 5432) };
  } catch {
    return null;
  }
}

function tcpReachable(host, port, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    const done = (ok) => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(timeoutMs, () => done(false));
    socket.once("connect", () => done(true));
    socket.once("error", () => done(false));
  });
}

/** Sucht die Postgres-Binaries aus dem devDependency embedded-postgres. */
function findPgBin() {
  const candidates = [
    "linux-x64",
    "linux-arm64",
    "darwin-x64",
    "darwin-arm64",
    "win32-x64",
  ].map((name) => path.join(ROOT, "node_modules", "@embedded-postgres", name, "native", "bin"));
  for (const dir of candidates) {
    const exe = (name) => path.join(dir, process.platform === "win32" ? `${name}.exe` : name);
    if (fs.existsSync(exe("initdb")) && fs.existsSync(exe("pg_ctl")) && fs.existsSync(exe("postgres"))) {
      return { dir, initdb: exe("initdb"), pgCtl: exe("pg_ctl") };
    }
  }
  return null;
}

async function withPrisma(url, fn) {
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient({ datasourceUrl: url });
  try {
    return await fn(prisma);
  } finally {
    await prisma.$disconnect().catch(() => undefined);
  }
}

function runDbPrepare(url) {
  log("Datenbank vorbereiten (Migrationen und Seed) …");
  const started = Date.now();
  // W28 P4: direkte CLI-Aufrufe statt drei verschachtelter npm-Starts;
  // prisma generate nur, wenn der Client noch fehlt (sonst bereits gebaut).
  const env = {
    ...process.env,
    DATABASE_URL: url,
    SESSION_SECRET: secret(),
    // W7 P3: Prüfdaten (Tausch, Urlaub, Einkauf, Testfoto) sind im Prüflauf immer aktiv.
    HAUSBOARD_SEED_PRUEFDATEN: "1",
    HAUSBOARD_TV_CHECK: "1",
  };
  const prismaCli = path.join(ROOT, "node_modules", "prisma", "build", "index.js");
  const tsxCli = path.join(ROOT, "node_modules", "tsx", "dist", "cli.mjs");
  const client = path.join(ROOT, "node_modules", ".prisma", "client", "index.js");
  const schritte = [];
  if (!fs.existsSync(client)) schritte.push([prismaCli, "generate"]);
  schritte.push([prismaCli, "migrate", "deploy"]);
  schritte.push([tsxCli, path.join(ROOT, "prisma", "seed.ts")]);
  for (const args of schritte) {
    const res = spawnSync(process.execPath, args, {
      cwd: ROOT,
      env,
      encoding: "utf8",
      timeout: 240000,
    });
    if (res.status !== 0) {
      const tail = `${res.stdout ?? ""}\n${res.stderr ?? ""}`.trim().split("\n").slice(-20).join("\n");
      throw new Error(
        `Datenbank konnte nicht vorbereitet werden (${args[0].split(path.sep).slice(-2).join("/")} ${args.slice(1, 3).join(" ")}, Exit ${res.status}).\n${tail}\nPrüfe die Postgres-Verbindung oder setze TV_CHECK_DATABASE_URL auf eine erreichbare Datenbank und starte den Befehl erneut.`,
      );
    }
  }
  log(`Datenbank bereit (${((Date.now() - started) / 1000).toFixed(1)} s).`);
}

// W28 P4: Einmal vorbereitetes Postgres-Template (Migrationen + Seed) im
// Temp-Ordner. Jeder Prüflauf kopiert nur noch das Datenverzeichnis und startet
// Postgres neu; das spart initdb, Migrationen und Seed pro Lauf.
export const PG_TEMPLATE_VERSION = "w29-pg-template-1";
export const PG_TEMPLATE_LOCK_MAX_MS = 120000;
export const PG_TEMPLATE_LOCK_WARTE_MS = 180000;
let pgTemplateZaehler = { bauten: 0, treffer: 0, aufraeumenMs: 0, aufraeumenAufrufe: 0, entfernt: 0 };

/** W32 P3: Lock-Owner mit PID, Host, Token und Heartbeat. */
export const PG_TEMPLATE_LOCK_HEARTBEAT_MS = 5000;

/** W35 P1: Heartbeat-Intervall fuer echte Build-Messungen (Default bleibt 5000 ms). */
export function pgTemplateLockHeartbeatMs(env = process.env) {
  const roh = Number(env?.HAUSBOARD_PG_TEMPLATE_LOCK_HEARTBEAT_MS);
  return Number.isFinite(roh) && roh >= 250 ? Math.min(60000, Math.round(roh)) : PG_TEMPLATE_LOCK_HEARTBEAT_MS;
}

export function schreibeLockOwner(lockPfad, optionen = {}) {
  const jetzt = Number(optionen.jetzt) || Date.now();
  const token = String(optionen.token ?? randomBytes(8).toString("hex"));
  const owner = {
    pid: Number(optionen.pid) || process.pid,
    host: String(optionen.host ?? os.hostname()),
    token,
    startedAt: Number(optionen.startedAt) || jetzt,
    heartbeatAt: jetzt,
  };
  fs.writeFileSync(path.join(lockPfad, "owner.json"), JSON.stringify(owner));
  const t = new Date(jetzt);
  fs.utimesSync(lockPfad, t, t);
  return owner;
}

export function leseLockOwner(lockPfad) {
  try {
    const owner = JSON.parse(fs.readFileSync(path.join(lockPfad, "owner.json"), "utf8"));
    return owner && typeof owner === "object" ? owner : null;
  } catch {
    return null;
  }
}

/** Heartbeat nur fuer den eigenen Lock (gleiches Token); fremde Locks bleiben unberuehrt. */
export function aktualisiereLockHeartbeat(lockPfad, token, jetzt = Date.now()) {
  const owner = leseLockOwner(lockPfad);
  if (!owner || !token || owner.token !== token) return false;
  const neu = { ...owner, heartbeatAt: jetzt };
  fs.writeFileSync(path.join(lockPfad, "owner.json"), JSON.stringify(neu));
  const t = new Date(jetzt);
  fs.utimesSync(lockPfad, t, t);
  return true;
}

export function lockGehoertUns(lockPfad, token) {
  const owner = leseLockOwner(lockPfad);
  return Boolean(owner && token && owner.token === token);
}

/** Nur der Besitzer (gleiches Token) entfernt seinen Lock. */
export function gibLockFrei(lockPfad, token) {
  if (!lockGehoertUns(lockPfad, token)) return false;
  try {
    fs.rmSync(lockPfad, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}

/** Ein Lock ist alt, wenn sein letzter Heartbeat (oder ohne Owner sein mtime) zu alt ist. */
export function istLockStale(lockPfad, jetzt = Date.now(), maxAlterMs = PG_TEMPLATE_LOCK_MAX_MS) {
  const owner = leseLockOwner(lockPfad);
  let letzte = owner && Number(owner.heartbeatAt) > 0 ? Number(owner.heartbeatAt) : null;
  if (letzte === null) {
    try {
      letzte = fs.statSync(lockPfad).mtimeMs;
    } catch {
      return false;
    }
  }
  return jetzt - letzte > (Number(maxAlterMs) || PG_TEMPLATE_LOCK_MAX_MS);
}
export function setzePgTemplateStatistikZurueck() {
  pgTemplateZaehler = { bauten: 0, treffer: 0, aufraeumenMs: 0, aufraeumenAufrufe: 0, entfernt: 0 };
}
export function pgTemplateStatistik() {
  const zugriffe = pgTemplateZaehler.bauten + pgTemplateZaehler.treffer;
  return {
    bauten: pgTemplateZaehler.bauten,
    treffer: pgTemplateZaehler.treffer,
    zugriffe,
    trefferquote: zugriffe ? Number((pgTemplateZaehler.treffer / zugriffe).toFixed(3)) : null,
    aufraeumenMs: pgTemplateZaehler.aufraeumenMs,
    aufraeumenAufrufe: pgTemplateZaehler.aufraeumenAufrufe,
    entfernt: pgTemplateZaehler.entfernt,
    lockMaxMs: PG_TEMPLATE_LOCK_MAX_MS,
    cacheDir: pgTemplateCacheDir(),
  };
}

/** W30 P3/W31 P4: Konfigurierbarer, dauerhafter Cache-Ordner fuer das DB-Template. */
export function pgTemplateCacheDir() {
  const env = String(process.env.HAUSBOARD_TV_DB_CACHE ?? "").trim();
  return env ? path.resolve(env) : path.join(ROOT, ".cache", "tv-db");
}

export function pgTemplateKey() {
  const h = createHash("sha256");
  h.update(`${PG_TEMPLATE_VERSION}|${process.env.HAUSBOARD_SEED_PRUEFDATEN ?? ""}|`);
  const dateien = [
    "package.json",
    "prisma/schema.prisma",
    "prisma/seed.ts",
    "data/tasks.json",
    "lib/seed/pruefdaten.ts",
  ];
  try {
    for (const ordner of fs.readdirSync(path.join(ROOT, "prisma", "migrations")).sort()) {
      const datei = path.join("prisma", "migrations", ordner, "migration.sql");
      if (fs.existsSync(path.join(ROOT, datei))) dateien.push(datei);
    }
  } catch {
    // Ohne Migrationen bleibt der übrige Schlüssel.
  }
  for (const rel of dateien) {
    try {
      const st = fs.statSync(path.join(ROOT, rel));
      h.update(`${rel}|${st.size}|${Math.round(st.mtimeMs)}\n`);
    } catch {
      // Fehlende Datei ignorieren.
    }
  }
  return h.digest("hex").slice(0, 16);
}

function postgresStarten(bin, dataDir, sockDir, pgLog, port) {
  const start = spawnSync(
    bin.pgCtl,
    ["-D", dataDir, "-l", pgLog, "-o", `-p ${port} -k ${sockDir} -h 127.0.0.1 -F`, "-w", "start"],
    { encoding: "utf8", timeout: 60000 },
  );
  if (start.status === 0) return null;
  const tail = fs.existsSync(pgLog) ? fs.readFileSync(pgLog, "utf8").slice(-400) : "";
  return tail || `pg_ctl Exit ${start.status}`;
}

export function raeumePgTemplatesAuf(optionen = {}) {
  const tmpDir = optionen.tmpDir ?? pgTemplateCacheDir();
  const aktuell = optionen.aktuell ?? "";
  const version = optionen.version ?? PG_TEMPLATE_VERSION;
  const jetzt = Number(optionen.jetzt) || Date.now();
  const maxAlterMs = Number(optionen.maxAlterMs) || 7 * 24 * 60 * 60 * 1000;
  const entfernt = [];
  let eintraege = [];
  try {
    eintraege = fs.readdirSync(tmpDir, { withFileTypes: true });
  } catch {
    return entfernt;
  }
  const maxLockAlterMs = Number(optionen.maxLockAlterMs) || PG_TEMPLATE_LOCK_MAX_MS;
  for (const eintrag of eintraege) {
    const voll = path.join(tmpDir, eintrag.name);
    const istLock = eintrag.name.startsWith("hausboard-tv-db-template-") && eintrag.name.endsWith(".lock") && eintrag.isDirectory();
    if (istLock) {
      try {
        if (istLockStale(voll, jetzt, maxLockAlterMs)) {
          fs.rmSync(voll, { recursive: true, force: true });
          entfernt.push(eintrag.name);
        }
      } catch {
        // egal
      }
      continue;
    }
    if (eintrag.name.startsWith("hausboard-tv-db-template-") && eintrag.isDirectory()) {
      if (voll === aktuell) continue;
      const lockPfad = `${voll}.lock`;
      if (fs.existsSync(lockPfad)) {
        try {
          if (istLockStale(lockPfad, jetzt, maxLockAlterMs)) {
            fs.rmSync(lockPfad, { recursive: true, force: true });
            entfernt.push(`${eintrag.name}.lock`);
          } else {
            continue;
          }
        } catch {
          continue;
        }
      }
      let meta = null;
      try {
        meta = JSON.parse(fs.readFileSync(path.join(voll, "template.json"), "utf8"));
      } catch {
        meta = null;
      }
      const alter = jetzt - (Number(meta?.erstelltMs) || (() => {
        try {
          return fs.statSync(voll).mtimeMs;
        } catch {
          return jetzt;
        }
      })());
      const alteVersion = Boolean(meta && meta.version !== version);
      const zuAlt = alter > maxAlterMs;
      const ohneMetaZuAlt = !meta && alter > 10 * 60 * 1000;
      if (alteVersion || zuAlt || ohneMetaZuAlt) {
        try {
          fs.rmSync(voll, { recursive: true, force: true });
          entfernt.push(eintrag.name);
        } catch {
          // Anderer Prozess kann sie gerade nutzen.
        }
      }
    } else if (eintrag.name.startsWith("hausboard-tv-db-build-") && eintrag.isDirectory()) {
      try {
        const alter = jetzt - fs.statSync(voll).mtimeMs;
        if (alter > 2 * 60 * 60 * 1000) {
          fs.rmSync(voll, { recursive: true, force: true });
          entfernt.push(eintrag.name);
        }
      } catch {
        // egal
      }
    }
  }
  return entfernt;
}

function raeumeMitMessung(optionen = {}) {
  const t = Date.now();
  const entfernt = raeumePgTemplatesAuf(optionen);
  pgTemplateZaehler.aufraeumenMs += Date.now() - t;
  pgTemplateZaehler.aufraeumenAufrufe += 1;
  pgTemplateZaehler.entfernt += entfernt.length;
  return entfernt;
}

async function ensurePgTemplate(bin) {
  const key = pgTemplateKey();
  const cacheDir = pgTemplateCacheDir();
  fs.mkdirSync(cacheDir, { recursive: true });
  const ziel = path.join(cacheDir, `hausboard-tv-db-template-${key}`);
  const fertig = path.join(ziel, "pgdata", "PG_VERSION");
  const metaDatei = path.join(ziel, "template.json");
  const vorhanden = () => {
    if (!fs.existsSync(fertig)) return false;
    try {
      const meta = JSON.parse(fs.readFileSync(metaDatei, "utf8"));
      return meta?.version === PG_TEMPLATE_VERSION && meta?.key === key;
    } catch {
      return false;
    }
  };
  if (vorhanden()) {
    pgTemplateZaehler.treffer += 1;
    raeumeMitMessung({ aktuell: ziel });
    return ziel;
  }
  // W32 P3: Lock mit Owner (PID, Host, Token) und Heartbeat; nur eigene Locks
  // werden freigegeben, alte Locks werden atomar uebernommen.
  const lock = `${ziel}.lock`;
  let eigenerLock = false;
  let token = "";
  let heartbeat = null;
  const heartbeatMs = pgTemplateLockHeartbeatMs();
  // W35 P1: Der Template-Build blockiert den Event-Loop (initdb/Prisma per
  // spawnSync). Deshalb laeuft der Heartbeat in einem kleinen Kindprozess, der
  // den eigenen Lock waehrend des gesamten echten Builds aktualisiert.
  const starteHeartbeat = () => {
    const hbCode = `const fs=require("fs"),path=require("path");const lock=process.argv[1],token=process.argv[2],ms=Number(process.argv[3]);const t=setInterval(()=>{try{const p=path.join(lock,"owner.json");const o=JSON.parse(fs.readFileSync(p,"utf8"));if(o.token!==token){clearInterval(t);process.exit(0);}o.heartbeatAt=Date.now();fs.writeFileSync(p,JSON.stringify(o));const d=new Date();fs.utimesSync(lock,d,d);}catch{}},ms);setTimeout(()=>{clearInterval(t);process.exit(0);},180000);`;
    heartbeat = spawn(process.execPath, ["-e", hbCode, lock, token, String(heartbeatMs)], {
      cwd: ROOT,
      stdio: "ignore",
    });
    heartbeat.unref?.();
  };
  const belegeLock = () => {
    try {
      fs.mkdirSync(lock);
    } catch {
      return false;
    }
    token = randomBytes(8).toString("hex");
    schreibeLockOwner(lock, { token });
    eigenerLock = true;
    starteHeartbeat();
    return true;
  };
  if (!belegeLock()) {
    const bis = Date.now() + PG_TEMPLATE_LOCK_WARTE_MS;
    let uebernommen = false;
    while (Date.now() < bis) {
      if (vorhanden()) {
        pgTemplateZaehler.treffer += 1;
        return ziel;
      }
      if (istLockStale(lock)) {
        const alt = `${lock}.alt-${process.pid}-${Date.now()}`;
        try {
          fs.renameSync(lock, alt);
          fs.rmSync(alt, { recursive: true, force: true });
        } catch {
          // Anderer Prozess war schneller oder Lock ist gerade weg.
        }
        if (belegeLock()) {
          uebernommen = true;
          break;
        }
      }
      await sleep(250);
    }
    if (vorhanden()) {
      pgTemplateZaehler.treffer += 1;
      return ziel;
    }
    if (!uebernommen) throw new Error("Postgres-Template wird gerade gebaut, war aber nicht rechtzeitig fertig.");
  }
  let baue = null;
  try {
    if (vorhanden()) return ziel;
    if (fs.existsSync(ziel)) fs.rmSync(ziel, { recursive: true, force: true });
    const t = Date.now();
    log("Eingebettete Datenbank: Template einmalig bauen …");
    baue = fs.mkdtempSync(path.join(cacheDir, "hausboard-tv-db-build-"));
    const dataDir = path.join(baue, "pgdata");
    const sockDir = path.join(baue, "sock");
    const pgLog = path.join(baue, "pg.log");
    fs.mkdirSync(sockDir, { recursive: true });
    const init = spawnSync(bin.initdb, ["-D", dataDir, "-U", "hausboard", "--auth=trust", "-E", "UTF8", "--locale=C"], {
      encoding: "utf8",
      timeout: 120000,
    });
    if (init.status !== 0) {
      throw new Error(`Eingebettete Datenbank konnte nicht angelegt werden (initdb Exit ${init.status}).\n${(init.stderr ?? "").slice(-400)}`);
    }
    const port = await freePort();
    const fehler = postgresStarten(bin, dataDir, sockDir, pgLog, port);
    if (fehler) throw new Error(`Eingebettete Datenbank konnte nicht starten.\n${fehler}`);
    const url = `postgresql://hausboard@127.0.0.1:${port}/hausboard?schema=public`;
    const adminUrl = `postgresql://hausboard@127.0.0.1:${port}/postgres?schema=public`;
    await withPrisma(adminUrl, async (prisma) => {
      try {
        await prisma.$executeRawUnsafe('CREATE DATABASE "hausboard"');
      } catch (err) {
        if (!String(err).includes("already exists")) throw err;
      }
    });
    runDbPrepare(url);
    spawnSync(bin.pgCtl, ["-D", dataDir, "stop", "-m", "immediate"], { stdio: "ignore", timeout: 30000 });
    fs.writeFileSync(
      path.join(baue, "template.json"),
      JSON.stringify({ version: PG_TEMPLATE_VERSION, key, erstellt: new Date().toISOString(), erstelltMs: Date.now() }),
    );
    try {
      fs.renameSync(baue, ziel);
      baue = null;
    } catch (err) {
      if (!fs.existsSync(fertig)) throw err;
      fs.rmSync(baue, { recursive: true, force: true });
      baue = null;
    }
    pgTemplateZaehler.bauten += 1;
    raeumeMitMessung({ aktuell: ziel });
    log(`Datenbank-Template bereit (${((Date.now() - t) / 1000).toFixed(1)} s).`);
    return ziel;
  } finally {
    if (heartbeat) {
      try {
        heartbeat.kill("SIGTERM");
      } catch {
        // Schon beendet.
      }
    }
    if (baue) fs.rmSync(baue, { recursive: true, force: true });
    if (eigenerLock) gibLockFrei(lock, token);
  }
}

/** W29 P3: Template vor dem Pruefspawn vorwaermen (kalter erster Lauf). */
export async function waermePgTemplateVor() {
  const bin = findPgBin();
  if (!bin) throw new Error("Postgres-Binaries nicht gefunden.");
  const t = Date.now();
  const cacheDir = pgTemplateCacheDir();
  fs.mkdirSync(cacheDir, { recursive: true });
  const ziel = path.join(cacheDir, `hausboard-tv-db-template-${pgTemplateKey()}`);
  const warDa = fs.existsSync(path.join(ziel, "template.json")) && fs.existsSync(path.join(ziel, "pgdata", "PG_VERSION"));
  const pfad = await ensurePgTemplate(bin);
  return { pfad, ms: Date.now() - t, gebaut: !warDa, cacheDir, statistik: pgTemplateStatistik() };
}

export function secret() {
  return process.env.SESSION_SECRET?.trim() || DEFAULT_SECRET;
}

async function cleanupOldMarkers(url) {
  try {
    await withPrisma(url, (prisma) =>
      prisma.session.deleteMany({ where: { deviceName: "TV-Check" } }),
    );
  } catch {
    // Nur Aufräumen alter Prüf-Sitzungen; ein Fehler darf nicht stören.
  }
}

/**
 * Sorgt für eine erreichbare, befüllte Datenbank. Reihenfolge:
 * TV_CHECK_DATABASE_URL, erreichbare DATABASE_URL, eigene eingebettete Postgres.
 */
export async function ensureDatabase() {
  if (dbInfo) return dbInfo;
  loadDotEnv();

  const explicit = process.env.TV_CHECK_DATABASE_URL || process.env.DATABASE_URL;
  if (explicit) {
    const target = urlPort(explicit);
    if (target && (await tcpReachable(target.host, target.port))) {
      process.env.DATABASE_URL = explicit;
      if (process.env.TV_CHECK_DB_READY !== "1") {
        await cleanupOldMarkers(explicit);
        runDbPrepare(explicit);
      }
      dbInfo = { url: explicit, own: false };
      return dbInfo;
    }
    log("Gesetzte Datenbank ist nicht erreichbar – starte eigene Prüf-Datenbank.");
  }

  const bin = findPgBin();
  if (!bin) {
    throw new Error(
      "Keine Datenbank verfügbar: Die eingebettete Postgres-Instanz fehlt (Abhängigkeiten nicht installiert) und keine erreichbare DATABASE_URL ist gesetzt. Führe zuerst `npm ci` aus oder setze TV_CHECK_DATABASE_URL auf eine erreichbare Postgres-Datenbank.",
    );
  }

  // W28 P4: Datenverzeichnis aus dem vorbereiteten Template kopieren.
  const tKopie = Date.now();
  const template = await ensurePgTemplate(bin);
  const baseDir = fs.mkdtempSync(path.join(os.tmpdir(), "hausboard-tv-check-"));
  const dataDir = path.join(baseDir, "pgdata");
  const sockDir = path.join(baseDir, "sock");
  const pgLog = path.join(baseDir, "pg.log");
  fs.mkdirSync(sockDir, { recursive: true });
  try {
    // W28 P4: cp mit reflink, falls unterstuetzt, ist deutlich schneller als
    // das Kopieren ueber Node (gemessen: ~0,1 s statt ~0,8 s fuer 64 MB).
    const kopie = spawnSync("cp", ["-a", "--reflink=auto", path.join(template, "pgdata"), dataDir], {
      encoding: "utf8",
      timeout: 60000,
    });
    if (kopie.status !== 0) fs.cpSync(path.join(template, "pgdata"), dataDir, { recursive: true });
  } catch (err) {
    fs.rmSync(baseDir, { recursive: true, force: true });
    throw err;
  }
  const port = await freePort();
  const fehler = postgresStarten(bin, dataDir, sockDir, pgLog, port);
  if (fehler) {
    fs.rmSync(baseDir, { recursive: true, force: true });
    throw new Error(`Eingebettete Datenbank konnte nicht starten.\n${fehler}`);
  }
  log(`Eingebettete Datenbank gestartet (Kopie aus Template in ${Date.now() - tKopie} ms).`);

  const stopSync = () => {
    spawnSync(bin.pgCtl, ["-D", dataDir, "stop", "-m", "immediate"], { stdio: "ignore", timeout: 15000 });
    fs.rmSync(baseDir, { recursive: true, force: true });
  };
  registerCleanup({ sync: stopSync });

  const url = `postgresql://hausboard@127.0.0.1:${port}/hausboard?schema=public`;
  process.env.DATABASE_URL = url;
  dbInfo = { url, own: true };
  return dbInfo;
}

function newestMtime(dir) {
  let newest = 0;
  if (!fs.existsSync(dir)) return newest;
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(full);
      else if (entry.isFile()) {
        try {
          const m = fs.statSync(full).mtimeMs;
          if (m > newest) newest = m;
        } catch {
          // Datei kann sich während des Laufs ändern.
        }
      }
    }
  }
  return newest;
}

function needsBuild() {
  const buildId = path.join(ROOT, ".next", "BUILD_ID");
  if (!fs.existsSync(buildId)) return true;
  const builtAt = fs.statSync(buildId).mtimeMs;
  const watchedFiles = ["package.json", "next.config.ts", "tsconfig.json", "prisma/schema.prisma"];
  for (const rel of watchedFiles) {
    const file = path.join(ROOT, rel);
    if (fs.existsSync(file) && fs.statSync(file).mtimeMs > builtAt) return true;
  }
  for (const dir of ["app", "components", "lib", "prisma"]) {
    if (newestMtime(path.join(ROOT, dir)) > builtAt) return true;
  }
  return false;
}

async function ensureBuild() {
  if (!needsBuild()) return;
  log("Baue Anwendung für die Prüfung (npm run build) …");
  const started = Date.now();
  const res = spawnSync("npm", ["run", "build"], {
    cwd: ROOT,
    env: { ...process.env, DATABASE_URL: dbInfo.url, SESSION_SECRET: secret(), NODE_ENV: "production" },
    encoding: "utf8",
    timeout: 600000,
  });
  if (res.status !== 0) {
    const tail = `${res.stdout ?? ""}\n${res.stderr ?? ""}`.trim().split("\n").slice(-25).join("\n");
    throw new Error(`Build fehlgeschlagen (npm run build, Exit ${res.status}).\n${tail}`);
  }
  log(`Build fertig (${((Date.now() - started) / 1000).toFixed(1)} s).`);
}

/** Setzt Bibliothekspfade für Chromium, wenn die lokale Messumgebung sie bereitstellt. */
function applyChromiumEnv() {
  const libs = "/tmp/chromedeps/usr/lib/x86_64-linux-gnu:/tmp/chromedeps/lib/x86_64-linux-gnu";
  if (fs.existsSync("/tmp/chromedeps/usr/lib/x86_64-linux-gnu")) {
    const current = process.env.LD_LIBRARY_PATH ?? "";
    if (!current.includes("/tmp/chromedeps")) {
      process.env.LD_LIBRARY_PATH = current ? `${libs}:${current}` : libs;
    }
    if (!process.env.FONTCONFIG_PATH && fs.existsSync("/tmp/chromedeps/etc/fonts")) {
      process.env.FONTCONFIG_PATH = "/tmp/chromedeps/etc/fonts";
    }
  }
}

function chromiumLaunchFailed(error) {
  const text = `${error?.message ?? error ?? ""} ${error?.stderr ?? ""}`;
  return /shared librar|libnss|libatk|libgbm|libxkb|libasound|libcups|libdrm|Host system is missing dependencies|error while loading/i.test(
    text,
  );
}

async function tryLaunch() {
  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-dev-shm-usage"],
  });
  await browser.close();
}

/**
 * Prüft Chromium. Fehlt der Browser, wird er installiert. Fehlen
 * Systembibliotheken, wird eine Installation versucht. Klappt das nicht,
 * gibt es eine klare Meldung mit dem nächsten Handgriff.
 */
export async function ensureChromium() {
  if (chromiumReady) return;
  applyChromiumEnv();

  let exe = "";
  try {
    exe = chromium.executablePath();
  } catch {
    exe = "";
  }
  if (!exe || !fs.existsSync(exe)) {
    log("Chromium für Playwright fehlt – installiere Browser (npx playwright install chromium) …");
    const res = spawnSync("npx", ["playwright", "install", "chromium"], {
      cwd: ROOT,
      env: process.env,
      encoding: "utf8",
      timeout: 600000,
    });
    if (res.status !== 0 || !fs.existsSync(chromium.executablePath())) {
      throw new Error(
        "Chromium für Playwright lässt sich nicht installieren. Führe einmalig `npx playwright install chromium` aus und starte den Befehl erneut.",
      );
    }
  }

  try {
    await tryLaunch();
    chromiumReady = true;
    return;
  } catch (error) {
    if (!chromiumLaunchFailed(error)) throw error;

    // Systembibliotheken fehlen. Einmalig versuchen, sie zu installieren.
    const args = ["playwright", "install-deps", "chromium"];
    let installed = false;
    if (typeof process.getuid === "function" && process.getuid() === 0) {
      const res = spawnSync("npx", args, { cwd: ROOT, env: process.env, encoding: "utf8", timeout: 600000 });
      installed = res.status === 0;
    } else {
      const sudo = spawnSync("sudo", ["-n", "true"], { encoding: "utf8", timeout: 5000 });
      if (sudo.status === 0) {
        const res = spawnSync("sudo", ["-n", "npx", ...args], { cwd: ROOT, env: process.env, encoding: "utf8", timeout: 600000 });
        installed = res.status === 0;
      }
    }
    if (installed) {
      try {
        await tryLaunch();
        chromiumReady = true;
        return;
      } catch {
        // Fällt unten auf die klare Meldung zurück.
      }
    }
    const detail = String(error?.message ?? error)
      .split("\n")
      .filter((line) => /shared librar|libnss|libatk|libgbm|libxkb|libasound|libcups|libdrm|missing dependencies/i.test(line))
      .slice(0, 3)
      .join(" ");
    throw new Error(
      `Chromium fehlen Systembibliotheken.${detail ? ` Meldung: ${detail}` : ""} Installiere sie einmalig mit \`sudo npx playwright install-deps chromium\` (Debian/Ubuntu) und starte den Befehl erneut.`,
    );
  }
}

async function ping(base) {
  // W17 P1b: Unter schwerer VM-Last braucht der gemeinsame Server beim ersten
  // Aufruf auch mal über 4 s. Deshalb drei Versuche mit je 10 s statt eines
  // harten 4-s-Abbruchs; im Normalfall antwortet der erste Versuch sofort.
  for (let versuch = 0; versuch < 3; versuch += 1) {
    try {
      const res = await fetch(base, { redirect: "manual", signal: AbortSignal.timeout(10000) });
      if (res.status < 500) return true;
    } catch {
      // Server noch nicht bereit oder unter Last langsam: weiter versuchen.
    }
    if (versuch < 2) await sleep(300);
  }
  return false;
}

async function startServer(testfehler, swKopie = false) {
  const db = await ensureDatabase();
  await ensureBuild();
  const port = await freePort();
  const base = `http://127.0.0.1:${port}`;
  const env = {
    ...process.env,
    NODE_ENV: "production",
    DATABASE_URL: db.url,
    SESSION_SECRET: secret(),
    // Prüfläufe schreiben keinen Laufzeit-Zustand (Lobbys, Räume) auf die Platte.
    HAUSBOARD_PERSIST: "0",
    // W9 P3: Testauslöser für Dialoge (nur Prüfserver, nie im Betrieb).
    HAUSBOARD_TEST_DIALOGE: "1",
  };
  if (testfehler) env.HAUSBOARD_FERNBED_TESTFEHLER = "1";
  else delete env.HAUSBOARD_FERNBED_TESTFEHLER;

  // W11: Eigene Kopie von public/sw.js je Prüflauf, damit Update-Proben
  // mehrerer Skripte parallel laufen können, ohne sich die Datei zu überschreiben
  // und ohne dass andere Skripte (z. B. w6-p2) die geänderte sw.js lesen.
  let serverRoot = ROOT;
  let swPfad = path.join(ROOT, "public", "sw.js");
  if (swKopie) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hausboard-sw-"));
    for (const eintrag of fs.readdirSync(ROOT)) {
      if (["public", "tmp", ".git", "screenshots", "store", "docs"].includes(eintrag)) continue;
      try {
        fs.symlinkSync(path.join(ROOT, eintrag), path.join(tmp, eintrag));
      } catch {
        // Nicht verlinkbare Einträge überspringen.
      }
    }
    const pub = path.join(tmp, "public");
    fs.mkdirSync(pub);
    for (const eintrag of fs.readdirSync(path.join(ROOT, "public"))) {
      if (eintrag === "sw.js") continue;
      try {
        fs.symlinkSync(path.join(ROOT, "public", eintrag), path.join(pub, eintrag));
      } catch {
        // egal
      }
    }
    fs.copyFileSync(path.join(ROOT, "public", "sw.js"), path.join(pub, "sw.js"));
    serverRoot = tmp;
    swPfad = path.join(pub, "sw.js");
    registerCleanup({ sync: () => fs.rmSync(tmp, { recursive: true, force: true }) });
  }

  log(`Starte Prüf-Server auf ${base}${testfehler ? " (mit Testfehler-Weg)" : ""} …`);
  const tail = [];
  const child = spawn(process.execPath, [NEXT_BIN, "start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: serverRoot,
    env,
    stdio: ["ignore", "pipe", "pipe"],
    detached: process.platform !== "win32",
  });
  child.stdout?.on("data", (chunk) => {
    tail.push(String(chunk));
    if (tail.length > 20) tail.shift();
  });
  child.stderr?.on("data", (chunk) => {
    tail.push(String(chunk));
    if (tail.length > 20) tail.shift();
  });

  // Der Server darf das Prüfskript nicht am Beenden hindern: Prozess und
  // Ausgabeströme lösen, damit der Event-Loop frei ist. Beendet wird er über
  // das Aufräumen (SIGTERM, notfalls SIGKILL).
  child.unref();
  child.stdout?.unref?.();
  child.stderr?.unref?.();

  const killGroup = (signal) => {
    try {
      if (process.platform !== "win32" && child.pid) process.kill(-child.pid, signal);
      else child.kill(signal);
    } catch {
      // Schon beendet.
    }
  };
  registerCleanup({
    sync: () => killGroup("SIGKILL"),
    async: async () => {
      if (child.exitCode !== null) return;
      const exited = new Promise((resolve) => child.once("exit", resolve));
      killGroup("SIGTERM");
      await Promise.race([exited, sleep(3000)]);
      if (child.exitCode === null) killGroup("SIGKILL");
    },
  });

  const deadline = Date.now() + 120000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(`Prüf-Server wurde vorzeitig beendet (Exit ${child.exitCode}).\n${tail.join("").slice(-800)}`);
    }
    try {
      const res = await fetch(`${base}/fernbedienung`, { redirect: "manual", signal: AbortSignal.timeout(3000) });
      if (res.status < 500) {
        log("Prüf-Server ist bereit.");
        return { base, child, killGroup, swPfad };
      }
    } catch {
      // Server startet noch.
    }
    await sleep(250);
  }
  killGroup("SIGKILL");
  throw new Error(`Prüf-Server war nach 120 s nicht erreichbar.\n${tail.join("").slice(-800)}`);
}

/**
 * W16 P3: Kleiner gemeinsamer SW-Proxy vor dem geteilten Prüfserver.
 * Jeder SW-Lauf registriert seine eigene temporäre sw.js-Kopie unter einer
 * Lauf-ID; der Browser schickt die ID als Cookie `hb_check_sw`. Der Proxy
 * beantwortet /sw.js aus der passenden Datei und reicht alles andere an den
 * gemeinsamen Next-Server weiter (inkl. Streaming/SSE).
 */
function startSwProxy(backendBase) {
  const backend = new URL(backendBase);
  const karten = new Map();
  let laufNr = 0;
  // W17 P2 / W19 P3: FIFO-Warteschlange für die teuren SW-Schreib-/Reload-
  // Zustände. Seit W19 mit Lease (Heartbeat) und Abbruch bei toten Haltern:
  // ein hängender Halter blockiert keinen Folgelauf mehr.
  const LEASE_MS = Number(process.env.HAUSBOARD_QUEUE_LEASE_MS) > 0 ? Number(process.env.HAUSBOARD_QUEUE_LEASE_MS) : 30000;
  const warteschlange = createSwWarteschlange({ leaseMs: LEASE_MS });
  const leaseTimer = setInterval(() => warteschlange.pruefe(), 1000);
  leaseTimer.unref?.();
  const queueAntwort = (res, status, body = "{}") => {
    if (res.writableEnded) return;
    res.writeHead(status, { "content-type": "application/json" });
    res.end(body);
  };
  const server = http.createServer((req, res) => {
    const url = req.url || "/";
    const pfad = url.split("?")[0];
    if (pfad === "/__sw/queue/acquire" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        let id = "";
        let pid = null;
        try {
          const daten = JSON.parse(body);
          id = String(daten.id ?? "");
          pid = Number.isInteger(Number(daten.pid)) && Number(daten.pid) > 0 ? Number(daten.pid) : null;
        } catch {
          // Ungültiger Aufruf.
        }
        if (!id) {
          queueAntwort(res, 400);
          return;
        }
        if (!pid) {
          const m = /^(\d+)-/.exec(id);
          if (m) pid = Number(m[1]);
        }
        const antwort = (status) => queueAntwort(res, status);
        const ergebnis = warteschlange.erwerben(id, pid, antwort);
        if (ergebnis === "wartet") {
          res.on("close", () => {
            if (!res.writableEnded) warteschlange.entfernen(id);
          });
        }
      });
      return;
    }
    if (pfad === "/__sw/queue/heartbeat" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        let id = "";
        let pid = null;
        try {
          const daten = JSON.parse(body);
          id = String(daten.id ?? "");
          pid = Number.isInteger(Number(daten.pid)) && Number(daten.pid) > 0 ? Number(daten.pid) : null;
        } catch {
          // Ungültiger Aufruf.
        }
        const ok = Boolean(id) && warteschlange.verlaengern(id, pid);
        queueAntwort(res, ok ? 200 : 409, JSON.stringify({ ok }));
      });
      return;
    }
    if (pfad === "/__sw/queue/release" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        let id = "";
        try {
          id = String(JSON.parse(body).id ?? "");
        } catch {
          // Ungültiger Aufruf.
        }
        if (id) warteschlange.freigeben(id);
        queueAntwort(res, 200);
      });
      return;
    }
    if (pfad === "/__sw/register" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        try {
          const { id, datei } = JSON.parse(body);
          karten.set(String(id), String(datei));
          res.writeHead(200, { "content-type": "application/json" });
          res.end("{}");
        } catch {
          res.writeHead(400);
          res.end();
        }
      });
      return;
    }
    if (pfad === "/__sw/unregister" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        try {
          const { id } = JSON.parse(body);
          karten.delete(String(id));
        } catch {
          // egal
        }
        res.writeHead(200);
        res.end("{}");
      });
      return;
    }
    if (pfad === "/sw.js") {
      const m = /(?:^|;\s*)hb_check_sw=([^;]+)/.exec(req.headers.cookie || "");
      const datei = m ? karten.get(decodeURIComponent(m[1])) : null;
      if (datei) {
        try {
          const inhalt = fs.readFileSync(datei);
          res.writeHead(200, {
            "content-type": "application/javascript; charset=utf-8",
            "cache-control": "no-store",
            "content-length": inhalt.length,
          });
          res.end(inhalt);
          return;
        } catch {
          // Datei fehlt: unten weiterreichen
        }
      }
    }
    const opts = {
      hostname: backend.hostname,
      port: backend.port,
      method: req.method,
      path: url,
      // Host des Proxys behalten: Next baut Weiterleitungen/Server-Action-URLs
      // dann auf den Proxy, nicht auf den dahinterliegenden Server-Port.
      headers: { ...req.headers },
    };
    const up = http.request(opts, (ur) => {
      res.writeHead(ur.statusCode || 502, ur.headers);
      ur.pipe(res);
    });
    up.on("error", () => {
      if (!res.headersSent) res.writeHead(502);
      res.end();
    });
    req.pipe(up);
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const addr = server.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      resolve({
        base: `http://127.0.0.1:${port}`,
        cleanup: () =>
          new Promise((fertig) => {
            try {
              clearInterval(leaseTimer);
              server.close(() => fertig());
              server.closeAllConnections?.();
            } catch {
              fertig();
            }
          }),
      });
    });
  });
}

const STATE_KINDS = {
  admin: { personId: "nico", role: "ADMIN", cookie: "hausboard_session", days: 30, label: "Admin Nico" },
  selina: { personId: "selina", role: "FAMILY", cookie: "hausboard_session", days: 30, label: "Familie Selina" },
  tv: { personId: null, role: "TV", cookie: "hausboard_tv", days: 180, label: "TV-Gerät" },
};

function hashFor(token) {
  return createHash("sha256").update(`${secret()}:${token}`).digest("hex");
}

function deleteSessionsSync(hashes, url) {
  if (!hashes.length) return;
  const script =
    "const {PrismaClient}=require('@prisma/client');const p=new PrismaClient();" +
    "p.session.deleteMany({where:{tokenHash:{in:JSON.parse(process.argv[1])}}}).then(()=>p.$disconnect()).catch(()=>p.$disconnect());";
  spawnSync(process.execPath, ["-e", script, JSON.stringify(hashes)], {
    cwd: ROOT,
    env: { ...process.env, DATABASE_URL: url },
    timeout: 8000,
    stdio: "ignore",
  });
}

async function createState(kind, extraCookies = []) {
  const def = STATE_KINDS[kind];
  if (!def) throw new Error(`Unbekannter Anmeldezustand: ${kind}`);
  const db = await ensureDatabase();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashFor(token);
  const expiresAt = new Date(Date.now() + def.days * 24 * 60 * 60 * 1000);

  await withPrisma(db.url, (prisma) =>
    prisma.session.create({
      data: {
        tokenHash,
        personId: def.personId,
        role: def.role,
        expiresAt,
        deviceName: "TV-Check",
        userAgent: "HausBoard-TV-Check",
        lastUsedAt: new Date(),
        remembered: true,
      },
    }),
  );

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hausboard-tv-state-"));
  const file = path.join(dir, `${kind}-state.json`);
  const state = {
    cookies: [
      {
        name: def.cookie,
        value: token,
        domain: "127.0.0.1",
        path: "/",
        expires: Math.floor(expiresAt.getTime() / 1000),
        httpOnly: true,
        secure: false,
        sameSite: "Lax",
      },
      ...extraCookies,
    ],
    origins: [],
  };
  fs.writeFileSync(file, JSON.stringify(state));

  registerCleanup({
    sync: () => {
      fs.rmSync(dir, { recursive: true, force: true });
      deleteSessionsSync([tokenHash], db.url);
    },
  });
  return file;
}

/**
 * W15 P3: Gemeinsame Ressourcen für einen Wellenlauf.
 * Eine Datenbank (Migration/Seed einmal) und ein Next-Prüfserver für alle
 * Skripte ohne eigene sw.js-Kopie. Jedes Skript legt seine Sitzungen und
 * Räume weiter selbst an und räumt sie wieder ab.
 */
export async function startSharedCheck() {
  loadDotEnv();
  const t0 = Date.now();
  const db = await ensureDatabase();
  const t1 = Date.now();
  const srv = await startServer(false, false);
  const proxy = await startSwProxy(srv.base);
  const t2 = Date.now();
  registerCleanup({ async: () => proxy.cleanup() });
  return {
    base: srv.base,
    swBase: proxy.base,
    databaseUrl: db.url,
    timings: { dbMs: t1 - t0, serverMs: t2 - t1 },
    env: {
      BASE: srv.base,
      SW_BASE: proxy.base,
      TV_CHECK_SERVER_TESTFEHLER: "0",
      TV_CHECK_DB_READY: "1",
      DATABASE_URL: db.url,
      SESSION_SECRET: secret(),
      HAUSBOARD_SHARED_CHECK: "1",
    },
    async cleanup() {
      for (const entry of [...cleanups].reverse()) {
        try {
          if (entry.async) await entry.async();
          else entry.sync?.();
        } catch {
          // Aufräumen darf den Bericht nicht verhindern.
        }
      }
      cleanups.length = 0;
    },
  };
}

/**
 * Einstieg für jedes TV-Prüfskript.
 *
 * @param {object} options
 * @param {boolean} [options.testfehler] Server mit HAUSBOARD_FERNBED_TESTFEHLER=1 nötig
 * @param {boolean} [options.chromium] Chromium bereitstellen (Standard: true)
 * @param {Record<string, "admin"|"selina"|"tv">} [options.stateSpecs]
 *        Zustandsname (z. B. AUTH_STATE) → Art. Ist die Umgebungsvariable gesetzt,
 *        wird ihr Wert benutzt und nichts angelegt.
 * @returns {Promise<{base: string, states: Record<string,string>, env: {DATABASE_URL: string, SESSION_SECRET: string}, cleanup: () => Promise<void>}>}
 */
export async function startTvCheck({ testfehler = false, chromium: needChromium = true, stateSpecs = {}, swKopie = false } = {}) {
  loadDotEnv();
  // W15 P3: Im Wellenlauf (HAUSBOARD_SHARED_CHECK=1) wird der gemeinsame
  // Prüfserver genutzt. Skripte mit eigener sw.js-Kopie (swKopie) bekommen
  // keinen BASE-Wert und starten weiterhin einen eigenen Server, aber auf
  // derselben geteilten Datenbank (TV_CHECK_DB_READY=1 überspringt Seed).
  const sharedCheck = process.env.HAUSBOARD_SHARED_CHECK === "1" && !swKopie;
  if (process.env.HAUSBOARD_SHARED_CHECK === "1" && process.env.TV_CHECK_DB_READY !== "1") process.env.TV_CHECK_DB_READY = "1";
  // W16 P3: SW-Läufe nutzen den gemeinsamen SW-Proxy mit eigener sw.js-Datei.
  const sharedSw = swKopie && process.env.HAUSBOARD_SHARED_CHECK === "1" && Boolean(process.env.SW_BASE);
  let swId = null;
  let swTmpPfad = null;
  let base = !swKopie && process.env.BASE ? process.env.BASE.replace(/\/$/, "") : null;
  if (sharedSw) base = process.env.SW_BASE;
  let ownServer = null;

  if (base) {
    if (!(await ping(base))) {
      throw new Error(
        `BASE=${base} ist nicht erreichbar. Starte den Befehl ohne BASE, damit Datenbank, Build und Server selbst aufgebaut werden, oder prüfe den laufenden Server.`,
      );
    }
    // Ein fremder Server lässt sich von außen nicht zuverlässig auf den
    // Testfehler-Weg prüfen (der Fehler entsteht erst beim Rendern). Deshalb
    // zählt nur die ausdrückliche Markierung, z. B. vom Einstieg check:tv.
    if (testfehler && process.env.TV_CHECK_SERVER_TESTFEHLER !== "1") {
      log("Gesetzter Server ist nicht als Testfehler-Server markiert – starte eigenen Server mit HAUSBOARD_FERNBED_TESTFEHLER=1.");
      base = null;
    }
  }

  if (sharedSw) {
    // Eigene sw.js-Kopie je Lauf, beim Proxy registriert; kein eigener Server.
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hausboard-sw-datei-"));
    swTmpPfad = path.join(tmp, "sw.js");
    fs.copyFileSync(path.join(ROOT, "public", "sw.js"), swTmpPfad);
    swId = `${process.pid}-${randomBytes(6).toString("hex")}`;
    try {
      const reg = await fetch(`${process.env.SW_BASE}/__sw/register`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: swId, datei: swTmpPfad }),
      });
      if (!reg.ok) throw new Error(`HTTP ${reg.status}`);
    } catch (error) {
      fs.rmSync(tmp, { recursive: true, force: true });
      throw new Error(`SW-Proxy-Registrierung fehlgeschlagen: ${String(error?.message ?? error)}`);
    }
    registerCleanup({
      sync: () => {
        try {
          fs.rmSync(tmp, { recursive: true, force: true });
        } catch {
          // egal
        }
        // Deregistrieren ist Best Effort (synchron per Kindprozess nicht möglich).
      },
    });
  }
  if (!base) {
    ownServer = await startServer(testfehler, swKopie);
    base = ownServer.base;
  }

  if (needChromium) await ensureChromium();

  const states = {};
  const swCookies = swId
    ? [
        {
          name: "hb_check_sw",
          value: swId,
          domain: "127.0.0.1",
          path: "/",
          expires: Math.floor(Date.now() / 1000) + 3600,
          httpOnly: false,
          secure: false,
          sameSite: "Lax",
        },
      ]
    : [];
  for (const [name, kind] of Object.entries(stateSpecs)) {
    const fromEnv = process.env[name];
    if (fromEnv && fs.existsSync(fromEnv)) {
      states[name] = fromEnv;
    } else {
      states[name] = await createState(kind, swCookies);
    }
  }

  return {
    base,
    swPfad: ownServer?.swPfad ?? swTmpPfad ?? path.join(ROOT, "public", "sw.js"),
    states,
    env: {
      DATABASE_URL: dbInfo?.url ?? process.env.DATABASE_URL ?? "",
      SESSION_SECRET: secret(),
    },
    async cleanup() {
      for (const entry of [...cleanups].reverse()) {
        try {
          if (entry.async) await entry.async();
          else entry.sync?.();
        } catch {
          // Aufräumen darf den Bericht nicht verhindern.
        }
      }
      cleanups.length = 0;
    },
  };
}
