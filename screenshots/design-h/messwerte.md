# Runde 19 – TV-Bild sauber, Koppeln als eigene Seite

Gemessen mit Chromium/Playwright gegen den lokalen Build (`node .next/standalone/server.js`, Port 3012, Test-DB). TV-Ansicht mit `hausboard_tv` (Rolle TV), Kopplung mit Nico (`/fernbedienung`). Kein echtes TV-Gerät, kein Amazon Silk.

## Pflicht-Screenshots

| Ansicht | Größe | Datei | Kleinster Text | Kleinstes Ziel | Überlappungen | Abgeschnitten | Außerhalb | Scrollen | Farbtasten-Leiste |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/tv` | 1280×720 | `tv-1280x720.png` | 28 px | 115×56 px | 0 | 0 | 0 | nein | passt, 70–1210 px |
| `/tv` | 1920×1080 | `tv-1920x1080.png` | 28 px | 115×56 px | 0 | 0 | 0 | nein | passt, 374–1546 px |
| `/tv/buehne` (Essen) | 1280×720 | `tv-buehne-essen-1280x720.png` | 28 px | 255×56 px | 0 | 0 | 0 | nein | passt, 61–1219 px |
| `/tv/buehne` (Essen) | 1920×1080 | `tv-buehne-essen-1920x1080.png` | 28 px | 261×56 px | 0 | 0 | 0 | nein | passt, 365–1555 px |
| `/tv/koppeln` | 1280×720 | `tv-koppeln-1280x720.png` | 28 px | 139×56 px | 0 | 0 | 0 | nein | passt, 86–1195 px |
| `/tv/koppeln` | 1920×1080 | `tv-koppeln-1920x1080.png` | 28 px | 139×56 px | 0 | 0 | 0 | nein | passt, 390–1531 px |

Kontrast der Überschrift (`h1`): 16,95:1 auf `#0b0d10`. Kein Text unter 28 px, kein Ziel unter 56 px, kein Text unter 4,5:1.

## Foto-Fehler 1: Rückblick und Uhr

Gemessen auf `/tv/buehne` (Bühne Haushalt, `TvHouseStage`):

| Größe | Rückblick (x/y) | Uhr (x/y) | Überlappung |
| --- | --- | --- | --- |
| 1280×720 | 845–1024 / 40–96 px | 1047–1216 / 36–96 px | nein |
| 1920×1080 | 1387–1566 / 88–144 px | 1596–1848 / 54–144 px | nein |

Belege: `tv-buehne-haushalt-1280x720.png`, `tv-buehne-haushalt-1920x1080.png`.

## Foto-Fehler 2: Essen-Bühne

Titel „Spaghettieis-Dessert im Glas“ (zweizeilig) gegen Untertitel „Mittwoch · Eis & Sorbet“:

| Größe | Titel unten | Untertitel oben | Überlappung |
| --- | --- | --- | --- |
| 1280×720 | 430 px | 447 px | nein (17 px Abstand) |
| 1920×1080 | 771 px | 797 px | nein (26 px Abstand) |

Belege: `tv-buehne-essen-1280x720.png`, `tv-buehne-essen-1920x1080.png`.

## Foto-Fehler 3: Farbtasten-Leiste

`.tvkeys` hat `width: max-content` und `max-width: calc(100vw - 32px)`. Bei 1280×720 und 1920×1080 bleibt die Leiste in einer Zeile, `scrollWidth = clientWidth`, alle vier Einträge mit „Hinweis“ bzw. „Koppeln“ liegen innerhalb des Bildes. Auf der Bühne steht sie bei 168 px über der Unterkante und überlappt das Dock nicht (`keysDock: false`). In den Pflicht-Screenshots: 61–1219 px (1280) und 365–1555 px (1920).

## Weitere Bühnenflächen

Jeweils bei 1280×720 und 1920×1080 mit derselben Messung geprüft: `heute`, `spiele`, `pause`, `muell`, `zug`, `haus`, `haus3d` sowie `haushalt`. Ergebnis für alle: kleinster Text 28 px, kleinstes Ziel mindestens 56 px, 0 Textüberlappungen, 0 abgeschnittene Elemente, 0 Elemente außerhalb, kein Scrollen, Farbleiste vollständig im Bild.

Haus 3D zeigt bei 1280×720 statt abgeschnittener Zeilen ein Fenster um die Auswahl und „+5 weitere“ (`tv-buehne-haus3d-1280x720.png`).

## Kopplungsseite und Code-Hinweis

`/tv/koppeln` zeigt Titel „Handy als Fernbedienung“, den sechsstelligen Code aus `/api/tv/remote/pair` groß in Messing, den Satz „Am Handy unter TV steuern eintippen.“ und den Status.

- Ungekoppelt: Status „Noch kein Handy gekoppelt.“; Code im Messingrahmen (1280: 368–912 / 312–445 px, Rahmen 160–1120 / 301–500 px; 1920: 569–1351 / 494–685 px, Rahmen 480–1440 / 465–763 px).
- Kopplung real durchgespielt: Code am TV gelesen, als Nico per `POST /api/tv/remote/pair` eingelöst (HTTP 200), danach Status „Ein Handy ist gekoppelt.“ (`tv-koppeln-gekoppelt-1280x720.png`, `tv-koppeln-gekoppelt-1920x1080.png`).
- Auf `/tv/buehne` verschwindet der Code-Hinweis nach der Kopplung: Dock-Link liest nur noch „Koppeln“, kein sechsstelliger Code (`dockHasCode: false`, `tv-buehne-essen-gekoppelt-1280x720.png` und `-1920x1080.png`). Der Link führt zur Kopplungsseite (`/tv/koppeln`).
- Die Bühne bleibt über den Dock-Eintrag „Koppeln“ erreichbar; die Farbtasten auf `/tv/koppeln`: Rot Code, Grün Hinweis, Gelb Status, Blau Zurück.

## Was nicht geprüft wurde

- Kein echtes Sony-TV/Amazon-Silk-Gerät, nur Chromium/Playwright in 1280×720 und 1920×1080.
- Die zwei Server-Commits (`d6a7899` Wetter-Prop in `TvScreen`, `7af6259` `TvPairBadge`) sind nicht auf diesem Branch und wurden nicht angefasst oder geprüft.
- `/tv/haus` wurde in der aktuellen lokalen Fassung (`TvHausStage`) mitgemessen, nicht die Server-Fassung `TvHaus`.
