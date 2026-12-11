-- Runde C: Sammlung, Umtausch, Allergien, Zeitbudget und Reste.

ALTER TABLE "Person"
  ADD COLUMN "allergies" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "dislikes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

ALTER TABLE "WeekPack"
  ADD COLUMN "timeBudget" INTEGER,
  ADD COLUMN "leftovers" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "freeSwapUsed" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "paidSwapUsed" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "WeekPackCard"
  ADD COLUMN "fitNote" TEXT,
  ADD COLUMN "isNewStage" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "RecipeCollection" (
  "recipeId" TEXT NOT NULL,
  "stage" TEXT NOT NULL,
  "firstDrawnAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "lastDrawnAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "drawCount" INTEGER NOT NULL DEFAULT 0,
  "cookedCount" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "RecipeCollection_pkey" PRIMARY KEY ("recipeId")
);

CREATE INDEX "RecipeCollection_stage_idx" ON "RecipeCollection"("stage");
ALTER TABLE "RecipeCollection"
  ADD CONSTRAINT "RecipeCollection_recipeId_fkey"
  FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "WeekPackSwap" (
  "id" TEXT NOT NULL,
  "packId" TEXT NOT NULL,
  "cardId" TEXT NOT NULL,
  "oldRecipeId" TEXT NOT NULL,
  "newRecipeId" TEXT NOT NULL,
  "cost" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WeekPackSwap_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "WeekPackSwap_packId_idx" ON "WeekPackSwap"("packId");
ALTER TABLE "WeekPackSwap"
  ADD CONSTRAINT "WeekPackSwap_packId_fkey"
  FOREIGN KEY ("packId") REFERENCES "WeekPack"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Bereits gezogene Gerichte einmalig in die Sammlung übernehmen. Gelöschte
-- Wochen bleiben danach nicht mehr nachvollziehbar; ab jetzt ist die
-- Sammlung unabhängig vom Wochenpack.
INSERT INTO "RecipeCollection" ("recipeId", "stage", "firstDrawnAt", "lastDrawnAt", "drawCount")
SELECT
  c."recipeId",
  COALESCE(c."stage", 'alltag'),
  MIN(p."createdAt"),
  MAX(p."createdAt"),
  COUNT(*)
FROM "WeekPackCard" c
JOIN "WeekPack" p ON p."id" = c."packId"
GROUP BY c."recipeId", c."stage"
ON CONFLICT ("recipeId") DO NOTHING;
