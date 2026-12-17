# FamilieParty · Abnahme Welle N (Gate N)

Stand: 17. Dezember 2026 · Branch `welle-n` auf Basis `origin/welle-m` (`6f2dc15`).
Auftrag: Endprüfung und Abnahme des FamilieParty-Assetplans, Wellen A bis N.
Kein SSH, kein Deploy. Farben laut Vorgabe: `#0b0d10`, Messing `#c9a227`,
warmes Licht `#f2efe9`, Sekundärgrau `#9aa3ad`.

## Prüfergebnisse (tatsächliche Läufe)

| Prüfung | Befehl | Ergebnis |
| --- | --- | --- |
| Asset-Prüfung | `node scripts/asset-check.mjs` | Exit 0. 42 volle GLBs, 42 LOD-Dateien; Welle-F/G/H/I/J/K/L-Prüfungen bestanden; Gate M: TV 8,75 MB (26 Kern-GLBs), Handy 0,54 MB (LOD), alle Texturen ≤ 256 px; Welle L: 22 Clips, 44 Dateien (OGG + MP3), je ≤ 50 KB, Matrix A-01 bis A-12. |
| Typen | `npx tsc --noEmit` | Exit 0, 0 Fehler (nach Korrektur der Typen im neuen Abnahmetest). |
| Tests | `npx vitest run` | Exit 0, **220 Testdateien, 1517 Tests grün** (inkl. neuem `lib/familieparty/abnahme-welle-n.test.ts`). |
| Build | `DATABASE_URL="postgresql://dummy:dummy@127.0.0.1:5432/dummy" npm run build` | Exit 0, „Compiled successfully“, 0 Fehler. |
| Messbühne (Wiederholung) | `node scripts/brett-messung.mjs --base http://127.0.0.1:3005` | Exit 1: eine Gate-M-Prüfung nicht erfüllt (Handy-Ladezeit 3,40 s > 3,00 s; Details bei Welle M). |
| Styleguide | Playwright-Chromium (Headless, `--no-sandbox`, 1280×720 und 390×844) auf `/dev/styleguide` | HTTP 200, 10 Karten Z-01 bis Z-10, keine Seitenfehler, keine fehlgeschlagenen Request beim Laden, kein horizontaler Überlauf (scrollWidth 1280/1280 bzw. 390/390). |
| Zustands-Styleguide-Route | `/dev/styleguide/zustand` | **HTTP 404** – diese Route existiert im Repo nicht. Alle Z-Screens liegen auf `/dev/styleguide`. |
| 4-Spieler-Lauf (Harness) | `npx vitest run lib/familieparty/abnahme-welle-n.test.ts` | Exit 0, 1 Test grün: fünf Runden mit Ada, Bo, Cy, Di bis zum Podest (Details unten). |
| Browser-Dev-Route 4 Spieler | `/dev/familieparty?spieler=4&neu=1&only=tv` und `?only=pad&me=p:ada` | Start mit 4 Personen (Ada, Bo, Cy, Di, je 10 Taler), Runde 1 von 7, Wurf ausgelöst, Ergebnis-Tafel mit 4 Plätzen; Pad 390×844 ohne Überlauf. Die Hintergrund-APIs `/api/spiele/.../state|events` liefern erwartungsgemäß HTTP 500, weil im Cloud-Chat keine Postgres läuft. |

## Wellen A bis N: Soll, Ist, Urteil, Beleg

| Welle | Soll-Kriterium | Gemessenes Ist | Urteil | Beleg |
| --- | --- | --- | --- | --- |
| A | Tokens, Styleguide, `asset-check` | Design-Quelle `lib/familieparty/design.ts` (Palette, Strichstärken, Karten, Shop, Viertel) und `scripts/asset-check.mjs` (Exit 0) sind da. Aber: Ein eigener Welle-A-Styleguide für Tokens/Zustände/Icons/Karten existiert nicht; `/dev/styleguide` ist der Welle-K-Styleguide. Die Palette in `design.ts` nutzt `brass #c8a97e` und `cream #f2ead9` statt der Vorgabefarben `#c9a227` / `#f2efe9`. In `app/familieparty.css` stehen alte Fallbacks (`--fp-ink #f8f4ea`, `--fp-night #101a24`, `--fp-gold #f3c969`). | **teilweise** | `lib/familieparty/design.ts`, `lib/familieparty/assets.test.ts`, `scripts/asset-check.mjs`, `app/dev/styleguide/page.tsx`, `screenshots/welle-n/styleguide-tv-1280x720.png`, `screenshots/welle-n/styleguide-phone-390x844.png` |
| B | 20 HUD-Icons live | Kein Satz von 20 HUD-Icons und kein HUD-Icon-Ordner im Repo gefunden (Suche nach `hud`-Icons, `HUD_ICON`, `/assets/...hud...` ohne Treffer). Vorhanden sind andere Sätze: 10 Brett-Icons (`public/assets/icons/brett`), 6 Bereich-Icons, 30 Karten-Symbole, 9 Shop-Icons, 4 Währungs-Icons, 12 Handkarten-Icons, 10 Zustands-SVGs. Die HUD-Leiste nutzt Text/CSS, keine 20 eigenen Icons. `asset-check.mjs` prüft kein Gate B. | **offen** | keine Datei nachweisbar; `components/familieparty/FamiliePartyTv.tsx` (1 eigenes `<svg>`), `app/familieparty.css` (`.fp-hud*`) |
| C | 30 Karten-Symbole | 30 SVG-Dateien `karte-01.svg` bis `karte-30.svg` in `public/assets/icons/karten/`; genutzt von `lib/familieparty/feld-symbole.ts` und den Duell-Bühnen (Karten 23–30). Zusätzlich 30 Handkarten-SVGs in `public/assets/familieparty/cards/`. | **erfüllt** | `public/assets/icons/karten/karte-01..30.svg`, `lib/familieparty/feld-symbole.test.ts`, `lib/familieparty/minigames/welle-j-buehnen.test.ts`, `scripts/asset-check.mjs` (Welle J) |
| D | Shop-Items + Zustände | 9 Shop-Icons (`public/assets/familieparty/shop/*.svg`) + 4 Währungs-Icons (`currency/*.svg`), Shop-Komponente `FamiliePartyShop.tsx` mit `Z06ShopTheke`, Asset-Test grün. Hinweis: Der ältere Gesamtplan nennt 10 Items; `public/assets/familieparty/README.md` begründet die 9 Items aus `items.ts`. | **erfüllt** | `public/assets/familieparty/shop/`, `components/familieparty/FamiliePartyShop.tsx`, `components/familieparty/zustand/Z06ShopTheke.tsx`, `lib/familieparty/assets.test.ts` |
| E | HDRI/PMREM/PBR | PBR ist in allen GLBs vorhanden (Metall/Rauheit als Faktor oder Textur; `asset-check.mjs` Exit 0). Aber: Keine `.hdr`/`.exr`-Datei im Repo, kein `PMREMGenerator`, `RoomEnvironment`, `RGBELoader`/`HDRLoader` und kein `scene.environment` in `components/familieparty/brett3d/` oder `lib/familieparty/`. Beleuchtung läuft ohne HDRI/PMREM. | **teilweise** | `scripts/asset-check.mjs` (PBR-Prüfung), `grep` über `components lib app scripts` (0 Treffer für PMREM/HDRI/RGBELoader), `components/familieparty/brett3d/BrettScene.tsx` |
| F | Gelände-GLBs | 7 Pflicht-GLBs mit LOD und Generator: `fluss`, `ufer`, `weg`, `bruecke-neckarsteg`, `bruecke-wartberg`, `schild-neckarsteg`, `schild-wartberg`; Asset-Check bestanden; Szene lädt sie (30 GLBs in der Messung). | **erfüllt** | `public/assets/familieparty3d/*.glb` + `*-lod.glb` + `*-generator.html`, `scripts/asset-check.mjs` (GATE_F), `lib/familieparty/brett-assets.ts` |
| G | 8 Sockel + Instancing | `sockel-01` bis `sockel-08` je als GLB, LOD und Generator; Asset-Check bestanden; Sockel werden im 3D-Brett als InstancedMesh geführt (Draw-Call-Reduktion in Welle M). | **erfüllt** | `public/assets/familieparty3d/sockel-0{1..8}*.glb`, `scripts/asset-check.mjs` (GATE_G), `components/familieparty/brett3d/BrettScene.tsx`, `lib/familieparty/brett-budget.test.ts`, `docs/familieparty/WELLE-M-MESSBERICHT.md` |
| H | 4 Figuren mit Animation | `figur-01` bis `figur-04` je als GLB und LOD; jede Datei hat Skelett (`skins`) und Animationen `Idle` und `Walk`; Generator-Seiten vorhanden; Asset-Check bestanden; Fokus-Spot im Brett. | **erfüllt** | `public/assets/familieparty3d/figur-0{1..4}*.glb`, `scripts/asset-check.mjs` (GATE_H), `components/familieparty/brett3d/figuren-load.ts`, `screenshots/welle-n/brett/tv-1280x720.png` |
| I | 10 Kulissen | `kulisse-01` bis `kulisse-10` je GLB und LOD, je 1 Mesh, 1 Material, ≤ 1000 Dreiecke, nicht unter y = 0; 18 Platzierungen in 10 Typen; Asset-Check bestanden; Viertel-Ansicht als Screenshot vorhanden. | **erfüllt** | `public/assets/familieparty3d/kulisse-{01..10}*.glb`, `lib/familieparty/brett-layout.ts`, `scripts/asset-check.mjs` (GATE_I), `screenshots/welle-i/viertel-1280x720.png`, `screenshots/welle-i/viertel-390x844.png` |
| J | Foto-Bühne + 8 Bühnen | `components/familieparty/PhotoFrame.tsx` vorhanden; 8 eigene Motive `karte-23.svg` bis `karte-30.svg`; 4 belegte Ortsfotos in `data/familieparty/orts_fotos.json` mit Quellen; Tests für Foto-Bühne und 8 Duell-Bühnen grün; Screenshots `welle-j-*` vorhanden (5 Bilder: TV-Aufgabe/-Ergebnis und Pad-Aufgabe/-Ergebnis für „Wo war das?“, plus Brezelduell TV). | **erfüllt** | `components/familieparty/PhotoFrame.tsx`, `public/assets/icons/karten/karte-23..30.svg`, `data/familieparty/orts_fotos.json`, `lib/familieparty/minigames/welle-j-buehnen.test.ts`, `docs/screenshots/welle-j-*.png` |
| K | Z-01 bis Z-10 | 10 Komponenten `Z01Laden` … `Z10SpielErklaerung`, 10 eigene SVGs unter `public/assets/familieparty/zustand/`; `/dev/styleguide` zeigt alle 10 Karten (Z-01 bis Z-10), Legendfarben exakt `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`, kein Überlauf bei 1280×720 und 390×844, 19 Bilder geladen, 0 Seitenfehler, 0 fehlgeschlagene Requests. Abweichungen: `/dev/styleguide/zustand` liefert 404 (Route fehlt); `Z10SpielErklaerung.tsx` verweist für `karte-23.svg` bis `karte-27.svg` und den Fallback auf `/assets/familieparty/icons/karten/...` – diesen Ordner gibt es nicht (richtig wäre `/assets/icons/karten/...`), dadurch fehlen die Bilder in der Live-Erklärung. `Z-10` erscheint im Styleguide erst nach Klick auf „Erklärung abspielen“ und wurde nicht mit Bild geprüft. Farben außerhalb der Palette kommen aus eingebetteten Figuren-/Avatar-Illustrationen (z. B. `#dbae87`, `#3f6ea8`), nicht aus den 10 Zustands-SVGs. | **teilweise** | `components/familieparty/zustand/Z01..Z10*.tsx`, `app/dev/styleguide/page.tsx`, `lib/familieparty/welle-k.test.ts`, `scripts/asset-check.mjs` (Gate K), `screenshots/welle-n/styleguide-tv-1280x720*.png`, `screenshots/welle-n/styleguide-phone-390x844*.png` |
| L | 12+ Audio-Clips CC0/CC-BY mit Credits | 22 Clips, 44 Dateien (OGG + MP3), je ≤ 50 KB, Matrix A-01 bis A-12 vollständig, Lautheits-/Dauerwerte in `messung.json`, Quellen und CC0-/CC-BY-Nachweise in `AUDIO_CREDITS.md`; Asset-Check bestanden; `audio-matrix.test.ts` grün. Nicht angehört (siehe offene Punkte). | **erfüllt** | `public/assets/familieparty/audio/`, `AUDIO_CREDITS.md`, `lib/familieparty/audio-matrix.ts`, `lib/familieparty/audio-matrix.test.ts`, `scripts/asset-check.mjs` (Gate L) |
| M | Messbericht: TV < 140k Dreiecke, Handy < 80k, < 60 Draw Calls, Ladezeit | Ursprünglicher Bericht `WELLE-M-MESSBERICHT.md`: TV 62.559 Dreiecke / 42 Draw Calls, Handy 56.555 / 39, Ladegewicht TV 9,41 MB, Handy 0,93 MB, Ladezeit TV 3,47 s, Handy 2,12 s, CLS 0/0. Wiederholung in Gate N (Dev-Server 3005, Headless-Chromium SwiftShader): Dreiecke 62.559 / 56.555, Draw Calls 42 / 39, Ladegewicht 9,41 / 0,93 MB, CLS 0/0, TV-Ladezeit 2,47 s, **Handy-Ladezeit 3,40 s** (zweiter Lauf; erster Lauf 3,46 s) – damit über der im Bericht gesetzten 3,00-s-Grenze. Dreiecke, Draw Calls und Gewicht eingehalten. fps 8,3 / 9,6 nur Software-WebGL, keine echte Hardware. | **teilweise** | `docs/familieparty/WELLE-M-MESSBERICHT.md`, `scripts/brett-messung.mjs`, `screenshots/welle-n/brett/tv-1280x720.png`, `screenshots/welle-n/brett/phone-390x844.png` |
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
- Abweichung: `Z10SpielErklaerung.tsx` nutzt sechs nicht vorhandene Pfade unter
  `/assets/familieparty/icons/karten/` (Karten 23–27 + Fallback). Die Dateien
  liegen unter `/assets/icons/karten/`. Im Styleguide fällt das erst beim
  Abspielen der Erklärung auf.

**`/dev/styleguide/zustand`**
- HTTP 404. Eine eigene Route für die Zustands-Screens existiert nicht; die
  zehn Screens sind Teil von `/dev/styleguide`. Entweder Route ergänzen oder die
  Aufgabe/Doku auf `/dev/styleguide` korrigieren.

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
- `docs/screenshots/welle-j-*.png` (5):
  `welle-j-brezelduell-tv-1280.png`,
  `welle-j-wo-war-das-pad-result-390.png`,
  `welle-j-wo-war-das-pad-task-390.png`,
  `welle-j-wo-war-das-tv-result-1280.png`,
  `welle-j-wo-war-das-tv-task-1280.png`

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

## Offene Punkte (gesammelt aus den Wellen)

1. **Echte fps auf TV und Handy:** nur Software-WebGL im Headless-Browser
   gemessen (Gate-N-Lauf 8,3 fps TV / 9,6 fps Handy); keine Aussage zu echten
   Geräten, 60 fps TV / 30 fps Handy bleiben auf Hardware zu messen.
2. **Browser-Audio nicht angehört:** 44 Audiodateien sind geprüft (Header,
   Größe, Dauer, Lautheit, Credits), aber niemand hat sie im Browser abgespielt
   oder angehört; Fallback auf Synthese ebenfalls nicht gehört.
3. **Live-Auslösung der Screens in echter Partie:** Z-01 bis Z-10 sind im
   Styleguide sichtbar; für jede Live-Auslösung (z. B. Z-04 Zug-Ankündigung,
   Z-06 Shop-Theke, Z-07 Schlüssel, Z-08 Podest, Z-10 Erklärung) in einer echten
   Partie fehlt in dieser Runde ein Beleg.
4. **Taler-/Schlüssel-Ladung:** Taler- und Schlüsselbuchungen sind im Harness
   und in Tests belegt, aber nicht als sichtbarer Ladezustand/Animation in einer
   echten Sitzung geprüft; ebenso keine echte Handy-Bedienung von Shop und
   Gepäck.
5. **Welle B – 20 HUD-Icons live:** kein Nachweis im Repo; fehlt oder muss
   nachgeholt und dokumentiert werden.
6. **Welle E – HDRI/PMREM:** PBR ist da, aber keine HDRI-Datei und kein
   PMREM/Environment-Setup im Code.
7. **Welle K – Route und Z-10-Pfade:** `/dev/styleguide/zustand` fehlt (404);
   `Z10SpielErklaerung.tsx` zeigt auf nicht vorhandene Pfade
   `/assets/familieparty/icons/karten/karte-23..27.svg` (richtig:
   `/assets/icons/karten/...`). Ohne Korrektur fehlen in der Live-Erklärung die
   Bilder der genannten Karten.
8. **Welle A – Token-Abweichung:** `design.ts` nutzt `#c8a97e`/`#f2ead9` statt
   `#c9a227`/`#f2efe9`; alte CSS-Fallbacks (`#f8f4ea`, `#101a24`, `#f3c969`)
   weichen ebenfalls ab. Ein eigener Welle-A-Styleguide (Tokens, Zustände,
   Icons, Karten) fehlt als Seite.
9. **Welle M – Ladezeit:** Im Gate-N-Nachlauf 3,40 s (Handy, 20 Mbit/s, 40 ms)
   gegenüber 3,00-s-Grenze und 2,12 s im ursprünglichen Bericht; Abweichung
   durch Umgebung (Dev-Server statt Produktionsstart, Headless) möglich, muss
   aber auf echtem Aufbau nachgemessen werden. Echte WLAN-Strecke steht aus.
10. **Echter 4-Spieler-Live-Lauf:** siehe oben; im Cloud-Chat ohne Postgres
    nicht vollständig möglich (API 500). Harness-Test und Dev-Route ersetzen ihn
    nur teilweise.
11. **Sichtprüfung:** Die neuen Screenshots wurden angesehen; Kontrastmessung,
    Tab-Reihenfolge und alle Z-Karten einzeln durchgeklickt wurden in dieser
    Runde nicht gemessen.
12. **Live-Deploy:** laut Auftrag kein Deploy, kein SSH; „Live-Deploy grün“
    daher nicht geprüft.
13. **Doku-Drift:** `public/assets/familieparty/README.md` sagt noch, Fotos
    `keyart-mainmenu.jpg`, `card-back.jpg`, `backdrop-neckar.jpg` fehlten; die
    Dateien und `manifest.json` (`delivered: true`) sind vorhanden.
14. **Welle J – Screenshot-Abdeckung:** nur 5 `welle-j-*`-Bilder für 8
    Duell-Bühnen und die Foto-Bühne; die übrigen Bühnen sind durch Tests, aber
    nicht durch eigene Screenshots belegt.
15. **Welle I/M – Handy-3D-Bild:** Das Gate-N-Handybild der Messbühne ist sehr
    dunkel (Software-WebGL-Aufnahme); am echten Handy nicht gegengeprüft.

## Geänderte/neue Dateien in Welle N

- `docs/familieparty/ABNAHME-WELLE-N.md` – dieser Bericht.
- `lib/familieparty/abnahme-welle-n.test.ts` – 4-Spieler-Abnahmetest.
- `screenshots/welle-n/*` – 10 neue Screenshots (Styleguide, Brett-Messbühne,
  Dev-Route mit 4 Spielern).
