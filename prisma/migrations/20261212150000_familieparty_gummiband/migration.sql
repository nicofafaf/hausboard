-- Gummiband-Beleg: Werte bei Rückstand und bei Führung.
CREATE TABLE "FamiliePartyGummibandAudit" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "deficit" INTEGER NOT NULL,
    "behind" BOOLEAN NOT NULL,
    "bonus" INTEGER NOT NULL,
    "coinsBefore" INTEGER NOT NULL,
    "coinsAfter" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FamiliePartyGummibandAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FamiliePartyGummibandAudit_partyId_createdAt_idx" ON "FamiliePartyGummibandAudit"("partyId", "createdAt");
