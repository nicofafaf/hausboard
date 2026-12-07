# 3D-Bestände: was wir haben und was wir damit tun

Diese Übersicht beantwortet eine Frage: Welche Pakete liegen im Bestand, welche
Dateien davon benutzt das Projekt wirklich, und was fehlt noch. Die Zahlen in
der Spalte „Dateien" sind der gemeldete Bestand je Paket; die Spalte „Was wir
davon wirklich nutzen" nennt ausschließlich Dateien, die im Repo liegen und im
Code geladen werden. Was hier nicht steht, ist nicht eingebunden – auch wenn es
im Bestand liegt.

## Übersicht

| Paket | Dateien | Was wir davon wirklich nutzen | Wofür | Was noch fehlt |
| --- | ---: | --- | --- | --- |
| Universal Base Characters | 122 | `public/3d/char/base_male.glb`, `public/3d/char/base_female.glb` sowie acht Teile unter `public/3d/char/hair/`: `Hair_Buns`, `Hair_Long`, `Hair_SimpleParted`, `Hair_Buzzed`, `Hair_BuzzedFemale`, `Hair_Beard`, `Eyebrows_Regular`, `Eyebrows_Female` | Basis-Körper für jede Figur; die acht Teile sind Frisuren, Bart und Augenbrauen für die Charakterauswahl im Figureneditor | Kopf-Rig-Variante der Frisuren (für Kopfdrehungen und Nicken), weitere Bartformen, mehr Augenbrauen-Varianten, Kleidungsstücke |
| Fantasy Races Kit | 47 | nichts | – | Komplett ungenutzt. Wäre der Bestand für andere Figurentypen (Elfen, Zwerge und Ähnliches) – erst sinnvoll, wenn der Haushalt so etwas braucht |
| Animation Library 1 | 9 | `public/3d/anim/ual1.glb` | Lauf- und Stehbewegungen der Figuren an Brett, TV und Podest. Die Clip-Namen werden zur Laufzeit aus der Datei gelesen (`lib/avatar3d.ts`, `pickClip`) und den Rollen „stehen", „gehen", „jubeln", „nicken" zugeordnet | Eigene Clips für Sitzen, Winken und Übergeben; die Datei liefert nur, was sie eben liefert |
| Animation Library 2 | 13 | nichts | – | Ungenutzt. Wäre die Ergänzung für weitere Bewegungen, ohne die erste Bibliothek anzufassen |
| PokerSet | 295 | `public/3d/table/poker_table.glb`; die Karten selbst werden nicht aus dem Paket geladen, sondern im Code gezeichnet (`components/cards/cardTextures.ts`, Canvas-Texturen) | Pokertisch und Schwimmen am TV und am Handy: das Tischmodell trägt die 2D-Karten und Chips (`components/cards/PokerTableModel.tsx`, `PokerScene`, `SchwimmenScene`) | Weitere Tischmodelle, Stühle, Chips als echte Modelle statt gezeichneter Flächen |
| Medieval Village | 936 | nichts | – | Ungenutzt. Wäre der Bestand für eine begehbare Umgebung oder ein Haus von außen; das Projekt zeigt Räume bisher nur als Grundriss |
| Stylized Nature | 454 | nichts | – | Ungenutzt. Wäre der Bestand für Garten, Terrasse und Außenbereiche |
| Bestiary | 22 | nichts | – | Ungenutzt. Wäre der Bestand für Gegner oder Tiere in Spielen |
| PSX | 20 | nichts | – | Ungenutzt. Anderer Stil als die jetzigen Figuren; ohne eigene Szene nicht sinnvoll zu mischen |
| Waifus | 850 | nichts | – | Ungenutzt. Passt nicht zum reduzierten Figurenstil des Hauses und wird deshalb bewusst nicht eingebunden |

## Was im Repo tatsächlich liegt

Unter `public/3d` liegen derzeit genau diese Dateien:

- `char/base_male.glb`, `char/base_female.glb` – die beiden Basis-Körper.
- `char/hair/` – die acht oben genannten Frisur-, Bart- und Augenbrauen-Teile.
  Dieses Verzeichnis wird auf dem Server eingebunden und ist nicht Teil des
  Repos; die Dateien werden unter denselben Pfaden ausgeliefert.
- `anim/ual1.glb` – die Animationsbibliothek 1.
- `table/poker_table.glb` – der Pokertisch.

Alles andere aus den Paketen liegt nicht im Projekt.

## Wie eine Figur zusammengesetzt wird

Eine Figur ist zuerst ein kompakter Seed aus Zahlen (`lib/avatar.ts`): Gesicht,
Augen, Mund, Frisur, Haarfarbe, Hautton, Kleidung, Größe, Hut. Aus diesem Seed
zeichnen die SVG-Porträts und die Ganzkörperfigur. Für die 3D-Darstellung kommt
derselbe Seed durch `lib/avatar3d.ts`: Er wählt den Basis-Körper, die Farben und
die Körpergröße, die Szene setzt die Figur auf eine feste Höhe und stellt sie
mit den Füßen auf den Boden.

Die Auswahl der echten Teile (Körper, Frisur, Bart, Augenbrauen) kommt als
eigene, strukturierte Angabe an der Person dazu. Der Katalog dafür ist
`lib/characters/assets.ts`; die Teile werden im Editor als echte 3D-Vorschauen
angeboten und an jeder Stelle mitgeladen, an der eine Figur in 3D steht. Das
SVG-Porträt übernimmt aus derselben Angabe die nächstliegende Frisurform und
die vorhandene Haarfarbe, bleibt aber eine Zeichnung.

## Wo 3D wirklich läuft

- **Figuren am TV** (`components/tv/TvScreen.tsx`, `Avatar3dStage` mit
  `AvatarScene`): die Personen des Haushalts als Reihe, mit Animation.
- **Rallye-Brett** (`components/games/RallyeTv.tsx`): die Spielfiguren laufen
  über das Brett, ohne WebGL steht dort das SVG.
- **Spielabend-Podest** (`components/games/spielabend/SpielabendTv.tsx`): die
  ersten drei Plätze, die Siegerfigur jubelt.
- **Figureneditor** (`app/figur`): die 3D-Vorschauen der auswählbaren Teile
  und daneben die SVG-Vorschau der ganzen Figur, die gespeichert wird.
- **Pokertisch und Schwimmen** (`components/cards/PokerTableModel.tsx` und die
  Szenen darum): das Tischmodell, darauf gezeichnete Karten.

Der Partymodus zeigt am TV ein 2D-Brett ohne Figuren; dort gibt es nichts
anzuwenden. Die Konsole zeigt Personen als Porträt (`AvatarPortrait`), also
ohne 3D – dort wirkt die Auswahl über die Frisurform und die Haarfarbe.

## Was als Nächstes fehlt

1. **Kopf-Rig für die Frisuren.** Die eingebundenen Teile sitzen ohne Knochen
   auf dem Kopf. Für Kopfdrehungen und Nicken beim Gehen braucht es die
   geriggte Variante; die ist laut Bestand vorhanden, aber noch nicht
   eingebunden.
2. **Mehr Bart- und Augenbrauenformen.** Derzeit gibt es genau einen Bart und
   zwei Augenbrauen-Paare. Für die Vielfalt im Haushalt ist das die engste
   Stelle.
3. **Kleidung als Modell.** Shirts sind bisher nur eingefärbte Flächen des
   Körpers, keine eigenen Teile.
4. **Fantasy Races Kit.** Liegt bereit, ist aber ohne Anlass nicht eingebunden.
5. **Umgebungen.** Medieval Village und Stylized Nature wären der Bestand für
   Haus, Garten und Außenansicht; das Projekt kennt bisher nur Grundrisse.
6. **Tiere und Gegner.** Das Bestiary liegt ungenutzt; Spiele ohne Gegner
   brauchen es nicht.
7. **Weitere Animationen.** Animation Library 2 könnte Sitzen, Winken und
   Übergeben liefern; eingebunden ist bisher nur die erste Bibliothek.
