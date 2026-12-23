# Welle E – Messwerte

Gemessen mit Playwright/Chromium am 22.12.2026 gegen `http://127.0.0.1:3012` (Test-DB, Build Welle E, Ansicht Nico). Keine Werte geschätzt.

- **Kleinster Text**: kleinste berechnete Schriftgröße unter sichtbaren Textknoten im ersten Bild.
- **Kleinstes Ziel**: kleinste sichtbare Bedienfläche (Breite × Höhe) im ersten Bild; Ziel ist `button, a, input, select, summary`.
- **Scrollen**: `ja` = Dokumenthöhe > Fensterhöhe; zusätzlich `innen` = Scrollfläche `.detail__main` (Höhe Sicht / Höhe Inhalt).
- **Fokussierbar**: Anzahl fokussierbarer Elemente im ersten Bild.
- **Schritte zur Hauptaktion**: Tab-Schritte ab Seitenaufruf bis zum Hauptknopf in DOM-Fokusreihenfolge (1 = erstes fokussierbares Element).

## Tabelle

| Seite | Größe | Kleinster Text | Kleinstes Ziel | Scrollen | Fokussierbar | Schritte zur Hauptaktion |
|---|---|---|---|---|---|---|
| /essen | 390×844 | 16 px („Zurück“) | 99×44 („‹ Zurück“) | nein (844/844) | 13 | 2 (Kiste öffnen) |
| /essen | 1280×720 | 28 px („Zurück“) | 142×56 („‹ Zurück“) | nein (720/720) | 13 | 2 (Kiste öffnen) |
| /essen | 1920×1080 | 28 px („Zurück“) | 142×56 („‹ Zurück“) | nein (1080/1080) | 13 | 2 (Kiste öffnen) |
| /essen/budget | 390×844 | 18 px („Essen“) | 94×56 („‹ Essen“) | ja (2232/844) | 11 | 6 (Ausgabe eintragen) |
| /essen/budget | 1280×720 | 28 px („Essen“) | 124×56 („‹ Essen“) | ja (985/720) | 14 | 6 (Ausgabe eintragen) |
| /essen/budget | 1920×1080 | 28 px („Essen“) | 124×56 („‹ Essen“) | nein (1080/1080) | 16 | 6 (Ausgabe eintragen) |
| /essen/rueckblick | 390×844 | 18 px („Budget“) | 106×56 („‹ Budget“) | ja (1639/844) | 8 | 2 (Vorwoche) |
| /essen/rueckblick | 1280×720 | 28 px („Budget“) | 138×56 („‹ Budget“) | ja (787/720) | 8 | 2 (Vorwoche) |
| /essen/rueckblick | 1920×1080 | 28 px („Budget“) | 138×56 („‹ Budget“) | nein (1080/1080) | 8 | 2 (Vorwoche) |
| /essen/kisten/staffel | 390×844 | 18 px („Kisten“) | 94×56 („‹ Kisten“) | ja (1540/844) | 15 | 10 (Ziehen · Gratis) |
| /essen/kisten/staffel | 1280×720 | 28 px („Kisten“) | 125×56 („‹ Kisten“) | nein (720/720) | 17 | 10 (Ziehen · Gratis) |
| /essen/kisten/staffel | 1920×1080 | 28 px („Kisten“) | 125×56 („‹ Kisten“) | nein (1080/1080) | 17 | 10 (Ziehen · Gratis) |
| /familieparty/brett | 390×844 | 16 px („HausBoard“) | 60×44 („‹ Spiele“) | nein (844/844); innen nein (673/673) | 11 | 2 (Partie starten) |
| /familieparty/brett | 1280×720 | 28 px („HausBoard“) | 100×56 („‹ Spiele“) | nein (720/720); innen nein (562/562) | 11 | 2 (Partie starten) |
| /familieparty/brett | 1920×1080 | 28 px („HausBoard“) | 100×56 („‹ Spiele“) | nein (1080/1080); innen nein (906/906) | 11 | 2 (Partie starten) |
| /verwalten | 390×844 | 16 px („HausBoard“) | 69×44 („‹ Zurück“) | nein (844/844); innen nein (673/673) | 16 | 2 (Personen) |
| /verwalten | 1280×720 | 28 px („HausBoard“) | 112×56 („‹ Zurück“) | nein (720/720); innen nein (562/562) | 16 | 2 (Personen) |
| /verwalten | 1920×1080 | 28 px („HausBoard“) | 112×56 („‹ Zurück“) | nein (1080/1080); innen nein (906/906) | 16 | 2 (Personen) |
| /einstellungen | 390×844 | 16 px („HausBoard“) | 69×44 („‹ Zurück“) | nein (844/844); innen ja (16251/673) | 16 | 182 (Einrichten) |
| /einstellungen | 1280×720 | 28 px („HausBoard“) | 325×44 („ohne Text“) | nein (720/720); innen ja (20016/562) | 22 | 183 (Einrichten) |
| /einstellungen | 1920×1080 | 28 px („HausBoard“) | 472×44 („ohne Text“) | nein (1080/1080); innen ja (18226/906) | 24 | 184 (Einrichten) |
| /packs | 390×844 | 16 px („HausBoard“) | 69×44 („‹ Zurück“) | nein (844/844); innen ja (907/673) | 13 | 7 (Aufreißen) |
| /packs | 1280×720 | 28 px („HausBoard“) | 112×56 („‹ Zurück“) | nein (720/720); innen ja (901/562) | 14 | 7 (Aufreißen) |
| /packs | 1920×1080 | 28 px („HausBoard“) | 112×56 („‹ Zurück“) | nein (1080/1080); innen nein (906/906) | 14 | 7 (Aufreißen) |
| /mehr | 390×844 | 16 px („HausBoard“) | 69×44 („‹ Zurück“) | nein (844/844); innen nein (673/673) | 11 | 2 (Konto und Einstellungen Code, Figur, Ben) |
| /mehr | 1280×720 | 28 px („HausBoard“) | 112×56 („‹ Zurück“) | nein (720/720); innen nein (562/562) | 11 | 2 (Konto und Einstellungen Code, Figur, Ben) |
| /mehr | 1920×1080 | 28 px („HausBoard“) | 112×56 („‹ Zurück“) | nein (1080/1080); innen nein (906/906) | 11 | 2 (Konto und Einstellungen Code, Figur, Ben) |

Hinweise zu einzelnen Messwerten:

- `/packs` 1920: kein Dokument- und kein Innenscrollen; die Messung meldet für `.foil` einen SVG-Überlauf (`scrollWidth` 904 bei 340 px Breite). Im Screenshot ist die Folie vollständig im Rahmen, die Folie wird nicht sichtbar abgeschnitten. 1280 und 390 scrollt der Pack-Inhalt innen (Folie unter den Karten), das Dokument nicht.
- `/einstellungen`: Das lange Formular scrollt innen (kein Dokument-Scroll); keine dedizierte TV-Fläche. Am TV ist der kleinste Wert 28 px, kleinste Zielkante 44 px (Schieberegler), Checkboxen 44×44 px.
- `/essen/budget` und `/essen/rueckblick`: Bei 1280×720 scrollt das Dokument (985 bzw. 787 px), bei 1920×1080 nicht (1080/1080).
- `/essen/kisten/staffel`: Die dekorativen SVG-Buchstaben der Kisten sind ausgeblendet, die Chips stehen am TV in zwei Zeilen (Nummer über Name).
- Focusring: `3px solid var(--ds-brass)` aus `app/design-system.css` bleibt unverändert.

## Playwright-Szenario

**Wenn** Nico auf `/essen/budget` eine Ausgabe von **12,50 €** mit dem Zweck **„Wocheneinkauf“** einträgt, **und** Selina danach `/essen` und `/essen/rueckblick` öffnet, **dann** sieht Selina auf `/essen` die Budget-Karte mit **„12,50 € ausgegeben · Budget offen“** und im Rückblick **„Ausgegeben: 12,50 €“**.

Gemessene Schritte (390×844, Test-DB, `tmp/r16-scenario.mjs`):

1. Nico öffnet `/essen/budget`: vorher `12,50 €`, 1 Eintrag.
2. Nico füllt Betrag `12,50`, Datum `2026-12-23`, Zweck `Wocheneinkauf` und sendet ab.
3. Nicos Seite: `http://127.0.0.1:3012/essen/budget?eingetragen=1`, Hinweis „Ausgabe eingetragen.“, Betrag `12,50 €`, Eintrag sichtbar: `true`.
4. Selina öffnet `/essen`: Budget-Karte `BUDGET Budget 12,50 € ausgegeben · Budget offen Budget öffnen`; Betrag sichtbar: `true`.
5. Selina öffnet `/essen/rueckblick`: Betrag `12,50 €`, Zeile `Ausgegeben: 12,50 €`; Betrag sichtbar: `true`.
6. Ergebnis: `ok=true`. Der Zweck „Wocheneinkauf“ erscheint im Rückblick nicht (die Rückblick-Tabelle zeigt nur Summen, keinen Zweck); auf der Budgetseite steht der Eintrag.

Screenshots: `scenario-nico-budget-390x844.png`, `scenario-selina-essen-390x844.png`, `scenario-selina-rueckblick-390x844.png`.

## Prüfungen

- `npx tsc --noEmit`: Exit 0.
- `npm run build`: Exit 0.
- `npm test`: 246 Dateien, 1712 Tests, alle grün.
- Emoji-Scan über die geänderten Dateien: 0 Treffer.
- `git diff -- app/tv/layout.tsx`: leer (nicht geändert).
- Screenshots bei 390×844, 1280×720, 1920×1080 in `screenshots/design-e/` gesichtet.
