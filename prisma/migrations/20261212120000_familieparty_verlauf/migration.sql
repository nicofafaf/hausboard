-- Eine beendete FamilieParty als eigener Eintrag im sichtbaren Verlauf.
CREATE TABLE "FamiliePartyHistory" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "playedAt" TIMESTAMP(3) NOT NULL,
    "rounds" INTEGER NOT NULL,
    "winnerId" TEXT,
    "winnerName" TEXT NOT NULL,
    "winnerCoins" INTEGER NOT NULL DEFAULT 0,
    "rows" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FamiliePartyHistory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "FamiliePartyHistory_partyId_key" ON "FamiliePartyHistory"("partyId");
CREATE INDEX "FamiliePartyHistory_playedAt_idx" ON "FamiliePartyHistory"("playedAt");
