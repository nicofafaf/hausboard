import { STAGE_BY_ID, STAGE_ORDER, type StageId } from "./stages";

/** Eine Duellkarte, so wie sie vor dem Vergleich festgehalten wird. */
export interface DuelCard {
  recipeId: string;
  name: string;
  stage: StageId;
  timeMinutes: number | null;
}

export type DuelOutcome = "a" | "b" | "tie";

/**
 * Höhere Stufe gewinnt. Bei gleicher Stufe gewinnt die kürzere Kochzeit.
 * Fehlt eine Zeit, gilt sie als nicht kürzer. Ist beides gleich, bleibt es
 * ein Gleichstand.
 */
export function compareDuelCards(a: DuelCard, b: DuelCard): DuelOutcome {
  const rankA = STAGE_BY_ID[a.stage].order;
  const rankB = STAGE_BY_ID[b.stage].order;
  if (rankA !== rankB) return rankA > rankB ? "a" : "b";

  const timeA = a.timeMinutes ?? Number.POSITIVE_INFINITY;
  const timeB = b.timeMinutes ?? Number.POSITIVE_INFINITY;
  if (timeA !== timeB) return timeA < timeB ? "a" : "b";
  return "tie";
}

export function duelStage(value: string | null | undefined): StageId {
  return value && (STAGE_ORDER as readonly string[]).includes(value)
    ? (value as StageId)
    : "alltag";
}

export function duelResultText(input: {
  outcome: DuelOutcome | null;
  playerAName: string;
  playerBName: string;
}): string {
  if (input.outcome === "a") return `${input.playerAName} gewinnt.`;
  if (input.outcome === "b") return `${input.playerBName} gewinnt.`;
  if (input.outcome === "tie") return "Gleichstand.";
  return "Noch offen.";
}
