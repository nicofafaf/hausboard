# FamilieParty · Messbericht Welle M (Gate M)

Erzeugt mit `node scripts/brett-messung.mjs` am 2026-12-17.

Messbühne: `http://127.0.0.1:3015/dev/brett?profil=tv|phone` (dieselbe `BrettScene` wie am TV, ohne Hülle,
Seitenleiste und Qualitäts-Sparautomatik; feste Auflösung `renderScale = 0,5`).

## Messwerte

| Messgröße | TV (1280×720, Profil tv) | Handy (390×844, Profil phone) |
| --- | ---: | ---: |
| Dreiecke (`renderer.info.render.triangles`) | 62559 | 56555 |
| Draw Calls (`renderer.info.render.calls`) | 42 | 39 |
| Geometrien (`renderer.info.memory.geometries`) | 42 | 39 |
| Texturen (`renderer.info.memory.textures`) | 24 | 24 |
| Geladene GLBs | 30 Dateien, 0 LOD | 30 Dateien, 30 LOD |
| Ladegewicht GLBs | 9.064.772 B (9.06 MB) | 587.780 B (0.59 MB) |
| Ladegewicht gesamt inkl. Draco-Decoder | 9.41 MB | 0.93 MB |
| Ladezeit bis `data-ready` | 3.47 s (lokal, ohne Drosselung) | 2.12 s (Handy-WLAN gedrosselt) |
| Bildrate (Software-WebGL, 5 s) | 3 fps | 4.6 fps |
| Layout-Sprünge (CLS) | 0 | 0 |
| Canvas-Pixel | 640×360 | 195×422 |

## Methode

- **Werkzeug:** Headless-Chromium (Playwright) mit Software-WebGL (SwiftShader), Node v24.22.1.
- **Szene:** `/dev/brett` rendert `BrettScene` mit `planBrett(profile)` und `brettLayout` (vier Figuren, aktive Figur Ada, dieselben Parameter wie in `BrettLive`). `continuous` hält die Bildpumpe an, damit die Bildrate messbar ist.
- **Zähler:** `StatsWatcher` liest `gl.info.render.calls`, `gl.info.render.triangles`, `gl.info.memory.geometries` und `gl.info.memory.textures` (Three.js r170, im Code in `BrettScene.tsx`).
- **Ladegewicht:** Netzwerkprotokoll der Seite, Summe aller Antwortkörper für `/assets/familieparty3d/*.glb` plus Draco-Decoder (`/vendor/draco/`). Texturen stecken eingebettet in den GLBs; es gibt keine externen Texturdateien.
- **Ladezeit:** `performance.now()` im Browser vom Navigationsstart bis zum ersten Bild, in dem alle GLBs geladen sind (`data-ready="1"`). Beim Handy ist das Netz über die DevTools-Protokoll-Schnittstelle auf 20 Mbit/s Download und 40 ms Latenz gedrosselt (Handy-WLAN-Annahme).
- **Bildrate:** Mittel aus `BrettSceneStats.fps` über 5 s bei dauerhaft laufender Szene.
- **Layout-Sprünge:** Summe der `layout-shift`-Einträge (CLS) bis nach dem Laden.

## Gate-M-Prüfung

| Kriterium | Gemessen | Grenze | Erfüllt |
| --- | ---: | --- | :---: |
| TV Dreiecke | 62559 | < 140000 | ja |
| TV Draw Calls | 42 | < 60 | ja |
| TV Ladegewicht (GLB + Draco) | 9.41 MB | < 10,00 MB | ja |
| TV LOD-Dateien | 0 | = 0 (volle Modelle) | ja |
| Handy Dreiecke | 56555 | < 80000 | ja |
| Handy Draw Calls | 39 | < 60 | ja |
| Handy LOD-Dateien | 30 | = 30 (alle LOD) | ja |
| Handy Ladegewicht (GLB + Draco) | 0.93 MB | < 10,00 MB | ja |
| Handy Ladezeit (WLAN 20 Mbit/s, 40 ms) | 2.12 s | < 3,00 s | ja |
| Texturen (Asset-Prüfung) | ≤ 256 px | ≤ 256 px | ja |
| Layout-Sprünge (CLS) | 0 / 0 | 0 | ja |

## Offene Punkte

- **Echte Bildrate am TV und am Handy:** hier nicht messbar. Die Werte oben stammen aus Software-WebGL auf einem Server-Prozessor und sind kein Ersatz für echte Geräte. 60 fps am TV und mindestens 30 fps am Handy bleiben auf echter Hardware zu messen.
- **Echte Handy-WLAN-Strecke:** die Ladezeit ist mit 20 Mbit/s und 40 ms Latenz simuliert, nicht in einem realen Funknetz gemessen.
- **Ladezeit allgemein:** Die Messung enthält Software-Dekodierung (Draco, Bilder) im Headless-Browser; auf echten Geräten kann sie kürzer oder länger sein.

## Geladene Dateien

TV (30): bruecke-neckarsteg.glb, bruecke-wartberg.glb, figur-01.glb, figur-02.glb, figur-03.glb, figur-04.glb, finale-schleuse-horkheim.glb, fluss.glb, kulisse-01.glb, kulisse-02.glb, kulisse-03.glb, kulisse-04.glb, kulisse-05.glb, kulisse-06.glb, kulisse-07.glb, kulisse-08.glb, kulisse-09.glb, kulisse-10.glb, schild-neckarsteg.glb, schild-wartberg.glb, sockel-01.glb, sockel-02.glb, sockel-03.glb, sockel-04.glb, sockel-05.glb, sockel-06.glb, sockel-07.glb, sockel-08.glb, ufer.glb, weg.glb

Handy (30): bruecke-neckarsteg-lod.glb, bruecke-wartberg-lod.glb, figur-01-lod.glb, figur-02-lod.glb, figur-03-lod.glb, figur-04-lod.glb, finale-schleuse-horkheim-lod.glb, fluss-lod.glb, kulisse-01-lod.glb, kulisse-02-lod.glb, kulisse-03-lod.glb, kulisse-04-lod.glb, kulisse-05-lod.glb, kulisse-06-lod.glb, kulisse-07-lod.glb, kulisse-08-lod.glb, kulisse-09-lod.glb, kulisse-10-lod.glb, schild-neckarsteg-lod.glb, schild-wartberg-lod.glb, sockel-01-lod.glb, sockel-02-lod.glb, sockel-03-lod.glb, sockel-04-lod.glb, sockel-05-lod.glb, sockel-06-lod.glb, sockel-07-lod.glb, sockel-08-lod.glb, ufer-lod.glb, weg-lod.glb

Bilder: `screenshots/welle-m/tv-1280x720.png`, `screenshots/welle-m/phone-390x844.png`
