# FamilieParty-Assets

Alle Dateien liegen lokal unter `public/assets/familieparty/`. Farben und
Strichstärken stehen nur in `lib/familieparty/design.ts`; der Generator liest
sie von dort. Keine Datei bringt eigene Farben mit, nichts wird hotlinkt.

## Erneut erzeugen

```bash
npx tsx scripts/familieparty-assets.mjs
```

Danach prüfen:

```bash
npx vitest run lib/familieparty/assets.test.ts
```

## Was liegt wo

| Ordner/Datei | Inhalt | Anzahl |
| --- | --- | --- |
| `cards/*.svg` | 30 Karten: 8 Schlüssel, 8 Rennen, 7 Übung, 7 Sonder | 30 |
| `card-back.svg` | Vektor-Kartenrücken (3:4), vollständig ohne Foto | 1 |
| `card-back-frame.svg` | Rahmen-Overlay mit transparenter Mitte für `card-back.jpg` | 1 |
| `shop/*.svg` | Shop-Icons, gleiche Strichstärke, gleiche 3/4-Perspektive, gleicher Rahmen | 9 |
| `currency/*.svg` | Taler und drei Schlüsselarten, jeweils mit Wert 1 | 4 |
| `tiles/*.svg` | Feldkacheln der fünf Viertel mit Nummernbereich und Namen | 5 |
| `manifest.json` | Name, Größe, Zweck und Einsatzort je Datei plus Palette und Strichstärken | – |
| `uebersicht.html` | Übersichtsseite: alle Karten, Icons und Kacheln auf einer Seite | – |

Die Karten sind 750 × 1000 (3:4) für die Handkarten am Handy. Jede Karte hat
vier Zonen — `data-zone="motif|title|effect|value"` —, ein eigenes Motiv
(`data-motif`) und trägt ihren Typ als Text, damit die Unterscheidung nicht an
der Farbe hängt: Schlüsselkarte (gekerbter Rahmen, Schlüsselloch-Muster),
Rennkarte (Chevron-Rahmen, Streifen), Übungskarte (Rundrahmen, Punkte),
Sonderkarte (Kastenrahmen, Kreuzschraffur).

## Fotos bleiben Rasterbilder

Diese drei Bilder kommen als JPEG ins Verzeichnis und werden **nicht** vom
Generator erzeugt:

| Datei | Zweck | Stand |
| --- | --- | --- |
| `keyart-mainmenu.jpg` | Hero im Hauptmenü | fehlt noch |
| `card-back.jpg` | Foto unter `card-back-frame.svg` | fehlt noch |
| `backdrop-neckar.jpg` | Bühne unter dem Brett | fehlt noch |

Bis die Dateien da sind, greifen im Hauptmenü und auf der Bühne die
Vektor-Ersatzflächen; der Kartenrücken ist mit `card-back.svg` auch ohne Foto
vollständig.
