-- Runde 28, Welle W: Profil beim ersten Start (Name, Gesicht, Farbe).
-- Leer heißt: neuer Mensch, der beim nächsten Anmelden einmalig sein Profil baut.
ALTER TABLE "Person" ADD COLUMN "profileDoneAt" TIMESTAMP(3);
