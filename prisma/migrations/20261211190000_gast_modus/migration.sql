-- Paket 30: Gast-Modus. Foto ist optional, der Gastname bleibt im Verlauf.
ALTER TABLE "Person" ADD COLUMN "photo" TEXT;
ALTER TABLE "TaskCompletion" ADD COLUMN "guestName" TEXT;

-- Der alte 6-stellige Gast-Code ist stillgelegt. Neue Gäste sind Personen
-- mit eigener Rolle, eigenem Code und Ablaufdatum.
UPDATE "GuestCode" SET "revokedAt" = NOW() WHERE "revokedAt" IS NULL;
