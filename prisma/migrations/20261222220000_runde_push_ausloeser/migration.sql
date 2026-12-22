-- Runde 12: fünf Push-Auslöser je Person. Vorgabe an, damit bestehende
-- Einstellungen weiter wirken; abschalten geht in den Einstellungen.
ALTER TABLE "PushPref" ADD COLUMN "dueToday" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PushPref" ADD COLUMN "weekDraw" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PushPref" ADD COLUMN "tvFree" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PushPref" ADD COLUMN "budget" BOOLEAN NOT NULL DEFAULT true;
