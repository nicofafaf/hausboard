# Messwerte Runde „Private Punkte und feste Geräte-Rotation“

Datum: 22.12.2026
Basis: `origin/freebuff/35a8464235276bd1605fe788` (TV-Fernbedienung), gemergt mit
`origin/freebuff/c4ca4a130fccfe3ce7a132c6` (kaputte Stellen).
Gemessen mit Playwright (Chromium Headless Shell) auf dem eigenen Branch mit
lokaler Postgres-Datenbank (Port 5435) und Seed, angemeldet als Nico (`ADMIN`).
Kein Live-Deploy.

## 1. Punkte vorher / nachher je Aufgabentyp

| Aufgabentyp | Anzahl | Punkte vorher | Punkte nachher | Regel |
|---|---:|---:|---:|---|
| Täglich gemeinsam | 5 | 0 | 1 | `DAILY_POINTS = 1` |
| Täglich privat | 5 | 0 | 1 | `DAILY_POINTS = 1` |
| Privat wöchentlich | 6 | 0 | 2 | `PRIVATE_POINTS = 2` |
| Privat alle 2–3 Wochen | 2 | 0 | 2 | `PRIVATE_POINTS = 2` |
| Gemeinsam wöchentlich (Rotation) | 9 | 1/3/5 | 1/3/5 (unverändert) | gespeicherter Wert |
| Gemeinsam übrige Rhythmen | 17 | 1/3/5 | 1/3/5 (unverändert) | gespeicherter Wert |

Summe: 10 tägliche Aufgaben mit 1 Punkt, 8 private Nich-Tagesaufgaben mit 2
Punkten, gemeinsame Aufgaben unverändert (1/3/5). Die Regel steht sichtbar in
`lib/pointsRules.ts`, im Katalog (`data/tasks.json`), im Seed
(`prisma/seed.ts`) und in der Migration `20261222140000_punkte_rotation`.
Dieselbe Regel nutzt `awardedPoints` in `lib/rhythm.ts` und das Aufgabenformular
(`lib/haushalt/taskInput.ts`).

Datenbank nach Seed (44 Aufgaben): 15 × 1 Punkt (10 täglich + 5 gemeinsame
Kleinigkeiten), 8 × 2 Punkte (privat), 14 × 3 Punkte, 7 × 5 Punkte.
Migration geprüft: aus 0/0-Altwerten werden 10 × 1 (täglich) und 8 × 2 (privat).

## 2. Feste Geräte-Rotation über 3 Wochen

Daten in `data/tasks.json` unter `deviceRotation`:
`people = [nico, selina, lukas]`, `duties = [spülmaschine, waschmaschine]`,
`cycleWeeks = 3`. Berechnung in `lib/haushalt/deviceRotation.ts` aus der
ISO-Kalenderwoche: `(KW − 1) mod 3`.

| Woche | Spülmaschine | Waschmaschine | Frei |
|---|---|---|---|
| KW 1 | Nico | Selina | Lukas |
| KW 2 | Selina | Lukas | Nico |
| KW 3 | Lukas | Nico | Selina |
| KW 4 (= KW 1) | Nico | Selina | Lukas |

Pro Person in drei Wochen: je einmal Spülmaschine, einmal Waschmaschine,
einmal frei. Pro Woche genau drei verschiedene Personen, keine Doppelbelegung,
keine Person außerhalb Nico/Selina/Lukas. Heute (KW 52, `(52−1) mod 3 = 0`):
Spülmaschine Nico, Waschmaschine Selina, frei Lukas (siehe Screenshots).

## 3. Playwright-Messung

| Ansicht | Gerät | Rotationstext sichtbar | Kleinster Text im Block | Text < 28 px | Scrollen waagerecht | Scrollen senkrecht |
|---|---|---|---|---|---:|---|
| `/haus` | 390×844 | „Geräte-Rotation KW 52 · 3-Wochen-Takt SPÜLMASCHINE Nico WASCHMASCHINE Selina FREI Lukas“ | 16 px (Handy) | – | nein (390 = 390) | Seite rollt (Handy normal) |
| `/woche` | 390×844 | gleich | 16 px (Handy) | – | nein (390 = 390) | Seite rollt (Handy normal) |
| `/haus` | 1920×1080 | gleich | 28 px (2 Zeilen 28/32/36 px) | 0 | nein | Dokument 1080 = 1080; `.detail__main` scrollt weiter (2220 px > 906 px, bestehende Aufgabenliste) |
| `/woche` (TV-Plan) | 1920×1080 | „Spülmaschine Nico Waschmaschine Selina Frei Lukas“ | 28 px (gesamte TV-Seite) | 0 | nein | nein; alle 4 TV-Seiten: `.wtv__stage` und Dokument ohne Scrollen |

Klickziele im neuen Block: keine (reine Anzeige). Farben nur #0b0d10,
#c9a227, #f2efe9, #9aa3ad; kein Neon, kein Glas, keine Emojis.

## 4. Screenshots

Unter `screenshots/runde-rotation/`:

- `01-haus-390.png` – `/haus` am Handy
- `02-haus-rotation-390.png` – `/haus`, Geräte-Rotation am Handy
- `03-woche-390.png` – `/woche` am Handy
- `04-woche-rotation-390.png` – `/woche`, Geräte-Rotation am Handy
- `05-haus-1920.png` – `/haus` am TV
- `06-woche-tv-1920.png` – TV-Wochenplan mit Geräte-Rotation
- `messwerte.json` – Rohwerte der Playwright-Messung

## 5. Offene Punkte

- `/haus` am TV: der neue Block ist mit 28 px lesbar und ohne Dokument-Scrollen
  sichtbar; die bestehende Aufgabenliste in `.detail__main` scrollt weiterhin
  (2220 px > 906 px). Das war schon vor dieser Runde so und wurde nicht umgebaut.
- Kein Live-Deploy; live ist unverändert.
