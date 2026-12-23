# Runde 18 – Welle G: gemeinsame Abnahme Handy und TV

Basis: `freebuff/stand-2026-12-22` @ `69dbadd` (Welle F). Kein Deploy.

## Auftrag

1. Alle Screens aus dem Inventar bei 390×844, 1280×720 und 1920×1080 messen:
   kleinster Text, kleinstes Ziel, Scrollen waagerecht/senkrecht, Tab-Schritte
   zur Hauptaktion, Kontrast der wichtigsten Schrift, Leerzustand in Klartext.
2. Nur echte Mängel gegen die zehn Leitprinzipien beheben: TV-Text < 28 px,
   Ziele < 44 px (Handy) bzw. < 56 px (TV), Scrollen auf TV-Flächen, fehlender
   Fokusring, Neon/Glas/Konfetti/Emojis, Farbe außerhalb der Palette.
3. Fünf Bedienwege als durchgehende Szenarien prüfen: Nico handelt, Selina
   sieht es, TV zeigt es.
4. Handy ohne Maus: alle Ziele per Tastatur und Wischen erreichbar, kein Ziel
   unter 44 px.
5. Abschluss: `npx tsc --noEmit`, `npm run build`, `npm test`, Emoji-Scan
   `app/components/lib`; Screenshots `screenshots/design-g/`; Doku
   `screenshots/design-g/messwerte.md`; Commit + Push, kein Deploy.

## Server-Hinweis

Der Stand auf dem Server (Merge `2349ef2`) ist auf `origin` nicht vorhanden
(`git ls-remote` zeigt dort nur `69dbadd`). Auf dem Branch wird `/tv/haus` mit
der vorhandenen Route und `TvHausStage` gemessen; die Welle-F-Schicht bleibt
darin. Die Abweichung zur Serverfassung wird am Ende offen benannt.

## Plan

1. Audit-Skript `tmp/r18-audit.mjs`: 19 Inventar-Screens + alle `/tv`-Seiten,
   3 Größen; misst Text, Ziele, Scrollen, Kontrast (WCAG), Leerzustand,
   Tab-Schritte zur Hauptaktion, Tastatur-/Fokusring- und Wischprobe am Handy.
2. Messwerte sichten, echte Verstöße minimal in CSS/Seiten beheben, neu bauen
   und erneut messen.
3. Fünf Szenarien mit Playwright durchspielen und protokollieren
   (Nico → Selina → TV).
4. Screenshots ansehen, Doku schreiben, Checks fahren, committen und pushen.

## Abnahme

- Jede Messzeile mit Zahl und Stelle; keine erfundenen Werte.
- Keine offenen Verstöße gegen die harten Regeln (oder ehrlich benannt).
- `tsc`, Build, Tests grün; Emoji-Scan 0.

## Ergebnis

- Messung: 18 Handy-Screens (390×844) und 15 TV-Routen (1280×720, 1920×1080);
  alle TV-Seiten min. Text 28 px, Ziele ≥ 56 px, kein Scrollen; Handy keine
  `tinyTargets`, alle Fokusringe vorhanden, Wischen auf allen 18 Screens ok.
- Echte Fixes: `/tv/familieparty` (Shell + 28 px + 56-px-Ziel + Farbtasten),
  Einstellungen-Checkboxen 44×44, Fokusringe an Datums-/Zeitfeldern.
- Doku: `screenshots/design-g/messwerte.md` mit Tabelle je Screen/Größe,
  fünf durchgespielten Szenarien und offenen Stellen.
- Offen: Server-Merge `2349ef2`/`TvHaus` nicht auf `origin`; `/tv/haus` mit
  `TvHausStage` gemessen. Palette-Nebenfarben, `/wochenzug` 404, Selina-Rolle
  ohne `/woche` und `/sonntag`, Kistenstaffel-409 in Test-DB.
- Checks: `tsc` 0, Build 0, `npm test` 247 Dateien/1718 Tests grün, Emoji-Scan 0.
- Kein Deploy.
