#!/usr/bin/env node
/**
 * Welle W9 P4 / W14 P1: Store-Bilder aktuell.
 *
 * Erzeugt die Store-Bilder mit scripts/w7-p1-generate.mjs in ein temporäres
 * Verzeichnis (store/ bleibt unangetastet) und vergleicht jedes Bild mit dem
 * committeten Stand in store/. Bei Abweichung: Exit 1 mit „Store-Bilder
 * veraltet, neu erzeugen“ und Liste der Dateien.
 *
 * W14: Der Generator pinnt die Tageszeit (12:00 Berlin), damit der Nachtstand
 * die Bilder nicht je nach Uhrzeit dunkler macht. Zusätzlich: ein zweiter
 * Erzeugungsversuch bei Abweichung (gegen leere/instabile Aufnahmen unter
 * Last) und eine enge Pixeltoleranz (≤ 0,1 % Pixel und Kanaldifferenz ≤ 16)
 * für identische Ansichten. Alles darüber bleibt rot.
 *
 * Aufruf: node scripts/w9-p4-check.mjs [--quelle <verzeichnis>]
 *   --quelle  Vergleichsverzeichnis (Standard: store/); dient nur dem Selbsttest.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const DEPS = "/tmp/chromedeps/root";
if (fs.existsSync(`${DEPS}/usr/lib/x86_64-linux-gnu`)) {
  const libs = `${DEPS}/usr/lib/x86_64-linux-gnu:${DEPS}/lib/x86_64-linux-gnu`;
  if (!String(process.env.LD_LIBRARY_PATH ?? "").includes("/tmp/chromedeps")) {
    process.env.LD_LIBRARY_PATH = process.env.LD_LIBRARY_PATH ? `${libs}:${process.env.LD_LIBRARY_PATH}` : libs;
  }
  if (!process.env.FONTCONFIG_PATH) {
    const font = ["/tmp/chromedeps/etc/fonts", `${DEPS}/etc/fonts`].find((p) => fs.existsSync(p));
    if (font) process.env.FONTCONFIG_PATH = font;
  }
}

function quelleArgument(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--quelle" && argv[i + 1]) return path.resolve(ROOT, argv[i + 1]);
    if (argv[i].startsWith("--quelle=")) return path.resolve(ROOT, argv[i].slice("--quelle=".length));
  }
  return path.join(ROOT, "store");
}

const QUELLE = quelleArgument(process.argv.slice(2));
const QUELLE_REL = path.relative(ROOT, QUELLE) || ".";

/** Alle Bilder, die der Generator erzeugt (Pfad relativ zu store/). */
const BILDER = [
  "icon-1024.png",
  "feature-grafik.png",
  ...[ "", "-en" ].flatMap((s) => [
    `screenshots/handy${s}-1.png`,
    `screenshots/handy${s}-2.png`,
    `screenshots/handy${s}-3.png`,
    `screenshots/tv${s}-1.png`,
    `screenshots/tv${s}-2.png`,
    `screenshots/tv${s}-3.png`,
  ]),
];

/** Enge Toleranz für identische Ansichten (Rundung/Antialias), kein Freibrief. */
const TOLERANZ_ANTEIL = 0.001; // 0,1 % der Pixel
const TOLERANZ_MAX_KANAL = 16;

function sha256(buf) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

/** Hash aller Dateien in store/ (relativ -> sha256), um Überschreiben zu belegen. */
function storeStand() {
  const store = path.join(ROOT, "store");
  const out = new Map();
  if (!fs.existsSync(store)) return out;
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const voll = path.join(dir, e.name);
      if (e.isDirectory()) walk(voll);
      else out.set(path.relative(ROOT, voll), sha256(fs.readFileSync(voll)));
    }
  })(store);
  return out;
}

function pngGroesse(buf) {
  if (!buf || buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

/** Pixelvergleich: Anteil abweichender Pixel und größte Kanaldifferenz. */
async function pixelAbweichung(a, b) {
  try {
    const { default: sharp } = await import("sharp");
    const ma = await sharp(a).metadata();
    const mb = await sharp(b).metadata();
    if (ma.width !== mb.width || ma.height !== mb.height) {
      return { text: `Maße ${ma.width}×${ma.height} statt ${mb.width}×${mb.height}`, anteil: 1, maxDiff: 255, ungleich: true };
    }
    const ra = await sharp(a).ensureAlpha().raw().toBuffer();
    const rb = await sharp(b).ensureAlpha().raw().toBuffer();
    if (ra.length !== rb.length) return { text: "Rohdaten unterschiedlich lang", anteil: 1, maxDiff: 255, ungleich: true };
    let pixel = 0;
    let maxDiff = 0;
    for (let i = 0; i < ra.length; i += 4) {
      const d0 = Math.abs(ra[i] - rb[i]);
      const d1 = Math.abs(ra[i + 1] - rb[i + 1]);
      const d2 = Math.abs(ra[i + 2] - rb[i + 2]);
      const d3 = Math.abs(ra[i + 3] - rb[i + 3]);
      if (d0 || d1 || d2 || d3) {
        pixel += 1;
        const d = Math.max(d0, d1, d2, d3);
        if (d > maxDiff) maxDiff = d;
      }
    }
    const gesamt = ra.length / 4;
    const anteil = pixel / gesamt;
    return {
      text: `${pixel} von ${gesamt} Pixeln anders (${(anteil * 100).toFixed(2)} %, größte Kanaldifferenz ${maxDiff})`,
      anteil,
      maxDiff,
      ungleich: anteil > 0,
    };
  } catch (error) {
    return { text: `Pixelvergleich nicht möglich: ${String(error?.message ?? error).split("\n")[0]}`, anteil: 1, maxDiff: 255, ungleich: true };
  }
}

/** Ein Generatorlauf in ein frisches temporäres Verzeichnis. */
function erzeugeStoreBilder() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hausboard-store-"));
  const start = Date.now();
  const res = spawnSync(
    process.execPath,
    ["scripts/w7-p1-generate.mjs", "--out", tmp],
    {
      cwd: ROOT,
      env: { ...process.env, STORE_OUT: tmp },
      encoding: "utf8",
      timeout: 10 * 60 * 1000,
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  let out = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
  if (res.error) out += `\n${res.error.message ?? res.error}`;
  return { tmp, code: res.status ?? 1, out, dauerS: ((Date.now() - start) / 1000).toFixed(1) };
}

async function vergleicheBild(rel, tmp) {
  const soll = path.join(QUELLE, rel);
  const neu = path.join(tmp, rel);
  if (!fs.existsSync(neu)) {
    return { rel, ok: false, grund: "Generator hat die Datei nicht erzeugt", detail: "Generator hat die Datei nicht erzeugt" };
  }
  const bufNeu = fs.readFileSync(neu);
  if (!fs.existsSync(soll)) {
    return { rel, ok: false, grund: `fehlt in ${QUELLE_REL}/`, detail: `fehlt in ${QUELLE_REL}/` };
  }
  const bufSoll = fs.readFileSync(soll);
  if (bufSoll.equals(bufNeu)) {
    const g = pngGroesse(bufNeu);
    return { rel, ok: true, byteGleich: true, detail: `${g ? `${g.width}×${g.height}, ` : ""}${bufNeu.length} Byte, sha256 ${sha256(bufNeu).slice(0, 12)}…` };
  }
  const diff = await pixelAbweichung(bufSoll, bufNeu);
  const gSoll = pngGroesse(bufSoll);
  const gNeu = pngGroesse(bufNeu);
  const basis =
    `weicht ab: ${bufSoll.length} → ${bufNeu.length} Byte` +
    (gSoll && gNeu ? `, ${gSoll.width}×${gSoll.height} → ${gNeu.width}×${gNeu.height}` : "") +
    `; ${diff.text}; sha256 ${sha256(bufSoll).slice(0, 12)}… → ${sha256(bufNeu).slice(0, 12)}…`;
  if (!diff.ungleich) {
    return { rel, ok: true, detail: `Bytes anders, Pixel identisch (${diff.text})` };
  }
  if (diff.anteil <= TOLERANZ_ANTEIL && diff.maxDiff <= TOLERANZ_MAX_KANAL) {
    return { rel, ok: true, toleranz: true, detail: `innerhalb Toleranz (≤ 0,1 % Pixel, Kanaldifferenz ≤ ${TOLERANZ_MAX_KANAL}): ${diff.text}` };
  }
  return { rel, ok: false, grund: diff.text, detail: basis };
}

const vorher = storeStand();
const start = Date.now();
let ergebnis = null;

// Bis zu zwei Erzeugungsversuche: bei leeren/instabilen Aufnahmen unter Last
// wird einmal frisch neu erzeugt; inhaltliche Abweichungen bleiben rot.
for (let versuch = 1; versuch <= 2; versuch += 1) {
  const lauf = erzeugeStoreBilder();
  const pruefungen = [];
  try {
    if (lauf.code === 0) {
      for (const rel of BILDER) pruefungen.push(await vergleicheBild(rel, lauf.tmp));
    }
  } finally {
    try {
      fs.rmSync(lauf.tmp, { recursive: true, force: true });
    } catch {
      // Aufräumen darf den Befund nicht verdecken.
    }
  }
  ergebnis = { ...lauf, pruefungen, versuch };
  const allesGut = lauf.code === 0 && pruefungen.every((p) => p.ok);
  if (allesGut) break;
  if (versuch === 1) console.log("Erster Durchgang nicht grün – ein zweiter Erzeugungsversuch …");
}

let ok = 0;
let fehler = 0;
const abweichend = [];
function pruefe(name, bedingung, detail = "") {
  if (bedingung) {
    ok += 1;
    console.log(`OK   ${name}${detail ? ` · ${detail}` : ""}`);
  } else {
    fehler += 1;
    console.log(`FAIL ${name}${detail ? ` · ${detail}` : ""}`);
  }
}

console.log(`Erzeuge Store-Bilder in temporäres Verzeichnis (Quelle: ${QUELLE_REL}) …`);
console.log(`Versuch ${ergebnis.versuch}${ergebnis.versuch > 1 ? " (Wiederholung)" : ""}`);
if (ergebnis.code !== 0) {
  const tail = ergebnis.out.trim().split("\n").slice(-12).join("\n");
  console.log("Generator-Ausgabe (letzte Zeilen):");
  for (const line of tail.split("\n")) console.log(`  ${line}`);
}
pruefe(
  "Generator erzeugt Bilder im temporären Verzeichnis",
  ergebnis.code === 0,
  ergebnis.code === 0 ? `${ergebnis.dauerS} s` : `Exit ${ergebnis.code}`,
);
if (ergebnis.code === 0) {
  for (const p of ergebnis.pruefungen) {
    pruefe(`Bild ${p.rel}`, p.ok, p.detail);
    if (!p.ok) abweichend.push({ rel: p.rel, grund: p.grund });
  }
}

// Kontrolle: store/ wurde im Prüflauf nicht verändert.
const nachher = storeStand();
const geaendert = [];
for (const [rel, hash] of vorher) {
  if (nachher.get(rel) !== hash) geaendert.push(rel);
}
for (const rel of nachher.keys()) {
  if (!vorher.has(rel)) geaendert.push(rel);
}
pruefe("store/ im Prüflauf unverändert", geaendert.length === 0, geaendert.length === 0 ? `${vorher.size} Dateien geprüft` : geaendert.join(", "));

const dauer = ((Date.now() - start) / 1000).toFixed(1);
console.log("");
if (abweichend.length > 0 || ergebnis.code !== 0 || geaendert.length > 0) {
  if (abweichend.length > 0) {
    console.log("Store-Bilder veraltet, neu erzeugen:");
    for (const a of abweichend) console.log(`  - store/${a.rel}: ${a.grund}`);
    console.log("Befehl: node scripts/w7-p1-generate.mjs");
  }
  console.log(`W9 P4 Store-Bilder: ${fehler} rot, ${ok} grün · ${dauer} s`);
  process.exit(1);
}
console.log(`W9 P4 Store-Bilder: ${ok}/${BILDER.length + 2} grün, 0 rot · ${dauer} s`);
