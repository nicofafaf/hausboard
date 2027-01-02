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
