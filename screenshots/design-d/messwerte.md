# Welle D – Messwerte (Nico, Test-DB, 23.12.2026)

Gemessen mit Playwright/Chromium auf dem Produktionsbuild, jeweils nach Login.
„TV-Fassung“ = 1920×1080 und 1280×720; Handy = 390×844.

## Kleinster Text, kleinstes Ziel, Scrollen, Fokussierbares

| Seite | Größe | Kleinster Text | Kleinstes Ziel | Scrollen (Dokument / innen) | Fokussierbar |
|---|---|---|---|---|---|
| Start `/` | 1920×1080 | 28 px | 259×52 px (Heute) | nein / – | 14 |
| Start `/` | 1280×720 | 28 px | 259×52 px (Heute) | nein / – | 14 |
| Start `/` | 390×844 | 16 px | 80×44 px (TV) | nein / – | 10 |
| Dein Tag `/tag` | 1920×1080 | 28 px | 705×54 px | nein / – | 7 |
| Dein Tag `/tag` | 1280×720 | 28 px | 682×54 px | nein / – | 7 |
| Dein Tag `/tag` | 390×844 | 16 px | 48×48 px (Zurück) | nein / – | 7 |
| Haus `/haus` | 1920×1080 | 28 px | 185×60 px (Dein Tag) | nein / nein (891/891) | 18 |
| Haus `/haus` | 1280×720 | 28 px | 185×60 px (Dein Tag) | nein / nein (531/531) | 18 |
| Haus `/haus` | 390×844 | 16 px | 124×48 px (Dein Tag) | nein / nein (673/673) | 15 |
| Haus 3D `/haus/3d` | 1920×1080 | 28 px | 87×56 px (‹ Haus) | nein / nein (891/891) | 19 |
| Haus 3D `/haus/3d` | 1280×720 | 28 px | 87×56 px (‹ Haus) | nein / nein (531/531) | 19 |
| Haus 3D `/haus/3d` | 390×844 | 16 px | 54×44 px (‹ Haus) | nein / nein (673/673) | 16 |

- Jede Seite: Fokusring aus dem Designsystem (3 px `rgb(201,162,39)`, Offset 4 px,
  Schein) auf allen fokussierbaren Elementen geprüft: 12/12 Kombinationen ohne
  Ausreißer.
- `app/tv/layout.tsx` unverändert.

## Schritte bis zur wichtigsten Aktion

| Seite | Schritte | Aktion |
|---|---|---|
| Start | 1 | Heute-Block „Dein Tag“ → `/tag` |
| Dein Tag | 1 | große Fläche „Erledigt“ unten rechts (260×92 px bei 1920) |
| Haus | 1 | Raumkachel → `/haus/wohnzimmer` |
| Haus 3D (Handy/Streifen) | 1 | Raumkachel im Streifen → `/haus/wohnzimmer` |
| Haus 3D (TV/3D-Modell) | 2 | Raum wählen, dann „Aufgaben“ → `/haus/wohnzimmer` |

## Haus 3D: Ersatz-Streifen und gemerkte Wahl

- 390×844: `data-mode="strip"` voreingestellt, 6 Raumkacheln, Hinweis sichtbar.
- 1280×720: `data-mode="strip"` (kurze Fläche), 6 Raumkacheln, Hinweis sichtbar.
- 1920×1080: `data-mode="3d"`, WebGL-Modell, Umschalter „3D | Räume-Streifen“.
- Wahl merken: „3D“ → Neuladen = `3d`; „Räume-Streifen“ → Neuladen = `strip`.
- Schwache Grafik (WebGL abgeschaltet, 1920×1080): `data-mode="strip"`,
  Hinweis „Kleine Fläche oder schwache Grafik: Räume-Streifen ist voreingestellt.“,
  6 Raumkacheln.

## Playwright-Szenario

„Wenn ich eine Aufgabe abhake, und die Seite neu lade, dann sieht Selina sie als
erledigt und die Punkte stehen.“

- Nico (`/tag`, 390×844): erste Aufgabe „Flur & Treppenhaus“, 3 Punkte,
  Wochenpunkte 10.
- Klick auf „Erledigt“: Rückmeldung „Erledigt · +3 Punkte“.
- Nach 1,4 s neu geladen: Aufgabe nicht mehr offen, nächste Aufgabe
  „Gäste-WC EG & UG komplett“ rückt nach, Wochenpunkte 13,
  „1 Aufgabe heute erledigt“.
- Selina (eigener Login): Startbild „Nico vorn · 13 Punkte diese Woche“;
  Raum `/haus/flur`: „Flur & Treppenhaus … erledigt … zuletzt Nico · 23.12.2026“,
  Raumstand „3 offen · 1 erledigt“.

## Offene Kante TV-Bild bei 1280×720

- `/fernbedienung` gekoppelt bei 1280×720: TV-Bild 398×224 px, Miniaturleiste
  `display: none`, 0 abgeschnittene Docktasten. Nur der sichtbare Inhalt ist
  Trefferfläche; bei breitem Bild (≥ 720 px) bleibt das Dock.
