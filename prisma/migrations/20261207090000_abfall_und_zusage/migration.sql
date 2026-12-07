-- Echte Abfuhrtermine aus einer externen Quelle und die Zusage, wer die Tonne
-- rausstellt. Beides erweitert die bestehenden Modelle, statt eine zweite
-- Termin-Struktur daneben zu legen.

-- Woher die Termine kommen: MANUAL (Rhythmus) oder API (echte Termine).
ALTER TABLE "WasteSchedule" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'MANUAL';
-- Echte Termine als JSON: [{ "date": "YYYY-MM-DD", "active": true }, …]
ALTER TABLE "WasteSchedule" ADD COLUMN "termsJson" TEXT;

-- Wer hat gesagt, dass er die Tonne rausstellt?
ALTER TABLE "WasteConfirmation" ADD COLUMN "claimedByPersonId" TEXT;
ALTER TABLE "WasteConfirmation" ADD COLUMN "claimedAt" TIMESTAMP(3);

CREATE INDEX "WasteConfirmation_claimedByPersonId_idx" ON "WasteConfirmation"("claimedByPersonId");

ALTER TABLE "WasteConfirmation" ADD CONSTRAINT "WasteConfirmation_claimedByPersonId_fkey"
  FOREIGN KEY ("claimedByPersonId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
