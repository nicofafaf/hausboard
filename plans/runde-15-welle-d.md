# Runde 15 – Welle D: Start, Dein Tag, Haus, Haus 3D

Ziel: Die vier Seiten werden kürzer und ohne Suchen bedienbar. Kleinste Schrift
16 px am Handy und 28 px an der TV-Fassung, Ziele mindestens 44 px, Fokusring
aus dem Designsystem.

## Vorgehen

1. Bestand messen und ansehen (Baseline 390×844, 1280×720, 1920×1080).
2. Reine Logik zuerst mit Tests absichern:
   - `startBlocks`: drei Blöcke Heute, Haus, Familie mit je einer Zustandszeile
     und genau einer Aktion.
   - `roomState`: Raumzustand „Heute fällig“, „X offen“, „Alles ruhig“, „Privat“.
   - `haus3d/mode`: Ersatz-Streifen bei kleiner Fläche/schwacher Grafik,
     gemerkte Wahl (`3d` | `strip`).
3. Umbau:
   - Start: drei klare Blöcke, Heute hervorgehoben.
   - Dein Tag: kurze Zeilen, feste große Erledigt-Fläche unten rechts,
     Rückmeldung mit Punkten, danach rückt die nächste Aufgabe nach.
   - Haus: Räume-Streifen mit Zustand, Klick öffnet den Raum, keine langen
     Listen, kein Scrollen auf 1920×1080.
   - Haus 3D: sichtbarer Umschalter 3D/Räume-Streifen, gleiche Räume und
     Zustände, gemerkte Wahl, automatischer Ersatz bei kleiner Fläche oder
     schwacher Grafik.
   - TV-Bild: Miniatur-Bereichsleiste bei 1280×720 ausblenden, wenn sie nicht
     lesbar ist; Treffer nur auf den sichtbaren Inhalt.
4. Prüfen: `npx tsc --noEmit`, `npm run build`, Tests, Emoji-Scan,
   `app/tv/layout.tsx` unverändert.
5. Playwright-Szenario: Aufgabe auf `/tag` abhaken, Seite neu laden, als Selina
   prüfen (Aufgabe erledigt, Punkte stehen).
6. Screenshots und Messwerte in `screenshots/design-d/`; Commit und Push auf
   `freebuff/stand-2026-12-22`, kein Deploy.

## Ergebnis (23.12.2026)

- Start: drei Blöcke Heute, Haus, Familie; Heute hervorgehoben; je eine
  Zustandszeile und eine Aktion; Heute führt in einem Tipp zu Dein Tag.
- Dein Tag: kurze, fest hohe Zeilen; große Erledigt-Fläche unten rechts;
  Rückmeldung „Erledigt · +N Punkte“, danach rückt die nächste Aufgabe nach.
- Haus: Etagenchips und ein Streifen Raumkacheln mit einem Zustand
  (Heute fällig / X offen / Alles ruhig / Privat); Kachel öffnet den Raum;
  kein Scrollen auf 1920×1080 und 1280×720.
- Haus 3D: sichtbarer Umschalter 3D | Räume-Streifen, Wahl in
  `hausboard_haus3d_mode` gemerkt; Streifen voreingestellt bei kleiner Fläche,
  kurzer Höhe (< 760 px), fehlendem WebGL oder schwacher Grafik.
- TV-Bild: Miniatur-Dock in schmalen Bildern (< 720 px) ausgeblendet; nur der
  Inhalt ist dort Trefferfläche.
- Messwerte: 16 px Handy / 28 px TV, Ziele >= 44 px, 12/12 Fokus-Kombinationen
  mit Designsystem-Ring, alle Tests grün, `app/tv/layout.tsx` unverändert.
- Lehre für die nächste Runde: globale Klassennamen wie `.rooms` aus
  `globals.css` vor dem Überschreiben explizit auf eine Spalte setzen; an der
  TV-Fassung mit 28 px zuerst die Höhe bei 1280×720 prüfen.
