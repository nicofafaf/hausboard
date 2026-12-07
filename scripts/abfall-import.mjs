#!/usr/bin/env node
/**
 * Abfuhrtermine aus einer JSON-Datei in den HausBoard-Müllplan übernehmen.
 *
 *   npm run abfall:import -- [--datei data/abfall-neckarsulm.json]
 *
 * Die Datei kommt entweder von Hand oder von `scripts/abfall-holen.mjs`.
 * Geschrieben wird in das bestehende Modell `WasteSchedule`: pro Müllart eine
 * Zeile, die echten Termine stehen als JSON in `termsJson`:
 *
 *   [{"date": "2027-01-14", "active": true}, ...]
 *
 * Der Import ist idempotent. Ein Termin, der aus der Quelle verschwindet, wird
 * nur als inaktiv markiert – die Historie bleibt stehen und ältere Zusagen
 * (WasteConfirmation) verlieren nicht ihren Bezug.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PrismaClient } from "@prisma/client";

/** Müllart der Quelle → interner Schlüssel aus lib/waste.ts. */
const ART_KIND = {
  Bioabfall: "bio",
  Restabfall: "rest",
  "Gelbe Tonne": "gelb",
  Papiertonne: "papier",
  Schadstoffe: "schadstoff",
};

const QUELLE = "Abfallwirtschaft Landkreis Heilbronn (abfall.io)";
const DEFAULT_DATEI = join("data", "abfall-neckarsulm.json");

/** Unbekannte Schreibweise? `null` heißt: Art wird übersprungen. */
export function kindForArt(art) {
  const key = String(art ?? "").trim();
  return ART_KIND[key] ?? null;
}

/** Alle Arten, die die Quelle liefert (für Meldungen und Tests). */
export function knownArts() {
  return Object.keys(ART_KIND);
}

function isDayKey(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Quelldatei → pro Müllart eine aufsteigende, eindeutige Datumsliste.
 * Doppelte Termine (gleiches Datum, gleiche Art) fallen zusammen.
 */
export function normalizeTerms(termine) {
  const byKind = new Map();
  const unbekannt = new Set();

  for (const entry of termine ?? []) {
    const date = String(entry?.datum ?? "").slice(0, 10);
    if (!isDayKey(date)) continue;

    const kind = kindForArt(entry?.art);
    if (!kind) {
      unbekannt.add(String(entry?.art ?? "").trim() || "ohne Art");
      continue;
    }

    const dates = byKind.get(kind) ?? new Set();
    dates.add(date);
    byKind.set(kind, dates);
  }

  const sorted = new Map();
  for (const [kind, dates] of byKind) {
    sorted.set(kind, [...dates].sort((a, b) => a.localeCompare(b)));
  }
  return { byKind: sorted, unbekannt: [...unbekannt].sort((a, b) => a.localeCompare(b)) };
}

/**
 * Bestehende Terminliste mit neuen Daten zusammenführen.
 *
 * - neues Datum → einfügen, zählt als "neu"
 * - vorhandenes inaktives Datum taucht wieder auf → aktivieren, "aktualisiert"
 * - aktives Datum fehlt in den neuen Daten → inaktiv markieren, "inaktiv"
 * - alles andere bleibt unangetastet und zählt nicht
 */
export function mergeTerms(existing = [], incoming = []) {
  const known = new Map();
  for (const entry of existing ?? []) {
    if (!entry || !isDayKey(entry.date)) continue;
    known.set(entry.date, entry.active !== false);
  }

  const next = new Map(known);
  const fresh = new Set((incoming ?? []).filter(isDayKey));

  let neu = 0;
  let aktualisiert = 0;
  let inaktiv = 0;

  for (const date of fresh) {
    const wasActive = known.get(date);
    if (wasActive === undefined) {
      next.set(date, true);
      neu += 1;
    } else if (wasActive === false) {
      next.set(date, true);
      aktualisiert += 1;
    }
  }

  for (const [date, active] of known) {
    if (active && !fresh.has(date)) {
      next.set(date, false);
      inaktiv += 1;
    }
  }

  const terms = [...next.entries()]
    .map(([date, active]) => ({ date, active }))
    .sort((a, b) => a.date.localeCompare(b.date));

  return { terms, neu, aktualisiert, inaktiv };
}

/** Frühestes noch aktives Datum – oder `null`, wenn keins übrig ist. */
export function firstActiveDate(terms) {
  const active = (terms ?? []).filter((entry) => entry && entry.active !== false && isDayKey(entry.date));
  if (active.length === 0) return null;
  return active.map((entry) => entry.date).sort((a, b) => a.localeCompare(b))[0];
}

export function parseArgs(argv) {
  const args = { datei: DEFAULT_DATEI, help: false };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--help" || arg === "-h" || arg === "help") {
      args.help = true;
      continue;
    }
    if (arg === "--datei" || arg === "-d") {
      const value = argv[index + 1];
      if (!value || value.startsWith("-")) {
        throw new Error("Nach --datei fehlt ein Pfad, z. B. --datei data/abfall-neckarsulm.json.");
      }
      args.datei = value;
      index += 1;
      continue;
    }
    if (arg.startsWith("--datei=")) {
      const value = arg.slice("--datei=".length);
      if (!value) throw new Error("Nach --datei= fehlt ein Pfad.");
      args.datei = value;
      continue;
    }

    throw new Error(`Unbekannte Angabe „${arg}“. Hilfe: npm run abfall:import -- --help`);
  }

  return args;
}

function usage() {
  console.log(
    [
      "",
      "HausBoard · Abfuhrtermine importieren",
      "",
      "  npm run abfall:import                      data/abfall-neckarsulm.json einlesen",
      "  npm run abfall:import -- --datei <pfad>    eine andere Datei einlesen",
      "",
      "Der Import ist wiederholbar: bekannte Termine bleiben, entfallene werden",
      "nur als inaktiv markiert.",
      "",
    ].join("\n"),
  );
}

function printReport(rows, unbekannt, gesamt) {
  console.log("");
  console.log("HausBoard · Abfalltermine importiert");
  console.log("");
  for (const row of rows) {
    const parts = [`${row.neu} neu`, `${row.aktualisiert} aktualisiert`, `${row.inaktiv} inaktiv`];
    console.log(`  ${row.label}: ${parts.join(", ")}`);
  }
  if (unbekannt.length > 0) {
    console.log("");
    console.log(`  Übersprungen (unbekannte Art): ${unbekannt.join(", ")}`);
  }
  console.log("");
  console.log(
    `Gesamt: ${gesamt.neu} neu, ${gesamt.aktualisiert} aktualisiert, ${gesamt.inaktiv} inaktiv` +
      ` · ${gesamt.aktiv} aktive Termine`,
  );
  console.log("");
}

const LABELS = {
  bio: "Bioabfall",
  rest: "Restabfall",
  gelb: "Gelbe Tonne",
  papier: "Papiertonne",
  schadstoff: "Schadstoffe",
};

export async function run(argv, env = process.env) {
  const args = parseArgs(argv);
  if (args.help) {
    usage();
    return 0;
  }
  const databaseUrl = String(env.DATABASE_URL ?? "").trim();
  if (!/^postgres(ql)?:\/\//.test(databaseUrl)) {
    console.error(
      "DATABASE_URL fehlt oder ist unvollständig. In der App-Umgebung ausführen, z. B. docker compose exec app node scripts/abfall-import.mjs",
    );
    return 1;
  }

  let datei;
  try {
    datei = JSON.parse(await readFile(args.datei, "utf8"));
  } catch (error) {
    console.error(`Datei nicht lesbar (${args.datei}): ${error instanceof Error ? error.message : error}`);
    return 1;
  }

  const { byKind, unbekannt } = normalizeTerms(datei?.termine);
  if (byKind.size === 0) {
    console.error(`Keine bekannten Termine in ${args.datei} gefunden.`);
    return 1;
  }

  const prisma = new PrismaClient();
  const rows = [];
  const gesamt = { neu: 0, aktualisiert: 0, inaktiv: 0, aktiv: 0 };

  try {
    for (const kind of [...byKind.keys()].sort((a, b) => a.localeCompare(b))) {
      const dates = byKind.get(kind);
      const existing = await prisma.wasteSchedule.findUnique({ where: { kind } });

      let previous = [];
      if (existing?.termsJson) {
        try {
          const parsed = JSON.parse(existing.termsJson);
          if (Array.isArray(parsed)) previous = parsed;
        } catch {
          // Kaputter JSON-Stand: lieber neu aufbauen als abbrechen.
          previous = [];
        }
      }

      const merged = mergeTerms(previous, dates);
      const startOn = firstActiveDate(merged.terms);

      if (existing) {
        const update = {
          source: "API",
          termsJson: JSON.stringify(merged.terms),
        };
        // Nur die Anzeige-Grundlage nachziehen; ein von Hand gesetzter Start
        // bleibt stehen, solange die Zeile nicht selbst aus der Quelle kommt.
        if (startOn && (existing.source === "API" || !existing.startOn)) {
          update.startOn = startOn;
        }
        await prisma.wasteSchedule.update({ where: { kind }, data: update });
      } else {
        await prisma.wasteSchedule.create({
          data: {
            kind,
            rhythm: "once",
            startOn: startOn ?? dates[0],
            note: QUELLE,
            source: "API",
            termsJson: JSON.stringify(merged.terms),
          },
        });
      }

      rows.push({ label: LABELS[kind] ?? kind, ...merged });
      gesamt.neu += merged.neu;
      gesamt.aktualisiert += merged.aktualisiert;
      gesamt.inaktiv += merged.inaktiv;
      gesamt.aktiv += merged.terms.filter((entry) => entry.active).length;
    }
  } catch (error) {
    console.error(`Import fehlgeschlagen: ${error instanceof Error ? error.message : String(error)}`);
    return 1;
  } finally {
    await prisma.$disconnect();
  }

  printReport(rows, unbekannt, gesamt);
  return 0;
}

const calledDirectly =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (calledDirectly) {
  run(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
