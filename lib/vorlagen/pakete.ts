/**
 * W5 P13: Fertige Aufgaben-Pakete (Bad, Küche, Müll, Wäsche, Garten) zum
 * Einfügen mit einem Tipp. Reine Daten und Regeln – ohne Datenbank, damit
 * Vorschau und Prüfungen dieselben Werte lesen.
 */
import type { RhythmSpec } from "@/lib/rhythm";

export type PaketKey = "bad" | "kueche" | "muell" | "waesche" | "garten";

export interface PaketAufgabe {
  /** Eindeutiger Aufgabenschlüssel: paket.<room>.<slug>. */
  key: string;
  title: string;
  areaId: string;
  points: number;
  minutes: number;
  rhythm: RhythmSpec;
  photo: boolean;
}

export interface AufgabenPaket {
  key: PaketKey;
  titel: string;
  bereich: string;
  aufgaben: readonly PaketAufgabe[];
}

const daily: RhythmSpec = { type: "daily" };
const weekly: RhythmSpec = { type: "weekly" };
const twoWeeks: RhythmSpec = { type: "every_2_weeks" };
const monthly: RhythmSpec = { type: "every_4_weeks" };

function aufgabe(
  room: PaketKey,
  slug: string,
  title: string,
  areaId: string,
  points: number,
  minutes: number,
  rhythm: RhythmSpec,
  photo = false,
): PaketAufgabe {
  return { key: `paket.${room}.${slug}`, title, areaId, points, minutes, rhythm, photo };
}

export const AUFGABEN_PAKETE: readonly AufgabenPaket[] = [
  {
    key: "bad",
    titel: "Bad",
    bereich: "Bad UG",
    aufgaben: [
      aufgabe("bad", "waschbecken", "Waschbecken und Spiegel", "bad_ug", 5, 5, daily),
      aufgabe("bad", "toilette", "Toilette putzen", "bad_ug", 10, 10, weekly),
      aufgabe("bad", "dusche", "Dusche entkalken", "bad_ug", 15, 15, weekly),
      aufgabe("bad", "boden", "Bad wischen", "bad_ug", 20, 15, twoWeeks, true),
    ],
  },
  {
    key: "kueche",
    titel: "Küche",
    bereich: "Küche",
    aufgaben: [
      aufgabe("kueche", "arbeitsflaechen", "Arbeitsflächen abwischen", "kueche", 5, 5, daily),
      aufgabe("kueche", "spuele", "Spüle sauber hinterlassen", "kueche", 5, 5, daily),
      aufgabe("kueche", "boden", "Küchenboden wischen", "kueche", 15, 15, weekly),
      aufgabe("kueche", "kuehlschrank", "Kühlschrank ausräumen", "kueche", 20, 20, monthly, true),
      aufgabe("kueche", "backofen", "Backofen reinigen", "kueche", 25, 30, monthly, true),
    ],
  },
  {
    key: "muell",
    titel: "Müll",
    bereich: "Flur",
    aufgaben: [
      aufgabe("muell", "rausbringen", "Müll rausbringen", "flur", 5, 5, daily),
      aufgabe("muell", "tonne", "Tonnen an die Straße stellen", "flur", 10, 10, weekly),
      aufgabe("muell", "sammeln", "Papier und Gelbe Tonne sammeln", "flur", 10, 10, weekly),
      aufgabe("muell", "beutel", "Gelbe Säcke besorgen", "flur", 10, 10, monthly),
    ],
  },
  {
    key: "waesche",
    titel: "Wäsche",
    bereich: "Waschküche",
    aufgaben: [
      aufgabe("waesche", "waschen", "Wäsche waschen", "waschkueche", 10, 10, weekly),
      aufgabe("waesche", "aufhaengen", "Wäsche aufhängen", "waschkueche", 10, 10, weekly),
      aufgabe("waesche", "falten", "Wäsche zusammenlegen", "waschkueche", 15, 15, weekly),
      aufgabe("waesche", "handtuecher", "Handtücher wechseln", "waschkueche", 10, 10, weekly),
      aufgabe("waesche", "schrank", "Kleiderschrank sortieren", "waschkueche", 20, 20, twoWeeks, true),
    ],
  },
  {
    key: "garten",
    titel: "Garten",
    bereich: "Terrasse und Garten",
    aufgaben: [
      aufgabe("garten", "giessen", "Pflanzen gießen", "garten", 5, 5, daily),
      aufgabe("garten", "fegen", "Terrasse fegen", "garten", 10, 10, weekly),
      aufgabe("garten", "rasen", "Rasen mähen", "garten", 25, 30, monthly, true),
      aufgabe("garten", "hecke", "Hecke schneiden", "garten", 25, 30, monthly, true),
    ],
  },
];

/** Einstellungsschlüssel für den eingespielten Paketstand. */
export const PAKET_STATUS_KEY = "vorlagen:pakete";

export interface PaketStand {
  /** Paketschlüssel → eingefügte Aufgabenschlüssel. */
  pakete: Record<string, string[]>;
  updatedAt: string;
}

export const PAKET_STAND_LEER: PaketStand = { pakete: {}, updatedAt: "" };

/** Kaputtes JSON fällt still auf den leeren Stand zurück. */
export function parsePaketStand(raw: string | null | undefined): PaketStand {
  if (!raw) return { pakete: {}, updatedAt: "" };
  try {
    const data = JSON.parse(raw) as { pakete?: unknown; updatedAt?: unknown };
    const pakete: Record<string, string[]> = {};
    if (data && typeof data === "object" && data.pakete && typeof data.pakete === "object") {
      for (const [key, value] of Object.entries(data.pakete as Record<string, unknown>)) {
        if (Array.isArray(value)) {
          pakete[key] = value.filter((entry): entry is string => typeof entry === "string");
        }
      }
    }
    return { pakete, updatedAt: typeof data?.updatedAt === "string" ? data.updatedAt : "" };
  } catch {
    return { pakete: {}, updatedAt: "" };
  }
}

export function findePaket(key: string): AufgabenPaket | null {
  return AUFGABEN_PAKETE.find((paket) => paket.key === key) ?? null;
}

/** Feste Aufgabenkennung für den Import: doppeltes Einfügen legt nichts neu an. */
export function schluesselFuerImport(paketKey: string, taskKey: string): string {
  return `vorlage:${paketKey}:${taskKey}`;
}

/** Aufgaben, die weder im Paketstand noch unter den vorhandenen Kennungen stehen. */
export function fehlendeAufgaben(
  paket: AufgabenPaket,
  vorhandeneSchluessel: readonly string[],
  vorhandeneTitel: readonly string[] = [],
): PaketAufgabe[] {
  const schluessel = new Set(vorhandeneSchluessel);
  const titel = new Set(vorhandeneTitel.map((entry) => entry.trim().toLowerCase()));
  return paket.aufgaben.filter(
    (task) =>
      !schluessel.has(schluesselFuerImport(paket.key, task.key)) &&
      !schluessel.has(task.key) &&
      !titel.has(`${task.title.trim().toLowerCase()}|${task.areaId}`),
  );
}

/** Nächste freie Sortiernummer ab 600 (die Katalog-Vorlagen liegen darunter). */
export function naechsteFrei(belegt: readonly number[]): number {
  const used = new Set(belegt);
  let next = 600;
  while (used.has(next)) next += 1;
  return next;
}

/** Ruhige Vorschauzeile je Aufgabe: Titel, Punkte, Takt. */
export function paketVorschau(paket: AufgabenPaket): Array<{ key: string; title: string; punkte: string; meta: string }> {
  return paket.aufgaben.map((task) => ({
    key: task.key,
    title: task.title,
    punkte: `${task.points} Punkte`,
    meta: `${Math.round(task.minutes)} Min${task.photo ? " · Foto" : ""}`,
  }));
}

/** Anzahl je Paket aus dem Stand für die Kacheln. */
export function paketAnzahl(paket: AufgabenPaket, stand: PaketStand): number {
  const eingefuegt = stand.pakete[paket.key] ?? [];
  return paket.aufgaben.filter((task) => eingefuegt.includes(schluesselFuerImport(paket.key, task.key))).length;
}
