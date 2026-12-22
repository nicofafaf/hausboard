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


---

# Runde „TV-Fernbedienung Pro“ (Gesten am Handy, Fokus am TV)

Datum: 22.12.2026
Basis: `origin/freebuff/runde-taler` (`a08de51`), Branch `freebuff/tv-fernbedienung-pro`.
Gemessen mit Playwright (Chromium) gegen den lokalen Produktions-Build
(`next start`, `127.0.0.1:3027`) und embedded Postgres (Port 5452, Datenbank
`hausboard_pro`). Skript: `tmp/tv-pro-measure.mjs`, Rohwerte in
`screenshots/runde-tv-pro/messwerte.json`, Bilder `01`–`06` im selben Ordner.
Alle sechs Screenshots wurden angesehen.

## 1. Gesten auf der Touch-Fläche (Wischen, Tippen)

Fläche: 176 px hoch, `touch-action: none`, ein Finger wischt (Pfeil) oder tippt
(OK), zwei Finger nach unten senden Zurück. Reaktionszeit = Wisch-Ende bis
sichtbare Änderung am TV (Fokus im Dock).

- Messungen: 20 (5 Runden × 4 Richtungen).
- Reaktionszeit: **Mittel 44,5 ms**, Median 50 ms, min 15 ms, max 67 ms.
- Rohwerte (ms): 33, 32, 15, 67, 49, 32, 33, 66, 34, 16, 65, 65, 16, 50, 50,
  50, 67, 50, 65, 34.
- Trefferquote vier Richtungen: **20 von 20 (100 %)**, 0 Fehlauslösungen,
  0 Doppelsenden (Laufnummer je Geste genau +1).
- Tipp in die Mitte: Fokus Haushalt → OK öffnet `haushalt` (`tapOk: true`).
- Einheitstests decken kurze Wege (ab 24 px), Diagonale ohne klare Richtung
  (nichts senden), Tipp/Halten, zwei Finger nach unten und Doppelsenden ab.

## 2. Maße

| Ansicht | Viewport | kleinste Taste | kleinster Text | unter Grenze | Quer-Scroll |
|---|---|---:|---:|---:|---|
| Handy Fernbedienung | 390×844 | 77×56 px („Start“) | 18 px | 0 (< 44 px) / 0 (< 16 px) | nein |
| Handy Fernbedienung quer | 844×390 | – | – | – | nein (844/844) |
| TV `/tv/budget` | 1920×1080 | 142×56 px | 28 px | 0 | nein |
| TV `/tv/chronik` | 1920×1080 | 275×56 px | 28 px | 0 | nein |
| TV `/tv/kisten` | 1920×1080 | 172×48 px | 28 px | 0 | nein |
| TV `/tv/essen` | 1920×1080 | 195×48 px | 28 px | 0 | nein |
| TV `/tv/familieparty` | 1920×1080 | 153×44 px | 28 px | 0 | nein |

- Kleinste Taste am Handy: 56 px hoch (Grenze 44 px). Kleinster Text 18 px.
- Kleinste Taste am TV: 44 px hoch (`/tv/familieparty`, „HausBoard“), sonst
  48–56 px. Kleinster Text 28 px auf allen geprüften TV-Ansichten.

## 3. Bedienung am TV

- Fokusrahmen: nach Pfeiltaste `outline: 3px solid rgb(201, 162, 39)`,
  Element „Zurück“ auf `/tv/budget`, sichtbar im Bild `03-tv-fokus-1920.png`.
- Physische Pfeiltasten auf `/tv/buehne`: Rechts bewegt den Fokus
  Heute → Haushalt, Enter öffnet `haushalt`, Escape (Zurück) führt zu `heute`.
- Alle TV-Ansichten über die Handy-Fernbedienung erreichbar: Zug → `/tv/zug`,
  Kisten → `/tv/kisten`, Chronik → `/tv/chronik`, Budget → `/tv/budget`,
  Heute → `/tv/buehne` (alle `ok: true`).
- Scrolltest langer TV-Seiten: `/tv/rueckblick` bei 1280×720 (Höhe 885 px,
  sichtbar 720 px): vorher 0, nach PageDown 165, nach PageUp 0. Die dedizierten
  TV-Flächen bei 1920×1080 scrollen nicht (Scrollhöhe = sichtbare Höhe).
- Karussell `stage__track` und Wisch-Bereiche behalten ihre Pfeiltasten
  (`tvKeyAction` liefert dort `none`, per Test belegt).

## 4. „TV läuft“ am Handy

- Startseite bei laufendem TV: Bereich „TV läuft“ mit TV-Titel („Wochenpack“),
  Hinweis und Knopf „TV steuern“; Tipp öffnet `/fernbedienung`
  (`openedRemote: true`), Bild `04-handy-tv-laeuft-390.png`.
- Schalter „Öffnen, wenn der TV läuft“ in der Fernbedienung lokal gemerkt:
  0 → 1, neues Öffnen der Startseite landet automatisch auf `/fernbedienung`
  (`geoeffnet: true`).

## 5. Prüfungen

- `npx tsc --noEmit`: 0 Fehler.
- `npm test`: 232 Dateien, **1621 Tests** grün (neu: `lib/tv/remoteGesture.test.ts`,
  `lib/tv/keys.test.ts`, `lib/tv/presence.test.ts`; `remote.test.ts` und
  `buehne.test.ts` an die neuen Bereiche Kisten/Chronik/Budget angepasst).
- `npm run build`: erfolgreich.
- Konsolenfehler: keine (`handy: []`, `tv: []`, `tv401: []`).

## 6. Screenshots (`screenshots/runde-tv-pro/`)

1. `01-handy-fernbedienung-flaeche-390.png` – Fernbedienung mit Touch-Fläche
2. `02-handy-aktive-bereiche-390.png` – aktiver Bereich „Essen“ markiert
3. `03-tv-fokus-1920.png` – Messing-Fokusrahmen am TV
4. `04-handy-tv-laeuft-390.png` – Bereich „TV läuft“ auf der Startseite
5. `05-handy-quer-844x390.png` – Fernbedienung quer
6. `06-tv-scroll-1280.png` – Scrolltest `/tv/rueckblick` 1280×720


---

# Messwerte Runde „TV-Scroll und Wochenzug am Fernseher“

Datum: 22.12.2026
Basis: `origin/freebuff/runde-taler` (`a08de51`), Branch `freebuff/tv-scroll`.
Kein Deploy, kein Merge.

Gemessen mit Playwright (Chromium, `tmp/tv-scroll-mess.mjs`) gegen den lokalen
Produktions-Build (`next start`, `127.0.0.1:3026`) und den Basis-Build
(`a08de51` in getrenntem Worktree, `127.0.0.1:3027`) mit lokaler Postgres
(`127.0.0.1:5462`, Datenbank `hausboard_tvscroll`). TV-Kontext: 1920×1080,
User-Agent Sony BRAVIA (`BRAVIA 4K GB ATV3`), angemeldet als Nico (ADMIN).
Rohwerte: `screenshots/fix-tv-scroll/messwerte-before.json` und
`messwerte-after.json`; Bilder `01`–`12` (plus `02b`) im selben Ordner.
Alle Screenshots wurden angesehen.

## 1. Wochenzug auf `/woche/zug` (TV, 1920×1080)

**Vorher (`a08de51`):** `/woche/zug` blieb auf der Handy-Bühnenansicht.

| Schritt | Wert |
|---|---|
| Pfad nach dem Öffnen | `/woche/zug` |
| `.detail__main` vor Pfeil runter | scrollTop 0, maxScroll 0 (bei 1280×720: maxScroll 21) |
| Pfeil runter (2×) | scrollTop 0 → 0, aktives Element `BODY` |
| OK (Enter) | kein Zug, `confirmVisible: false`, `WeekDraw` für 2026-W52: **0** |
| „Jetzt ziehen?“-Karte offen (bei 1280×720) | `Abbrechen`-Taste unten abgeschnitten (`detail` maxScroll 21; Pfeil runter bleibt bei scrollTop 21 stehen) |
| „Ja, jetzt ziehen“ per Pfeil runter + Enter | scrollTop 0, Fokus `BODY`, `WeekDraw`: **0** |

**Nachher:** `/woche/zug` leitet am TV auf `/tv/zug`; „Jetzt ziehen“ ist eine
große Messing-Taste (277×68 px, Schrift 32 px) und ist fokussiert.

| Schritt | Wert |
|---|---|
| Pfad nach dem Öffnen | `/tv/zug` |
| „Jetzt ziehen“ | `top 36, bottom 104, left 1450, right 1727`, vollständig im Bild, 32 px, Fokusring `4px solid rgb(242, 239, 233)` |
| Pfeil runter | Fokus bleibt auf „Jetzt ziehen“ |
| OK (Enter) | `POST /api/tv/zug` → **200**; Phase `draw`, Karte sichtbar; Ende `result` |
| Zug gespeichert | `WeekDraw` für 2026-W52: **1**, Nico 15 · Selina 15 · Lukas 15 Punkte |
| Desktop 1920 (Maus/Tastatur, Standard-UA) | bleibt `/woche/zug`, scrollTop 0 → 0, Fokus `BODY`, kein `tv-fokus` |
| Handy 390×844 | bleibt `/woche/zug`, scrollTop 0 → 0, Fokus `BODY`, kein `tv-fokus` |

Hinweis: Bei 1920×1080 ohne Browserleiste passt die Bestätigungskarte in der
alten Ansicht knapp ins Bild; auf dem Gerät (kleinere sichtbare Höhe) und bei
1280×720 wird sie unten abgeschnitten (Bild `02b`). Entscheidend ist in beiden
Fällen: Pfeil runter und OK erreichten keine Taste, der Zug startete nicht.

## 2. Vertikales Scrollen am TV (1920×1080)

| Seite | Scroller | Ausgangslage | Pfeil runter | PageDown | Ende + Pfeil runter | Pfeil hoch |
|---|---|---|---|---|---|---|
| `/haus` | `.detail__main` | scrollTop 0, max 2173 | 0 → **648** (+648) | 648 → **1728** (+1080) | scrollTop bleibt **2173**; Fokus auf Button „Waschküche: Geräte-Außenflächen putzen“ (`.tv-fokus`, `3px solid rgb(201, 162, 39)`, Rect 130–200 px, im Bild) | 2173 → 1525 (−648) |
| `/essen` | Fenster | 0, max 1224 | 0 → **648** | – | – | – |
| `/essen/kisten/staffel` | Fenster | 0, max 95 | 0 → **95** (Ende) | – | – | – |
| `/woche` | TV-Fläche (`WeekTv`) | 0, max 0, kein Bedienziel im Bild | bleibt 0 (Layout unverändert) | – | – | – |
| `/bereich/spiele` | Fenster | 0, max 301 | Karte fokussiert: 0 → **301** (Seite scrollt, Karussell unverändert) | – | – | – |

- Karussell-Schutz: Ereignis auf `stage__track`, das vorher `preventDefault()`
  bekommen hat, wirkt nicht doppelt: scrollBefore 0, scrollAfter **0**, Fokus
  `BODY`, kein `tv-fokus`. Auf `/bereich/spiele` bleibt die aktive Karte vorher
  und nachher `familieparty` (Pfeil runter/rechts), wie im Basis-Build.
- Fokus blieb in allen Messungen innerhalb des Bildes (`inView: true`).
- Konsolenfehler und `pageerror`: **0** in allen Läufen (vorher und nachher).

## 3. Prüfungen

- `npx tsc --noEmit`: **0 Fehler**
- `npm test`: **230 Testdateien, 1612 Tests grün** (10 neue in `lib/shell/tvScroll.test.ts`)
- `npm run build`: **erfolgreich**
- `node --check tmp/tv-scroll-mess.mjs`: ok

## 4. Screenshots (`screenshots/fix-tv-scroll/`)

1. `01-vorher-woche-zug-1920.png` – Handy-Bühne auf `/woche/zug` am TV
2. `02-vorher-bestaetigung-1920.png` – „Jetzt ziehen?“-Karte (1920×1080)
2b. `02b-vorher-bestaetigung-1280x720.png` – Karte unten abgeschnitten
3. `03-vorher-bestaetigung-nach-pfeil-enter-1920.png` – nach Pfeil runter + Enter unverändert
4. `03-nachher-tv-zug-taste-1920.png` – `/tv/zug` mit großer Taste „Jetzt ziehen“ und Fokusring
5. `04-nachher-tv-zug-animation-1920.png` – Zieh-Animation läuft (`draw`)
6. `05-nachher-tv-zug-ergebnis-1920.png` – Ergebnis nach OK
7. `06-nachher-haus-nach-pfeil-runter-1920.png` – `/haus` nach einem Pfeil runter (648 px)
8. `07-nachher-haus-ende-fokus-1920.png` – Ende, Seite bleibt stehen, Fokusring sichtbar
9. `08-nachher-essen-nach-pfeil-runter-1920.png` – `/essen` gescrollt
10. `09-nachher-woche-tv-1920.png` – `/woche` TV-Fläche unverändert
11. `10-nachher-kistenstaffel-nach-pfeil-runter-1920.png` – Kistenstaffel gescrollt
12. `11-desktop-1920-woche-zug-unveraendert.png` – Desktop bleibt Handy-Bühne
13. `12-handy-390-woche-zug-unveraendert.png` – Handy 390 unverändert

## 5. Offen

- Die TV-Erkennung nutzt TV-Browser-Kennzeichen (Sony BRAVIA, Android TV,
  Tizen, webOS …) oder Großbild ohne feinen Zeiger (≥ 1000 px). Ein Desktop
  mit Maus/Tastatur bleibt bewusst außen vor.
- `/woche` zeigt am TV die eigene TV-Fläche ohne Scrollbedarf; dort gibt es
  keine langen Listen. `/haus`, `/essen`, `/woche/zug` und die Kistenstaffel
  sind abgedeckt.
- Die Wiedergabe am echten Sony-Gerät wurde in dieser Runde nicht wiederholt;
  gemessen wurde per Playwright mit BRAVIA-Kennzeichen bei 1920×1080.

## 7. Zusammenführung mit `tv-scroll` und `runde-deintag`

Datum: 22.12.2026, Branch `freebuff/tv-fernbedienung-pro` nach Merge von
`origin/freebuff/tv-scroll` (`d720653`) und `origin/freebuff/runde-deintag`
(`28c6dcc`). Geprüft mit Playwright (Chromium, 1920×1080, TV-Kennzeichen
`BRAVIA`), Skript `tmp/tv-merge-check.mjs`, Rohwerte
`screenshots/runde-tv-pro/messwerte-merge.json`, Bilder `07`–`11` angesehen.

- `npx tsc --noEmit`: 0 Fehler.
- `npm test`: 236 Dateien, **1654 Tests** grün.
- `npm run build`: erfolgreich.
- Fernbedienung: Tasten „Müllkarte“ und „Sonntag“ vorhanden, Gestenfläche
  vorhanden; Wisch rechts bewegt den Fokus am TV Heute → Haushalt (`ok: true`).
- „Müllkarte“ öffnet `/tv/muell`, „Sonntag“ öffnet `/tv/sonntag`, „Heute“
  führt zurück auf `/tv/buehne` (alle `ok: true`).
- `/tv/zug` (Nico am TV): Taste „Jetzt ziehen“ 277×68 px, fokussiert,
  Fokusrahmen `4px solid`, Enter startet den Zug (`phase: intro`); Präsenz
  meldet `stage: zug`, `active: true`.
- Scrollen auf `/haus` (TV): `.detail__main` max. 2427 px, vorher 0, nach
  Pfeil runter 648, nach PageDown 1728.
- Konsolenfehler: keine (`[]`).
- Screenshots: `07-handy-fernbedienung-merge-390.png` (mit Müllkarte/Sonntag),
  `08-tv-muell-1920.png`, `09-tv-sonntag-1920.png`,
  `10-tv-zug-jetzt-ziehen-1920.png`, `11-tv-haus-scroll-1920.png`.

## 8. TV-Bild in der Fernbedienung

Datum: 22.12.2026, Branch `freebuff/tv-fernbedienung-pro`. Gebaut ist ein
live nachgebautes, maßstabsgetreues 16:9-Abbild der aktuellen TV-Bühne
(gleiche Elemente, Zustände und Texte, antippbar). Kein Video, keine
Aufnahme: laufende Animationen und Kamerabild am TV fehlen technisch, weil der
TV keinen Bildstrom liefert. Datenquelle ist die Präsenzmeldung
(`/api/tv/presence`, Abfrage alle 500 ms, pausiert im Hintergrund).
Geprüft mit Playwright (Chromium 159, 390×844 Handy, 1920×1080 TV mit
`BRAVIA`), Skript `tmp/tv-bild-measure.mjs`, Rohwerte
`screenshots/runde-tv-bild/messwerte-tv-bild.json`, Bilder `01`, `01b`, `02`,
`03` angesehen.

- Bild: 362×204 px, Verhältnis 1,778 (16:9); antippbare Fläche ein Ziel
  (kein kleines Ziel im Bild), Treffer über die Regeln in `lib/tv/mirror.ts`
  (5 Tests in `lib/tv/mirror.test.ts`).
- Trefferquote bei 10 Tipps auf verschiedene Ziele: **10/10**.
- Zeit Tipp → sichtbare Reaktion am TV: **im Mittel 199,4 ms**
  (Spanne 12–479 ms; Bereichstasten der Bühne 12–158 ms, Seitenwechsel
  Kisten/Chronik/Budget/Zug 127–479 ms).
- Bildwiederholung (TV-Wechsel → Handy zeigt ihn): **im Mittel 220,1 ms**
  (Spanne 4–527 ms); über die bestehenden Bereichstasten gemessen im Mittel
  408,6 ms (fünf Wechsel, 359–443 ms).
- Wischen im Bild wirkt wie die Gestenfläche: Wisch rechts am TV Heute →
  Haushalt (`ok: true`). Danach führt „Heute“ auch von `/tv/zug` zurück zur
  Bühne (`ok: true`); die Wochenzug-Seite folgt jetzt Bereichswechseln.
- Kleinste Taste am Handy: 77×56 px („Start“). Kleinster Text ohne Bild:
  18 px. Im Bild (maßstäblich verkleinert): 10,14 px.
- TV nicht verbunden: ruhige Meldung „TV nicht verbunden“ im Bild, Meta-Zeile
  „TV nicht verbunden · Uhrzeit“, Gestenfläche bleibt sichtbar und bedienbar.
- Konsolenfehler: keine (`[]`).
- Screenshots: `screenshots/runde-tv-bild/01-handy-tv-bild-390.png`,
  `01b-tv-bild-nah-390.png`, `02-tipp-markiert-390.png`,
  `03-tv-nicht-verbunden-390.png`.
