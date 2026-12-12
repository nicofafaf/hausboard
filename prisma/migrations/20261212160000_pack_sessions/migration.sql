-- Kurze Sitzung für die TV-Spiegelung der Rezept-Kisten. Ein Datensatz je
-- Code; nach 30 Minuten Ruhe fällt er raus.
CREATE TABLE "PackSession" (
    "code" TEXT NOT NULL,
    "tier" TEXT NOT NULL,
    "serial" TEXT NOT NULL,
    "progress" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notches" INTEGER NOT NULL DEFAULT 0,
    "phase" TEXT NOT NULL DEFAULT 'zu',
    "cards" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PackSession_pkey" PRIMARY KEY ("code")
);

CREATE INDEX "PackSession_updatedAt_idx" ON "PackSession"("updatedAt");
