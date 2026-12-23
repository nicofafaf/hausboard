# Runde 17 – Welle F: TV-Bühne Feinschliff

Basis: `freebuff/stand-2026-12-22` @ `5c32478` (Welle E gemergt als `1fd29d0`).
Nichts deployen.

## Auftrag

1. Alle elf TV-Stufen (`/tv`, `/tv/buehne`, `/tv/zug`, `/tv/kisten`,
   `/tv/chronik`, `/tv/budget`, `/tv/muell`, `/tv/sonntag`, `/tv/haus`,
   `/tv/essen`, `/tv/erinnerung`) an die zehn Leitprinzipien angleichen:
   gleiche Kopfzeile, Fokusring 3 px Messing, gleiche Dock-Logik, keine
   Ausreißer bei Schrift, Radien und Abständen.
2. Leerzustände als ganze Sätze mit nächstem Schritt.
3. Übergänge einheitlich 380 ms, ruhig, ohne Springen und Flackern.
4. Farbtasten der Fernbedienung: Rot/Grün/Gelb/Blau springen direkt auf
   vier wichtige Bereiche je Stufe; Kürzel sichtbar und kurz erklärt.
5. Welle-E-Reste:
   - `/essen/budget` (985/720) und `/essen/rueckblick` (787/720) ohne
     Scrollen bei 1280×720.
   - `/einstellungen`: „Einrichten“ ohne 182 Tab-Schritte erreichbar.
   - `/packs`: kein inneres Scrollen bei 390 und 1280, SVG-Überlauf klären.
6. Harte Regeln: nur `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`; TV-Text
   ≥ 28 px, TV-Ziele ≥ 56 px, kein Scrollen auf dedizierten TV-Flächen;
   Handy ≥ 16 px, Ziele ≥ 44 px; nur Richtung/OK/Zurück/Farbtasten;
   `app/tv/layout.tsx` nur additiv ändern; nichts deployen.

## Baseline (Playwright, 23.12.2026, Stand 5c32478)

| Stufe | 1280×720 | 1920×1080 | Befund |
|---|---|---|---|
| `/tv` | kein Scroll, minText 28, minTarget 115×48 | dto. | Ziele 48 px |
| `/tv/buehne` | kein Scroll, minText 28, kein Ziel | dto. | Dock bricht in zwei Zeilen; keine Fokussierbarkeit |
| `/tv/zug` | kein Scroll, minText 24,3 („HausBoard“), Ziel 145×44 | minText 25,6 | Kopf abgeschnitten, Ton aus oben angeschnitten |
| `/tv/kisten` | `.kkv` innen 1156/720, minText 28, Ziel 172×48 | minText 14 („HB“) | Inhalt unten abgeschnitten, Chips überlappen |
| `/tv/chronik` | kein Scroll, minText 28, Ziel 275×56 | dto. | Leerzustand schon Satz |
| `/tv/budget` | kein Scroll, minText 28, Ziel 142×56 | dto. | Fuß bricht um |
| `/tv/muell` | kein Scroll, minText 28, Ziel 146×56 | dto. | Leerzustand schon Satz |
| `/tv/sonntag` | `.stv` 1287/1280 (7 px horizontal) | kein Überlauf | 7 px horizontal |
| `/tv/haus` | 404, 885/720, minText 14 | 1245/1080 | Route fehlt |
| `/tv/essen` | kein Scroll, minText 28, Ziel 220×48 | dto. | Ziele 48 px |
| `/tv/erinnerung` | leitet auf `/tv?ambient=1` | dto. | außerhalb Fenster; ambient minText 14/16,2 |
| `/essen/budget` | 985/720 | – | Welle-E-Rest |
| `/essen/rueckblick` | 787/720 | – | Welle-E-Rest |
| `/einstellungen` | „Einrichten“ Tab-Schritt 185 | – | Welle-E-Rest |
| `/packs` | innen 901/562; `.foil` 539/340 | 390: innen 913/673 | Welle-E-Rest, SVG-Überlauf |

## Plan

1. Reine Logik + Tests: `lib/tv/welleF.ts` (Farbtasten-Zuordnung je Stufe,
   Tastennormalisierung, 380-ms-Konstante).
2. `components/tv/TvColorKeys.tsx`: sichtbare Leiste mit Kürzeln und kurzer
   Erklärung; Rot/Grün/Gelb/Blau fokussieren das markierte Ziel, das nicht
   fokussierbare Ziel bekommt `tabindex="-1"` und Fokusring.
3. `app/tv/layout.tsx` additiv: gemeinsames CSS und Farbtasten einhängen;
   `TvKeys` und `TvPresencePing` bleiben.
4. `app/tv/tv-welle-f.css`: gemeinsamer Fokusring 3 px Messing, Mindestziele
   56 px, Kopfzeilen-/Radien-Normalisierung, 380-ms-Übergänge, Leiste.
5. `/tv/haus` als echte Route mit `TvHausStage`, gemeinsamer Kopf/Dock/Leiste
   und Leerzustand in Klartext.
6. Leerzustände in Klartext: Bühne (Essen, Spiele, Müll, Haus), `/tv`-
   Wochenleiste und Ambient, Budget, Übersicht, Erinnerung.
7. TV-Ausreißer beheben: `.kkv` 1280, „HB“ aus, `.stv` 7 px, `/tv/zug`
   Kopf/Ton, `/tv`- und `/tv/essen`-Ziele, Bühnen-Dock einzeilig.
8. Welle-E-Reste: Budget/Rückblick kompakt für 1280×720, Einstellungen-
   Sprungleiste zu „Einrichten“, Packs kompakt ohne Innen-Scroll, `.foil`
   seitlich bündig.
9. Checks: `tsc`, `npm run build`, `npm test`, Playwright-Messskript für
   11 Stufen × 2 Größen inkl. Farbtasten, Scrollen, Fokus; Screenshots in
   `screenshots/design-f/` ansehen und iterieren; Szenario
   „Wenn ich …, und …, dann sieht der andere …“; Emoji-Scan 0.
10. `screenshots/design-f/messwerte.md`, Plan-Ergebnis, Commit + Push auf
    `freebuff/stand-2026-12-22`.

## Abnahme

- Alle elf Stufen: minText ≥ 28 px, Ziele ≥ 56 px, kein Dokument- oder
  Innen-Scrollen, Fokusring 3 px `#c9a227`, Farbtasten springen und sind
  sichtbar erklärt.
- Leerzustände sind ganze Sätze mit nächstem Schritt.
- `/essen/budget` und `/essen/rueckblick` 720/720 bei 1280×720.
- `/einstellungen`: „Einrichten“ per Sprungleiste in wenigen Tabs.
- `/packs`: 390 und 1280 ohne Innen-Scrollen; `.foil` ohne Überlauf.
- `tsc`, Build, `npm test` grün; Emoji-Scan 0.

## Ergebnis

Umgesetzt und auf dem Produktionsbuild gemessen (Details in
`screenshots/design-f/messwerte.md`):

- Alle elf TV-Stufen bei 1280×720 und 1920×1080: minText 28 px, kein
  Dokument- oder Innen-Scrollen, Ziele ≥ 56 px (wo Bedienziele vorhanden),
  gleiche Kopfzeile/Radien/Abstände, gemeinsame Farbtasten-Leiste.
- Farbtasten: 88/88 Treffer (11 Stufen × 2 Größen × 4 Tasten), Ring 3 px
  `#c9a227`, sichtbare Kürzel mit Kurzerklärung.
- Leerzustände in Klartext mit nächstem Schritt ergänzt.
- Übergänge 380 ms in der gemeinsamen TV-Schicht; Test prüft Konstante und
  Fokusring.
- `/essen/budget` 720/720 und `/essen/rueckblick` 720/720 bei 1280×720;
  `/einstellungen` „Einrichten“ in 2 Tab-Schritten; `/packs` 390 ohne
  Innen-Scrollen (673/673) und 1280 ohne Innen-Scrollen (562/562), SVG bündig,
  Ursache `.foil__sheen` statisch gemacht.
- `npx tsc --noEmit` 0, Build grün, `npm test` 247 Dateien/1718 Tests grün,
  Emoji-Scan in `app/`, `components/`, `lib/` 0 Treffer.
- Playwright-Szenario Nico trägt 7,77 € ein → TV und Selina sehen 20,27 €.
- Offen: kein echtes TV-Gerät (Chromium); `/tv/erinnerung` leitet außerhalb
  des Fensters auf `/tv?ambient=1` um; `/tv/buehne`, `/tv/zug`, `/tv/haus`
  haben keine interaktiven Bedienziele.
