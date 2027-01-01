-- W5 P5: Erinnerung 18 Uhr je Person abschaltbar (Vorgabe an).
ALTER TABLE "PushPref" ADD COLUMN "erinnerung18" BOOLEAN NOT NULL DEFAULT true;
