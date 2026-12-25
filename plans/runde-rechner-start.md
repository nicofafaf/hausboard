# Runde Rechner-Start: / ab 1024 px im Aufbau der TV-Seiten

## Vorher

- `/` zeigte nur `HandyStart` (Keyart vollflächig, Titelblock unten links,
  Karten in zwei Zeilen, unten Zurück/Start) – auch am breiten Rechnerfenster.

## Jetzt

- `components/start/DesktopStart.tsx` + `components/start/desktop-start.css`:
  - links der Textblock auf `#0b0d10`: HAUSBOARD-Zeile mit Messing-Raute,
    Uhr (`TvClock`), Datum, großes „Heute“ in Serifenschrift, Messingstrich,
    Statussatz, Messingfeld mit der wichtigsten Zahl;
  - rechts die Keyart `heute.jpg` als großes Bild mit Messingkante und Scrims;
  - darunter fünf Karten mit denselben Keyarts wie am Handy/TV, Namen in
    Messing im Bild. Aktive Karte hell mit 2-px-Messingrand, Rest
    `saturate(0.42) brightness(0.5)`. Mouse-Hover setzt die aktive Karte,
    Pfeiltasten wechseln mit Umlauf und setzen den Fokus, Enter öffnet
    (auch ohne Kartenfokus über den Fenster-Listener).
- `app/page.tsx` rendert `DesktopStart` und `HandyStart`; das CSS schaltet um:
  `.dstart` erscheint ab 1024 px, `.hstart` wird dort ausgeblendet.
- Keine neuen Farben, keine Emojis, `prefers-reduced-motion` schaltet alle
  Übergänge ab.

## Messung

`BASE=http://127.0.0.1:3017 node tmp/rechner-start-check.mjs`

Ergebnis in `screenshots/runde-rechner-start/messwerte.json`, Screenshots
daneben.

| Messwert | 1440×900 | 1280×800 |
|---|---|---|
| kleinste Schrift | 18 px | 17 px |
| kleinstes Ziel | 250 × 140,6 px | 222,2 × 125 px |
| kleinster Kontrast (Pixelprobe, 11 Proben) | 6,85:1 | 6,85:1 |
| Überläufe / Elemente außerhalb | 0 / 0 | 0 / 0 |
| Scrollen | nein | nein |
| Pfeiltasten mit Umlauf, Enter, Klick | alle 5 Karten ok | alle 5 Karten ok |
| Palette-Verstöße | 0 | 0 |
| Handy 390×844 | `.hstart` sichtbar, `.dstart` aus, kein Querscrollen | |

`npx tsc --noEmit` 0 Fehler, `npm run build` 0.

## Schwach

- Der Kontrast der Karten-Etiketten ist aus Screenshot-Pixeln gemessen; das
  kleinste Ergebnis (6,85:1) war das aktive „Start“-Bild, der Rest liegt bei
  7,7–8,0:1. Auf anderen Keyarts kann der Grund dunkler oder heller sein.
- Hover setzt nur die aktive Karte, nicht den Tastaturfokus. Nach einem
  Hover wechselt die erste Pfeiltaste von der gehoverten Karte aus.
- Die Uhr kommt aus `TvClock` (Europe/Berlin, 15-s-Takt), wie am Handy/TV.
- Unter 1024 px bleibt der Handy-Aufbau; ein Zwischenlayout (Tablet quer)
  gibt es nicht.
