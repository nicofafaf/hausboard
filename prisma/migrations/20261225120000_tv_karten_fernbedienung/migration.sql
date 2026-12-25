-- Karten-Fernbedienung: Modus (Kartenstart oder alte Bereiche) und die letzte
-- Navigationsanweisung (Karte öffnen, Start, Zurück) für den TV.
ALTER TABLE "TvRemoteState" ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'areas';
ALTER TABLE "TvRemoteState" ADD COLUMN "nav" TEXT;
