/**
 * Setzt den Lobby-Zustand des Prüf-Servers zurück: schließt alle offenen
 * Lobbys und Runden des Fernsehers samt Gast- und Gerätebindungen – über
 * POST /api/lobby/close, denselben Weg wie „Lobby schließen“ am TV. Danach
 * steht die Lobby des Fernsehers leer (GET /api/lobby/state → lobby: null).
 *
 * Die TV-Sitzung liegt in der Zustandsdatei des Laufs (Cookie hausboard_tv).
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";

function tvCookie(statePath) {
  try {
    const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
    return (state.cookies ?? [])
      .filter((c) => c && (c.name === "hausboard_tv" || c.name === "hausboard_session"))
      .map((c) => `${c.name}=${c.value}`)
      .join("; ");
  } catch {
    return "";
  }
}

/**
 * @param {string} base  Server-Adresse, z. B. http://127.0.0.1:45678
 * @param {string} statePath  Pfad zur TV-Zustandsdatei (storageState)
 * @returns {Promise<{ok: boolean, closed: boolean, lobby: boolean}>} closed = etwas wurde
 *          geschlossen, lobby = danach ist noch eine Lobby offen (soll false sein)
 */
export async function resetTvState(base, statePath) {
  const url = String(base ?? "").replace(/\/$/, "");
  const cookie = tvCookie(statePath);
  const headers = { ...(cookie ? { cookie } : {}) };
  let ok = false;
  let closed = false;
  try {
    const res = await fetch(`${url}/api/lobby/close`, {
      method: "POST",
      headers: { ...headers, "content-type": "application/json" },
      body: "{}",
      signal: AbortSignal.timeout(10000),
    });
    const d = await res.json().catch(() => null);
    ok = res.ok && Boolean(d?.ok);
    closed = Boolean(d?.closed);
  } catch {
    // Server nicht erreichbar: der Aufrufer sieht ok = false.
  }
  let lobby = false;
  try {
    const res = await fetch(`${url}/api/lobby/state`, {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });
    const d = await res.json().catch(() => null);
    lobby = Boolean(d?.lobby);
  } catch {
    lobby = false;
  }
  return { ok, closed, lobby };
}

/** Kurzbild der Maschine für das Lauf-Protokoll: freier RAM, Chromium- und Node-Prozesse. */
export function ressourcen() {
  let mb = -1;
  try {
    const m = /MemAvailable:\s+(\d+) kB/.exec(fs.readFileSync("/proc/meminfo", "utf8"));
    if (m) mb = Math.round(Number(m[1]) / 1024);
  } catch {
    // Kein /proc (andere Plattform): unbekannt.
  }
  return { mb, ...prozesse() };
}

function prozesse() {
  try {
    const out = execFileSyncPs();
    let chromium = 0;
    let node = 0;
    for (const line of out.split("\n")) {
      const args = line.trim().split(/\s+/).slice(1).join(" ");
      if (!args) continue;
      if (/chrom(e|ium)|headless_shell/i.test(args)) chromium += 1;
      else if (/(^|\/)node(\.exe)?\s/.test(args) && !/tv-reset|ps -eo/.test(args)) node += 1;
    }
    return { chromium, node };
  } catch {
    return { chromium: -1, node: -1 };
  }
}

function execFileSyncPs() {
  return execFileSync("ps", ["-eo", "pid=,args="], { encoding: "utf8", timeout: 5000 });
}
