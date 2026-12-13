# Runde BS – Fairness

## Schätzen und Glück
- Die Wertung nimmt einen festen Bezug (`targetMeters`), nicht die erste
  Abgabe. `scoreRows` teilt bei Gleichstand den Punktepool gleich auf.
- Neuer Test `lib/familieparty/minigames/fairness.test.ts`: gleiche Eingaben in
  anderer Reihenfolge ergeben gleiche Punkte.
- Glück, 2 Spieler, 100 Läufe: 363 Minispiele, 54 Gleichstand, 309 entschieden.
  Der Schwächere gewinnt **49,2 %** der entschiedenen Glücksspiele.
  Mit Gleichstand im Nenner sind es 41,9 %.

## Zwei Spieler, Varianten (je 100 Läufe)
| Variante | Führender nach R2 gewinnt |
|---|---|
| Basis (8/7/5/4, Aufhol-Bonus 3) | 60 % |
| a) Auszahlung flach 8/6 | 60 % |
| b) Aufhol-Bonus 4 | 59 % |
| c) letzte Runde doppelt nur bei Rückstand | nicht gebaut |
| d) kein Bonus für den Führenden in der letzten Runde | nicht gebaut |

Keine gemessene Variante bringt ≤55 %. Die Werte bleiben unverändert.

## Kategorien (2 Spieler)
| Kategorie | Spiele | entschieden | Schwächerer gewinnt | ohne Gleichstand | Gleichstand |
|---|---|---|---|---|---|
| Glück | 363 | 309 | 41,9 % | 49,2 % | 54 |
| Geschick | 171 | 59 | 15,2 % | 44,1 % | 112 |
| Wissen | 95 | 7 | 4,2 % | 57,1 % | 88 |

## Offen
- Zwei Spieler bleiben bei 59–60 %.
- Bei Geschick und Wissen gibt es fast nur Gleichstand, weil die Simulation je
  Spiel zu wenige verschiedene Eingaben macht. Die Quoten dort sind nicht
  belastbar.
