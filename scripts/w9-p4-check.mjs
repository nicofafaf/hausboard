#!/usr/bin/env node
/**
 * Welle W9 P4: Store-Bilder aktuell.
 *
 * Erzeugt die Store-Bilder mit scripts/w7-p1-generate.mjs in ein temporäres
 * Verzeichnis (store/ bleibt unangetastet) und vergleicht jedes Bild Byte für
 * Byte mit dem committeten Stand in store/. Bei Abweichung: Exit 1 mit
 * „Store-Bilder veraltet, neu erzeugen“ und Liste der Dateien.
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
  ...["", "-en"].flatMap((s) => [
    `screenshots/handy${s}-1.png`,
    `screenshots/handy${s}-2.png`,
    `screenshots/handy${s}-3.png`,
    `screenshots/tv${s}-1.png`,
    `screenshots/tv${s}-2.png`,
    `screenshots/tv${s}-3.png`,
  ]),
];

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

/** Zählt verschiedene Pixel zwischen zwei PNGs (nur zur Diagnose bei Abweichung). */
async function pixelUnterschied(a, b) {
  try {
    const { default: sharp } = await import("sharp");
    const ma = await sharp(a).metadata();
    const mb = await sharp(b).metadata();
    if (ma.width !== mb.width || ma.height !== mb.height) {
      return `Maße ${ma.width}×${ma.height} statt ${mb.width}×${mb.height}`;
    }
    const ra = await sharp(a).ensureAlpha().raw().toBuffer();
    const rb = await sharp(b).ensureAlpha().raw().toBuffer();
    if (ra.length !== rb.length) return "Rohdaten unterschiedlich lang";
    let pixel = 0;
    for (let i = 0; i < ra.length; i += 4) {
      if (ra[i] !== rb[i] || ra[i + 1] !== rb[i + 1] || ra[i + 2] !== rb[i + 2] || ra[i + 3] !== rb[i + 3]) pixel += 1;
    }
    const gesamt = ra.length / 4;
    return `${pixel} von ${gesamt} Pixeln anders (${((pixel / gesamt) * 100).toFixed(2)} %)`;
  } catch (error) {
    return `Pixelvergleich nicht möglich: ${String(error?.message ?? error).split("\n")[0]}`;
  }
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

const vorher = storeStand();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "hausboard-store-"));
const start = Date.now();
let generatorOut = "";
let generatorCode = 1;
try {
  console.log(`Erzeuge Store-Bilder in temporäres Verzeichnis (Quelle: ${QUELLE_REL}) …`);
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
  generatorCode = res.status ?? 1;
  generatorOut = `${res.stdout ?? ""}\n${res.stderr ?? ""}`;
  if (res.error) generatorOut += `\n${res.error.message ?? res.error}`;
  if (generatorCode !== 0) {
    const tail = generatorOut.trim().split("\n").slice(-12).join("\n");
    console.log("Generator-Ausgabe (letzte Zeilen):");
    for (const line of tail.split("\n")) console.log(`  ${line}`);
  }
  pruefe(
    "Generator erzeugt Bilder im temporären Verzeichnis",
    generatorCode === 0,
    generatorCode === 0 ? `${((Date.now() - start) / 1000).toFixed(1)} s` : `Exit ${generatorCode}`,
  );

  if (generatorCode === 0) {
    for (const rel of BILDER) {
      const soll = path.join(QUELLE, rel);
      const neu = path.join(tmp, rel);
      if (!fs.existsSync(neu)) {
        pruefe(`Bild ${rel}`, false, "Generator hat die Datei nicht erzeugt");
        abweichend.push({ rel, grund: "vom Generator nicht erzeugt" });
        continue;
      }
      const bufNeu = fs.readFileSync(neu);
      if (!fs.existsSync(soll)) {
        pruefe(`Bild ${rel}`, false, `fehlt in ${QUELLE_REL}/`);
        abweichend.push({ rel, grund: `fehlt in ${QUELLE_REL}/` });
        continue;
      }
      const bufSoll = fs.readFileSync(soll);
      const gleich = bufSoll.equals(bufNeu);
      if (gleich) {
        const g = pngGroesse(bufNeu);
        pruefe(`Bild ${rel}`, true, `${g ? `${g.width}×${g.height}, ` : ""}${bufNeu.length} Byte, sha256 ${sha256(bufNeu).slice(0, 12)}…`);
      } else {
        const grund = await pixelUnterschied(bufSoll, bufNeu);
        const gSoll = pngGroesse(bufSoll);
        const gNeu = pngGroesse(bufNeu);
        pruefe(
          `Bild ${rel}`,
          false,
          `weicht ab: ${bufSoll.length} → ${bufNeu.length} Byte` +
            (gSoll && gNeu ? `, ${gSoll.width}×${gSoll.height} → ${gNeu.width}×${gNeu.height}` : "") +
            `; ${grund}; sha256 ${sha256(bufSoll).slice(0, 12)}… → ${sha256(bufNeu).slice(0, 12)}…`,
        );
        abweichend.push({ rel, grund });
      }
    }
  }
} finally {
  try {
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch {
    // Aufräumen darf den Befund nicht verdecken.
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
if (abweichend.length > 0 || generatorCode !== 0 || geaendert.length > 0) {
  if (abweichend.length > 0) {
    console.log("Store-Bilder veraltet, neu erzeugen:");
    for (const a of abweichend) console.log(`  - store/${a.rel}: ${a.grund}`);
    console.log("Befehl: node scripts/w7-p1-generate.mjs");
  }
  console.log(`W9 P4 Store-Bilder: ${fehler} rot, ${ok} grün · ${dauer} s`);
  process.exit(1);
}
console.log(`W9 P4 Store-Bilder: ${ok}/${BILDER.length + 2} grün, 0 rot · ${dauer} s`);
