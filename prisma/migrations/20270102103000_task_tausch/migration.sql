-- Welle W5 – Tausch: beide Personen bestätigen die Anfrage.
ALTER TABLE "TaskHandover" ADD COLUMN "fromConfirmedAt" TIMESTAMP(3);
ALTER TABLE "TaskHandover" ADD COLUMN "toConfirmedAt" TIMESTAMP(3);
