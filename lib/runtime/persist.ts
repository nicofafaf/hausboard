/**
 * Kleine Ablage für Laufzeit-Zustand (Lobby, Activity-Räume): eine JSON-Datei
 * auf der Platte, damit ein Neustart des TV-Prozesses die Lobby nicht verliert.
 * Im Test und mit HAUSBOARD_PERSIST=0 bleibt alles nur im Speicher.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

export function runtimeDir(): string {
  const custom = process.env.HAUSBOARD_RUNTIME_DIR?.trim();
  return custom || path.join(process.cwd(), "data", "runtime");
}

export function persistenceEnabled(): boolean {
  return process.env.NODE_ENV !== "test" && process.env.HAUSBOARD_PERSIST !== "0";
}

function filePath(name: string): string {
  return path.join(runtimeDir(), `${name}.json`);
}

export function loadJson<T>(name: string): T | null {
  if (!persistenceEnabled()) return null;
  try {
    const file = filePath(name);
    if (!existsSync(file)) return null;
    return JSON.parse(readFileSync(file, "utf8")) as T;
  } catch {
    return null;
  }
}

export function saveJson(name: string, value: unknown): void {
  if (!persistenceEnabled()) return;
  try {
    const dir = runtimeDir();
    mkdirSync(dir, { recursive: true });
    const file = filePath(name);
    const temp = `${file}.${process.pid}.tmp`;
    writeFileSync(temp, JSON.stringify(value), "utf8");
    renameSync(temp, file);
  } catch {
    // Ohne Schreibrecht läuft die App weiter; nur der Neustart-Schutz fehlt.
  }
}

/** Gebündelt schreiben: viele kleine Änderungen in kurzer Zeit kosten nur einen Schreibvorgang. */
export function scheduleJson(name: string, value: unknown, delayMs = 120): void {
  if (!persistenceEnabled()) return;
  const key = Symbol.for(`hb-persist-${name}`);
  const store = globalThis as unknown as Record<symbol, ReturnType<typeof setTimeout> | undefined>;
  const pending = store[key];
  if (pending) clearTimeout(pending);
  const timer = setTimeout(() => {
    store[key] = undefined;
    saveJson(name, value);
  }, delayMs);
  timer.unref?.();
  store[key] = timer;
}
