-- Rollen und Zusatzrechte je Person.
ALTER TABLE "Person"
  ADD COLUMN "canConfirm" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "earnsPoints" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "getsReminders" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "expiresAt" TIMESTAMP(3),
  ADD COLUMN "lastSeenAt" TIMESTAMP(3);

-- Bestehende Personen behalten ihre Rolle.
UPDATE "Person" SET "role" = 'ADMIN' WHERE "name" IN ('Nico', 'Selina', 'Lukas');
UPDATE "Person" SET "role" = 'FRIEND' WHERE "name" IN ('Biggi', 'Gregor');

-- Freunde, Gäste und TV bekommen keine Punkte, keine Bestätigung, keine Erinnerungen.
UPDATE "Person"
SET "canConfirm" = false, "earnsPoints" = false, "getsReminders" = false
WHERE "role" IN ('FRIEND', 'GUEST', 'TV');

-- Laufende Gäste bekommen 24 Stunden ab jetzt, falls noch kein Ablauf gesetzt ist.
UPDATE "Person"
SET "expiresAt" = now() + interval '24 hours'
WHERE "role" = 'GUEST' AND "expiresAt" IS NULL;

CREATE TABLE "RoleChange" (
  "id" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "fromRole" TEXT NOT NULL,
  "toRole" TEXT NOT NULL,
  "changedByPersonId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RoleChange_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "RoleChange_personId_createdAt_idx" ON "RoleChange"("personId", "createdAt");

ALTER TABLE "RoleChange"
  ADD CONSTRAINT "RoleChange_personId_fkey"
  FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
