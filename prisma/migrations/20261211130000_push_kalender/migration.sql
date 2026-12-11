-- Push: Einstellungen je Person, ehrlicher Zustellstatus, Versand je Person.

ALTER TABLE "PushSubscription" ADD COLUMN "lastSuccessAt" TIMESTAMP(3);
ALTER TABLE "PushSubscription" ADD COLUMN "lastError" TEXT;

ALTER TABLE "PushRun" ADD COLUMN "personId" TEXT NOT NULL DEFAULT 'system';
DROP INDEX "PushRun_dayKey_kind_key";
CREATE UNIQUE INDEX "PushRun_dayKey_kind_personId_key" ON "PushRun"("dayKey", "kind", "personId");

CREATE TABLE "PushPref" (
    "personId" TEXT NOT NULL,
    "minute" INTEGER NOT NULL DEFAULT 1140,
    "tasks" BOOLEAN NOT NULL DEFAULT true,
    "waste" BOOLEAN NOT NULL DEFAULT true,
    "weekPack" BOOLEAN NOT NULL DEFAULT true,
    "confirm" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PushPref_pkey" PRIMARY KEY ("personId")
);

ALTER TABLE "PushPref" ADD CONSTRAINT "PushPref_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
