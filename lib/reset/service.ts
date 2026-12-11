/**
 * Zählen und Löschen je Rücksetz-Weg. Alles läuft serverseitig; die
 * Bestätigung und die Sicherung prüft die Server-Action davor.
 */
import { prisma } from "../db";
import { todayKey, weekKeyOf } from "../date";
import {
  familyPartyRecordRows,
  resetFamilyPartyRecords,
} from "../familieparty/records";
import { clearGameRooms, runningRooms } from "../games/runtime";
import type { ResetCount, ResetScopeId } from "./scopes";

function currentWeekKey(): string {
  return weekKeyOf(todayKey());
}

async function pointSum(): Promise<number> {
  const result = await prisma.taskCompletion.aggregate({ _sum: { points: true } });
  return result._sum.points ?? 0;
}

export async function countResetScope(scope: ResetScopeId): Promise<ResetCount[]> {
  switch (scope) {
    case "week": {
      const packs = await prisma.weekPack.findMany({
        where: { weekKey: currentWeekKey() },
        select: {
          cards: { select: { recipe: { select: { box: true } } } },
        },
      });
      const cards = packs.reduce((sum, pack) => sum + pack.cards.length, 0);
      const boxes = new Set(packs.flatMap((pack) => pack.cards.map((card) => card.recipe.box))).size;
      return [
        { label: "Wochenpacks", one: "Wochenpack", count: packs.length },
        { label: "Kisten", one: "Kiste", count: boxes },
        { label: "Karten", one: "Karte", count: cards },
      ];
    }
    case "weeks": {
      const [packs, cards, shopping] = await Promise.all([
        prisma.weekPack.count(),
        prisma.weekPackCard.findMany({ select: { recipe: { select: { box: true } } } }),
        prisma.shoppingItem.count(),
      ]);
      return [
        { label: "Wochenpläne", one: "Wochenplan", count: packs },
        { label: "Kisten", one: "Kiste", count: new Set(cards.map((card) => card.recipe.box)).size },
        { label: "Karten", one: "Karte", count: cards.length },
        { label: "Einkaufsartikel", one: "Einkaufsartikel", count: shopping },
      ];
    }
    case "tasks": {
      const [tasks, completions, pending, handovers, jokers, notices, points] = await Promise.all([
        prisma.task.count(),
        prisma.taskCompletion.count(),
        prisma.taskCompletion.count({ where: { status: "PENDING" } }),
        prisma.taskHandover.count(),
        prisma.joker.count(),
        prisma.houseNotice.count(),
        pointSum(),
      ]);
      return [
        { label: "Aufgaben", one: "Aufgabe", count: tasks },
        { label: "Erledigungen", one: "Erledigung", count: completions },
        { label: "Punkte", one: "Punkt", count: points },
        { label: "Bestätigungen", one: "Bestätigung", count: pending },
        { label: "Tausch-Anfragen", one: "Tausch-Anfrage", count: handovers },
        { label: "Joker", one: "Joker", count: jokers },
        { label: "Hinweise", one: "Hinweis", count: notices },
      ];
    }
    case "party": {
      const [records, running] = await Promise.all([
        prisma.soloRecord.count(),
        Promise.resolve(runningRooms(Date.now(), "familieparty").length),
      ]);
      return [
        { label: "Laufende Partien", one: "Laufende Partie", count: running },
        { label: "Rekorde und Statistiken", one: "Rekord oder Statistik", count: records },
        { label: "Einträge im Partiebuch", one: "Eintrag im Partiebuch", count: resetPreviewRows() },
      ];
    }
    case "mealCards": {
      const [cards, ingredients] = await Promise.all([
        prisma.mealCard.count(),
        prisma.mealIngredient.count(),
      ]);
      return [
        { label: "Essenskarten", one: "Essenskarte", count: cards },
        { label: "Zutaten", one: "Zutat", count: ingredients },
      ];
    }
    case "all": {
      const [
        tasks,
        completions,
        points,
        packs,
        packCards,
        mealCards,
        shopping,
        records,
        running,
      ] = await Promise.all([
        prisma.task.count(),
        prisma.taskCompletion.count(),
        pointSum(),
        prisma.weekPack.count(),
        prisma.weekPackCard.findMany({ select: { recipe: { select: { box: true } } } }),
        prisma.mealCard.count(),
        prisma.shoppingItem.count(),
        prisma.soloRecord.count(),
        Promise.resolve(runningRooms(Date.now(), "familieparty").length),
      ]);
      return [
        { label: "Aufgaben", one: "Aufgabe", count: tasks },
        { label: "Erledigungen", one: "Erledigung", count: completions },
        { label: "Punkte", one: "Punkt", count: points },
        { label: "Wochenpacks", one: "Wochenpack", count: packs },
        { label: "Kisten", one: "Kiste", count: new Set(packCards.map((card) => card.recipe.box)).size },
        { label: "Essenskarten", one: "Essenskarte", count: mealCards },
        { label: "Einkaufsartikel", one: "Einkaufsartikel", count: shopping },
        { label: "Partien und Rekorde", one: "Partie oder Rekord", count: records + running },
      ];
    }
  }
}

/** Nur für die Anzeige; das Partiebuch lebt im Speicher des Servers. */
function resetPreviewRows(): number {
  return familyPartyRecordRows().length;
}

async function deleteWeekData(weekKey: string): Promise<void> {
  await prisma.weekPack.deleteMany({ where: { weekKey } });
}

async function deleteTaskData(): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await tx.houseNotice.deleteMany();
    await tx.taskHandover.deleteMany();
    await tx.joker.deleteMany();
    await tx.onUseRequest.deleteMany();
    await tx.taskCompletion.deleteMany();
    await tx.task.deleteMany();
  });
}

export async function runResetScope(scope: ResetScopeId): Promise<void> {
  switch (scope) {
    case "week":
      await deleteWeekData(currentWeekKey());
      return;
    case "weeks":
      await prisma.$transaction(async (tx) => {
        await tx.weekPack.deleteMany();
        await tx.mealIngredient.updateMany({ data: { shoppingItemId: null } });
        await tx.shoppingItem.deleteMany();
      });
      return;
    case "tasks":
      await deleteTaskData();
      return;
    case "party":
      await prisma.soloRecord.deleteMany();
      clearGameRooms("familieparty");
      resetFamilyPartyRecords();
      return;
    case "mealCards":
      await prisma.mealCard.deleteMany();
      return;
    case "all":
      await prisma.$transaction(async (tx) => {
        await tx.houseNotice.deleteMany();
        await tx.taskHandover.deleteMany();
        await tx.joker.deleteMany();
        await tx.onUseRequest.deleteMany();
        await tx.taskCompletion.deleteMany();
        await tx.task.deleteMany();
        await tx.weekPack.deleteMany();
        await tx.mealIngredient.updateMany({ data: { shoppingItemId: null } });
        await tx.shoppingItem.deleteMany();
        await tx.mealCard.deleteMany();
        await tx.soloRecord.deleteMany();
        await tx.cookDuel.deleteMany();
        await tx.talerGrant.deleteMany();
      });
      clearGameRooms("familieparty");
      resetFamilyPartyRecords();
      return;
  }
}
