/**
 * Liest ein JSON-Backup wieder ein. Die Haushaltsdaten werden in einer
 * Transaktion ersetzt; Anmeldungen, Passkeys, Push-Abos, Kalender-Token und
 * TV-Kopplungen bleiben unangetastet. Schlägt ein Schritt fehl, bleibt der
 * bisherige Stand vollständig erhalten.
 */
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import {
  backupCounts,
  isBackupFile,
  normalizeBackupData,
  type BackupData,
  type BackupFile,
} from "../backup";
import type { Scope } from "../types";

function date(value: string | null): Date | null {
  if (value === null) return null;
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) {
    throw new Error("Die Sicherungsdatei enthält ein ungültiges Datum.");
  }
  return parsed;
}

function requiredDate(value: string): Date {
  const parsed = date(value);
  if (!parsed) throw new Error("Die Sicherungsdatei enthält ein ungültiges Datum.");
  return parsed;
}

export interface RestoreResult {
  counts: ReturnType<typeof backupCounts>;
}

export async function restoreBackupData(raw: unknown): Promise<RestoreResult> {
  if (!isBackupFile(raw)) {
    throw new Error("Das ist keine gültige HausBoard-Sicherung (Version 2).");
  }
  const data = normalizeBackupData(raw.data as BackupData);
  const counts = backupCounts(data);

  await prisma.$transaction(
    async (tx) => {
      // Personen: Haushaltsfelder aktualisieren, Anmeldegeheimnisse nicht anfassen.
      for (const person of data.people) {
        const fields = {
          name: person.name,
          role: person.role,
          rotationOrder: person.rotationOrder,
          active: person.active,
          canConfirm: person.canConfirm,
          earnsPoints: person.earnsPoints,
          getsReminders: person.getsReminders,
          expiresAt: date(person.expiresAt),
          photo: person.photo,
          adult: person.adult,
          soundOn: person.soundOn,
          allergies: person.allergies,
          dislikes: person.dislikes,
          avatarSeed: person.avatarSeed,
          profileDoneAt: date(person.profileDoneAt),
          bodyStyle: person.bodyStyle,
          hairStyle: person.hairStyle,
          beardStyle: person.beardStyle,
          browsStyle: person.browsStyle,
          createdAt: requiredDate(person.createdAt),
        };
        await tx.person.upsert({
          where: { id: person.id },
          update: fields,
          create: { id: person.id, ...fields },
        });
      }
      const peopleIds = data.people.map((person) => person.id);
      await tx.person.deleteMany({ where: { id: { notIn: peopleIds } } });

      // Bisherige Haushaltsdaten in Abhängigkeitsreihenfolge entfernen.
      await tx.mealIngredient.deleteMany();
      await tx.mealCard.deleteMany();
      await tx.weekPackSwap.deleteMany();
      await tx.weekPackCard.deleteMany();
      await tx.weekPack.deleteMany();
      await tx.mealExpense.deleteMany();
      await tx.talerEntry.deleteMany();
      await tx.talerGrant.deleteMany();
      await tx.talerAccount.deleteMany();
      await tx.soloRecord.deleteMany();
      await tx.familiePartyHistory.deleteMany();
      await tx.mythicKey.deleteMany();
      await tx.kistenDraw.deleteMany();
      await tx.chronikEntry.deleteMany();
      await tx.cookDuel.deleteMany();
      await tx.cookedWeek.deleteMany();
      await tx.recipeCollection.deleteMany();
      await tx.weekDrawAssignment.deleteMany();
      await tx.weekDraw.deleteMany();
      await tx.joker.deleteMany();
      await tx.taskHandover.deleteMany();
      await tx.onUseRequest.deleteMany();
      await tx.taskCompletion.deleteMany();
      await tx.taskOwner.deleteMany();
      await tx.task.deleteMany();
      await tx.areaOwner.deleteMany();
      await tx.area.deleteMany();
      await tx.personPause.deleteMany();
      await tx.taskTemplate.deleteMany();
      await tx.specialDay.deleteMany();
      await tx.houseNotice.deleteMany();
      await tx.shoppingItem.deleteMany();
      await tx.wasteConfirmation.deleteMany();
      await tx.wasteException.deleteMany();
      await tx.wasteAppointment.deleteMany();
      await tx.wasteCycle.deleteMany();

      // Gesicherte Daten wieder anlegen, in umgekehrter Abhängigkeitsreihenfolge.
      if (data.pauses.length > 0) {
        await tx.personPause.createMany({
          data: data.pauses.map((pause) => ({
            id: pause.id,
            personId: pause.personId,
            startsOn: pause.startsOn,
            endsOn: pause.endsOn,
            kind: pause.kind,
            note: pause.note,
            createdAt: requiredDate(pause.createdAt),
          })),
        });
      }
      if (data.areas.length > 0) {
        await tx.area.createMany({
          data: data.areas.map((area) => ({
            id: area.id,
            name: area.name,
            floor: area.floor,
            floorOrder: area.floorOrder,
            type: area.type,
            sortOrder: area.sortOrder,
          })),
        });
        const owners = data.areas.flatMap((area) =>
          area.ownerIds.map((personId) => ({ areaId: area.id, personId })),
        );
        if (owners.length > 0) await tx.areaOwner.createMany({ data: owners });
      }
      if (data.tasks.length > 0) {
        await tx.task.createMany({
          data: data.tasks.map((task) => ({
            id: task.id,
            areaId: task.areaId,
            scope: task.scope as Scope,
            title: task.title,
            details: task.details,
            points: task.points,
            mandatory: task.mandatory,
            rhythm: task.rhythm,
            monthsCsv: task.monthsCsv,
            seasonFrom: task.seasonFrom,
            seasonTo: task.seasonTo,
            cadence: task.cadence,
            dueOn: task.dueOn,
            archivedAt: date(task.archivedAt),
            sortOrder: task.sortOrder,
            assigneeId: task.assigneeId,
          })),
        });
        const owners = data.tasks.flatMap((task) =>
          task.ownerIds.map((personId) => ({ taskId: task.id, personId })),
        );
        if (owners.length > 0) await tx.taskOwner.createMany({ data: owners });
      }
      if (data.completions.length > 0) {
        await tx.taskCompletion.createMany({
          data: data.completions.map((completion) => ({
            id: completion.id,
            taskId: completion.taskId,
            personId: completion.personId,
            completedOn: completion.completedOn,
            weekKey: completion.weekKey,
            occurrenceKey: completion.occurrenceKey,
            points: completion.points,
            source: completion.source,
            guestName: completion.guestName,
            status: completion.status,
            reportedAt: date(completion.reportedAt),
            confirmedAt: date(completion.confirmedAt),
            confirmedByPersonId: completion.confirmedByPersonId,
            rejectReason: completion.rejectReason,
            createdAt: requiredDate(completion.createdAt),
          })),
        });
      }
      if (data.onUseRequests.length > 0) {
        await tx.onUseRequest.createMany({
          data: data.onUseRequests.map((request) => ({
            id: request.id,
            taskId: request.taskId,
            requestedByPersonId: request.requestedByPersonId,
            createdAt: requiredDate(request.createdAt),
            closedAt: date(request.closedAt),
          })),
        });
      }
      if (data.shoppingItems.length > 0) {
        await tx.shoppingItem.createMany({
          data: data.shoppingItems.map((item) => ({
            id: item.id,
            name: item.name,
            quantity: item.quantity,
            category: item.category,
            done: item.done,
            priority: item.priority,
            createdByPersonId: item.createdByPersonId,
            createdAt: requiredDate(item.createdAt),
            completedAt: date(item.completedAt),
            deletedAt: date(item.deletedAt),
          })),
        });
      }
      if (data.specialDays.length > 0) {
        await tx.specialDay.createMany({
          data: data.specialDays.map((day) => ({
            id: day.id,
            personId: day.personId,
            kind: day.kind,
            title: day.title,
            day: day.day,
            month: day.month,
            year: day.year,
            gift: day.gift,
            createdByPersonId: day.createdByPersonId,
            createdAt: requiredDate(day.createdAt),
          })),
        });
      }
      if (data.taskTemplates.length > 0) {
        await tx.taskTemplate.createMany({
          data: data.taskTemplates.map((template) => ({
            id: template.id,
            personId: template.personId,
            title: template.title,
            areaId: template.areaId,
            points: template.points,
            rhythm: template.rhythm,
            createdAt: requiredDate(template.createdAt),
          })),
        });
      }
      if (data.houseNotices.length > 0) {
        await tx.houseNotice.createMany({
          data: data.houseNotices.map((notice) => ({
            id: notice.id,
            personId: notice.personId,
            personName: notice.personName,
            text: notice.text,
            kind: notice.kind,
            createdAt: requiredDate(notice.createdAt),
          })),
        });
      }
      if (data.wasteAppointments.length > 0) {
        await tx.wasteAppointment.createMany({
          data: data.wasteAppointments.map((appointment) => ({
            id: appointment.id,
            kind: appointment.kind,
            date: appointment.date,
            createdAt: requiredDate(appointment.createdAt),
          })),
        });
      }
      if (data.wasteCycles.length > 0) {
        await tx.wasteCycle.createMany({
          data: data.wasteCycles.map((cycle) => ({
            kind: cycle.kind,
            rhythm: cycle.rhythm,
            startOn: cycle.startOn,
            updatedAt: requiredDate(cycle.updatedAt),
          })),
        });
      }
      if (data.wasteConfirmations.length > 0) {
        await tx.wasteConfirmation.createMany({
          data: data.wasteConfirmations.map((confirmation) => ({
            id: confirmation.id,
            kind: confirmation.kind,
            date: confirmation.date,
            putOutAt: date(confirmation.putOutAt),
            putOutByPersonId: confirmation.putOutByPersonId,
            broughtInAt: date(confirmation.broughtInAt),
            broughtInByPersonId: confirmation.broughtInByPersonId,
            claimedByPersonId: confirmation.claimedByPersonId,
            claimedAt: date(confirmation.claimedAt),
            createdAt: requiredDate(confirmation.createdAt),
            updatedAt: requiredDate(confirmation.updatedAt),
          })),
        });
      }
      if (data.wasteExceptions.length > 0) {
        await tx.wasteException.createMany({
          data: data.wasteExceptions.map((exception) => ({
            id: exception.id,
            kind: exception.kind,
            date: exception.date,
            movedTo: exception.movedTo,
            createdAt: requiredDate(exception.createdAt),
          })),
        });
      }
      if (data.weekPacks.length > 0) {
        await tx.weekPack.createMany({
          data: data.weekPacks.map((pack) => ({
            id: pack.id,
            weekKey: pack.weekKey,
            startsOn: pack.startsOn,
            theme: pack.theme,
            accent: pack.accent,
            boxId: pack.boxId,
            active: pack.active,
            pricePaid: pack.pricePaid,
            revealedCount: pack.revealedCount,
            timeBudget: pack.timeBudget,
            leftovers: pack.leftovers,
            freeSwapUsed: pack.freeSwapUsed,
            paidSwapUsed: pack.paidSwapUsed,
            drawnByPersonId: pack.drawnByPersonId,
            openedAt: date(pack.openedAt),
            lockedAt: date(pack.lockedAt),
            createdAt: requiredDate(pack.createdAt),
            updatedAt: requiredDate(pack.updatedAt),
          })),
        });
      }
      if (data.weekPackCards.length > 0) {
        await tx.weekPackCard.createMany({
          data: data.weekPackCards.map((card) => ({
            id: card.id,
            packId: card.packId,
            recipeId: card.recipeId,
            drawIndex: card.drawIndex,
            dayIndex: card.dayIndex,
            stage: card.stage,
            sortOrder: card.sortOrder,
            fitNote: card.fitNote,
            isNewStage: card.isNewStage,
          })),
        });
      }
      if (data.weekPackSwaps.length > 0) {
        await tx.weekPackSwap.createMany({
          data: data.weekPackSwaps.map((swap) => ({
            id: swap.id,
            packId: swap.packId,
            cardId: swap.cardId,
            oldRecipeId: swap.oldRecipeId,
            newRecipeId: swap.newRecipeId,
            cost: swap.cost,
            createdAt: requiredDate(swap.createdAt),
          })),
        });
      }
      if (data.mealCards.length > 0) {
        await tx.mealCard.createMany({
          data: data.mealCards.map((card) => ({
            id: card.id,
            weekKey: card.weekKey,
            title: card.title,
            createdByPersonId: card.createdByPersonId,
            createdAt: requiredDate(card.createdAt),
          })),
        });
      }
      if (data.mealIngredients.length > 0) {
        await tx.mealIngredient.createMany({
          data: data.mealIngredients.map((ingredient) => ({
            id: ingredient.id,
            mealCardId: ingredient.mealCardId,
            name: ingredient.name,
            sortOrder: ingredient.sortOrder,
            shoppingItemId: ingredient.shoppingItemId,
          })),
        });
      }
      if (data.mealExpenses.length > 0) {
        await tx.mealExpense.createMany({
          data: data.mealExpenses.map((expense) => ({
            id: expense.id,
            amountCents: expense.amountCents,
            spentOn: expense.spentOn,
            purpose: expense.purpose,
            weekKey: expense.weekKey,
            createdByPersonId: expense.createdByPersonId,
            createdAt: requiredDate(expense.createdAt),
          })),
        });
      }
      if (data.talerAccounts.length > 0) {
        await tx.talerAccount.createMany({
          data: data.talerAccounts.map((account) => ({
            id: account.id,
            balance: account.balance,
            updatedAt: requiredDate(account.updatedAt),
          })),
        });
      }
      if (data.talerEntries.length > 0) {
        await tx.talerEntry.createMany({
          data: data.talerEntries.map((entry) => ({
            id: entry.id,
            accountId: entry.accountId,
            amount: entry.amount,
            reason: entry.reason,
            source: entry.source,
            ref: entry.ref,
            createdAt: requiredDate(entry.createdAt),
          })),
        });
      }
      if (data.talerGrants.length > 0) {
        await tx.talerGrant.createMany({
          data: data.talerGrants.map((grant) => ({
            id: grant.id,
            partyId: grant.partyId,
            personId: grant.personId,
            personName: grant.personName,
            weekKey: grant.weekKey,
            earned: grant.earned,
            amount: grant.amount,
            createdAt: requiredDate(grant.createdAt),
          })),
        });
      }
      if (data.soloRecords.length > 0) {
        await tx.soloRecord.createMany({
          data: data.soloRecords.map((record) => ({
            id: record.id,
            gameId: record.gameId,
            playerId: record.playerId,
            playerName: record.playerName,
            value: record.value,
            unit: record.unit,
            better: record.better,
            at: requiredDate(record.at),
            updatedAt: requiredDate(record.updatedAt),
          })),
        });
      }
      if (data.familiePartyHistory.length > 0) {
        await tx.familiePartyHistory.createMany({
          data: data.familiePartyHistory.map((entry) => ({
            id: entry.id,
            partyId: entry.partyId,
            playedAt: requiredDate(entry.playedAt),
            rounds: entry.rounds,
            winnerId: entry.winnerId,
            winnerName: entry.winnerName,
            winnerCoins: entry.winnerCoins,
            rows: (entry.rows ?? []) as Prisma.InputJsonValue,
            createdAt: requiredDate(entry.createdAt),
          })),
        });
      }
      if (data.kistenDraws.length > 0) {
        await tx.kistenDraw.createMany({
          data: data.kistenDraws.map((draw) => ({
            id: draw.id,
            chestId: draw.chestId,
            recipeId: draw.recipeId,
            mythicRecipeId: draw.mythicRecipeId,
            stage: draw.stage,
            pricePaid: draw.pricePaid,
            variant: draw.variant,
            weekKey: draw.weekKey,
            drawnByPersonId: draw.drawnByPersonId,
            drawnAt: requiredDate(draw.drawnAt),
          })),
        });
      }
      if (data.mythicKeys.length > 0) {
        await tx.mythicKey.createMany({
          data: data.mythicKeys.map((key) => ({
            id: key.id,
            reason: key.reason,
            weekKey: key.weekKey,
            note: key.note,
            grantedAt: requiredDate(key.grantedAt),
            usedAt: date(key.usedAt),
            usedOnDrawId: key.usedOnDrawId,
          })),
        });
      }
      if (data.chronikEntries.length > 0) {
        await tx.chronikEntry.createMany({
          data: data.chronikEntries.map((entry) => ({
            id: entry.id,
            drawId: entry.drawId,
            chestId: entry.chestId,
            recipeId: entry.recipeId,
            recipeName: entry.recipeName,
            personId: entry.personId,
            personName: entry.personName,
            drawnAt: requiredDate(entry.drawnAt),
          })),
        });
      }
      if (data.cookDuels.length > 0) {
        await tx.cookDuel.createMany({
          data: data.cookDuels.map((duel) => ({
            id: duel.id,
            weekKey: duel.weekKey,
            boxId: duel.boxId,
            playerAId: duel.playerAId,
            playerBId: duel.playerBId,
            playerAName: duel.playerAName,
            playerBName: duel.playerBName,
            recipeAId: duel.recipeAId,
            recipeBId: duel.recipeBId,
            stageA: duel.stageA,
            stageB: duel.stageB,
            timeA: duel.timeA,
            timeB: duel.timeB,
            status: duel.status,
            outcome: duel.outcome,
            winnerId: duel.winnerId,
            createdAt: requiredDate(duel.createdAt),
            drawnAAt: date(duel.drawnAAt),
            drawnBAt: date(duel.drawnBAt),
            finishedAt: date(duel.finishedAt),
          })),
        });
      }
      if (data.cookedWeeks.length > 0) {
        await tx.cookedWeek.createMany({
          data: data.cookedWeeks.map((week) => ({
            weekKey: week.weekKey,
            cookedAt: requiredDate(week.cookedAt),
            count: week.count,
          })),
        });
      }
      if (data.recipeCollections.length > 0) {
        await tx.recipeCollection.createMany({
          data: data.recipeCollections.map((collection) => ({
            recipeId: collection.recipeId,
            stage: collection.stage,
            firstDrawnAt: requiredDate(collection.firstDrawnAt),
            lastDrawnAt: requiredDate(collection.lastDrawnAt),
            drawCount: collection.drawCount,
            cookedCount: collection.cookedCount,
          })),
        });
      }
      if (data.weekDraws.length > 0) {
        await tx.weekDraw.createMany({
          data: data.weekDraws.map((draw) => ({
            id: draw.id,
            weekKey: draw.weekKey,
            run: draw.run,
            seed: draw.seed,
            createdBy: draw.createdBy,
            createdAt: requiredDate(draw.createdAt),
          })),
        });
        const assignments = data.weekDraws.flatMap((draw) =>
          draw.assignments.map((assignment) => ({
            id: assignment.id,
            drawId: draw.id,
            taskId: assignment.taskId,
            personId: assignment.personId,
            title: assignment.title,
            points: assignment.points,
            scope: assignment.scope,
            sortOrder: assignment.sortOrder,
          })),
        );
        if (assignments.length > 0) {
          await tx.weekDrawAssignment.createMany({ data: assignments });
        }
      }
      if (data.jokers.length > 0) {
        await tx.joker.createMany({
          data: data.jokers.map((joker) => ({
            id: joker.id,
            personId: joker.personId,
            earnedOnTaskId: joker.earnedOnTaskId,
            earnedOn: joker.earnedOn,
            usedOnTaskId: joker.usedOnTaskId,
            usedAt: date(joker.usedAt),
            createdAt: requiredDate(joker.createdAt),
          })),
        });
      }
      if (data.taskHandovers.length > 0) {
        await tx.taskHandover.createMany({
          data: data.taskHandovers.map((handover) => ({
            id: handover.id,
            taskId: handover.taskId,
            fromPersonId: handover.fromPersonId,
            toPersonId: handover.toPersonId,
            status: handover.status,
            createdAt: requiredDate(handover.createdAt),
            resolvedAt: date(handover.resolvedAt),
          })),
        });
      }
    },
    { timeout: 60_000 },
  );

  return { counts };
}

export function parseBackupText(text: string): BackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("Die Datei ist kein gültiges JSON.");
  }
  if (!isBackupFile(parsed)) {
    throw new Error("Das ist keine gültige HausBoard-Sicherung (Version 2).");
  }
  return parsed;
}
