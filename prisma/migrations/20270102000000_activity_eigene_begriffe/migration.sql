-- Welle W5 – Eigene Activity-Begriffe der Familie mit Ersteller.
-- Länge und Dopplung prüft der Server (lib/activity/eigene.ts); nur Admin löscht.
CREATE TABLE "ActivityEigenerBegriff" (
    "id" TEXT NOT NULL,
    "begriff" TEXT NOT NULL,
    "stufe" INTEGER NOT NULL DEFAULT 3,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityEigenerBegriff_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ActivityEigenerBegriff_createdById_idx" ON "ActivityEigenerBegriff"("createdById");

ALTER TABLE "ActivityEigenerBegriff" ADD CONSTRAINT "ActivityEigenerBegriff_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
