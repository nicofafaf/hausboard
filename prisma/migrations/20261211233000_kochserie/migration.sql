-- Kochserie: eine Zeile je Woche mit mindestens einem gekochten Gericht.
CREATE TABLE "CookedWeek" (
    "weekKey" TEXT NOT NULL,
    "cookedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "count" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "CookedWeek_pkey" PRIMARY KEY ("weekKey")
);
