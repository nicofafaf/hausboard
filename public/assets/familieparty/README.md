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
| `keyart-mainmenu.jpg` | Hero im Hauptmenü | vorhanden (1392 × 752) |
| `card-back.jpg` | Foto unter `card-back-frame.svg` | vorhanden (880 × 1184) |
| `backdrop-neckar.jpg` | Bühne unter dem Brett | vorhanden (1392 × 752) |

Alle drei Dateien sind im Repo vorhanden und im `manifest.json` als geliefert
geführt. Das Hauptmenü (`design.ts: FP_PHOTOS.hero`), der Kartenrücken
(`FamiliePartyCard` mit `card-back.jpg` plus `card-back-frame.svg`) und die
Brettbühne (`app/familieparty.css`) nutzen die Fotos; `card-back.svg` bleibt
der Vektor-Rücken für Ansichten ohne Foto.

## Annahmen, wo das Datenmodell nichts vorgibt

Der Auftrag nennt 30 Karten (8 Schlüssel, 8 Rennen, 7 Ü-Events, 7 Sonder),
9 Shop-Items, 5 Viertel und Taler/Schlüssel als Icons. Das Repo enthält dafür
keine fertige Kartendefinition. Diese Zuordnungen sind gesetzt, nicht belegt:

1. **8 Schlüsselkarten.** Es gibt keinen Kartenkatalog mit acht Schlüsseln.
   Gesetzt sind die sechs Schlüsselfelder aus `lib/games/familieparty/board.ts`
   (museum, stadtkirche, kilian, neckarturm, bildungscampus, trappensee, jeweils
   mit ihrer Schlüsselart) plus die zwei Schlüsselknoten aus
   `lib/games/familieparty/board-graph.ts` (schluesselfund-golden,
   schluesselfund-rostig). Ein Schlüsselfeld hätte auch doppelt zählen können;
   dann wären es acht Karten für sechs Orte.
2. **8 Rennen.** Eins zu eins die acht Einträge aus
   `lib/games/familieparty/minigames/race-cards.json` (Nummern 9–16), Namen und
   Wirkungstexte unverändert übernommen.
3. **7 Ü-Events.** Gesetzt sind die fünf Flaggschiffe aus
   `minigames/catalog.ts` (schleusenwaerter, glockentakt, basstakt, blitzduell,
   blindstopp) plus zwei Bestandsspiele aus `minigames/games.ts` (zahlenjagd,
   merkfolge). Warum genau diese zwei: sie sind die einzigen reinen TV-plus-Handy-
   Spiele mit Zeitspiel-Form neben den Flaggschiffen.
4. **7 Sonder.** Gesetzt sind sieben Brettrollen aus den neun
   `BOARD_EFFECT_LABELS` in `board-graph.ts`: duell, ereignis, shop, nacht,
   gabelung, finale, zielmarke. „start" und „taler" sind weggelassen, weil sie
   keine eigene Karte tragen.
5. **Talerwerte.** Nur wo im Code eine Zahl steht: Shop-Preise aus
   `items.ts`, Abkürzung 2 Taler aus `BOARD_SHORTCUT_COST`. Schlüsselkarten
   zeigen „1 Schlüssel" (Plan: ein Zieltreffer = 1 Schlüssel). Renn- und
   Ereigniskarten tragen bewusst **keinen** Talerwert, weil es dafür keine Zahl
   im Code gibt.
6. **Fünf Viertel.** Die Kacheln folgen den gespielten Vierteln aus
   `board.ts:41` (Neckarsulm, Neckar & Schleuse, Heilbronn Mitte, Bildung,
   Böckingen & draußen) und nicht den Vierteln des neuen Graphen, weil das
   TV-Brett heute `CITY_FIELDS` rendert. Feld 20 (Schleuse) gehört laut
   `CITY_FIELDS` zum Viertel „Neckar & Schleuse", darum die Spanne „5–7 · 20".
7. **Neun Shop-Icons.** `docs/FAMILIEPARTY-PLAN.md` §5 nennt zehn Items mit
   anderen Namen (Wurfglück, Doppelwurf, …). `items.ts` hat neun. Maßgeblich ist
   der Code, also neun Icons; die Plan-Tabelle ist damit veraltet.
8. **Kartengröße 750 × 1000 (3:4)** und die Zonenfolge Motiv / Titel / Wirkung /
   Taler sind aus der Auftragsvorgabe „3:4 am Handy" abgeleitet; einen
   Layout-Standard für Karten gab es im Projekt nicht.
9. **Farbzuordnung der Typen.** Schlüssel = Messing, Rennen = Ziegel, Übung =
   Moos, Sonder = Schiefer. Reine Design-Entscheidung; die Unterscheidung hängt
   zusätzlich an Rahmenform, Muster und Typ-Text.
10. **Motive.** Jedes Motiv ist eine eigene Zeichnung zum realen Namen (Museum,
    Stadtkirche, Neckarturm, Trappensee …). Die Orte sind belegt, die
    Bildkomposition ist meine Setzung – es wurden keine Fotos als Motiv
    verwendet.
11. **Schrift.** Karten tragen Titel in einer Serifenschrift (Georgia-Stack),
    Kleingedrucktes in System-Sans. Das Projekt hat keine Display-Schrift für
    Karten; im Bild steht keine fremde Schriftdatei, Beschriftung bleibt
    SVG-Text.
12. **Einsatzort im Manifest.** Verdrahtet sind inzwischen: Viertelkacheln
    (Emblem im TV-Brett), Taler-/Schlüssel-Icons und Shop-Icons
    (`FamiliePartyShop` am TV und am Handy), Kartenrücken
    (`FamiliePartyCard` mit `faceDown`, Foto plus `card-back-frame.svg`) und
    die Übungs-/Rennkarten in der Album-Reihe am TV, zugeordnet über den
    Minispiel-Titel. Die sieben Sonderkarten und die acht Schlüsselkarten
    stehen weiter als „vorgesehen" im Manifest: für sie gibt es im Spiel
    noch keine Fläche.
13. **Kartenrücken.** `card-back-frame.svg` ist für das 3:4-Foto
    `card-back.jpg` mit transparenter Mitte gebaut. Das Foto liegt vor und wird
    in `FamiliePartyCard` verwendet; `card-back.svg` bleibt der vollständige
    Vektor-Rücken ohne Foto.
