-- Runde Dein Tag: vom Admin gepflegte Abfuhrtermine (WasteAppointment) und
-- optionale Rhythmen je Müllart (WasteCycle). Keine externe Quelle; ohne
-- Einträge bleibt die Müllkarte ehrlich leer.

-- CreateTable
CREATE TABLE "WasteAppointment" (
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WasteAppointment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WasteCycle" (
    "kind" TEXT NOT NULL,
    "rhythm" TEXT NOT NULL,
    "startOn" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WasteCycle_pkey" PRIMARY KEY ("kind")
);

-- CreateIndex
CREATE INDEX "WasteAppointment_date_idx" ON "WasteAppointment"("date");

-- CreateIndex
CREATE UNIQUE INDEX "WasteAppointment_kind_date_key" ON "WasteAppointment"("kind", "date");
