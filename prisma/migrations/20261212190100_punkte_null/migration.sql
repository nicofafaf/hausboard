-- Tägliche und private Aufgaben bringen keine Punkte (awardedPoints = 0).
-- Der Katalog trägt dort bewusst 0; die erste Migration hat sie auf 1
-- gehoben. Hier zurück auf 0, samt ihrer Erledigungen.
UPDATE "Task"
SET "points" = 0
WHERE "rhythm" = 'daily' OR "scope" = 'PRIVATE';

UPDATE "TaskCompletion"
SET "points" = 0
WHERE "taskId" IN (SELECT "id" FROM "Task" WHERE "rhythm" = 'daily' OR "scope" = 'PRIVATE');

UPDATE "TaskCompletion"
SET "points" = 0
WHERE "points" < 0;
