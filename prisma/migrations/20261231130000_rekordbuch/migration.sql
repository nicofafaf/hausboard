-- Rekordbuch: dauerhafter Bestwert je Person, Spiel und Kernwert für
-- FamilieParty und Activity. Ein Eintrag pro Person und Kernwert.
CREATE TABLE "GameRecord" (
    "id" TEXT NOT NULL,
    "game" TEXT NOT NULL,
    "metric" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "personName" TEXT NOT NULL,
    "value" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "better" TEXT NOT NULL DEFAULT 'higher',
    "achievedAt" TIMESTAMP(3) NOT NULL,
    "ref" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GameRecord_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "GameRecord_game_metric_personId_key" ON "GameRecord"("game", "metric", "personId");
CREATE INDEX "GameRecord_game_metric_idx" ON "GameRecord"("game", "metric");
