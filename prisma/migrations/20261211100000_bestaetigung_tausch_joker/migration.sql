-- Paket 26: Bestätigung, Tausch, Joker, Abwesenheit.
-- Bestehende Erledigungen gelten als bestätigt, damit der Verlauf bleibt.

ALTER TABLE "TaskCompletion" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'CONFIRMED';
ALTER TABLE "TaskCompletion" ADD COLUMN "reportedAt" TIMESTAMP(3);
ALTER TABLE "TaskCompletion" ADD COLUMN "confirmedAt" TIMESTAMP(3);
ALTER TABLE "TaskCompletion" ADD COLUMN "confirmedByPersonId" TEXT;
ALTER TABLE "TaskCompletion" ADD COLUMN "rejectReason" TEXT;

ALTER TABLE "PersonPause" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'AWAY';

ALTER TABLE "Task" ADD COLUMN "assigneeId" TEXT;

CREATE TABLE "TaskHandover" (
    "id" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "fromPersonId" TEXT NOT NULL,
    "toPersonId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "TaskHandover_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TaskHandover_toPersonId_status_idx" ON "TaskHandover"("toPersonId", "status");
CREATE INDEX "TaskHandover_taskId_status_idx" ON "TaskHandover"("taskId", "status");

CREATE TABLE "Joker" (
    "id" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "earnedOnTaskId" TEXT NOT NULL,
    "earnedOn" TEXT NOT NULL,
    "usedOnTaskId" TEXT,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Joker_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "Joker_personId_usedAt_idx" ON "Joker"("personId", "usedAt");

CREATE TABLE "HouseNotice" (
    "id" TEXT NOT NULL,
    "personId" TEXT,
    "personName" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HouseNotice_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "HouseNotice_createdAt_idx" ON "HouseNotice"("createdAt");
