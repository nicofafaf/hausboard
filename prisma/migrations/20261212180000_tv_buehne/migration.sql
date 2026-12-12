-- Was die TV-Bühne zeigt: ein Zustand je Haushalt. Der Stand liegt in der
-- Datenbank, damit er einen Neustart übersteht; nach 30 Minuten Ruhe gilt er
-- als alt.
CREATE TABLE "TvStage" (
    "id" TEXT NOT NULL DEFAULT 'haushalt',
    "stage" TEXT NOT NULL DEFAULT 'heute',
    "setBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TvStage_pkey" PRIMARY KEY ("id")
);
