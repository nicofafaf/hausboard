/**
 * Einheitliche Auswertung für alle FamilieParty-Minispiele.
 *
 * Punktwerte: +8 / +5 / +3 / +2 Taler. Bei Gleichstand teilen sich die
 * betroffenen Plätze die Summe ihrer Ränge; Rest-Taler verfallen. Wer keine
 * gültige Eingabe hat, bekommt keinen Taler und zählt nicht als Gleichstand.
 */
import type {
  FamilyMinigameEvaluation,
  FamilyMinigamePlayer,
  FamilyMinigameRow,
} from "./types";

export const FAMILY_MINIGAME_AWARDS = [8, 5, 3, 2] as const;

export function scoreRows(
  rows: FamilyMinigameRow[],
  players: FamilyMinigamePlayer[],
): FamilyMinigameEvaluation {
  const byId = new Map(players.map((player) => [player.id, player]));
  const sorted = [...rows].sort((a, b) => {
    if (a.valid !== b.valid) return a.valid ? -1 : 1;
    if (a.score !== b.score) return b.score - a.score;
    return (byId.get(a.playerId)?.name ?? a.name).localeCompare(
      byId.get(b.playerId)?.name ?? b.name,
      "de",
    );
  });
  const valid = sorted.filter((row) => row.valid);
  const topScore = valid[0]?.score;
  const winnerIds =
    topScore === undefined
      ? []
      : valid.filter((row) => row.score === topScore).map((row) => row.playerId);
  const awards: Record<string, number> = {};
  let rank = 0;
  for (let index = 0; index < valid.length; ) {
    const score = valid[index].score;
    const group = valid.filter((row) => row.score === score);
    let pool = 0;
    for (let offset = 0; offset < group.length; offset += 1) {
      pool += FAMILY_MINIGAME_AWARDS[rank + offset] ?? 0;
    }
    const share = Math.floor(pool / group.length);
    for (const row of group) awards[row.playerId] = share;
    rank += group.length;
    index += group.length;
  }
  return {
    rows: sorted,
    ranking: valid.map((row) => row.playerId),
    awards,
    winnerIds,
    tiedTop: winnerIds.length > 1,
    solution: "",
  };
}
