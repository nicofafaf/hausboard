-- Baustein „Datenlücken schließen“ (28.12.2026).
-- Der alte Müllplan `WasteSchedule` ist seit 20261227120000 in die Müllkarte
-- (WasteAppointment + WasteCycle) übernommen und wird von der App nicht mehr
-- gelesen. Die Tabelle bleibt als Archiv erhalten, damit nichts verloren geht;
-- sie heißt jetzt eindeutig `WasteScheduleArchiv` und hat kein Prisma-Modell.
ALTER TABLE "WasteSchedule" RENAME TO "WasteScheduleArchiv";
COMMENT ON TABLE "WasteScheduleArchiv" IS
  'Stillgelegter Altbestand des Müllplans (vor 20261227120000). App liest nur WasteAppointment + WasteCycle.';
