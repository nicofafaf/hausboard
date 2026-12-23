# Runde 23 – Wellen R (Handy) + S (TV)

Ziel: Bausteine aus `components/ui/hb/` und die 40 Symbole auf allen Handy- und TV-Flächen einsetzen; keine alten Karten-/Knopf-/Zeilen-Klassen für neue Flächen.

## Abnahme
- `npx tsc --noEmit`, `npm run build`, `npm test` grün.
- `scripts/tv-welle-i-check.mjs`: 32 Fälle, 0 Fehler.
- `scripts/design-pq-check.mjs`: Symbole, Bewegung, Seiten, TV grün.
- `scripts/design-rs-check.mjs` -> `tmp/r23-design-rs.log`: alle Handy-Seiten 390x844 und alle TV-Bühnen 1280x720 mit Überlappungen, außerhalb, kleinster Schrift, kleinsten Zielen, waagerechtem Scrollen.
- Screenshots vorher/nachher vollständig in `screenshots/design-r/` und `screenshots/design-s/`.
- Design-Bibel um Runde 23 ergänzt, Commit + Push, kein Deploy.

## Arbeitspakete
1. Gemeinsame Bausteine: `Icon` überall, hb.css ergänzen (TV-Größen, volle Breite), Prüfskript.
2. Handy-Kern: Heute, Woche/Tage, Einkauf, Müll, Meine, Verlauf, Chronik.
3. Handy-Essen: Essen, Kisten, Budget, Duell, Sammlung, Packs.
4. Handy-Verwaltung: Einstellungen, Personen, Mehr, Verwaltung, Figur, Kalender, Spiele/Welt, Haus.
5. TV: gemeinsamer `tvframe`, hb-Bausteine und Symbole auf allen Bühnen.
