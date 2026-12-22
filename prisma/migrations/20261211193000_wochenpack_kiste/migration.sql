-- Wochenpack-Kisten: Kiste, Ziehung und sichtbarer Fortschritt.
-- Auf einer frischen Datenbank liegt diese Migration vor 20261211200000_wochenpack,
-- das die Tabellen erst anlegt. Dann ist sie hier ohne Wirkung; die Spalten
-- entstehen dort direkt nach dem Anlegen. Bestehende Datenbanken bekommen sie
-- wie bisher hier.
DO $$
BEGIN
  IF to_regclass('"WeekPack"') IS NOT NULL THEN
    ALTER TABLE "WeekPack" ADD COLUMN "boxId" TEXT NOT NULL DEFAULT 'alltag';
    ALTER TABLE "WeekPack" ADD COLUMN "revealedCount" INTEGER NOT NULL DEFAULT 0;

    ALTER TABLE "WeekPackCard" ADD COLUMN "drawIndex" INTEGER NOT NULL DEFAULT 0;
    ALTER TABLE "WeekPackCard" ADD COLUMN "stage" TEXT;

    -- Alte Packs behalten ihre Reihenfolge. Geöffnete Packs gelten als ganz gezeigt.
    UPDATE "WeekPackCard" SET "drawIndex" = "dayIndex";
    UPDATE "WeekPack" SET "revealedCount" = 7 WHERE "openedAt" IS NOT NULL;
  END IF;
END $$;
