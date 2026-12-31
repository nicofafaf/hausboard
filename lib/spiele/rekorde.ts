/**
 * Rekordbuch: dauerhafte Bestwerte je Person für FamilieParty und Activity.
 *
 * Ein Eintrag je Spiel, Kernwert und Person; nur ein besserer Wert
 * überschreibt und trägt ein neues Datum. Gäste kommen nie hinein. Die
 * FamilieParty-Werte kommen aus dem laufenden Rekordbuch der Partie
 * (`familyPartyRecordRows`), die Activity-Werte aus der Brettrunde.
 */
import { prisma } from "@/lib/db";
import { FAMILY_MINIGAME_META, familyMinigameMeta } from "@/lib/familieparty/minigames/catalog";
import type { FamilyMinigameId } from "@/lib/familieparty/minigames/types";
import { familyPartyRecordRows } from "@/lib/familieparty/records";
import { haushaltPerson, type ChronikEintrag } from "./chronik";

export type RekordSpiel = "familieparty" | "activity";

export interface RekordEingabe {
  game: RekordSpiel;
  metric: string;
  personId: string;
  personName: string;
  value: number;
  unit: string;
  better: "lower" | "higher";
  achievedAt: Date;
  ref: string | null;
}

export interface RekordZeile extends RekordEingabe {
  id: string;
}

export const ACTIVITY_REKORD_METRIC = "activity:brettrunde";

/** Höher oder niedriger ist besser – die Richtung kommt aus dem Katalog. */
export function istBesser(kandidat: number, aktuell: number, better: "lower" | "higher"): boolean {
  return better === "lower" ? kandidat < aktuell : kandidat > aktuell;
}

/** Lesbarer Name eines Kernwerts für das Rekordbuch. */
export function rekordMetricName(metric: string): string {
  if (metric === ACTIVITY_REKORD_METRIC) return "Activity · Brettrunde";
  if (metric.startsWith("familieparty:")) {
    const id = metric.slice("familieparty:".length) as FamilyMinigameId;
    const meta = FAMILY_MINIGAME_META[id];
    if (meta) return `FamilieParty · ${meta.metric.name}`;
  }
  return metric;
}

/** Wert mit Einheit, ganze Zahlen ohne Nachkommastelle. */
export function rekordWert(value: number, unit: string): string {
  const rounded = Number.isInteger(value) ? value : Math.round(value * 10) / 10;
  return unit ? `${rounded} ${unit}` : String(rounded);
}

/**
 * Bestwerte einer FamilieParty aus dem Partie-Rekordbuch. Nur
 * Haushaltspersonen; je Person und Kernwert zählt der beste Wert der Partie.
 */
export function rekordeAusFamilieParty(partyId: string, ref: string | null = null): RekordEingabe[] {
  const out = new Map<string, RekordEingabe>();
  for (const row of familyPartyRecordRows()) {
    if (row.partyId !== partyId) continue;
    const personId = haushaltPerson(row.playerId);
    if (!personId) continue;
    const meta = familyMinigameMeta(row.gameId);
    const better = meta.metric.better;
    const eingabe: RekordEingabe = {
      game: "familieparty",
      metric: `familieparty:${row.gameId}`,
      personId,
      personName: row.playerName,
      value: row.value,
      unit: row.unit,
      better,
      achievedAt: new Date(row.at),
      ref,
    };
    const key = `${eingabe.metric}:${personId}`;
    const current = out.get(key);
    if (!current || istBesser(eingabe.value, current.value, better)) out.set(key, eingabe);
  }
  return [...out.values()];
}

/** Activity-Bestwerte aus der Chronik: beste Brettrunde je Person. */
export function rekordeAusActivity(eintrag: ChronikEintrag): RekordEingabe[] {
  if (eintrag.game !== "activity") return [];
  return eintrag.participants.flatMap((person) => {
    // Teamrunden tragen den Teamwert und die Rolle; kein Personenbestwert.
    if (person.rolle !== null) return [];
    const value = person.score ?? 0;
    if (value <= 0) return [];
    return [
      {
        game: "activity" as const,
        metric: ACTIVITY_REKORD_METRIC,
        personId: person.personId,
        personName: person.name,
        value,
        unit: "Punkte",
        better: "higher" as const,
        achievedAt: eintrag.playedAt,
        ref: eintrag.ref,
      },
    ];
  });
}

/** Schreibt einen Bestwert, wenn er besser als der bisherige ist. */
export async function recordEingabe(eingabe: RekordEingabe): Promise<{ improved: boolean }> {
  const key = { game: eingabe.game, metric: eingabe.metric, personId: eingabe.personId };
  const current = await prisma.gameRecord.findUnique({ where: { game_metric_personId: key } });
  const better: "lower" | "higher" = current?.better === "lower" ? "lower" : eingabe.better;
  if (current && !istBesser(eingabe.value, current.value, better)) {
    return { improved: false };
  }
  await prisma.gameRecord.upsert({
    where: { game_metric_personId: key },
    create: {
      ...key,
      personName: eingabe.personName,
      value: eingabe.value,
      unit: eingabe.unit,
      better: eingabe.better,
      achievedAt: eingabe.achievedAt,
      ref: eingabe.ref,
    },
    update: {
      personName: eingabe.personName,
      value: eingabe.value,
      unit: eingabe.unit,
      better: eingabe.better,
      achievedAt: eingabe.achievedAt,
      ref: eingabe.ref,
    },
  });
  return { improved: true };
}

/** Übergibt die Rekorde einer beendeten Partie; ein Fehler bricht den Aufrufer nie ab. */
export async function settleRekorde(eintrag: ChronikEintrag | null): Promise<void> {
  if (!eintrag) return;
  let eingaben: RekordEingabe[];
  if (eintrag.game === "familieparty") {
    const partyId = eintrag.ref.startsWith("familieparty:")
      ? eintrag.ref.slice("familieparty:".length)
      : eintrag.ref;
    eingaben = rekordeAusFamilieParty(partyId, eintrag.ref);
  } else if (eintrag.game === "activity") {
    eingaben = rekordeAusActivity(eintrag);
  } else {
    return;
  }
  for (const eingabe of eingaben) {
    try {
      await recordEingabe(eingabe);
    } catch (error) {
      console.error("Rekordbuch: Eintrag nicht gespeichert.", eingabe.metric, eingabe.personId, error);
    }
  }
}

export interface RekordbuchZeile {
  id: string;
  game: RekordSpiel;
  metric: string;
  metricName: string;
  personId: string;
  personName: string;
  value: number;
  unit: string;
  better: "lower" | "higher";
  achievedAt: Date;
}

/** Alle Bestwerte für das Rekordbuch, je Kernwert und Person sortiert. */
export async function ladeRekordbuch(): Promise<RekordbuchZeile[]> {
  const rows = await prisma.gameRecord.findMany();
  return rows
    .filter((row): row is typeof row & { game: RekordSpiel } => row.game === "familieparty" || row.game === "activity")
    .map((row) => ({
      id: row.id,
      game: row.game,
      metric: row.metric,
      metricName: rekordMetricName(row.metric),
      personId: row.personId,
      personName: row.personName,
      value: row.value,
      unit: row.unit,
      better: row.better === "lower" ? ("lower" as const) : ("higher" as const),
      achievedAt: row.achievedAt,
    }))
    .sort((a, b) => {
      const byMetric = a.metricName.localeCompare(b.metricName, "de");
      if (byMetric !== 0) return byMetric;
      const byValue = a.better === "lower" ? a.value - b.value : b.value - a.value;
      if (byValue !== 0) return byValue;
      return a.personName.localeCompare(b.personName, "de");
    });
}
