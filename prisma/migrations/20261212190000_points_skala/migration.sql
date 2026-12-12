-- Aufwandspunkte auf die drei Stufen 1/3/5 bringen. Alte Aufgaben trugen
-- 5/10/15. Damit Wochensummen und Erwartung dieselbe Skala nutzen, wandern
-- auch die gespeicherten Erledigungen und Vorlagen mit. 1 und 3 bleiben stehen.
UPDATE "Task"
SET "points" = CASE
    WHEN "points" = 5 THEN 1
    WHEN "points" = 10 THEN 3
    WHEN "points" = 15 THEN 5
    WHEN "points" <= 2 THEN 1
    WHEN "points" <= 4 THEN 3
    ELSE 5
END
WHERE "points" NOT IN (1, 3);

UPDATE "TaskTemplate"
SET "points" = CASE
    WHEN "points" = 5 THEN 1
    WHEN "points" = 10 THEN 3
    WHEN "points" = 15 THEN 5
    WHEN "points" <= 2 THEN 1
    WHEN "points" <= 4 THEN 3
    ELSE 5
END
WHERE "points" NOT IN (1, 3);

UPDATE "TaskCompletion"
SET "points" = CASE
    WHEN "points" = 5 THEN 1
    WHEN "points" = 10 THEN 3
    WHEN "points" = 15 THEN 5
    WHEN "points" <= 2 THEN 1
    WHEN "points" <= 4 THEN 3
    ELSE 5
END
WHERE "points" NOT IN (1, 3);
