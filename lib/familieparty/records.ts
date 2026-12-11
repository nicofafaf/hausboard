/**
 * Kleines Rekordbuch: ein Kernwert pro Person und Spiel, nie ein
 * zusammengesetzter Score. Übungen und Schätzspiele schreiben nichts.
 *
 * Die Räume dieses Projekts leben im Speicher; das Buch tut es bewusst auch.
 * Es liegt auf globalThis, damit es einen Hot-Reload übersteht. Für einen
 * Neustart des Prozesses braucht es die spätere Datenbankablage.
 */
import { familyMinigameMeta } from "./minigames/catalog";
import type {
  FamilyMinigameEvaluation,
  FamilyMinigameId,
} from "./minigames/types";

export interface FamilyPartyRecordRow {
  gameId: FamilyMinigameId;
  playerId: string;
  playerName: string;
  value: number;
  unit: string;
  at: number;
  partyId: string;
}

interface RecordBook {
  rows: FamilyPartyRecordRow[];
}

const globalForRecords = globalThis as unknown as { hbFamilyPartyRecords?: RecordBook };
const book = (globalForRecords.hbFamilyPartyRecords ??= { rows: [] });

export function resetFamilyPartyRecords(): void {
  book.rows = [];
}

export function familyPartyRecordRows(): FamilyPartyRecordRow[] {
  return book.rows.map((row) => ({ ...row }));
}

function isBetter(
  candidate: number,
  current: number,
  better: "lower" | "higher",
): boolean {
  return better === "lower" ? candidate < current : candidate > current;
}

/** Liest den Bestwert einer Person; bei Gleichstand bleiben mehrere Zeilen. */
export function personalBest(
  gameId: FamilyMinigameId,
  playerId: string,
): FamilyPartyRecordRow | null {
  return (
    book.rows
      .filter((row) => row.gameId === gameId && row.playerId === playerId)
      .sort((a, b) => {
        const meta = familyMinigameMeta(gameId);
        return meta.metric.better === "lower" ? a.value - b.value : b.value - a.value;
      })[0] ?? null
  );
}

/** Familienrekord: alle Gleichstände bleiben erhalten. */
export function familyRecord(gameId: FamilyMinigameId): FamilyPartyRecordRow[] {
  const rows = book.rows.filter((row) => row.gameId === gameId);
  if (rows.length === 0) return [];
  const meta = familyMinigameMeta(gameId);
  const best = meta.metric.better === "lower"
    ? Math.min(...rows.map((row) => row.value))
    : Math.max(...rows.map((row) => row.value));
  return rows
    .filter((row) => row.value === best)
    .sort((a, b) => a.at - b.at || a.playerName.localeCompare(b.playerName, "de"));
}

export function formatRecordDay(at: number): string {
  const date = new Date(at);
  return `${String(date.getUTCDate()).padStart(2, "0")}.${String(date.getUTCMonth() + 1).padStart(2, "0")}.`;
}

export function formatRecordValue(value: number, unit: string): string {
  const rounded = Number.isInteger(value) ? value : Math.round(value * 10) / 10;
  return unit ? `${rounded} ${unit}` : String(rounded);
}

export function formatFamilyRecord(gameId: FamilyMinigameId): string | null {
  const rows = familyRecord(gameId);
  if (rows.length === 0) return null;
  const meta = familyMinigameMeta(gameId);
  const names = rows.map((row) => row.playerName).join(" & ");
  return `Rekord: ${formatRecordValue(rows[0].value, meta.metric.unit)} · ${names} (${formatRecordDay(rows[0].at)})`;
}

export interface RecordWriteResult {
  newRecordIds: string[];
  line: string | null;
  rows: FamilyPartyRecordRow[];
}

export interface FamilyPartyRecordInput {
  gameId: FamilyMinigameId;
  partyId: string;
  at: number;
  evaluation: FamilyMinigameEvaluation;
  practice?: boolean;
}

type FamilyPartyRecordSink = (input: FamilyPartyRecordInput) => void;

let recordSink: FamilyPartyRecordSink | null = null;

/** Der Server hängt hier die dauerhafte Ablage ein; Tests bleiben ohne DB. */
export function setFamilyPartyRecordSink(sink: FamilyPartyRecordSink | null): void {
  recordSink = sink;
}

/**
 * Schreibt nur echte Partien. Der Aufrufer darf diese Funktion niemals aus
 * einer Übung heraus aufrufen; zusätzlich schützt `form === "estimate"`.
 */
export function writeFamilyPartyRecords(input: FamilyPartyRecordInput): RecordWriteResult {
  const { gameId, partyId, at, evaluation, practice = false } = input;
  if (practice) {
    return { newRecordIds: [], line: formatFamilyRecord(gameId), rows: familyPartyRecordRows() };
  }
  const meta = familyMinigameMeta(gameId);
  if (!meta.metric.record || meta.form === "estimate" || !evaluation.coreValues) {
    return { newRecordIds: [], line: null, rows: familyPartyRecordRows() };
  }

  const newRecordIds: string[] = [];
  for (const row of evaluation.rows) {
    const core = evaluation.coreValues[row.playerId];
    if (!core || !row.valid || core.recordEligible === false) continue;
    const current = personalBest(gameId, row.playerId);
    if (!current || isBetter(core.value, current.value, meta.metric.better)) {
      book.rows.push({
        gameId,
        playerId: row.playerId,
        playerName: row.name,
        value: core.value,
        unit: meta.metric.unit,
        at,
        partyId,
      });
      newRecordIds.push(row.playerId);
    }
  }
  recordSink?.(input);
  return {
    newRecordIds,
    line: formatFamilyRecord(gameId),
    rows: familyPartyRecordRows(),
  };
}

/** 1–2 Karten für die Siegerehrung: die besten Rekorde dieser Partie. */
export function eveningRecords(partyId: string): { gameId: FamilyMinigameId; line: string }[] {
  const games = [...new Set(book.rows.filter((row) => row.partyId === partyId).map((row) => row.gameId))];
  return games
    .map((gameId) => ({ gameId, line: formatFamilyRecord(gameId) }))
    .filter((entry): entry is { gameId: FamilyMinigameId; line: string } => Boolean(entry.line))
    .slice(0, 2);
}

export function gameRecordSummary(gameId: FamilyMinigameId, playerId?: string | null): {
  family: string | null;
  personal: string | null;
} {
  const family = formatFamilyRecord(gameId);
  const own = playerId ? personalBest(gameId, playerId) : null;
  const meta = familyMinigameMeta(gameId);
  return {
    family,
    personal: own ? `Dein Bestwert: ${formatRecordValue(own.value, meta.metric.unit)}` : null,
  };
}
