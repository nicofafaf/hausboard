# Messwerte Runde „Wochenzug mit Zieh-Animation“

Datum: 22.12.2026
Basis: `origin/freebuff/runde-rotation` (Commit `773f6e3`), eigener Branch `freebuff/runde-wochenzug`.
Gemessen mit Playwright (Chromium Headless Shell) auf dem lokalen Produktions-Build
(`next start`, Port 3011) mit lokaler Postgres-Datenbank (embedded Postgres, Port 5436),
Seed aus `data/tasks.json`, angemeldet als Nico (`ADMIN`) mit gekoppeltem Testhandy
(`TvRemote`, Person Nico). Kein Live-Deploy, `main` unverändert.

Rohwerte: `screenshots/runde-wochenzug/messwerte.json`.

## 1. Ablauf am TV (KW 52, 2026-W52)

| Schritt | Dauer | Hinweis |
|---|---:|---|
| Klick „Ja, jetzt ziehen“ bis TV `intro` | 816 ms | TV fragt den Stand alle 500 ms ab |
| `intro` bis `result` (3 Personen) | 6.714 ms | nur die Animation |
| Gesamt vom Klick bis Ergebnis | 7.530 ms | Grenze etwa 25 s → deutlich darunter |
| Karte tritt ein / dreht / fliegt / landet | 0,45 s / 0,60 s / 0,65 s / 0,30 s | jeder Schritt 0,3 bis 0,8 s |
| „Überspringen“-Taste | 33 ms | jederzeit sichtbar, 64 px hoch |
| OK auf der Fernbedienung | 816 ms | zwei HTTP-Befehle (Bereich `zug`, dann OK) |
| „Bewegung reduzieren“ (`prefers-reduced-motion: reduce`) | 157 ms | direkt `result`, `data-reduced="true"`, keine Übergänge |

Ablauf: dunkler Raum mit drei Lichtsäulen (Nico, Selina, Lukas). Jede Person zieht
nacheinander eine Karte, die Karte dreht sich, zeigt Name, Punkte und ihre gemeinsamen
Aufgaben und fliegt in die eigene Lichtsäule. Danach steht die Verteilung ruhig im Bild:
pro Person alle Aufgaben mit Punkten, Gesamtpunkte und der Gerätedienst aus
`deviceRotation` (Spülmaschine, Waschmaschine oder Frei).

## 2. Ergebnis und Fairness (KW 52)

Lauf 1 und Lauf 2 (Neustart) liefern eine andere Verteilung, jeweils mit gleichem Seed
je Woche und Lauf (`2026-W52#1`, `2026-W52#2`).

| Person | Punkte Lauf 1 | Punkte Lauf 2 | Aufgaben Lauf 2 (gemeinsam + privat) | Gerät |
|---|---:|---:|---|---|
| Nico | 15 | 15 | Große Küchenreinigung (5), Hobbyraum (3), Bad UG (1) + Bad komplett, Flur privat, Staubsaugen/Bett machen (je 2, privat) | Spülmaschine |
| Selina | 15 | 15 | Garten / Stellplatz / Vorgarten (5), Gäste-WC EG & UG komplett (3), Waschküche (1) + Bad komplett, Flur privat, Staubsaugen/Bett machen (je 2, privat) | Waschmaschine |
| Lukas | 15 | 15 | Flur & Treppenhaus (3), Gästezimmer (3), Große Wohnzimmerreinigung (3) + Ankleideraum, Bad komplett, Staubsaugen/Bett machen (je 2, privat) | Frei |

- Punkteabstand (größter minus kleinster Wert): **0** in beiden Läufen (je 15 Punkte).
- Gemeinsame Wochenaufgaben: 9 Aufgaben, jede genau einmal vergeben; Punkte 5/5/3/3/3/3/3/1/1.
- Private Wochenaufgaben: bleiben bei ihren Besitzern (Nico/Selina: Schlafzimmer, Bad, Flur;
  Lukas: Zimmer, Bad, Ankleideraum).
- Geräte-Rotation unverändert: Spülmaschine Nico, Waschmaschine Selina, Frei Lukas
  (`deviceRotationForWeek`, 3-Wochen-Takt, `(52−1) mod 3 = 0`).

Datenbank nach dem Playwright-Lauf:

| Lauf | ID | Seed | Angelegt von | Zuteilungen | Datum |
|---|---|---|---|---:|---|
| 1 | `cmxys06b90024nj3n6qa6uswx` | `2026-W52#1` | nico | 18 | 2026-12-22T14:05:14.613Z |
| 2 | `cmxys0dkr002nnj3nbbbj5og7` | `2026-W52#2` | nico | 18 | 2026-12-22T14:05:24.026Z |

Beide Läufe stehen in `WeekDraw`/`WeekDrawAssignment`, Lauf 1 bleibt unverändert, die
Verteilungen unterscheiden sich. Ein dritter Lauf wird abgelehnt (409), ohne Bestätigung
abgelehnt (400).

## 3. Reproduzierbarkeit und Konsistenz

| Prüfung | Ergebnis |
|---|---|
| TV neu laden nach dem Zug | `data-phase="result"` sofort, gleiche `drawId`, gleiche Zuteilungen (`sameDrawId: true`, `sameAssignments: true`) |
| Gleiche Woche, gleicher Lauf (Unit-Test) | `computeWeekDraw` zweimal identisch, Seed fest `2026-W52#1` |
| `/woche` zeigt alle Aufgaben des gespeicherten Zugs | ja (`wocheHasAllTasks: true`) |
| `/haus` zeigt alle Aufgaben des gespeicherten Zugs | ja (`hausHasAllTasks: true`) |
| TV-Plan `/woche` Seite „Zug“ zeigt Punkte und alle Aufgaben | ja (`tvPlanHasAllTasks: true`) |
| TV-Ergebnis zeigt alle Aufgaben | ja (`tvResultHasAllTasks: true`) |
| Fernbedienung Bereichstaste „Zug“ | setzt `TvStage.stage = "zug"`, `focus = "zug"` |

## 4. Darstellung und Bedienbarkeit

| Ansicht | Gerät | Kleinster Text | Text unter Grenze | Scrollen | Ziele |
|---|---|---|---|---|---|
| `/tv/zug` Ergebnis | 1920×1080 | 28 px | 0 unter 28 px | Dokument 1080 = 1080, `.tvzug` 1920×1080 = 1080, jede Säule 930 = 930 | „Nochmal ansehen“ 301×64 px; „Überspringen“ 64 px hoch |
| `/tv/zug` leer | 1920×1080 | 28 px | 0 unter 28 px | keins | – |
| `/tv/zug` reduziert | 1920×1080 | 28 px | 0 unter 28 px | keins | Ergebnis direkt sichtbar |
| TV-Plan Seite „Zug“ | 1920×1080 | 28 px | 0 unter 28 px | Dokument 1080 = 1080, `.wtv__stage` 796 = 796, Säulen 700 = 700 | Fußtasten 44 px |
| `/woche/zug` Ergebnis | 390×844 | 18 px | 0 unter 18 px | waagerecht 390 = 390, kein Überlauf | „Einmal neu ziehen“ 366×60 px |
| `/woche/zug` + Fernbedienung | 390×844 | 18 px | 0 unter 18 px | waagerecht 390 = 390 | Tasten 60 px hoch (CSS `min-height: 60px`, gleiche Klasse wie gemessen) |

Farben: `#0b0d10` Grund, `#c9a227` Messing, `#f2efe9` warmes Licht, `#9aa3ad` gedämpft.
Kein Konfetti, kein Neon, kein Glas, keine Emojis. Ton nutzt `lib/sound/tones.ts`
(`tvSwitch`, `done`), nur wenn Ton an ist, und zeigt sichtbar „Ton an“ bzw. „Ton aus“
mit Lautsprecher-Symbol.

## 5. Tests

- `npx tsc --noEmit`: 0 Fehler.
- `npm test`: 221 Testdateien, 1549 Tests grün (davon 10 neue in `lib/zug/wochenzug.test.ts`).
- `npm run build`: 0, Routen `/tv/zug` und `/woche/zug` im Build enthalten.
- Migration `20261222160000_wochenzug` in leerem Schema geprüft: legt `WeekDraw` und
  `WeekDrawAssignment` an.

Neue Tests in `lib/zug/wochenzug.test.ts`:
1. Nur Wochenaufgaben (`weekly`, `weekly_rotation`) kommen in den Zug.
2. Zwölf Wochen hintereinander: Punkteabstand ≤ 5 (mit Katalog exakt 0, je 15 Punkte
   in Woche 1), jede gemeinsame Aufgabe genau einmal, private bei ihren Besitzern,
   keine Wiederholung in den letzten zwei Wochen (`repeats = 0`).
3. Gleiche Woche und gleicher Lauf ergeben immer dieselbe Verteilung.
4. Wer in der Vorwoche viel hatte, bekommt diese Woche weniger (Punkteabstand bleibt ≤ 5).
5. Geräte-Rotation bleibt unverändert, Gerätedienste sind keine Zugaufgaben.
6. Gespeicherte Verteilung bestimmt `/woche` und `/haus` statt der alten Rotation.
7. Speicherung: Lauf 1, einmaliger Neustart mit Lauf 2, alter Lauf bleibt, dritter Lauf 409.
8. Start nur mit Bestätigung (400 ohne Bestätigung).
9. Rechte: null, Gast, FAMILY, FRIEND, TV → 403; Bewohner → erlaubt.
10. Anzeige aus gespeichertem Lauf mit Punkten und Gerätediensten.

## 6. Screenshots

Unter `screenshots/runde-wochenzug/`:

- `01-tv-leer-1920.png` – TV vor dem Zug, drei Lichtsäulen warten
- `02-handy-fernbedienung-zug-390.png` – Fernbedienung mit Bereichstaste „Zug“
- `03-handy-bestaetigung-390.png` – klare Bestätigung vor dem Start
- `04-tv-karte-zieht-1920.png` – Karte kommt verdeckt hoch
- `05-tv-karte-dreht-1920.png` – Karte dreht sich
- `06-tv-karte-fliegt-1920.png` – Karte zeigt Aufgaben und fliegt zur Person
- `07-tv-zwischenschritt-1920.png` – Nico gelandet, Selina zieht gerade
- `08-tv-ergebnis-1920.png` – ruhige Verteilung, Lauf 1
- `09-handy-zug-ergebnis-390.png` – `/woche/zug` mit Ergebnis und „Einmal neu ziehen“
- `10-handy-neustart-bestaetigung-390.png` – Bestätigung für den einmaligen Neustart
- `11-handy-neustart-ergebnis-390.png` – Lauf 2, Neustart verbraucht
- `12-tv-neustart-ergebnis-1920.png` – TV zeigt Lauf 2
- `13-tv-bewegung-reduziert-1920.png` – mit „Bewegung reduzieren“ direkt das Ergebnis
- `14-tv-plan-zug-1920.png` – TV-Plan `/woche`, Seite „Zug“
- `15-handy-woche-mit-zug-390.png` – `/woche` mit Wochenzug-Block
- `16-handy-haus-mit-zug-390.png` – `/haus` mit Wochenzug-Block
- `messwerte.json` – Rohwerte der Playwright-Messung

## 7. Offene Punkte

- Die Fernbedienungs-Vorschau „Am TV“ bleibt auf `/tv/zug` leer, weil nur die Bühne
  `/tv/buehne` ihren Bildschirm meldet; die Bereichstaste und der Zug selbst funktionieren.
  Das war nicht Teil dieser Runde.
- Kein Live-Deploy; live ist unverändert.
