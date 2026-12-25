# Runde: Handy-Seiten Tag, Essen, Haus (2026-12-25)

Die drei Handy-Seiten `/tag`, `/essen` und `/haus` stehen jetzt im Aufbau des neuen Handy-Starts (5804bfa):
vollflächiges Keyart, dunkler Verlauf, Marke mit Messing-Raute, Uhr, kurzes Datum in Messing, großer Serifentitel,
Messingstrich, ein Status-Satz, ruhiges Feld mit 1-px-Messingkante, Karten mit Goldfokus, unten Zurück und Start.

## Dateien

- Neu: `components/start/HandyPage.tsx` (Rahmen für alle drei Seiten), `components/start/handy-page.css`,
  `components/start/HandyKarten.tsx` (Kartenreihe mit Goldfokus und Pfeiltasten), `components/deintag/TagHeute.tsx`,
  `components/deintag/tag-heute.css`, `lib/haushalt/hausRaeume.ts` (gemeinsame Raumliste), `scripts/handy-seiten-check.mjs`.
- Umgebaut: `app/tag/page.tsx`, `app/essen/page.tsx`, `app/haus/page.tsx`.
- Angepasst: `components/start/HandyStart.tsx` (optionales `feldHref`), `components/start/handy-start.css` (Feld als Link),
  `app/page.tsx` (Feld zeigt auf `/tag`).
- Wiederverwendet: `components/start/handy-start.css`, `components/start/HandyStartNav.tsx`, `components/tv/TvClock.tsx`.
- Keyarts: nur vorhandene Bilder aus `docs/asset-herkunft.md` (heute.jpg, essen.jpg, haus-detail.jpg, essen/*.jpg, haus/*.jpg).
  Keine neuen Bilder.

## Funktionen

- `/tag`: bis zu drei Tagesaufgaben sichtbar, Auswahl, „Erledigt“ mit Punkten, „Noch N weitere Aufgaben in der Woche“,
  leise Zeilen Rotation und Müll. Sonntagsritual-Banner und Müllkarte entfallen (Müll als Zeile).
- `/essen`: Karten Wochenpack (`/woche`), Kisten (`/essen/kisten`), Einkauf (`/einkauf`), Budget (`/essen/budget`),
  Sammlung (`/essen/sammlung`).
- `/haus`: Räume Küche, Wohnzimmer, Bad, Flur, Terrasse; leise Zusatzlinks Haus 3D, Personen, Verlauf.

## Prüfung

`node scripts/handy-seiten-check.mjs` (Playwright 390×844 und 360×800, `screenshots/handy-seiten/messung.json`):
alle Seiten laden ohne Scrollen, Schrift ab 16 px, Ziele ab 44 px, Kontrast ab 4,5:1, nur die vier Palettefarben,
keine Emojis oder Tastenhinweise, Kette Start → Tag → Essen → Haus und zurück, `prefers-reduced-motion` ohne Übergang.
`npx tsc --noEmit`, `npm run build` grün; `npx vitest run` mit den bekannten 7 roten Testdateien.
