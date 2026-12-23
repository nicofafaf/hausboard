# Welle F – Messwerte (TV-Bühne Feinschliff)

Gemessen mit Playwright/Chromium auf dem Produktionsbuild (`npm run build`,
`next start`), Test-DB, 23.12.2026. Nico (`32458`), TV gekoppelt.
„Kleinster Text“ = kleinste sichtbare Textgröße ohne SVG; „kleinstes Ziel“ =
kleinstes sichtbares Bedienelement (Links, Buttons, Eingaben, fokussierbare
Container). Scrollen = Dokument `scrollHeight/clientHeight` bzw.
`scrollWidth/clientWidth`; alle Werte 720/720 bzw. 1080/1080 und 1280/1280 bzw.
1920/1920, also **kein Scrollen**.

## Elf TV-Stufen

| Stufe | Größe | Kleinster Text | Kleinstes Ziel | Scrollen | Fokussierbares | Schritte zur Hauptaktion (Tab) |
|---|---|---|---|---|---|---|
| `/tv` | 1280×720 | 28 px | 115×56 px (Pause) | nein | 7 | 1 (Pause) |
| `/tv` | 1920×1080 | 28 px | 115×56 px (Pause) | nein | 7 | 1 (Pause) |
| `/tv/buehne` | 1280×720 | 28 px | – (keine Bedienziele) | nein | 0 | – (Rot fokussiert Inhalt) |
| `/tv/buehne` | 1920×1080 | 28 px | – (keine Bedienziele) | nein | 0 | – (Rot fokussiert Inhalt) |
| `/tv/zug` | 1280×720 | 28 px | – (keine Bedienziele) | nein | 0 | – (Rot fokussiert Bereich) |
| `/tv/zug` | 1920×1080 | 28 px | – (keine Bedienziele) | nein | 0 | – (Rot fokussiert Bereich) |
| `/tv/kisten` | 1280×720 | 28 px | 172×56 px (Ton aus) | nein | 10 | 9 (Ziehen) |
| `/tv/kisten` | 1920×1080 | 28 px | 172×56 px (Ton aus) | nein | 10 | 9 (Ziehen) |
| `/tv/chronik` | 1280×720 | 28 px | 275×56 px (Zur Kistenstaffel) | nein | 1 | 1 (Zur Kistenstaffel) |
| `/tv/chronik` | 1920×1080 | 28 px | 275×56 px (Zur Kistenstaffel) | nein | 1 | 1 (Zur Kistenstaffel) |
| `/tv/budget` | 1280×720 | 28 px | 142×56 px (Zurück) | nein | 1 | 1 (Zurück) |
| `/tv/budget` | 1920×1080 | 28 px | 142×56 px (Zurück) | nein | 1 | 1 (Zurück) |
| `/tv/muell` | 1280×720 | 28 px | 146×56 px (Zurück) | nein | 1 | 1 (Zurück) |
| `/tv/muell` | 1920×1080 | 28 px | 146×56 px (Zurück) | nein | 1 | 1 (Zurück) |
| `/tv/sonntag` | 1280×720 | 28 px | 160×56 px (Weiter) | nein | 1 | 1 (Weiter) |
| `/tv/sonntag` | 1920×1080 | 28 px | 160×56 px (Weiter) | nein | 1 | 1 (Weiter) |
| `/tv/haus` | 1280×720 | 28 px | – (keine Bedienziele) | nein | 0 | – (Rot fokussiert Etage) |
| `/tv/haus` | 1920×1080 | 28 px | – (keine Bedienziele) | nein | 0 | – (Rot fokussiert Etage) |
| `/tv/essen` | 1280×720 | 28 px | 220×56 px (Kistenstaffel) | nein | 6 | 4 (erste Sammlung) |
| `/tv/essen` | 1920×1080 | 28 px | 220×56 px (Kistenstaffel) | nein | 6 | 4 (erste Sammlung) |
| `/tv/erinnerung` | 1280×720 | 28 px | 165×56 px (Abmelden, Ambient) | nein | 1 | – (leitet auf `/tv?ambient=1`) |
| `/tv/erinnerung` | 1920×1080 | 28 px | 165×56 px (Abmelden, Ambient) | nein | 1 | – (leitet auf `/tv?ambient=1`) |

- `/tv/erinnerung` leitet außerhalb des Erinnerungsfensters auf `/tv?ambient=1`
  um; gemessen wurde die tatsächlich angezeigte Ambient-Ansicht.
- `/tv/buehne`, `/tv/zug`, `/tv/haus` haben keine interaktiven Bedienziele;
  die vier Farbtasten fokussieren ihre Bereiche trotzdem sichtbar.
- Bei allen 11 Stufen × 2 Größen (22 Messungen) ist der kleinste sichtbare Text
  28 px, kein Dokument- oder Innen-Scrollen, kein geclippter Inhalt.
- Hauptaktion per Farbtaste: **Rot** fokussiert auf jeder Stufe den
  Hauptbereich in **1 Schritt**; die Tab-Strecke oben gilt für reines
  Durchtippen ohne Farbtaste.

## Farbtasten (Rot/Grün/Gelb/Blau)

Je Stufe und Größe alle vier Tasten gedrückt: **88/88** Treffer, Fokus jeweils
sichtbar, Ring **3 px `rgb(201, 162, 39)`**, Leiste zeigt die aktive Taste.
Auf jeder Stufe sind die vier Ziele in der Leiste mit Kürzel und Klartext
erklärt (z. B. „Farbtasten springen direkt: **Rot** Budget · **Grün** Rückblick
· **Gelb** Zurück · **Blau** Kopf“).

| Stufe | Rot | Grün | Gelb | Blau |
|---|---|---|---|---|
| `/tv` | Haus | Aufgaben | Budget | Punkte |
| `/tv/buehne` | Inhalt | Bereiche | Hinweis | Koppeln |
| `/tv/zug` | Ziehen | Personen | Kopf | Ton |
| `/tv/kisten` | Ziehen | Kisten | Chronik | Kopf |
| `/tv/chronik` | Neuester | Liste | Kisten | Kopf |
| `/tv/budget` | Budget | Rückblick | Zurück | Kopf |
| `/tv/muell` | Nächster | Weitere | Zurück | Kopf |
| `/tv/sonntag` | Tafel | Weiter | Zurück | Schritte |
| `/tv/haus` | Etage | Plan | Kopf | Hinweis |
| `/tv/essen` | Kisten | Staffel | Duell | Sammlung |
| `/tv/erinnerung` | Haus | Aufgaben | Budget | Punkte (Ambient) |

## Welle-E-Reste

| Seite | Größe | Vorher | Gemessen | Befund |
|---|---|---|---|---|
| `/essen/budget` | 1280×720 | 985/720 | **720/720**, 1280/1280 | kein Scrollen |
| `/essen/rueckblick` | 1280×720 | 787/720 | **720/720**, 1280/1280 | kein Scrollen |
| `/einstellungen` | 1280×720 | 185 Tab-Schritte | **2 Tab-Schritte** zu „Einrichten“ | Sprungleiste mit „Einrichten“ und Ankern; Seite selbst scrollt weiter (Einstellungen sind lang) |
| `/packs` | 390×844 | innen 913/673 | **673/673**, 356/356 | kein inneres Scrollen; Folie 180×240 |
| `/packs` | 1280×720 | innen 901/562 | **562/562**, 1193/1193 | kein inneres Scrollen; Folie 300×400; Packs 547 hoch |

**SVG-Überlauf geklärt:** Nicht die SVG-Grafik war die Ursache, sondern der
animierte Glanz `.foil__sheen` (Sweep verbreiterte die Folie). Der Glanz ist
jetzt statisch; alle SVG-Elemente sind bündig:
390: `foil__art` 180/180, `foil__tear` 180/180, Reißlinie 180/180;
1280: `foil__art` 300/300, `foil__tear` 300/300, Reißlinie 300/300.
`.foil` selbst: 180×240 (sw/cw 180/180) bzw. 300×400 (300/300).

## Playwright-Szenario

„Wenn ich am TV auf `/tv/budget` **Rot** drücke, und Nico am Handy eine
Ausgabe einträgt, dann sieht der andere sie auf der TV-Bühne und Selina am
Handy.“

- TV (`/tv/budget`, 1280×720): Rot fokussiert die Budget-Tafel mit
  3-px-Ring `rgb(201, 162, 39)`; vorher 12,50 €.
- Nico (`/essen/budget`, 390×844): trägt 7,77 € mit Zweck „Welle F Test“ ein;
  Karte steigt von 12,50 € auf **20,27 €**, Eintrag sichtbar.
- TV (`/tv/budget` neu geladen): zeigt **20,27 €** im Essensbudget
  (Screenshot `screenshots/design-f/szenario-tv-budget-1280x720.png`).
- Selina (`/essen/budget`, eigener Login): sieht **20,27 €** und den Eintrag
  „Welle F Test · 7,77 €“.
- Testausgabe danach wieder entfernt.

## Übergänge, Leerzustände, Prüfungen

- 380 ms: gemeinsame TV-Schicht setzt `transition-duration`/`animation-duration`
  auf 380 ms; gemessen an Bühne (`/tv/buehne`, `/tv/sonntag`, `/tv/haus`)
  `0.38s`/`0.38s`, Test `lib/tv/welleF.test.ts` prüft die Konstante 380 ms und
  den 3-px-Fokusring.
- Leerzustände als ganze Sätze mit nächstem Schritt ergänzt in: `/tv`-Ambient,
  Wochenleiste, Bühne (Essen/Spiele/Müll), Kisten, Budget/Rückblick, Müll,
  Zug, Essen, Sonntag, Haus, Erinnerung. Keine „0“-Wüsten oder leeren Flächen.
- `npx tsc --noEmit`: 0 Fehler.
- `npm run build`: grün.
- `npm test`: **247 Testdateien, 1718 Tests bestanden**, inkl. 6 Tests
  `lib/tv/welleF.test.ts`.
- Emoji-Scan über `app/`, `components/`, `lib/` (981 Dateien): **0 Treffer**.

## Offene Stellen / Grenzen

- Kein echtes TV-Gerät; gemessen in Chromium/Playwright. Fernbedienungs-
  Farbtasten sind als Tastaturereignisse `r/g/y/b`, `F1–F4` und
  `ColorF0Red…ColorF3Blue` getestet.
- `/tv/erinnerung` ist außerhalb des Zeitfensters nicht direkt messbar
  (Redirect auf `/tv?ambient=1`); die Erinnerungsansicht selbst bleibt
  ungeprüft.
- `/tv/buehne`, `/tv/zug`, `/tv/haus` sind reine Anzeigeflächen ohne
  interaktive Ziele; „Schritte zur Hauptaktion“ ist dort nur über die
  Farbtasten (Rot = 1) belegt.
