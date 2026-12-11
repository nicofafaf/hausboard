import { prisma } from "../db";
import { todayKey, weekKeyOf } from "../date";
import { recordDrawnRecipes } from "./collection";
import { compareDuelCards, duelStage, type DuelOutcome } from "./duel";
import { BOXES, drawPack, type BoxId, type StageId } from "./stages";

export interface DuelCardView {
  recipeId: string;
  name: string;
  stage: StageId;
  timeMinutes: number | null;
}

export interface CookDuelView {
  id: string;
  weekKey: string;
  boxId: BoxId;
  playerAId: string;
  playerBId: string;
  playerAName: string;
  playerBName: string;
  cardA: DuelCardView | null;
  cardB: DuelCardView | null;
  status: "ready" | "a" | "done";
  outcome: DuelOutcome | null;
  winnerId: string | null;
  createdAt: string;
  drawnAAt: string | null;
  drawnBAt: string | null;
  finishedAt: string | null;
}

type DuelRow = {
  id: string;
  weekKey: string;
  boxId: string;
  playerAId: string;
  playerBId: string;
  playerAName: string;
  playerBName: string;
  recipeAId: string;
  recipeBId: string;
  stageA: string;
  stageB: string;
  timeA: number | null;
  timeB: number | null;
  status: string;
  outcome: string | null;
  winnerId: string | null;
  createdAt: Date;
  drawnAAt: Date | null;
  drawnBAt: Date | null;
  finishedAt: Date | null;
};

function toView(row: DuelRow, names: Map<string, string>): CookDuelView {
  return {
    id: row.id,
    weekKey: row.weekKey,
    boxId: row.boxId as BoxId,
    playerAId: row.playerAId,
    playerBId: row.playerBId,
    playerAName: row.playerAName,
    playerBName: row.playerBName,
    cardA: {
      recipeId: row.recipeAId,
      name: names.get(row.recipeAId) ?? row.recipeAId,
      stage: duelStage(row.stageA),
      timeMinutes: row.timeA,
    },
    cardB: {
      recipeId: row.recipeBId,
      name: names.get(row.recipeBId) ?? row.recipeBId,
      stage: duelStage(row.stageB),
      timeMinutes: row.timeB,
    },
    status: row.status === "a" || row.status === "done" ? row.status : "ready",
    outcome: row.outcome === "a" || row.outcome === "b" || row.outcome === "tie"
      ? row.outcome
      : null,
    winnerId: row.winnerId,
    createdAt: row.createdAt.toISOString(),
    drawnAAt: row.drawnAAt?.toISOString() ?? null,
    drawnBAt: row.drawnBAt?.toISOString() ?? null,
    finishedAt: row.finishedAt?.toISOString() ?? null,
  };
}

async function namesFor(rows: DuelRow[]): Promise<Map<string, string>> {
  const ids = [...new Set(rows.flatMap((row) => [row.recipeAId, row.recipeBId]))];
  if (ids.length === 0) return new Map();
  const recipes = await prisma.recipe.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true },
  });
  return new Map(recipes.map((recipe) => [recipe.id, recipe.name]));
}

export async function getDuel(id: string): Promise<CookDuelView | null> {
  const row = await prisma.cookDuel.findUnique({ where: { id } });
  if (!row) return null;
  return toView(row, await namesFor([row]));
}

export async function latestDuel(): Promise<CookDuelView | null> {
  const row = await prisma.cookDuel.findFirst({ orderBy: { createdAt: "desc" } });
  if (!row) return null;
  return toView(row, await namesFor([row]));
}

export async function recentDuels(limit = 6): Promise<CookDuelView[]> {
  const rows = await prisma.cookDuel.findMany({
    orderBy: { createdAt: "desc" },
    take: Math.max(1, Math.min(20, limit)),
  });
  const names = await namesFor(rows);
  return rows.map((row) => toView(row, names));
}

export async function duelsForPerson(input: {
  personId: string | null;
  from: string;
  to: string;
}): Promise<CookDuelView[]> {
  const rows = await prisma.cookDuel.findMany({
    where: {
      createdAt: {
        gte: new Date(`${input.from}T00:00:00`),
        lt: new Date(`${input.to}T23:59:59.999`),
      },
      ...(input.personId
        ? {
            OR: [
              { playerAId: input.personId },
              { playerBId: input.personId },
            ],
          }
        : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  const names = await namesFor(rows);
  return rows.map((row) => toView(row, names));
}

export async function createDuel(input: {
  playerAId: string;
  playerBId: string;
  boxId: BoxId;
  random?: () => number;
}): Promise<CookDuelView> {
  if (input.playerAId === input.playerBId) throw new Error("Zwei verschiedene Personen wählen.");
  const box = BOXES.find((entry) => entry.id === input.boxId);
  if (!box) throw new Error("Unbekannte Kiste.");
  const running = await prisma.cookDuel.findFirst({ where: { status: { not: "done" } } });
  if (running) throw new Error("Ein Koch-Duell läuft noch.");

  const [people, recipeRows] = await Promise.all([
    prisma.person.findMany({
      where: { id: { in: [input.playerAId, input.playerBId] } },
      select: { id: true, name: true, role: true, active: true, allergies: true, dislikes: true },
    }),
    prisma.recipe.findMany({
      select: {
        id: true,
        box: true,
        group: true,
        name: true,
        timeMinutes: true,
        costCents: true,
        tags: true,
        ingredients: { select: { name: true }, orderBy: { sortOrder: "asc" } },
      },
    }),
  ]);
  const a = people.find((person) => person.id === input.playerAId);
  const b = people.find((person) => person.id === input.playerBId);
  if (
    !a ||
    !b ||
    !a.active ||
    !b.active ||
    (a.role !== "ADMIN" && a.role !== "FAMILY") ||
    (b.role !== "ADMIN" && b.role !== "FAMILY")
  ) {
    throw new Error("Nur Familienmitglieder spielen mit.");
  }

  const drawn = drawPack(
    recipeRows,
    input.boxId,
    input.random,
    [],
    2,
    { people: [a, b] },
  );
  if (drawn.length < 2) throw new Error("Zu wenige Gerichte in der Kiste.");

  const row = await prisma.cookDuel.create({
    data: {
      weekKey: weekKeyOf(todayKey()),
      boxId: input.boxId,
      playerAId: a.id,
      playerBId: b.id,
      playerAName: a.name,
      playerBName: b.name,
      recipeAId: drawn[0].recipe.id,
      recipeBId: drawn[1].recipe.id,
      stageA: drawn[0].stage,
      stageB: drawn[1].stage,
      timeA: drawn[0].recipe.timeMinutes,
      timeB: drawn[1].recipe.timeMinutes,
      status: "ready",
    },
  });
  return toView(row, await namesFor([row]));
}

export async function drawDuel(input: {
  duelId: string;
  playerId: string;
}): Promise<CookDuelView> {
  const row = await prisma.$transaction(async (tx) => {
    const duel = await tx.cookDuel.findUnique({ where: { id: input.duelId } });
    if (!duel) throw new Error("Duell fehlt.");
    if (duel.status === "done") return duel;

    if (input.playerId === duel.playerAId) {
      if (duel.status !== "ready") throw new Error("Du hast schon gezogen.");
      await tx.cookDuel.updateMany({
        where: { id: duel.id, status: "ready" },
        data: { status: "a", drawnAAt: new Date() },
      });
      return tx.cookDuel.findUniqueOrThrow({ where: { id: duel.id } });
    }
    if (input.playerId !== duel.playerBId) throw new Error("Diese Person spielt nicht mit.");
    if (duel.status !== "a") throw new Error("Erst zieht die andere Person.");

    const outcome = compareDuelCards(
      {
        recipeId: duel.recipeAId,
        name: "",
        stage: duelStage(duel.stageA),
        timeMinutes: duel.timeA,
      },
      {
        recipeId: duel.recipeBId,
        name: "",
        stage: duelStage(duel.stageB),
        timeMinutes: duel.timeB,
      },
    );
    const changed = await tx.cookDuel.updateMany({
      where: { id: duel.id, status: "a" },
      data: {
        status: "done",
        outcome,
        winnerId: outcome === "a" ? duel.playerAId : outcome === "b" ? duel.playerBId : null,
        drawnBAt: new Date(),
        finishedAt: new Date(),
      },
    });
    const updated = await tx.cookDuel.findUniqueOrThrow({ where: { id: duel.id } });
    if (changed.count === 0) return updated;
    await recordDrawnRecipes(tx, [
      { recipeId: duel.recipeAId, stage: duelStage(duel.stageA) },
      { recipeId: duel.recipeBId, stage: duelStage(duel.stageB) },
    ]);
    return updated;
  });

  return toView(row, await namesFor([row]));
}
