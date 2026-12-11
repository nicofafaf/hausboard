-- Papierkorb: gelöschte Aufgaben und Personen bleiben 30 Tage sichtbar.
ALTER TABLE "Person" ADD COLUMN "deletedAt" TIMESTAMP(3);
ALTER TABLE "Task" ADD COLUMN "deletedAt" TIMESTAMP(3);

CREATE INDEX "Person_deletedAt_idx" ON "Person"("deletedAt");
CREATE INDEX "Task_deletedAt_idx" ON "Task"("deletedAt");
