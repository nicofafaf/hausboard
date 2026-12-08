# FamilieParty – Stand und Prüfstand

Stand: 8. Dezember 2026

## Umstellung auf den Weg-Graphen (A–D)

| Teil | Inhalt | Commit |
| --- | --- | --- |
| A | Knoten-IDs und Übersetzung zwischen Brettindex und Graph (`board-position.ts`), `CITY_FIELDS` aus dem Graphen | `af9d133` |
| B | Bewegung über `boardAdvance`, Gabelungsstopp, Abkürzungskosten, Taler-Verdopplung in den letzten fünf Runden | `f97f60b` |
| C | Phase `gabelung`, serverseitige Wegwahl, Public-State und 12 Junction-Tests | `0077c30` |
| D | Graphbrett mit SVG-Kanten, Feld-für-Feld-Animation, Kamera, Gabelung an Pad und TV, Tastaturbedienung | `303c3d9` |

Alle vier Commits liegen auf `origin/main`. `logic.ts` wurde für den Prüflauf nicht umgebaut.

## Automatischer Komplettlauf

`lib/games/familieparty/full-run.test.ts` spielt eine vollständige Partie ohne Browser:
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
npx vitest run lib/games/familieparty/full-run.test.ts --reporter=verbose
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
- Lokaler Brettabend (`v2/MinigameHeat.tsx`): Raster und Regler ergänzt,
  damit die neuen Karten auch dort bedienbar sind.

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
- Die Hochwassermarke liegt bei 500 cm und damit außerhalb der 300-cm-Skala des
  Reglers; sie steht deshalb als beschrifteter Hinweis am TV, nicht als Strich
  im Band.
- Geprüft wurde am selben Rechner (TV 1280, Handy 390 und 320), kein
  Zweitgerät, kein Deploy, kein Push.
