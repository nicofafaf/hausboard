-- Mythic-Kiste, Mythic-Schlüssel und Hauschronik.

-- AlterTable
ALTER TABLE "KistenDraw" ADD COLUMN "mythicRecipeId" TEXT;
ALTER TABLE "KistenDraw" ADD COLUMN "variant" TEXT;

-- CreateIndex
CREATE INDEX "KistenDraw_drawnByPersonId_idx" ON "KistenDraw"("drawnByPersonId");

-- AddForeignKey
ALTER TABLE "KistenDraw" ADD CONSTRAINT "KistenDraw_mythicRecipeId_fkey" FOREIGN KEY ("mythicRecipeId") REFERENCES "Recipe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "MythicKey" (
    "id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "note" TEXT,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "usedAt" TIMESTAMP(3),
    "usedOnDrawId" TEXT,

    CONSTRAINT "MythicKey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MythicKey_reason_weekKey_key" ON "MythicKey"("reason", "weekKey");

-- CreateIndex
CREATE UNIQUE INDEX "MythicKey_usedOnDrawId_key" ON "MythicKey"("usedOnDrawId");

-- CreateIndex
CREATE INDEX "MythicKey_usedAt_idx" ON "MythicKey"("usedAt");

-- CreateIndex
CREATE INDEX "MythicKey_grantedAt_idx" ON "MythicKey"("grantedAt");

-- CreateTable
CREATE TABLE "ChronikEntry" (
    "id" TEXT NOT NULL,
    "drawId" TEXT NOT NULL,
    "chestId" TEXT NOT NULL,
    "recipeId" TEXT NOT NULL,
    "recipeName" TEXT NOT NULL,
    "personId" TEXT,
    "personName" TEXT NOT NULL,
    "drawnAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChronikEntry_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ChronikEntry_drawId_key" ON "ChronikEntry"("drawId");

-- CreateIndex
CREATE INDEX "ChronikEntry_drawnAt_idx" ON "ChronikEntry"("drawnAt");
