# Store-Paket

Alles, was für den Store gebraucht wird, an einem Ort.

## Inhalt

- `icon-1024.png` – App-Icon 1024×1024, Grund `#0b0d10`, Marke in Messing `#c9a227`.
- `feature-grafik.png` – Feature-Grafik 1024×500, dunkler Grund, Logo mittig, Messingstrich.
- `screenshots/handy-1.png` … `handy-3.png` – 1242×2688 (Ansicht 414×896 mit Faktor 3).
- `screenshots/tv-1.png` … `tv-3.png` – 1920×1080 (Ansicht 1280×720 mit Faktor 1,5).
- `texte/de.json`, `texte/en.json` – Titel, Kurzbeschreibung, Langbeschreibung, Schlagwörter.

Alle Bilder kommen aus dem Demo-Raum `/demo` der App. Farben und Stil sind die der App:
`#0b0d10`, Messing `#c9a227`, warm `#f2efe9`, Sekundärgrau `#9aa3ad`. Kein Neon, kein Blau, keine Emojis.

## Neu erzeugen

```bash
node scripts/w7-p1-generate.mjs
node scripts/w7-p1-check.mjs
node scripts/w9-p4-check.mjs
```

Der Generator braucht die gebaute App (`.next`) und Chromium (er nutzt denselben Prüf-Aufbau wie die TV-Checks).
Mit `--out <verzeichnis>` oder `STORE_OUT=<verzeichnis>` schreibt er in ein anderes Verzeichnis (Standard: `store/`).

## Prüfen, ob die Bilder aktuell sind (W9 P4)

`node scripts/w9-p4-check.mjs` (läuft auch in `npm run check:wellen` als `w9-p4`) erzeugt die Bilder
in ein temporäres Verzeichnis und vergleicht sie Byte für Byte mit `store/`. Nichts in `store/` wird
dabei überschrieben. Weicht ein Bild ab, endet die Prüfung rot mit „Store-Bilder veraltet, neu erzeugen“,
der Liste der Dateien (Maße, Bytes, Pixelunterschied) und dem Befehl `node scripts/w7-p1-generate.mjs`.
Der Generator wartet auf Schriften und Bilder und nimmt Screenshots ohne Animationen auf, damit die
Bilder bei jedem Lauf gleich aussehen.

## Sprache und Rahmen (W8 P2)

- `node scripts/w7-p1-generate.mjs` erzeugt das Paket aus dem Demo-Raum `/demo`:
  - Icon `icon-1024.png` und `feature-grafik.png` (1024×500),
  - Handy-Screenshots 1242×2688 auf Deutsch (`handy-1..3.png`) und Englisch (`handy-en-1..3.png`),
  - TV-Screenshots 1920×1080 auf Deutsch (`tv-1..3.png`) und Englisch (`tv-en-1..3.png`),
    im dunklen Rahmen mit Untertitel „HausBoard am Fernseher“ / „HausBoard on TV“.
- Der Demo-Raum zeigt Fotos (ein Testfoto je Person) und Beispielkosten (Summe 134,80 € / €134.80).
- Store-Texte liegen in `store/texte/de.json` und `store/texte/en.json`; die Demo-Texte in `lib/store/demoTexte.ts`.
