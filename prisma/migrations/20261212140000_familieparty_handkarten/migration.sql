-- Vorher/Nachher je gespielter Handkarte für den Prüfbeleg.
CREATE TABLE "FamiliePartyHandAudit" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "before" JSONB NOT NULL,
    "after" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FamiliePartyHandAudit_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "FamiliePartyHandAudit_partyId_createdAt_idx" ON "FamiliePartyHandAudit"("partyId", "createdAt");
