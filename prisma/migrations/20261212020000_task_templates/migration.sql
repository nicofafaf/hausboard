-- Eigene Vorlagen für die schnelle Aufgabe. Nur die anlegende Person sieht sie.
CREATE TABLE "TaskTemplate" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "areaId" TEXT NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "rhythm" TEXT NOT NULL DEFAULT 'weekly',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TaskTemplate_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TaskTemplate_personId_createdAt_idx"
    ON "TaskTemplate"("personId", "createdAt");

ALTER TABLE "TaskTemplate"
    ADD CONSTRAINT "TaskTemplate_personId_fkey"
    FOREIGN KEY ("personId") REFERENCES "Person"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
