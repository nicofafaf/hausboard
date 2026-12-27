# Baustein 1: Eine Müllquelle

Stand: 27. Dezember 2026 · Branch `freebuff/stand-2026-12-22`.

## Was vorher doppelt war

- `/tag`, `/haus`, `/tv/muell`, `/sonntag` lasen `WasteAppointment` + `WasteCycle`
  (`lib/muell/store.ts`, reine Regeln in `lib/muell/karte.ts`).
- `/muell`, `/woche`, `/kalender`, `/tv/erinnerung`, `/tv/erinnerung/abend`,
  `/tv/uebersicht`, Kalender-Abo, Push und Backup lasen `WasteSchedule`
  (Regeln in `lib/haushalt/waste.ts`).
- Der Abruf der echten Termine (`lib/haushalt/wasteSync.ts`) schrieb in
  `WasteSchedule.termsJson`.

Ein im Verwaltungs-Tab gepflegter Termin erschien deshalb nicht auf `/muell`,
`/woche`, `/kalender` oder in der TV-Erinnerung. Umgekehrt fehlten dort
gepflegte Termine auf der Müllkarte.

## Was jetzt gilt

**Einzige Quelle: `WasteAppointment` (Einzeltermine) und `WasteCycle`
(Rhythmus je Müllart).** Beide Welten lesen daraus:

| Leser | Weg | Ausnahmen (`WasteException`) |
| --- | --- | --- |
| `/tag`, `/haus`, `/tv/muell`, `/sonntag` | `loadMuellKarte` → `expandMuell` → `buildMuellKarte` | in `expandMuell` angewendet |
| `/muell`, `/woche`, `/kalender`, TV-Erinnerung, Übersicht, Push, ICS-Abo, Backup-JSON | `listWasteSchedules` → `buildLegacySchedules` → bisherige Logik (`wasteOccurrences`, `buildWasteView`) | in `wasteOccurrences` angewendet |

Die Brücke ist rein und testbar: `lib/muell/eineQuelle.ts`
(`expandMuell`, `applyMuellExceptions`, `buildLegacySchedules`),
Tests in `lib/muell/eineQuelle.test.ts`.

Schreibwege:

- Admin-Tab „Müll“ (`/verwalten`, `components/verwalten/MuellManager.tsx`)
  schreibt wie bisher in `WasteAppointment` / `WasteCycle`.
- Externer Abruf (`saveWasteSourceTerms`) schreibt jetzt in
  `WasteAppointment` (je Müllart alte Termine ersetzen, dann neue anlegen) und
  entfernt den Rhythmus dieser Müllart. Arten außerhalb der Müllkarte
  (`schadstoff`, `sonstiges`) werden nicht übernommen.
- Alte Aktionen `saveWasteSchedule` / `deleteWasteSchedule` schreiben ebenfalls
  in die neue Quelle (Rhythmus → `WasteCycle`, „einmalig“ → ein Termin).
- Bestätigungen (`WasteConfirmation`) und Ausnahmen (`WasteException`) bleiben
  unverändert; sie hängen an Müllart + Datum, nicht an einer Tabelle.

## Migration

`prisma/migrations/20261227120000_muell_eine_quelle/migration.sql`

1. `WasteSchedule` mit `source = 'API'`: aktive Tage aus `termsJson` werden
   `WasteAppointment` (nur `rest`, `bio`, `papier`, `gelb`).
2. `WasteSchedule` von Hand mit `weekly` / `every_2_weeks` / `every_4_weeks`:
   Zeile wird `WasteCycle`.
3. `WasteSchedule` von Hand mit `once`: Stichtag wird ein `WasteAppointment`.

Nichts wird gelöscht: `WasteSchedule` bleibt als Archiv liegen und wird von
der App nicht mehr gelesen. `schadstoff` / `sonstiges` bleiben nur im Archiv.
Die Migration ist idempotent (`ON CONFLICT DO NOTHING`).

## Prüfung (27.12.2026, lokaler Produktions-Build, eigene Postgres)

- `npx tsc --noEmit`: 0 Fehler. `npm run build`: erfolgreich.
- Vitest: neue `lib/muell/eineQuelle.test.ts` grün (5 Tests); alle Müll-, Waste-,
  Reminder-, Feed- und Backup-Tests grün (76 Tests). Voller Lauf: 1803 grün,
  6 rot – alle 6 auch ohne diese Änderung rot (Avatar3D-Farbe, Icon-Anzahl 60,
  Design-Token-CSS, Push-Text-Link, Familien-Code-Link, Heute-Link).
- Migration auf leerer Datenbank (`prisma migrate deploy`): alle Migrationen
  grün. Migration mit Altbestand (API-Termine mit inaktivem Tag, Rhythmus
  weekly, einmaliger Termin, `schadstoff`, vorhandener Doppeltermin): aktive
  Termine und Rhythmus korrekt übernommen, `schadstoff` nur im Archiv, alle 4
  Archivzeilen erhalten.
- Playwright (Chromium, 390×844 Handy und 1920×1080 BRAVIA-TV): Im
  Verwaltungs-Tab „Müll“ Restmüll für heute angelegt → `/tag`, `/woche`,
  `/muell` (Server-HTML) und `/tv/muell` zeigen „Restmüll · Heute/Sonntag“.
  Dann Termin gelöscht und „Gelber Sack“ für heute angelegt → alle vier
  Seiten zeigen „Gelber Sack · Heute“ und keinen Restmüll mehr. Kalender-Abo
  (`loadCalendarInput`) liefert denselben Termin (`gelb`, 2026-12-27).
  Rohwerte: `screenshots/baustein-1/messwerte.json`, 0 Fehler.
- Screenshots angesehen: `screenshots/baustein-1/tv-muell-gelb-1920.png`,
  `tag-gelb-390.png`, `woche-gelb-390.png`, `verwalten-muell-gelb-390.png`
  (sowie die jeweiligen `rest`-Fassungen).
- Hinweis zur Testumgebung: Im Sandbox-Chromium stürzt der Renderer beim
  Aufruf von `/muell` ab (auch ohne Daten, unabhängig von Art/Kind-Daten);
  `/muell` wurde deshalb über das Server-HTML mit Sitzungs-Cookie geprüft und
  nicht als Screenshot. `/haus` zeigt aktuell keinen Müll-Abschnitt, `/kalender`
  ist die Abo-Seite; dort wurde das Kalender-Abo direkt geprüft.

## Offen

- `loadMuellAdminData` (Admin-Liste im Verwaltungs-Tab) zeigt weiter die rohen
  Einträge ohne Ausnahmen; die Vorschau darunter (`view`) kommt aus
  `loadMuellAdminData` → `buildMuellKarte` und wendet Ausnahmen noch nicht an.
  Sichtbar wird der Unterschied nur, wenn jemand im alten Ausnahme-Formular auf
  `/muell` einen Termin verschiebt.
- Das alte JSON-Backup (`loadBackupData`) enthält weiterhin die abgeleiteten
  `wasteSchedules`; eine vollständige Sicherung/Wiederherstellung läuft über
  `pg_dump` / `pg_restore` und deckt die neuen Tabellen mit ab.
- Die alte Tabelle `WasteSchedule` kann in einer späteren Runde nach einer
  Aufbewahrungsfrist entfernt werden.
