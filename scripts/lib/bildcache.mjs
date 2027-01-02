/**
 * W21 P2: Bildcache fuer gemeinsame Blickpunkte mit Trefferpruefung.
 * Zu jedem PNG liegt eine .key-Datei mit dem Blickpunkt-Schluessel. Passt der
 * gespeicherte Schluessel nicht zum aktuellen, wird die Kopie verworfen und
 * als Trefferfehler gemeldet, statt ein falsches Bild zu kopieren.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function bildSchluessel(inf, modus = "dev", kennung = "") {
  // W24 P2: Eine explizite Blickpunkt-Kennung ersetzt die Scrollposition,
  // damit Kopien nicht von zufaellig gleicher Scrollhoehe abhaengen.
  const ort = typeof kennung === "string" && kennung.length > 0 ? `bp:${kennung}` : `${inf.x},${inf.y}`;
  return `${inf.href}|${inf.w}x${inf.h}@${inf.dpr}|${ort}|${inf.dialoge}|${inf.textHash}|${modus}`;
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


/** W24 P4: Kurzer Vorlauf fuer den Standard-Gesamtlauf. Speichert einen
 * Blickpunkt und prueft ihn absichtlich mit vertauschtem Schluessel. */
export function bildcacheSelbstprobe() {
  const ordner = fs.mkdtempSync(path.join(os.tmpdir(), "hb-bildcache-probe-"));
  try {
    const inf = { href: "http://127.0.0.1/selbstprobe", x: 0, y: 0, w: 390, h: 844, dpr: 1, textHash: "1:1", dialoge: 0 };
    const schluessel = bildSchluessel(inf, "dev", "selbstprobe");
    const datei = bildCacheDatei(ordner, schluessel);
    speichereBildCache(ordner, schluessel, Buffer.from("probe"), datei);
    const treffer = pruefeBildCacheTreffer(ordner, `${schluessel}|absichtlich-vertauscht`, path.join(ordner, "ziel.png"), datei);
    const status = bildcacheStatus({ trefferfehler: treffer.trefferfehler ? 1 : 0 });
    return {
      ok: Boolean(treffer.trefferfehler && !treffer.treffer && status.rot),
      trefferfehler: treffer.trefferfehler ? 1 : 0,
      rot: status.rot,
    };
  } finally {
    fs.rmSync(ordner, { recursive: true, force: true });
  }
}
