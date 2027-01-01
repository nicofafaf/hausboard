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
```

Der Generator braucht die gebaute App (`.next`) und Chromium (er nutzt denselben Prüf-Aufbau wie die TV-Checks).
