-- Wochenrückblick per Push und Einkauf mit Essenskarten und Rückgängig.

ALTER TABLE "PushPref" ADD COLUMN "review" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "ShoppingItem" ADD COLUMN "deletedAt" TIMESTAMP(3);
CREATE INDEX "ShoppingItem_deletedAt_idx" ON "ShoppingItem"("deletedAt");

CREATE TABLE "MealCard" (
    "id" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "createdByPersonId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MealCard_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "MealCard_weekKey_idx" ON "MealCard"("weekKey");

CREATE TABLE "MealIngredient" (
    "id" TEXT NOT NULL,
    "mealCardId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "shoppingItemId" TEXT,

    CONSTRAINT "MealIngredient_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "MealIngredient_shoppingItemId_key" ON "MealIngredient"("shoppingItemId");

ALTER TABLE "MealCard" ADD CONSTRAINT "MealCard_createdByPersonId_fkey" FOREIGN KEY ("createdByPersonId") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "MealIngredient" ADD CONSTRAINT "MealIngredient_mealCardId_fkey" FOREIGN KEY ("mealCardId") REFERENCES "MealCard"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "MealIngredient" ADD CONSTRAINT "MealIngredient_shoppingItemId_fkey" FOREIGN KEY ("shoppingItemId") REFERENCES "ShoppingItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;
