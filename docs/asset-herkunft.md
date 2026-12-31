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

Die fünf Bilder für den TV-Start (`/tv`) sind mit KI erzeugt und von Nico am 2026-12-25 ausdrücklich freigegeben. Die freigegebenen Fassungen wurden am 2026-12-25 von `https://vorschau.hausnsu.de/neu/` geladen (Heute: `heute-hero.jpg`, sonst `<karte>.jpg`), als JPG mit 1392 × 752 px (16:9) gespeichert und ersetzen die zuvor selbst erzeugten Platzhalter. Die alten SVG-Keyarts unter `public/art/keyart/` sind inzwischen entfernt (siehe „KI-Keyarts und Kartenmotive 2026-12-26“).

| Karte | Datei | SHA-256 |
| --- | --- | --- |
| Heute | `public/art/keyart/start/heute.jpg` | `efa85fd7d0e08bd473363bed75a5aaac01f32816b9eda7b6ae36a7018709876d` |
| Essen | `public/art/keyart/start/essen.jpg` | `3a0b5573ff7b5037caee6bf6ae42a565d15d08e95704c3f9a5be8763e5c02d47` |
| Haus | `public/art/keyart/start/haus.jpg` | `7b20dfcdf519fd56f66b781a93d9385596049535557923e929132786cf5699bf` |
| TV | `public/art/keyart/start/tv.jpg` | `514ed577e5eabe0f1a1d3799666c94e1e61864ba2f0df15ded90cf9787835caf` |
| Spiele | `public/art/keyart/start/spiele.jpg` | `957133e46d624db5bda3f09aedf0c076b38941248d488703fa5ca4c052dc7e6a` |

Die fünf Kartenbilder der TV-Seite Essen sind unterschiedliche Ausschnitte (16:9, per ffmpeg beschnitten) aus dem freigegebenen KI-Bild `public/art/keyart/start/essen.jpg`: Nah auf die Schale, Tischkante mit Gabel und Serviette, Kerze, volle Szene und Tischkante mit Messern.

| Karte | Ausschnitt | Datei | SHA-256 |
| --- | --- | --- | --- |
| Alltag | Nah auf die Schale (760 × 427) | `public/art/keyart/start/essen/alltag.jpg` | `2db9d3849fd4667f8c0ea34fc93c4fa0bdd950df135e907e9d127e04353ed9aa` |
| Feierabend | Gabel und Serviette (800 × 450) | `public/art/keyart/start/essen/feierabend.jpg` | `4598916558c26370f4c4e5c0d166eff465fdd2d4cb2a6425f6cc08c4516a6d23` |
| Festtag | Kerze (720 × 405) | `public/art/keyart/start/essen/festtag.jpg` | `ab25269b9c6cffb707f38a701d0ef1a309adaca9a7c9f6230f8a84104b3c189c` |
| Sammlung | Volle Szene (1392 × 752) | `public/art/keyart/start/essen/sammlung.jpg` | `4fe149050859197d641b5001ebd54b3d02c98ac613736bb8c38744360cbe2d40` |
| Koch-Duell | Tischkante mit Messern (760 × 427) | `public/art/keyart/start/essen/duell.jpg` | `4f967649165fcc3c89f2d7d6a4e91577ca149db722032cf01770f9eccb34933e` |

## KI-erzeugte Keyart TV-Haus

Für die TV-Seite Haus (`/tv/haus`) wurden am 2026-12-25 sechs Bilder mit KI erzeugt: das Fassaden-Keyart bei Nacht und je ein Raum für die Karten. Stil wie die fünf Startbilder, Farben `#0b0d10`, `#c9a227`, `#f2efe9`, kein Text. Alle Dateien sind echte JPGs mit 1392 × 752 px.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Fassade bei Nacht | `public/art/keyart/start/haus-detail.jpg` | `dfa55d081e816a392c344f6806d10dcfe5d1abca2e9d5530da2d9ac79d2189a1` |
| Küche | `public/art/keyart/start/haus/kueche.jpg` | `d0518d51582c4dfc3936ea2ce5d5fa426596cd832e64e6be4acdb9d7cde8510f` |
| Wohnzimmer | `public/art/keyart/start/haus/wohnzimmer.jpg` | `c0f817ecc8731395b238b177523f4af49006c1af44c3326046bb9db6765f9b82` |
| Bad | `public/art/keyart/start/haus/bad.jpg` | `d57cdd47da829b08d5a7d82b516aa37b44682881de4f2544a810c598fc8616df` |
| Flur | `public/art/keyart/start/haus/flur.jpg` | `a0343a05e20129e995cf21839819b7faa137734eb5e195a1c1eb8b6d506f476a` |
| Terrasse | `public/art/keyart/start/haus/terrasse.jpg` | `cf149716757a45986ad6df61176c7ba1b2938512f0d1637aaec883537d24cb5b` |

## Keyart und Karten TV-Übersicht

Für die TV-Seite Übersicht (`/tv/uebersicht`) waren am 2026-12-25 keine neuen KI-Bilder möglich (Bildgenerator meldete Limit). Daher sind Keyart und Karten Ausschnitte aus bereits vorhandenen, freigegebenen KI-Bildern; alle Dateien sind echte JPGs mit 1392 × 752 px.

| Bild | Datei | Quelle | SHA-256 |
| --- | --- | --- | --- |
| Keyart TV | `public/art/keyart/start/tv-detail.jpg` | von Nico am 2026-12-25 geladen von `https://vorschau.hausnsu.de/neu/tv-detail.jpg` (als JPG gespeichert, ersetzt den bisherigen Ausschnitt) | `0b82bd1817244a5742fdbddab8a49c89461ce207f5bc329f1a9276d72ea5dd19` |
| Fernbedienung | `public/art/keyart/start/tv/fernbedienung.jpg` | Ausschnitt aus `public/art/keyart/start/tv.jpg` | `8fab05d234a1b93253525570a7dabaaaa37902d2e7a64f3211bcdeeb1625963b` |
| FamilieParty | `public/art/keyart/start/tv/familieparty.jpg` | Ausschnitt aus `public/art/keyart/start/spiele.jpg` | `5c9c98b94cfb8fd8311d74390297a564fbf33978f44dcecd5822b0cef6e4d929` |
| Räume | `public/art/keyart/start/tv/raeume.jpg` | Ausschnitt aus `public/art/keyart/start/haus.jpg` | `d77a3cd5e24a6a64b447bbeee53bf5c711f98c21eae45dc871ac3c58b7ccac9e` |
| Ruhebildschirm | `public/art/keyart/start/tv/ruhebildschirm.jpg` | Ausschnitt aus `public/art/keyart/start/haus/wohnzimmer.jpg` | `11bf986be07120ec529db37a60847bac96cbeb41f7a7105ce78a3f71778631bb` |
| Müll | `public/art/keyart/start/tv/muell.jpg` | Ausschnitt aus `public/kulissen/tonnen-nacht.jpg` | `1aa43348e8debb3c245bb47f51740c780ee41bda065ea7f14b48a03890df48ca` |

Der bisherige Ausschnitt für das Keyart TV ist durch die von Nico freigegebene Fassung `tv-detail.jpg` ersetzt (siehe Tabelle oben).

## Keyart und Karten TV-Spiele

Das Keyart der TV-Seite Spiele (`/tv/spiele`) ist seit dem 2026-12-25 das von Nico freigegebene KI-Bild `spiele-detail.jpg` (Spieltisch bei Nacht, Brett mit Figuren, Messing-Würfel, Karten, kleine Messingglocke), geladen von `https://vorschau.hausnsu.de/neu/spiele-detail.jpg` und als JPG gespeichert. Es ersetzt den bisherigen Ausschnitt `spiele.jpg` (die Datei bleibt unverändert liegen und wird weiter für `/tv` verwendet). Die drei Kartenbilder sind eigene, ruhige 16:9-Ausschnitte (per ffmpeg beschnitten, auf 1392 × 752 gebracht) aus diesem neuen Bild. Alle Dateien sind echte JPGs mit 1392 × 752 px.

| Bild | Datei | Quelle | SHA-256 |
| --- | --- | --- | --- |
| Keyart Spiele | `public/art/keyart/start/spiele-detail.jpg` | von Nico am 2026-12-25 geladen von `https://vorschau.hausnsu.de/neu/spiele-detail.jpg` (als JPG gespeichert, ersetzt den bisherigen Ausschnitt) | `41d977eda73518ce6a1ca3d5ae268b60a144fbb3f6f1e330428098723b94a20f` |
| FamilieParty | `public/art/keyart/start/spiele/familieparty.jpg` | Ausschnitt aus `spiele-detail.jpg`, 700 × 394 ab (330, 140): Brett mit Figuren und Messing-Würfel | `97bf7811fd163a4132516257243a5a9b7b406d6523b7978fe91e6bc80d57b856` |
| Kistenstaffel | `public/art/keyart/start/spiele/kistenstaffel.jpg` | Ausschnitt aus `spiele-detail.jpg`, 660 × 371 ab (720, 190): Messingglocke, Kartenstapel, Würfel | `b44220fe8770e7be6dae55548239ec9f989d1e8690f0f6a9ba6da29c15eee43f` |
| Rückblick | `public/art/keyart/start/spiele/rueckblick.jpg` | Ausschnitt aus `spiele-detail.jpg`, 660 × 371 ab (0, 230): Karten, Messing-Würfel, Brettrand mit Figuren | `27d89185cf2bc1be49567cba503583edfc5c281bc7030d9129a53cc4ba8d49df` |

## KI-erzeugte Keyart TV-Chronik

Für die TV-Seite Chronik (`/tv/chronik`) wurde am 2026-12-25 ein Keyart mit KI erzeugt: ein offenes Hausbuch mit handgeschriebenen Zeilen auf dunklem Holztisch bei Nacht, Messinglampe, Füller und Siegel. Stil wie die anderen, Farben `#0b0d10`, `#c9a227`, `#f2efe9`, kein lesbarer Text. Die Datei ist ein echtes JPG mit 1392 × 752 px.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Offenes Hausbuch bei Nacht | `public/art/keyart/start/chronik-detail.jpg` | `ada6852b117c8acf2ab94a3c939b9ae37fee098166868b086f0ba132cee448b9` |

Die Einträge auf der Seite kommen aus der bestehenden Hauschronik (`ChronikEntry`); die Bilder sind vorhandene KI-Bilder und Ausschnitte aus `docs/asset-herkunft.md`.

## KI-erzeugte Keyart TV-Müll

Für die TV-Seite Müll (`/tv/muell`) wurden am 2026-12-25 fünf Bilder mit KI erzeugt: das Keyart mit Tonnen an der Straße bei Nacht (nasses Licht, warmer Schein) und je ein eigenes Bild pro Sorte. Kein Ausschnitt aus `public/kulissen/tonnen-nacht.jpg`; alle Dateien sind echte JPGs mit 1392 × 752 px, Farben `#0b0d10`, `#c9a227`, `#f2efe9`, kein lesbarer Text.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Tonnen an der Straße bei Nacht | `public/art/keyart/start/muell-detail.jpg` | `64459d904d2bb7709c36a4ed86b5d871a2b608071c4a8e4b99d3327e7221fb52` |
| Restmüll | `public/art/keyart/start/muell/rest.jpg` | `20453c70bd20daeb1820f75689c53623546e4d0546918c2010fb1182cd455a99` |
| Gelber Sack | `public/art/keyart/start/muell/gelb.jpg` | `2275377d754643f2766e78c812a084e3ae7f66de40c1600292f13f5c782478f8` |
| Papier | `public/art/keyart/start/muell/papier.jpg` | `60e1d9d82343aa86822919784e233de40acb4ee7580eec18cf736a984f254ab8` |
| Bio | `public/art/keyart/start/muell/bio.jpg` | `359dd7f38dc9921f7c02969ad609a4fcc428ab807bc3ab2066bcb86956157805` |

## KI-erzeugte Keyart TV-Budget

Für die TV-Seite Budget (`/tv/budget`) wurde am 2026-12-25 ein Keyart mit KI erzeugt: ein offenes Notizbuch mit Zahlen, ein Messing-Rechenschieber, Münzen und eine Messinglampe auf dunklem Holz bei Nacht. Stil wie die anderen, Farben `#0b0d10`, `#c9a227`, `#f2efe9`, keine lesbaren Wörter. Die Datei ist ein echtes JPG mit 1392 × 752 px. Die Zeichen auf den Karten sind eigene Linien-SVGs im Code, keine Bilddateien.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Notizbuch mit Zahlen bei Nacht | `public/art/keyart/start/budget-detail.jpg` | `4922aaac87a52bcd141fc47b949bfa8016c11c1391210015f2f9c9fc820735b5` |

## KI-erzeugte Keyart TV-Kistenstaffel

Für die TV-Seite Kistenstaffel (`/tv/kisten`) wurde am 2026-12-25 ein Keyart mit KI erzeugt: eine Reihe aufsteigender Kisten auf dunklen Stufen bis zur goldenen Kiste im warmen Licht, Messingglanz, Nacht. Stil wie die anderen, Farben `#0b0d10`, `#c9a227`, `#f2efe9`, kein lesbarer Text. Die Datei ist ein echtes JPG mit 1392 × 752 px. Die Kisten auf den Karten sind die vorhandene Zeichnung `components/kisten/ChestArt.tsx` im Code, keine Bilddateien.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Aufsteigende Kisten bis zur goldenen Kiste | `public/art/keyart/start/kisten-detail.jpg` | `b81093b20c0dedcdda0d8ba9958ada4b1bd03d673da5bc462a8175ab90521aa7` |

## KI-erzeugte Keyart TV-FamilieParty

Für die TV-Seite FamilieParty (`/tv/familieparty`) wurde am 2026-12-25 ein Keyart mit KI erzeugt: eine Partie-Runde im Wohnzimmer bei Nacht, Brett mit Holzfiguren, Karten, Messing-Würfel und Messingglocke, warmes Lampenlicht, TV-Schimmer von rechts, keine Gesichter. Stil wie die anderen, Farben `#0b0d10`, `#c9a227`, `#f2efe9`, kein Text. Die Datei ist ein echtes JPG mit 1392 × 752 px. Die Zeichen auf den Karten sind eigene Linien-SVGs im Code (`components/tv/TvFamiliePartyStart.tsx`), keine Bilddateien.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Partie-Runde im Wohnzimmer bei Nacht | `public/art/keyart/start/familieparty-detail.jpg` | `8adbb8a5bef4347439bdbbd36e6d40fa4df259c0d58e655d4d6986b3161c3fc8` |

## KI-erzeugte Keyart TV-Bühne

Für die TV-Seite Bühne (`/tv/buehne`) wurde am 2026-12-25 ein Keyart mit KI erzeugt: eine leere Bühne mit schwerem Vorhang, warmem Spotlicht von oben, Messingfußleuchten und Messingkante am Bühnenrand, dunkler Zuschauerraum. Keine Gesichter, kein Text. Die Datei ist ein echtes JPG mit 1392 × 752 px. Die Zeichen auf den Karten sind eigene Linien-SVGs im Code (`components/tv/TvBuehneStart.tsx`), keine Bilddateien.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Leere Bühne mit Spot bei Nacht | `public/art/keyart/start/buehne-detail.jpg` | `3d96b98472b3b343e313704ae0da0832c1381c6ecef6eecfc23049c5c137fa95` |

## KI-erzeugte Keyart TV-Wochenzug

Für die TV-Seite Wochenzug (`/tv/zug`) wurde am 2026-12-25 ein Keyart mit KI erzeugt: ein kleiner Zug auf einem Feldweg vor dem dunklen Haus bei Nacht, warme Fenster, zwei Messinglaternen am Weg, dunkle Tannen, klarer Nachthimmel, keine Gesichter. Die Datei ist ein echtes JPG mit 1392 × 752 px. Die Zeichen auf den Karten sind eigene Linien-SVGs im Code (`components/tv/TvZugStart.tsx`), keine Bilddateien.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Zug auf dem Feldweg vor dem Haus bei Nacht | `public/art/keyart/start/zug-detail.jpg` | `2948aed691f47239884965efd8760911b923891b75e701ca7f6103053f18a8af` |

## KI-erzeugte Keyart TV-Sonntag

Für die TV-Seite Sonntag (`/tv/sonntag`) wurde am 2026-12-25 ein Keyart mit KI erzeugt: ein gedeckter Holztisch am Fenster an einem ruhigen Sonntagmorgen, Kaffeekanne, Tassen, Brot, warmes Licht durch Stickvorhänge, Messingdetails an Kerzenhalter und Besteck, keine Gesichter. Die Datei ist ein echtes JPG mit 1392 × 752 px. Die Zeichen auf den Karten sind eigene Linien-SVGs im Code (`components/tv/TvSonntagStart.tsx`), keine Bilddateien.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Gedeckter Tisch am Fenster am Sonntagmorgen | `public/art/keyart/start/sonntag-detail.jpg` | `7da407baf83246303a4b52e38e81153ca9b45aea41380f881457d7704831b859` |

## KI-erzeugte Keyart TV-Erinnerung

Für die TV-Seite Erinnerung (`/tv/erinnerung`) wurde am 2026-12-25 ein Keyart mit KI erzeugt: ein Kühlschrank in der Nachtküche mit dunkler Kreidetafel, Zetteln und runden Messingmagneten im warmen Nachtlicht, keine Gesichter. Die Datei ist ein echtes JPG mit 1392 × 752 px. Die Zeichen auf den Karten sind eigene Linien-SVGs im Code (`components/tv/TvErinnerungStart.tsx`), keine Bilddateien.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Kühlschrank mit Kreidetafel und Zetteln bei Nachtlicht | `public/art/keyart/start/erinnerung-detail.jpg` | `f806d2029bfc4a0fb2e1862c30c46adbd048961230fcd5b2344856a24cd558b1` |

## KI-erzeugte Keyart TV-Pack

Für die TV-Seite Pack (`/tv/pack`) wurde am 2026-12-25 ein Keyart mit KI erzeugt: ein Flur bei Nachtlicht mit gepackter Stofftasche und Einkaufskorb auf der Holzbank, Messinghaken an der Wand, warme Lampe, keine Gesichter. Die Datei ist ein echtes JPG mit 1392 × 752 px. Die Tageszeichen auf den Karten sind eigene Linien-SVGs im Code (`components/tv/TvPackStart.tsx`), keine Bilddateien.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Gepackte Tasche und Einkaufskorb im Flur bei Nachtlicht | `public/art/keyart/start/pack-detail.jpg` | `b0d8389eaf8b41557ca356dfc58706d73ebff8a6c3ac676ffec1c2ceedaac0e8` |

## KI-erzeugte Keyart TV-Rückblick

Für die TV-Seite Rückblick (`/tv/rueckblick`) wurde am 2026-12-25 ein Keyart mit KI erzeugt: ein offenes Leinen-Notizbuch mit schwachen Wochenspalten und Bleistift auf einem Beistelltisch in der Dämmerung, daneben ein kleiner Stapel Wochenblätter, eine Messing-Büroklammer und drei kleine Messing-Zählsteine, warme Tischlampe am Bildrand, keine Gesichter, keine lesbare Schrift. Die Datei ist ein echtes JPG mit 1392 × 752 px. Die Zeichen der drei Karten (Punkte, Offen geblieben, Fazit) sind eigene Linien-SVGs im Code (`components/tv/TvRueckblickStart.tsx`), keine Bilddateien.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Offenes Notizbuch mit Wochenspalten und Messingsteinen am Tisch bei Dämmerung | `public/art/keyart/start/rueckblick-detail.jpg` | `32b61de25b9b5a1b1817f57c8e1831c23f931841865b296a154a95f30ff627c9` |

## KI-erzeugte Keyart Activity

Für den Activity-Modus (`/tv/activity`, Karte auf `/tv/spiele`) wurde am 2026-12-26 ein Keyart mit KI erzeugt: ein dunkler Holztisch am Abend mit einem Stapel leerer Karten, einem Zeichenblock mit Bleistift, einer Sanduhr, einer Messing-Tischlampe und einem gefalteten Stofftuch im warmen Licht, keine Gesichter, keine lesbare Schrift. Die Datei ist ein echtes JPG mit 1392 × 752 px. Das Kartenmotiv `spiele/activity.jpg` ist ein eigener Zuschnitt aus demselben Bild, ebenfalls 1392 × 752 px. Für die Karte am Handy (`/bereich/spiele`) wurde am 2026-12-26 mit KI ein eigenes hochkantes Kartenmotiv `public/art/karten/activity-v2.jpg` (768 × 1024 px) erzeugt, in derselben Bildsprache wie die Kartenmotive der Runde „Keyarts und Kartenmotive“ (siehe unten). Der Begriffs-Pool `data/activity.json` ist eine eigene Wortliste (keine Fremdquelle).

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Holztisch mit Kartenstapel, Zeichenblock, Sanduhr und Messinglampe | `public/art/keyart/start/activity-detail.jpg` | `9fd999bdcabef9ba6baebeed2f7419cd2283dee5f62e019bdc947c6870ad6d69` |
| Kartenmotiv Activity (Zuschnitt) | `public/art/keyart/start/spiele/activity.jpg` | `78214e0ebc023604f38b5860b1ed0f784ef5e5e24d6d2f8e11057125ad028f2a` |
| Kartenmotiv Activity am Handy (768 × 1024, KI) | `public/art/karten/activity-v2.jpg` | `29e7170e4b7d8fa2d7ef7f416c94bed1663584e37a90b25b92af28ecd837a07a` |
| Begriffs-Pool Activity (eigene Wortliste) | `data/activity.json` | `eb8d1355f5cde4cb81abed9fc4c8de1f851f18198f69647a7eda4c516fdf22c4` |

## KI-erzeugte Keyart KOPFGELD

Für die TV-Seite KOPFGELD (`/tv/kopfgeld`) wurde am 2026-12-28 ein Keyart mit KI erzeugt (Freebuff-Bildgenerator, Rohbild 1392 × 752 px): ein runder Messingtisch mit geprägtem Feldring, Kerze, Messingmünzen, Würfeln, Karte und Ledger im warmen Licht, keine Personen, kein lesbarer Text, kein Neon, kein Blau. Die Datei liegt als PNG mit 1392 × 752 px unter `public/kulissen/kopfgeld-tisch.png` und wird am TV nur abgedunkelt als Hintergrund eingesetzt. Alle Feldsymbole, Spielfiguren, Würfel und Bühnenflächen sind eigener CSS-Code; es gibt keine weiteren Bilddateien für KOPFGELD.

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Runder Messingtisch mit Feldring, Kerze, Münzen, Würfeln und Karte | `public/kulissen/kopfgeld-tisch.png` | `902117e0127e03ee34e91671fff0aff00f5f6e296250cec5e5b248c4dd8c3b74` |

## Nicht extern

Dampf, Buch, Tasse, Untertasse, Kerze, Lichtscheiben und Wände sind in der Szene selbst gebaut (Prozedural-Materialien bzw. Mesh in `artifacts/blender/build_directions.py`). Der Dampf ist kein Foto und keine fremde Textur.

## KI-Keyarts und Kartenmotive 2026-12-26

Für die Runde „Keyarts und Kartenmotive“ (Nico, 2026-12-26) sind 13 Keyarts (16:9, 1920 × 1080 px) und 13 Kartenmotive (3:4, 768 × 1024 px) mit KI erzeugt worden; mit dem Merge des Activity-Zweigs ist das Activity-Kartenmotiv `activity-v2.jpg` auf demselben Weg dazugekommen (14 Kartenmotive). Erzeugt wurden sie mit dem Freebuff-Bildgenerator (Rohbilder 1392 × 752 px bzw. 880 × 1184 px, PNG), danach per Skript auf die Sollgröße gebracht (LANCZOS, mittig beschnitten) und als progressives JPG (Qualität 88) gespeichert. Bildsprache wie die abgenommenen TV-Keyarts: Nacht, warmes Licht, Messing, nur `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`, kein Text im Bild, kein Neon, kein Blau, keine Emojis, keine Personen. Keines der Bilder ist eine Kopie, ein Platzhalter oder ein Ausschnitt eines anderen Bildes; jedes zeigt ein eigenes, zur Seite passendes Motiv.

Eingebaut sind die Bilder hier:

- `/mehr`: Keyart `mehr-detail.jpg` und sechs Karten (`woche-v2`, `verlauf-v2`, `einkauf-v2`, `muell-v2`, `verwalten-v2`, `einstellungen-v2`).
- `/fernbedienung`: Keyart `fernbedienung-detail.jpg` und drei Karten (`koppeln-v2`, `steuern-v2`, `uebersicht-v2`).
- `/bereich/spiele`: Keyart `spiele-bereich-detail.jpg` und fünf Karten (`familieparty-v2`, `activity-v2`, `solo-v2`, `partie-v2`, `bestenliste-v2`).
- `/tag`: eigenes Keyart `tag-detail.jpg` (vorher `/art/keyart/start/heute.jpg`).
- `/woche` (Handy und TV-Ansicht): eigenes Keyart `woche-detail.jpg`.
- `/muell` (Handy): eigenes Keyart `muell-handy-detail.jpg` (bewusst Hof und Tor, weil `muell-detail.jpg` schon die Tonnen an der Straße zeigt).
- `/tv/essen/[box]`: `essen-box-detail.jpg` (vorher `essen.jpg`), `/tv/essen/sammlung`: `essen-sammlung-detail.jpg`, `/tv/essen/duell`: `essen-duell-detail.jpg`.
- `/tv/zug/ziehen`: `zug-ziehen-detail.jpg`, `/tv/sonntag/ritual`: `sonntag-ritual-detail.jpg`, `/tv/erinnerung/abend`: `erinnerung-abend-detail.jpg` (jeweils vorher das Keyart der Mutter-Seite).
- `/tv/koppeln`: `koppeln-detail.jpg` (vorher nur ein Farbverlauf).

### Keyarts (1920 × 1080)

| Seite | Motiv | Datei | SHA-256 |
| --- | --- | --- | --- |
| `/tag` | Schreibtisch bei Nacht: Messinglampe, leere Aufgabenkarten, Notizbuch, Teetasse | `public/art/keyart/start/tag-detail.jpg` | `06c327691ad9f9909fcaa9f2a2008692156bea18141392d16cdf4c55e2089dfc` |
| `/woche` | Wochenplan aus Holz mit sieben Messingklammern, Kerze, Messingglocke, Lavendel | `public/art/keyart/start/woche-detail.jpg` | `aef06987b751910e4b91c8e73901bbec65e3bb7397d46cbdd86a23eca386ebb5` |
| `/muell` | Hinterhof bei Nacht: Holztor mit Messingklinke, Laterne, Tonne, Papierbündel, nasses Pflaster | `public/art/keyart/start/muell-handy-detail.jpg` | `74802cfe8fdbfa367258d846c14f8bc784befe095df59fda613b27b1f9414f67` |
| `/mehr` | Alte Kommode mit vielen Schubfächern und Messingknäufen, Messinglampe, Kartenstapel | `public/art/keyart/start/mehr-detail.jpg` | `2e65bc1981e3c56625aefb453daad2308815701e79e47bb4e6e9f99995fd2b9d` |
| `/fernbedienung` | Fernbedienung mit Messingknöpfen auf dem Tisch, der Fernseher leuchtet weich im Hintergrund | `public/art/keyart/start/fernbedienung-detail.jpg` | `af7985d4de5165e5add924b9523e6291fd2ed7842630cf7dd6225a8578ac7793` |
| `/bereich/spiele` | Spieltisch im Wohnzimmer bei Nacht: Brett mit Figuren, Karten, Messingwürfel, Glocke, Lichterkette | `public/art/keyart/start/spiele-bereich-detail.jpg` | `15939eb2452aa2505947185a1f821e8329ab49c9107c34bb1a597074c9cbca39` |
| `/tv/essen/[box]` | Offene Rezeptkiste aus Holz auf steinerner Küchenanrichte: Karten, Rosmarin, Messinglöffel, Lampe | `public/art/keyart/start/essen-box-detail.jpg` | `84b0bac8499349a9b7bc7bf8d61f78ed882c720752a5594cc6983ca1bc7718b6` |
| `/tv/essen/sammlung` | Offenes Rezeptalbum mit Messingring, Karten, Messingglocke und Lampe auf dunklem Holz | `public/art/keyart/start/essen-sammlung-detail.jpg` | `e301dced1008b9e7c7a7cfa2fc0cd8215f1e0b41452340ff30083012f72b7c4e` |
| `/tv/essen/duell` | Zwei gefüllte Teller auf dunklem Holztisch, dazwischen eine Kerze im Messingleuchter, Messerbesteck | `public/art/keyart/start/essen-duell-detail.jpg` | `78297c236c3be3b8f02dad9ff7e4d973c50cf41a255aadf454bcb70415a09579` |
| `/tv/zug/ziehen` | Holztrommel mit Messingkurbel, Lose, Messingschale und Glocke auf dunklem Tisch | `public/art/keyart/start/zug-ziehen-detail.jpg` | `5be49d8c82e22a735bf74a059cab3aec1519b400005c20fb02999690e33838c3` |
| `/tv/sonntag/ritual` | Tisch am Fenster: aufgeschlagenes Tagebuch, Kaffee, Kerze, Messingglocke, Strickdecke | `public/art/keyart/start/sonntag-ritual-detail.jpg` | `93080109e02166954d299d9e714871e8400ea23f97a73fe203160b6a13ba5b92` |
| `/tv/erinnerung/abend` | Flur bei Nacht: Messing-Wandleuchte, Jacke am Haken, Schlüsseltablett, Korb, Pflanze | `public/art/keyart/start/erinnerung-abend-detail.jpg` | `f5da91f54902bdc9c0cb8659f83192c01cce1e114d9fa8f38697b3444e82a64e` |
| `/tv/koppeln` | Wohnzimmer bei Nacht: Fernseher mit warmem Bokeh über der Kommode, Handy leuchtet auf dem Tisch | `public/art/keyart/start/koppeln-detail.jpg` | `860d527f230daa8011e5ce2129982600aed8cbe1c3dff936ed55ec09f932899d` |

### Kartenmotive (768 × 1024)

| Karte | Motiv | Datei | SHA-256 |
| --- | --- | --- | --- |
| Woche (`/mehr`) | Hölzerner Wochenplan mit Messingklammern, Kerze und Lavendel | `public/art/karten/woche-v2.jpg` | `e0782ce972fa9cbac494be2a0f19743635abdedf22ca18398e0079be1357b0e9` |
| Verlauf (`/mehr`) | Offenes Notizbuch mit Messing-Füller und Lesezeichen im Lampenlicht | `public/art/karten/verlauf-v2.jpg` | `4631d4f16652248f4f21c9a732b1a8b3ba7957949fd394ebf520405aa257e60f` |
| Einkauf (`/mehr`) | Weidenkorb mit Brot, Lauch, Milchflasche und Leinentuch | `public/art/karten/einkauf-v2.jpg` | `6e48c4944c59a65df052cf2e82977e5923d461f3789855819dd836e7efbee950` |
| Müll (`/mehr`) | Tonne mit Papierbündel und Karton an der Mauer im Laternenlicht | `public/art/karten/muell-v2.jpg` | `962040417de01e765780f2460c02f2f059a949c34dd746fd28152a2b235bccd0` |
| Verwalten (`/mehr`) | Schlüsselbrett mit Messinghaken, drei Schlüsseln, Messingschale, Wandleuchte | `public/art/karten/verwalten-v2.jpg` | `913ba17a6e2b8469da73757437f9371f87101d526b06703256aa3ca2650e3ff5` |
| Einstellungen (`/mehr`) | Messing-Drehregler auf dunkler Platte, kleiner Messingschalter an der Wand | `public/art/karten/einstellungen-v2.jpg` | `92346e0a80b8a6fa089a2147b51f76758406a4ee9630d7e00e80fa6bf5390a1d` |
| Koppeln (`/fernbedienung`) | Handy und Fernbedienung mit Messingknöpfen auf dunklem Tisch, Schlüssel, Leinentuch | `public/art/karten/koppeln-v2.jpg` | `fca44d56e15298a25cc713597c69d8213175304fc3fd676b8e39ceaf360bc079` |
| Steuern (`/fernbedienung`) | Fernbedienung mit runden Messingknöpfen auf der Sofalehne, Decke, Messingtasse, Lampe | `public/art/karten/steuern-v2.jpg` | `b6505d28caa609b432a6239ad649be2744f2a55a4e80e4df3ca6f49572dbdfbe` |
| Übersicht (`/fernbedienung`) | Fernseher mit warmem Lichtmosaik über dunkler Kommode, Messinglampe, Bücherstapel | `public/art/karten/uebersicht-v2.jpg` | `4750a902953a6b0f1c80d8bb6927d35ea23d93ea42806c88bbc9ac4312e8eb0b` |
| FamilieParty (`/bereich/spiele`) | Runder Tisch mit Kartenfächer, Messingchips, Gläsern, Lichterkette, Messinglampe | `public/art/karten/familieparty-v2.jpg` | `3117dd5962e016aa56904ed538f88af7ae8f1de1ad9ef7f6d75a25ad682caab7` |
| Activity (`/bereich/spiele`) | Kartenstapel, Zeichenpapier mit Bleistift, Messing-Sanduhr, Lampe und Stofftuch auf dunklem Holz | `public/art/karten/activity-v2.jpg` | `29e7170e4b7d8fa2d7ef7f416c94bed1663584e37a90b25b92af28ecd837a07a` |
| Solo (`/bereich/spiele`) | Spielbrett mit Holzfiguren für eine Person, Karten, Messingbecher, Lampe, leerer Stuhl | `public/art/karten/solo-v2.jpg` | `f99556516239237a4d4f1812a9654733691f421e517fd773d677c306283ea90b` |
| Partie (`/bereich/spiele`) | Fächer aus Spielkarten mit Messingrücken, Kartenstapel, Messingwürfel und -marke | `public/art/karten/partie-v2.jpg` | `b869b059dd04eefa9b96f29158d0e6f72e400f042d3ddfa5c7753d75eba45959` |
| Bestenliste (`/bereich/spiele`) | Messingpokal mit Lorbeerzweig und Kartenstapel auf dunklem Holzregal im Spotlicht | `public/art/karten/bestenliste-v2.jpg` | `6abef34b9ef6b670a00125071580f9738e2ff14ab04eccb34f9cf7cacd3253f4` |

### Entfernte alte SVGs

Durch die neuen Bilder ersetzt und aus dem Repo entfernt:

- Keyart-SVGs (6): `public/art/keyart/heute-v1.svg`, `essen-v1.svg`, `haus-v1.svg`, `start-v1.svg`, `tv-v1.svg`, `spiele-v1.svg`.
- Karten-SVGs (14): `public/art/karten/einkauf-v1.svg`, `essen-v1.svg`, `familieparty-v1.svg`, `haus-v1.svg`, `heute-v1.svg`, `kisten-v1.svg`, `mehr-v1.svg`, `muell-v1.svg`, `personen-v1.svg`, `spiele-v1.svg`, `start-v1.svg`, `tv-v1.svg`, `verlauf-v1.svg`, `woche-v1.svg`.

`public/art/keyart/heute-v1.png` und `heute-v1-1280x720.png` bleiben liegen (Altbestand, nicht Teil dieser Runde). Die Karten- und Keyart-Bilder der Start- und TV-Seiten (1392 × 752 px) bleiben unverändert.

### Prüfung

`scripts/keyart-karten-check.mjs` prüft die geänderten Seiten per Playwright (Screenshots und Messwerte unter `screenshots/keyart-karten/`): eingebundene Keyarts und Kartenmotive, Dateigrößen (1920 × 1080 bzw. 768 × 1024), Schrift ab 28 px am TV und ab 16 px sonst, Kontrast ab 4,5:1, kein Scrollen am TV, nichts angeschnitten, alle Bilder geladen. Dazu die Galerie `/dev/kunst` mit allen 27 neuen Bildern (26 aus der Keyart-Runde und das Activity-Motiv).

## Runde 64: 3D-Modelle neu gepackt (meshoptimizer/gltfpack)

Kein neues Fremdmaterial. Alle Dateien sind eigener Bestand bzw. bereits oben
dokumentierte Quellen (Figuren: Synty Universal Base Characters, eigene
GLBs: Generator-Seiten) und wurden nur mit gltfpack neu gepackt (Geometrie
vereinfacht, Attribute quantisiert, WebP). Herkunft der vollen Modelle siehe
`public/assets/familieparty3d/README.md` und `docs/ASSETS.md`.

| Datei | SHA-256 |
| --- | --- |
| `public/3d/anim/ual1.glb` | `080d0cdf0d7c77b838889c0d6aacfd852c9862889f2ecbe2b3961fc3c2f70e77` |
| `public/assets/familieparty3d/bruecke-neckarsteg-lod.glb` | `bc09468bf26bb784f6917fe9192d6312583b6c396711a0c6c61635de64c64b7e` |
| `public/assets/familieparty3d/bruecke-wartberg-lod.glb` | `96ec759518fec9df8d2763db6b34cf8c4a6300e94ed7f5ce46abe5f0f43e4386` |
| `public/assets/familieparty3d/figuren-sockel-lod.glb` | `2ee8f019588bc03a9eef931d8e0e8728a04c4cdc6c34312d8e7624c45b8b6238` |
| `public/assets/familieparty3d/finale-schleuse-horkheim-lod.glb` | `5f6a021056c3e823196453f817a91b104a1eb109d78dd64832ba7d76c5358bae` |
| `public/assets/familieparty3d/fluss-lod.glb` | `0e0cee294fe1ce7284c765bcb30a7524ef96427df1b1b2a15c1d37ea01b0fad4` |
| `public/assets/familieparty3d/schild-neckarsteg-lod.glb` | `f043fca16289dbe2c41888188bb1800dd52ed67ff385f77823bb2375cd5ad423` |
| `public/assets/familieparty3d/schild-wartberg-lod.glb` | `376de64ee371d484659f77640e3fec1d0000c831fc42225bd418c88e745666b2` |
| `public/assets/familieparty3d/schluessel-lod.glb` | `dd3e5eed7e69b7bcc95dc95e54a63a0c81dd23badc33b4a38604bef70b44ebe8` |
| `public/assets/familieparty3d/shop-tresen-weindorf-lod.glb` | `d7e4ad16cc449b6269edb4917fe3955f506071433c00eb33ddff7f480dd58b0b` |
| `public/assets/familieparty3d/sockel-01-lod.glb` | `22e73689748afad3603743902e9aa32bf35529687131fad8d8e162f723dc32a2` |
| `public/assets/familieparty3d/sockel-02-lod.glb` | `fa5dfc58bdc0b716ad1892100e249a9f33a6bdc98145a39b4d6dd3f2536b110a` |
| `public/assets/familieparty3d/sockel-03-lod.glb` | `742d4043a0cd17c71607d21fbc6e577d34be6bc75b049aa35dc61dd936803ab3` |
| `public/assets/familieparty3d/sockel-04-lod.glb` | `a61e925df45e3bc4a37d449742f94f2fe9bf0cec869c0244e30b7926252b1993` |
| `public/assets/familieparty3d/sockel-05-lod.glb` | `749a1b350073258257e325f8456b6daf158ec6f82155e63b6edf6b435baa17f1` |
| `public/assets/familieparty3d/sockel-06-lod.glb` | `43701a7422f4690e5eea27f4f7ce7fe27a71100e75079d4bde884c09c3ec3bd2` |
| `public/assets/familieparty3d/sockel-07-lod.glb` | `6974da65bd0e26584a8e6b0132a32514ab18822907e83ac172b2c1112803b690` |
| `public/assets/familieparty3d/sockel-08-lod.glb` | `29611a18c8e62f4d659dd2b124abbfec44dddd40b01ffc4d07325d0ec5664d24` |
| `public/assets/familieparty3d/taler-lod.glb` | `e7cb472bcd9cefa10703f7ce144cd736fd72d1b716779daafad3d68cc80041e4` |
| `public/assets/familieparty3d/taler-stapel-lod.glb` | `acbc4af79a6f6c0cde775951a3a90a5abc73e0132918f19c4bbaf68aef01b0b1` |
| `public/assets/familieparty3d/tile-normal-lod.glb` | `f1b515a81ae3d07b921a2ea53fcc74f1fb23631200757e8aaa664046c67d241e` |
| `public/assets/familieparty3d/ufer-lod.glb` | `92eef1b0bffd383c5bfc74b8a11e49f032215b990f656ea980355b8ff25875df` |
| `public/assets/familieparty3d/viertel-boeckingen-lod.glb` | `38d893afd34bdc0ebf318f6ddb0eaf42600b7e039e42468b9d8b6e88e5c46234` |
| `public/assets/familieparty3d/viertel-heilbronn-lod.glb` | `298a1c71cad2a6a73018a79e17c268481cd276d93642c1c9308d2b0a2e30509b` |
| `public/assets/familieparty3d/viertel-horkheim-lod.glb` | `adf17190d5037ee1fcc285932ea1635f022214f7bb9501f24152a0a1d5fec47a` |
| `public/assets/familieparty3d/viertel-neckarsulm-mitte-lod.glb` | `3a727d994ea2374ea6529cd2dec0b0671c7ab6cf1cae2401f909e48d35fef2f5` |
| `public/assets/familieparty3d/viertel-neckarsulm-sued-lod.glb` | `0ec69b6bb070b183649a081ae927055569be3b5bf57a1de9dcd05e79045676b1` |
| `public/assets/familieparty3d/weg-lod.glb` | `324a954d3488600637c795e873af91f3b95da85b20e95929e6a6928a123a2592` |
| `public/assets/familieparty3d/wuerfel-lod.glb` | `a8dc5ca5403bcf9d400579c9bb7aec82e98f7279e82b4be435d116343fbce76c` |

## Activity-Keyarts (2026-12-28)

Alle drei Dateien sind eigene Erzeugungen für HausBoard (keine Fremdaufnahme, keine
Hotlinks), liegen unverändert unter `public/assets/activity/` und dienen nur als
Hintergrund und Stimmung; Symbole und Felder bleiben SVG im Code.

| Datei | Maße | Format | Zweck | Quelle | SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `public/assets/activity/mainmenu.jpg` | 1392×752 | JPEG | Keyart im TV-Hauptmenü von Activity | Eigene Erzeugung für HausBoard | `e491bb4d4e115b25f297a28ca7df7370777d93324b3f7267c10b185043e32fd5` |
| `public/assets/activity/board-topdown.jpg` | 1024×1024 | JPEG | Brett-Hintergrund unter der Spielebene, auch im 2D-Rückfall | Eigene Erzeugung für HausBoard | `468be782fc74f90fe869480901657c099fc2734ddff580670203a9997125aed4` |
| `public/assets/activity/card-back.jpg` | 880×1184 | JPEG | Kartenrücken der Handkarten und der offenen Karte am TV | Eigene Erzeugung für HausBoard | `818ac59a02012daa24e63dfa3719cd8e2981120f11460442d987666d0f8ffa02` |

## KI-Keyarts NULLSTUNDE (2026-12-28)

Die sechs Bilder für NULLSTUNDE sind mit der Bildfunktion von Freebuff
(`generate_image`) am 2026-12-28 erzeugt und danach mit ffmpeg (`-q:v 3`) als
echtes JPEG gespeichert (die Rohausgabe war PNG unter `.jpg`). Es sind keine
Fremdaufnahmen und keine Fremdgrafiken. Die Prompts im Wortlaut stehen in
`docs/nullstunde-plan.md`, Block B. Farbleitlinie: `#0b0d10`, `#c9a227`,
`#f2efe9`, `#9aa3ad`, kein Text, keine Menschen, kein Neon, kein Blau.

| Zweck | Datei | Größe | SHA-256 |
| --- | --- | --- | --- |
| TV-Menü / Spiele-Karte (Kopie) | `public/art/keyart/start/spiele/nullstunde.jpg` | 1392 × 752 | `81155e56b31d7e3f32e25d546840d31ecdfebf33dc6741cf94e085fc72106993` |
| TV-Menü | `public/kulissen/nullstunde/nullstunde-menue.jpg` | 1392 × 752 | `81155e56b31d7e3f32e25d546840d31ecdfebf33dc6741cf94e085fc72106993` |
| Tresor-Bühne | `public/kulissen/nullstunde/nullstunde-tresor.jpg` | 1392 × 752 | `7b38613e878bbbcdc0000b071728f5c6535776e3213f48cd28341e3315eafc78` |
| Lockdown / Alarm | `public/kulissen/nullstunde/nullstunde-lockdown.jpg` | 1392 × 752 | `b23bf54fdfe0de3aa8ea5291e6b2237afeeaa3f8d558499dfbe1016ee74c91aa` |
| Tresor-Öffnung | `public/kulissen/nullstunde/nullstunde-oeffnung.jpg` | 1392 × 752 | `a4266af2ff61c1fbddf10b0e754b703718b808153d954b577d890f92f236d359` |
| Kartenrücken Loyalisten | `public/kulissen/nullstunde/nullstunde-karte-loyalist.jpg` | 832 × 1248 | `45e33e26aff3d794a2135f1c0ed3f518f1366f9fe27d1f56028938fbbc9b14b7` |
| Kartenrücken Saboteur | `public/kulissen/nullstunde/nullstunde-karte-saboteur.jpg` | 832 × 1248 | `901e302ab06724d05146475f5f322dd31d449158d5bfcc27c0a71508a5d197ef` |

Die SVG-Symbole der Oberfläche (Zylinder, Sicherung, Lockdown, Eingabe-Schloss,
Abzeichen, Riss) sind eigene, im Quelltext gezeichnete Formen in
`components/nullstunde/NullstundeSymbole.tsx`, keine Fremdgrafik.

## SCHWARZMARKT (2026-12-28)

Die Bühne (Verhandlungstisch, Messing-Koffer, Schloss, Goldregen, Alarmlicht)
ist mit CSS und SVG in `components/schwarzmarkt/*` gezeichnet; der WebGL-Koffer
(`Koffer3D.tsx`) ist aus Grundkörpern gebaut und wird nur nach WebGL-Prüfung und
nur ohne reduzierte Bewegung dynamisch geladen. Die 2D-Bühne ist gleichwertig.

Die Keyart-Prompts für TV-Menü, Verhandlungstisch, Schwarzer Umschlag,
Gold-Koffer-Öffnung und Siegerehrung stehen im Wortlaut in
`docs/schwarzmarkt-plan.md`, Block B. Das Bild „Verhandlungstisch mit
geschlossenem Koffer“ (`schwarzmarkt-tisch.jpg`) entstand am 2026-12-28 mit der
Bildfunktion von Freebuff (`generate_image`, danach mit ffmpeg `-q:v 3` als
echtes JPEG gespeichert; das Rohbild war PNG unter `.jpg`).

Die vier neuen Motive TV-Menü, Schwarzer Umschlag, Gold-Koffer-Öffnung und
Siegerehrung sind KI-Keyarts: am 2026-12-28 mit der Bildfunktion von Freebuff
(`generate_image`) erzeugt (Rohbilder 1392 × 752 px, PNG unter `.jpg`), danach
mit Sharp als progressives JPEG (Qualität 90) gespeichert, das Original bleibt
als JPG liegen. Dazu gehört je eine AVIF-Variante mit 480, 960 und 1392 Pixeln
Breite (erzeugt wie in `scripts/bild-avif.mjs` mit Qualität 55). Farben:
`#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`; kein Text, keine Menschen, kein
Neon, kein Blau. Die frühere Vektorillustration der Gold-Öffnung ist durch das
vierte KI-Keyart ersetzt.

| Datei | Maße | Format | Zweck | Quelle | SHA-256 |
| --- | --- | --- | --- | --- | --- |

| `public/art/keyart/start/spiele/schwarzmarkt.jpg` | 1392×752 | JPEG | Karte auf `/tv/spiele` (Kopie von `schwarzmarkt-menue.jpg`) | Eigene Erzeugung für HausBoard (KI-Keyart, `generate_image`, 2026-12-28) | `c25ffa621161c1e5870869bc5fb35cf5095cefc0dcb4318093ef35fbb59ae215` |
| `public/kulissen/schwarzmarkt/schwarzmarkt-tisch.jpg` | 1392×752 | JPEG | Älteres Tischmotiv (bleibt als Kulisse) | Eigene Erzeugung für HausBoard (`generate_image`) | `1733c167dfdecab9966c01dd14523c6c359b0310d9852ac1168fd73f598094d7` |
| `public/kulissen/schwarzmarkt/schwarzmarkt-menue.jpg` | 1392×752 | JPEG | TV-Lobby / Menü; Kopie als Kachel auf `/tv/spiele` | Eigene Erzeugung für HausBoard (KI-Keyart, `generate_image`, 2026-12-28) | `c25ffa621161c1e5870869bc5fb35cf5095cefc0dcb4318093ef35fbb59ae215` |
| `public/kulissen/schwarzmarkt/schwarzmarkt-umschlag.jpg` | 1392×752 | JPEG | Schwarzer Umschlag / Auktion und Reveal-Stille | Eigene Erzeugung für HausBoard (KI-Keyart, `generate_image`, 2026-12-28) | `040639c871dc088259a723992f7488536a5989836b5f022318b43c89c07a8132` |
| `public/kulissen/schwarzmarkt/schwarzmarkt-oeffnung.jpg` | 1392×752 | JPEG | Gold-Koffer-Öffnung / Gold-Reveal (Höhepunkt) | Eigene Erzeugung für HausBoard (KI-Keyart, `generate_image`, 2026-12-28) | `3bd3195a151e8e01d20b110c2f0a6bc944b76f404d1fe4a9d46d0afaeda8dce0` |
| `public/kulissen/schwarzmarkt/schwarzmarkt-sieg.jpg` | 1392×752 | JPEG | Siegerehrung | Eigene Erzeugung für HausBoard (KI-Keyart, `generate_image`, 2026-12-28) | `e19ab9df6c178953127f3ca941785bc1c9cfbcd53c2322b0038fb2da85cf4757` |

Die SVG-Symbole der Oberfläche (Koffer, Schloss, Patrone, Gold-Chip, Umschlag,
Waage, Hammer, Tribunal) sind eigene, im Quelltext gezeichnete Formen in
`components/schwarzmarkt/SchwarzmarktSymbole.tsx`, keine Fremdgrafik.

Alle Klänge in `lib/schwarzmarkt/audio.ts` sind Web-Audio-Synthese zur Laufzeit
(Sinus, Dreieck, gefiltertes Rauschen); es gibt keine Sounddateien. Die
Vibration nutzt `navigator.vibrate` des Geräts.


## Salon-Figuren (2026-12-31)

Die sechs Salon-Figuren in `public/art/salon/figur-<id>.webp` sind fertige
Sammelfiguren-Bilder (3:4, 880 × 1184 px, dunkler Grund, Holzpodest, Palette
`#0b0d10` / `#c9a227` / `#f2efe9`) von Nico. Quelle: `https://vorschau.hausnsu.de/salon/<file>.jpg`
mit `wettmeister.jpg`, `flamme.jpg`, `talerhueter.jpg`, `mondwaechter.jpg`,
`schluesselwart.jpg`, `chronistin.jpg`. Umwandlung mit `sharp` (WebP, Qualität 85,
Effort 6) auf `figur-wettmeister.webp`, `figur-kleine-flamme.webp`,
`figur-talerhueter.webp`, `figur-mondwaechter.webp`, `figur-schluesselwart.webp`
und `figur-chronistin.webp` (56–77 KB je Datei). Die JPG-Quellen selbst sind
nicht im Repo. Die Zuordnung steht in `lib/game/figuren.ts` im Feld `bild`.
