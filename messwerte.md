# Messwerte Runde „Regenbogen-Kiste, Mythic-Kiste, Mythic-Schlüssel und Hauschronik“

Datum: 22.12.2026
Basis: `origin/freebuff/runde-kisten` (Commit `3d3c24f`), Branch `freebuff/runde-mythic`.
Gemessen mit Playwright (Chromium) auf dem lokalen Produktions-Build (`next start`,
`127.0.0.1:3023`) gegen lokale Postgres (embedded, Port 5442). Angemeldet als Nico
(`ADMIN`, Test-Session) und als TV-Gerät (`role: "TV"`, Cookie `hausboard_tv`).
Kein Live-Deploy, `main` unverändert.

Rohwerte: `screenshots/runde-mythic/messwerte.json`, Bilder `01`–`17` im selben Ordner.
Die 17 Screenshots wurden angesehen (Handy 390×844, TV 1920×1080).

## 1. Kistenstufen und Wahrscheinlichkeiten

| Stufe | Kiste | Preis | Gewichte Alltag / Beliebt / Besonders / Festessen / Goldstück | Highlight |
|---|---|---:|---|---|
| 1 | Nachttischkiste | 10 Taler | 90 / 8,8 / 1 / 0,15 / 0,05 % | sehr selten |
| 2 | Alltagskiste | erster Zug je Woche gratis, danach 15 Taler | 79,9 / 16 / 3,2 / 0,64 / 0,26 % | selten |
| 3 | Feierabendkiste | 25 Taler | 55 / 33 / 9 / 2,6 / 0,4 % | mittel |
| 4 | Festtagskiste | 80 Taler | 0 / 45 / 38 / 13 / 4 % | hoch |
| 5 | Goldene Kiste | 150 Taler | 0 / 3 / 12 / 48 / 37 % | sehr hoch |
| 6 | Regenbogen-Kiste | 250 Taler | 0 / 2 / 8 / 50 / 40 % | sehr hoch (90 %), mit Farbvariante |
| 7 | Mythic-Kiste | nur Mythic-Schlüssel, kein Talerpreis | 0 / 0 / 0 / 55 / 45 % | sehr hoch (100 %), garantiert Festessen oder Goldstück + mythisches Gericht |

- Regenbogen-Kiste: Messing mit Prismenkante, feiner Lichtbruch an Kanten und Staub,
  gedeckte Farbvarianten (gemessen: „Farbvariante: Bernstein“ bzw. „Himmelblau“).
- Mythic-Kiste: schwarzer Kern mit Messingkante, Krone nur am mythischen Gericht.
- Offene Wahrscheinlichkeiten in der Auswahl gemessen:
  - Handy Regenbogen: Alltag 0 %, Beliebt 2 %, Besonders 8 %, Festessen 50 %, Goldstück 40 %.
  - Handy Mythic: Alltag 0 %, Beliebt 0 %, Besonders 0 %, Festessen 55 %, Goldstück 45 %;
    Preiszeile „Nur mit Mythic-Schlüssel“, Taste „Mit Mythic-Schlüssel öffnen“.
  - TV ebenso, jeweils unter 28 px Mindesttext und in 1080 px Höhe ohne Scrollen.

## 2. Mythic-Schlüssel und Wochenbedingung

- Kein Kauf mit Talern oder Echtgeld; `PRICE` der Mythic-Kiste ist `null`, der Zug
  verlangt einen Schlüssel (`chestRequiresKey`), Abbuchung `pricePaid: 0`.
- Schlüssel aus echten Daten: `tmp/mythic-week-seed.ts` hat für die Vorwoche
  2026-W51 (Ende 20.12.2026) alle 29 fälligen Aufgaben als bestätigte
  `TaskCompletion`-Zeilen angelegt und die Punkte auf gleiches Niveau gebracht
  (Nico 53/53, Selina 53/53, Lukas 53/53). `ensureWeeklyMythicKey` vergab daraufhin
  automatisch einen Schlüssel mit Grund `woche_anteil`.
- Konto-Anzeige (Handy und TV gemessen):
  „Mythic-Schlüssel: 1 · 2 verbraucht“, „Woche 2026-W51 – Alle drei Bewohner haben
  in 2026-W51 ihren Anteil geschafft.“, „Wochenpokal – Wochenpokal: offen (keine
  Quelle hinterlegt).“ Fehlende Quelle wird als offen gezeigt, nichts erfunden.
- Beim Öffnen der Mythic-Kiste wird der Schlüssel verbraucht (DB: 5 Schlüssel
  verbraucht bei 5 Mythic-Zügen; ein sechster Testschlüssel für die
  TV-/Reduced-Motion-Messung blieb übrig).

## 3. Dauer der Mythic-Bühne

Gemessen ab Tipp/Klick bis Phasenwechsel `result` (DOM-Phase `mythic` → `result`).
Soll: 6–8 s, mit einem Tipp überspringbar, bei „Bewegung reduzieren“ direkt.

| Zug | Tipp bis Ergebnis | Soll | Hinweis |
|---|---:|---|---|
| Handy, Mythic-Kiste | **6.560 ms** | 6–8 s | Licht zurück, tiefer Schlag, Gold klappt auf |
| TV, Mythic-Kiste | **6.519 ms** | 6–8 s | eigene Bühne, Gold öffnet sich |
| TV, Mythic mit Tipp übersprungen | **379 ms** | sofort | ein Tipp auf „Weiter“/Tipp |
| Handy, Bewegung reduzieren | **383 ms** | direkt | Ergebnis ohne Bühne |
| TV, Bewegung reduzieren | **264 ms** | direkt | Ergebnis ohne Bühne |
| Handy, Regenbogen-Kiste (Vergleich) | 4.164 ms | 4–5 s (bestehend) | unverändert |

## 4. Darstellung und Maße im Browser

Alle Texte ohne SVG-Beschriftung, alle sichtbaren Tasten/Links mit `rect >= 0` gemessen.

| Ansicht | Viewport | kleinster Text | Texte unter Grenze | kleinste Taste | Tasten unter Grenze | Scroll |
|---|---|---:|---:|---|---:|---|
| Handy Kistenauswahl | 390×844 | 18 px | 0 | 94×56 px | 0 | quer 390/390, hoch 1338 (scrollt) |
| Handy Regenbogen-Auswahl | 390×844 | 18 px | 0 | 94×56 px | 0 | quer 390/390 |
| Handy Regenbogen-Ergebnis | 390×844 | 18 px | 0 | 94×56 px | 0 | quer 390/390 |
| Handy Mythic-Auswahl | 390×844 | 18 px | 0 | 94×56 px | 0 | quer 390/390 |
| Handy Mythic-Bühne | 390×844 | 18 px | 0 | 94×56 px | 0 | 390×844 |
| Handy Mythic-Ergebnis | 390×844 | 18 px | 0 | 94×56 px | 0 | quer 390/390 |
| Handy `/chronik` | 390×844 | 18 px | 0 | 102×56 px | 0 | quer 390/390 |
| TV Auswahl (alle Kisten) | 1920×1080 | 28 px | 0 | 172×48 px | 0 | 1920×1080, kein Scrollen |
| TV Regenbogen-Auswahl | 1920×1080 | 28 px | 0 | 172×48 px | 0 | 1920×1080 |
| TV Mythic-Auswahl | 1920×1080 | 28 px | 0 | 172×48 px | 0 | 1920×1080 |
| TV Mythic-Bühne | 1920×1080 | 28 px | 0 | 172×48 px | 0 | 1920×1080 |
| TV Mythic-Ergebnis / Reload | 1920×1080 | 28 px | 0 | 172×48 px | 0 | 1920×1080 |
| TV `/tv/chronik` | 1920×1080 | 28 px | 0 | 275×56 px | 0 | 1920×1080 |

Grenzen: Handy Text ≥ 18 px, Tasten ≥ 56 px; TV Text ≥ 28 px, Ziele ≥ 44 px, kein
Scrollen (TV `scrollH = innerH = 1080`, `scrollW = innerW = 1920`). Die Handy-Seiten
scrollen hoch (Inhalt länger als 844 px), quer gibt es kein Scrollen (`scrollW = 390`).

## 5. Speicherung, Neuladen, Historie

- Migration `20261222190000_mythic_chronik` in leerem Schema geprüft
  (`prisma migrate deploy` und `prisma migrate reset`), alle Migrationen laufen durch.
- Tabellen: `MythicKey`, `ChronikEntry`, `KistenDraw` um `variant` und
  `mythicRecipeId` erweitert; Index auf `drawnByPersonId`, kein Fremdschlüssel
  (TV zieht als `tv:<sessionId>`).
- DB-Stand nach dem Messlauf: 6 Züge (5 Mythic, 1 Regenbogen), 5 Chronik-Einträge,
  6 Schlüssel (5 verbraucht), Taler-`TalerEntry` −250 mit Grund
  „Regenbogen-Kiste (2026-W52)“, Kontostand 1750 bei Start 2000. Mythic-Züge
  kosten 0 Taler.
- Neuladen:
  - Handy Mythic-Ergebnis: `sameDish: true`, Phase bleibt `result`.
  - Handy Regenbogen-Ergebnis: `sameDish: true`, `sameVariant: true`, Phase `result`.
  - TV Mythic-Ergebnis: nach Reload Phase `result`, gleiches mythisches Gericht
    („Kjötsúpa – isländische Lammsuppe“), „MYTHIC“ mit Krone und Name.
- Chronik:
  - Handy `/chronik`: Eintrag mit Datum, „Gezogen von Nico“, Gericht, „Mythic-Kiste ·
    Mythisch · eigene Krone“; Link „Große Ansicht am TV“.
  - TV `/tv/chronik`: großer Mythic-Moment (Krone, „Mythic“, Gericht, „Gezogen von TV“,
    Datum, Kiste) plus 4 weitere Zeilen; „5 Einträge“, 28 px Mindesttext, kein Scrollen.
- Mythisches Gericht wird aus der höchsten vorhandenen Stufe gezogen (Snapshot der
  Mahlzeit in `ChronikEntry`), TV-Züge erscheinen als „TV“.

## 6. Prüfungen

- `npx tsc --noEmit`: 0 Fehler.
- `npm test`: grün, 227 Testdateien / 1584 Tests (1569 bestehende + 15 neue in
  `lib/kisten/mythic.test.ts`, `lib/mythic/schluss.test.ts`, `lib/mythic/chronik.test.ts`).
- `npm run build`: erfolgreich.
- Migrationen in leerem Schema: erfolgreich.
- Screenshots angesehen: 01–17 (Handy 390×844, TV 1920×1080), keine Layoutfehler,
  keine Überläufe, warmes Licht/Messing, kein Neon, kein Konfetti, keine Emojis.
