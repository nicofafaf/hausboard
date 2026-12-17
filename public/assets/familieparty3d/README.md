# FamilieParty · 3D-Assets

Hier liegen die zwanzig fertigen 3D-Assets als `.glb` und je eine leichte
Handy-Fassung mit dem Suffix `-lod`.

**Alle Dateien sind maschinell aus den Generator-Seiten dieses Ordners
erzeugt und nicht von Hand bearbeitet.** Wer etwas ändert, ändert die
Generator-Seite und exportiert neu.

## Erzeugen

1. Ordner über HTTP ausliefern, zum Beispiel:
   `python3 -m http.server 8099` in diesem Ordner.
2. Generator-Seite im Browser öffnen, z. B.
   `http://127.0.0.1:8099/taler-generator.html`.
3. Auf **Export** klicken (lädt `<name>.glb` herunter).
   Mit `?selftest=1` exportiert die Seite beim Laden zusätzlich selbst
   und schreibt Bytes, Meshes, Dreiecke und die SHA-256 der Datei in die
   Konsole.

Einheiten: **1 Einheit = 1 cm.** Die GLB speichern also 1,5 statt 0,015. Der
Brett-Loader skaliert später mit Faktor 0,01. Alle Modelle dieser Serie
bleiben bei Zentimetern.

Der Ursprung liegt unten mittig, damit die Assets direkt auf Boden oder
Kachel stehen. Zwei Modelle stehen nicht exakt auf null. Das ist so gewollt:

- `wuerfel.glb`: Unterkante bei −0,019 cm (≈ −0,19 mm). Die Augen stehen
  vor, der Körper selbst steht auf y = 0.
- `taler.glb`: Unterkante bei −0,0005 cm (≈ −0,005 mm). Die Prägung steht
  minimal vor.

Wer die Modelle einbaut, muss diesen kleinen Versatz kennen oder die
Unterkante selbst auslesen.

## Die sechs Dateien

| Datei | Maße L × H × B in cm | Dreiecke | Meshes | y-Unterkante | Größe | LOD-Größe |
| --- | --- | --- | --- | --- | --- | --- |
| `taler.glb` | 3,37 × 0,28 × 3,37 | 69.442 | 9 | −0,001 | 4,71 MB | 0,20 MB |
| `taler-stapel.glb` | 3,41 × 2,50 × 3,43 | 70.206 | 14 | 0,000 | 3,02 MB | 0,15 MB |
| `wuerfel.glb` | 1,04 × 1,04 × 1,04 | 30.204 | 43 | −0,019 | 1,73 MB | 0,15 MB |
| `schluessel.glb` | 4,19 × 0,47 × 1,70 | 16.896 | 6 | 0,000 | 1,45 MB | 0,08 MB |
| `tile-normal.glb` | 4,20 × 0,76 × 4,20 | 9.796 | 6 | 0,000 | 1,42 MB | 0,05 MB |
| `finale-schleuse-horkheim.glb` | 6,00 × 4,56 × 4,40 | 25.274 | 19 | 0,000 | 3,91 MB | 0,13 MB |

Größen in MB = 1 000 000 Byte. Die Maße sind aus der Box der exportierten
Datei gemessen, nicht aus den Generator-Konstanten.

Beim Würfel reicht die Box 0,019 cm unter y = 0. Das kommt von den
Augen-Inlays; der Körper steht auf y = 0.

## Leichte Fassung fürs Handy (`-lod`)

Erzeugt mit `gltf-transform` aus der jeweiligen `.glb`:

1. Texturen als WebP (Qualität 80), Auflösung unverändert.
2. Geometrie mit Draco komprimiert (`--encode-speed 5`).

Die Texturen sind in allen Assets höchstens 256 × 256 Pixel (Gate M). Die
Generator-Seiten zeichnen mit `TEX = 256`; die bereits exportierten GLBs
wurden mit `node scripts/asset-texturen.mjs` auf 256 px nachgezogen, ohne
Geometrie oder Draco-/WebP-Kodierung anzufassen.

| Datei | Größe | Dreiecke |
| --- | --- | --- |
| `taler-lod.glb` | 0,20 MB | 69.400 |
| `taler-stapel-lod.glb` | 0,15 MB | 70.170 |
| `wuerfel-lod.glb` | 0,15 MB | 30.204 |
| `schluessel-lod.glb` | 0,08 MB | 16.896 |
| `tile-normal-lod.glb` | 0,05 MB | 9.796 |
| `finale-schleuse-horkheim-lod.glb` | 0,13 MB | 25.274 |

Alle sechs liegen unter dem Ziel von 800 KB pro Datei.

Die Geometrie ist dieselbe, nicht vereinfacht. Nur beim Taler (−42) und
beim Taler-Stapel (−36) hat der Draco-Encoder entartete Dreiecke
weggeworfen. Alle anderen Dateien haben exakt die gleiche Dreieckszahl.

Die LOD-Dateien brauchen zwei glTF-Erweiterungen:

- `KHR_draco_mesh_compression` – drei.js braucht dafür den Draco-Decoder.
- `EXT_texture_webp` – jeder aktuelle Browser kann WebP lesen.

## Welle 1: Figuren-Sockel und zwei Wegweiser

| Datei | Maße L × H × B in cm | Dreiecke | Meshes | y-Unterkante | Größe | LOD-Größe |
| --- | --- | --- | --- | --- | --- | --- |
| `figuren-sockel.glb` | 1,10 × 1,50 × 1,10 | 720 | 2 | 0,000 | 0,70 MB | 0,02 MB |
| `schild-neckarsteg.glb` | 2,20 × 3,00 × 0,40 | 436 | 4 | 0,000 | 0,54 MB | 0,02 MB |
| `schild-wartberg.glb` | 2,20 × 3,00 × 0,40 | 468 | 8 | 0,000 | 0,59 MB | 0,02 MB |

Dreiecksbudget: Sockel höchstens 800 (erreicht 720), Schilder höchstens 900
(erreicht 436 und 468). Die Zahlen kommen aus dem Selbsttest der
Generator-Seiten.

- `figuren-sockel`: unten 1,1 cm, oben 0,9 cm Durchmesser, 1,5 cm hoch.
  Dunkles Teal-Schwarz, oben ein Messingring, die Auflage liegt 2 mm tief.
- `schild-neckarsteg`: 3,0 cm hoch, Pfosten 0,4 cm, Tafel 2,2 × 0,9 cm,
  Pfeilspitze nach +X, eine Neckarwelle als Relief auf beiden Seiten.
- `schild-wartberg`: gleich aufgebaut, Pfeilspitze nach −X, drei Hügel als
  Relief auf beiden Seiten.

Beide Schilder tragen keine Schrift. Die Tafel ist dunkles Teal, Pfosten und
Relief sind Messing. Die LOD-Fassungen entstehen mit demselben Aufruf wie bei
den ersten sechs Assets (WebP, dann Draco) und liegen bei 0,02 MB.

## Welle 2: die fünf Viertel-Kacheln

Alle fünf Kacheln haben dieselbe Grundfläche und dieselbe Höhe wie
`tile-normal.glb`: 4,20 × 4,20 cm, 0,76 cm hoch. Die Plattform ist 0,36 cm
dick, das Motiv steht höchstens 4 mm darüber. In der Mitte bleibt ein
flacher Teller von 1,7 cm Durchmesser frei, damit eine Figur darauf steht.
Kein Text, keine Figuren.

| Datei | Maße L × H × B in cm | Dreiecke | Größe | LOD-Größe |
| --- | --- | --- | --- | --- |
| `viertel-neckarsulm-mitte.glb` | 4,20 × 0,76 × 4,20 | 1.004 | 0,85 MB | 0,05 MB |
| `viertel-neckarsulm-sued.glb` | 4,20 × 0,76 × 4,20 | 1.220 | 0,89 MB | 0,06 MB |
| `viertel-heilbronn.glb` | 4,20 × 0,76 × 4,20 | 944 | 0,80 MB | 0,05 MB |
| `viertel-boeckingen.glb` | 4,20 × 0,76 × 4,20 | 908 | 0,85 MB | 0,05 MB |
| `viertel-horkheim.glb` | 4,20 × 0,76 × 4,20 | 904 | 0,84 MB | 0,05 MB |

Dreiecksbudget: höchstens 2.000 (erreicht 904 bis 1.220), LOD höchstens
1.000 (erreicht 686 bis 998). Alle Kacheln liegen bei min.y = 0,000.

Motiv je Kachel:

- `viertel-neckarsulm-mitte`: Rathaus mit gestuftem Giebel, zwei schmale
  Häuser, runder Brunnen.
- `viertel-neckarsulm-sued`: fünf Reihenhäuser, drei runde Bäume,
  Spielplatz mit Schaukel.
- `viertel-heilbronn`: gotischer Kirchturm mit Spitze, Glasfassade,
  Flussufer mit Kaimauer und zwei Kränen.
- `viertel-boeckingen`: Bahnlinie mit zwei Schienen und Schwellen,
  Backsteinfabrik mit Kamin, kleines Sportfeld, Stellwerk.
- `viertel-horkheim`: Schleuse mit zwei Stemmtoren, Pegelhaus mit Latte,
  Wehr mit fallendem Wasser.

Die LOD-Fassungen dieser Welle werden zusätzlich vereinfacht (glTF-Transform
`simplify`, Verhältnis 0,45 bis 0,5), danach WebP und Draco. Sie haben
deshalb weniger Dreiecke als die volle Fassung, aber dieselbe Grundfläche
und Höhe.

## Welle 3: Shop-Tresen Weindorf

| Datei | Maße L × H × B in cm | Dreiecke | Größe | LOD-Größe |
| --- | --- | --- | --- | --- |
| `shop-tresen-weindorf.glb` | 4,10 × 3,20 × 2,38 | 1.552 | 1,08 MB | 0,09 MB |

Der Tresen steht auf einer Steinplatte, die Vorderseite zeigt nach −Z. Er hat
eine Markise in Rot und Creme, einen Holztresen mit vier Frontfeldern und
Messingleisten, eine Kiste mit Trauben, ein Fass daneben, ein hängendes
Holzschild ohne Beschriftung und Messinghaken an der Rückwand. Kein Text,
kein Logo.

Budget: höchstens 3.500 Dreiecke (erreicht 1.552). Die LOD-Fassung hat
1.390 Dreiecke (Grenze 1.500) und 0,09 MB (Grenze 0,25 MB). Sie entsteht
wie bei Welle 2: vereinfachen, WebP, Draco.

## Welle F: Gelände (Fluss, Ufer, Weg, zwei Brücken)

Alle fünf Teile liegen als PBR-GLB mit Generator-Seite und `-lod.glb` vor.
Die Wegweiser `schild-neckarsteg.glb` und `schild-wartberg.glb` aus Welle 1
werden in der Szene mit verwendet.

| Datei | Maße L × H × B in cm | Dreiecke | Meshes | Materialien | y-Unterkante | Größe | LOD-Größe | LOD-Dreiecke |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `fluss.glb` | 130,00 × 0,13 × 25,00 | 768 | 1 | 1 | 0,935 | 0,25 MB | 0,02 MB | 384 |
| `ufer.glb` | 130,00 × 5,36 × 31,01 | 2.016 | 2 | 1 | 0,750 | 0,68 MB | 0,02 MB | 1.728 |
| `weg.glb` | 121,39 × 7,89 × 65,92 | 2.016 | 3 | 3 | −0,600 | 1,07 MB | 0,03 MB | 1.062 |
| `bruecke-neckarsteg.glb` | 36,00 × 6,89 × 10,20 | 4.116 | 2 | 2 | 0,000 | 1,23 MB | 0,03 MB | 2.390 |
| `bruecke-wartberg.glb` | 34,02 × 6,24 × 7,65 | 6.200 | 2 | 2 | 0,000 | 1,24 MB | 0,03 MB | 3.500 |

- `fluss`: Wasserfläche bei y = 1,0 cm, folgt der Flussmitte aus
  `brett-kurs.ts`, leichte Wellen, PBR mit Rauheit/Metall und WebP-fähigen
  Texturen.
- `ufer`: Steinkanten und 24 einzelne Steine an beiden Böschungen, folgen
  der Geländehöhe. Die Steinkanten liegen 1,5 mm über dem Gelände, die
  Steine darauf.
- `weg`: Messingrundkurs (7,2 cm breit) und die beiden Abkürzungen (5 cm),
  folgen Gelände und Brückendeck. Drei Materialien (Messing, Holz, Sand).
- `bruecke-neckarsteg`: Steinbogen mit Widerlagern, Pfeilern, Geländer,
  Messingeinlagen und Kappen. Deckenhöhe 4,3 cm über Flussbett.
- `bruecke-wartberg`: Holzsteg aus 28 Planken, Stringern, Stützen und
  Geländer mit Messingkappen. Deckenhöhe 3,9 cm über Flussbett.

**Ursprung:** Die drei flächigen Geländeteile (`fluss`, `ufer`, `weg`) liegen
schon in Brettkoordinaten (x/z in Brettmitte, y = 0 ist die Brettfläche). Der
Lader zentriert sie deshalb nicht, sondern skaliert nur mit 0,01. Die zwei
Brücken sind unten mittig zentriert (y = 0 = Flussbett) und stehen in der
Szene auf y = −0,011 m.

Die LOD-Fassungen entstehen mit `gltf-transform simplify` (Verhältnis 0,5),
dann WebP (Qualität 80) und Draco (`--encode-speed 5`). Die Dreiecke sinken,
die Box bleibt gleich.

## Welle G: acht Feld-Sockel

Jedes der 20 Spielfelder steht auf einem von acht Sockel-Typen. Alle acht sind
11,00 × 11,00 cm groß, 1,01 bis 1,11 cm hoch, haben ein Mesh, ein
PBR-Material (Metall/Rauheit, 256er-Steintextur, Vertexfarben) und wiegen
72–79 KB (LOD 13–14 KB). Palette: `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`,
kein Neon, kein Text.

| Datei | Typ | Felder | Maße L × H × B in cm | Dreiecke | LOD-Dreiecke |
| --- | --- | ---: | --- | ---: | ---: |
| `sockel-01.glb` | Start | 1 | 11,00 × 1,11 × 11,00 | 336 | 336 |
| `sockel-02.glb` | Taler | 3 | 11,00 × 1,04 × 11,00 | 312 | 312 |
| `sockel-03.glb` | Schlüssel | 3 | 11,00 × 1,01 × 11,00 | 296 | 296 |
| `sockel-04.glb` | Duell | 2 | 11,00 × 1,06 × 11,00 | 296 | 296 |
| `sockel-05.glb` | Nacht | 2 | 11,00 × 1,04 × 11,00 | 320 | 320 |
| `sockel-06.glb` | Ereignis | 2 | 11,00 × 1,05 × 11,00 | 212 | 212 |
| `sockel-07.glb` | Handel (Shop, Zoll) | 4 | 11,00 × 1,04 × 11,00 | 248 | 248 |
| `sockel-08.glb` | Weg (Gabelung, Finale) | 3 | 11,00 × 1,05 × 11,00 | 296 | 296 |

Erzeugt mit `node scripts/build-sockel.mjs` (volle Fassung und je eine
Generator-Seite `sockel-0X-generator.html`); die `-lod.glb` entsteht danach mit
`gltf-transform webp` und `gltf-transform draco`. Die Sockel stehen als
ein `InstancedMesh` je Typ in der Szene, also acht Zeichenaufrufe für alle 20
Felder. Das Symbol jedes Feldes kommt aus dem Kartenmotiv-Satz: Feld i zeigt
`karte-(i+1).svg` (siehe `lib/familieparty/feld-symbole.ts`) und liegt als
eine Textur über allen Feldern. Fehlt ein Sockel, hält der alte Steinboden das
Feld.

## Welle H: vier Spielfiguren

Vier eigene Spielfiguren als skinned Mesh mit PBR-Material und Animation.
Alle vier sind 3,60 × 7,00 × 3,60 cm groß, Ursprung unten mittig, Unterkante
bei y = 0. Palette: `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`, kein Neon.
Jede Figur hat ein Mesh, ein PBR-Material (128er-Stofftextur, Metall 0,3,
Rauheit 0,65, Vertexfarben), ein Skelett mit fünf Knochen und die Clips
`Idle` (2,4 s) und `Walk` (0,8 s).

| Datei | Figur | Dreiecke | Größe | LOD-Größe |
| --- | --- | ---: | ---: | ---: |
| `figur-01.glb` | Messing (Mütze, Messingrock) | 500 | 75 KB | 11 KB |
| `figur-02.glb` | Elfenbein (hohe Mütze, Dutt) | 536 | 78 KB | 11 KB |
| `figur-03.glb` | Schiefer (Kapuze, Schal) | 508 | 74 KB | 11 KB |
| `figur-04.glb` | Nachtwächter (breite Krempe, Messingknöpfe) | 524 | 79 KB | 11 KB |

Erzeugt mit `node scripts/build-figuren.mjs` (volle Fassung und je eine
Generator-Seite `figur-0X-generator.html`). Die `-lod.glb` entsteht danach mit
`gltf-transform webp` (Qualität 80) und `gltf-transform draco`
(`--encode-speed 5`). Das Vereinfachen lässt skinnende Meshes unverändert,
deshalb haben die LOD-Fassungen dieselbe Dreieckszahl und dieselbe Box; sie
sind nur komprimiert. Im Brett kommen die vier Figuren als Figuren des
Welle-H-Pakets zum Einsatz; jede Person trägt eine eigene Kopie mit eigenem
Skelett. Der Fokus-Spot der Szene folgt der aktiven Figur.

## Welle I: zehn Kulissen

Zehn eigene Kulissen passend zu den fünf Viertel-Modellen und als
`InstancedMesh` in der Szene. Alle sind PBR-GLB mit einem Mesh, einem
Material (256er-Steintextur, Metall 0,4, Rauheit 0,68, Vertexfarben),
Ursprung unten mittig und Unterkante bei y = 0. Palette: `#0b0d10`,
`#c9a227`, `#f2efe9`, `#9aa3ad` mit gedämpftem Stein, Backstein und Holz;
kein Neon, kein Text.

| Datei | Kulisse | Viertel | Maße L × H × B in cm | Dreiecke | Größe | LOD-Größe |
| --- | --- | --- | --- | ---: | ---: | ---: |
| `kulisse-01.glb` | Rathaus | Neckarsulm Mitte | 14,60 × 11,65 × 9,71 | 308 | 91 KB | 15 KB |
| `kulisse-02.glb` | Kirchturm | Heilbronn | 6,00 × 19,10 × 6,00 | 324 | 91 KB | 15 KB |
| `kulisse-03.glb` | Fachwerkhaus | Neckarsulm Süd | 9,60 × 10,72 × 8,21 | 372 | 98 KB | 15 KB |
| `kulisse-04.glb` | Brunnen | Marktplatz | 7,00 × 7,04 × 7,00 | 404 | 90 KB | 15 KB |
| `kulisse-05.glb` | Marktstand | Weindorf | 7,78 × 5,86 × 4,00 | 432 | 92 KB | 15 KB |
| `kulisse-06.glb` | Backsteinfabrik | Böckingen | 12,60 × 14,25 × 9,38 | 300 | 89 KB | 15 KB |
| `kulisse-07.glb` | Pegelhaus | Horkheim | 6,20 × 7,29 × 6,78 | 216 | 83 KB | 14 KB |
| `kulisse-08.glb` | Laterne | Straßenmöbel | 3,72 × 11,56 × 2,30 | 336 | 90 KB | 15 KB |
| `kulisse-09.glb` | Bank | Straßenmöbel | 5,80 × 3,93 × 2,22 | 180 | 79 KB | 14 KB |
| `kulisse-10.glb` | Uferkran | Heilbronn | 12,60 × 16,60 × 4,40 | 400 | 93 KB | 15 KB |

Erzeugt mit `node scripts/build-kulissen.mjs` (volle Fassung und je eine
Generator-Seite `kulisse-XX-generator.html`). Die `-lod.glb` entsteht danach
mit `gltf-transform` (WebP, Qualität 80, und Draco, `--encode-speed 5`). Die
Geometrie bleibt dabei gleich, wie bei den Sockeln aus Welle G.

Im Brett stehen 18 Instanzen (acht Typen doppelt, Rathaus und Kirchturm
einmal) als zehn `InstancedMesh`, also zehn Zeichenaufrufe. Die Platzierung
kommt aus `brettKulissen()` in `lib/familieparty/brett-layout.ts`. Die alten
prozeduralen Klötze für Rathaus, Turm, Tresen und Backstein sind durch die
GLB ersetzt; Bäume, Weinberge, Boote, Kisten und Treffpunkte bleiben.

## Inhalt der Assets

Alle Modelle nutzen PBR-Metall/Rauheit mit selbst gezeichneten
Canvas-Texturen (höchstens 256²) und Vertexfarben für die Verschattung in den
Vertiefungen. Es gibt keine externen Texturen, keine HDR-Dateien, keine
Texte und keine Wasserzeichen. Der Kontaktschatten der Vorschau und der
Boden sind Hilfsmittel der Szene und werden nicht mit exportiert.

## Prüfung

- Dreiecke, Meshes und Byte-Zahl stammen aus dem Selbsttest der
  Generator-Seiten; die SHA-256 der exportierten Datei stimmt mit der
  SHA-256 überein, die die Seite beim Selbsttest berechnet hat.
- Alle vierzig Dateien bestehen `gltf-transform validate`.
- `npm run assets:check` prüft alle Paare auf GLB-Header, PBR-Metall/Rauheit,
  WebP + Draco in der LOD-Fassung, gleiche Box und die Pflichtdateien der
  Wellen F, G, H und I (zehn Kulissen, je ein Mesh und ein Material, 18 Platzierungen).
- Jede LOD-Datei lässt sich wieder dekodieren (Draco + WebP) und hat
  danach dieselbe Box wie die volle Fassung.
