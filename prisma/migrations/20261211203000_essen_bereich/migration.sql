-- Drei Kisten je Woche und eine gemeinsame Taler-Kasse.

DROP INDEX IF EXISTS "WeekPack_weekKey_key";

ALTER TABLE "WeekPack"
  ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "pricePaid" INTEGER NOT NULL DEFAULT 0;

-- Die bisherige Alltagskiste der aktuellsten Woche bleibt die sichtbare Woche.
UPDATE "WeekPack"
SET "active" = true
WHERE "boxId" = 'alltag'
  AND "weekKey" = (SELECT MAX("weekKey") FROM "WeekPack");

CREATE UNIQUE INDEX "WeekPack_weekKey_boxId_key" ON "WeekPack"("weekKey", "boxId");
CREATE INDEX "WeekPack_weekKey_active_idx" ON "WeekPack"("weekKey", "active");

CREATE UNIQUE INDEX "WeekPackCard_packId_drawIndex_key" ON "WeekPackCard"("packId", "drawIndex");

CREATE TABLE "TalerAccount" (
  "id" TEXT NOT NULL,
  "balance" INTEGER NOT NULL DEFAULT 0,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TalerAccount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TalerEntry" (
  "id" TEXT NOT NULL,
  "accountId" TEXT NOT NULL DEFAULT 'haushalt',
  "amount" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "ref" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TalerEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TalerEntry_ref_key" ON "TalerEntry"("ref");
CREATE INDEX "TalerEntry_accountId_createdAt_idx" ON "TalerEntry"("accountId", "createdAt");
ALTER TABLE "TalerEntry"
  ADD CONSTRAINT "TalerEntry_accountId_fkey"
  FOREIGN KEY ("accountId") REFERENCES "TalerAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

INSERT INTO "TalerAccount" ("id", "balance", "updatedAt")
VALUES ('haushalt', 100, CURRENT_TIMESTAMP)
ON CONFLICT ("id") DO NOTHING;

INSERT INTO "TalerEntry" ("id", "accountId", "amount", "reason", "ref")
VALUES ('start-haushalt', 'haushalt', 100, 'Starthaben', 'start-haushalt')
ON CONFLICT ("ref") DO NOTHING;
