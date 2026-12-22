-- Runde Taler: Essensbudget-Ausgaben je Person, Datum und Zweck.
-- Taler-Gutschriften der Woche nutzen TalerEntry.source = 'wochenbonus'
-- mit eindeutigem ref je Woche und Person (bzw. gemeinsam). Dafür ist
-- TalerEntry.ref bereits eindeutig; keine Änderung an alten Buchungen.

-- CreateTable
CREATE TABLE "MealExpense" (
    "id" TEXT NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "spentOn" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "createdByPersonId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MealExpense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MealExpense_weekKey_spentOn_idx" ON "MealExpense"("weekKey", "spentOn");

-- CreateIndex
CREATE INDEX "MealExpense_createdByPersonId_idx" ON "MealExpense"("createdByPersonId");

-- AddForeignKey
ALTER TABLE "MealExpense" ADD CONSTRAINT "MealExpense_createdByPersonId_fkey" FOREIGN KEY ("createdByPersonId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
