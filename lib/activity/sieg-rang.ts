/**
 * Reihenfolge fürs Sieg-Brett: Der Sieger (wer das Ziel erreicht hat oder
 * als winnerPlayerId feststeht) steht oben, danach folgen die übrigen
 * Figuren nach Punkten absteigend. Bei gleichem Punktestand bleibt die
 * bisherige Reihenfolge erhalten (stabiler Sort). Ohne Sieger – etwa bei
 * „Partie beendet“ – gilt nur die Punkte-Reihenfolge.
 */
export function siegRangliste<T extends { id: string; punkte?: number | null }>(
  players: readonly T[],
  winnerId: string | null | undefined,
): T[] {
  const punkte = (player: T): number => player.punkte ?? 0;
  const sieger = winnerId ? players.find((player) => player.id === winnerId) : undefined;
  const rest = players
    .filter((player) => player.id !== sieger?.id)
    .sort((a, b) => punkte(b) - punkte(a));
  return sieger ? [sieger, ...rest] : rest;
}
