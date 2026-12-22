-- Runde „Wochenzug“: gespeicherte Verteilung je Woche und Lauf.
-- Lauf 1 ist der erste Zug, Lauf 2 der einmalige Neustart. Beide bleiben
-- erhalten; der höchste Lauf gilt.
CREATE TABLE "WeekDraw" (
    "id" TEXT NOT NULL,
    "weekKey" TEXT NOT NULL,
    "run" INTEGER NOT NULL DEFAULT 1,
    "seed" TEXT NOT NULL,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WeekDraw_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WeekDrawAssignment" (
    "id" TEXT NOT NULL,
    "drawId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "points" INTEGER NOT NULL DEFAULT 0,
    "scope" TEXT NOT NULL DEFAULT 'SHARED',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "WeekDrawAssignment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "WeekDraw_weekKey_run_key" ON "WeekDraw"("weekKey", "run");
CREATE INDEX "WeekDraw_weekKey_idx" ON "WeekDraw"("weekKey");
CREATE UNIQUE INDEX "WeekDrawAssignment_drawId_taskId_personId_key" ON "WeekDrawAssignment"("drawId", "taskId", "personId");
CREATE INDEX "WeekDrawAssignment_drawId_idx" ON "WeekDrawAssignment"("drawId");
CREATE INDEX "WeekDrawAssignment_taskId_personId_idx" ON "WeekDrawAssignment"("taskId", "personId");

ALTER TABLE "WeekDrawAssignment" ADD CONSTRAINT "WeekDrawAssignment_drawId_fkey" FOREIGN KEY ("drawId") REFERENCES "WeekDraw"("id") ON DELETE CASCADE ON UPDATE CASCADE;
