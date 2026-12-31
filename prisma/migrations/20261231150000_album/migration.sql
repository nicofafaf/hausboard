-- Album-Sammlung FamilieParty: je Person und Katalogkarte einmal, mit Zähler
-- und Datum. Ein Eintrag pro Person und Karte.
CREATE TABLE "AlbumCard" (
    "id" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "personName" TEXT NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 1,
    "firstAt" TIMESTAMP(3) NOT NULL,
    "lastAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AlbumCard_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "AlbumCard_personId_cardId_key" ON "AlbumCard"("personId", "cardId");
CREATE INDEX "AlbumCard_personId_idx" ON "AlbumCard"("personId");
