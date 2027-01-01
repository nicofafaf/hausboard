/**
 * W10 P5: Kurze, prozessübergreifende Sperre für `public/sw.js`.
 *
 * Mehrere Prüfskripte (w7-p5, w8-p3, w9-p2) schreiben für die echte
 * Update-Probe kurzzeitig `public/sw.js` und stellen die Datei danach wieder
 * her. Damit sie parallel laufen können, ohne sich die Datei zu überschreiben,
 * halten sie die Sperre über das ganze Fenster "schreiben → Browser prüfen →
 * zurückschreiben".
 *
 * Nutzung:
 *   import { mitSwSperre } from "./lib/sw-sperre.mjs";
 *   await mitSwSperre(async () => { ... schreiben, prüfen, zurück ... });
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const LOCK = path.join(os.tmpdir(), "hausboard-sw-sperre.lock");
const STALE_MS = 5 * 60 * 1000;

function schlaf(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function holeSperre(timeoutMs) {
  const start = Date.now();
  for (;;) {
    try {
      const fd = fs.openSync(LOCK, "wx");
      fs.writeFileSync(fd, `${process.pid} ${new Date().toISOString()}\n`);
      fs.closeSync(fd);
      return;
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
      try {
        const stat = fs.statSync(LOCK);
        const inhalt = fs.readFileSync(LOCK, "utf8").trim();
        const pid = Number(inhalt.split(/\s+/)[0]);
        let lebendig = true;
        if (Number.isInteger(pid) && pid > 0) {
          try {
            process.kill(pid, 0);
          } catch (fehler) {
            lebendig = fehler?.code === "EPERM";
          }
        }
        if (Date.now() - stat.mtimeMs > STALE_MS || !lebendig) {
          // Alte Sperre oder Sperre eines beendeten Prozesses (z. B. nach SIGKILL).
          fs.rmSync(LOCK, { force: true });
          continue;
        }
      } catch {
        // Sperre wurde gerade frei, weiter versuchen.
      }
      if (Date.now() - start > timeoutMs) {
        throw new Error(`Zeitüberschreitung beim Warten auf die sw.js-Sperre (${LOCK}).`);
      }
      await schlaf(150);
    }
  }
}

function gibSperreFrei() {
  try {
    fs.rmSync(LOCK, { force: true });
  } catch {
    // egal
  }
}

/** Führt `fn` exklusiv aus; die Sperre wird auch bei Fehlern freigegeben. */
export async function mitSwSperre(fn, { timeoutMs = 180000 } = {}) {
  await holeSperre(timeoutMs);
  try {
    return await fn();
  } finally {
    gibSperreFrei();
  }
}
