-- Spiel-Chronik: eine Zeile je beendeter Partie aller fünf Spiele, nur mit
-- Haushaltspersonen (Gäste nie). `ref` verhindert doppelte Einträge.
CREATE TABLE "GameChronicle" (
    "id" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "game" TEXT NOT NULL,
    "playedAt" TIMESTAMP(3) NOT NULL,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "winnerName" TEXT,
    "result" TEXT,
    "participants" JSONB NOT NULL,
    "summary" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GameChronicle_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GameChronicle_ref_key" ON "GameChronicle"("ref");
CREATE INDEX "GameChronicle_playedAt_idx" ON "GameChronicle"("playedAt");
CREATE INDEX "GameChronicle_game_playedAt_idx" ON "GameChronicle"("game", "playedAt");
