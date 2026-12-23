# Runde 25 – Welle U: Abnahme Design-Ausbau Teil 1 (N–U)

Ziel: Ehrliche Abnahme statt Neubau. 61 Konsolenseiten, 19 TV-Bühnen, Zustände und Kopplung prüfen; Code-Befunde fixen; Rest als Prüfliste und Abnahmeprotokoll dokumentieren.

## Vorgehen
1. Bestandsaufnahme: alle 61 Routen + 19 TV-Bühnen mit Screenshots, Textkürzungen, Fokus, Farbe, Altklassen prüfen.
2. Echte Zustände testen: Leer, Fehler, Erfolg, Laden, Kopplung ohne/mit falschem Code, Netz weg.
3. Befunde im Code beheben (kleinste Änderung): Layout-Überlappungen, abgeschnittener Text, alte Klassen, Off-Palette-Farbe, fehlende Folgesätze, Netz-weg-Zustand.
4. Alle Skripte erneut laufen lassen und mit Datum in `tmp/r25-abnahme.log` sammeln.
5. Screenshots `screenshots/abnahme-1/`: Bereichsübersichten + vorher/nachher je behobener Stelle.
6. `docs/abnahme-teil-1.md` mit Urteil, Messwerten, Befunden, offenen Punkten, Prüfliste für echtes Gerät.

## Abnahme
- `npx tsc --noEmit`, `npm run build`, `npm test` grün.
- Skripte grün: design-t, design-rs, design-pq, tv-welle-i, assets:check.
- Ein Commit + Push auf `freebuff/stand-2026-12-22`, kein Deploy.
