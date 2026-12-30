/**
 * Sicherung als pg_dump. Standardordner: /opt/hausboard/backups (im Container
 * als Volume vom Host eingebunden). HAUSBOARD_BACKUP_DIR und PG_DUMP_BIN
 * erlauben einen anderen Ort, etwa für den Test.
 */
import { spawn } from "node:child_process";
import { mkdir, readdir, readFile, stat, unlink } from "node:fs/promises";
import path from "node:path";
import {
  backupsToDelete,
  backupFileName,
  sortBackups,
  type BackupEntry,
} from "./files";

export const DEFAULT_BACKUP_DIR = "/opt/hausboard/backups";

export function backupDirectory(): string {
  return process.env.HAUSBOARD_BACKUP_DIR?.trim() || DEFAULT_BACKUP_DIR;
}

function dumpBinary(): string {
  return process.env.PG_DUMP_BIN?.trim() || "pg_dump";
}

function restoreBinary(): string {
  return process.env.PG_RESTORE_BIN?.trim() || "pg_restore";
}

/** Diese Parameter kennt nur Prisma; pg_dump (libpq) bricht bei ihnen ab. */
const PRISMA_ONLY_PARAMS = [
  "schema",
  "connection_limit",
  "pool_timeout",
  "connect_timeout",
  "pgbouncer",
  "statement_cache_size",
  "socket_timeout",
];

/** Prisma hängt eigene Parameter an (schema, connection_limit …); pg_dump kennt sie nicht. */
export function databaseUrlForDump(url: string): string {
  try {
    const parsed = new URL(url);
    for (const param of PRISMA_ONLY_PARAMS) parsed.searchParams.delete(param);
    return parsed.toString();
  } catch {
    return url;
  }
}

async function run(command: string, args: string[]): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "ignore", "pipe"] });
    let error = "";
    child.stderr?.on("data", (chunk: Buffer) => {
      error += chunk.toString();
      if (error.length > 4000) error = error.slice(-4000);
    });
    child.on("error", (cause) => reject(cause));
    child.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(error.trim() || `${command} endete mit Code ${code}`));
    });
  });
}

/** Ein Lauf: Datei schreiben, alte über 14 hinaus entfernen. */
export async function runPgDump(now: Date = new Date()): Promise<BackupEntry> {
  const dir = backupDirectory();
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL fehlt.");

  await mkdir(dir, { recursive: true });
  const name = backupFileName(now);
  const file = path.join(dir, name);
  try {
    await run(dumpBinary(), [
      "--format=custom",
      "--no-owner",
      "--no-privileges",
      `--file=${file}`,
      databaseUrlForDump(url),
    ]);
  } catch (cause) {
    await unlink(file).catch(() => undefined);
    throw cause;
  }

  const info = await stat(file);
  await pruneBackups();
  return { name, mtime: info.mtime, size: info.size };
}

export async function listBackupEntries(): Promise<BackupEntry[]> {
  const dir = backupDirectory();
  let names: string[] = [];
  try {
    names = await readdir(dir);
  } catch {
    return [];
  }

  const entries: BackupEntry[] = [];
  for (const name of names) {
    try {
      const info = await stat(path.join(dir, name));
      if (info.isFile()) entries.push({ name, mtime: info.mtime, size: info.size });
    } catch {
      // Datei ist zwischen Lesen und Prüfen verschwunden – überspringen.
    }
  }
  return sortBackups(entries);
}

export async function latestBackup(): Promise<BackupEntry | null> {
  return (await listBackupEntries())[0] ?? null;
}

/**
 * Eine vorhandene Sicherung zurückspielen. Der Name wird streng geprüft;
 * die Datei liegt immer im Sicherungsordner. Vorher sichert die Action den
 * aktuellen Stand, damit der Schritt umkehrbar bleibt.
 */
export async function runPgRestore(name: string): Promise<void> {
  if (!/^hausboard-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.dump$/.test(name)) {
    throw new Error("Unbekannter Sicherungsname.");
  }
  const url = process.env.DATABASE_URL?.trim();
  if (!url) throw new Error("DATABASE_URL fehlt.");

  await run(restoreBinary(), [
    "--clean",
    "--if-exists",
    "--no-owner",
    "--no-privileges",
    `--dbname=${databaseUrlForDump(url)}`,
    path.join(backupDirectory(), name),
  ]);
}

/** Nur Dateien aus dem Sicherungsordner, nie ein Pfad von außen. */
export async function readBackupFile(name: string): Promise<Buffer | null> {
  if (!/^hausboard-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.dump$/.test(name)) return null;
  try {
    return await readFile(path.join(backupDirectory(), name));
  } catch {
    return null;
  }
}

export async function pruneBackups(): Promise<void> {
  const entries = await listBackupEntries();
  for (const entry of backupsToDelete(entries)) {
    await unlink(path.join(backupDirectory(), entry.name)).catch(() => undefined);
  }
}
