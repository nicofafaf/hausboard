# Messwerte Runde 9 „Dein Tag, Müllkarte und Sonntagsritual“

Messdatum: Dienstag, 22.12.2026; Sonntag simuliert mit
`HB_NOW=2026-12-27T10:00:00+01:00`.
Basis: `origin/freebuff/runde-taler` (Commit `a08de51`), Branch `freebuff/runde-deintag`.
`main` unverändert, kein Deploy.

Gemessen mit Playwright (Chromium) gegen den Produktions-Build
(`node .next/standalone/server.js`) auf `127.0.0.1:3111` (echtes Datum, Dienstag)
und `127.0.0.1:3112` (`HB_NOW`, Sonntag), lokale eingebettete Postgres (Port 5591,
Datenbank `r9app`). Daten über `prisma/seed.ts` und die echten Formulare
(Müll-Termine und Budget am Handy eingetragen, Aufgaben abgehakt).
Rohwerte: `screenshots/runde-deintag/messwerte-teil1.json`,
`messwerte-teil2.json` (Schlusslauf) und `messwerte-teil2-erstlauf.json`
(erster Sonntagslauf mit frischer Buchung).
Skripte: `tmp/r9-e2e.mjs`, `tmp/r9-sun.mjs`, `tmp/r9-pg.mjs`.
Alle Screenshots wurden angesehen.

## 1. Maße: kleinster Text, kleinste Taste, Scrollen

Alle sichtbaren Texte (ohne SVG) und alle sichtbaren Tasten/Links/Eingaben gemessen.

| Ansicht | Viewport | kleinster Text | unter Grenze | kleinste Taste | unter Grenze | Scrollen (quer / hoch) |
|---|---|---:|---:|---|---:|---|
| `/tag` leerer Müllzustand (Di) | 390×844 | 16 px (Datum) | 0 (< 16 px) | 48×48 px (Zurück) | 0 (< 44 px) | nein / nein (844 von 844) |
| `/tag` mit Müllkarte (Di) | 390×844 | 16 px | 0 | 48×48 px | 0 | nein / nein (844 von 844) |
| `/tag` am Sonntag (Sonntags-Hinweis) | 390×844 | 16 px | 0 | 48×48 px | 0 | nein / nein (844 von 844) |
| `/sonntag` Schritt 1 Abschluss | 390×844 | 16 px | 0 | 48×48 px | 0 | nein / nein (844 von 844) |
| `/sonntag` Schritt 2 Rückblick | 390×844 | 16 px | 0 | 48×48 px | 0 | nein / nein (844 von 844) |
| `/sonntag` Schritt 3 Budget | 390×844 | 16 px | 0 | 48×48 px | 0 | nein / nein (844 von 844) |
| `/sonntag` Schritt 4 Ausblick | 390×844 | 16 px | 0 | 48×48 px | 0 | nein / nein (844 von 844) |
| `/tv/muell` leer | 1920×1080 | 28 px (Zurück) | 0 (< 28 px) | 146×56 px | 0 (< 44 px) | nein / nein (1080 von 1080) |
| `/tv/muell` mit Terminen | 1920×1080 | 28 px | 0 | 146×56 px | 0 | nein / nein (1080 von 1080) |
| `/tv/sonntag` Schritte 1–4 | 1920×1080 | 28 px (Abschluss) | 0 | 160×64 px | 0 | nein / nein (1080 von 1080) |
| `/tv/muell` kleiner TV | 1280×720 | 28 px | 0 | 146×56 px | 0 | nein / nein (720 von 720) |
| `/tv/sonntag` Schritt 1 + 4, kleiner TV | 1280×720 | 28 px | 0 | 160×56 px | 0 | nein / nein (720 von 720) |

- Kein Überlauf in `.mtv`/`.stv` (`ueberlauf: []`), kein horizontales Scrollen.
- Konsolenfehler: **0** in Teil 1 (Dienstag) und **0** in Teil 2 (Sonntag).

## 2. „Dein Tag“ (`/tag`)

- Kopf: „Hallo Nico“, Dienstag 22.12.; Kacheln „5 Punkte diese Woche“, „10 Taler“,
  „Spülmaschine · Gerät diese Woche“ (KW 52). Selina: „Waschmaschine“, Lukas: „frei“.
- Aufgabe abgehakt: „Garten / Stellplatz / Vorgarten“ (5 Punkte), ein Tipp →
  Wochenpunkte 0 → 5, Aufgabe steht abgesetzt unter „erledigt“, Zähler 16 → 15 offen.
- „Als Nächstes“ zeigt die nächste offene Aufgabe (überfällig zuerst), darunter der
  Müll-Hinweis („Morgen · Restmüll“, am Sonntag „in 2 Tagen · Papier“, leer
  „Keine Termine gepflegt“).
- Kurz halten: bei 15–16 heute fälligen Aufgaben stehen die ersten 3 direkt da,
  der Rest klappt über „Alle N Aufgaben zeigen“ auf (Details). Standardansicht
  endet bei 844 px auf 390×844. Aufgeklappt scrollt die Seite.
- Einstieg: Startseite und `/haus` zeigen die Kachel „Dein Tag · Aufgaben, Müll, Taler“.
  Am Sonntag zusätzlich „Sonntagsritual · Woche abschließen und Rückblick“ auf der
  Startseite und ein Banner auf `/tag`; am Dienstag ist der Hinweis nicht da (0).

## 3. Müllkarte und Admin-Pflege

- Ohne Einträge: `/tag` und `/haus` zeigen „Keine Termine gepflegt.“ mit Knopf
  „Termine nachtragen“ (`/verwalten?tab=muell`); `/tv/muell` zeigt riesig
  „Keine Termine gepflegt“ und „Termine im Verwalten nachtragen.“ Keine erfundenen Termine.
- `/verwalten`: 5 Tabs (Personen, Räume, Aufgaben, Zugang, Müll). Über das Formular
  angelegt: Restmüll 23.12., Bioabfall 24.12., Papier 29.12., Gelber Sack 30.12.;
  Löschen geprüft (5 → 4 Termine). Rhythmus Restmüll „Jede Woche ab 23.12.“
  gespeichert („Gilt: Jede Woche ab 23.12.“).
- Vorausrechnung ohne Raten: weekly ab 23.12. → 23.12., 30.12., 06.01., 13.01., 20.01.
  `/tv/muell` „Danach“: Mi 30.12. (Restmüll + Gelber Sack), Mi 06.01., Mi 13.01., Mi 20.01.
- `/tag` danach: „Mittwoch 23.12. Restmüll“, darunter „Do 24.12. Bio“, „Di 29.12. Papier“
  und „Noch 2 weitere Termine“; `/haus` zeigt alle 4 folgenden Termine.
- `/tv/muell` am Sonntag: „Dienstag 29.12. Papier“ riesig (128 px Wochentag, 96 px
  Datum, 40 px Art), „in 2 Tagen“; Farben je Art aus `--waste` (Rest #d08a58,
  Bio #79b58a, Papier #75a7d6, Gelb #d6bd58).

## 4. Sonntagsritual (`/sonntag`, `/tv/sonntag`)

- Schritt (a) Abschluss KW 52 · 21.12.–27.12.: **10 Taler gutgeschrieben**
  (Nico 5 Punkte · 10 Taler, Selina 0, Lukas 0), kein gemeinsamer Bonus, weil nicht
  alle drei ihren Anteil hatten. Buchung: `wochenbonus:2026-W52:nico` mit 10 Talern
  (erster Lauf: vor dem Ritual 0 Einträge, nach dem Öffnen 1 Eintrag / 10 Taler).
- Kein Doppelbuchen: Klick „Woche abschließen“ → `gebucht=0`, Hinweis „Woche
  abgeschlossen – nichts doppelt gebucht.“, Einträge unverändert 1 / 10 Taler;
  zweiter Klick ebenso. Genutzt wird `ensureWeeklyTalerBonus` (eindeutiger `ref`),
  am Sonntag für die laufende Woche (`sonntagRitualDay`: Sonntag → Montag danach).
- Schritt (b) Rückblick: Punkte 5, Ausgaben 0,00 €, Gespart 0,00 €, Balken
  „0,00 € von 50,00 €“ (0 %), Hinweis „Noch keine Ausgabe eingetragen. Die Zahlen
  bleiben ehrlich 0.“
- Schritt (c) Budget: ohne Budget „Noch kein Wochenbudget gesetzt“; Eingabe „abc“ →
  „Bitte ein gültiges Budget eingeben, z. B. 150.“; Eingabe 150 → `Setting
  mealBudgetCents = 15000`, Weiterleitung `?schritt=3&budget=1`, Hinweis „Budget für
  die neue Woche gespeichert.“; beim erneuten Öffnen ist 150 vorbelegt.
- Schritt (d) Ausblick KW 53 · 28.12.–03.01.: Rotation Spülmaschine Selina,
  Waschmaschine Lukas, Frei Nico; Müll Di 29.12. Papier, Mi 30.12. Restmüll +
  Gelber Sack.
- `/tv/sonntag`: 4 Bereiche, einer pro Bildschirm. Weiter/Zurück, Wischen
  (Schritt 4 → 3) und Pfeiltaste rechts (3 → 4) geprüft. Weiches Einblenden
  (`stvIn 420 ms`, `stvBar 700 ms`, `CountUp`), Messing-Fortschrittsbalken,
  keine Konfetti, kein Neon.
- Fernbedienung: unter „TV-ANSICHTEN“ zwei neue Tasten „Müllkarte“ und „Sonntag“
  (die 7 bisherigen Bereiche unverändert). Vorschau am Handy zeigte der Reihe nach:
  „Dienstag, 29.12. · Papier“ / „Nächster Termin“,
  „Woche abschließen · KW 52“ / „10 Taler gutgeschrieben“,
  „Wochenrückblick · KW 52“ / „5 Punkte · 0,00 € ausgegeben · 0,00 € gespart“,
  „Essensbudget für die neue Woche“ / „150,00 € pro Woche gesetzt“,
  „Ausblick · KW 53“ / „Geräte-Rotation und Müll der neuen Woche“.
  „Zurück“ in der Fernbedienung führt den TV wieder auf `/tv/buehne`.

## 5. Prüfungen

- `npx tsc --noEmit`: 0 Fehler.
- `npm test`: **232 Dateien, 1625 Tests** grün (neu: `lib/muell/karte.test.ts`,
  `lib/deintag/deintag.test.ts`, `lib/tv/remotePages.test.ts`). Bestehende Tests
  unverändert grün; einzige angepasste Erwartung: `lib/tv/buehne.test.ts` zählt
  jetzt 11 TV-Zustände inklusive `tvmuell` und `tvsonntag`.
- `npm run build`: erfolgreich (u. a. `/tag`, `/sonntag`, `/tv/muell`, `/tv/sonntag`).
- Migrationen in leerem Schema:
  - `prisma migrate deploy` auf leerer Datenbank `r9mig`: alle Migrationen inklusive
    `20261222210000_runde_deintag` erfolgreich.
  - `prisma migrate reset --force --skip-generate --skip-seed` auf leerer Datenbank
    `r9reset`: Exit 0, 38 Migrationen angewendet, Tabellen `WasteAppointment` und
    `WasteCycle` vorhanden, Indizes `WasteAppointment_kind_date_key` (unique) und
    `WasteAppointment_date_idx`.

## 6. Screenshots (`screenshots/runde-deintag/`)

1. `00-tv-muell-leer-1920.png` – `/tv/muell` leer: „Keine Termine gepflegt“
2. `01-handy-tag-leer-390.png`, `01b-…-full-390.png` – `/tag` leerer Müllzustand
3. `02-handy-tag-abgehakt-390.png` – Aufgabe abgehakt, Punkte 5
4. `03-handy-start-390.png` – Startseite Dienstag mit Kachel „Dein Tag“
5. `04-handy-haus-leer-390.png` – `/haus` mit Kachel und leerer Müllkarte
6. `05-handy-verwalten-muell-leer-390.png`, `06-…-390.png` – Admin-Tab „Müll“ leer und gepflegt
7. `07-handy-tag-mit-muell-390.png`, `07b-…-full-390.png` – `/tag` mit Müllkarte
8. `08-handy-haus-mit-muell-390.png` – `/haus` mit voller Müllkarte
9. `09-handy-start-sonntag-390.png` – Startseite Sonntag mit Sonntags-Hinweis
10. `10-handy-tag-sonntag-390.png` – `/tag` Sonntag mit Banner
11. `11-handy-sonntag-abschluss-390.png` – Schritt 1, 10 Taler gutgeschrieben
12. `12-handy-sonntag-rueckblick-390.png` – Schritt 2, Punkte/Ausgaben/Gespartes
13. `13-handy-sonntag-budget-390.png` – Schritt 3, Budget 150 €
14. `14-handy-sonntag-ausblick-390.png` – Schritt 4, Rotation und Müll
15. `15-tv-muell-1920.png` – `/tv/muell` mit nächstem Termin riesig
16. `16-handy-fernbedienung-390.png` – Fernbedienung mit „TV-ANSICHTEN“ und Vorschau
17. `17-tv-sonntag-abschluss-1920.png` bis `20-tv-sonntag-ausblick-1920.png` – 4 TV-Schritte
18. `21-tv-muell-1280x720.png`, `22-tv-sonntag-ausblick-1280x720.png` – kleiner TV

## 7. Offen

- `/tag` zeigt bei sehr vielen heute fälligen Aufgaben (hier 15–16) standardmäßig
  drei und klappt den Rest auf; aufgeklappt scrollt die Seite.
- Das Sonntagsritual bucht die Woche beim Öffnen über die bestehende
  `loadTalerWeek`-Logik; der Knopf „Woche abschließen“ bestätigt idempotent.
- Kein Export, kein Push-Hinweis, kein Import externer Abfuhrtermine; Pflege nur
  für Admins. Termine außerhalb des 120-Tage-Horizonts werden nicht angezeigt.
