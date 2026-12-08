# Weltkarte 2.0: Ortsdaten, 2.5D-Diorama und Assets

Stand: 8. Dezember 2026 · M1/M2 umgesetzt, M3 offen.

## M1-Status

- `data/world/places.json` enthält die **10 freigegebenen Pins**, das
  Weindorf als pinlosen Saison-Ort und den internen Marstall-Eintrag ohne
  Pin, Adresse und Koordinaten.
- Die vier falschen Bilder sind gelöscht; `local-laube`, `local-marstall`,
  `local-shooters` und `local-kesselhaus` tragen `photoPending: true` und
  keinen Credit. Im Spiel erscheint ein neutraler Platzhalter.
- `npm run welt:pruefen`, `npx tsc --noEmit`, `npx vitest run` (760 Tests)
  und `npm run build` sind grün.
- Echte Fotos folgen von Nico unter `public/images/world/incoming/`; erst
  dann werden die Pending-Einträge auf echte Bilder und Credits umgestellt.

## M2-Status

- `/weltkarte` rendert das runde 2,5D-Diorama mit **10 Pins** (8 mit
  „Foto folgt“, 2 mit vorhandenem Foto). Das Weindorf bleibt pinlos.
- 360°-Drehung per Ziehen und Pfeiltasten, zwei Zoomstufen per +/−,
  Mausrad und Zwei-Finger; Suche mit Umlaut-/ß-Normalisierung (auch
  „Bockingen“ und „boeckingen“).
- Pins bleiben aufrecht; bei überlappenden 88-px-Zielen am Handy gewinnt der
  **nächstgelegene Pin** zum Berührungspunkt, nicht der zuletzt gezeichnete.
- Tastatur: Pfeile drehen, +/− zoomen, `/` fokussiert die Suche, Enter wählt
  den fokussierten Pin, Escape schließt. `aria-live` meldet Auswahl und Zoom.
- Messung: 1280 px `scrollWidth 1265`; 390 px `375`; 320 px `305` – kein
  horizontaler Überlauf. Pin- und Ergebnisziele am Handy sind 88 px hoch.
- Screenshots: `artifacts/weltkarte/m2-tv-gedreht.png` und
  `artifacts/weltkarte/m2-handy-390.png`.
- `npx tsc --noEmit`, `npm run welt:pruefen`, `npx vitest run` (766 Tests in
  77 Dateien) und `npm run build` sind grün.

Dieses Dokument korrigiert den falschen Start: Die bisherige „Weltkarte“ ist
keine Karte, sondern eine fest gezeichnete SVG-Fläche mit erfundenen Feldern.
Die lokalen Fotos passen nicht zu den Ortsnamen. Bevor wieder Code entsteht,
werden hier Daten, Reihenfolge, Assets und Abnahmekriterien festgelegt.

## 1. Was heute wirklich da ist

| Stelle | Ist-Zustand | Problem |
|---|---|---|
| `components/games/wo-liegt-was/WoLiegtWas.tsx` | Eine handgezeichnete SVG-Welt mit sechs Landflächen, vier Zoomstufen und Fahnen | Keine Drehung, keine echte Kartengrundlage, keine Suche; die Landform ist Dekoration |
| `data/wo-liegt-was/places.json` | 20 Welt-, 18 DACH- und 22 lokale Orte | Mehrere lokale Fotos zeigen nicht den genannten Ort |
| `lib/games/familieparty/board.ts` | 20 feste `CITY_FIELDS` mit Namen wie „Hafen“, „Radweg am Kanal“, „Theresienwiese“ | Erfundene oder falsch zugeordnete Orte, keine Fotos, keine Karte |
| `components/games/familieparty/FamiliePartyTv.tsx` | Stadtkarte als Raster aus 20 Feldern | Nicht drehbar, nicht durchsuchbar, keine echten Orte |

**Belegte Fotofehler:**

- `local-laube` heißt „Laube Böckingen“, zeigt aber ein Bild der
  Anna-Ziegler-Brücke in Alt-Böckingen, nicht die Gartenlaube.
- `local-marstall` zeigt „Marstallstr. 6–8“ in Schwetzingen, nicht die
  Adresse Marstallstraße 49E.
- `local-shooters` zeigt eine Heidelberger Gassenansicht, nicht den Club.
- `local-kesselhaus` zeigt eine Kirche in Rauenberg, nicht das Kesselhaus.

Das sind keine Geschmacksfragen: Ein Suchspiel, das nach einem Ort fragt und
ein anderes Foto zeigt, ist kaputt.

## 2. Entscheidungen

Vom Nutzer bestätigt:

1. **Beides, zuerst FamilieParty.** Ein gemeinsames Ortsmodell für
   FamilieParty und „Wo liegt was?“. Die FamilieParty-Stadtkarte wird zuerst
   auf das Modell umgestellt.
2. **Marstallstraße 49E nur als Foto, nicht als Kartenpunkt.** Die Adresse
   liegt in 68723 Schwetzingen, Oststadt, und ist ein Wohnkomplex. Das Foto
   bleibt ein persönliches Erinnerungsbild; kein öffentlicher Pin.
3. **Drehbares 2.5D-Diorama.** Runde, isometrische Kartenfläche, mit Finger
   oder Maus 360° drehbar, Pins bleiben aufrecht und lesbar.
4. **3 persönliche + 9 bekannte Orte** als erster Satz. Marstallstraße 49E
   bleibt ohne Pin; das Weindorf ist ein Fest auf dem Marktplatz und bekommt
   ebenfalls keinen eigenen Punkt. Damit sind es **10 Pins**.
5. **ECC-Arbeitsweise hier anwenden.** ECC ist ein Agent-Harness für Claude
   Code/Codex, kein Ortsverzeichnis. Übernommen wird die Schleife
   `plan → test → implement → review → verify → remember`; nichts wird
   installiert, solange es dafür keinen eigenen Auftrag gibt.

## 3. Der erste Ortssatz

Schwerpunkt ist Neckarsulm und der direkte Heilbronner Raum. Schwetzingen
liegt nicht auf dieser Karte und bekommt keinen Pin.

| # | Ort | Art | Adresse / Koordinate | Gute Zeit | Schlechte Zeit |
|---:|---|---|---|---|---|
| 1 | **Laube / Gartenlaube** | persönlich, Nachtleben | Viehweide 13, 74080 Heilbronn-Böckingen · 49.12925, 9.19478 | Fr/Sa ab 21 Uhr, wenn die Menge da ist; Di ab 21 Uhr | Vor 21 Uhr, unter der Woche außer Dienstag; dann geschlossen |
| 2 | **Bukowski** | persönlich, Club | Hafenstraße 36, 74076 Heilbronn · 49.14958, 9.20502 | Fr/Sa ab 23 Uhr, Afterparty bis 8:30 Uhr | Vor 23 Uhr und Mo–Do; nur Barzahlung, Raucherclub |
| 3 | **Marktplatz Neckarsulm** | bekannt, Treffpunkt | Marktplatz, 74172 Neckarsulm · 49.19155, 9.22515 | Wochenmarkt, Feste, „Donnerstags in die City“ im Juli/August | Montagvormittag ohne Anlass; dann ist es nur eine leere Fläche |
| 4 | **Deutsches Zweirad- und NSU-Museum** | bekannt, Museum | Deutschordensplatz, 74172 Neckarsulm · 49.1944, 9.2264 | Di–Fr 10:30–16 Uhr, Sa/So 10–17 Uhr; vormittags | Montag; letzte Stunde vor Schluss |
| 5 | **Audi Forum** | bekannt, Ausstellung | NSU-Straße 1, 74172 Neckarsulm · 49.19433, 9.22184 | Mo–Fr 8–16 Uhr, vormittags | Wochenende und Feiertage; dann geschlossen |
| 6 | **Stadtpark Neckarsulm** | bekannt, draußen | Stadtpark, 74172 Neckarsulm · 49.19270, 9.22870 | Vormittag und früher Abend, trocken | Regen, Sturm, Dunkelheit |
| 7 | **Scheuerberg** | bekannt, Aussicht | Scheuerberg, 74172 Neckarsulm · 49.19598, 9.25090 | Sonnenuntergang, klare Sicht | Nässe, Dunkelheit, Weinbergwege bei Regen |
| 8 | **Ballei Neckarsulm** | bekannt, Kultur | Deutschordensplatz 1, 74172 Neckarsulm · 49.19437, 9.22632 | Bei Veranstaltungen und Führungen | Außerhalb des Programms; dann nur von außen |
| 9 | **Scala-Kino** | bekannt, Kino | Benefizgasse 5, 74172 Neckarsulm · 49.19260, 9.22594 | Abendvorstellung unter der Woche | Freitag/Samstag ohne Reservierung; Programm vorher prüfen |
| 10 | **Schleuse Horkheim** | bekannt, Technik | Obere Kanalstraße, 74081 Heilbronn-Horkheim · 49.11721, 9.16553 | Tageslicht, wenn ein Schiff durchfährt | Nachts und ohne Schiffsverkehr |
| 11 | **Neckarsulmer Weindorf** | saisonal, Fest, **kein Pin** | Marktplatz, 74172 Neckarsulm | Juni, wenn das Weindorf läuft | Außerhalb der Saison |

**Weindorf:** Die Quellen nennen als Ort „Marktplatz und Fußgängerzone“,
keinen eigenen Punkt. Zwei Pins auf derselben Koordinate wären ein sichtbarer
Fehler; deshalb bleibt nur der Marktplatz-Pin, das Weindorf ist ein Event ohne
Kartenpunkt.

**Marstallstraße 49E** · 49.38041, 8.57888 · nur Foto, kein Pin. Das Bild
wird als privates Erinnerungsfoto im Ortsarchiv geführt, nicht als öffentlicher
Ort und nicht im Suchspiel.

**Quellen für die Zeiten und Fakten:**

- Gartenlaube: https://www.gartenlaube.com/besuch ·
  https://www.moritz.de/locations/gartenlaube-heilbronn
- Bukowski: http://www.bukowski-live.de/ · https://www.moritz.de/locations/bukowski-live
- Museum: https://www.neckarsulm.de/startseite/willkommen/museen.html ·
  Öffnungszeiten-Anpassung 2026:
  https://www.neckarsulm.de/startseite/willkommen/deutsches+zweirad-+und+nsu-museum+neckarsulm+schaerft+zum+70_+jubilaeum+sein+profil.html
- Audi Forum: http://www.audi.de/audiforumneckarsulm
- Stadtpark, Scheuerberg, Marktplatz, Ballei, Scala, Schleuse:
  OpenStreetMap/Nominatim, Koordinaten oben; Stadtseiten:
  https://www.neckarsulm.de/startseite/willkommen/freizeit+geniessen.html
- Weindorf, Winterdorf, „Donnerstags in die City“:
  https://www.neckarsulm.de/startseite/willkommen/veranstaltungen.html

Die Zeiten sind Momentaufnahmen (Stand 8. Dezember 2026). Jeder Ort bekommt
im Datensatz ein Feld `checkedAt`; die Detailkarte zeigt „Stand: …“ und den
Link zur Quelle. Keine Zeit wird als dauerhaft garantiert dargestellt.

## 4. Ein Datenmodell für beide Karten

Neue Datei: `data/world/places.json` (Version 2). `CITY_FIELDS` und
`ALL_PLACES` lesen daraus, statt getrennte Listen zu pflegen.

```json
{
  "version": 2,
  "places": [
    {
      "id": "laube",
      "name": "Laube",
      "shortName": "Laube",
      "kind": "personal",
      "category": "night",
      "address": "Viehweide 13, 74080 Heilbronn-Böckingen",
      "lat": 49.12925,
      "lon": 9.19478,
      "area": "heilbronn",
      "photo": {
        "src": "/images/world/places/laube-1280.webp",
        "thumb": "/images/world/places/laube-640.webp",
        "alt": "Eingang der Gartenlaube mit Holzfassade und Schriftzug",
        "credit": "privat, mit Freigabe",
        "sourceType": "own"
      },
      "facts": [
        "Seit über 40 Jahren Heilbronner Nachtleben.",
        "Der Satz „Stirbt die Laube, stirbt Heilbronn“ steht auf der eigenen Seite."
      ],
      "opening": {
        "label": "Fr/Sa 21–04/05, Di 21–03",
        "checkedAt": "2026-12-08",
        "source": "https://www.gartenlaube.com/besuch"
      },
      "bestTime": "Freitag oder Samstag ab 21 Uhr",
      "avoidTime": "Vor 21 Uhr und außerhalb der Öffnungstage",
      "story": "Erst Familie, dann Freunde: An Heiligabend trifft sich Heilbronn hier.",
      "tags": ["Nachtleben", "seit 40 Jahren", "Böckingen"],
      "mapPin": true,
      "boardField": "nacht"
    }
  ]
}
```

Regeln:

- `id` ist stabil und einmalig; sie wird nie aus dem Namen abgeleitet.
- `mapPin: false` heißt: Foto und Geschichte ja, Kartenpunkt nein
  (Marstallstraße 49E).
- `boardField` verbindet den Ort mit genau einem der 20 FamilieParty-Felder.
  Nicht jeder Ort muss ein Feld haben; jedes Feld braucht aber einen Ort oder
  ein bewusstes Ereignis.
- `kind`: `personal`, `known`, `seasonal`, `event`.
- `category`: `night`, `culture`, `food`, `outdoor`, `sight`, `transport`,
  `seasonal`.
- Jede Zeitangabe hat `checkedAt` und `source`.
- Jedes Foto hat `alt`, `credit`, `sourceType` und eine Lizenz. Private Fotos
  ohne Freigabe werden nicht veröffentlicht.

## 5. Die Karte: rundes 2.5D-Diorama

**Form:** Eine runde Scheibe mit Neckar, Stadtteilen, Weinbergen und
Straßen. Kein Globus, keine fliegende Weltkugel: Die Geschichte spielt in
Neckarsulm/Heilbronn, und eine runde Tischplatte lässt sich glaubwürdig
360° drehen.

**Technik:**

- Eine gemeinsame `WorldMap`-Komponente für TV und Handy.
- Kartengrundlage als SVG/WebP-Ebenen: Land, Wasser, Grün, Straßen, Labels.
- Die Scheibe liegt in einem CSS-3D-Rahmen:
  `rotateX(52deg) rotateZ(var(--angle))`; Pins werden mit
  `rotateZ(calc(-1 * var(--angle))) rotateX(-52deg)` aufgerichtet.
- Ziehen dreht, Mausrad/Pinch zoomt, Doppelklick setzt zurück.
- Tastatur: Pfeile drehen, `+`/`-` zoomen, `/` fokussiert die Suche,
  `Enter` öffnet den Pin, `Escape` schließt die Detailkarte.
- `prefers-reduced-motion`: keine Einfahr-Animation, aber die vom Nutzer
  gesteuerte Drehung bleibt erhalten.
- Kein WebGL. Das läuft auf alten Handys, am TV und ohne shader.

**Suchen und finden:**

- Suchfeld über Name, Kategorie, Stadtteil und Tags; Umlaute werden
  normalisiert (`straße` = `strasse`, `böckingen` = `boeckingen`).
- Trefferliste mit Entfernung zur Kartenmitte, nicht mit erfundenen Zeiten.
- Ein Treffer setzt den Pin in den Fokus, dreht die Scheibe zum Pin und
  öffnet die Detailkarte.
- Filter: „Persönlich“, „Kultur“, „Draußen“, „Nacht“, „Saisonal“.
- Die Suche ist auch das Spiel: „Finde die Laube in zwei Zügen“; die Karte
  würfelt keine Namen, sie zeigt echte Orte.

**TV und Handy:**

- TV: große Karte, alle öffentlichen Pins, Fokusring, Detailkarte.
- Handy: dieselbe Karte, aber nur eigene Auswahl und eigene Fahrt; keine
  fremde Lösung, keine fremden Pins während einer offenen Runde.
- Bei „Wo liegt was?“ bleibt die Lösung bis zur Auflösung am TV.

## 6. Assets

Alles unter `public/images/world/` und `public/icons/world/`.

### 6.1 Fotos

| Asset | Größe | Zweck |
|---|---|---|
| `places/<id>-1280.webp` | 1280 × 800 | Detailkarte, TV |
| `places/<id>-640.webp` | 640 × 400 | Handy, Liste |
| `places/<id>-thumb.webp` | 320 × 200 | Suche, Pin-Vorschau |
| `incoming/laube.jpg` | Original | Rohmaterial, wird nie ausgeliefert |
| `incoming/bukowski.jpg` | Original | Rohmaterial |
| `incoming/marstall.jpg` | Original | nur Erinnerungsfoto, kein Pin |

Die drei Chat-Fotos müssen als Dateien im Workspace liegen, bevor sie
verarbeitet werden. Sie werden nicht aus dem Chat hotlinked. Für die neun
öffentlichen Orte werden Wikimedia-Commons-Fotos mit Quelle, Lizenz und
Autor verwendet; die bestehenden Credits bleiben erhalten.

### 6.2 Karte

| Asset | Format | Zweck |
|---|---|---|
| `base/region-base.webp` | 1920 × 1280 | bemalte Diorama-Fläche |
| `base/region-lines.svg` | Vektor | Straßen, Neckar, Wege, beschriftbar |
| `base/region-shadow.webp` | 1920 × 1280 | Tiefe unter der Scheibe |
| `base/region-labels.svg` | Vektor | Stadtteile, Flüsse, Weinberge |
| `atmosphere/dust.webp` | 1024 × 1024 | optionale Staub/Abend-Textur |

### 6.3 Pins und Zustände

Sechs Kategorien × drei Zustände = 18 kleine SVGs:

- `pin-night`, `pin-culture`, `pin-food`, `pin-outdoor`, `pin-sight`,
  `pin-seasonal`
- je `default`, `focus`, `found`

Jeder Pin hat eine Form, nicht nur eine Farbe: Kreis, Raute, Stern, Tropfen,
Quadrat, Sechseck. Das ist auch die Farbsehschwäche-Absicherung.

### 6.4 Detailkarten

`cards/<id>.webp` (1200 × 675) für die große Ortskarte: Foto, Name,
„gute Zeit“, „schlechte Zeit“, ein Satz Geschichte. Keine Textwüste; maximal
zwei Sätze plus zwei Zeit-Badges.

## 7. FamilieParty-Stadtkarte

Die 20 Felder bleiben als Spielfelder erhalten, damit Rundenlänge, Abkürzungen
und Balance nicht neu erfunden werden. Geändert wird der Inhalt:

- Jedes Feld referenziert einen Ort aus `places.json` oder ein bewusstes
  Ereignis („Begegnung“, „Schlüssel“, „Shop“).
- Die erfundenen Ortsnamen verschwinden. „Hafen“, „Radweg am Kanal“ und
  „Theresienwiese“ werden durch echte Orte oder klar benannte Ereignisse
  ersetzt.
- Die TV-Karte wird dieselbe 2.5D-Scheibe; die 20 Felder liegen als Pfad
  darauf. Die Spielfigur läuft sichtbar von Pin zu Pin.
- Die alten `CITY_FIELDS`-Texte bleiben nicht als zweite Wahrheit. Es gibt
  nur noch `places.json` plus `board.ts` für die Reihenfolge.

Offene Balance-Frage: Wenn ein Ort zu weit außerhalb liegt (Schwetzingen),
wird er kein Feld. Die Karte bleibt im Neckarraum; Marstall ist nur Foto.

## 8. Etappen mit Abnahmekriterien

### M0 – Dieser Plan

- Entscheidungen stehen.
- Ortsliste und Zeiten sind geprüft.
- Kein Code geändert.

### M1 – Daten und Fotos

- `data/world/places.json` mit 10 Pins, 1 pinlosen Saison-Ort und 1 Foto ohne Pin.
- Jeder Ort hat Koordinaten, Quelle, `checkedAt`, Foto und Credit.
- Die drei privaten Fotos sind als Dateien vorhanden und beschnitten.
- Die vier bekannten Fotofehler sind ersetzt.
- Tests: Schema, eindeutige IDs, Koordinaten im Neckarraum, Dateien
  existieren, keine zwei Orte mit derselben ID.
- **Fertig, wenn** `npx vitest run` grün ist und ein Datenreport die 10 Pins
  ausgibt.

### M2 – Weltkarte 2.5D

- `WorldDiorama` rendert die runde Scheibe, dreht 360°, zoomt, sucht.
- Pins bleiben aufrecht, Fokusring ist sichtbar, Detailkarte öffnet.
- Tastatur und `prefers-reduced-motion` funktionieren.
- 320 px und 390 px ohne horizontalen Überlauf.
- **Fertig, wenn** die Karte in „Wo liegt was?“ läuft und ein Screenshot
  die gedrehte Scheibe mit Pins zeigt.

### M3 – FamilieParty-Stadtkarte

- 20 Felder referenzieren echte Orte/Ereignisse.
- TV zeigt dieselbe Scheibe, Spielfigur und Fortschritt.
- Keine doppelte Ortsliste; `CITY_FIELDS` liest aus `places.json`.
- **Fertig, wenn** eine vollständige Runde visuell und in Tests durchläuft.

### M4 – Assets und Feinschliff

- Alle 18 Pins, Basiskarte, 11 Detailkarten.
- Fotos < 250 KB, Karte < 600 KB gesamt, keine Layoutsprünge.
- Kontrast, Alt-Text, Credits, Quellen.
- **Fertig, wenn** die Bildliste vollständig ist und der Build 0 ist.

### M5 – Review und Verifikation

- ECC-Review aus frischem Kontext.
- `npx tsc --noEmit`, `npx vitest run`, `npm run build` alle 0.
- Screenshots: Karte gedreht, Suche, Detailkarte, FamilieParty-Runde.
- **Fertig, wenn** die Screenshots zeigen, was der Plan verspricht.

## 9. Tests, die wirklich wehtun

1. Jeder Pin liegt innerhalb der Kartengrenzen und auf der richtigen
   Stadtseite; kein Pin schwimmt im Neckar.
2. Jeder Suchbegriff findet genau die erwarteten Orte; Umlaute und
   Schreibweisen werden normalisiert.
3. Drehen ändert keine Koordinaten; ein Pin bleibt nach 360° an derselben
   Stelle.
4. Fokusring ist nach Tastaturdrehung sichtbar; `Escape` schließt die
   Detailkarte und gibt den Fokus zurück.
5. Bei 320/390 px gibt es keinen horizontalen Überlauf; die Karte bleibt
   bedienbar, Pins überlappen nicht unlesbar.
6. Jedes Foto hat eine Quelle; private Fotos ohne Freigabe erscheinen nicht
   im öffentlichen Build.
7. Marstallstraße 49E hat keinen Pin und erscheint in keiner Suche als Ort.
8. Die FamilieParty-Karte hat weiterhin 20 Felder und eine gültige
   Reihenfolge; kein Feld zeigt „Unbekannter Ort“.

## 10. Was ich als Nächstes von dir brauche

1. **Die drei Fotos als Dateien** im Workspace (oder erneut als Upload mit
   Dateipfad), damit sie verarbeitet werden können.
2. **Freigabe für die neun bekannten Orte** oder Austausch einzelner Orte.
3. **Freigabe für die privaten Fotos** (Laube, Bukowski, Marstall) im
   öffentlichen Build. Falls nicht: private Fotos nur lokal, öffentliche
   Karte ohne diese Bilder.
4. **Bestätigung der Reihenfolge:** M1 Daten/Fotos → M2 Weltkarte →
   M3 FamilieParty. Erst danach beginnt die Umsetzung.

Bis dahin bleibt der Code unangetastet.
