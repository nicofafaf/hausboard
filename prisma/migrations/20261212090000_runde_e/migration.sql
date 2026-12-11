-- Koch-Duell und einmalige Partie-Gutschriften je Person.

CREATE TABLE "CookDuel" (
    "id" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "boxId" TEXT NOT NULL,
    "playerAId" TEXT NOT NULL,
    "playerBId" TEXT NOT NULL,
    "playerAName" TEXT NOT NULL,
    "playerBName" TEXT NOT NULL,
    "recipeAId" TEXT NOT NULL,
    "recipeBId" TEXT NOT NULL,
    "stageA" TEXT NOT NULL,
    "stageB" TEXT NOT NULL,
    "timeA" INTEGER,
    "timeB" INTEGER,
    "status" TEXT NOT NULL DEFAULT 'ready',
    "outcome" TEXT,
    "winnerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "drawnAAt" TIMESTAMP(3),
    "drawnBAt" TIMESTAMP(3),
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "CookDuel_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CookDuel_createdAt_idx" ON "CookDuel"("createdAt");
CREATE INDEX "CookDuel_weekKey_idx" ON "CookDuel"("weekKey");
CREATE INDEX "CookDuel_playerAId_createdAt_idx" ON "CookDuel"("playerAId", "createdAt");
CREATE INDEX "CookDuel_playerBId_createdAt_idx" ON "CookDuel"("playerBId", "createdAt");

CREATE TABLE "TalerGrant" (
    "id" TEXT NOT NULL,
    "partyId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "personName" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "earned" INTEGER NOT NULL,
    "amount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TalerGrant_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TalerGrant_partyId_personId_key" ON "TalerGrant"("partyId", "personId");
CREATE INDEX "TalerGrant_personId_weekKey_idx" ON "TalerGrant"("personId", "weekKey");
CREATE INDEX "TalerGrant_createdAt_idx" ON "TalerGrant"("createdAt");
