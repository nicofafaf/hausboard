# FamilieParty – Stand und Prüfstand

Stand: 10. Dezember 2026

## Paket 12 – ein Kern, keine Parallelwelt (10. Dezember 2026)

Der lokale v2-Brettabend ist entfernt. Live bleibt nur der Raum mit Code:
`logic.ts` führt die Partie, `board-graph.ts` liefert den Weg, `lib/games/engine.ts`
und `lib/games/runtime.ts` halten den Raum. `/familieparty/brett` leitet auf
`/familieparty`; die Partie läuft unter `/spiele/familieparty/[code]` und
`/spiele/familieparty/[code]/tv`.

Gelöscht wurden `lib/familieparty/board-engine.ts`, `game-v2.ts`,
`economy-v2.ts`, `items-v2.ts` und `duel.ts` (nur vom v2-Kern benutzt) sowie
`components/familieparty/v2/` mit seinen fünf Komponenten und fünf CSS-Dateien.
Die zugehörigen Tests `board-engine.test.ts`, `game-v2.test.ts`,
`economy-v2.test.ts` und `duel.test.ts` sind mit ihrem Code entfallen.
`full-run.test.ts` bleibt: Er prüft den lebenden Kern über `logic.ts`.

Prüfung: `rg "game-v2|board-engine|economy-v2|items-v2|familieparty/v2"` findet
außerhalb von `docs/` keinen Treffer. Die vier Routen liefern 200 oder eine
gewollte Weiterleitung. Der Gesamtlauf und die Screenshots stehen unten im
Abschnitt „Paket 12 – Gesamtabnahme“.

## Paket 12 – Gesamtabnahme (10. Dezember 2026)

Die volle Partie lief in Raum **4831** mit vier Personen (Ada, Bo, Cy, Di) über
sieben Runden von der Lobby bis zur Siegerehrung. Bo gewann mit 1 Schlüssel und
48 Talern; Cy, Ada und Di folgten. TV und Pad liefen über die echten Routen,
ausgelöst über die Dev-Route.

| Prüfung | Ergebnis | Beleg |
| --- | --- | --- |
| Testsuite | **Ja** – 132 Dateien, 964 Tests grün | `npx vitest run` |
| Typen und Build | **Ja** – 0 / 0 | `npx tsc --noEmit`, `npm run build` |
| TV-Lesbarkeit | **Ja** – 0 Verstöße gegen 28/16 px bei 1280×720 | Cloud-Browser, DOM-Messung wie `qa.mjs` |
| Handy-Ziele | **Ja** – 0 Verstöße gegen 44 px bei 390×844 und 320×568 | Cloud-Browser, DOM-Messung |
| fps im Zug | **Ja** – 58,8 / 60,2 fps bei 1280 / 1920; volle Seite 60,4 / 60,3 | `requestAnimationFrame`, 5 s |
| Dreiecke | **Ja** – 60.814 TV, 0 Handy; 32 Draw Calls | `data-triangles`, Pad ohne Canvas |
| 3-Sekunden-Lesetest | **Nein** – kein Protokoll mit fünf Personen in diesem Lauf | nicht durchgeführt |
| Gleichstand | **Ja** – geteilter Platz 1 möglich | `lib/familieparty/rangfolge.test.ts` |
| Handkarten geheim | **Ja** – 0 Kartennamen im TV-DOM vor dem Ausspielen | Cloud-Browser |
| WebGL aus | **Ja** – 2D-Fallback mit 24 Figuren, Wurf löst `.fp-zug` aus | Cloud-Browser |
| Kein toter Kern | **Ja** – 0 Treffer außerhalb `docs/` | `rg` |
| `qa.mjs`-Gesamtlauf | **Nein** – lokaler Chromium startet nicht (`libglib-2.0.so.0`) | Cloud-Browser-Ersatz, Bericht unter `artifacts/qa/2026-12-10-paket12/bericht.md` |

Screenshots (alle angesehen):

- `docs/screenshots/familieparty-12-01-lobby.png` – Lobby, 4 Personen, Raum 4831.
- `docs/screenshots/familieparty-12-02-zug.png` – Zugphase, Kontrollbild aus Raum 7035; die Zugphase der vollen Partie zeigt `12-03`.
- `docs/screenshots/familieparty-12-03-feld.png` – Feldaktion in Raum 4831.
- `docs/screenshots/familieparty-12-04-duell.png` – Duell-Overlay.
- `docs/screenshots/familieparty-12-05-minispiel.png` – Minispiel-Kartenwahl.
- `docs/screenshots/familieparty-12-06-finale.png` – Finale Schleuse Horkheim.
- `docs/screenshots/familieparty-12-07-siegerehrung.png` – Siegerehrung.
- `docs/screenshots/familieparty-12-08-fallback.png` – 2D-Fallback 1280×720.
- `docs/screenshots/familieparty-12-09-tv-1920.png` – TV 1920×1080.
- `docs/screenshots/familieparty-12-10-pad-390.png` – Pad 390×844.

Grenzen: Der lokale `qa.mjs`-Lauf ist wegen der fehlenden Systembibliothek
ausgefallen; die Cloud-Prüfungen ersetzen ihn nur teilweise. Kontrast,
Tab-Reihenfolge und die vollständige Runner-Serie fehlen. Ein 3-Sekunden-Lesetest
mit fünf Personen wurde nicht durchgeführt.

## Umstellung auf den Weg-Graphen (A–D)

| Teil | Inhalt | Commit |
| --- | --- | --- |
| A | Knoten-IDs und Übersetzung zwischen Brettindex und Graph (`board-position.ts`), `CITY_FIELDS` aus dem Graphen | `af9d133` |
| B | Bewegung über `boardAdvance`, Gabelungsstopp, Abkürzungskosten, Taler-Verdopplung in den letzten fünf Runden | `f97f60b` |
| C | Phase `gabelung`, serverseitige Wegwahl, Public-State und 12 Junction-Tests | `0077c30` |
| D | Graphbrett mit SVG-Kanten, Feld-für-Feld-Animation, Kamera, Gabelung an Pad und TV, Tastaturbedienung | `303c3d9` |

Alle vier Commits liegen auf `origin/main`. `logic.ts` wurde für den Prüflauf nicht umgebaut.

## Automatischer Komplettlauf

`lib/familieparty/full-run.test.ts` spielt eine vollständige Partie ohne Browser:
zwei Personen, 15 Minuten, fünf Runden, feste Würfelfolge, Minispiele über ihre
Deadlines, eine manuelle Finale-Eingabe und der Rest automatisch.

Der Test prüft:

- alle fünf Runden bis `phase === "ergebnis"` und `finale.status === "ergebnis"`;
- alle fünf Viertel auf den tatsächlich gelaufenen Pfaden
  (`boeckingen`, `heilbronn`, `horkheim`, `neckarsulm-mitte`, `neckarsulm-sued`);
- mindestens zwei Gabelungsentscheidungen;
- ein Nachtfeld;
- eine Taler-Verdopplung mit +6 statt +3 (in einer Fünf-Runden-Partie zählt jede Runde zur Schlussphase);
- einen Shop-Kauf (Fahrkarte, danach im Gepäck);
- mindestens drei Glücksrunden;
- einen manuellen Finaltreffer, zwei Ergebniszeilen und mindestens eine Gewinner-ID;
- beide Figuren auf `local-schleuse-horkheim`.

Aufruf:

```bash
npx vitest run lib/familieparty/full-run.test.ts --reporter=verbose
```

Ergebnis: grün.

## Browserlauf

Gespielt wurde ein Raum mit zwei Personen (15 Minuten, 5 Runden) auf der
Preview, Pad-Ansicht bei 390 px. Der Lauf wurde nach einem Runner-Neustart
wiederholt; der zweite Lauf enthält den Shop-Kauf.

Belegt:

- fünf Runden bis zur Siegerehrung, inklusive Finale an der Schleuse;
- Shop in Runde 1 betreten und Fahrkarte für 5 Taler gekauft
  (`lastShop: { itemId: "fahrkarte", round: 1 }`, Gepäck `1/3`);
- Gabelungen im Browser bedient (Stadtpark und Bukowski, jeweils Hauptweg);
- Nachtfeld: im ersten Browserlauf wartete in Runde 5 „Nacht am Neckar“;
- fünf Glücksrunden im Album, davon vier verschiedene Spiele
  (Blind-Stopp fein, Merkfolge, Schleusen-Wärter, Schätzen nah dran, Schätzen);
- Finale mit einem manuellen Treffer, Siegerehrung mit Platz 1/2 und „Nochmal“.

Screenshots (außerhalb des Repositories in `artifacts/`):

- `fp-browser-round-2.png` bis `fp-browser-round-5.png` – Rundenstände des ersten Laufs;
- `fp-browser-finale.png` und `fp-browser-result.png` – Siegerehrung des ersten Laufs;
- `fp-browser-shop.png` – Shop-Kauf;
- `fp-browser-run2-round2.png` bis `fp-browser-run2-round5.png` – Rundenstände des Laufs mit Shop;
- `fp-browser-run2-finale.png` – Finale des zweiten Laufs;
- `fp-browser-run2-result.png` – Siegerehrung des zweiten Laufs;
- `fp-junction-pad2.png`, `fp-junction-320b.png`, `fp-junction-tv2.png` – Gabelung auf Pad, 320 px und TV.

## Gefundene Fehler

Im Spiel selbst trat kein Regel- oder Bewegungsfehler auf. Die Anpassungen
betrafen ausschließlich den neuen Test: falscher Zugriff auf das Finalergebnis,
veraltetes `lastField` während einer Gabelung und eine Würfelfolge, die die
Gabelung zwar traf, aber das Nachtfeld verfehlte. Der Test ist als
Regressionsschutz eingecheckt.

## Prüfungen

| Befehl | Ergebnis |
| --- | --- |
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 875 Tests in 90 Dateien grün |
| `npm run build` | 0 |

## Nicht geprüft

- Kein Deploy, keine Änderung an Assets, `catalog.ts` oder `deck.ts`.
- Der Browserlauf wurde auf dem Pad bei 390 px gefahren; das Brett selbst wurde
  separat auf Pad, 320 px und TV geprüft, nicht in jeder Runde des Komplettlaufs.
- Die In-Memory-Räume überleben keinen Runner-Neustart. Der zweite Lauf musste
  deshalb neu gestartet werden; die Screenshots und der Node-Test bleiben die
  belastbaren Belege.
- Kein vollständiger Durchlauf auf einem echten Zweitgerät; die zweite Person
  wurde über eine bestehende Sitzung im selben Browser ausgeführt.

## Etappe 1 – die ersten sechs Katalogkarten

Die ersten sechs der 30 Katalogkarten sind gebaut, im Katalog als
`implemented: true` markiert und über `FAMILY_MINIGAME_IDS` im Modulbestand.
Alle sechs sind Zeitspiele mit Punkten je Spieler; die Übung läuft am TV als
echte gemeinsame Runde und zählt nicht.

| Karte | Datei | Form | Dauer | Wertung |
| --- | --- | --- | --- | --- |
| 01 Hafen-Blitz | `minigame-01-hafen-blitz.ts` | Zeit | 8 s | Treffer minus Fehltipps; Grün tippen, Rot stehen lassen |
| 02 Zahlenjagd am Campus | `minigame-02-zahlenjagd-campus.ts` | Zeit | 10 s | Treffer; Stufe nach Runde: Suchen → Differenz → Produkt, Fehltipp 200 ms Sperre |
| 03 Merkfolge an der Kilianskirche | `minigame-03-merkfolge-kilianskirche.ts` | Zeit | 13 s | Länge der längsten fehlerfreien Folge, ein Schritt ≥ 600 ms |
| 04 Neckarturm: Wie weit? | `minigame-04-neckarturm-wie-weit.ts` | Schätzen | 10 s | kleinste Abweichung zur echten Strecke in Metern |
| 05 Altstadt: Wo war das? | `minigame-05-altstadt-wo-war-das.ts` | Schätzen | 12 s | Feldabstand im 5×4-Raster, kleinste Summe |
| 06 Rathaus: Sortieren | `minigame-06-rathaus-sortieren.ts` | Zeit | 15 s | richtige Nachbarschaftspaare, „Fertig“ in der Zeit gibt ein Paar Bonus |

### Was außerdem entstand

- `minigames/karten-common.ts`: gemeinsame Helfer (Kopie, Zufallszugriff,
  TV-/Handy-Grundsicht, Feldbeschriftung) statt sechsmal derselben Funktion.
- `data/familieparty/orts_fotos.json`: der Ortsfoto-Katalog für Karte 05.
- `catalog.ts`: sechs neue Meta-Einträge mit `practiceMs` (15 s für A/B,
  20 s für D) und `implemented: true` für genau diese sechs Karten; die
  Übungsdauer der Legacy-Karten bleibt unverändert.
- `framework.ts`: die sechs IDs im Modulbestand; `games.ts`: Registrierung
  über `KARTEN_MODULES`, je Karte eine eigene Datei.
- `deck.ts`: `implementedCatalogCards()` und `planEtappe1Deck()` legen die
  fertigen Karten mit dem Modus ihrer Karte ins Deck; die Gewichtung bleibt
  die von `planFamilyPartyDeck`, Bildkarten ohne Foto fallen heraus.
- Handy: neue Modi `grid` (Rasterflächen, 320 px vier Spalten) und `range`
  (Schieberegler plus großer Bestätigen-Knopf), `sequence` mit eigener
  Feldzahl, `choice` als große Trefferflächen.
- TV: lizenziertes Foto mit Bildnachweis über dem Raster, flachere Kacheln
  für fünf Spalten.
- Der frühere lokale Brettabend (`v2/MinigameHeat.tsx`) bekam Raster und
  Regler für die neuen Karten. Mit Paket 12 ist diese Parallelwelt entfernt;
  die Karten laufen nur noch im Raum mit Code.

### Tests

| Test | Inhalt |
| --- | --- |
| `minigame-01-hafen-blitz.test.ts` | Signalfolge, Treffer/Fehltipp, Wertung, Übung ohne Wertung und Rekord |
| `minigame-02-zahlenjagd-campus.test.ts` | Feld, 200-ms-Sperre, kein Doppeltreffer, Stufen nach Runde, Übung ohne Wertung |
| `minigame-03-merkfolge-kilianskirche.test.ts` | Vormachen, Verlängerung, Fehler, Übung ohne Wertung |
| `minigame-04-neckarturm-wie-weit.test.ts` | eine Schätzung je Person, Abweichung, Auflösung, Übung ohne Wertung |
| `minigame-05-altstadt-wo-war-das.test.ts` | Fotokatalog, Feldabstand, Bildnachweis, Übung ohne Wertung |
| `minigame-06-rathaus-sortieren.test.ts` | Sortieren, Nachbarschaftspaare, Fertig-Bonus, Übung ohne Wertung |
| `karten-partie.test.ts` | vollständige Partie mit allen sechs neuen Karten bis zur Siegerehrung |
| `deck.test.ts` | Etappe-1-Deck zieht nur fertige Karten, jede Karte belegt ein Feld, Bildkarte nur mit Foto |
| `catalog-v2.test.ts`, `minigame-pool.test.ts`, `choice.test.ts` | Katalogstand und Zählungen (37 Module) nachgezogen |

### Screenshots

In `docs/screenshots/`, je Karte am TV mit 1280 × 720 und am Handy mit
390 × 844 und 320 × 568:

`karte-01-hafen-blitz-…`, `karte-02-zahlenjagd-campus-…`,
`karte-03-merkfolge-kilianskirche-…`, `karte-04-neckarturm-wie-weit-…`,
`karte-05-altstadt-wo-war-das-…`, `karte-06-rathaus-sortieren-…`
(jeweils `-tv-1280.png`, `-pad-390.png`, `-pad-320.png`).

### Prüfungen

| Befehl | Ergebnis |
| --- | --- |
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 892 Tests in 97 Dateien grün |
| `npm run build` | 0 |

### Gefundener Fehler

`lesson.test.ts` lief in eine Endlosschleife: Das Zahlenfeld füllte seine
Kacheln per Zurückweisen auf, und ein konstanter Zufallswert lieferte immer
dieselbe, schon belegte Zahl. `buildCampusCells` läuft jetzt in festen
Siebenerschritten durch 12–99; `minigame-02-zahlenjagd-campus.test.ts` hält
den Fall mit einem festen Zufallswert als Regression fest.

### Grenzen dieser Runde

- Die Screenshots entstanden im echten Raum-Pad und Raum-TV. Damit jede Karte
  sicher dran kam, startete eine temporäre Entwicklungsroute die jeweilige
  Karte; die Route ist wieder gelöscht und nicht im Commit.
- Es gab kein `orts_fotos.json` im Projekt. Der Katalog nutzt deshalb die
  bereits lizenzierten Fotos aus `data/wo-liegt-was/places.json` (Quelle,
  Lizenz, Urheber und URL je Zeile). Das Zielfeld im Raster ist redaktionell
  gesetzt. Fehlt ein Bild oder ein Nachweis, fällt die Zeile beim Laden heraus
  und die Karte fällt aus dem Deck – ein Platzhalterbild gibt es nicht.
- Geprüft wurde am selben Rechner (TV 1280, Handy 390 und 320). Ein echtes
  Zweitgerät und ein Deploy waren nicht Teil dieser Runde.

## Etappe 2 – Karten 07 bis 12

Die Karten 07 bis 12 sind gebaut, im Katalog als `implemented: true` markiert
und über `FAMILY_MINIGAME_IDS` im Modulbestand. Zwölf der 30 Katalogkarten sind
damit spielbar; die Deck-Gewichtung blieb unverändert.

| Karte | Datei | Form | Dauer | Wertung |
| --- | --- | --- | --- | --- |
| 07 Stadtgalerie: Farbcode | `minigame-07-stadtgalerie-farbcode.ts` | Zeit | 10 s | richtig gefüllte Lücken; die längste Serie entscheidet den Gleichstand |
| 08 Neckarsteg: Pegel | `minigame-08-neckarsteg-pegel.ts` | Schätzen | 10 s | kleinste Abweichung zum Stand nach Ablauf der Zeit in Zentimetern |
| 09 Deutschhof: Was passt nicht? | `minigame-09-deutschhof-was-passt-nicht.ts` | Zeit | 8 s | gefundene falsche Motive; ein Fehltipp kostet 200 ms Sperre |
| 10 Wartberg: Höhenblick | `minigame-10-wartberg-hoehenblick.ts` | Schätzen | 10 s | kleinste Abweichung zur belegten Bauwerkshöhe |
| 11 Theresienwiese: Lückenlauf | `minigame-11-theresienwiese-lueckenlauf.ts` | Zeit | 8 s | bester von drei Versuchen; Lückenmitte bringt den Bonus |
| 12 Schleuse: Torpuzzle | `minigame-12-schleuse-torpuzzle.ts` | Zeit | 12 s | Zeit, bis alle drei Ringe gleichzeitig auf ihren Marken sitzen |

Übungsrunden: 15 s für die Zeitspiele, 20 s für die beiden Schätzspiele. Die
Übung läuft gemeinsam am TV, zählt keine Taler und schreibt keinen Rekord.

### Belegte Zahlen statt Platzhalter

- **Karte 08** nutzt den Pegel HEILBRONN SCHLEUSE UP (Neckar-km 113,3,
  Pegelnullpunkt 148,82 m ü. NHN) mit dem am 07.12.2026 veröffentlichten Stand
  von 218 cm. Quelle: PEGELONLINE der Wasserstraßen- und Schifffahrtsverwaltung
  des Bundes, Datenlizenz Deutschland – Zero 2.0. Die Hochwassergrenze ist der
  Meldewasserstand 500 cm des HMO-Pegels Lauffen/Neckar (HMO-Nr. 24), der an die
  Integrierte Leitstelle Heilbronn meldet – Quelle: Hochwassermeldeordnung
  Baden-Württemberg, Fassung 1. April 2025. Der Anstieg innerhalb der zehn
  Sekunden ist Spielrahmen, kein Messwert, und steht so im Code.
- **Karte 10** schätzt nur Höhen, die belegt sind: Kiliansturm 62 m (Stadt
  Heilbronn, Tourismus), Wartbergturm ca. 22,5 m (Wikipedia, Liste der
  Baudenkmäler in Heilbronn), Neckarturm rund 45 m (goruma, Heilbronn). Die
  Quelle steht am TV unter der Auflösung.
- **Karte 07 und 09** arbeiten ohne Bilder: Formen und Motivnamen stehen als
  Text im DOM. Die Motive in Karte 09 sind echte Orte und Dinge aus Heilbronn
  und dem Umland.

### Was außerdem entstand

- `types.ts`: sechs IDs, `unit` an der Handy-Aufgabe (Karte 08 schätzt in
  Zentimetern, Karte 10 in Metern).
- `FamiliePartyPad.tsx`: Regler zeigt die Einheit der Karte an, statt überall
  Meter anzunehmen.
- `app/familieparty.css`: Raster mit sechs, sieben und zehn Spalten; lange
  Motivnamen brechen im Knopf um; bei 320 px kleinere Schrift, damit die
  Trefferflächen mindestens 44 px bleiben.

### Tests

| Test | Inhalt |
| --- | --- |
| `minigame-07-stadtgalerie-farbcode.test.ts` | ein Tipp je Muster, Trefferzählung, Serie, Übung ohne Wertung |
| `minigame-08-neckarsteg-pegel.test.ts` | belegter Startstand, Zielstand, Abweichung, Einheit cm, Übung ohne Wertung |
| `minigame-09-deutschhof-was-passt-nicht.test.ts` | 200-ms-Sperre nach Fehltipp, Treffer, Raster am Handy, Übung ohne Wertung |
| `minigame-10-wartberg-hoehenblick.test.ts` | belegte Höhen, Abweichung, Regler bis 400 m, Übung ohne Wertung |
| `minigame-11-theresienwiese-lueckenlauf.test.ts` | Zeigerstellung, bester von drei Versuchen, kein vierter Versuch, Übung ohne Wertung |
| `minigame-12-schleuse-torpuzzle.test.ts` | Einrasten auf der Marke, Sperre bei Fehltipp, Zeit bis Tor offen, Übung ohne Wertung |
| `karten-partie.test.ts` | zwei vollständige Partien: eine mit den sechs Karten aus Etappe 1, eine mit den sechs aus Etappe 2 |
| `minigame-pool.test.ts`, `choice.test.ts`, `catalog-v2.test.ts` | Zählungen nachgezogen: 43 Module im Pool, 17 Zeit / 8 Rennen / 7 Überleben / 11 Schätzen, zwölf fertige Karten |

Die Partie mit allen zwölf Karten in einem Lauf endet nach achtzehn Feldern an
der Schleuse; deshalb laufen die zwölf Karten als zwei vollständige Partien,
damit jede Karte wirklich auf den Tisch kommt.

### Screenshots

In `docs/screenshots/`, je Karte am TV mit 1280 × 720 und am Handy mit
390 × 844 und 320 × 568:

`karte-07-stadtgalerie-farbcode-…`, `karte-08-neckarsteg-pegel-…`,
`karte-09-deutschhof-was-passt-nicht-…`, `karte-10-wartberg-hoehenblick-…`,
`karte-11-theresienwiese-lueckenlauf-…`, `karte-12-schleuse-torpuzzle-…`
(jeweils `-tv-1280.png`, `-pad-390.png`, `-pad-320.png`).

### Prüfungen

| Befehl | Ergebnis |
| --- | --- |
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 905 Tests in 103 Dateien grün |
| `npm run build` | 0 |

### Grenzen dieser Runde

- Die Screenshots entstanden wieder über eine temporäre Entwicklungsroute, die
  die jeweilige Karte direkt startet; die Route ist gelöscht und nicht im
  Commit.
- Die Hochwassermarke liegt bei 500 cm und damit außerhalb der 300-cm-Skala.
  In Etappe 3 nachgezogen: Sie steht jetzt als beschriftete Marke am rechten
  Bandrand („Hochwasser (500 cm, außerhalb der Skala)“), der echte Wert steht
  zusätzlich in der Auflösung.
- Geprüft wurde am selben Rechner (TV 1280, Handy 390 und 320), kein
  Zweitgerät, kein Deploy, kein Push.

## Etappe 3 – Karten 13 bis 17, die Teamspiele

Die fünf Teamkarten sind gebaut, im Katalog als `implemented: true` markiert und
über `FAMILY_MINIGAME_IDS` im Modulbestand. 17 der 30 Katalogkarten sind damit
spielbar; die Deck-Gewichtung blieb unverändert.

| Karte | Datei | Form | Dauer | Wertung |
| --- | --- | --- | --- | --- |
| 13 Neckarsteg: Doppelpass | `minigame-13-neckarsteg-doppelpass.ts` | Zeit | 12 s | längste Ballwechsel-Serie des Teams; Takt 800 ms, also nie unter 600 ms |
| 14 NSU-Museum: Zwillingsblick | `minigame-14-nsu-museum-zwillingsblick.ts` | Zeit | 12 s | richtige Paare in vier Runden à 3 s; einer sieht das Motiv, der andere sechs Auswahlmotive |
| 15 Stadtgalerie: Team-Tresor | `minigame-15-stadtgalerie-team-tresor.ts` | Zeit | 12 s | geöffnete Stellen von sechs; gerade Stellen links, ungerade rechts, Fehltipp kostet 300 ms |
| 16 Hafen: Lotsen | `minigame-16-hafen-lotsen.ts` | Zeit | 12 s | Strecke bis zum Anleger (120 m); jede Bake in der eigenen Spur kostet 600 ms Halt |
| 17 Marktplatz: Marktstand | `minigame-17-marktplatz-marktstand.ts` | Zeit | 10 s | richtig gerechnete Beträge in drei Runden à 3,3 s; je Team zählt nur die schnellste richtige Antwort |

### Punkte gehen ans Team, nicht an Einzelne

Alle fünf Karten merken sich Modus und Teamzuordnung im eigenen Zustand
(`teamSetup`) und werten über `scoreCard`: im Modus `team` läuft die Wertung
durch `scoreFlagship`, sodass alle Mitglieder denselben Award bekommen und
`winnerIds` das ganze Team nennt. Im Modus `ffa` bleibt es bei `scoreRows`.
Karte 13 und 17 rechnen die Teamserie bzw. die Treffer aus den Eingaben aller
Mitglieder, damit auch die Person punktet, die selbst nichts getippt hat.

`teamMembersOf` und `teamRoleOf` arbeiten allein aus der Teamzuordnung – so
kommt auch `input` ohne Spielerliste aus. Ohne zweites Handy ist die Rolle
`solo`: dieselbe Person sieht und bedient beides, die Runde endet mit der
Serverzeit statt zu hängen. Das prüft `minigame-team.test.ts` für alle fünf
Karten.

Übungsrunden: 15 s für Karte 13 und 17, 20 s für 14, 15 und 16. Die Übung läuft
gemeinsam am TV, zählt keine Taler und schreibt keinen Rekord.

### Barrierefreiheit

- **Karte 14** zeigt Motiv und Auswahl zusätzlich am TV, damit auch ohne
  Sprechen lösbar ist, wer nicht sprechen kann oder will.
- **Karte 16** legt die Karte bewusst nur auf ein Handy; das Steuerhandy sieht
  sie nicht. Dafür stehen die Hindernisse am TV als Text („Bake 35 m voraus,
  Mitte“), sodass eine sehbehinderte Person am TV mitlesen kann.
- **Karte 17** zeigt den Kassenbon schon während der Aufgabe als Kontrolle; die
  Bonzeilen ergeben denselben Betrag wie die Münzen (4,90 €, 3,25 €, 5,00 €).

### Was außerdem entstand

- `karten-common.ts`: `teamSetup`, `scoreCard`, `teamMembersOf`, `teamRoleOf`;
  `shuffle` bleibt auch bei `random() === 1` im Feld.
- `types.ts`: fünf IDs, Ton `mark` für beschriftete Marken am Rasterrand,
  `layout: "keys"` für ein schmales Ziffernfeld.
- `FamiliePartyPad.tsx`: `keys` hält zehn Ziffern auch bei 320 px in zwei Reihen.
- `app/familieparty.css`: Stil für die Marke am Bandrand; große Motivflächen
  brechen bei 320 px um, statt Text abzuschneiden.
- **Karte 08 (Nacharbeit):** Die Hochwassergrenze ist jetzt eine beschriftete
  Marke am rechten Bandrand des 300-cm-Bands; der echte Wert (500 cm) steht
  weiterhin in der Auflösung.

### Tests

| Test | Inhalt |
| --- | --- |
| `minigame-13-neckarsteg-doppelpass.test.ts` | Takt über 600 ms, Serie aus den Tipps beider Personen, zu später Tipp bricht die Serie |
| `minigame-14-nsu-museum-zwillingsblick.test.ts` | Motiv auf einem Handy, sechs Motive auf dem anderen, Motiv und Auswahl am TV, richtige Paare |
| `minigame-15-stadtgalerie-team-tresor.test.ts` | eigene Stellen je Hälfte, 300-ms-Sperre nach Fehltipp, offene Stellen am TV |
| `minigame-16-hafen-lotsen.test.ts` | Bake stoppt das Boot, Spurwechsel bringt es bis zum Anleger, Karte nur auf einem Handy, Hindernisse als Text am TV |
| `minigame-17-marktplatz-marktstand.test.ts` | Münzen ergeben die Bonbeträge, nur die schnellste richtige Antwort je Team zählt, gleiches Ziffernfeld auf beiden Handys |
| `minigame-team.test.ts` | Punkte gehen an das Team statt an die Person mit der Eingabe; ohne zweites Handy endet jede der fünf Karten sauber; Übungsrunden schreiben keinen Rekord |
| `minigame-08-neckarsteg-pegel.test.ts` | Marke am Bandrand mit 500 cm und „außerhalb der Skala“ |
| `minigame-pool.test.ts`, `choice.test.ts`, `catalog-v2.test.ts`, `deck.test.ts` | Zählungen nachgezogen: 48 Module im Pool, 22 Zeit / 8 Rennen / 7 Überleben / 11 Schätzen, 17 fertige Karten, 13 offen |

### Screenshots

In `docs/screenshots/`, je Karte am TV mit 1280 × 800 und am Handy mit
390 × 844 und 320 × 568:

`karte-13-neckarsteg-doppelpass-…`, `karte-14-nsu-museum-zwillingsblick-…`,
`karte-15-stadtgalerie-team-tresor-…`, `karte-16-hafen-lotsen-…`,
`karte-17-marktplatz-marktstand-…` (jeweils `-tv-1280.png`, `-pad-390.png`,
`-pad-320.png`). Alle 15 wurden angesehen; die fehlenden Pad-320-Bilder von
Karte 07, 10 und 11 aus Etappe 2 sind nachgeholt und ebenfalls angesehen.

### Prüfungen

| Befehl | Ergebnis |
| --- | --- |
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 920 Tests in 109 Dateien grün |
| `npm run build` | 0 |

### Grenzen dieser Runde

- Solange keine Duellkarte fertig ist, bleibt die Teamgarantie im Deck bei 0:
  Die fünf Teamkarten liegen über `implementedCatalogCards()` im Deck, werden
  aber erst gezogen, wenn es Duellkarten gibt. `deck.test.ts` hält das
  ausdrücklich fest, statt es zu verdecken. Im Spiel selbst kommen die Karten
  über die 1-aus-3-Wahl des Rahmens auf den Tisch.
- Die Screenshots entstanden über eine temporäre Entwicklungsroute, die die
  jeweilige Karte direkt startet; die Route ist gelöscht und nicht im Commit.
- Je Karte ist ein Handy fotografiert. Bei den asymmetrischen Karten 14 und 16
  ist das die Auswahl- bzw. Steuerseite; die andere Seite zeigt derselbe
  Kartentest, aber kein Bild.
- Geprüft wurde am selben Rechner (TV 1280, Handy 390 und 320), kein
  Zweitgerät, kein Deploy, kein Push.

## Etappe 4 – Karten 18 bis 22, Team II

Die fünf Teamkarten sind gebaut, im Katalog als `implemented: true` markiert und
über `implementedCatalogCards()` im Deck. 22 der 30 Katalogkarten sind damit
spielbar, acht fehlen noch (die Duellkarten). Brett, `logic.ts`, `board-*` und
`economy` blieben unberührt.

| Karte | Datei | Form | Dauer | Wertung |
| --- | --- | --- | --- | --- |
| 18 Kilianskirche: Glockenfolge | `minigame-18-kilianskirche-glockenfolge.ts` | Zeit | 14 s | längste gemeinsam fehlerfrei nachgetippte Folge; Schlag alle 700 ms, also nie unter 600 ms |
| 19 Audi Forum: Taktstraße | `minigame-19-audi-forum-taktstrasse.ts` | Zeit | 12 s | fehlerfreie Takte; Takt 750 ms, Trefferfenster ±180 ms |
| 20 experimenta: Forschungsteam | `minigame-20-experimenta-forschungsteam.ts` | Zeit | 10 s | richtige Reihenfolgen von leicht nach schwer, drei Runden à 3 s |
| 21 Deutschhof: Bildergeschichte | `minigame-21-deutschhof-bildergeschichte.ts` | Zeit | 14 s | richtige Nachbarschaftspaare von drei; vier Szenen, zwei Karten je Handy |
| 22 Böckingen: Kurierfahrt | `minigame-22-boeckingen-kurierfahrt.ts` | Zeit | 12 s | angekommene Pakete (25/55/85/110 m) auf der Strecke bis 120 m |

### Punkte gehen ans Team, nicht an Einzelne

Alle fünf Karten merken Modus und Teamzuordnung im eigenen Zustand
(`teamSetup`) und werten über `scoreCard`; im Modus `team` läuft das durch
`scoreFlagship`, also gleicher Award für alle Mitglieder und `winnerIds` = Team.
Die Karten sind echte Teamaufgaben: 18 verteilt die Glocken reihum auf die
Handys (`bell % members.length`), 19 zählt ein Takt, wenn mindestens eine Person
im Fenster tippt, 20 und 21 sammeln die Reihenfolgen bzw. Platzierungen aller
Mitglieder, 22 trennt Ansage und Steuerung. Ohne zweites Handy ist die Rolle
`solo`; die Runde endet mit der Serverzeit statt zu hängen
(`minigame-team.test.ts`, jetzt für 18–22 mitgeprüft).

Übungsrunden: 20 s für 18, 21 und 22, 15 s für 19 und 20. Die Übung läuft
gemeinsam am TV, zählt keine Taler und schreibt keinen Rekord
(`writeFamilyPartyRecords` mit `practice: true` → `newRecordIds: []`).

### Belege statt Platzhalter

- **Karte 18** braucht keinen Ton: jede Glocke hat eine sichtbare Note am TV
  (♪ ♫ ♩ 𝄞) und die Zelle blinkt 200 ms auf. Wertung und Tippen hängen an
  keiner Tonausgabe; `minigame-18-…test.ts` prüft die stumme Variante
  ausdrücklich.
- **Karte 19** lässt den Puls am TV mitlaufen: das laufende Feld leuchtet
  140 ms, zusätzlich steht der Takt als Zahl da.
- **Karte 20** nutzt belegte Dichten (LEIFIphysik, „Dichten verschiedener
  Stoffe“; Quelle im Modulkopf): Kork 0,15 · Eis 0,92 · Wasser 1,00 · Glas
  2,50 · Aluminium 2,70 · Eisen 7,80 g/cm³. Die Kugeln verhalten sich sichtbar
  danach – leichter als Wasser schwebt oben (`float`), schwerer sinkt
  (`sink`) –, das TV nennt Dichte und Verhalten, das Handy nur den Namen. Die
  Auflösung ist ein Satz („Dichte: Glas ist schwerer als Wasser“).
- **Karte 21** nimmt die vier Fotos aus `data/familieparty/orts_fotos.json`,
  je Zeile mit Quelle, Lizenz und Urheber (Freiburg, Heidelberg, Salzburg,
  Graz; CC BY-SA 3.0/4.0 und CC BY 3.0, Autoren Miholz, H. Helmlechner,
  Andreas Praefcke, Ralf Roletschek). Die wahre Reihenfolge ist die Reise von
  West nach Ost über die Längengrade 7,85° · 8,72° · 13,05° · 15,44° O.
- **Karte 22** zeigt die Route von oben und schreibt die Ansage zusätzlich als
  Text ans TV („Bake 35 m voraus, Mitte“), damit stumme Runden nicht brechen.

### Gefundene und behobene Fehler

1. **Karte 16 und 22 hatten ein gemeinsames Boot.** Beide Teams steuerten
   dasselbe Fahrzeug, also kamen alle vier Personen auf dieselbe Strecke und
   die Teamwertung war wertlos (der Teamtest schlug mit
   `winnerIds` = alle fehl). Jetzt hält der Zustand die Spurwechsel je Team
   (`moves: Record<team, …>`), das TV zeigt das führende Team, jedes Handy die
   eigene Strecke. Karte 16 als Nacharbeit mitgezogen.
2. **Karte 20 verriet die Lösung am TV:** die Kugeln standen dort schon in der
   richtigen Reihenfolge. Die Anzeige läuft jetzt über eine feste Permutation
   (`kugelAnzeige`), gewertet wird weiter gegen `runde`.
3. **Karte 21 verriet die Lösung ebenso:** die Bildzellen am TV standen in der
   wahren Reihenfolge. Sie werden jetzt nach ID sortiert angezeigt; den Platz
   nennt die Beschriftung.
4. **Karte 21: „?. Freiburg im Breisgau“** als Platzhalter war unlesbar; jetzt
   „Platz offen · Freiburg im Breisgau“.
5. **Karte 21 am Handy bei 320 px:** die vier Platzflächen lagen unter der
   festen Navigation. Foto auf 96 px begrenzt, Zonen auf 46 px und engeren
   Abstand – alle vier sind jetzt ohne Scrollen sichtbar.
6. **Karte 22 schrieb „1 Pakete“.** `paketWort` unterscheidet Einzahl/Mehrzahl
   in Zeile, Kerntext und Auflösung.
7. **Karte 19 beschriftete die Felder „Takt 1, 3, 5 …“,** weil jedes Feld zwei
   Takte abdeckt. Jetzt steht der Bereich da („Takt 1–2“).

### Was außerdem entstand

- `types.ts`: fünf IDs, `FamilyMinigameImage`, `TvCell.image`, `PhoneTask.image`.
- `FamiliePartyTv.tsx`: Bildzelle mit `has-photo`; `FamiliePartyPad.tsx`:
  Kartenbild als `.fp-pad__photo`; `app/familieparty.css`: Stile dafür und die
  engeren Zonen bei 320 px.
- `data/familieparty/orts_fotos.json` war schon da (Etappe 1) und wird jetzt
  tatsächlich benutzt.

### Tests

| Test | Inhalt |
| --- | --- |
| `minigame-18-kilianskirche-glockenfolge.test.ts` | Glocken reihum auf beide Handys, Schlagabstand 700 ms, Folge ohne Ton wertbar |
| `minigame-19-audi-forum-taktstrasse.test.ts` | Treffer nur im Fenster, zu früh/spät ist Ausschuss, Puls am TV |
| `minigame-20-experimenta-forschungsteam.test.ts` | belegte Dichten, Reihenfolge leicht → schwer, Anzeige nicht in Lösungsreihenfolge |
| `minigame-21-deutschhof-bildergeschichte.test.ts` | zwei Karten je Handy, Nachbarschaftspaare, Fotos aus dem Set |
| `minigame-22-boeckingen-kurierfahrt.test.ts` | Bake stoppt das Fahrzeug, Ansage als Text am TV, je Team eigene Spur |
| `minigame-team.test.ts` | Punkte ans Team, ohne zweites Handy sauberes Ende, Übung ohne Rekord – für 13–22 |
| `minigame-pool.test.ts`, `choice.test.ts`, `catalog-v2.test.ts`, `deck.test.ts` | Zählungen nachgezogen: 53 Module im Pool, 27 Zeit, 22 fertige Karten, 10 Teamkarten |

### Screenshots

`docs/screenshots/` mit `karte-18-kilianskirche-glockenfolge-…`,
`karte-19-audi-forum-taktstrasse-…`, `karte-20-experimenta-forschungsteam-…`,
`karte-21-deutschhof-bildergeschichte-…`, `karte-22-boeckingen-kurierfahrt-…`
(jeweils `-tv-1280.png`, `-pad-390.png`, `-pad-320.png`). Alle 15 wurden
angesehen; die Fehler 4–7 oben stammen aus diesen Bildern.

### Prüfungen

| Befehl | Ergebnis |
| --- | --- |
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 933 Tests in 114 Dateien grün |
| `npm run build` | 0 |

### Grenzen dieser Runde

- Die Screenshots entstanden über eine temporäre Entwicklungsroute, die die
  jeweilige Karte direkt startet; die Route ist gelöscht und nicht im Commit.
- Je Karte ist ein Handy fotografiert. Bei 18, 21 und 22 zeigt es die Seite mit
  der Eingabe; die andere Seite deckt derselbe Kartentest ab, aber kein Bild.
- Karte 18 spielt ohne Ton, aber mit sichtbarer Note; ein echter
  Gehörlosentest mit Personen fand nicht statt.
- Die Teamgarantie im Deck bleibt bei 0, solange keine Duellkarte fertig ist
  (siehe Etappe 3); die Karten kommen im Spiel über die 1-aus-3-Wahl auf den
  Tisch.
- Geprüft wurde am selben Rechner (TV 1280, Handy 390 und 320), kein
  Zweitgerät, kein Deploy, kein Push.

## Etappe 5 – Karten 23 bis 27, die Duelle

Die fünf Duellkarten sind gebaut, im Katalog als `implemented: true` markiert und
über `implementedCatalogCards()` im Deck. 27 der 30 Katalogkarten sind damit
spielbar; offen sind nur noch die drei Duelle 28–30. Brett, `logic.ts`,
`board-*` und `economy` blieben unangetastet.

| Karte | Datei | Form | Dauer | Wertung |
| --- | --- | --- | --- | --- |
| 23 Marktplatz: Duell-Tipp | `minigame-23-marktplatz-duell-tipp.ts` | Zeit | 8 s | Rundensiege in Best of 3; das Ziel wandert mit 1,3 s pro Weg, gewertet wird der Abstand zur Mitte |
| 24 Schleuse: Zweikampf | `minigame-24-schleuse-zweikampf.ts` | Zeit | 8 s | gewonnene Signale von vier; Tor 400 ms offen, Fehltipp sperrt 300 ms |
| 25 Deutschhof: Reizbild | `minigame-25-deutschhof-reizbild.ts` | Zeit | 7 s | erkannte Schatten in Best of five; fünf Züge à 1,3 s, Fehltipp sperrt 300 ms |
| 26 Neckarturm: Turmduell | `minigame-26-neckarturm-turmduell.ts` | Zeit | 12 s | Höhe nach zwölf Griffen; Griff 700 ms offen, verpasst oder falsche Seite rutscht eine Sprosse |
| 27 Altstadt: Brezelduell | `minigame-27-altstadt-brezelduell.ts` | Zeit | 7 s | Summe der Abweichungen in Schritten; Ziel schrumpft von Runde zu Runde (2 · 1 · 0) |

### Duellregel: 8 und 2, einmal pro Duell

Die Duelle werten über `scoreCard` und damit über `scoreFlagship`: Sieger 8 Taler,
Verlierer 2, bei Gleichstand 5/5 – dieselben Zahlen wie im bestehenden Duell.
`logic.ts` zahlt die Awards genau einmal beim Auflösen der Runde aus, nicht je
Rundensieg der Karte. `minigame-duell.test.ts` prüft beides: die Beträge je Karte
und einen echten Raumdurchlauf, in dem nach dem Duell exakt +8 und +2 auf den
Talerständen stehen und ein zweites Aufräumen nichts mehr bucht.

Zwei Duell-Handys sind das Minimum, kein Muss: Zuschauer-Handys bekommen keine
Aufgabe (`familyMinigamePhone` → `null`) und jede Eingabe wird abgewiesen; ohne
zweites Handy läuft die Runde mit einer Person zu Ende, weil die Serverzeit das
Ende setzt. Übungsrunden laufen gemeinsam am TV, kosten keine Taler und
schreiben keinen Rekord (`practice: true` → `newRecordIds: []`).

### Deck: die Garantien greifen jetzt

`planEtappe1Deck` übergab bisher `enforceGuarantees: false` – die Team- und
Duellquote war damit nur erlaubt, nicht geplant, und Teamkarten kamen nie ins
Deck. Seit es fertige Duellkarten gibt, plant das Deck sie ein: bei 5/7/10/15/20
Runden genau 1/1/2/3/4 Duelle und dieselbe Zahl Teamkarten (bei zwei Personen
keine Teamkarten), die letzte Karte ist ein Duell. `deck.test.ts` prüft das für
drei Zufallsströme je Rundenzahl und hält außerdem fest, dass jede fertige Karte
– auch jede Team- und Duellkarte – im Deck wirklich vorkommt.

### Gefundene und behobene Fehler

1. **Die Duellwertung lief an der Duellregel vorbei.** `scoreCard` schickte nur
   den Team-Modus an `scoreFlagship`, alles andere an `scoreRows`. Im Duell bekam
   der Verlierer damit gar keinen Taler (8/5/3/2 statt 8/2). Jetzt geht jeder
   Modus außer `ffa` über `scoreFlagship`.
2. **Das TV-Raster kannte nur 2, 3 und 4 Spalten.** Für 11 Bandmarken (23), fünf
   Motive (25) und zwölf Griffe (26) gab es keine CSS-Klasse, das Raster fiel auf
   eine Spalte zurück und die Karten sahen leer aus. Die Spaltenzahl steht jetzt
   als `gridTemplateColumns` direkt am Raster.
3. **Das Handy rastete Zonen auf zwei Spalten ein.** Die Brezel (27) zeigte bei
   320 px zwei Spalten à fünf Felder statt 3×3. Die Obergrenze liegt jetzt bei
   drei Spalten; die anderen Zonenkarten übergeben weiterhin zwei.
4. **Ungespielte Felder waren unsichtbar.** 24 und 26 nutzten den Ton `hidden`
   für noch nicht offene Signale und Griffe – am TV standen leere Kästen. Jetzt
   stehen alle Felder beschriftet da, das offene leuchtet, vergebene Signale
   nennen die Person.
5. **Wer nicht tippte, wirkte perfekt.** In 24, 25 und 27 ergab „keine Eingabe“
   den besten Wert (100 bzw. 0 Abweichung), sodass ein stilles Handy das Duell
   gewinnen konnte. Ungültige Zeilen liegen jetzt unter jedem echten Ergebnis.
6. **Die Turmhöhe war mitten im Spiel immer null.** `turmStand` zählte auch die
   noch nicht gespielten Griffe als verpasst. Mit `now` zählen nur vergangene
   Griffe; am Ende bleibt es bei allen zwölf.
7. **Das Deck plante die Garantien nicht ein** (siehe oben) – behoben in
   `deck.ts`, nicht im Test.

### Was außerdem entstand

- `types.ts`: fünf IDs; `catalog.ts`: fünf Meta-Einträge mit `duelCapable`,
  `practiceMs` 15 s (26: 20 s) und fünf Katalogeinträge auf `implemented: true`.
- `FamiliePartyTv.tsx`: Spaltenzahl für Raster über vier Felder hinaus.
- `FamiliePartyPad.tsx`: Zonen bis drei Spalten.
- `karten-common.ts`: `scoreCard` wertet Duelle über `scoreFlagship`.

### Tests

| Test | Inhalt |
| --- | --- |
| `minigame-23-marktplatz-duell-tipp.test.ts` | wanderndes Ziel, ein Tipp je Runde, Best-of-three endet früher, Skala am TV |
| `minigame-24-schleuse-zweikampf.test.ts` | vier Tore à 400 ms, erster Tipp gewinnt, 300-ms-Sperre, sichtbares Aufleuchten |
| `minigame-25-deutschhof-reizbild.test.ts` | fünf Runden mit Schatten, Fehltipp-Sperre, Best-of-five, Schatten am TV |
| `minigame-26-neckarturm-turmduell.test.ts` | Griffe im Wechsel, Klettern und Rutschen, Höhe nach Ablauf, offener Griff am TV |
| `minigame-27-altstadt-brezelduell.test.ts` | schrumpfendes Ziel, Summe der Abweichungen, kleinste gewinnt, neun Flächen |
| `minigame-duell.test.ts` | 8/2 je Karte, Taler genau einmal pro Duell, Zuschauer abgewiesen, fehlendes zweites Handy, Übung ohne Taler und Rekord |
| `deck.test.ts` | Garantien greifen jetzt: Duelle und Teamkarten nach Plan, letzte Karte Duell, alle fertigen Karten erreichbar |
| `minigame-pool.test.ts`, `choice.test.ts`, `catalog-v2.test.ts` | Zählungen nachgezogen: 58 Module, 32 Zeit, 27 fertige Karten, 3 offen |

### Screenshots

`docs/screenshots/` mit `karte-23-marktplatz-duell-tipp-…`,
`karte-24-schleuse-zweikampf-…`, `karte-25-deutschhof-reizbild-…`,
`karte-26-neckarturm-turmduell-…`, `karte-27-altstadt-brezelduell-…` (jeweils
`-tv-1280.png`, `-pad-390.png`, `-pad-320.png`). Alle 15 wurden angesehen; die
Fehler 2 bis 4 stammen aus diesen Bildern.

### Prüfungen

| Befehl | Ergebnis |
| --- | --- |
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 964 Tests in 120 Dateien grün |
| `npm run build` | 0 |

### Grenzen dieser Runde

- Die Screenshots entstanden über eine temporäre Entwicklungsroute, die eine
  Karte in Runde 3 (Duellmodus, Teilnehmer Selina und Nico) direkt startet; die
  Route ist gelöscht und nicht im Commit.
- Je Karte ist ein Handy fotografiert (das der ersten Duellperson); das zweite
  Handy zeigt dieselbe Karte mit vertauschter Rolle, aber kein Bild. Ein
  Zuschauer-Handy ist nicht fotografiert – der Test deckt es ab.
- Die Eingaben der beiden Handys wurden serverseitig nachgestellt, nicht mit
  zwei echten Geräten gleichzeitig gespielt.
- Karte 24 setzt auf sichtbares Aufleuchten statt Ton; ein Gehörlosentest mit
  Personen fand nicht statt.
- Geprüft wurde am selben Rechner (TV 1280, Handy 390 und 320), kein
  Zweitgerät, kein Deploy, kein Push.

## Etappe 6 – Karten 28 bis 30, der Katalog ist vollständig

Die drei letzten Duellkarten sind gebaut; alle 30 Katalogkarten stehen auf
`implemented: true`. Brett, `logic.ts`, `board-*` und `economy` blieben
unangetastet.

| Karte | Datei | Form | Dauer | Wertung |
| --- | --- | --- | --- | --- |
| 28 Bukowski: Nachtduell | `minigame-28-bukowski-nachtduell.ts` | Zeit | 14 s | längste fehlerfreie Folge; bei Gleichstand die schnellere Zeit |
| 29 Neckarsteg: Pegelduell | `minigame-29-neckarsteg-pegelduell.ts` | Schätzung | 7 s | kleinste Abweichung in cm; bei Gleichstand entscheidet das Stechen |
| 30 Wartberg: Gipfelduell | `minigame-30-wartberg-gipfelduell.ts` | Zeit | 12 s | Höhe nach achtzehn Griffen |

### Karte 28: vier Formen, 1,4 Hz

Das Licht zeigt eine wachsende Folge aus vier Formen (Kreis, Kreuz, Stern,
Welle), jede Person tippt gleichzeitig nach. Ein Schritt dauert 700 ms, davon
350 ms an und 350 ms aus – das sind 1,4 Hz und damit deutlich unter der
3-Hz-Grenze, ab der Flackern für Epilepsie gefährlich wird. Ein falscher Tipp
beendet nur die eigene Folge; gewertet wird die längste fehlerfreie Folge,
bei Gleichstand die frühere Zeit. `@media (prefers-reduced-motion: reduce)`
blendet die Felder über 900 ms weich ein und aus, statt hart zu schalten.

### Karte 29: echte Pegel, ein Stechen

Fahne A steht am Pegelnullpunkt (0 cm), Fahne B auf dem belegten Stand von
218 cm – dieselbe Quelle wie Karte 08 (PEGELONLINE, Stand 7. Dezember 2026,
Abfluss Neckar). Am TV steht eine Skala von 0 bis 300 cm in 20-cm-Schritten,
das Handy schätzt in Zentimetern. Beide schätzen gleichzeitig; nach 3,5 s
beginnt das Stechen: dieselben Fahnen, aber ohne Teilung am TV. Gewertet wird
die Summe aus erster Abweichung und Stechabweichung, wobei das Stechen
höchstens 300 cm zählt – ohne Stechen bleibt es bei der ersten Schätzung.

### Karte 30: schneller und härter als der Turm

Der Unterschied zu Karte 26 steckt in Tempo und Strafe, nicht nur in der Zahl:
ein Griff ist 650 ms offen statt 900 ms, das Trefferfenster ist 420 ms breit
statt 700 ms, ab dem zwölften von achtzehn Griffen beschleunigt der Aufstieg
auf 550 ms, und ein Fehlgriff kostet zwei Sprossen statt einer. Die Höhe kann
nicht unter null fallen; am Ende zählt die Höhe, dann die Zahl der Griffe.

### Deck-Zählung: Soll und Ist

| Prüfung | Soll (Plan) | Ist |
| --- | --- | --- |
| Katalogkarten | 30 | 30 |
| frei / Team / Duell | 12 / 10 / 8 | 12 / 10 / 8 |
| `implemented` | 30 | 30 |
| Duelle im Deck bei 5/7/10/15/20 Runden | 1/1/2/3/4 | 1/1/2/3/4 |
| Teamkarten im Deck, ab drei Personen | wie Duelle | 1/1/2/3/4 |
| Teamkarten bei zwei Personen | 0 | 0 |
| erreichbare Karten über 300 Zufallsdecks | 30 | 30 |

Die Gewichtung stimmt; die Ursache für die frühere Lücke lag nicht in der
Erwartung, sondern im Deck: `planEtappe1Deck` mischte acht Legacy-Einträge
(`blitzreaktion`, `zahlenjagd`, `merkfolge`, `schieber`, `schaetzen`,
`sortieren`, `duelltipp`, `gedaechtniswette`) unter die Katalogkarten. Mit
vollständigem Katalog hätten sie dieselben Ideen ein zweites Mal ins Deck
gebracht, und bei 20 Runden wäre keine der 30 Karten sicher zweimal drangekommen.
Das Deck zieht jetzt ausschließlich `implementedCatalogCards()`; die
Legacy-Module bleiben für alte Räume erhalten und sind in keiner Partie mehr
im Deck.

### Übungsrunden und Komplettlauf

- `minigame-uebung.test.ts` spielt alle 30 Karten je einmal als Übungsrunde
  (`practice: true`) mit zwei Personen durch: Dauer gleich `practiceMs`, zwei
  gewertete Zeilen mit endlichem Wert, TV-Bühne gefüllt, `writeFamilyPartyRecords`
  schreibt nichts, das Rekordbuch bleibt leer. Neun Karten verlangen für eine
  gültige Zeile die richtige Antwort (01, 02, 09, 14, 15, 17, 18, 20, 28); sie
  stehen als `OHNE_BLINDLOESUNG` im Test und werden von ihren Kartentests
  abgedeckt. Die übrigen 21 werten schon mit der ersten beliebigen Eingabe
  gültig.
- `karten-komplett.test.ts` spielt eine Partie mit drei Personen über 30 Runden,
  in der jede der 30 Karten einmal in einer Ergebnisphase auftaucht. Weil
  `FAMILIE_PARTY_DURATIONS` höchstens 20 Runden vergibt, setzt der Test die
  Rundenzahl dieser einen Partie direkt auf 30 – eine zweite Partie wäre kein
  Komplettlauf. Geprüft sind alle drei Modi (frei, Team, Duell), ein echter
  Shop-Kauf (Fahrkarte, exakt 5 Taler) und die Siegerehrung
  (`phase === "ergebnis"`, `winnerIds.length > 0`).

### Gefundene und behobene Fehler

1. **„Stechen ohne Skala“ stand schon in der ersten Runde.** Das Handy von
   Karte 29 drehte die Bedingung um und blendete die Teilung zu früh aus. Jetzt
   zeigt Runde 1 die Teilung, erst das Stechen nicht mehr.
2. **Die Lösung von Karte 29 rechnete den Abstand falsch.** Sie zog die
   Schätzung von 218 ab statt den Betrag der Abweichung zu nehmen, sodass eine
   Schätzung über dem Ziel eine negative Abweichung ergab. Die Auflösung nutzt
   jetzt `pegelduellAbweichung`.
3. **Jede Fahne markierte zwei Skalenstriche.** Der Radius von 20 cm traf
   benachbarte Marken; bei 20-cm-Teilung leuchteten drei Felder für zwei
   Fahnen. Der Radius liegt jetzt bei 10 cm, jede Fahne hat genau eine Marke.
4. **Der TV zeigte bei Karte 28 die Schrittzahl doppelt.** Unter „0 Schritte“
   stand noch einmal eine 0. Dort steht jetzt der Stand der Ebene („1 / 3“).
5. **Sechzehn und achtzehn Felder schoben die Spielerzeilen unter den Fuß.**
   Mit voller Feldhöhe passten vier bis fünf Reihen nicht mehr über die
   Spielerzeilen bei 1280 px. Ein `fp-game__grid--dense` verkleinert Felder ab
   dreizehn Marken (Karten 29 und 30).
6. **Die Übungsrunde hieß am Handy „Minispiel · Duell“.** Sie zeigt jetzt
   „Minispiel · Übung“, passend zum Abzeichen „Übung · zählt nicht“.

### Screenshots

`docs/screenshots/` mit `karte-28-bukowski-nachtduell-…`,
`karte-29-neckarsteg-pegelduell-…`, `karte-30-wartberg-gipfelduell-…` (jeweils
`-tv-1280.png`, `-pad-390.png`, `-pad-320.png`) und je einer Übungsrunde pro
Spiel (`karte-01-…-uebung.png` bis `karte-30-…-uebung.png`, Handy 390 px).
Alle 39 wurden angesehen; die Fehler 1 bis 6 stammen aus diesen Bildern.

### Prüfungen

| Befehl | Ergebnis |
| --- | --- |
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 984 Tests in 125 Dateien grün |
| `npm run build` | 0 |

### Grenzen dieser Runde

- Die Screenshots entstanden über eine temporäre Entwicklungsroute, die eine
  Karte in Runde 3 (Teilnehmer Selina und Nico) startet; die Route ist gelöscht
  und nicht im Commit.
- Die Übungsbilder zeigen die Übungsrunde, aber mit nachgestellten Eingaben:
  bei Karten mit Merkfenster (03, 28) steht deshalb 0 auf dem Zettel. Dass die
  Runde wirklich gewertet wird, deckt der Übungstest ab.
- Je Karte ist ein Handy fotografiert; das zweite Handy zeigt dieselbe Karte
  mit vertauschter Rolle, aber kein Bild.
- Der Komplettlauf über 30 Runden läuft im Test, nicht im Browser; im Browser
  sind höchstens 20 Runden einstellbar.
- Geprüft wurde am selben Rechner (TV 1280, Handy 390 und 320), kein
  Zweitgerät, kein Deploy, kein Push.

## ECC-Prüfrunde 2: Lobby-Übung, TV-Links, Renn-Tastatur

Basis war Commit `d2f9c0d`. Diese Runde schließt drei offene Punkte aus dem
ersten Browserlauf.

### 1. Übungsrunde mit einer Katalogkarte

Die Übungsangebote hingen bisher an Ereignisfeldern und zogen damit auch
Legacy-Karten. Jetzt gibt es in der Lobby der Gastgeber-Person die Schaltfläche
„Übungskarte ausprobieren“ (`offerFamiliePartyLobbyPractice`): Sie zieht eine
der 30 Katalogkarten, zeigt am TV sechs Sekunden das Angebot „Erst üben?“ und
startet bei „Üben“ dieselbe Bühne wie im echten Spiel.

- Kein Taler, kein Rekord, kein Album-Eintrag: Die Übung schreibt nie in
  `coins`, `awards` oder `eveningRecords`; der Test prüft die Taler vor und nach
  der Runde.
- „Weiter“ (Gastgeber-Person) oder Ablauf des Angebots führt zurück in die
  Lobby; `minigameRound` bleibt 0, die Karte landet nicht in der Historie.
- Belegt im Browser (Raum 0880, Karte 23 „Marktplatz: Duell-Tipp“):
  `ecc-uebung-katalog-anfrage-1280.png` (Angebot am TV) und
  `ecc-uebung-katalog-tv-1280.png` (Abschluss „ÜBUNG · ZÄHLT NICHT“, 0
  Rundensiege, Taler Selina/Nico/Lukas je 10 vor und nach der Runde).
- Test: `lib/familieparty/practice-lobby.test.ts` (Angebot ist eine
  Katalogkarte, Übung ohne Wertung, Rückweg in die Lobby, Ablauf des Angebots).

### 2. Zwei 15-px-Textlinks am TV

Betroffen sind „Zuschauer-Code …“ (`fp-tv__watch`) und „Zurück zur Konsole“
(`fp-tv__foot`) – beide rund 15 px hoch. Die Ausnahme „inline“ aus WCAG 2.5.8
gilt hier **nicht**: Beide Links stehen allein, nicht in einem Satz. Deshalb
sind sie jetzt echte Ziele mit mindestens 44 px Höhe. Der Innenabstand von
14 px erzeugt die Fläche, ein gleich großer negativer Außenabstand hält Text
und Zeile an ihrem Platz. Die Messung im Browser steht noch aus.

### 3. Tastatur im Rennen

`RaceStage` hängt an `window.keydown`/`keyup` und schickt die Eingabe über
`raceKeyInput` an den Server: Pfeil links/rechts für die Tippmuster, Leertaste
für Tippen und Halten. Neu: **Enter** wirkt wie die Leertaste
(`race.test.ts` prüft das). Der Fokusring der Bühne ist der 3-px-Ring aus der
Navigation.

Ein Beleg im Browser fehlt: Der Durchlauf brach ab, bevor eine Rennkarte
gezogen wurde. Die Rennkarten sind Legacy-Karten (`hafenlauf`, `hafenlauf-*`);
die 30 Katalogkarten enthalten kein Rennen, und die Lobby-Übung zieht nur
Katalogkarten. Im echten Spiel erscheint ein Rennen also nur, wenn der
Zufall es zieht.

### Prüfungen

| Befehl | Ergebnis |
| --- | --- |
| `npx tsc --noEmit` | 0 |
| `npx vitest run` | 990 Tests in 126 Dateien grün |
| `npm run build` | 0 |

### Offen

- Renn-Tastatur im Browser belegen (Screenshot
  `ecc-race-tv-1280-keyboard.png` fehlt).
- 44-px-Ziele der beiden TV-Links im Browser messen.
- Echtes Zweitgerät, GLB-Einbau, Push.

### 4. „Rennen üben“ in der Lobby

Die Rennen sind Legacy-Karten und kamen bisher nur als Glücksrunde. Jetzt hat
die Lobby der Gastgeber-Person einen zweiten Knopf, **„Rennen üben“**
(`offerFamiliePartyLobbyRaceTurn`): Er bietet einen `hafenlauf…` als
Übungsrunde an, mit derselben Bühne am TV und derselben Regel wie die
Übungskarte – „ÜBUNG · ZÄHLT NICHT“, keine Taler, kein Rekord, kein Album-
Eintrag, danach zurück in die Lobby.

- Test: `practice-lobby.test.ts` prüft Angebot (Renn-ID), Übungsdurchlauf,
  gleiche Taler vorher/nachher, leere `scores`/`awards`/`newRecordIds`,
  leeres Album, leere Historie, keinen Eintrag in `eveningRecords`.
- Was noch fehlt: der Browserbeleg. Das Browser-Werkzeug ist in diesem Chat
  nicht mehr verfügbar, deshalb gibt es weder
  `ecc-race-tv-1280-keyboard.png` noch die gemessenen Zahlen der zwei
  44-px-Links. Beides bleibt offen.

## Flaggschiff „Schleusen-Wärter“ an der Schleuse Horkheim (10. Dezember 2026)

Das erste Minispiel in voller Ausführung: eigene Bühne am TV, eigener
Controller am Handy, Server bleibt die einzige Wahrheit.

### Bühne

- Ein durchgehendes Bauwerk über die ganze Breite: Mauerwerk mit Fugen,
  Steinpfeiler zwischen den Kammern, zwei Endtore mit Messingrad, ein Kanal
  am Fuß und eine Messingleiste auf der Krone. Keine Karten, keine Panels.
- Jede Kammer ist ein Schacht im Gemäuer. Das Wasser steigt mit dem Pegel,
  trägt eine bewegte Wellenlinie und wirft warmes Licht zurück.
- Die Marke ist eine eingravierte Messinglinie mit Platte „64“ am Gemäuer.
- Beim Halten öffnet sich der Einlass über der Kammer, ein Strahl fällt ins
  Wasser. Beim Loslassen spritzt es kurz auf.
- Bei 110 cm steht das Wasser an der Oberkante, läuft über die Kante und
  tropft die Wand hinab. Die Kammer gilt als übergelaufen.
- In der Auswertung heben sich beide Endtore, warmes Licht fällt ein, die
  Siegerkammer bekommt eine Messing-Krone und einen Lichtkegel. Darunter
  stehen Rang und Abweichung, darunter die kurze Rangliste.
- Alle Texte an der Kammer bleiben mindestens 28 px; die Zentimeter stehen
  groß am Steg, Name und Rest klein.

### Regel

- Vier Kammern, eine Marke bei **64 cm** auf einer Skala bis 110 cm.
- 45 Sekunden Aufgabe, davor 3 Sekunden Countdown, danach 5 Sekunden
  Auswertung. Wer am nächsten an der Marke steht, gewinnt.
- Halten füllt, Loslassen stoppt. Die Strömung schwankt (19 cm/s ± 30 %); ab
  Sekunde 30 wird sie etwas stärker. Die Kurve bleibt am Server.
- Über 110 cm läuft die Kammer über: der Pegel bleibt stehen, die Kammer ist
  für den Rest der Runde gesperrt.
- Wertung 8/5/3/2 Punkte. Der Letzte bekommt **Trostpunkte +2**; die Bühne
  nennt sie ausdrücklich so.

### Proberunde (gilt für jedes Minispiel)

- Ansage am TV: **„Proberunde – zählt nicht“**, dazu der Hinweis „keine Taler,
  kein Rekord, kein Einfluss auf das Spiel“.
- Danach **„Nochmal üben“** und **„Jetzt echt spielen“**. Die Gastgeber-Person
  kann die Proberunde mit **„Übung überspringen“** abkürzen; der Server startet
  dann sofort die echte Runde.
- In der Lobby gibt es dafür den Knopf **„Schleusen-Wärter üben“**.
- `practice-schleuse.test.ts` prüft: Taler, Wertung, Album und Abendrekorde
  bleiben unberührt, die echte Runde danach dauert 45 Sekunden.

### Bedienung und Barrierefreiheit

- Handy: ein Halte-Knopf mit 232 px Höhe, großer Pegel, Marke als Text.
  Vibration bei Druck, alle 10 cm, kurz vor der Marke und beim Überlauf.
- TV: Kammern sind fokussierbar, Pfeiltasten wechseln zwischen ihnen,
  Ton-Knopf und Skip-Knopf sind Tastaturziele mit 44 px.
- Farbe ist nie die einzige Information: jede Kammer nennt ihren Stand als
  Text („19 cm unter“, „an der Marke“, „übergelaufen“, im Ergebnis
  „1. · 0,4 cm“).
- `prefers-reduced-motion` stoppt Wasserwellen, Schwall und Krone.
- Ton ist WebAudio und abschaltbar: Wasserrauschen, Tor-Rumpeln beim Öffnen,
  Schwall beim Überlauf, Signal beim Erreichen der Marke, Akkord am Ende.

### Belege

- Vier Personen über die echten HTTP-Routen (`/api/dev/schleuse` →
  `inputFamiliePartyMinigame` → `/api/spiele/[code]/state`):
  Anna 64,4 cm (0,4 cm), Bernd 66,0 cm (2,0), Clara 58,4 cm (5,6),
  David 92,2 cm (28,2). Sieg Anna, Trostpunkte David.
- Screenshot-Lauf: Bernd 64,0 cm (0,1 cm daneben), Anna 60 (4,4),
  David 72 (7,9), Clara 56 (8,1).
- fps am TV, 4 Sekunden rAF-Messung mit vier laufenden Kammern:
  **58,0 bei 1280 × 720** und **60,1 bei 1920 × 1080** (Ziel ≥ 50).
- Bilder in `docs/screenshots/`: `schleuse-horkheim-tv-1280x720.png`,
  `-tv-1920x1080.png`, `-ueberlauf-1280x720.png`, `-ueberlauf-1920x1080.png`,
  `-result-1280x720.png`, `-result-1920x1080.png`, `-pad-390x844.png`,
  `-proberunde-1280x720.png`.

### Dateien

- `lib/familieparty/minigames/schleuse-horkheim.ts` (Regel und Sichten)
- `components/familieparty/schleuse/SchleuseStage.tsx` + `.module.css`
- `components/familieparty/schleuse/SchleusePad.tsx` + `.module.css`
- `app/api/spiele/[code]/schleuse/route.ts` (halten/loslassen)
- `scripts/schleuse-beleg.mjs`, `scripts/schleuse-screens.mjs`,
  `scripts/schleuse-praxis.mjs`

### Offen

- Kein echtes Zweitgerät; die vier Handys wurden über die echten Routen
  simuliert, der Controller zusätzlich bei 390 × 844 fotografiert.
- Kein Deploy. Der Beleg läuft lokal; die Entwicklungsroute ist in Produktion
  gesperrt.
- Die Strömung ist eine feste Sinuskurve; sie ist nicht pro Partie neu gemischt.
