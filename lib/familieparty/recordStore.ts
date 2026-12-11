/**
 * Dauerhafte Bestwerte je Person und Minispiel. Ein Eintrag pro Paar; nur
 * ein besserer Wert überschreibt. Die Richtung kommt aus dem Katalog, nie
 * vom Client.
 */
import { prisma } from "@/lib/db";
import { familyMinigameMeta } from "./minigames/catalog";
import type { FamilyMinigameEvaluation, FamilyMinigameId } from "./minigames/types";

export interface StoredRecord {
  gameId: FamilyMinigameId;
  playerId: string;
  playerName: string;
  value: number;
  unit: string;
  better: "lower" | "higher";
  at: number;
}

export function isBetterRecord(
  candidate: number,
  current: number,
  better: "lower" | "higher",
): boolean {
  return better === "lower" ? candidate < current : candidate > current;
}

function toStored(row: {
  gameId: string;
  playerId: string;
  playerName: string;
  value: number;
  unit: string;
  better: string;
  at: Date;
}): StoredRecord {
  return {
    gameId: row.gameId as FamilyMinigameId,
    playerId: row.playerId,
    playerName: row.playerName,
    value: row.value,
    unit: row.unit,
    better: row.better === "lower" ? "lower" : "higher",
    at: row.at.getTime(),
  };
}

export async function readRecord(
  gameId: FamilyMinigameId,
  playerId: string,
): Promise<StoredRecord | null> {
  const row = await prisma.soloRecord.findUnique({
    where: { gameId_playerId: { gameId, playerId } },
  });
  return row ? toStored(row) : null;
}

export async function readRecordsForPlayer(
  playerId: string,
): Promise<Partial<Record<FamilyMinigameId, StoredRecord>>> {
  const rows = await prisma.soloRecord.findMany({ where: { playerId } });
  return Object.fromEntries(rows.map((row) => [row.gameId, toStored(row)]));
}

/** Familienbestwert je Spiel: die beste Zeile über alle Personen. */
export async function readFamilyRecords(): Promise<
  Partial<Record<FamilyMinigameId, StoredRecord>>
> {
  const rows = await prisma.soloRecord.findMany();
  const best = new Map<string, StoredRecord>();
  for (const row of rows) {
    const stored = toStored(row);
    const current = best.get(stored.gameId);
    if (!current || isBetterRecord(stored.value, current.value, stored.better)) {
      best.set(stored.gameId, stored);
    }
  }
  return Object.fromEntries(best);
}

export async function writeRecord(input: {
  gameId: FamilyMinigameId;
  playerId: string;
  playerName: string;
  value: number;
  unit: string;
  better: "lower" | "higher";
}): Promise<{ improved: boolean; row: StoredRecord | null }> {
  const current = await readRecord(input.gameId, input.playerId);
  if (current && !isBetterRecord(input.value, current.value, current.better)) {
    return { improved: false, row: current };
  }
  const row = await prisma.soloRecord.upsert({
    where: { gameId_playerId: { gameId: input.gameId, playerId: input.playerId } },
    create: {
      gameId: input.gameId,
      playerId: input.playerId,
      playerName: input.playerName,
      value: input.value,
      unit: input.unit,
      better: input.better,
    },
    update: {
      playerName: input.playerName,
      value: input.value,
      unit: input.unit,
      better: input.better,
      at: new Date(),
    },
  });
  return { improved: true, row: toStored(row) };
}

/**
 * Schreibt die Bestwerte einer Partie in dieselbe Ablage wie das Einzelspiel.
 * Die Prüfung „nur besser“ steckt in `writeRecord`.
 */
export async function persistPartyRecords(input: {
  gameId: FamilyMinigameId;
  evaluation: FamilyMinigameEvaluation;
  practice?: boolean;
}): Promise<void> {
  if (input.practice) return;
  const meta = familyMinigameMeta(input.gameId);
  if (!meta.metric.record || meta.form === "estimate" || !input.evaluation.coreValues) return;
  for (const row of input.evaluation.rows) {
    const core = input.evaluation.coreValues[row.playerId];
    if (!core || !row.valid || core.recordEligible === false) continue;
    await writeRecord({
      gameId: input.gameId,
      playerId: row.playerId,
      playerName: row.name,
      value: core.value,
      unit: meta.metric.unit,
      better: meta.metric.better,
    });
  }
}

export function formatStoredRecord(row: StoredRecord, personal = false): string {
  const value = Number.isInteger(row.value) ? row.value : Math.round(row.value * 10) / 10;
  const text = `${value} ${row.unit}`.trim();
  if (personal) return `Dein Bestwert: ${text}`;
  const date = new Date(row.at);
  const day = `${String(date.getUTCDate()).padStart(2, "0")}.${String(date.getUTCMonth() + 1).padStart(2, "0")}.`;
  return `Rekord: ${text} · ${row.playerName} (${day})`;
}

/** Nur für Tests und die Anzeige: die Richtung eines Spiels. */
export function recordDirection(gameId: FamilyMinigameId): "lower" | "higher" {
  return familyMinigameMeta(gameId).metric.better;
}
