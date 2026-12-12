# Rezept-Kisten (Packs) – Stand

## Wo der Stand liegt

- Riss und Karten für die TV-Spiegelung liegen in der Tabelle `PackSession`
  (ein Datensatz je Code, 30 Minuten Ruhe, danach raus). Das Handy schreibt,
  der TV liest. Der TV liest alle 250 ms; die SSE-Antwort schließt sich, wenn
  die Sitzung abläuft.
- `updatedAt` trägt `@updatedAt`. Ohne das Feld erkennt der TV keinen neuen
  Stand: der Vergleich läuft über `updatedAt` und `phase`.
- Aufgeräumt wird beim Anlegen einer neuen Sitzung (`prunePackSessions`).

## Zahlen

- Bibliothek: „X von 7 geöffnet“ zählt nur die Serie **dieser Woche**.
- Sammlung: zählt alle je gezogenen Gerichte, Filter nach Tier.
- Beide Zahlen können auseinanderliegen; das ist gewollt.

## Breite am Handy

- 390 px: Pack 190 px breit, 253 px hoch.
- 360 px: Pack 180 px breit, 240 px hoch. Mehr geht nicht: die Höhe ist der
  Engpass, nicht der Rand. Die Lasche (30 % der Höhe) bestimmt die Breite nicht.
  Gewonnen wurde die Breite durch Ausblenden der Seriennummer in der Reihe und
  kleinere Abstände.

## Geprüft

- Zweiter Aufruf von `/packs` nach einem fertigen Pack startet wieder bei
  `phase=zu`, Fortschritt 0, Knopf aktiv.
