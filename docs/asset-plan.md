# HausBoard Asset-Plan

Stand: Runde 58, 24. Dezember 2026. Grundlage: aktueller Baum nach Runde 57
(Commit `18c6b76`). Gezählt werden 69 Nutzerseiten: alle Seiten aus `app/`
ohne 15 Dev-Seiten und ohne 25 reine Weiterleitungsseiten. Jede dynamische
Route zählt als eine Seite.

## 1. Bestand

| Kategorie | Anzahl | Pfade und Dateien | Wofür benutzt | Lücke |
| --- | ---: | --- | --- | --- |
| Eigene SVG-Symbole (UI) | 60 | `components/ui/hb/Icon.tsx` (1 Datei, 60 Schlüssel in `LINE`) | Navigation, Karten, TV-Bühnen, Zustände, `/mehr`, `/personen`, `/einstellungen` | Nur als React-Komponente vorhanden, keine 24-px-Einzelsdateien unter `art/symbole/` |
| Eigene SVG-Kontextsymbole | 46 | `public/assets/icons/karten/karte-01.svg` bis `karte-30.svg` (30), `public/assets/icons/brett/` (10), `public/assets/icons/bereich/` (6) | Kartenkennzeichen, FamilieParty-Brettfelder, Bereichsmarken | Doppelte Bedeutung mit UI-Symbolen; kein gemeinsames Manifest |
| Marke | 9 | `public/brand/` (7 SVGs: Marke, Wortmarke, App-Icon, Vollmarke), `public/icons/icon.svg`, `public/icons/icon-maskable.svg`; Generator `lib/brand/marke.ts` | Kopf, Icon, Start, TV-Ecke, Manifest | Kein einfarbiges 24-px-Favicon als SVG; PNG-Fassungen getrennt |
| Eigene SVG-Illustrationen | 86 | `public/assets/familieparty/cards/` (30), `hand/` (30), `card-back.svg`, `card-back-frame.svg`, `public/assets/games/` (6 = 3 Spiele × 640/1280), `public/assets/familieparty/shop/` (9), `tiles/` (5), `currency/` (4) | FamilieParty-Karten, Kartenrücken, Shop, Felder, Währung, Spielecover | 30 Kartenmotive doppelt in zwei Ausführungen; keine Illustrationen für Heute, Essen, Haus, TV, Mehr |
| Inline-SVG in Komponenten | 25 Dateien | u. a. `components/avatar/AvatarPortrait.tsx`, `AvatarFigure.tsx`, `components/packs/DishArt.tsx`, `ChestArt.tsx`, `PackFoil.tsx`, `StartHouse.tsx`, `HousePlan.tsx`, `FpFigur.tsx`, `WeltShape.tsx`, `WorldDiorama.tsx`, `TvMirror.tsx`, `TvRemote.tsx`, `SchleuseStage.tsx`, `FlagshipStage.tsx`, `WoLiegtWas.tsx`, `PinRoomMap.tsx`, `TvZug.tsx`, `BrandMark.tsx`, `FamiliePartyTv.tsx`, `BrettLive.tsx` | Porträts, Figuren, Gerichte, Kisten, Haus, TV, Welt, Zug, Marke | Nicht als eigenständige SVG-Dateien nutzbar; teils prozedural aus Daten erzeugt |
| 3D-Modelle (GLB) | 67 | `public/3d/char/` (2 Basis-Körper + 8 Teile), `public/3d/anim/ual1.glb` (1), `public/assets/familieparty3d/` (56 = 28 Modelle × volle und LOD-Fassung) | Figureneditor, TV-Figuren, FamilieParty-Brett, Spielwelt | 11 Charakter-Dateien: Kopf-Rig, Kleidung und mehr Bartformen fehlen; Haus 3D ist rein prozedural, `public/3d/haus/` ist leer |
| Töne | 13 Signale, 0 Dateien | `lib/audio/toene.ts` (`HAUS_TOENE`: aufgabe, punkte, kiste, fehler, spielerwechsel, rundeStart, rundeEnde, aufdecken, intro, richtig, falsch, ticken, sieg); Altnamen in `lib/sound/tones.ts` (5 Aliase) | Aufgabe, Punkte, Kiste, Fehler, TV-Wechsel, FamilieParty, Intro, Countdown | Keine Audiodateien; `AUDIO_CREDITS.md` nennt nur 5 Altnamen und Kistenklänge, nicht die 13 aktuellen Signale |
| Bilder (JPG, PNG, ICO) | 78 | 56 Ortsfotos `public/images/wo-liegt-was/places/*.jpg` (Wikimedia Commons, CC BY-SA, Quelle/Lizenz/Urheber in `data/wo-liegt-was/places.json`; 4 davon auch in `data/familieparty/orts_fotos.json`), 6 Bühnenbilder `public/kulissen/*.jpg`, 3 FamilieParty-JPGs (`keyart-mainmenu.jpg`, `backdrop-neckar.jpg`, `card-back.jpg`), 13 App- und Brand-Bilder (`public/icons` 10 PNG, `app/icon.png`, `public/favicon.ico`, `public/og/hausboard-og.png`) | Ortsraten, Bühnenhintergründe, FamilieParty-Menü, App-Icons, OG-Bild | 9 JPGs (6 Kulissen, 3 FamilieParty) haben keinen belegten Ursprung; Ortsfotos sind CC BY-SA, nicht CC0; `public/assets/familieparty/README.md` führt die 3 JPGs noch als „fehlt noch“ |
| Muster | 0 Dateien, 3 prozedural | `components/familieparty/brett3d/brett-texturen.ts`: `steinTextur`, `holzTextur`, `messingTextur` (je 128 × 128, Canvas) | FamilieParty-3D-Brett: Sandstein, Eiche, Messing | Keine wiederverwendbare Musterbibliothek für Hintergründe, Karten und Tour |

**Kurzsumme:** 141 SVG-Dateien im Repo (60 Karten-/Handdateien, 2 Rücken,
6 Spielecover, 9 Shop, 5 Kacheln, 4 Währung, 46 Kontextsymbole, 9 Marke/Icon),
dazu 60 UI-Symbole in einer TSX-Datei und 25 TSX-Dateien mit Inline-SVG.
67 GLB-Dateien, 13 Web-Audio-Signale ohne Audiodatei, 78 Bilder, 3 prozedurale
Texturen und keine Musterdateien.

### Herkunft und Nachweise

- **Eigene SVGs:** `public/assets/README.md`, `public/assets/familieparty/README.md`,
  `public/assets/familieparty/manifest.json`, `lib/brand/marke.ts`.
- **Vorhandene GLB:** `docs/ASSETS.md` (Universal Base Characters: 2 Körper +
  8 Haar-/Bart-/Brauenteile; Animation Library 1: `ual1.glb`),
  `public/assets/familieparty3d/README.md` (28 eigene Modelle aus lokalen
  Generatorseiten, dazu je eine LOD-Fassung).
- **Töne:** `AUDIO_CREDITS.md`, `lib/audio/toene.ts`, `lib/sound/tones.ts`.
- **Fotos:** `data/wo-liegt-was/places.json` (56 Einträge mit `credit`) und
  `data/familieparty/orts_fotos.json` (4 Einträge mit `credit`).

### Die wichtigsten Lücken

1. **Keine Keyarts.** Keine der 69 Seiten hat eigene 16:9-Hintergrundkunst
   (1920 × 1080). Aktuell werden 6 Kulissen-JPGs und 3 FamilieParty-JPGs
   wiederverwendet; ihre Herkunft ist nicht belegt.
2. **Keine Kartenkunst für die App.** 3:4-Karten (768 × 1024) gibt es nur für
   FamilieParty. Für Heute, Essen, Haus, TV, Spiele und Mehr fehlen eigene
   Kartenmotive.
3. **Keine Tour und keine Fokusgrafiken.** Die dreischrittige Tour, der
   Fokusrahmen als eigenes Bauteil und die ruhige Fußzeile sind nur Regeln,
   noch keine Assets oder Bausteine.
4. **Herkunft schließen.** 9 JPGs ohne Nachweis; `AUDIO_CREDITS.md` nicht auf
   dem Stand der 13 Signale; 4 Ortsfotos ohne vollständigen Beleg im
   FamilieParty-Datenblatt sind zu prüfen.
5. **3D-Lücken.** Kopf-Rig für Frisuren, Kleidung, weitere Bart- und
   Brauenformen; Haus 3D hat keine GLB-Dateien.
6. **Muster und Export.** Keine Musterdateien; Inline-SVGs (Porträt, Gericht,
   Kiste, Haus) sind nicht als eigenständige Dateien exportiert.

## 2. Namensschema

Verbindlich für alle neuen Assets:

```text
art/<bereich>/<name>-v1.svg
art/keyart/<seite>-v1.svg
```

- `<bereich>` ist `heute`, `essen`, `haus`, `tv`, `spiele` oder `mehr`.
- `<seite>` ist der Routen-Slug ohne Slash, z. B. `start`, `tag`, `woche`,
  `verlauf`, `einkauf`, `essen`, `essen-kisten`, `haus`, `haus-3d`, `muell`,
  `tv`, `tv-buehne`, `spiele`, `familieparty`, `weltkarte`.
- `<name>` ist kleingeschrieben, mit Bindestrich, ohne Umlaute und ohne
  Leerzeichen. Versionen sind `-v1`, `-v2` und so weiter; alte Versionen
  bleiben liegen, bis alle Seiten umgestellt sind.
- Karten: 3:4, 768 × 1024 px. Keyart: 16:9, 1920 × 1080 px. Symbole: 24 × 24 px,
  Strich 1,75 px. Farben nur `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`.
- Kein Text im SVG, keine externen Verweise, keine eingebetteten Rasterbilder.
  Jede Datei trägt `<title>` für den Alt-Text.

## 3. Wellen-Übersicht

| Runde | Welle | Was entsteht | Fertig, wenn |
| --- | --- | --- | --- |
| **R59** | Heute | Keyarts und Karten für Start, Tag, Meine, Woche, Verlauf, Zug, Bestätigen, Kalender, Tage, Chronik; Tour-Grundgerüst | Alle Heute-Seiten haben eigene Keyarts und Karten; Fokus und Fußzeile stehen |
| **R60** | Essen | Keyarts und Karten für Essen, Kisten, Kistenbox, Staffel, Sammlung, Budget, Rückblick, Duell, Einkauf; Gerichtekarten aus `DishArt` als eigene SVGs | Alle Essensseiten haben eigene Kunst; keine JPG-Dublette |
| **R61** | Haus und Mehr | Keyarts und Karten für Haus, Raum, Haus 3D, Müll, Figur, Verwalten, Papierkorb, Willkommen, Einstellungen, Personen, Gast-Info, Mehr | Haus und Mehr vollständig; 3D-Nachweise aktualisiert |
| **R62** | TV | 16:9-Keyarts und Bühnenhintergründe für alle 20 TV-Flächen inklusive Fernbedienung; Symbole und Fußzeilen-Tasten | Alle TV-Flächen 1920 × 1080 und 1280 × 720 ohne Scrollen |
| **R63** | Spiele | Keyarts und Karten für Spiele-Hub, Einzelspiel, FamilieParty, Brett, Sofortspiel, Beitreten, Zuschauer, Spielewelt, Weltkarte, Wo liegt was; FamilieParty-Karten und GLB-Nachweise prüfen | Spiele vollständig; alle 3 FamilieParty-JPGs ersetzt oder belegt |
| **R64** | Tour und Abnahme | Drei Tour-Bilder, Fokus- und Fußzeilen-Bausteine, Musterbibliothek, `AUDIO_CREDITS.md` auf 13 Signale, Abschlussprüfung | Alle 69 Seiten haben Keyart und Karte; Prüfskripte grün |

## 4. Seitentabelle

Jede Zeile nennt ein Asset, das die Seite für ihre Hauptfläche braucht.
Vorhandene Symbole (24 px) und vorhandene Illustrationen sind mitgeführt.
Format und Größe stehen in der Spalte „Format und Größe“.

| Bereich | Seite | Was der Nutzer dort sieht | Asset (Name) | Format und Größe | Quelle | Runde |
| --- | --- | --- | --- | --- | --- | --- |
| Heute | `/` | Begrüßung, Haus, Tageslage, fünf Bereichszeilen, schnelle Aufgabe | `art/keyart/start-v1.svg`, `art/heute/start-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R59 |
| Heute | `/tag` | Aufgaben des Tages, Erledigen, Moment | `art/keyart/tag-v1.svg`, `art/heute/tag-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R59 |
| Heute | `/meine` | Alle Aufgaben, offen und bestätigt | `art/keyart/meine-v1.svg`, `art/heute/meine-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R59 |
| Heute | `/woche` | Wochenplan, Punkte, Wochenpack | `art/keyart/woche-v1.svg`, `art/heute/woche-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R59 |
| Heute | `/verlauf` | Wer hat was erledigt | `art/keyart/verlauf-v1.svg`, `art/heute/verlauf-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R59 |
| Heute | `/woche/zug` | Zug-Wochenplan und offene Ziele | `art/keyart/zug-v1.svg`, `art/heute/zug-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R59 |
| Heute | `/bestaetigen` | Aufgaben kurz prüfen und bestätigen | `art/keyart/bestaetigen-v1.svg`, `art/heute/bestaetigen-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R59 |
| Heute | `/kalender` | Termine im Kalender | `art/keyart/kalender-v1.svg`, `art/heute/kalender-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R59 |
| Heute | `/tage` | Was bald kommt | `art/keyart/tage-v1.svg`, `art/heute/tage-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R59 |
| Heute | `/chronik` | Mythische Gerichte und ihre Chronik | `art/keyart/chronik-v1.svg`, `art/heute/chronik-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R59 |
| Essen | `/essen` | Wochenplan, Gerichte, Kisten, Einkauf | `art/keyart/essen-v1.svg`, `art/essen/essen-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R60 |
| Essen | `/essen/kisten` | Kisten und Wochenpacks öffnen | `art/keyart/essen-kisten-v1.svg`, `art/essen/kisten-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R60 |
| Essen | `/essen/kisten/[box]` | Eine Kiste mit Gerichten und Talern | `art/keyart/essen-kiste-v1.svg`, `art/essen/kiste-box-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R60 |
| Essen | `/essen/kisten/staffel` | Kistenstaffel mit mehreren Stufen | `art/keyart/essen-staffel-v1.svg`, `art/essen/kistenstaffel-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R60 |
| Essen | `/essen/sammlung` | Sammlung aller Gerichte | `art/keyart/essen-sammlung-v1.svg`, `art/essen/sammlung-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R60 |
| Essen | `/essen/budget` | Essensbudget der Woche | `art/keyart/essen-budget-v1.svg`, `art/essen/budget-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R60 |
| Essen | `/essen/rueckblick` | Wochenrückblick Essen | `art/keyart/essen-rueckblick-v1.svg`, `art/essen/rueckblick-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R60 |
| Essen | `/essen/duell` | Kochduell mit zwei Gerichten | `art/keyart/essen-duell-v1.svg`, `art/essen/duell-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R60 |
| Essen | `/einkauf` | Einkaufsliste für den Wochenplan | `art/keyart/einkauf-v1.svg`, `art/essen/einkauf-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R60 |
| Haus | `/haus` | Räume, Aufgaben, Müll, 3D-Haus | `art/keyart/haus-v1.svg`, `art/haus/haus-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| Haus | `/haus/[area]` | Ein Raum mit Aufgaben und Personen | `art/keyart/haus-raum-v1.svg`, `art/haus/raum-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| Haus | `/haus/3d` | 3D-Haus mit Räumen und Licht | `art/keyart/haus-3d-v1.svg`, `art/haus/haus-3d-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| Haus | `/muell` | Müllplan mit nächsten Terminen | `art/keyart/muell-v1.svg`, `art/haus/muell-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| Haus | `/figur` | Figureneditor mit 3D-Vorschau und SVG-Porträt | `art/keyart/figur-v1.svg`, `public/3d/char/base_male.glb`, `AvatarPortrait` | Keyart 16:9 1920×1080; GLB vorhanden; Porträt SVG | vorhandene GLB | R61 |
| Haus | `/verwalten` | Räume, Aufgaben, Personen und Zugang einrichten | `art/keyart/verwalten-v1.svg`, `art/haus/verwalten-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| Haus | `/papierkorb` | Gelöschte Dinge und Wiederherstellen | `art/keyart/papierkorb-v1.svg`, `art/haus/papierkorb-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| Haus | `/willkommen` | Erststart und Willkommensseite | `art/keyart/willkommen-v1.svg`, `art/haus/willkommen-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| Mehr | `/mehr` | Band mit Woche, Verlauf, Einkauf, Müll, Verwalten | `art/keyart/mehr-v1.svg`, `art/mehr/mehr-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| Mehr | `/einstellungen` | Einstellungen für Ton, Kisten, Essen, Sicherung | `art/keyart/einstellungen-v1.svg`, `art/mehr/einstellungen-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| Mehr | `/personen` | Personen und Rollen verwalten | `art/keyart/personen-v1.svg`, `art/mehr/personen-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| Mehr | `/gast-info` | Haus-Info für Gäste | `art/keyart/gast-info-v1.svg`, `art/mehr/gast-info-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R61 |
| TV | `/fernbedienung` | Fernbedienung in der Hand für den Fernseher | `art/keyart/fernbedienung-v1.svg`, `art/tv/fernbedienung-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv` | TV-Start mit Dock und aktuellem Zustand | `art/keyart/tv-v1.svg`, `art/tv/tv-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/buehne` | Eine Sache groß im Licht, Bühnenwechsel | `art/keyart/tv-buehne-v1.svg`, `art/tv/buehne-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/uebersicht` | Übersicht aller TV-Bereiche | `art/keyart/tv-uebersicht-v1.svg`, `art/tv/uebersicht-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/haus` | Haus mit Etagen und offenen Aufgaben | `art/keyart/tv-haus-v1.svg`, `art/tv/haus-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/muell` | Große Müllkarte mit nächsten Terminen | `art/keyart/tv-muell-v1.svg`, `art/tv/muell-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/kisten` | Talerkisten und Schlüssel | `art/keyart/tv-kisten-v1.svg`, `art/tv/kisten-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/essen` | Kiste wählen und Gericht aufdecken | `art/keyart/tv-essen-v1.svg`, `art/tv/essen-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/essen/[box]` | Gericht aus einer Kiste aufdecken | `art/keyart/tv-essen-box-v1.svg`, `art/tv/essen-box-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/essen/duell` | Kochduell am TV | `art/keyart/tv-essen-duell-v1.svg`, `art/tv/essen-duell-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/essen/sammlung` | Gerichte aus der Kiste in der Sammlung | `art/keyart/tv-essen-sammlung-v1.svg`, `art/tv/essen-sammlung-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/familieparty` | FamilieParty-Bühne oder Gate mit Code | `art/keyart/tv-familieparty-v1.svg`, `art/tv/familieparty-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/spiele` | FamilieParty und Kistenstaffel auswählen | `art/keyart/tv-spiele-v1.svg`, `art/tv/spiele-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/zug` | Zugfahrt am TV | `art/keyart/tv-zug-v1.svg`, `art/tv/zug-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/budget` | Essensbudget und Wochenrückblick | `art/keyart/tv-budget-v1.svg`, `art/tv/budget-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/chronik` | Mythische Gerichte am TV | `art/keyart/tv-chronik-v1.svg`, `art/tv/chronik-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/rueckblick` | Was diese Woche geschafft wurde | `art/keyart/tv-rueckblick-v1.svg`, `art/tv/rueckblick-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/sonntag` | Sonntagsritual am TV | `art/keyart/tv-sonntag-v1.svg`, `art/tv/sonntag-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/erinnerung` | Erinnerungen und Hinweise am TV | `art/keyart/tv-erinnerung-v1.svg`, `art/tv/erinnerung-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| TV | `/tv/koppeln` | TV mit dem Haushalt koppeln | `art/keyart/tv-koppeln-v1.svg`, `art/tv/koppeln-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R62 |
| Spiele | `/bereich/spiele` | Spiele-Hub mit FamilieParty, Spielewelt, Wo liegt was | `art/keyart/spiele-v1.svg`, `art/spiele/spiele-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/bereich/spiele/einzelspiel` | Einzelspiele auswählen | `art/keyart/spiele-einzel-v1.svg`, `art/spiele/einzelspiel-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/bereich/spiele/einzelspiel/[game]` | Ein einzelnes Spiel mit Cover und Regeln | `art/keyart/spiele-spiel-v1.svg`, `public/assets/games/quiz-1280.svg` | Keyart 16:9 1920×1080; Cover 16:9 1280×720 | eigenes SVG | R63 |
| Spiele | `/familieparty` | FamilieParty starten, Figur wählen, Raum öffnen | `art/keyart/familieparty-v1.svg`, `art/spiele/familieparty-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/familieparty/brett` | Spielbrett mit Figuren, Feldern und Karten | `art/keyart/familieparty-brett-v1.svg`, `public/assets/familieparty/cards/card-back.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | eigenes SVG | R63 |
| Spiele | `/familieparty/spiel/sofort` | Sofortspiel starten | `art/keyart/familieparty-sofort-v1.svg`, `art/spiele/sofort-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/familieparty/spiel/sofort/[code]` | Laufendes Sofortspiel am Handy | `art/keyart/familieparty-sofort-code-v1.svg`, `art/spiele/sofort-code-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/spiele/[game]` | Spieleübersicht für ein Spiel | `art/keyart/spiele-game-v1.svg`, `public/assets/games/reaktion-1280.svg` | Keyart 16:9 1920×1080; Cover 16:9 1280×720 | eigenes SVG | R63 |
| Spiele | `/spiele/[game]/[code]` | Laufender Spielraum am Handy | `art/keyart/spiele-raum-v1.svg`, `art/spiele/raum-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/spiele/[game]/[code]/tv` | Laufender Spielraum am TV | `art/keyart/spiele-raum-tv-v1.svg`, `art/spiele/raum-tv-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/spiele/beitreten` | Mit Code einem Spiel beitreten | `art/keyart/spiele-beitreten-v1.svg`, `art/spiele/beitreten-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/spiele/familieparty/[code]/zuschauer` | FamilieParty als Zuschauer verfolgen | `art/keyart/spiele-zuschauer-v1.svg`, `art/spiele/zuschauer-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/spiele/solo` | Einzelspiel ohne Raum | `art/keyart/spiele-solo-v1.svg`, `public/assets/games/werbinich-1280.svg` | Keyart 16:9 1920×1080; Cover 16:9 1280×720 | eigenes SVG | R63 |
| Spiele | `/spiele/welt` | Spielewelt mit Landkarte | `art/keyart/spiele-welt-v1.svg`, `art/spiele/welt-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/spiele/welt/[code]` | Laufende Spielewelt-Runde | `art/keyart/spiele-welt-code-v1.svg`, `art/spiele/welt-code-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/spiele/welt/beitreten` | Ohne Konto einer Spielewelt beitreten | `art/keyart/spiele-welt-beitreten-v1.svg`, `art/spiele/welt-beitreten-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/weltkarte` | Weltkarte mit Orten und Fotos | `art/keyart/weltkarte-v1.svg`, `art/spiele/weltkarte-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
| Spiele | `/wo-liegt-was` | Ortsraten mit Fahnen und Distanz | `art/keyart/wo-liegt-was-v1.svg`, `art/spiele/wo-liegt-was-v1.svg` | Keyart 16:9 1920×1080; Karte 3:4 768×1024 | neu | R63 |
