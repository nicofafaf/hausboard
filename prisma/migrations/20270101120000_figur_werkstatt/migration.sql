-- Welle W3 – Figuren-Werkstatt: gespeicherte Figur als JSON mit Versionsfeld.
-- Nur Reglerwerte und Teile-Kennungen, nie ein Bild.
ALTER TABLE "Person" ADD COLUMN "figurJson" TEXT;
