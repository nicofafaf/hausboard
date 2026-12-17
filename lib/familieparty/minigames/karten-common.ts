/**
 * Gemeinsame Bausteine der sechs Katalogkarten aus Etappe 1.
 *
 * Die Karten teilen sich dieselbe Bauart wie `games.ts` und `flagship.ts`:
 * ein Modul kennt nur seinen Zustand und liefert getrennte TV- und
 * Handy-Sichten. Was alle sechs brauchen – Kopie, Zufallszugriff und die
 * beiden Grundsichten –, steht hier einmal statt sechsmal.
 */
import type {
  FamilyMinigameContext,
  FamilyMinigameEvaluation,
  FamilyMinigameId,
  FamilyMinigameOption,
  FamilyMinigamePhase,
  FamilyMinigamePhoneTask,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
  FamilyMinigameTvCell,
  FamilyMinigameTvImage,
  FamilyMinigameTvPlayer,
  FamilyMinigameTvView,
} from "./types";
import { scoreFlagship } from "./flagship";
import { scoreRows } from "./scoring";

export function copy<T>(value: T): T {
  return structuredClone(value);
}

/** Ganzzahliger Zugriff, der auch bei `random() === 1` im Feld bleibt. */
export function pickOne<T>(items: readonly T[], random: () => number): T {
  return items[Math.min(items.length - 1, Math.max(0, Math.floor(random() * items.length)))];
}

export function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const values = [...items];
  for (let index = values.length - 1; index > 0; index -= 1) {
    // Bei `random() === 1` bleibt der Tausch im Feld.
    const swap = Math.min(index, Math.floor(random() * (index + 1)));
    [values[index], values[swap]] = [values[swap], values[index]];
  }
  return values;
}

export function cardTv(
  gameId: FamilyMinigameId,
  phase: FamilyMinigamePhase,
  headline: string,
  instruction: string,
  detail: string | null,
  cells: FamilyMinigameTvCell[],
  columns: number,
  players: FamilyMinigameTvPlayer[],
): FamilyMinigameTvView {
  return {
    gameId,
    phase,
    kicker: "FamilieParty · Minispiel",
    headline,
    instruction,
    detail,
    cells,
    columns,
    players,
    footer: null,
    solution: null,
  };
}

export function cardPhone(
  gameId: FamilyMinigameId,
  phase: FamilyMinigamePhase,
  title: string,
  instruction: string,
  mode: FamilyMinigamePhoneTask["mode"],
  options: Partial<FamilyMinigamePhoneTask> = {},
): FamilyMinigamePhoneTask {
  return {
    gameId,
    phase,
    title,
    instruction,
    detail: null,
    mode,
    disabled: phase !== "task",
    submitted: false,
    status: phase === "countdown" ? "Gleich geht es los." : "",
    ...options,
  };
}

/**
 * Teamspiele: Mode und Teamzuordnung gehören in den Zustand, damit die
 * Wertung auch nach dem Start noch weiß, wer mit wem spielt.
 */
export interface TeamSetup {
  mode: FamilyMinigameContext["mode"];
  teams: Record<string, string>;
}

export function teamSetup(context: FamilyMinigameContext): TeamSetup {
  return { mode: context.mode, teams: context.teams };
}

/**
 * Wertung je Modus: frei 8/5/3/2, Team 5/2 pro Person, Duell 8/2.
 * Duelle laufen deshalb ebenfalls über `scoreFlagship` – sonst bekäme der
 * Verlierer keinen Taler und die Duellregel wäre nicht die bestehende.
 */
export function scoreCard(
  rows: FamilyMinigameRow[],
  players: FamilyMinigamePlayer[],
  mode: FamilyMinigameContext["mode"],
  teams: Record<string, string>,
): FamilyMinigameEvaluation {
  return mode === "ffa" ? scoreRows(rows, players) : scoreFlagship(rows, players, mode, teams);
}

/**
 * Mitglieder eines Teams in fester Reihenfolge – allein aus der Zuordnung,
 * damit auch `input` ohne Spielerliste auskommt. Ohne Team bleibt die Person allein.
 */
export function teamMembersOf(teams: Record<string, string>, playerId: string): string[] {
  const team = teams[playerId];
  if (team === undefined) return [playerId];
  const members = Object.keys(teams)
    .filter((id) => teams[id] === team)
    .sort();
  return members.length > 0 ? members : [playerId];
}

export type TeamRole = "a" | "b" | "solo";

/**
 * Asymmetrische Karten: Die erste Person im Team sieht die eine Hälfte, die
 * zweite die andere. Ohne zweites Handy macht dieselbe Person beides.
 */
export function teamRoleOf(
  teams: Record<string, string>,
  playerId: string,
): { role: TeamRole; members: string[] } {
  const members = teamMembersOf(teams, playerId);
  if (members.length < 2) return { role: "solo", members };
  return { role: members[0] === playerId ? "a" : "b", members };
}

/**
 * Eigenes Kartenmotiv für die TV-Bühne (Welle J). Die Dateien liegen lokal
 * unter public/assets/icons/karten und sind eigene, lizenzfreie Vektorgrafiken.
 */
export function kartenMotiv(nummer: number, alt: string): FamilyMinigameTvImage {
  const datei = `karte-${String(nummer).padStart(2, "0")}.svg`;
  return {
    src: `/assets/icons/karten/${datei}`,
    alt,
    credit: `Eigenes Motiv · FamilieParty Karte ${String(nummer).padStart(2, "0")}`,
    motif: true,
  };
}

/** Beschriftetes Raster für Karten, die Felder nummerieren (A1 … E4). */
export function fieldLabels(columns: number, rows: number): FamilyMinigameOption[] {
  const labels: FamilyMinigameOption[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      labels.push({
        id: String(row * columns + column),
        label: `${String.fromCharCode(65 + row)}${column + 1}`,
      });
    }
  }
  return labels;
}
