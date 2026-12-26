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

Die fünf Bilder für den TV-Start (`/tv`) sind mit KI erzeugt und von Nico am 2026-12-25 ausdrücklich freigegeben. Die freigegebenen Fassungen wurden am 2026-12-25 von `https://vorschau.hausnsu.de/neu/` geladen (Heute: `heute-hero.jpg`, sonst `<karte>.jpg`), als JPG mit 1392 × 752 px (16:9) gespeichert und ersetzen die zuvor selbst erzeugten Platzhalter. Die alten SVG-Keyarts unter `public/art/keyart/` bleiben unverändert liegen.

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

Für den Activity-Modus (`/tv/activity`, Karte auf `/tv/spiele`) wurde am 2026-12-26 ein Keyart mit KI erzeugt: ein dunkler Holztisch am Abend mit einem Stapel leerer Karten, einem Zeichenblock mit Bleistift, einer Sanduhr, einer Messing-Tischlampe und einem gefalteten Stofftuch im warmen Licht, keine Gesichter, keine lesbare Schrift. Die Datei ist ein echtes JPG mit 1392 × 752 px. Das Kartenmotiv `spiele/activity.jpg` ist ein eigener Zuschnitt aus demselben Bild, ebenfalls 1392 × 752 px. Die Kartenzeichnung `public/art/karten/activity-v1.svg` ist eine eigene Vektorzeichnung (eigene Arbeit, keine Fremdquelle). Der Begriffs-Pool `data/activity.json` ist eine eigene Wortliste (keine Fremdquelle).

| Bild | Datei | SHA-256 |
| --- | --- | --- |
| Holztisch mit Kartenstapel, Zeichenblock, Sanduhr und Messinglampe | `public/art/keyart/start/activity-detail.jpg` | `9fd999bdcabef9ba6baebeed2f7419cd2283dee5f62e019bdc947c6870ad6d69` |
| Kartenmotiv Activity (Zuschnitt) | `public/art/keyart/start/spiele/activity.jpg` | `78214e0ebc023604f38b5860b1ed0f784ef5e5e24d6d2f8e11057125ad028f2a` |
| Kartenzeichnung Activity (eigenes SVG) | `public/art/karten/activity-v1.svg` | `7bec3ba6a55fa0d30bf65930f5fa20d1a15f260489c34fb05c3ff6b7da9bff67` |
| Begriffs-Pool Activity (eigene Wortliste) | `data/activity.json` | `eb8d1355f5cde4cb81abed9fc4c8de1f851f18198f69647a7eda4c516fdf22c4` |

## Nicht extern

Dampf, Buch, Tasse, Untertasse, Kerze, Lichtscheiben und Wände sind in der Szene selbst gebaut (Prozedural-Materialien bzw. Mesh in `artifacts/blender/build_directions.py`). Der Dampf ist kein Foto und keine fremde Textur.
