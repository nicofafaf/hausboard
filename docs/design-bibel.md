# HausBoard Design-Bibel

Stand: Runde 58, 24. Dezember 2026. Verbindlich für alle Oberflächen, Assets und
Prüfungen. Bei Widerspruch gilt diese Datei.

## 1. Leitbild

HausBoard ist eine ruhige Familien-App für Handy und Fernseher. Sie soll sich
anfühlen wie eine echte Konsole auf App-Store-Niveau: Vollbild, klarer Fokus,
große Karten mit eigener Grafik, ein Hintergrund mit der Kunst der aktiven
Karte, eine leise Fußzeile mit den nächsten Tasten. Kein Verspieltes, kein
Rauschen, keine Ablenkung.

Die vier Farben sind unveränderlich:

| Rolle | Farbe |
| --- | --- |
| Hintergrund | `#0b0d10` |
| Messing, Akzent und Fokus | `#c9a227` |
| Warmes Licht, Haupttext | `#f2efe9` |
| Sekundärgrau, Nebentext | `#9aa3ad` |

Verboten: Neon, Blau, Glas- und Glanzflächen, Unschärfe-Schleier, Emojis,
fremde Markenfarben. Farbe allein trägt nie eine Information.

## 2. Steam-Big-Picture-Regeln

1. **Vollbild und Fokus zuerst.** Jede Fläche hat genau einen sichtbaren Fokus.
   Der Fokus startet nie auf einem leeren Bereich. Tastatur, Fernbedienung und
   Gamepad bewegen ihn mit Richtungstasten; Zurück führt immer einen Schritt
   zurück. Der Fokus geht beim Wechsel nicht verloren.
2. **Oben die Bereiche.** Eine ruhige Leiste zeigt die fünf Bereiche Heute,
   Essen, Haus, TV und Spiele. Genau ein Bereich ist aktiv. Die Leiste ist
   immer sichtbar und wird nicht gescrollt.
3. **Kartenreihen.** Der Inhalt ist eine Reihe großer Karten im Format 3:4
   (768 × 1024). Jede Karte hat eine eigene Zeichnung, einen kurzen Titel und
   höchstens eine Zeile Erklärung. Die fokussierte Karte steht leicht vor,
   ohne zu wackeln. Keine Karussells mit Endlos-Pfeilen, keine Werbeflächen.
4. **Hintergrundkunst.** Der Hintergrund zeigt die Kunst der aktiven Karte als
   Keyart im Format 16:9 (1920 × 1080). Bei Kartenwechsel blendet die Kunst in
   240 ms aus und die neue in 320 ms ein. Ohne eigene Kunst gilt eine ruhige
   dunkle Fläche mit Muster; nie ein fremdes Foto als Dauerlösung.
5. **Fußzeile.** Unten steht eine ruhige Leiste mit den nächsten Tasten, in der
   Regel drei: bestätigen, zurück, eine Nebenaktion. Die Fußzeile nennt Taste
   und Wirkung in Klartext und zeigt keine Debug-Daten.
6. **Tour beim ersten Start.** Drei Schritte, jeder mit genau einem Gedanken:
   (1) Bereiche oben wählen, (2) Karten mit den Richtungstasten wählen, (3) mit
   der Fußzeile bestätigen und zurückgehen. Die Tour ist mit „Weiter“,
   „Zurück“ und „Überspringen“ bedienbar, merkt sich den Abschluss und hält
   den Fokus. Sie erklärt nur, was auf dem Bildschirm schon sichtbar ist.
7. **Ruhe.** Höchstens eine Hauptaktion pro Fläche. Keine Fortschrittsbalken
   ohne Zahl, keine hüpfenden Abzeichen, keine automatischen Tonfolgen.

## 3. Typografie

Schriftfamilie: `Inter Tight`, `Inter`, `Helvetica Neue`, `DejaVu Sans`,
`Arial`, danach die Systemschrift. Keine Schriftdatei wird als Bild eingebettet.
Alle Texte stehen im HTML, nie als Pfad im SVG.

| Rolle | Handy | TV |
| --- | --- | --- |
| Fließtext und Nebentext | mindestens 16 px | mindestens 28 px |
| Kartenname | 20 bis 24 px, halbfett | 32 bis 40 px, halbfett |
| Bereichstitel | 28 bis 34 px, fett | 48 bis 64 px, fett |
| Fußzeile | 14 bis 16 px | 28 px |
| Zahlen und Punkte | 16 bis 20 px, tabellarisch | 28 bis 36 px |

Zeilenhöhe 1,35 bis 1,5. Höchstens 60 Zeichen pro Zeile auf dem Handy, 42 auf
dem TV. Kein Text unter 16 px auf dem Handy und unter 28 px am TV. Keine
Dauerschrift, kein Laufband, keine Schrift in Bildern.

## 4. Raster und Formate

- Grundraster: 4 px. Abstände: 8, 12, 16, 24, 32, 48 px.
- Handy: 390 × 844 px, Rand 16 px, mindestens 8 px Abstand zwischen Zielen.
- TV: 1920 × 1080 px und 1280 × 720 px, sicherer Rand 64 px, mindestens 16 px
  zwischen Zielen.
- Karte: 3:4, 768 × 1024 px, Radius 16 px.
- Keyart und Hintergrund: 16:9, 1920 × 1080 px, auch in 1280 × 720 px.
- Symbol: 24 × 24 px, Strich 1,75 px, runde Enden, Farbe erbt über
  `currentColor`.
- Kartenreihe: Handy eine Karte pro Blick mit angeschnittener nächster Karte,
  die am Rand bewusst ausläuft (28 px rechts, 24 px links, Radius 16 px,
  mindestens 4 px Abstand zur aktiven Karte, Pflicht-Snap auf die linke Kante);
  TV drei bis vier Karten, Abstand 24 px. Die Reihe scrollt nie die Seite.

## 5. Formen und Flächen

Flächen sind flach und dunkel: `#0b0d10` oder eine Stufe heller mit
`rgba(242, 239, 233, 0.04)`. Kein Glas, kein Blur, kein Verlauf außer einem
dezenten dunklen Schutz unten über Keyart. Eckenradius 8 px für kleine Flächen,
16 px für Karten, 24 px für Dialoge. Trennlinien 1 px in
`rgba(242, 239, 233, 0.12)`. Messing nur als Akzent, Rahmen oder aktive Linie,
nie als große Fläche.

## 6. Fokusrahmen

Der Fokus ist immer sichtbar und nie nur eine Farbänderung:

- 3 px Rahmen in `#c9a227`, 2 px Abstand nach innen oder außen.
- Zusätzlich wächst die Karte um 2 Prozent und der Titel wird halbfett.
- Auf TV mindestens 56 × 56 px Zielgröße, auf dem Handy mindestens 44 × 44 px.
- Der Fokusrahmen liegt nie außerhalb des sicheren Randes und wird nicht von
  Keyart oder Fußzeile verdeckt.
- Kontrast des Fokus gegen Hintergrund und Nachbarfläche mindestens 4,5:1.

## 7. Bewegung

Alle Bewegung ist kurz, ruhig und auslaufend:

- Dauer 120 bis 400 ms, nie länger als 400 ms.
- Kurve `ease-out`, Standard `cubic-bezier(0.22, 1, 0.36, 1)`.
- Erlaubt sind Einblenden, Ausblenden, kleine Wege bis 8 px, Kartenanhebung
  und Zahlenwechsel. Kein Federn, kein Wackeln, kein Dauerpuls.
- Bei `prefers-reduced-motion: reduce` entfallen Animationen und Übergänge.
  Zahlen springen sofort, Inhalte wechseln ohne Weg. Die TV-Pause bei
  Berührung bleibt erhalten.
- Jede Bewegung darf die Bedienung nie blockieren.

## 8. Ton

Alle Töne entstehen zur Laufzeit mit Web Audio in `lib/audio/toene.ts`: 13
leise Signale, höchstens 400 ms lang, Gain höchstens 0,055, Sinus und Dreieck,
keine schrillen Rechtecke. Es gibt keine Audiodateien. Der Schalter „Töne“ ist
unabhängig von reduzierter Bewegung. Ein Ton spielt nur nach einer echten
Geste und nie automatisch als Dauerklang.

Neue Aufnahmen sind nur als CC0 erlaubt und müssen in `AUDIO_CREDITS.md`
stehen. Eigene Web-Audio-Signale werden dort ebenfalls gelistet. Keine
fremden Aufnahmen ohne Eintrag.

## 9. Kontrast und Lesbarkeit

Text und Hintergrund haben mindestens 4,5:1 Kontrast. Das gilt auch für
Nebentext, Fußzeile, Fokus und Zustände. Geprüfte Paare:

| Vordergrund | Hintergrund | Kontrast |
| --- | --- | --- |
| `#f2efe9` | `#0b0d10` | 16,95:1 |
| `#c9a227` | `#0b0d10` | 8,04:1 |
| `#9aa3ad` | `#0b0d10` | 7,61:1 |
| `#0b0d10` | `#f2efe9` | 16,95:1 |

Messing auf warmem Licht ist als Text verboten. Farbe allein kodiert keinen
Zustand: Jede Änderung hat Text, Symbol oder Form.

## 10. Eigenheiten TV und Handy

**TV:** Text mindestens 28 px, Ziele mindestens 56 px, kein vertikales oder
horizontales Scrollen. Eine Fläche zeigt eine Sache. Die Fußzeile bleibt
sichtbar. Bei 1280 × 720 und 1920 × 1080 ist kein Inhalt angeschnitten.
Animationen höchstens 380 ms und pausieren bei Berührung.

**Handy:** Text mindestens 16 px, Ziele mindestens 44 px, kein horizontales
Scrollen. Die untere Leiste hat höchstens fünf Ziele. Karten und Keyart sind
auch bei 320 px Breite lesbar. Dialoge sind im sicheren Bereich und mit der
Zurück-Taste schließbar.

## 11. Herkunft von Assets

Erlaubt sind nur:

1. **Eigene SVGs** aus diesem Repository, mit den vier Farben und ohne Text.
   Neue Kunst entsteht unter `art/<bereich>/<name>-v1.svg` oder
   `art/keyart/<seite>-v1.svg`.
2. **Vorhandene GLB** mit Nachweis: `public/3d/char` und `public/3d/anim`
   laut `docs/ASSETS.md`, `public/assets/familieparty3d` laut dortigem
   `README.md` und Generatorseiten. Neue GLB nur mit Quelle, Erzeugung und
   Lizenz im Repo.
3. **CC0-Audio** mit Eintrag in `AUDIO_CREDITS.md`. Eigene Web-Audio-Signale
   stehen dort ebenfalls.
4. **Bestandsfotos** nur mit Quelle, Lizenz und Urheber in den jeweiligen
   Daten (`data/wo-liegt-was/places.json`, `data/familieparty/orts_fotos.json`).
   Neue Fotos nur mit belegter Lizenz und Nachweis.
5. **KI-Keyart** (Nico hat das am 2026-12-25 ausdrücklich freigegeben): Keyart
   und Hintergrundkunst dürfen mit KI erzeugt werden, wenn jede Datei in
   `docs/asset-herkunft.md` steht: Name und SHA-256, Datum der Freigabe, Dienst
   oder Vorgang, Prompt-Kurzfassung und Bearbeitung. KI-Keyart ist nur für
   Fernseher- und Bereichs-Hintergründe erlaubt, **nicht** für die 30
   FamilieParty-Spielkarten, **nicht** für UI-Symbole und **nicht** für
   Personen- oder Ortsfotos. Vor dem Einchecken wird das Bild angesehen: keine
   fremden Marken, keine echten Personen, keine Schrift im Bild, Farben aus der
   Palette. Hotlinks sind verboten, die Dateien liegen lokal im Repo.

Alle übrigen generierten Bilder ohne Eintrag und Freigabe sind interne
Vorlagen und werden nicht im öffentlichen Repo abgelegt. Jedes neue Asset
bekommt vor dem Einchecken einen Prüfeintrag mit Namen, Format, Quelle und
Runde.
