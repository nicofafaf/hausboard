-- Dringend-Kennzeichen für die Einkaufsliste.
-- Idempotent: ein zweiter Lauf ändert nichts und verliert keine Daten.
ALTER TABLE "ShoppingItem" ADD COLUMN IF NOT EXISTS "priority" BOOLEAN NOT NULL DEFAULT false;
