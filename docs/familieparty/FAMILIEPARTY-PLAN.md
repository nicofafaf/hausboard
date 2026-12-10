# FamilieParty: Gesamtplan Brett, Minispiele und Karte

Stand: 8. Dezember 2026 · Planung abgeschlossen, Umsetzung beginnt mit Phase 1.
Nachtrag 10. Dezember 2026: Der v2-Kern aus Phase 2–4 ist entfernt; live ist
`logic.ts` mit dem Raum-Code. Die Phasen bleiben als Baugeschichte stehen.
Paket 12 ist abgeschlossen: 132 Testdateien mit 964 Tests grün, `tsc` und Build
0, keine Importe auf den v2-Kern. Die volle Partie lief in Raum 4831 mit vier
Personen bis zur Siegerehrung; die Belege stehen in `docs/FAMILIEPARTY_STAND.md`
und `artifacts/qa/2026-12-10-paket12/bericht.md`. Der lokale `qa.mjs`-Lauf war
wegen `libglib-2.0.so.0` nicht möglich; die Cloud-Prüfungen ersetzen ihn nur
teilweise.

Dieses Dokument ist die verbindliche Grundlage für den Neuaufbau. Es ersetzt
die Idee „20 Pins auf der echten Karte“ und trennt drei Ebenen:

1. **Brett:** 20 Felder als bewusst gebauter Graph.
2. **Minispiele:** 31 vorhandene Module, fünf aktive Flaggschiffe, Rotation.
3. **Karte:** Bühne des Bretts und **ein** Minispiel unter vielen.

Die Karte ist nicht das Spiel. „Wo liegt was?“ ist ein Minispiel, kein
Spielmodus und kein Fortschrittspfad.

## 1. Spielkern

- 2 bis 4 Spieler.
- Ein TV zeigt das Brett; jede Person spielt am eigenen Handy.
- Rundenwahl in der Lobby: **10, 15, 20, 30, 40, 50, 60**.
- Standard: **10 Runden**. 60 ist der Marathon-Modus.
- Sieg: meiste Schlüssel, dann meiste Taler, dann weiteste Position,
  danach geteilter Sieg.
- Taler sind Treibstoff; Schlüssel sind Punkte.
- Schlüssel sind nicht kaufbar.

## 2. Brett

### 20 Felder, 5 Viertel × 4

| # | Viertel | Primärrolle | Modifier |
|---:|---|---|---|
| 0 | 1 | Start | — |
| 1 | 1 | Weg/Taler | — |
| 2 | 1 | Schlüssel | — |
| 3 | 1 | Shop | — |
| 4 | 2 | Gabelung Stadtpark | — |
| 5 | 2 | Weg/Taler | — |
| 6 | 2 | Duell | — |
| 7 | 2 | Nacht | — |
| 8 | 3 | Ereignis | — |
| 9 | 3 | Weg/Taler | — |
| 10 | 3 | Shop | — |
| 11 | 3 | Nacht | — |
| 12 | 4 | Ereignis | — |
| 13 | 4 | Weg/Taler | — |
| 14 | 4 | Schlüssel | — |
| 15 | 4 | Gabelung Bukowski | Nacht |
| 16 | 5 | Weg/Taler | — |
| 17 | 5 | Duell | — |
| 18 | 5 | Schlüssel | — |
| 19 | 5 | Finale Schleuse | Zielmarke |

Feldarten sind Effekte, keine Ortsnamen. Jedes Feld referenziert einen
belegten Ort aus `data/world/places.json` oder eine bewusste Ereignisrolle.
Bukowski ist Nachtfeld und Gabelung. Die Schleuse bleibt Finale.

### Gabelungen

- **Stadtpark:** 4 → 5 (Hauptweg) oder 4 → 7 (Shortcut).
- **Bukowski:** 15 → 16 (Hauptweg) oder 15 → 18 (Shortcut).
- Shortcut kostet **2 Taler**.
- Der Stadtpark-Shortcut landet auf einem Nachtfeld.
- Der Bukowski-Shortcut landet auf einem Schlüsselfeld.
- Kein Rückwärtsweg; jeder Knoten bleibt über den Hauptweg erreichbar.
- Die Figur hält an der Gabelung an, wählt, und läuft mit Restschritten weiter.
- Endet der Wurf genau auf der Gabelung, gilt die Wahl für den nächsten Zug.

### Wandernde Zielmarke

- Startet auf Feld 19 (Schleuse).
- Feste Route: **19 → 1 → 7 → 10 → 13 → 18 → 19**.
- Nur exaktes Landen löst aus; Vorbeiziehen zählt nicht.
- Ein Treffer gibt **1 Schlüssel**, danach wandert die Marke.
- Mehrere Treffer pro Runde sind möglich.
- Die Marke steht nie auf einer Gabelung.
- Die Schleuse bleibt Finalknoten, auch wenn die Marke woanders steht.

## 3. Wirtschaft

| Quelle | Wirkung |
|---|---:|
| Start | 10 Taler |
| Wegfeld | +3 Taler |
| Nachtfeld | −3 Taler |
| Minispiel 4P | 10 / 5 / 3 / 1 |
| Minispiel 3P | 10 / 5 / 2 |
| Minispiel 2P | 10 / 4 |
| Wanderziel | 1 Schlüssel |
| Shop-Item | 5, 10 oder 15 Taler |
| Letzte fünf Runden | nur positive Feld- und Minispielgewinne doppelt |

- Taler gehen nie unter 0.
- Letzter erhält **3 Trosttaler** zu Rundenbeginn; bei Gleichstand alle
  punktgleichen Letzten.
- Duell-Einsätze, Duellgewinne, Item-Verkäufe und Trosttaler werden nicht
  verdoppelt.
- Shops zeigen drei Karten; höchstens ein Kauf pro Besuch.
- Maximal drei Items; höchstens ein Item pro Zug, vor dem Würfeln.

## 4. Einsatzduell

Ein Duellfeld löst ein Extra-Duell **während des Zuges** aus. Danach folgt
weiterhin das normale Rundenminispiel.

1. Rad 1 wählt zufällig einen Gegner aus den anderen Spielern.
2. Rad 2 wählt zufällig den Einsatz.
3. Beide setzen denselben Einsatz.
4. Best of 3 in einem zufälligen 1v1-Minispiel.
5. Der Gewinner bekommt den ganzen Pot.
6. Der Verlierer verliert seinen Einsatz.

Einsatzrad: **1 / 3 / 5 / 10 Taler oder 1 Schlüssel**. Es erscheinen nur
Einsätze, die beide bezahlen können. Pro Person maximal ein Schlüssel.
Schlüssel werden nur verschoben, nie erzeugt. Keine Item-Nutzung im Duell.
Kein Selbstgegner. Kein Einsatz ohne Besitz.

## 5. Items

Zehn Kernitems, Shops ziehen drei zufällige Karten:

| Item | Wirkung | Preis |
|---|---|---:|
| Wurfglück | +1 auf den nächsten Wurf, maximal 7 | 5 |
| Doppelwurf | zweimal würfeln, besseres Ergebnis wählen | 10 |
| Chaoswürfel | Würfel mit 1–10 | 5 |
| Rückenwind | +2 Felder nach dem nächsten Wurf | 5 |
| Weiche | Shortcut einmal ohne Talerkosten | 10 |
| Nachtarmband | ein Nachtfeld ohne Talerverlust passieren | 5 |
| Schild | einen Feld- oder Minispielverlust abwehren | 5 |
| Tausch | Position mit einer Person vor dir tauschen; Zug endet | 15 |
| Diebeshandschuh | 3 Taler von einer Person stehlen | 10 |
| Aussetzer | ein normales Minispiel überspringen, ohne Belohnung und Verlust | 10 |

Kein Item gibt direkt einen Schlüssel. Kein Item verändert die Zielroute.
Schild schützt nicht vor Duell-Einsätzen. Aussetzer gilt nicht im Duell.

## 6. Minispiele

- 31 vorhandene Module; alle sind Ziel, aber nur getestete Module kommen in
  den Pool.
- Fünf Flaggschiffe bleiben immer verfügbar: Schleusenwärter, Glockentakt,
  Basstakt, Blitzduell, Blindstopp.
- Rotation: **Beutel ohne Wiederholung + Kategorie-Mix**.
- Drei Karten zur Wahl; TV zeigt sie, Handy wählt.
- Keine gleiche Kategorie zweimal hintereinander.
- Filter nach Spielerzahl (`1v1`, `3P`, `4P`, `2v2`, `frei`).
- Duell-Pool ist ein separater 1v1-Pool, Best of 3.
- Übung und Wetten bleiben optional.
- „Wo liegt was?“ ist ein Modul und kommt höchstens einmal pro Partie.
- Übung: einmal probieren, keine Belohnung, keine Strafe.
- Wette: nur Taler, maximal 5, keine Schlüssel.

## 7. Rundenablauf

```text
1. Trosttaler für den/die Letzten
2. Spieler 1 zieht
3. Spieler 2 zieht
4. Spieler 3 zieht
5. Spieler 4 zieht
6. Ein Rundenminispiel für alle
7. Ergebnis und Taler
8. Nächste Runde
```

- Startspieler zu Beginn zufällig; danach feste Reihenfolge.
- Rundenminispiel erst, nachdem alle gezogen haben.
- Duell passiert während des Zuges, vor dem Rundenminispiel.
- Feldreihenfolge: betreten → Effekt → Duell → Ziel/Shop → Zugende.
- Bewegung endet am Finale; kein Überspringen, kein Wrap-around.
- Letzte fünf Runden beginnen bei `max(1, Gesamtzahl − 4)`.
- Nach dem Minispiel der letzten Runde sofort Schlusswertung.
- Kein zusätzliches Finale-Minispiel.

## 8. UI

- TV: 2,5D schräg, Norden oben, fest; Karte als Bühne.
- Kamera: ganzes Brett → aktive Figur → Gabelung → am Rundenende raus.
- 20 Knoten mit Form + Symbol, nicht nur Farbe.
- Aktive Figur und Zielmarke immer unterscheidbar.
- TV zeigt Show und drei Minispielkarten; Handy zeigt Steuerung und Auswahl.
- Keine dauerhafte Spielerliste, kein Shop-Katalog, keine Rangliste.
- Aktionen mindestens **88 px**; Brettfelder nicht.
- 1280 × 720, 390 × 844 und 320 × 568 ohne horizontalen Überlauf.
- Feldkarte nur für das aktuelle Feld.
- Duell: Rad am TV, keine Gegner-/Einsatzwahl am Handy.

## 9. Bauphasen

### Phase 0 — Preflight & Plan

- Bestehende Dateien, Scratch-Grenzen und Baseline prüfen.
- Dieses Dokument anlegen.
- Scratch bleibt unangetastet.
- Commit nur mit Doku.

### Phase 1 — Brettgraph

- `board-graph.ts` und Tests.
- 20 Knoten, 5 × 4, Kanten, Gabelungen, Zielroute.
- Keine UI.

### Phase 2 — Bewegungs- und Regelkern (historisch, mit Paket 12 entfernt)

- Der v2-Kern `board-engine.ts` und seine Tests sind am 10. Dezember 2026
  entfallen. Live führt `logic.ts` den Zug, die Gabelung, die Zielmarke und
  die Wertung.

### Phase 3 — Wirtschaft, Items, Duell-Logik (historisch, mit Paket 12 entfernt)

- `economy-v2.ts`, `duel.ts` und `items-v2.ts` sind am 10. Dezember 2026
  entfallen. Live liegen Taler, Shop, Handkarten und Duell in `logic.ts`.

### Phase 4 — Minispiel-Rotation (historisch)

- `minigame-pool.ts` und Tests bleiben als eigenständige Rotation erhalten.
- Beutel, Kategorie-Mix, Filter, Karten-Modul, Aussetzer.

### Phase 5 — TV-Brett

- Neue Brettkomponenten und CSS.
- 2,5D, Knoten, Figuren, Kamera, HUD.

### Phase 6 — Handy-Controller

- Neue Controller-Komponenten.
- Würfeln, Gabelung, Items, Shop, Minispielwahl, Duell-Bereit.

### Phase 7 — Minispiel- und Duell-Integration

- 3-Karten-Wahl, Übung, Wetten, Ergebnis.
- Duell-Räder und Best of 3.
- „Wo liegt was?“ als Karte.

### Phase 8 — Verifikation & Doku

- `npx tsc --noEmit`
- `npx vitest run`
- `npm run build`
- Browser 1280/390/320.
- Kompletter Ablauf: Lobby, Zug, Gabelung, Duell, Minispiel, Ziel, Finale.
- Screenshots und Doku.

### Umsetzungsstand ab Phase 5

- Die lebende Bühne läuft unter `/familieparty` und `/familieparty/spiel`;
  die Partie selbst liegt unter `/spiele/familieparty/[code]` und
  `/spiele/familieparty/[code]/tv`.
- `/familieparty/brett` leitet auf `/familieparty`. Die frühere lokale
  v2-Bühne ist mit Paket 12 entfernt; TV und Handy bleiben im Raum getrennt.
- Minispiele laufen als Durchgänge pro Person mit derselben Karte und demselben
  Seed, damit alle dieselbe Aufgabe sehen. Die Wertung bleibt 10/5/3/1.
- Das Karten-Minispiel nutzt die vorhandenen Foto-Orte aus „Wo liegt was?“.

### Kartenstand (Etappe 6, 8. Dezember 2026)

- 30 von 30 Katalogkarten sind gebaut und auf `implemented: true` – verteilt
  auf 12 freie, 10 Team- und 8 Duellkarten. Jede Karte hat eine eigene Datei,
  einen Meta-Eintrag mit `practiceMs` und einen eigenen Test.
- Das Deck zieht nur noch diese 30 Karten; die acht Legacy-Einträge bleiben für
  alte Räume, sind aber in keiner Partie mehr im Deck. Die Garantien planen bei
  5/7/10/15/20 Runden 1/1/2/3/4 Duelle und dieselbe Zahl Teamkarten (bei zwei
  Personen keine Teamkarten); über 300 Zufallsdecks kamen alle 30 Karten vor.
- Alle 30 Übungsrunden laufen ohne Taler und ohne Rekordbuch
  (`minigame-uebung.test.ts`), ein Komplettlauf über 30 Runden mit Shop und
  Siegerehrung deckt alle Karten ab (`karten-komplett.test.ts`).
- Offen bleiben die Grenzen aus dem Stand: kein Zweitgerät, kein Deploy, kein
  Push, kein Gehörlosentest mit Personen; im Browser sind höchstens 20 Runden
  einstellbar, der 30-Runden-Lauf ist ein Test.

## 10. Nicht-Ziele

- Kein Deploy.
- Keine Produktionsdaten ändern.
- Keine Scratch-Commits.
- Keine 20 Pins auf der echten Karte.
- Kein zweites Brett in dieser Runde.
- Kein zusätzliches Finale-Minispiel.
- Keine freie Kameradrehung.
- Keine neuen Minispiele außer dem Karten-Modul.
- Keine Online-Multiplayer-Erweiterung.
- Keine neuen Abhängigkeiten ohne zwingenden Grund.
- Keine UI-Listen als Spielmechanik.

## 11. Definition of Done

- Graph und Regeln sind getestet.
- 20 Felder, zwei Gabelungen und Zielroute funktionieren.
- Wirtschaft, Items und Duell funktionieren.
- Minispielrotation funktioniert.
- TV und Handy sind getrennt und bedienbar.
- 88 px sowie 1280/390/320 sind geprüft.
- `tsc`, `vitest` und `build` sind grün.
- Doku ist aktuell.
- Alles ist committet und gepusht.

## 12. Stand nach der zweiten ECC-Prüfrunde

- 30 von 30 Katalogkarten sind umgesetzt (`implemented: true`), das Deck einer
  Partie besteht nur aus Katalogkarten.
- Übungsrunden gibt es jetzt auch in der Lobby: `offerFamiliePartyLobbyPractice`
  zieht eine Katalogkarte, ohne Taler, Rekord oder Album-Eintrag.
- Die zwei 15-px-Textlinks am TV haben 44 px Zielhöhe (Innenabstand mit
  negativem Außenabstand, Anzeige unverändert).
- Renn-Tastatur: Pfeile plus Leertaste/Enter, Fokusring 3 px; ein Browserbeleg
  für ein echtes Rennen fehlt noch.
- Offen: Renn-Beleg im Browser, echtes Zweitgerät, GLB-Einbau, Push.

## 13. Nachzug: Rennen üben

- Die Lobby bietet neben „Übungskarte ausprobieren“ jetzt „Rennen üben“ an:
  ein `hafenlauf…` als Übungsrunde ohne Wertung, damit die TV-Tastatur vor dem
  ersten echten Rennen geübt werden kann.
- Offen bleiben der Browserbeleg für ein Rennen
  (`ecc-race-tv-1280-keyboard.png`) und die gemessenen 44-px-Zahlen der zwei
  TV-Links; das Browser-Werkzeug war im Chat nicht mehr verfügbar.
