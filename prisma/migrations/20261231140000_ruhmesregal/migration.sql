-- Ruhmesregal: Auszeichnungen, Missionen und Titel je Person mit Zähler
-- statt Countdown. Ein Eintrag pro Person, Figur, Art und Titel.
CREATE TABLE "Honor" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "personName" TEXT NOT NULL,
    "figure" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "game" TEXT,
    "count" INTEGER NOT NULL DEFAULT 1,
    "firstAt" TIMESTAMP(3) NOT NULL,
    "lastAt" TIMESTAMP(3) NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Honor_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Honor_personId_figure_kind_title_key" ON "Honor"("personId", "figure", "kind", "title");
CREATE INDEX "Honor_personId_idx" ON "Honor"("personId");
