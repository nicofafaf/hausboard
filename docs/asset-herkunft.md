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

## Nicht extern

Dampf, Buch, Tasse, Untertasse, Kerze, Lichtscheiben und Wände sind in der Szene selbst gebaut (Prozedural-Materialien bzw. Mesh in `artifacts/blender/build_directions.py`). Der Dampf ist kein Foto und keine fremde Textur.
