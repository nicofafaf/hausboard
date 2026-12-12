-- „Am TV zeigen“ schickt die neue Zählung mit: offen und „muss heute weg“.
-- Der TV rechnet weiter selbst aus der Datenbank; die Spalten zeigen nur,
-- was das Handy zuletzt mitgesendet hat.
ALTER TABLE "TvStage" ADD COLUMN "openCount" INTEGER;
ALTER TABLE "TvStage" ADD COLUMN "mustCount" INTEGER;
