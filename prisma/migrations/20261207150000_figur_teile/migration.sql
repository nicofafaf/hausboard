-- Gewählte 3D-Teile an der Person: Körper, Frisur, Bart, Augenbrauen.
-- Je ein Bezeichner aus lib/characters/assets.ts; NULL heißt Vorgabe aus dem Seed.
ALTER TABLE "Person" ADD COLUMN "bodyStyle" TEXT;
ALTER TABLE "Person" ADD COLUMN "hairStyle" TEXT;
ALTER TABLE "Person" ADD COLUMN "beardStyle" TEXT;
ALTER TABLE "Person" ADD COLUMN "browsStyle" TEXT;
