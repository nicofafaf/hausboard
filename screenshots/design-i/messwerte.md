# Runde 20 – Wave I + J: Messwerte

Stand: Branch `freebuff/stand-2026-12-22` auf Basis `bc91b4f`. Build mit `npm run build`, Messung mit `scripts/tv-welle-i-check.mjs` (Playwright/Chromium, gekoppeltes TV-Gerät, lokale Testdaten).  
Rohdaten: `tmp/r20-before.json` und `tmp/r20-after.json`. Bilder: `screenshots/design-i/vorher/` und `screenshots/design-i/nachher/` (je Fall `<bühne>-<breite>x<höhe>.png`).

## Prüfkriterien

- Textüberlappungen: Bounding-Boxen aller sichtbaren Textknoten (Zeilen-Rects) überschneiden sich nicht mehr als 3 px in beiden Achsen.
- Abgeschnitten: sichtbare Elemente mit `overflow: hidden/clip` und Scrollmaß > Clientmaß (Farbtastenleiste und Bühnen-Dock ausgenommen, sie werden separat geprüft).
- Außerhalb: sichtbare Elemente außerhalb des Viewports.
- Scrollen: Dokument oder Body größer als der Viewport.
- Text ≥ 28 px, Ziele ≥ 56×56 px (Links, Buttons, fokussierbare Elemente).
- Farbtastenleiste: vollständig im Bild, keine Überlappung mit dem Bühnen-Dock, alle Einträge (inkl. Hinweis/Koppeln) sichtbar.
- Gesicht: eigenes `.tvface` je Bühne mit Radial-Schein, Rahmenlinie, SVG-Symbol (3 px Strich, Messing `#c9a227`, ≥ 300 px breit).
- 380-ms-Überblendung, Pause bei Berührung und reduzierte Bewegung werden im Skript zusätzlich geprüft.

## Vorher/Nachher je Bühne und Auflösung

| Bühne | Auflösung | Überlappungen | abgeschnitten | außerhalb | Scrollen | Text min px | Ziel min | Leiste (ok/Dock) | Gesicht |
|---|---|---:|---:|---:|---|---:|---|---|---|
| Heute (/tv) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 115×56 → 115×56 | ok → ok | – → heute |
| Heute (/tv) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 115×56 → 115×56 | ok → ok | – → heute |
| Bühne (/tv/buehne, heute) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 255×56 → 253×56 | ok → ok | – → buehne |
| Bühne (/tv/buehne, heute) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 262×56 → 260×56 | ok → ok | – → buehne |
| Haushalt (/tv/buehne) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 179×56 → 179×56 | ok → ok | – → haushalt |
| Haushalt (/tv/buehne) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 179×56 → 179×56 | ok → ok | – → haushalt |
| Haus 3D (/tv/buehne) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 84×56 → 84×56 | ok → ok | – → haus3d |
| Haus 3D (/tv/buehne) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 84×56 → 84×56 | ok → ok | – → haus3d |
| Spiele (/tv/buehne) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 254×56 → 252×56 | ok → ok | – → spiele |
| Spiele (/tv/buehne) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 261×56 → 262×56 | ok → ok | – → spiele |
| Essen-Bühne (/tv/buehne) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 254×56 → 253×56 | ok → ok | – → essen |
| Essen-Bühne (/tv/buehne) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 260×56 → 262×56 | ok → ok | – → essen |
| Haus (/tv/haus) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | – → – | ok → ok | – → haus |
| Haus (/tv/haus) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | – → – | ok → ok | – → haus |
| Müll (/tv/muell) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 146×56 → 146×56 | ok → ok | – → muell |
| Müll (/tv/muell) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 146×56 → 146×56 | ok → ok | – → muell |
| Essen (/tv/essen) | 1280×720 | 48 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 220×56 → 220×56 | ok → ok | – → essen |
| Essen (/tv/essen) | 1920×1080 | 36 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 220×56 → 220×56 | ok → ok | – → essen |
| Zug (/tv/zug) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | – → – | ok → ok | – → zug |
| Zug (/tv/zug) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | – → – | ok → ok | – → zug |
| Kisten (/tv/kisten) | 1280×720 | 31 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 172×56 → 172×56 | ok → ok | – → kisten |
| Kisten (/tv/kisten) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 172×56 → 172×56 | ok → ok | – → kisten |
| Chronik (/tv/chronik) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 275×56 → 275×56 | ok → ok | – → chronik |
| Chronik (/tv/chronik) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 275×56 → 275×56 | ok → ok | – → chronik |
| Budget (/tv/budget) | 1280×720 | 2 → 0 | 1 → 0 | 0 → 0 | nein → nein | 28 → 28 | 142×56 → 142×56 | ok → ok | – → budget |
| Budget (/tv/budget) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 142×56 → 142×56 | ok → ok | – → budget |
| Sonntag (/tv/sonntag) | 1280×720 | 0 → 0 | 1 → 0 | 0 → 0 | nein → nein | 28 → 28 | 160×56 → 160×56 | ok → ok | – → sonntag |
| Sonntag (/tv/sonntag) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 160×56 → 160×56 | ok → ok | – → sonntag |
| Koppeln (/tv/koppeln) | 1280×720 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 139×56 → 139×56 | ok → ok | – → koppeln |
| Koppeln (/tv/koppeln) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | 139×56 → 139×56 | ok → ok | – → koppeln |
| Übersicht (/tv/uebersicht) | 1280×720 | 4 → 0 | 2 → 0 | 0 → 0 | nein → nein | 28 → 28 | – → – | ok → ok | – → uebersicht |
| Übersicht (/tv/uebersicht) | 1920×1080 | 0 → 0 | 0 → 0 | 0 → 0 | nein → nein | 28 → 28 | – → – | ok → ok | – → uebersicht |

## Ergebnis

- **32 von 32 Fällen** (16 Bühnen × 2 Auflösungen): 0 Textüberlappungen, 0 abgeschnittene Elemente, 0 Elemente außerhalb, kein Scrollen, kleinster Text 28 px, kleinste Ziele 56 px hoch, Farbtastenleiste überall vollständig im Bild und ohne Dock-Überlappung.
- **Gesicht:** In allen 32 Fällen vorhanden, eigenes Thema-Symbol, 3 px Strich, Messing `#c9a227`, Radial-Schein, Rahmenlinie, Deckung des Viewports und Icon-Breite ≥ 300 px (`faceOk=true`).
- **Bewegung:** `.tvframe` blendet in 380 ms ein (`tvf-fade`), Bühnen-Szenen ebenfalls 380 ms; `motionOk=true` in allen 32 Fällen.
- **Pause bei Berührung:** `data-touch-paused` false → true → false; `animation-play-state` running → paused → running (`touchPause.ok=true`).
- **Reduzierte Bewegung:** Mit `prefers-reduced-motion: reduce` ist die Animation aus (`animation-name: none`, `reduced.ok=true`).
- **Farbpalette der neuen Flächen:** nur `#0b0d10`, `#12161c`, `#1e252e`, `#c9a227`, `#f2efe9`, `#9aa3ad` (Transparenzwerte derselben Farben); keine Emojis, keine KI-Bilder.

## Behobene Befunde (Vorher → Nachher)

- **Essen (/tv/essen):** 48 Überlappungen bei 1280×720, 36 bei 1920×1080 → 0/0; Kartenraster und Kistenboxen teilen sich den Inhalt jetzt sauber, letzte Zeile der aktiven Kiste passt.
- **Kisten (/tv/kisten):** 31 Überlappungen und abgeschnittener Auswahlbereich bei 1280×720 → 0; Kartenreihe kompakter, weiche Trennstellen für lange Kistennamen, `Konto`-Panel weicht bei 720p der Schlüsselanzeige im Kopf.
- **Budget (/tv/budget):** 2 Überlappungen, 1 abgeschnittenes Element bei 1280×720 → 0.
- **Sonntag (/tv/sonntag):** 1 abgeschnittenes Element bei 1280×720 → 0; alle vier Schritte (Abschluss, Rückblick, Budget, Ausblick) passen in den Rahmen.
- **Übersicht (/tv/uebersicht):** 4 Überlappungen, 2 abgeschnittene Elemente bei 1280×720 → 0; Aufgabenliste auf 3 sichtbare Einträge + „+N weitere“ gekürzt, Kacheln bei 720p zweispaltig, Kompass als ruhiges Thema-Symbol.
- **Haushalt (/tv/buehne):** 1 Überlappung Kicker/Datum bei 1920×1080 → 0 (Zeilenabstand im Kopf).
- **Alle Flächen:** Vorher ohne `.tvface` und ohne gemeinsamen Kopf mit Uhr → Nachher gemeinsamer Rahmen mit festem Kopf (Titel + Uhr), geschütztem Inhalt und festem Fuß (Hinweis, Farbtastenleiste, ggf. Dock).

## Offene Punkte / Grenzen

- Messung nur in Chromium/Playwright bei 1280×720 und 1920×1080; kein Test auf einem echten TV-Gerät oder anderen Browser-Engines.
- Die lokale Testdatenbank enthält wenige Daten (u. a. Müll ohne Termine, Chronik leer, Sonntag Schritt 1/4). Sonntag wurde zusätzlich in allen vier Schritten auf Überlauf geprüft; weitere Datenzustände (z. B. gefüllter Müllplan, viele Kistenziehungen) sind nicht einzeln gemessen.
- Der TV-Bühnenschritt „Pause bei Berührung“ ist auf der Bühne (`/tv/buehne`) geprüft; die anderen Einzelseiten haben keine eigene Bühnen-Animation, sondern den 380-ms-Seiteneinblender.
- Die Server-Commits `ec4305c`/`eb7578f` (`TvPairBadge`) waren im lokalen Branch `bc91b4f` nicht enthalten und wurden daher nicht angefasst.
