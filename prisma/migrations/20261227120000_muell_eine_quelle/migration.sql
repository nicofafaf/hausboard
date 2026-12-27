-- Baustein 1 „Eine Müllquelle“ (27.12.2026).
-- Übernimmt alle vorhandenen Daten aus dem alten Müllplan (WasteSchedule) in
-- die Müllkarte (WasteAppointment + WasteCycle). WasteSchedule bleibt als
-- Archiv liegen und wird von der App nicht mehr gelesen. Keine Daten werden
-- gelöscht.

-- 1) Echte Termine einer Quelle (source = 'API'): aktive Tage als Einzeltermine.
INSERT INTO "WasteAppointment" ("id", "kind", "date", "createdAt")
SELECT
    md5(random()::text || clock_timestamp()::text || (t.term ->> 'date')),
    s."kind",
    (t.term ->> 'date'),
    CURRENT_TIMESTAMP
FROM "WasteSchedule" s
CROSS JOIN LATERAL jsonb_array_elements(
    COALESCE(NULLIF(s."termsJson", '')::jsonb, '[]'::jsonb)
) AS t(term)
WHERE s."kind" IN ('rest', 'bio', 'papier', 'gelb')
  AND s."source" = 'API'
  AND COALESCE(((t.term ->> 'active'))::boolean, true) = true
  AND (t.term ->> 'date') ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
ON CONFLICT ("kind", "date") DO NOTHING;

-- 2) Rhythmus von Hand (Kein API): Takt als WasteCycle.
INSERT INTO "WasteCycle" ("kind", "rhythm", "startOn", "updatedAt")
SELECT s."kind", s."rhythm", s."startOn", CURRENT_TIMESTAMP
FROM "WasteSchedule" s
WHERE s."kind" IN ('rest', 'bio', 'papier', 'gelb')
  AND s."source" <> 'API'
  AND s."rhythm" IN ('weekly', 'every_2_weeks', 'every_4_weeks')
ON CONFLICT ("kind") DO NOTHING;

-- 3) Rhythmus „einmalig“: ein einzelner Termin am Stichtag.
INSERT INTO "WasteAppointment" ("id", "kind", "date", "createdAt")
SELECT
    md5(random()::text || clock_timestamp()::text || s."startOn"),
    s."kind",
    s."startOn",
    CURRENT_TIMESTAMP
FROM "WasteSchedule" s
WHERE s."kind" IN ('rest', 'bio', 'papier', 'gelb')
  AND s."source" <> 'API'
  AND s."rhythm" = 'once'
  AND s."startOn" ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
ON CONFLICT ("kind", "date") DO NOTHING;

-- Hinweis: „schadstoff“ und „sonstiges“ kennt die Müllkarte nicht. Falls solche
-- Zeilen im alten Plan stehen, bleiben sie unverändert in WasteSchedule
-- (Archiv) und werden nicht in die Müllkarte übernommen.
