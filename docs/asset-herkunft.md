# Asset-Herkunft

Alle hier gelisteten Dateien sind echte, fremde Assets mit freier Lizenz (CC0).
Sie liegen im Repo, damit die App und die Vergleichsseite keine Hotlinks brauchen.

## Lichtumgebung (HDRI)

| Feld | Wert |
| --- | --- |
| Asset | Artist Workshop |
| Datei | `public/art/keyart/hdri/artist_workshop_2k.hdr` (6.756.758 Bytes) |
| SHA-256 | `09e871a2f2bb34395a6c21c9bea78b0e5d9cd3abff4d6da47c547da373342159` |
| Quelle | https://polyhaven.com/a/artist_workshop |
| Autor | Oliksiy Yakovlyev (Poly Haven) |
| Lizenz | CC0 1.0 (Public Domain) – https://polyhaven.com/license |
| Abgerufen | 2026-12-25, über die Poly-Haven-API (`https://api.polyhaven.com/files/artist_workshop`) |
| Verwendung | Welt-Beleuchtung und Spiegelungen in allen fünf Richtungen (Blender-Cycles-Szene in `artifacts/blender/build_directions.py`). Die Kamera sieht weiter die dunkle Wand; das HDRI ist per Light-Path-Mix nur für Licht und Reflexe aktiv. Je Richtung werden Drehung, Stärke und Tönung variiert. |

## Holztextur Tischplatte

| Feld | Wert |
| --- | --- |
| Asset | Wood Table 001 |
| Dateien | `public/art/keyart/tex/wood_table_001_diff_2k.jpg` (924.532 Bytes)<br>`public/art/keyart/tex/wood_table_001_rough_2k.jpg` (963.377 Bytes)<br>`public/art/keyart/tex/wood_table_001_nor_gl_2k.jpg` (385.020 Bytes) |
| SHA-256 | Diffuse: `63ae5cd186197b40f18bc020fe2b652bb08df4d9fc6240c6cbf8a7e3bc32c096`<br>Roughness: `c788876d80e4d96598590631f8de92447fb1b0ba1265a812514ee717d270ac3e`<br>Normal (OpenGL): `d56f02c911391267ddc6adc92e8a5bc29b9803196e8d57ad5b9702e6c842dc28` |
| Quelle | https://polyhaven.com/a/wood_table_001 |
| Autoren | Dimitrios Savva (Fotografie), Rico Cilliers (Aufbereitung), Poly Haven |
| Lizenz | CC0 1.0 (Public Domain) – https://polyhaven.com/license |
| Abgerufen | 2026-12-25, über die Poly-Haven-API (`https://api.polyhaven.com/files/wood_table_001`) |
| Verwendung | Tischplatte in allen fünf Richtungen. Echte Kachelgröße 1,50 m; die Szene legt 1,55 m pro Kachel und dreht die Maserung entlang der Tischbreite. Die Rauheit kommt aus der Roughness-Map (auf 0,22–0,54 abgebildet), dazu ein leichter Klarlack für den Glanz. Die alten prozeduralen Streifen sind ersetzt. |

## KI-erzeugte Keyart TV-Start

Die fünf Bilder für den TV-Start (`/tv`) sind mit KI erzeugt und von Nico am 2026-12-25 ausdrücklich freigegeben. Die KI-Ausgabe wurde auf 1392 × 752 px als JPG (16:9) gebracht. Die alten SVG-Keyarts unter `public/art/keyart/` bleiben unverändert liegen.

| Karte | Datei | SHA-256 |
| --- | --- | --- |
| Heute | `public/art/keyart/start/heute.jpg` | `2ae9e03bf02492b8391a6d0dd9d407c62875553cc3ef162ecac622147268ce4a` |
| Essen | `public/art/keyart/start/essen.jpg` | `19da22929ad01e58a13515de6c43e49ba0bdc6e0beb6eee5d718e0699f01bf08` |
| Haus | `public/art/keyart/start/haus.jpg` | `97678b9f83865b2c989101181781754bd636a6cef48be21d19b11da652ede83d` |
| TV | `public/art/keyart/start/tv.jpg` | `a2af4711b582473148619f3a43640e08dad6e8f2e2f1e736fc2d32a880bd2d0d` |
| Spiele | `public/art/keyart/start/spiele.jpg` | `ba146e995ede161b95533934b92472b9713139eb5a605f41ec69f3188065956c` |

Die fünf Kartenbilder der TV-Seite Essen sind Ausschnitte (16:9, per ffmpeg beschnitten) aus dem KI-Bild `public/art/keyart/start/essen.jpg`. Sie sind ebenfalls KI-erzeugt und von Nico am 2026-12-25 freigegeben.

| Karte | Datei | SHA-256 |
| --- | --- | --- |
| Alltag | `public/art/keyart/start/essen/alltag.jpg` | `bc336903e721238c91e784515dbaded0fe4e2c48636d81ea262408ca0016f3f4` |
| Feierabend | `public/art/keyart/start/essen/feierabend.jpg` | `805fb74e1be6ba061a4712f2b2b32e1c57e1655993417e3b8c467f805f2f1334` |
| Festtag | `public/art/keyart/start/essen/festtag.jpg` | `0aec95c76152c175bc4ec32ad63d84e48271fe307e9734502a2fa4e46784a5f5` |
| Sammlung | `public/art/keyart/start/essen/sammlung.jpg` | `3bd1d1e25b65719d56349f833ddf76c1397bf9b8c0bf2ee64c3777e45a8edc71` |
| Koch-Duell | `public/art/keyart/start/essen/duell.jpg` | `15d53b309c6ecf5e20e4389e8e6543a1e34c01dc9ea7a0642d8aa4344820ef22` |

## Nicht extern

Dampf, Buch, Tasse, Untertasse, Kerze, Lichtscheiben und Wände sind in der Szene selbst gebaut (Prozedural-Materialien bzw. Mesh in `artifacts/blender/build_directions.py`). Der Dampf ist kein Foto und keine fremde Textur.
