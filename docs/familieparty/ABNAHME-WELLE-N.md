# FamilieParty · Abnahme Welle N (Gate N)

Stand: 17. Dezember 2026 · Ursprünglicher Abnahmelauf: Branch `welle-n` auf Basis `origin/welle-m` (`6f2dc15`).
Politur-Paket: Branch `politur-1` auf Basis `origin/welle-n` (`6bcecd2`, enthält A–N).
Politur-Runde 2: Branch `politur-2` auf Basis `origin/politur-1` (Stand 18. Dezember 2026).
Auftrag: Endprüfung und Abnahme des FamilieParty-Assetplans, Wellen A bis N, danach Schließen der offenen Punkte im Politur-Paket und in Politur-Runde 2.
Kein SSH, kein Deploy. Farben laut Vorgabe: `#0b0d10`, Messing `#c9a227`,
warmes Licht `#f2efe9`, Sekundärgrau `#9aa3ad`.

## Prüfergebnisse (tatsächliche Läufe)

| Prüfung | Befehl | Ergebnis |
| --- | --- | --- |
| Asset-Prüfung | `node scripts/asset-check.mjs` | Exit 0. 42 volle GLBs, 42 LOD-Dateien; Welle-F/G/H/I/J/K/L-Prüfungen bestanden; Gate M: TV 8,75 MB (26 Kern-GLBs), Handy 0,54 MB (LOD), alle Texturen ≤ 256 px; Welle L: 22 Clips, 44 Dateien (OGG + MP3), je ≤ 50 KB, Matrix A-01 bis A-12. |
| Typen | `npx tsc --noEmit` | Exit 0, 0 Fehler (nach Korrektur der Typen im neuen Abnahmetest). |
| Tests | `npx vitest run` | Exit 0, **220 Testdateien, 1517 Tests grün** (inkl. neuem `lib/familieparty/abnahme-welle-n.test.ts`); nach Politur 2 erneut 220/1517 grün. |
| Build | `DATABASE_URL="postgresql://dummy:dummy@127.0.0.1:5432/dummy" npm run build` | Exit 0, „Compiled successfully“, 0 Fehler. |
| Messbühne (Wiederholung Gate N) | `node scripts/brett-messung.mjs --base http://127.0.0.1:3005` | Exit 1: eine Gate-M-Prüfung nicht erfüllt (Handy-Ladezeit 3,40 s > 3,00 s; Details bei Welle M). |
| Messbühne (Politur, Produktion) | `node scripts/brett-messung.mjs --base http://127.0.0.1:3016` (`next start`, `FP_DEV_ROUTE=1`, WLAN 20 Mbit/s / 40 ms) | **Exit 0**: alle Gate-M-Prüfungen erfüllt; Handy-Ladezeit **1,53 s** (< 3,00 s), TV 2,07 s; Dreiecke 62.559 / 56.555, Draw Calls 42 / 39, Gewicht 9,41 / 0,93 MB, CLS 0 / 0. |
| Styleguide | Playwright-Chromium (Headless, `--no-sandbox`, 1280×720 und 390×844) auf `/dev/styleguide` | HTTP 200, 10 Karten Z-01 bis Z-10, keine Seitenfehler, keine fehlgeschlagenen Request beim Laden, kein horizontaler Überlauf (scrollWidth 1280/1280 bzw. 390/390). |
| Zustands-Styleguide-Route | `/dev/styleguide/zustand` | **HTTP 200** nach Redirect (307) auf `/dev/styleguide`; die Route wurde in `politur-1` ergänzt. |
| Kontrast und Tastatur | Playwright (Produktion 3016), WCAG-Relativluminanz, 9 Ansichten | 0 Kontrastfehler; kleinster Textkontrast 5,45:1; kleinster Fokusrahmen 7,41:1; alle Ziele ≥ 44 px; 0 TV-Texte unter 28 px; 0 Seitenfehler. Details unten. |
| Screenshots Welle J | Dev-Route (`FP_DEV_ROUTE=1`), 1280×720 und 390×844 | 18 neue Bilder für 8 Duell-Bühnen und Foto-Bühne (je TV + Pad), 0 Überlauf, alle angesehen; zusammen mit den 5 Bestandsbildern 23 `welle-j-*`-Dateien. |
| Z-Screens durchgeklickt | Playwright auf `/dev/styleguide` | 26 Klicks über Z-01 bis Z-10 (inkl. Select-Optionen und 10 Spiele in Z-10): 0 Seitenfehler, 0 fehlgeschlagene Requests, 0 defekte Bilder; alle 5 Karten-Motive unter `/assets/icons/karten/` laden (128 px). |
| 4-Spieler-Lauf (Harness) | `npx vitest run lib/familieparty/abnahme-welle-n.test.ts` | Exit 0, 1 Test grün: fünf Runden mit Ada, Bo, Cy, Di bis zum Podest (Details unten). |
| Browser-Dev-Route 4 Spieler | `/dev/familieparty?spieler=4&neu=1&only=tv` und `?only=pad&me=p:ada` | Start mit 4 Personen (Ada, Bo, Cy, Di, je 10 Taler), Runde 1 von 7, Wurf ausgelöst, Ergebnis-Tafel mit 4 Plätzen; Pad 390×844 ohne Überlauf. Die Hintergrund-APIs `/api/spiele/.../state|events` liefern erwartungsgemäß HTTP 500, weil im Cloud-Chat keine Postgres läuft. |
| Browser-Audio Politur 2 | `node scripts/audio-browser-beleg.mjs` (Headless-Chromium) | **Exit 0**: 44/44 Dateien (22 OGG + 22 MP3) per WebAudio `decodeAudioData` und HTMLAudioElement abgespielt; maximale Dauerabweichung zu `messung.json` 0,05 s; Matrix A-01 bis A-12 vollständig; Synthese-Fallback ohne Dateien für alle 12 Klänge mit Pegel > 0, 0 Seitenfehler. Details in `audio-beleg.json`. |
| Live-Z-Screens + Handy Politur 2 | `node scripts/politur2-live-beleg.mjs --base http://127.0.0.1:3017` (Produktionsstart, `FP_DEV_ROUTE=1`, Dummy-`DATABASE_URL`) | **Exit 0**: Z-01 bis Z-10 mit 4 Spielern live ausgelöst und je über `[data-screen]` sichtbar geprüft (10/10); 0 Seitenfehler; 2 API-500 (State/Events, keine Postgres); Pad 390×844 ohne Überlauf (390/390 in 4 Messpunkten); Taler-Ladung `Taler −5` sichtbar, Gepäck-Kauf und „Einsetzen“ geklickt; Details in `live-beleg.json`. |

## Wellen A bis N: Soll, Ist, Urteil, Beleg

| Welle | Soll-Kriterium | Gemessenes Ist | Urteil | Beleg |
| --- | --- | --- | --- | --- |
| A | Tokens, Styleguide, `asset-check` | Design-Quelle `lib/familieparty/design.ts` (Palette, Strichstärken, Karten, Shop, Viertel) und `scripts/asset-check.mjs` (Exit 0) sind da. Ursprünglicher Befund: kein eigener Welle-A-Styleguide im Repo, `/dev/styleguide` ist der Welle-K-Styleguide; Palette in `design.ts` nutzt `brass #c8a97e` und `cream #f2ead9`; alte CSS-Fallbacks (`--fp-ink #f8f4ea`, `--fp-night #101a24`, `--fp-gold #f3c969`). **Nachtrag Politur:** Der Welle-A-Styleguide unter `/dev/styleguide` ist laut Auftrag Zusatzarbeit auf dem Live-Server und gilt als erledigt; er fehlt in `origin/welle-n` und wurde in `politur-1` nicht angefasst. | **erfüllt (Live-Server, laut Auftrag)** | `lib/familieparty/design.ts`, `lib/familieparty/assets.test.ts`, `scripts/asset-check.mjs`, `app/dev/styleguide/page.tsx`, `screenshots/welle-n/styleguide-tv-1280x720.png`, `screenshots/welle-n/styleguide-phone-390x844.png` |
| B | 20 HUD-Icons live | Ursprünglicher Befund: Kein Satz von 20 HUD-Icons und kein HUD-Icon-Ordner in `origin/welle-n` gefunden; die HUD-Leiste nutzt Text/CSS. **Nachtrag Politur:** Die 20 HUD-Icons unter `public/assets/icons/hud/` sind laut Auftrag Zusatzarbeit auf dem Live-Server und gelten als erledigt; sie fehlen in `origin/welle-n` und wurden in `politur-1` nicht angefasst. | **erfüllt (Live-Server, laut Auftrag)** | keine Datei nachweisbar; `components/familieparty/FamiliePartyTv.tsx` (1 eigenes `<svg>`), `app/familieparty.css` (`.fp-hud*`) |
| C | 30 Karten-Symbole | 30 SVG-Dateien `karte-01.svg` bis `karte-30.svg` in `public/assets/icons/karten/`; genutzt von `lib/familieparty/feld-symbole.ts` und den Duell-Bühnen (Karten 23–30). Zusätzlich 30 Handkarten-SVGs in `public/assets/familieparty/cards/`. | **erfüllt** | `public/assets/icons/karten/karte-01..30.svg`, `lib/familieparty/feld-symbole.test.ts`, `lib/familieparty/minigames/welle-j-buehnen.test.ts`, `scripts/asset-check.mjs` (Welle J) |
| D | Shop-Items + Zustände | 9 Shop-Icons (`public/assets/familieparty/shop/*.svg`) + 4 Währungs-Icons (`currency/*.svg`), Shop-Komponente `FamiliePartyShop.tsx` mit `Z06ShopTheke`, Asset-Test grün. Hinweis: Der ältere Gesamtplan nennt 10 Items; `public/assets/familieparty/README.md` begründet die 9 Items aus `items.ts`. | **erfüllt** | `public/assets/familieparty/shop/`, `components/familieparty/FamiliePartyShop.tsx`, `components/familieparty/zustand/Z06ShopTheke.tsx`, `lib/familieparty/assets.test.ts` |
| E | HDRI/PMREM/PBR | PBR ist in allen GLBs vorhanden (Metall/Rauheit als Faktor oder Textur; `asset-check.mjs` Exit 0). Ursprünglicher Befund: keine `.hdr`/`.exr`-Datei, kein `PMREMGenerator`, kein `RGBELoader`/`scene.environment` in `origin/welle-n`. **Nachtrag Politur:** HDRI `public/assets/familieparty3d/hdri/abend.hdr` mit RGBELoader/PMREM in `BrettScene.tsx` ist laut Auftrag Zusatzarbeit auf dem Live-Server und gilt als erledigt; nicht in `origin/welle-n` enthalten und in `politur-1` nicht angefasst. | **erfüllt (Live-Server, laut Auftrag)** | `scripts/asset-check.mjs` (PBR-Prüfung), `grep` über `components lib app scripts` (0 Treffer für PMREM/HDRI/RGBELoader), `components/familieparty/brett3d/BrettScene.tsx` |
| F | Gelände-GLBs | 7 Pflicht-GLBs mit LOD und Generator: `fluss`, `ufer`, `weg`, `bruecke-neckarsteg`, `bruecke-wartberg`, `schild-neckarsteg`, `schild-wartberg`; Asset-Check bestanden; Szene lädt sie (30 GLBs in der Messung). | **erfüllt** | `public/assets/familieparty3d/*.glb` + `*-lod.glb` + `*-generator.html`, `scripts/asset-check.mjs` (GATE_F), `lib/familieparty/brett-assets.ts` |
| G | 8 Sockel + Instancing | `sockel-01` bis `sockel-08` je als GLB, LOD und Generator; Asset-Check bestanden; Sockel werden im 3D-Brett als InstancedMesh geführt (Draw-Call-Reduktion in Welle M). | **erfüllt** | `public/assets/familieparty3d/sockel-0{1..8}*.glb`, `scripts/asset-check.mjs` (GATE_G), `components/familieparty/brett3d/BrettScene.tsx`, `lib/familieparty/brett-budget.test.ts`, `docs/familieparty/WELLE-M-MESSBERICHT.md` |
| H | 4 Figuren mit Animation | `figur-01` bis `figur-04` je als GLB und LOD; jede Datei hat Skelett (`skins`) und Animationen `Idle` und `Walk`; Generator-Seiten vorhanden; Asset-Check bestanden; Fokus-Spot im Brett. | **erfüllt** | `public/assets/familieparty3d/figur-0{1..4}*.glb`, `scripts/asset-check.mjs` (GATE_H), `components/familieparty/brett3d/figuren-load.ts`, `screenshots/welle-n/brett/tv-1280x720.png` |
| I | 10 Kulissen | `kulisse-01` bis `kulisse-10` je GLB und LOD, je 1 Mesh, 1 Material, ≤ 1000 Dreiecke, nicht unter y = 0; 18 Platzierungen in 10 Typen; Asset-Check bestanden; Viertel-Ansicht als Screenshot vorhanden. | **erfüllt** | `public/assets/familieparty3d/kulisse-{01..10}*.glb`, `lib/familieparty/brett-layout.ts`, `scripts/asset-check.mjs` (GATE_I), `screenshots/welle-i/viertel-1280x720.png`, `screenshots/welle-i/viertel-390x844.png` |
| J | Foto-Bühne + 8 Bühnen | `components/familieparty/PhotoFrame.tsx` vorhanden; 8 eigene Motive `karte-23.svg` bis `karte-30.svg`; 4 belegte Ortsfotos in `data/familieparty/orts_fotos.json` mit Quellen; Tests für Foto-Bühne und 8 Duell-Bühnen grün; Screenshots `welle-j-*` vorhanden (23 Bilder: 8 Duell-Bühnen je TV 1280×720 und Pad 390×844, Foto-Bühne TV+Pad, plus 5 Bestandsbilder mit Aufgabe/Ergebnis für „Wo war das?“ und Brezelduell TV); alle angesehen, kein Überlauf. | **erfüllt** | `components/familieparty/PhotoFrame.tsx`, `public/assets/icons/karten/karte-23..30.svg`, `data/familieparty/orts_fotos.json`, `lib/familieparty/minigames/welle-j-buehnen.test.ts`, `docs/screenshots/welle-j-*.png` |
| K | Z-01 bis Z-10 | 10 Komponenten `Z01Laden` … `Z10SpielErklaerung`, 10 eigene SVGs unter `public/assets/familieparty/zustand/`; `/dev/styleguide` zeigt alle 10 Karten (Z-01 bis Z-10), Legendfarben exakt `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`, kein Überlauf bei 1280×720 und 390×844, 19 Bilder geladen, 0 Seitenfehler, 0 fehlgeschlagene Requests. Ursprüngliche Abweichungen in `politur-1` behoben: `/dev/styleguide/zustand` leitet per Redirect auf `/dev/styleguide` (HTTP 200); `Z10SpielErklaerung.tsx` nutzt für `karte-23.svg` bis `karte-27.svg` und den Fallback `/assets/icons/karten/...`. Z-10 wurde mit „Erklärung abspielen“ und allen 10 Spielen einzeln geprüft: alle Bilder laden (5 Übungskarten 750 px, 5 Kartenmotive 128 px). Farben außerhalb der Palette kommen aus eingebetteten Figuren-/Avatar-Illustrationen (z. B. `#dbae87`, `#3f6ea8`), nicht aus den 10 Zustands-SVGs. | **erfüllt** | `components/familieparty/zustand/Z01..Z10*.tsx`, `app/dev/styleguide/page.tsx`, `lib/familieparty/welle-k.test.ts`, `scripts/asset-check.mjs` (Gate K), `screenshots/welle-n/styleguide-tv-1280x720*.png`, `screenshots/welle-n/styleguide-phone-390x844*.png` |
| L | 12+ Audio-Clips CC0/CC-BY mit Credits | 22 Clips, 44 Dateien (OGG + MP3), je ≤ 50 KB, Matrix A-01 bis A-12 vollständig, Lautheits-/Dauerwerte in `messung.json`, Quellen und CC0-/CC-BY-Nachweise in `AUDIO_CREDITS.md`; Asset-Check bestanden; `audio-matrix.test.ts` grün. **Politur 2:** Browser-Wiedergabe in Headless-Chromium belegt (44/44 Dateien per `decodeAudioData` und HTMLAudioElement abgespielt, 0 Decode-Fehler, Dauerabweichung ≤ 0,05 s, Matrix A-01..A-12 vollständig, Synthese-Fallback ohne Dateien für alle 12 Klänge mit Pegel > 0); Lautsprecherausgabe/Gehör an echter Hardware bleibt offen. | **belegt / teilweise** (Browser-Wiedergabe belegt; Gehör an Hardware offen) | `public/assets/familieparty/audio/`, `AUDIO_CREDITS.md`, `lib/familieparty/audio-matrix.ts`, `lib/familieparty/audio-matrix.test.ts`, `scripts/asset-check.mjs` (Gate L), `scripts/audio-browser-beleg.mjs`, `audio-beleg.json` |
| M | Messbericht: TV < 140k Dreiecke, Handy < 80k, < 60 Draw Calls, Ladezeit | Ursprünglicher Bericht `WELLE-M-MESSBERICHT.md`: TV 62.559 Dreiecke / 42 Draw Calls, Handy 56.555 / 39, Ladegewicht TV 9,41 MB, Handy 0,93 MB, Ladezeit TV 3,47 s, Handy 2,12 s, CLS 0/0. Wiederholung in Gate N (Dev-Server 3005, Headless-Chromium SwiftShader): Dreiecke 62.559 / 56.555, Draw Calls 42 / 39, Ladegewicht 9,41 / 0,93 MB, CLS 0/0, TV-Ladezeit 2,47 s, **Handy-Ladezeit 3,40 s** (zweiter Lauf; erster Lauf 3,46 s) – damit über der im Bericht gesetzten 3,00-s-Grenze. Dreiecke, Draw Calls und Gewicht eingehalten. fps 8,3 / 9,6 nur Software-WebGL, keine echte Hardware. **Politur (`politur-1`, Produktionsstart `next start`):** alle Gate-M-Kriterien erfüllt; TV 62.559 Dreiecke / 42 Draw Calls / 9,41 MB, Handy 56.555 / 39 / 0,93 MB, CLS 0/0, TV-Ladezeit 2,07 s, **Handy-Ladezeit 1,53 s** (WLAN 20 Mbit/s, 40 ms). fps im Software-WebGL 2,6 / 6,9 (niedriger als im Gate-N-Lauf, keine Hardware-Aussage). | **erfüllt** | `docs/familieparty/WELLE-M-MESSBERICHT.md`, `scripts/brett-messung.mjs`, `screenshots/welle-n/brett/tv-1280x720.png`, `screenshots/welle-n/brett/phone-390x844.png` |
| N | Abnahme: Komplettdurchlauf 4 Spieler, Screenshot-Archiv, Styleguide-Abgleich, offene Punkte, Checkliste, Live-Deploy grün | Bericht mit allen 14 Wellen liegt vor; Styleguide-Abgleich, Screenshot-Archiv, 4-Spieler-Harness und Browser-Dev-Route durchgeführt; Checkliste vollständig mit Urteilen und offenen Punkten. Kein echter Durchlauf mit vier getrennten Geräten/Personen und ohne Postgres (API 500). Live-Deploy laut Auftrag nicht durchgeführt und daher nicht als grün geprüft. | **teilweise** | diese Datei, `lib/familieparty/abnahme-welle-n.test.ts`, `screenshots/welle-n/` |

## Styleguide-Abgleich im Detail

Geprüft am 17.12.2026 mit Headless-Chromium (Playwright) gegen den Dev-Server
auf Port 3005, Ansichten 1280×720 und 390×844.

**`/dev/styleguide` (Welle K)**
- Titel: „FamilieParty · Styleguide Welle K“; Überschrift nennt Z-01 bis Z-10.
- Karten: `<article data-screen="Z-01">` bis `Z-10` vorhanden. Der DOM-Zähler
  findet 19 `[data-screen]`-Elemente, weil die Vorschau-Bilder in Z-02/Z-03/Z-05
  bis Z-09 denselben Marker tragen; 10 äußere Karten sind es.
- Farben: Legende zeigt `Grund #0b0d10`, `Messing #c9a227`, `Warmes Licht
  #f2efe9`, `Sekundärgrau #9aa3ad`; berechnete Styles der Seite enthalten genau
  `rgb(11, 13, 16)`, `rgb(201, 162, 39)`, `rgb(242, 239, 233)`,
  `rgb(154, 163, 173)` sowie abgeleitete Flächen (`#131a22`, `#8f7448`,
  `#7a2b3a`) und Figurenfarben (`#dbae87`, `#3f6ea8`, `#5a3a24`, `#757575`).
  Keine Fremdfarbe in den 10 Zustands-SVGs (Asset-Check grün).
- Größen/Layout: Kein horizontaler Überlauf (scrollWidth = clientWidth:
  1280/1280, 390/390). Karten sind 1064 px breit am TV und passen bei 390 px in
  eine Spalte. Die Seite ist länger als ein Bildschirm; Screenshots gibt es als
  Viewport- und Ganzseitenbild.
- Assets: 19 `<img>`-Elemente geladen, keines defekt; `Z-10` zeigt sein Bild
  erst nach „Erklärung abspielen“.
- In `politur-1` behoben: `Z10SpielErklaerung.tsx` nutzt für Karten 23–27 und den
  Fallback `/assets/icons/karten/...` statt der nicht vorhandenen Pfade unter
  `/assets/familieparty/icons/karten/`. Beim Durchspielen aller 10 Erklärungen
  laden die Bilder (5 Übungskarten aus `/assets/familieparty/cards/`, 5
  Kartenmotive mit 128 px aus `/assets/icons/karten/`).

**`/dev/styleguide/zustand`**
- Ursprünglich HTTP 404. In `politur-1` ergänzt: `app/dev/styleguide/zustand/page.tsx`
  leitet mit 307 auf `/dev/styleguide` weiter (HTTP 200). Die zehn Screens sind
  weiterhin Teil von `/dev/styleguide`; beide Adressen funktionieren.

**Welle-A-Styleguide (Tokens, Zustände, Icons, Karten)**
- Nicht als eigene Seite vorhanden. Die Token-/Asset-Übersicht liegt nur als
  Datenquelle (`lib/familieparty/design.ts`, `manifest.json`,
  `uebersicht.html` unter `public/assets/familieparty/`) und Test vor.

## Screenshot-Archiv

Vorhandene Wellen-Screenshots (alle im Repo):

- `screenshots/welle-i/` (2): `viertel-1280x720.png`, `viertel-390x844.png`
- `screenshots/welle-k/` (25): `handy-390x844-1.png`, `handy-390x844-2.png`,
  `handy-390x844-oben.png`, `handy-Z-02.png`, `handy-Z-03.png`,
  `handy-Z-04.png`, `handy-Z-05.png`, `handy-Z-06.png`, `handy-Z-07.png`,
  `handy-Z-08.png`, `handy-Z-10.png`, `styleguide-1280x720.png`,
  `styleguide-390x844.png`, `tv-1280x720-fokus.png`,
  `tv-1280x720-mitte.png`, `tv-1280x720-oben.png`,
  `tv-1280x720-unten.png`, `tv-Z-03.png`, `tv-Z-05.png`, `tv-Z-06.png`,
  `tv-Z-07.png`, `tv-Z-08.png`, `tv-Z-09.png`, `tv-Z-10-laeuft.png`,
  `tv-Z-10.png`
- `screenshots/welle-m/` (2): `tv-1280x720.png`, `phone-390x844.png`
- `docs/screenshots/welle-j-*.png` (23):
  Bestand (5): `welle-j-brezelduell-tv-1280.png`,
  `welle-j-wo-war-das-pad-result-390.png`,
  `welle-j-wo-war-das-pad-task-390.png`,
  `welle-j-wo-war-das-tv-result-1280.png`,
  `welle-j-wo-war-das-tv-task-1280.png`.
  Neu in `politur-1` (18): Pro Bühne je ein TV-Bild 1280×720 und ein Pad-Bild
  390×844 für `duell-tipp`, `schleuse-zweikampf`, `deutschhof-reizbild`,
  `neckarturm-turmduell`, `altstadt-brezelduell`, `bukowski-nachtduell`,
  `neckarsteg-pegelduell`, `wartberg-gipfelduell` und `altstadt-wo-war-das`
  (`welle-j-<bühne>-tv-1280.png` / `welle-j-<bühne>-pad-390.png`). Die 8
  Duell-Bilder am TV zeigen Aufgabe und Bühnenmotiv, die Pad-Bilder das
  Wettfenster; das Foto-Bild zeigt Frage, Foto, Bildnachweis (28 px) und
  Antwortraster.

Für Wellen A bis E gibt es keine `welle-*`-Screenshot-Ordner; die allgemeinen
Bestände liegen unter `docs/screenshots/` (342 Dateien) und `screenshots/`
(1554 Dateien, viele Runden-/Bestandsbilder).

In Welle N neu aufgenommen (`screenshots/welle-n/`, 10 Dateien):

- `styleguide-tv-1280x720.png` und `-full.png` – `/dev/styleguide` am TV.
- `styleguide-phone-390x844.png` und `-full.png` – `/dev/styleguide` am Handy.
- `brett/tv-1280x720.png` und `brett/phone-390x844.png` – 3D-Brett-Messbühne
  aus dem Gate-N-Messlauf (TV 1280×720, Handy 390×844).
- `live4-tv-1280x720.png` – Dev-Route `/dev/familieparty?spieler=4`, Start mit
  Ada, Bo, Cy, Di (Runde 1 von 7, je 10 Taler).
- `live4-tv-zug-1280x720.png` – nach ausgelöstem Wurf.
- `live4-tv-ergebnis-1280x720.png` – Siegerehrung/Podest mit vier Plätzen
  (Ada 2 Punkte, Bo 1/18, Cy 1/16, Di 1/14).
- `live4-pad-390x844.png` – Handy-Steuerung (390×844) für Ada.

Hinweis zu den Headless-Bildern: Im Container fehlt eine Emoji-Schrift, daher
erscheinen Emoji-Symbole (Ton, Bewegung, Würfeln) in den Dev-Route-Bildern als
Kästchen; das ist eine Eigenschaft der Screenshot-Umgebung, kein UI-Befund.

## Durchlauf mit 4 Spielern

**Harness-Lauf (echte Regeln, bestanden):**
`lib/familieparty/abnahme-welle-n.test.ts` legt einen Raum mit vier Personen
(Ada, Bo, Cy, Di, je 10 Taler), 15 Minuten / 5 Runden an, startet die Partie und
spielt über `logic.ts` bis zum Ergebnis. Geprüft und grün:
- Partie-Start: 4 Spieler in Reihenfolge, Phase `wurf`, Runde 1/5, Starttaler 10.
- Zug: alle vier Personen kommen vor (mindestens 12 Züge aufgelöst), Feld- und
  Gabelungsphasen durchlaufen.
- Minispiel: mindestens 4 Rundenminispiele bis `ergebnis` und
  `minigameHistory` ≥ 4.
- Ergebnis: Phase `ergebnis`, Finale-Status `ergebnis`, 4 Ergebniszeilen.
- Shop: Fahrkarte gekauft und im Gepäck der kaufenden Person.
- Podest: `familiePartyFinaleRanking` liefert 4 Zeilen, Platz 1 vorne, Plätze
  aufsteigend, alle vier Namen, `winnerIds` enthält die Sieger-ID.

**Browser-Dev-Route (teilweise belegt):**
`/dev/familieparty?spieler=4&neu=1&only=tv` zeigte die echte 4-Personen-Partie
(Ada, Bo, Cy, Di), `?a=roll` löste einen Zug aus, `?a=ergebnis` die
Siegerehrung mit 4 Plätzen; `?only=pad&me=p:ada` zeigte das Handy bei 390×844
ohne horizontalen Überlauf. Die API-Abfragen der laufenden Seite scheiterten mit
HTTP 500, weil im Cloud-Chat keine Postgres-Datenbank läuft.

**Nicht durchgeführt:** ein echter Live-Lauf mit vier getrennten Geräten bzw.
vier Browser-Sitzungen über die Raum-Codes, mit echten Minispiel-Eingaben aller
vier Personen, Shop-Bedienung per Klick und Ton. Das bleibt offen.

## Offene Punkte

**Im Politur-Paket (`politur-1`) geschlossen:**
- **Welle K – Route und Z-10-Pfade:** `/dev/styleguide/zustand` liefert jetzt
  per Redirect HTTP 200; `Z10SpielErklaerung.tsx` nutzt `/assets/icons/karten/`
  für Karten 23–27 und den Fallback; alle 10 Erklärungen mit geladenem Bild
  geprüft.
- **Welle M – Handy-Ladezeit:** 3,70 s (Dev-Baseline) → 2,93 s (Dev mit
  Vorwärmen) → **1,53 s** (Produktionsstart, WLAN 20 Mbit/s / 40 ms); Gate M
  erfüllt. Die echte WLAN-Strecke auf Hardware bleibt offen (siehe unten).
- **Sichtprüfung/Kontrast/Tastatur:** 9 Ansichten auf Kontrast, Ziele und
  TV-Schrift gemessen (0 Fehler, TV-Foto-Bildnachweis von 16 px auf 28 px
  korrigiert); Tab-Reihenfolge aufgenommen; alle Z-Screens einzeln durchgeklickt
  (26 Klicks, 0 Fehler).
- **Doku-Drift:** `public/assets/familieparty/README.md` nennt die drei Fotos
  jetzt als vorhanden und beschreibt `card-back.jpg`/`card-back-frame.svg`
  korrekt.
- **Welle J – Screenshot-Abdeckung:** 18 neue `welle-j-*`-Bilder für die 8
  Duell-Bühnen und die Foto-Bühne (TV und Pad), alle angesehen und geprüft.
- **Welle A/B/E – Live-Server-Zusatzarbeiten:** Welle-A-Styleguide unter
  `/dev/styleguide`, 20 HUD-Icons in `public/assets/icons/hud/` und
  HDRI/PMREM (`abend.hdr`) sind laut Auftrag auf dem Live-Server erledigt und
  gelten als abgeschlossen; nicht in `origin/welle-n` enthalten, in `politur-1`
  nicht angefasst. Die Token-Abweichung in `lib/familieparty/design.ts`
  (`#c8a97e`/`#f2ead9`, alte CSS-Fallbacks) war Code-Befund aus `politur-1` und
  wurde in **Politur-Runde 2** an die feste Palette angeglichen (siehe unten).

**In Politur-Runde 2 (`politur-2`) geschlossen:**
Browser-Audio (Wiedergabe/Dekodierung im Headless-Browser belegt, Welle L als
„belegt / teilweise“ markiert), Live-Auslösung Z-01 bis Z-10 in einer echten
Dev-Routen-Partie mit vier Spielern, sichtbare Taler-/Schlüssel-Ladung sowie
Handy-Bedienung von Shop und Gepäck bei 390×844 ohne Überlauf, Token-Angleichung
in `lib/familieparty/design.ts` und CSS-Fallbacks. Details im Abschnitt
„Politur-Runde 2“.

**Weiterhin offen (nicht Teil von Politur 2):**
1. **Echte fps auf TV und Handy:** nur Software-WebGL im Headless-Browser
   gemessen (Gate-N-Lauf 8,3 / 9,6 fps; Politur-Lauf 2,6 / 6,9 fps); keine
   Aussage zu echten Geräten, 60 fps TV / 30 fps Handy bleiben auf Hardware zu
   messen.
2. **Echter 4-Spieler-Live-Lauf über Raum-Codes:** im Cloud-Chat ohne Postgres
   nicht vollständig möglich (API 500); Harness-Test, Dev-Route mit vier
   Spielern und die Playwright-Läufe in Politur 2 belegen die Regeln und
   Zustands-Screens, ersetzen aber keinen Lauf mit vier getrennten Geräten bzw.
   Browser-Sitzungen über die Raum-Codes.
3. **Echte WLAN-Strecke:** Die Ladezeit ist mit 20 Mbit/s und 40 ms Latenz
   simuliert, nicht in einem realen Funknetz gemessen.
4. **Welle I/M – Handy-3D-Bild:** Das Gate-N-Handybild der Messbühne ist sehr
   dunkel (Software-WebGL-Aufnahme); am echten Handy nicht gegengeprüft.
5. **Audio an echter Hardware:** Browser-Dekodierung und -Wiedergabe sind in
   Headless-Chromium belegt; Lautsprecherausgabe und menschliches Anhören an
   echtem TV/Handy stehen weiterhin aus.
6. **Live-Deploy:** laut Auftrag kein Deploy, kein SSH; „Live-Deploy grün“ daher
   nicht geprüft.

## Politur-Paket (Branch `politur-1`)

Grundlage: `origin/welle-n` (`6bcecd2`). Kein SSH, kein Deploy; Live-Server-
Zusatzarbeiten (Welle-A-Styleguide, 20 HUD-Icons, HDRI/PMREM) nicht angefasst.

### Doku-Drift `public/assets/familieparty/README.md`

- Fototabelle: `keyart-mainmenu.jpg` (1392 × 752), `card-back.jpg`
  (880 × 1184) und `backdrop-neckar.jpg` (1392 × 752) stehen jetzt als
  „vorhanden“; der veraltete Ersatzflächen-Absatz wurde ersetzt.
- Punkt 13: `card-back.jpg` liegt vor und wird in `FamiliePartyCard` mit
  `card-back-frame.svg` verwendet; `card-back.svg` bleibt der Vektor-Rücken.
- Die Dateien liegen direkt unter `public/assets/familieparty/`:
  `keyart-mainmenu.jpg`, `card-back.jpg` und `backdrop-neckar.jpg`.

### Screenshot-Archiv Welle J

- 18 neue PNGs in `docs/screenshots/`: je eine TV-Aufnahme (1280×720) und eine
  Pad-Aufnahme (390×844) für die 8 Duell-Bühnen (`duell-tipp`,
  `schleuse-zweikampf`, `deutschhof-reizbild`, `neckarturm-turmduell`,
  `altstadt-brezelduell`, `bukowski-nachtduell`, `neckarsteg-pegelduell`,
  `wartberg-gipfelduell`) und die Foto-Bühne `altstadt-wo-war-das`.
- Aufnahme aus dem Produktions-Build (`next start`, `FP_DEV_ROUTE=1`) über die
  Dev-Route `/dev/familieparty`; TV-Bilder 1280×720, Pad-Bilder 390×844, jeweils
  `scrollWidth = clientWidth` (0 horizontaler Überlauf).
- Angesehen: alle 18 über zwei Kontaktbögen (3×3 TV, 9×1 Pad) und das Foto-TV-
  Bild einzeln; die 8 Duell-TV-Bilder zeigen Aufgabe, Fortschritt und
  Bühnenmotiv, die Pad-Bilder das Wettfenster „Wette auf“, das Foto-TV-Bild
  Frage, Foto, Bildnachweis und Antwortraster. Emoji-Kästchen (Ton/Bewegung/
  Würfeln) sind die bekannte Headless-Schrift-Eigenschaft.

### Kontrast, Ziele, Fokus und Tastatur

Methode: Headless-Chromium gegen den Produktionsstart auf Port 3016
(`FP_DEV_ROUTE=1`), Ansichten 1280×720 und 390×844; WCAG-Relativluminanz,
Textgrenze 4,5:1 (groß ab 24 px bzw. 18,66 px fett: 3:1). Hintergründe werden
aus der Schichtkette bestimmt; Gradienten werden über alle Farbstopps geprüft
(Minimum entscheidet). Fokusrahmen wird gegen die angrenzende Fläche hinter dem
Rahmen (außerhalb des Elements) gemessen. Ziele geprüft: beide Maße ≥ 44 px.

| Ansicht | Textknoten | Kontrastfehler | min. Kontrast | TV-Text < 28 px | Ziele < 44 px | Fokusstationen | min. Fokusrahmen | Seitenfehler |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `/dev/styleguide` TV | 141 | 0 | 5,54:1 (`#9aa3ad` auf `rgb(49,43,21)`, 28 px) | – | 0 von 32 | 33 inkl. Body | 7,56:1 (`Neu laden`) | 0 |
| `/dev/styleguide` Handy | 141 | 0 | 5,54:1 | – | 0 von 32 | 33 inkl. Body | 7,56:1 | 0 |
| `/dev/styleguide/zustand` TV (Redirect → 200) | 141 | 0 | 5,54:1 | – | 0 von 32 | 33 inkl. Body | 7,56:1 | 0 |
| `/dev/styleguide/zustand` Handy (Redirect → 200) | 141 | 0 | 5,54:1 | – | 0 von 32 | 33 inkl. Body | 7,56:1 | 0 |
| FamilieParty TV Zug | 42 | 0 | 5,65:1 (`#9aa3ad` auf `rgb(45,41,36)`, 28 px) | 0 von 42 | 0 von 3 | 5 inkl. Body | 9,71:1 | 0 |
| FamilieParty Handy Zug | 57 | 0 | 6,61:1 (Messing auf `rgb(29,34,41)`, 18 px) | – | 0 von 13 | 7 inkl. Body | 7,68:1 (`Gepäck 0/3`) | 0 |
| FamilieParty TV Duell-Bühne | 52 | 0 | 5,45:1 (`#9aa3ad` auf `rgb(45,41,36)`, 28 px) | 0 von 52 | 0 von 1 | 3 inkl. Body | 9,71:1 | 0 |
| FamilieParty Handy Duell-Bühne | 15 | 0 | 5,60:1 (16 px) | – | 0 von 4 | 5 inkl. Body | 7,41:1 (`Ada · 2,0 Bo`) | 0 |
| FamilieParty TV Foto-Bühne | 62 | 0 | 5,45:1 (`#9aa3ad` auf `rgb(45,41,36)`, 28 px) | 0 von 62 | 0 von 1 | 3 inkl. Body | 9,71:1 | 0 |

- **Befund und Korrektur:** Auf der TV-Foto-Bühne war der Bildnachweis
  (`.fp-game--foto .fp-game__photo figcaption`) mit 16 px der einzige TV-Text
  unter 28 px. In `app/familieparty.css` auf 28 px angehoben; neu gemessen:
  0 Texte unter 28 px, weiterhin 0 Überlauf (1280×720, Dokument 1280×720) und
  0 Kontrastfehler. Das TV-Foto-Bild wurde neu aufgenommen.
- **Fokusrahmen:** 3 px Messing (`#c9a227`; TV-Bühne `rgb(240,169,74)`),
  überall sichtbar; kleinster Wert 7,41:1 auf der Handy-Duell-Bühne. Aktive
  Messing-Schaltflächen (z. B. „Runde 3“) haben den Rahmen außerhalb der Fläche
  auf der Kartenfläche und erreichen 7,56:1.
- **Tab-Reihenfolge `/dev/styleguide` (identisch auf `/dev/styleguide/zustand`,
  TV und Handy):** Die Z-02-Vorschau setzt beim Laden den Fokus auf „Weiter als
  Gast“. Vom Dokumentanfang aus lautet die vollständige Reihe: `HausBoard`-Link
  → Z-01 „Neu laden“ → Z-02 „Erneut trennen“ → „Weiter als Gast“ → „Erneut
  versuchen“ → Z-03 „Runde 3“ → „Letzte Runde“ → Z-04 Select → „Neu einblenden“
  → Z-05 „Duell starten“ → Z-06 „Theke neu aufbauen“ → 5× „Kaufen“ → Z-07
  „Golden“ → „Haus“ → „Rostig“ → Z-08 „Siegerehrung neu“ → Z-09 „Neu prüfen“
  → Z-10 „Erklärung abspielen“ → 10 Spielschaltflächen (Schleusenwärter,
  Glockentakt, Basstakt, Blitzduell, Blindstopp, Spurfolge, Gleichklang,
  Halteband, Signalwechsel, Saatkorb) → Body. 31 Bedienelemente, kein
  Tastaturkäfig.
- **Z-Screens einzeln geklickt:** 26 Klicks über Z-01 bis Z-10 (alle sichtbaren
  Schaltflächen, die Z-04-Auswahl mit allen 3 Optionen, Z-10 mit „Erklärung
  abspielen“ und allen 10 Spielen): 0 Seitenfehler, 0 fehlgeschlagene Requests,
  0 defekte Bilder. In Z-10 laden: „Erklärung abspielen“ und Schleusenwärter →
  `uebung-schleusenwaerter.svg` (750 px), Glockentakt → `uebung-glockentakt.svg`,
  Basstakt → `uebung-basstakt.svg`, Blitzduell → `uebung-blitzduell.svg`,
  Blindstopp → `uebung-blindstopp.svg`, Spurfolge → `/assets/icons/karten/karte-23.svg`,
  Gleichklang → `karte-24.svg`, Halteband → `karte-25.svg`, Signalwechsel →
  `karte-26.svg`, Saatkorb → `karte-27.svg` (je 128 px, alle `naturalWidth > 0`).
  Die 10 Z-Karten selbst: 0 defekte Bilder.

### Handy-Ladezeit (Gate M)

- **Ursache:** Die Messbühne `/dev/brett` zeigte `BrettScene` unter Suspense,
  ohne die Kern-Assets und Figuren vorher anzustoßen. Die Ladevorgänge liefen
  dadurch nacheinander über die Suspense-Grenzen, statt parallel wie in
  `BrettLive`.
- **Änderung:** In `app/dev/brett/BrettBuehne.tsx` stößt ein `useEffect` wie in
  `BrettLive` `brettVorwaermen(profile)` und `figurenVorwaermen(profile)` an.
  Keine Änderung an Aussehen, Profil, RenderScale oder Asset-Menge.
- **Messung (dieselbe Messbühne, 20 Mbit/s, 40 ms, Headless-Chromium):**
  Dev-Baseline 3,70 s (Handy) / 4,31 s (TV) → Dev mit Vorwärmen 2,93 s (Handy)
  / 2,77 s (TV) → **Produktionsstart (`next start`): 1,53 s (Handy) / 2,07 s
  (TV)**.
- **Gate-M-Produktionslauf:** Dreiecke 62.559 (TV) / 56.555 (Handy), Draw Calls
  42 / 39, Ladegewicht 9,41 / 0,93 MB (inkl. Draco), LOD-Dateien 0 / 30, CLS
  0 / 0, Handy-Ladezeit 1,53 s (Grenze 3,00 s) – alle Kriterien „ja“.
- Offen bleibt die echte WLAN-Strecke und die echte Bildrate auf Hardware.

### Dateien im Politur-Paket

- `public/assets/familieparty/README.md` – Foto-Tabelle, Ersatztext und Punkt 13.
- `components/familieparty/zustand/Z10SpielErklaerung.tsx` – Kartenpfade 23–27
  und Fallback auf `/assets/icons/karten/`.
- `app/dev/styleguide/zustand/page.tsx` – Redirect auf `/dev/styleguide`.
- `app/dev/brett/BrettBuehne.tsx` – Vorwärmen von Kern-Assets und Figuren.
- `app/familieparty.css` – TV-Bildnachweis der Foto-Bühne 28 px.
- `docs/screenshots/welle-j-*-{tv-1280,pad-390}.png` – 18 neue Screenshots.
- `docs/familieparty/ABNAHME-WELLE-N.md` – dieser Bericht.

## Politur-Runde 2 (Branch `politur-2`)

Basis: `origin/politur-1`. Kein SSH, kein Deploy, nichts am Server angefasst.
Farben unverändert: `#0b0d10`, Messing `#c9a227`, warmes Licht `#f2efe9`,
Sekundärgrau `#9aa3ad`. Alle Zahlen unten stammen aus echten Läufen gegen den
Produktionsstart (`next start`, Port 3017, `FP_DEV_ROUTE=1`, Dummy-`DATABASE_URL`)
mit Headless-Chromium (Playwright) am 18.12.2026.

### 1. Browser-Audio (belegt / teilweise)

Skript: `scripts/audio-browser-beleg.mjs`, Messdaten: `audio-beleg.json`.

- **Dateien:** 22 Clips × 2 Formate = **44 Dateien** (22 OGG, 22 MP3) unter
  `public/assets/familieparty/audio/`.
- **WebAudio `decodeAudioData`:** **44/44 ok**, 0 Decode-Fehler; längste
  Dekodierung 323 ms.
- **HTMLAudioElement:** **44/44 abgespielt** (`currentTime` stieg, `ended` bzw.
  Ende erreicht); erste Wiedergabe-Latenz 333–1795 ms, Median 1052 ms.
- **Dauer gegen `messung.json`:** maximale Abweichung **0,05 s** (Dekodierung und
  HTMLAudioElement). Die MP3-Containerdauern in `messung.json` liegen wegen
  Encoder-Padding 0,027–0,050 s über der tatsächlich dekodierten/abgespielten
  Dauer; OGG stimmt auf ≤ 0,001 s. Die Prüfung ist mit `bestanden: true`
  abgeschlossen.
- **Matrix:** A-01 bis A-12 vollständig (`vollstaendig: true`).
- **Synthese-Fallback ohne Dateien:** Audio-Route liefert 404 für
  `/assets/familieparty/audio/**`; alle **12 Klänge** (Würfel, Schritt, Taler,
  Schlüssel, Ereigniskarte, Aussetzen, Zoll, Duell, Schleuse, Shop, Gabelung,
  Handkarte) erzeugen Pegel (maxRms 0,00949–0,01654), 0 Seitenfehler.
- **Klangtest mit Dateien:** alle 12 Klänge `running`, maxRms 0,01913–0,09476.
- **Einordnung:** Browser-Wiedergabe, Dekodierung, Dauer, Matrix und Fallback
  sind **belegt**; die eigentliche Lautsprecherausgabe und das Anhören an echter
  Hardware bleiben **offen** (deshalb Welle L „belegt / teilweise“).

### 2. Live-Auslösung Z-01 bis Z-10

Skript: `scripts/politur2-live-beleg.mjs`, Messdaten: `live-beleg.json`,
Screenshots: `screenshots/politur-2/` (15 PNGs). Dev-Route mit vier Spielern
(Ada, Bo, Cy, Di; Raum 665309), TV 1280×720, Pad 390×844.

| Screen | Auslöser (echtes Ereignis) | Sichtbar nach | `data-screen` / Beleg |
| --- | --- | ---: | --- |
| Z-01 Laden | `/familieparty/spiel/sofort`, Klick auf ein Spiel, Antwort von `/api/familieparty/sofort` um 700 ms verzögert | 886 ms inkl. Klick/Verzögerung | `[data-screen="Z-01"]`, aria „Sofortspiel: Der Raum wird geöffnet.“, `z-01-laden-tv.png` |
| Z-02 Verbindung | `context.setOffline(true)` in laufender TV-Partie (echtes Offline-Ereignis) | 524 ms | `[data-screen="Z-02"]`, „Die Verbindung ist weg“ mit 12 s, `z-02-verbindung-tv.png` |
| Z-03 Rundenstart | frischer 4-Spieler-Raum `?spieler=4&neu=1&only=tv`, Runde 1/7 | 425 ms | `[data-screen="Z-03"]`, aria „Runde 1 von 7, Neckarsulm Mitte“, `z-03-rundenstart-tv.png` |
| Z-04 Zugankündigung | `?a=runde` (Runde 2) und echter Wurf `?a=roll` | 855 ms | `[data-screen="Z-04"]`, aria „Ada ist dran: 3 Felder vorwärts“, `z-04-zugankuendigung-tv.png` |
| Z-05 Duell | `?a=duell`, Live-Duell Ada gegen Bo | 391 ms | `[data-screen="Z-05"]`, aria „Duell: Ada gegen Bo“, `z-05-duell-tv.png` |
| Z-06 Shop | Pad 390×844, Shop-Drawer geöffnet (gleicher Raum) | 453 ms | `[data-screen="Z-06"]`, aria „Shop-Theke mit fünf Auslagen“, 390 px breit, `pad-390x844-shop.png`. Am 1280×720-TV ist `.fp-shop` per CSS ausgeblendet („Kaufen am Handy“), im DOM aber vorhanden. |
| Z-07 Schlüssel | `?a=feld-schluessel`, Wurf 1 auf Schlüsselfeld | 391 ms | `[data-screen="Z-07"]`, aria „Goldener Schlüssel: 1 Schlüssel gefunden“, `z-07-schluessel-tv.png` |
| Z-08 Podest | `?a=ergebnis`, Siegerehrung 4 Plätze | 80 ms | `[data-screen="Z-08"]`, aria „Sieger-Podest mit vier Plätzen“, `z-08-podest-tv.png` |
| Z-09 Silhouette | WebGL in der Seite deaktiviert (`getContext` liefert für WebGL `null`), frischer 4-Spieler-Raum | 9 ms | `[data-screen="Z-09"]`, aria „Ersatzbilder: Figur, Würfel, Taler“, `z-09-silhouette-tv.png` |
| Z-10 Spiel-Erklärung | `?a=minigame&spiel=glockentakt`, Wetten 5 s ablaufen lassen, Countdown laden | 135 ms | `[data-screen="Z-10"]`, aria „So geht Glocken-Takt: …“, `z-10-spielerklaerung-tv.png` |

- **Fehler:** **0 Seitenfehler** (`pageerror`). 2 erwartete HTTP-500 der
  Hintergrund-APIs `/api/spiele/665309/events|state?view=tv`, weil im Cloud-Chat
  keine Postgres läuft. Konsole: 16× `THREE.BufferGeometryUtils:
  .mergeGeometries() ...` (bestehende 3D-Brett-Warnung) und 1×
  `navigator.vibrate`-Hinweis am Pad; keine unbehandelten Ausnahmen.
- **Z-01-Hinweis:** Die Dev-Route liefert den Startzustand synchron und zeigt
  Z-01 daher nicht; Z-01 wurde deshalb über die echte Sofort-Route mit
  verzögerter Serverantwort ausgelöst.
- **Screenshot-Hinweis:** `z-06-shop-tv.png` existiert nicht, weil Z-06 am
  720p-TV ausgeblendet ist; der sichtbare Beleg ist `pad-390x844-shop.png`.
  Weitere Motive: `tv-live-4spieler.png`.

### 3. Taler-/Schlüssel-Ladung und Handy-Bedienung (390×844)

- **Neu:** `components/familieparty/zustand/WertLadung.tsx` mit `WertLadung`
  und `useWertLadung` (Welle-K-Stil, `data-zustand="taler-ladung"` bzw.
  `"schluessel-ladung"`, `data-delta`). TV-Leiste (Summe aller Taler/Schlüssel)
  und Pad (eigene Taler/Schlüssel) nutzen den Hook; am TV erscheint bei
  Schlüsselfund zusätzlich `Schlüssel +1` über dem Z-07-Overlay.
- **Taler-Ladung am Pad (Raum 016626, 390×844):** Fahrkarte gekauft, Taler
  **20 → 15**; `Taler −5` (`data-delta="-5"`) sichtbar nach **81 ms**, Dauer
  **747 ms**, Fläche **136×58 px**, Schrift **18 px**; Screenshot
  `pad-390x844-taler-ladung.png`.
- **Schlüssel-Ladung am TV:** `Schlüssel +1` (`data-delta="1"`), **267×84 px**,
  sichtbar über Z-07 (`z-07-schluessel-tv.png`).
- **Gepäck:** Zusammenfassung „Gepäck 0/3“ → nach Kauf **„Gepäck 1/3“**,
  Drawer automatisch offen, „Fahrkarte“ sichtbar; „Einsetzen“ geklickt →
  **„Gepäck 0/3“**, Taler bleiben 15; Screenshots `pad-390x844-nach-kauf.png`,
  `pad-390x844-nach-gepaeck.png`.
- **Kein Überlauf:** `scrollWidth = clientWidth = innerWidth = 390` vor dem
  Öffnen, mit offenem Shop, nach dem Kauf und nach dem Einsetzen
  (`überlauf: false` in allen vier Messpunkten); Shop- und Gepäck-Drawer
  bedienbar.
- **Dev-Route:** `?a=shop` (Ada am Shopfeld, 20 Taler), `devKaufAction` und
  `devItemAction`; `buyAction`/`useItemAction` werden durch
  `PadLive` → `FamiliePartyPad` → `FamiliePartyShop`/`Z06ShopTheke` gereicht.

### 4. Token-Angleichung (Punkt 4)

- `lib/familieparty/design.ts`: `brass` von `#c8a97e` auf **`#c9a227`**,
  `cream` von `#f2ead9` auf **`#f2efe9`**.
- `app/familieparty.css`: `#c8a97e` → `#c9a227`; alte Fallbacks `--fp-ink
  #f8f4ea` → `#f2efe9`, `--fp-night #101a24` → `#0b0d10`, `--fp-gold #f3c969` →
  `#c9a227`.
- **64 Dateien** unter `public/assets/familieparty/` angeglichen (62 SVGs,
  `manifest.json`, `uebersicht.html`) sowie `scripts/handkarten-assets.mjs`
  (10 Zeilen). Keine Altfarben mehr im relevanten Bereich; Asset-Check, Tests,
  Typen und Build grün. Layout und Komponentenstruktur blieben unverändert.

### 5. Beim Live-Lauf gefundene und behobene Darstellungsfehler

- **Z-07-Schlüsselbühne:** Das Canvas in der Aspect-Ratio-Zelle wuchs in
  Chromium auf 333×52704 px (später 1178 px) und schob Schlüssel und Text aus
  dem Bild. Die Bühne hat jetzt eine feste quadratische Höhe; Canvas/SVG liegen
  absolut darin. Schlüssel, Text und `Schlüssel +1` sind bei 1280×720 sichtbar.
- **Z-02-Symbol bei Offline:** Das SVG wurde erst beim Offline-Schirm geladen und
  kam wegen `Cache-Control: max-age=0` ohne Netz nicht an (kaputtes Bildsymbol).
  `Z02Verbindung.tsx` rendert dasselbe SVG jetzt inline.
- **Duell am 720p-TV:** `.fp-duel--live` schnitt oben 25 px ab
  (`scrollHeight` 783 > 720 bei zentriertem Flex-Inhalt). `justify-content: safe
  center` hält den Inhalt sichtbar.
- **Pad-Ladung:** `.fp-pad__ladungen` liegt fixiert oben rechts (z-index 60), damit
  die Ladung auch bei gescrolltem Shop sichtbar bleibt; die TV-Leiste liegt mit
  z-index 95 über dem Z-07-Overlay.

### 6. Pflichtprüfungen nach Politur 2

| Prüfung | Ergebnis |
| --- | --- |
| `node scripts/asset-check.mjs` | **Exit 0**, „Alle Prüfungen bestanden.“ |
| `npx tsc --noEmit` | **Exit 0**, 0 Fehler |
| `npx vitest run` | **Exit 0**, 220 Testdateien, **1517 Tests grün**, 0 rot |
| `DATABASE_URL="postgresql://dummy:dummy@127.0.0.1:5432/dummy" npm run build` | **Exit 0**, „Compiled successfully“, 26/26 statische Seiten |
| `node scripts/audio-browser-beleg.mjs` | **Exit 0**, 44/44 Dateien + Fallback (siehe oben) |
| `node scripts/politur2-live-beleg.mjs --base http://127.0.0.1:3017` | **Exit 0**, Z-01..Z-10 vollständig, 0 Seitenfehler, Handy ohne Überlauf |

### 7. Geänderte/neue Dateien in Politur 2

- `lib/familieparty/design.ts` – Palette-Token angeglichen.
- `app/familieparty.css` – Farb-Fallbacks, Wertladung-Leisten, `safe center`
  fürs Live-Duell.
- `components/familieparty/zustand/WertLadung.tsx` (neu),
  `components/familieparty/zustand/zustand.module.css` – sichtbare Taler-/
  Schlüssel-Ladung, Z-07-Bühnenfix.
- `components/familieparty/FamiliePartyTv.tsx` – Wertladung in PlayerBar und
  Schlüssel-Ladung über Z-07.
- `components/familieparty/FamiliePartyPad.tsx` – Wertladung, `buyAction`/
  `useItemAction` durchgereicht.
- `components/familieparty/FamiliePartyShop.tsx`,
  `components/familieparty/zustand/Z06ShopTheke.tsx` – optionale `buyAction`.
- `components/familieparty/zustand/Z02Verbindung.tsx` – Offline-Symbol inline.
- `app/dev/familieparty/page.tsx`, `app/dev/familieparty/PadLive.tsx` –
  `?a=shop`, `devKaufAction`, `devItemAction`.
- `public/assets/familieparty/**` (62 SVGs, `manifest.json`,
  `uebersicht.html`), `scripts/handkarten-assets.mjs` – Palettenangleichung.
- `scripts/audio-browser-beleg.mjs`, `audio-beleg.json` (neu) – Audio-Beleg.
- `scripts/politur2-live-beleg.mjs`, `live-beleg.json` (neu) – Live-Beleg.
- `screenshots/politur-2/*.png` (neu, 15 Dateien) – Belegbilder.
- `docs/familieparty/ABNAHME-WELLE-N.md` – dieser Bericht.

## Geänderte/neue Dateien in Welle N

- `docs/familieparty/ABNAHME-WELLE-N.md` – dieser Bericht.
- `lib/familieparty/abnahme-welle-n.test.ts` – 4-Spieler-Abnahmetest.
- `screenshots/welle-n/*` – 10 neue Screenshots (Styleguide, Brett-Messbühne,
  Dev-Route mit 4 Spielern).
