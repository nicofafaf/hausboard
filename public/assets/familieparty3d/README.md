# FamilieParty · 3D-Assets

Hier liegen die sechs fertigen 3D-Assets als `.glb` und je eine leichte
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

## Leichte Fassung (`-lod`)

Seit Runde 64 (27. Dezember 2026) mit **meshoptimizer / gltfpack** aus der
jeweiligen `.glb` gebaut: `scripts/glb-meshopt.mjs` (natives gltfpack, damit
WebP geht). Die vollen `.glb` bleiben unverändert die Quelle.

1. Geometrie vereinfacht: `-si 0.06` für Modelle über 5.000 Dreiecke, `-si 0.5`
   über 1.000, kleinere bleiben wie sie sind (`-sp` erlaubt Vereinfachen über
   Attributkanten hinweg).
2. Texturen als WebP, längste Kante höchstens 160 px (`-tl 160`, `-tq 8`).
3. Attribute quantisiert (`-vp 12 -vn 7 -vt 10 -vc 8`), Bitstrom mit `-cc`
   komprimiert.

| Datei | Größe | Dreiecke vorher (Draco) | Dreiecke jetzt |
| --- | --- | --- | --- |
| `taler-lod.glb` | 0,05 MB | 69.400 | 4.224 |
| `taler-stapel-lod.glb` | 0,05 MB | 70.170 | 3.385 |
| `wuerfel-lod.glb` | 0,03 MB | 30.204 | 3.712 |
| `schluessel-lod.glb` | 0,03 MB | 16.896 | 1.892 |
| `tile-normal-lod.glb` | 0,02 MB | 9.796 | 793 |
| `finale-schleuse-horkheim-lod.glb` | 0,06 MB | 25.274 | 4.234 |

Alle 28 LOD-Dateien zusammen: 1.174.396 → 510.356 Byte (−57 %). Die übrigen
Tabellen in dieser Datei nennen bei „LOD-Größe“ noch die Werte der ersten
Lieferung (Draco); die aktuellen Zahlen gibt `node scripts/glb-meshopt.mjs
--probe` aus.

Die LOD-Dateien brauchen drei glTF-Erweiterungen:

- `EXT_meshopt_compression` – drei.js dekodiert das mit `MeshoptDecoder`
  (liegt in drei selbst, kein WASM-Download).
- `KHR_mesh_quantization` – quantisierte Attribute, die drei ebenfalls dekodiert.
- `EXT_texture_webp` – jeder aktuelle Browser kann WebP lesen.

Draco wird nicht mehr genutzt: Das Brett dekodiert seit Runde 64 mit Meshopt (`MeshoptDecoder`), und ein Draco-Ordner unter `public/vendor/` ist dafür nicht nötig.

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
den ersten sechs Assets (WebP, dann meshopt) und liegen bei 0,02 MB.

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
`simplify`, Verhältnis 0,45 bis 0,5), danach WebP und meshopt. Sie haben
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

## Inhalt der Assets

Alle Modelle nutzen PBR-Metall/Rauheit mit selbst gezeichneten
Canvas-Texturen (384²) und Vertexfarben für die Verschattung in den
Vertiefungen. Es gibt keine externen Texturen, keine HDR-Dateien, keine
Texte und keine Wasserzeichen. Der Kontaktschatten der Vorschau und der
Boden sind Hilfsmittel der Szene und werden nicht mit exportiert.

## Prüfung

- Dreiecke, Meshes und Byte-Zahl stammen aus dem Selbsttest der
  Generator-Seiten; die SHA-256 der exportierten Datei stimmt mit der
  SHA-256 überein, die die Seite beim Selbsttest berechnet hat.
- Alle dreißig Dateien bestehen `gltf-transform validate`.
- Jede LOD-Datei lässt sich wieder dekodieren (Draco + WebP) und hat
  danach dieselbe Box wie die volle Fassung.

## Welle F und G: Gate-Assets

Die fehlenden Gate-Dateien werden deterministisch von
`node scripts/generate-missing-3d.mjs` erzeugt und liegen als volle `.glb`,
leichte `-lod.glb` und Generator-Seite im Ordner. Alle nutzen die feste
Palette `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`, PBR-Metall/Rauheit und
den Ursprung unten mittig.

| Datei | Welle | Maße L × H × B in cm | Dreiecke |
| --- | --- | --- | --- |
| `fluss.glb` | F | 4,20 × 0,06 × 1,20 | 12 |
| `ufer.glb` | F | 4,20 × 0,18 × 1,20 | 12 |
| `weg.glb` | F | 4,20 × 0,05 × 0,60 | 12 |
| `bruecke-neckarsteg.glb` | F | 2,40 × 0,45 × 0,80 | 12 |
| `bruecke-wartberg.glb` | F | 2,40 × 0,45 × 0,80 | 12 |
| `sockel-01.glb` … `sockel-08.glb` | G | je 1,10 × 1,50 × 1,10 | 12 |

Die LOD-Fassungen haben dieselbe Box und dieselbe Dreieckszahl und tragen die
Extensions `EXT_texture_webp` und `KHR_draco_mesh_compression`. Die
Generator-Seiten sind einzelne HTML-Dateien ohne Fremd-CDN mit den Maßen, der
Palette und direkten Download-Links. Die bestehenden 15 vollen Modelle und
ihre LOD-Fassungen bleiben unverändert.
