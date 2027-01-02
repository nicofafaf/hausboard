/**
 * W21 P2: Bildcache fuer gemeinsame Blickpunkte mit Trefferpruefung.
 * Zu jedem PNG liegt eine .key-Datei mit dem Blickpunkt-Schluessel. Passt der
 * gespeicherte Schluessel nicht zum aktuellen, wird die Kopie verworfen und
 * als Trefferfehler gemeldet, statt ein falsches Bild zu kopieren.
 */
import fs from "node:fs";
import path from "node:path";

export function bildSchluessel(inf, modus = "dev") {
  return `${inf.href}|${inf.w}x${inf.h}@${inf.dpr}|${inf.x},${inf.y}|${inf.dialoge}|${inf.textHash}|${modus}`;
}

export function bildCacheDatei(ordner, schluessel) {
  let h = 2166136261;
  for (let i = 0; i < schluessel.length; i += 1) h = Math.imul(h ^ schluessel.charCodeAt(i), 16777619) >>> 0;
  return path.join(ordner, `${h.toString(16)}.png`);
}

export function pruefeBildCacheTreffer(ordner, schluessel, zielPfad, datei = bildCacheDatei(ordner, schluessel)) {
  if (!fs.existsSync(datei)) return { treffer: false, trefferfehler: false };
  let gespeichert = "";
  try {
    gespeichert = fs.readFileSync(`${datei}.key`, "utf8");
  } catch {
    gespeichert = "";
  }
  if (gespeichert !== schluessel) {
    return { treffer: false, trefferfehler: true, grund: "Schluessel passt nicht zur Kopie" };
  }
  const puffer = fs.readFileSync(datei);
  fs.mkdirSync(path.dirname(zielPfad), { recursive: true });
  fs.writeFileSync(zielPfad, puffer);
  return { treffer: true, trefferfehler: false, puffer };
}

export function speichereBildCache(ordner, schluessel, puffer, datei = bildCacheDatei(ordner, schluessel)) {
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, puffer);
  fs.writeFileSync(`${datei}.key`, schluessel);
}


/** W22 P2/P5: Faltet Kopie-/Trefferfehler-Zeilen zu einem Bericht zusammen. */
export function bildcacheBericht(zeilen) {
  const jeSkript = {};
  let kopien = 0;
  let trefferfehler = 0;
  for (const z of zeilen ?? []) {
    const k = Number(z?.kopien) || 0;
    const t = Number(z?.trefferfehler) || 0;
    if (k > 0 || t > 0) jeSkript[z.script] = { kopien: k, trefferfehler: t };
    kopien += k;
    trefferfehler += t;
  }
  return { kopien, trefferfehler, jeSkript, ok: trefferfehler === 0 };
}

/** W22 P5: Trefferfehler sind ein roter Pruefpunkt, keine blosse Warnung. */
export function bildcacheStatus(kosten) {
  const trefferfehler = Number(kosten?.trefferfehler) || 0;
  return {
    rot: trefferfehler > 0,
    trefferfehler,
    meldung: trefferfehler > 0 ? `Bildcache-Trefferfehler: ${trefferfehler} – Kopie zeigte einen anderen Blickpunkt.` : "Bildcache: 0 Trefferfehler.",
  };
}
