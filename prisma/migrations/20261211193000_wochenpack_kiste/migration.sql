-- Wochenpack-Kisten: Kiste, Ziehung und sichtbarer Fortschritt.
ALTER TABLE "WeekPack" ADD COLUMN "boxId" TEXT NOT NULL DEFAULT 'alltag';
ALTER TABLE "WeekPack" ADD COLUMN "revealedCount" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "WeekPackCard" ADD COLUMN "drawIndex" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "WeekPackCard" ADD COLUMN "stage" TEXT;

-- Alte Packs behalten ihre Reihenfolge. Geöffnete Packs gelten als ganz gezeigt.
UPDATE "WeekPackCard" SET "drawIndex" = "dayIndex";
UPDATE "WeekPack" SET "revealedCount" = 7 WHERE "openedAt" IS NOT NULL;
