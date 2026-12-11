-- Bestwert je Person und Minispiel. Ein Eintrag pro Paar.
CREATE TABLE "SoloRecord" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL,
    "playerId" TEXT NOT NULL,
    "playerName" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "better" TEXT NOT NULL DEFAULT 'higher',
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SoloRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SoloRecord_gameId_playerId_key" ON "SoloRecord"("gameId", "playerId");
CREATE INDEX "SoloRecord_gameId_idx" ON "SoloRecord"("gameId");
