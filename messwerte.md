# Messwerte Runde „Kistenstaffel: Nachttischkiste bis Goldene Kiste“

Datum: 22.12.2026
Basis: `origin/freebuff/runde-wochenzug` (Commit `36d11a3`), eigener Branch `freebuff/runde-kisten`.
Gemessen mit Playwright (Chromium) auf dem lokalen Produktions-Build (`next start`,
Port 3010) mit lokaler Postgres-Datenbank (embedded Postgres, Port 5441), Seed mit
2742 Rezepten aus der Migration `20261211200000_wochenpack`. Angemeldet als Lukas
(`ADMIN`, Test-Session) und TV-Gerät (`role: "TV"`, Cookie `hausboard_tv`).
Kein Live-Deploy, `main` unverändert.

Rohwerte: `screenshots/runde-kisten/messwerte.json`.

## 1. Kistenstaffel

| Stufe | Kiste | Preis | Gewichte Alltag / Beliebt / Besonders / Festessen / Goldstück | Highlight |
|---|---|---:|---|---|
| 1 | Nachttischkiste | 10 Taler | 90 / 8,8 / 1 / 0,15 / 0,05 % | sehr selten |
| 2 | Alltagskiste | erster Zug je Woche gratis, danach 15 Taler | 79,9 / 16 / 3,2 / 0,64 / 0,26 % | selten |
| 3 | Feierabendkiste | 25 Taler | 55 / 33 / 9 / 2,6 / 0,4 % | mittel |
| 4 | Festtagskiste | 80 Taler | 0 / 45 / 38 / 13 / 4 % | hoch |
| 5 | Goldene Kiste | 150 Taler | 0 / 3 / 12 / 48 / 37 % | sehr hoch |

- Material: matt (Stufe 1–2), Messing (3–4), poliertes Gold (5).
- Wahrscheinlichkeiten stehen offen auf der Karte (`KistenProbability`), gemessen für
  die Goldene Kiste: `Alltag 0 %`, `Beliebt 3 %`, `Besonders 12 %`, `Festessen 48 %`,
  `Goldstück 37 %`.
- Taler: `lib/taler/rules.ts` mit `TALER_PER_POINT = 2`; Abbuchung je Zug in
  `KistenDraw` plus `TalerEntry` mit `source: "kiste"`. Kein Echtgeld, keine
  erfundenen Ausgaben oder Sparbeträge.

## 2. Dauer der Zieh-Animation

Gemessen im Browser über DOM-Phasenwechsel (`opening → reel → stop → result`) ab Tipp
auf „Ziehen“; Screenshots lagen außerhalb der Messung.

| Zug | Öffnen bis Band | Band bis Ergebnis | Gesamt Tipp bis Ergebnis | Soll |
|---|---:|---:|---:|---|
| Handy, Alltagskiste, Treffer Alltag | 629 ms | 1.063 ms | **1.692 ms** | normal 1,5–2 s |
| Handy, Goldene Kiste, Treffer Goldstück | 657 ms | 4.134 ms | **4.791 ms** | Festessen/Goldstück 4–5 s |
| TV, Goldene Kiste, Treffer Goldstück | 605 ms | 4.138 ms | **4.743 ms** | Festessen/Goldstück 4–5 s |

- Banddauer (`REEL_DURATION_MS`): Alltag 750 ms, Beliebt 1.000 ms, Besonders 1.850 ms,
  Festessen 3.150 ms, Goldstück 3.800 ms; dazu 600 ms Öffnen und 300 ms Stopp.
  Damit bleibt der ganze Zug in den vorgegebenen Bereichen (Tests prüfen
  `drawDurationFor`).
- Überspringen: Tipp auf „Tippen zum Überspringen“ → Ergebnis nach **340 ms**.
- „Bewegung reduzieren“: direkt Ergebnis, **832 ms** am Handy und **847 ms** am TV
  (inkl. Server-Antwort, ohne Band und ohne Öffnen).
- TV-Fernbedienung: Pfeiltasten wählen die Kiste, OK zieht bzw. überspringt.

## 3. Ergebnis, Neuladen, Historie

| Prüfung | Ergebnis |
|---|---|
| Goldene Kiste (Handy) | „Mole Poblano mit Hähnchen“, Goldene Kiste · Goldstück · Highlight, `data-rare="true"` |
| Goldene Kiste (TV) | „Mauretanisches Méchoui – Lammkeule aus dem Ofen“, Goldene Kiste · Goldstück · Highlight |
| Neuladen Handy | gleiche Phase `result`, gleiches Gericht (`sameDish: true`) |
| Neuladen TV | `data-phase="result"` mit demselben gespeicherten Zug |
| Historie | letzter Zug in „Letzte Züge“: „Mole Poblano mit Hähnchen · Goldene Kiste · Goldstück · 150 Taler“ |
| „Kann ich das kochen?“ | Zutaten-Haken vorhanden; „Was fehlt“ zeigte 5 fehlende Zutaten, Tipp setzte 4 davon auf die Einkaufsliste („4 Zutaten liegen auf der Einkaufsliste.“) |
| Datenbank | 6 `KistenDraw`-Zeilen, 41 `TalerEntry` mit `source: "kiste"`, Talerstand nach Testzug 155 |
| Ton | sichtbarer Schalter wechselt „Ton aus“ → „Ton an“ (Symbol Lautsprecher) |

## 4. Darstellung und Bedienbarkeit

| Ansicht | Gerät | Kleinster Text | Text unter Grenze | Tasten | Scrollen waagerecht | Scrollen senkrecht |
|---|---|---|---|---|---|---|
| Handy Auswahl | 390×844 | 18 px | 0 unter 18 px | kleinste 94×56 px, 0 unter 56 px | 390 = 390 | 1033 px (Auswahl + Chancen + Ziehen, bewusst scrollbar) |
| Handy Band | 390×844 | 18 px | 0 unter 18 px | 94×56 px | 390 = 390 (Band läuft im eigenen Rahmen) | 844 = 844 |
| Handy Ergebnis | 390×844 | 18 px | 0 unter 18 px | 94×56 px | 390 = 390 | 1627 px (Zutaten, Checkliste, Einkauf) |
| TV Auswahl | 1920×1080 | 28 px | 0 unter 28 px | kleinste 172×48 px, 0 unter 44 px | 1920 = 1920 | 1080 = 1080, kein Scrollen |
| TV Band | 1920×1080 | 28 px | 0 unter 28 px | 172×48 px | 1920 = 1920 | 1080 = 1080, kein Scrollen |
| TV Ergebnis | 1920×1080 | 28 px | 0 unter 28 px | 172×48 px | 1920 = 1920 | 1080 = 1080, kein Scrollen |

- Farben: `#0b0d10` Grund, `#c9a227` Messing, `#f2efe9` warmes Licht, `#9aa3ad` Grau.
  Kein Neon, kein Konfetti, keine Emojis.
- Der doppelte Seitenkopf der Essensseite und die feste Navigation wurden für die
  Kistenstaffel angepasst, damit alle Texte ≥ 18 px und alle Tasten ≥ 56 px sind.
- Einzelne dekorative Flächen (z. B. Lichtkegel innerhalb der Ergebniskarte) ragen
  über ihren Rahmen hinaus und werden dort beschnitten; die Seite selbst hat keinen
  waagerechten Überlauf.
- Klang: eigene Tonfolge je Kiste über `lib/sound/tones.ts` (Klopfen, Messingtöne,
  tiefer Ton, langer Ausklang), sichtbar „Ton an“/„Ton aus“ mit Symbol; kurzes
  Vibrieren beim Stopp am Handy über `navigator.vibrate`, wenn unterstützt.

## 5. Tests und Migration

- `npx tsc --noEmit`: 0 Fehler.
- `npm test`: 224 Testdateien, **1569 Tests grün** (1549 bestehende + 20 neue:
  17 in `lib/kisten`, 3 in `lib/taler`).
- `npm run build`: erfolgreich (Routen `/essen/kisten/staffel`, `/tv/kisten`,
  `/api/kisten`, `/api/kisten/einkauf` im Build).
- Migration `20261222180000_kistenstaffel` in leerem Schema geprüft:
  `prisma migrate deploy` lief mit allen 35 Migrationen durch. Dafür wurden die
  Migrationen `20261211193000_wochenpack_kiste` (in `DO $$ … IF to_regclass('"WeekPack"') …`)
  und `20261211200000_wochenpack` (`ADD COLUMN IF NOT EXISTS`) kompatibel gemacht, weil
  die ältere Kistenmigration sonst vor der Wochenpack-Migration lief.
- Neue Tests: Wahrscheinlichkeiten/Gewichte je Kiste, offene Chancen, Highlight-Ränge,
  Materialstufen, Zieh-Dauer, Klanglängen, Allergie-/Historie-Regeln, Band mit 40
  Gerichten und Stopp-Position, Zieh-Verteilung (3000 Läufe je Kiste), Talerregel
  (1 Haushaltspunkt = 2 Taler, Abbuchung mit Quelle).

## 6. Screenshots

Unter `screenshots/runde-kisten/`:

- `01-handy-auswahl-alltag-390.png` – Handy-Auswahl mit Kisten, Taler-Stand, Chancen
- `02-handy-auswahl-gold-390.png` – Goldene Kiste mit offenen Wahrscheinlichkeiten
- `03-handy-kiste-oeffnet-390.png` – Kiste öffnet sich mit Lichtspalt
- `04-handy-band-laeuft-390.png` – laufendes Band, seltener Zug dunkler
- `05-handy-ergebnis-390.png` – Ergebnis mit Lichtkegel, Name, Seltenheit, Zutaten
- `06-handy-zutaten-haken-390.png` – „Kann ich das kochen?“ mit Haken
- `07-handy-was-fehlt-einkauf-390.png` – „Was fehlt“ mit Tipp auf die Einkaufsliste
- `08-handy-neu-geladen-390.png` – nach Neuladen dasselbe Ergebnis
- `09-handy-letzte-zuege-390.png` – Auswahl mit Historie „Letzte Züge“
- `10-handy-bewegung-reduziert-390.png` – „Bewegung reduzieren“: direkt Ergebnis
- `11-tv-neu-geladen-ergebnis-1920.png` – TV nach Neuladen mit gespeichertem Zug
- `12-tv-auswahl-1920.png` – TV-Auswahl mit allen fünf Kisten
- `13-tv-auswahl-gold-1920.png` – Goldene Kiste per Pfeiltaste gewählt
- `14-tv-kiste-oeffnet-1920.png` – Kiste öffnet sich am TV
- `15-tv-band-laeuft-1920.png` – Band der Goldstücke am TV
- `16-tv-ergebnis-gold-1920.png` – TV-Ergebnis mit Festessen/Goldstück
- `17-tv-bewegung-reduziert-1920.png` – TV mit „Bewegung reduzieren“
- `messwerte.json` – Rohwerte der Playwright-Messung

## 7. Offene Punkte

- `speisekarte/wochenpack-gerichte.csv` fehlt im Repo. Die Gerichte kommen wie beim
  Wochenpack aus der Migration `20261211200000_wochenpack` (2742 Rezepte im Seed);
  die Kistenstaffel arbeitet mit diesen Daten.
- Die Fernbedienung hat keine eigene Bereichstaste für die Kisten bekommen:
  `lib/tv/remote.test.ts` prüft genau sieben Bereiche (`TV_REMOTE_AREAS`), eine
  Änderung würde bestehende Tests brechen. Am TV wird `/tv/kisten` direkt geöffnet
  und mit Pfeiltasten sowie OK bedient.
- Kein Live-Deploy; `main` ist unverändert.
