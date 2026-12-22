-- TV-Fernbedienung: gekoppelte Handys, kurzlebige Kopplungscodes, der
-- Fernbedienungs-Zustand und der zuletzt vom TV gemeldete Bildschirm.

CREATE TABLE "TvRemote" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "personId" TEXT,
    "name" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "deviceName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TvRemote_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TvRemote_tokenHash_key" ON "TvRemote"("tokenHash");
CREATE INDEX "TvRemote_personId_idx" ON "TvRemote"("personId");
CREATE INDEX "TvRemote_expiresAt_idx" ON "TvRemote"("expiresAt");

CREATE TABLE "TvPairCode" (
    "id" TEXT NOT NULL,
    "tvId" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TvPairCode_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "TvPairCode_tvId_expiresAt_idx" ON "TvPairCode"("tvId", "expiresAt");

CREATE TABLE "TvRemoteState" (
    "id" TEXT NOT NULL DEFAULT 'haushalt',
    "seq" INTEGER NOT NULL DEFAULT 0,
    "focus" TEXT NOT NULL DEFAULT 'heute',
    "volume" INTEGER NOT NULL DEFAULT 6,
    "paused" BOOLEAN NOT NULL DEFAULT false,
    "screenOn" BOOLEAN NOT NULL DEFAULT true,
    "taskId" TEXT,
    "taskTitle" TEXT,
    "taskMeta" TEXT,
    "controllerName" TEXT,
    "controllerAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TvRemoteState_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TvScreenReport" (
    "id" TEXT NOT NULL DEFAULT 'haushalt',
    "stage" TEXT NOT NULL DEFAULT 'heute',
    "title" TEXT NOT NULL DEFAULT '',
    "hint" TEXT NOT NULL DEFAULT '',
    "volume" INTEGER NOT NULL DEFAULT 6,
    "paused" BOOLEAN NOT NULL DEFAULT false,
    "screenOn" BOOLEAN NOT NULL DEFAULT true,
    "tvId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TvScreenReport_pkey" PRIMARY KEY ("id")
);
