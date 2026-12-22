-- Runde „Private Punkte und feste Geräte-Rotation“:
-- Tägliche Aufgaben geben 1 Punkt, private Aufgaben 2 Punkte (weniger als
-- vergleichbare gemeinsame Aufgaben mit 3 oder mehr). Dieselbe Regel steht in
-- lib/pointsRules.ts und wird vom Seed angewendet.
UPDATE "Task"
SET "points" = 1
WHERE "rhythm" = 'daily';

UPDATE "Task"
SET "points" = 2
WHERE "scope" = 'PRIVATE' AND "rhythm" <> 'daily';

-- Bestehende Erledigungen dieser Aufgaben ziehen mit, damit die laufende Woche
-- und der Verlauf dieselben Punkte zeigen wie neue Erledigungen.
UPDATE "TaskCompletion" AS c
SET "points" = CASE
    WHEN t."rhythm" = 'daily' THEN 1
    ELSE 2
END
FROM "Task" AS t
WHERE c."taskId" = t."id"
  AND c."points" = 0
  AND (t."rhythm" = 'daily' OR t."scope" = 'PRIVATE');
