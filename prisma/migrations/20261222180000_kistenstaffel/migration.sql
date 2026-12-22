-- Kistenstaffel: jeder Zug wird dauerhaft gespeichert, Taler-Buchungen
-- bekommen eine Herkunft für Runde 8 (Taler-Verdienst und Budgetkarte).

-- AlterTable
ALTER TABLE "TalerEntry" ADD COLUMN "source" TEXT NOT NULL DEFAULT 'allgemein';

-- CreateTable
CREATE TABLE "KistenDraw" (
    "id" TEXT NOT NULL,
    "chestId" TEXT NOT NULL,
    "recipeId" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "pricePaid" INTEGER NOT NULL DEFAULT 0,
    "weekKey" TEXT NOT NULL,
    "drawnByPersonId" TEXT,
    "drawnAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "KistenDraw_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "KistenDraw_drawnAt_idx" ON "KistenDraw"("drawnAt");

-- CreateIndex
CREATE INDEX "KistenDraw_chestId_drawnAt_idx" ON "KistenDraw"("chestId", "drawnAt");

-- CreateIndex
CREATE INDEX "KistenDraw_weekKey_idx" ON "KistenDraw"("weekKey");

-- AddForeignKey
ALTER TABLE "KistenDraw" ADD CONSTRAINT "KistenDraw_recipeId_fkey" FOREIGN KEY ("recipeId") REFERENCES "Recipe"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
