# Weltkarte real: FamilieParty als Weg-Graph

Stand: 8. Dezember 2026 · Modell und Graph umgesetzt, **keine UI, kein Deploy**.

Dieses Dokument ist verbindlich. Es legt fest, wie das FamilieParty-Brett
aussieht, bevor Kamera, Bewegung oder eine Gabelungs-Oberfläche gebaut werden.
Der Graph liegt in `lib/games/familieparty/board-graph.ts`, die Tests in
`lib/games/familieparty/board-graph.test.ts`. Die bestehende Rundenlogik
(`lib/games/familieparty/logic.ts`) bleibt in diesem Auftrag unangetastet.

## 1. Verworfen: 20 Pins auf der echten Karte

**Die Idee „20 Spielfelder als Pins auf eine echte Ortskarte legen" ist
verworfen und kommt nicht zurück.**

Begründung, damit sie nicht als Missverständnis wieder auftaucht:

- Mario Party ist kein Karten-Explorer. Gespielt wird auf einem **gebauten
  Weg**, der thematisch in einer Welt liegt – nicht auf einer Landkarte, auf
  der man Orte entdeckt.
- Pins machen aus jedem Feld einen **Ort**. Damit bräuchte jedes der 20 Felder
  einen echten Ort mit Adresse und Koordinate. `data/world/places.json` enthält
  aber 10 Pins, einen pinlosen Saison-Ort (Weindorf) und einen internen,
  bewusst nicht veröffentlichten Eintrag (Marstall) – nicht 20 Orte.
- Pins machen Felder zu **Zielen des Entdeckens**. Das Brett braucht aber
  **Effekte** (Taler, Schlüssel, Begegnung, Duell, Nacht, Finale), die an
  Feldern hängen; der Ort ist nur der Anker.
- Die echte Karte ist **Bühne unter dem Brett**, nicht das Brett selbst.

Verbindliche Folgerung: In FamilieParty darf `places.json` nur als
**Ortsverzeichnis für Anker und Koordinaten** dienen. Es werden keine 20 Pins
gesetzt, keine Felder „gefunden" und keine Koordinaten für Ereignisfelder
erfunden. Wer die Pin-Idee wieder aufgreifen will, braucht eine neue
Entscheidung – keine stille Wiedereinführung über die UI.

Der ungetrackte Scratch-Stand aus dem verworfenen Versuch ist nicht Teil
dieser Entscheidung und wurde weder angefasst noch committet.

## 2. Das Brett in Zahlen

| Größe | Wert | Beleg |
|---|---:|---|
| Felder (Knoten) | 20 | 5 Viertel × 4 Felder |
| Viertel | 5 | `BOARD_QUARTERS` |
| Ortsfelder | 11 | 10 Pins + Weindorf (pinlos) aus `places.json` |
| Ereignisfelder | 9 | bewusst benannte Effekt-Felder ohne Ortsanspruch |
| Kanten | 21 | `BOARD_EDGES` |
| Gabelungen | 2 | Knoten mit zwei ausgehenden Kanten |
| Wiedervereinigungen | 2 | abgeleitet als erster gemeinsamer Knoten |
| Zielpositionen | 7 | `BOARD_GOAL_POSITIONS` |
| Start | Feld 0 | `local-marktplatz` |
| Finale | Feld 19 | `local-schleuse-horkheim` |

Die Viertel sind **Brettabschnitte**, keine behaupteten Stadtteilgrenzen:
„Neckarsulm Mitte" (0–3), „Neckarsulm Süd" (4–7), „Heilbronn" (8–11),
„Böckingen" (12–15), „Horkheim" (16–19).

## 3. Knoten

Jeder Knoten hat **genau einen Anker**: entweder eine `id` aus
`data/world/places.json` oder ein ausdrücklich benanntes Ereignis. Dazu kommt
genau ein Effekt. Koordinaten werden **unverändert** aus `places.json`
übernommen; Ereignisfelder tragen keine Koordinate (siehe Abschnitt 7).

| # | Knoten-ID | Viertel | Anker | Typ | Effekt | Koordinate |
|---:|---|---|---|---|---|---|
| 0 | `local-marktplatz` | Neckarsulm Mitte | Marktplatz Neckarsulm | Ort | Start | 49.1915534, 9.2251467 |
| 1 | `local-museum` | Neckarsulm Mitte | Deutsches Zweirad- und NSU-Museum | Ort | Schlüssel `haus` | 49.1944, 9.2264 |
| 2 | `local-audi-forum` | Neckarsulm Mitte | Audi Forum | Ort | **Gabelung A** | 49.1943306, 9.2218416 |
| 3 | `local-weindorf` | Neckarsulm Mitte | Neckarsulmer Weindorf | Ort (pinlos) | Shop | keine (pinlos) |
| 4 | `local-ballei` | Neckarsulm Süd | Ballei Neckarsulm | Ort | Begegnung | 49.1943683, 9.2263196 |
| 5 | `local-stadtpark` | Neckarsulm Süd | Stadtpark Neckarsulm | Ort | Rast | 49.1927051, 9.2287009 |
| 6 | `local-scheuerberg` | Neckarsulm Süd | Scheuerberg | Ort | Taler | 49.195983, 9.250903 |
| 7 | `local-scala` | Neckarsulm Süd | Scala-Kino | Ort | **Gabelung B** | 49.1925988, 9.2259414 |
| 8 | `schluesselfund-heilbronn` | Heilbronn | Ereignis „Schlüsselfund auf dem Weg nach Heilbronn" | Ereignis | Schlüssel `golden` | — |
| 9 | `local-bukowski` | Heilbronn | Bukowski | Ort | **Nachtfeld** | 49.1495771, 9.2050216 |
| 10 | `taler-runde-neckar` | Heilbronn | Ereignis „Taler-Runde am Neckar" | Ereignis | Taler | — |
| 11 | `begegnung-neckar` | Heilbronn | Ereignis „Begegnung am Neckar" | Ereignis | Begegnung | — |
| 12 | `local-laube` | Böckingen | Laube | Ort | Begegnung | 49.1292524, 9.1947754 |
| 13 | `duell-boeckingen` | Böckingen | Ereignis „Duell in Böckingen" | Ereignis | Duell | — |
| 14 | `minispiel-am-weg` | Böckingen | Ereignis „Minispiel am Weg" | Ereignis | Minispiel | — |
| 15 | `rast-am-weg` | Böckingen | Ereignis „Rast am Weg" | Ereignis | Rast | — |
| 16 | `taler-runde-schleuse` | Horkheim | Ereignis „Taler-Runde an der Schleuse" | Ereignis | Taler | — |
| 17 | `begegnung-schleuse` | Horkheim | Ereignis „Begegnung an der Schleuse" | Ereignis | Begegnung | — |
| 18 | `schluesselfund-schleuse` | Horkheim | Ereignis „Schlüsselfund an der Schleuse" | Ereignis | Schlüssel `rostig` | — |
| 19 | `local-schleuse-horkheim` | Horkheim | Schleuse Horkheim | Ort | **Finale** | 49.1172144, 9.1655293 |

Die Ortsnamen sind nicht abgeschrieben, sondern werden zur Laufzeit über
`boardNodeLabel()` aus `places.json` gelesen. Es gibt keine zweite Ortsliste.

## 4. Kanten

Alle Kanten zeigen **vorwärts** (Zielindex > Quellindex). Es gibt keinen
Rückweg, keine Schleife im gerichteten Graphen; der „Rundkurs" ist die
räumliche Form, nicht ein Zyklus im Graphen.

| von | nach | Art |
|---|---|---|
| 0 `local-marktplatz` | 1 `local-museum` | Weg |
| 1 `local-museum` | 2 `local-audi-forum` | Weg |
| 2 `local-audi-forum` | 3 `local-weindorf` | Weg (lange Seite) |
| 2 `local-audi-forum` | 4 `local-ballei` | **Abkürzung** |
| 3 `local-weindorf` | 5 `local-stadtpark` | Weg (lange Seite) |
| 4 `local-ballei` | 6 `local-scheuerberg` | Weg (kurze Seite) |
| 5 `local-stadtpark` | 6 `local-scheuerberg` | Weg (lange Seite) |
| 6 `local-scheuerberg` | 7 `local-scala` | Weg |
| 7 `local-scala` | 8 `schluesselfund-heilbronn` | Weg (lange Seite) |
| 7 `local-scala` | 9 `local-bukowski` | **Abkürzung** |
| 8 `schluesselfund-heilbronn` | 10 `taler-runde-neckar` | Weg (lange Seite) |
| 9 `local-bukowski` | 11 `begegnung-neckar` | Weg (kurze Seite) |
| 10 `taler-runde-neckar` | 11 `begegnung-neckar` | Weg (lange Seite) |
| 11 `begegnung-neckar` | 12 `local-laube` | Weg |
| 12 `local-laube` | 13 `duell-boeckingen` | Weg |
| 13 `duell-boeckingen` | 14 `minispiel-am-weg` | Weg |
| 14 `minispiel-am-weg` | 15 `rast-am-weg` | Weg |
| 15 `rast-am-weg` | 16 `taler-runde-schleuse` | Weg |
| 16 `taler-runde-schleuse` | 17 `begegnung-schleuse` | Weg |
| 17 `begegnung-schleuse` | 18 `schluesselfund-schleuse` | Weg |
| 18 `schluesselfund-schleuse` | 19 `local-schleuse-horkheim` | Weg |

Jede Kante ist **ein Schritt**. Eine Abkürzung spart Felder, sie teleportiert
nicht über den Graphen: Der Spieler steht an der Gabelung und wählt die Kante.

## 5. Gabelungen: zwei gültige Ziele, Entscheidung des Spielers

**Gabelung A – Audi Forum (Feld 2)**

- Ziel 1: `local-weindorf` (Shop) → `local-stadtpark` (Rast) → `local-scheuerberg`
- Ziel 2 (Abkürzung): `local-ballei` (Begegnung) → `local-scheuerberg`
- Wiedervereinigung: Feld 6 `local-scheuerberg`
- Kurz = 2 Schritte ab Gabelung, lang = 3 Schritte. Die Abkürzung spart den
  Shop und die Rast, kostet aber die Begegnung nicht – sie ist eine Wahl mit
  Preis, kein Gratis-Sprung.

**Gabelung B – Scala-Kino (Feld 7)**

- Ziel 1: `schluesselfund-heilbronn` (goldener Schlüssel) → `taler-runde-neckar`
  → `begegnung-neckar`
- Ziel 2 (Abkürzung): `local-bukowski` (Nachtfeld) → `begegnung-neckar`
- Wiedervereinigung: Feld 11 `begegnung-neckar`
- Kurz = 2 Schritte, lang = 3 Schritte. Die Abkürzung überspringt den goldenen
  Schlüssel und die Taler-Runde und führt direkt über das Nachtfeld.

Regeln, die der Code durchsetzt und die Tests prüfen:

1. Jede Gabelung hat **genau zwei** ausgehende Kanten, beide Ziele existieren.
2. `boardAdvance()` an einer Gabelung **verlangt** die Zielwahl und wirft sonst.
3. Es gibt keine Funktion, die an einer Gabelung automatisch die kürzere Kante
   nimmt. Die Entscheidung gehört dem Spieler.
4. Beide Ziele sind gültig und führen zur selben Wiedervereinigung.

## 6. Wanderndes Ziel

Das Ziel ist ein **Marker**, kein zweiter Ort. Es heißt „Horkheim-Schleuse" und
startet auf dem Finalknoten `local-schleuse-horkheim`. Wird es erreicht, wandert
es zur nächsten der sieben Zielpositionen:

| Reihenfolge | Knoten | Ort |
|---:|---|---|
| 0 (Start) | `local-schleuse-horkheim` | Schleuse Horkheim |
| 1 | `local-marktplatz` | Marktplatz Neckarsulm |
| 2 | `local-museum` | Zweirad- und NSU-Museum |
| 3 | `local-ballei` | Ballei Neckarsulm |
| 4 | `local-stadtpark` | Stadtpark Neckarsulm |
| 5 | `local-bukowski` | Bukowski |
| 6 | `local-laube` | Laube |

Nach Position 6 geht es zurück auf Position 0. `claimBoardGoal()` verlangt, dass
die Figur **auf** der aktuellen Zielposition steht; danach liefert es die
nächste Position. Der Marker trägt keine eigene Koordinate – er steht auf einem
existierenden Ortsknoten.

Wichtig: Der **Ort** Schleuse Horkheim bleibt Finalknoten 19. Das wandernde Ziel
ist die Marke „Horkheim-Schleuse" (der Stern-Ersatz), nicht ein zweiter
Schleusen-Ort. Damit gibt es keine zwei Wahrheiten und keinen doppelten Pin.

## 7. Felder als Effekte, keine erfundenen Orte

| Effekt | Anzahl | Knoten |
|---|---:|---|
| Start | 1 | 0 |
| Schlüssel | 3 | 1 (`haus`), 8 (`golden`), 18 (`rostig`) |
| Gabelung | 2 | 2, 7 |
| Shop | 1 | 3 Weindorf |
| Begegnung | 4 | 4, 11, 12, 17 |
| Rast | 2 | 5, 15 |
| Taler | 3 | 6, 10, 16 |
| Nachtfeld | 1 | 9 Bukowski |
| Duell | 1 | 13 |
| Minispiel | 1 | 14 |
| Finale | 1 | 19 |

- **Bukowski ist das einzige Nachtfeld** (Feld 9). Kein anderer Knoten trägt den
  Effekt „Nacht".
- **Schleuse Horkheim ist das Finale** (Feld 19, keine ausgehende Kante).
- Jeder der drei Schlüssel kommt **genau einmal** vor. Das weicht bewusst von der
  alten Stadtkarte ab, die zwei Schlüssel je Sorte hatte; die Rundenlogik wird
  dadurch nicht verändert, weil der Graph noch nicht angeschlossen ist.
- Die neun Ereignisfelder sind ausdrücklich benannte Effekte („Taler-Runde am
  Neckar", „Duell in Böckingen" …). Sie behaupten keinen Ort und tragen keine
  Koordinate. Läge dort eine Koordinate, wäre sie erfunden.
- Das Weindorf ist ein existierender Eintrag aus `places.json`, aber pinlos und
  ohne Koordinate (Marktplatz und Fußgängerzone). Es bleibt deshalb ohne
  Koordinate, auch als Feld 3.

## 8. Rundenlogik: unverändert

Der Graph ist ein **eigenes Modul**. `logic.ts` importiert ihn in diesem Auftrag
nicht; Taler, Reihenfolge und Rundenende bleiben, wie sie sind.

- **Taler:** Startvermögen, Einsätze, Shop und Beute stehen in `logic.ts`
  (`FAMILIE_PARTY_START_COINS` u. a.); der Graph fügt keine Währung hinzu.
- **Reihenfolge:** `currentPlayerId()` liest `players[turnIndex]`
  (`logic.ts:153–154`), das Rundenende rotiert `turnIndex` bzw. erhöht `round`
  (`logic.ts:597–620`).
- **Letzte Runde:** `lastRoundDouble` (`logic.ts:105`) verdoppelt **Schlüssel**
  in der letzten Runde (`logic.ts:418`, Menge `logic.ts:425–430`). Test:
  `logic.test.ts:216` („verdoppelt Schlüssel in der letzten Runde").

**Befund, der eine Entscheidung braucht:** Der Auftrag nennt „letzte fünf Runden
mit doppelten Talern". Der Code enthält das nicht. Er verdoppelt Schlüssel, nicht
Taler, und nur in der letzten Runde, nicht in den letzten fünf. Es wurde deshalb
**nichts umgebaut**: Die Regel bleibt exakt der bestehende Code. Wenn „fünf
Runden doppelte Taler" gewünscht ist, ist das eine eigene Änderung an `logic.ts`
mit eigenen Tests – nicht Teil dieses Graphen.

Ebenfalls bestehend und noch nicht auf den Graphen abgebildet:

- Die alte Karte wendet eine Abkürzung beim Landen **automatisch** an
  (`logic.ts:485–497`). Der neue Graph macht sie zur Wahl; angeschlossen ist das
  noch nicht.
- Das Bukowski-Armband prüft die alte Feldnummer 15 (`logic.ts:470`). Im Graphen
  liegt Bukowski auf Feld 9. Die Abbildung alter Index → Knoten-ID ist Teil der
  nächsten Etappe.

## 9. Koordinaten und Geometrie (gemessen, nicht geschätzt)

Alle Koordinaten stammen unverändert aus `data/world/places.json`. Für die
nächste Etappe (Kamera) ist wichtig, wie weit die echten Orte auseinanderliegen.
Luftlinie nach Haversine (R = 6371,0088 km), berechnet aus den obigen
Koordinaten:

| Strecke | Luftlinie |
|---|---:|
| Museum ↔ Ballei | 0,007 km (7 m) |
| Ballei ↔ Scala-Kino | 0,20 km |
| Museum ↔ Audi Forum | 0,33 km |
| Marktplatz ↔ Scheuerberg | 1,94 km |
| Bukowski ↔ Laube | 2,38 km |
| Laube ↔ Schleuse Horkheim | 2,51 km |
| Marktplatz ↔ Bukowski | 4,89 km |
| Marktplatz ↔ Schleuse Horkheim | 9,33 km |
| Scheuerberg ↔ Schleuse Horkheim (größter Pin-Abstand) | 10,74 km |

Folge für die Kamera: Das Brett ist **nicht maßstabsgleich**. Sechs Orte liegen
im Neckarsulmer Zentrum wenige Hundert Meter auseinander, der Weg nach Horkheim
ist über 9 km lang. Eine Kamera, die echte Koordinaten linear abbildet, würde
die Innenstadt zu einem Punkt zusammenquetschen. Deshalb sind die Koordinaten
**Anker**, und die Brett-Geometrie (Segmentlängen, Kurven, Kamera) wird in der
nächsten Etappe bewusst gestaltet – ohne die Anker zu verändern und ohne neue
Koordinaten zu erfinden.

## 10. Abnahme dieses Auftrags

- `npx tsc --noEmit` → 0
- `npx vitest run` → grün (780 Tests in 78 Dateien; Basis waren 766 in 77,
  dazu 14 neue Graph-Tests)
- `npm run welt:pruefen` → 0
- Keine UI geändert, kein Deploy.

Die Tests prüfen unter anderem: 20 Felder in 5 × 4, Zusammenhalt ab Start,
Vorwärtsrichtung jeder Kante, zwei Gabelungen mit je zwei gültigen Zielen,
Abkürzung nur als Wahl, sieben wandernde Zielpositionen, Bukowski als einziges
Nachtfeld, Schleuse als Finale, Anker ausschließlich aus `places.json` oder
benannten Ereignissen, Koordinaten exakt wie in `places.json`.

## 11. Nächster Schritt

1. **Kamera und Bewegung:** Brett über der echten Karte, Ereignisfelder auf den
   Kanten zwischen ihren Ankern, Segmentlängen entzerrt (Abschnitt 9).
2. **Gabelungs-Entscheidung:** Auswahl der beiden gültigen Ziele am Handy, ohne
   automatische Abkürzung; danach Anschluss an `logic.ts` (Index → Knoten-ID,
   Nachtfeld 15 → Bukowski 9, `routeChoices` → Graph-Entscheidung).
3. Erst danach: Rundenregel „doppelte Taler" klären (Abschnitt 8).

## 12. Belege

- `data/world/places.json` (Version 2, Stand 2026-12-08): 10 Pins, 1 pinloser
  Saison-Ort (`local-weindorf`), 1 interner Eintrag (`local-marstall`), alle
  Koordinaten und Öffnungsquellen der 11 verwendeten Orte.
- `scripts/pruefe-weltkarte.mjs`: Die 10 freigegebenen Pins, `mapPin`,
  Koordinaten, Fakten, Zeiten, `checkedAt` und Quellen werden dort geprüft.
- `lib/games/familieparty/logic.ts`: Rundenlogik, Abkürzungs-Automatik,
  Nachtfeld-Prüfung (Zeilen wie in Abschnitt 8 genannt).
- `lib/games/familieparty/board-graph.ts` und `board-graph.test.ts`: dieses
  Modell als Code und Prüfung.
