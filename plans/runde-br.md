# Runde BR – stabile Messung

## Wiederholbarkeit
- Die Simulation setzt für jeden Lauf `Date.now` auf eine feste Uhr und
  `Math.random` auf einen Seed (mulberry32). Danach wird beides zurückgesetzt.
- Beleg: `npm run partiefahrt 100` zweimal hintereinander, `diff` meldet
  **IDENTISCH**.

## Tabelle (100 Läufe je Spielerzahl, zweimal gleich)
| Spieler | Führend nach R2 gewinnt | Letzter gewinnt | Abstand | letzte Runde dreht | Schlüssel |
|---|---|---|---|---|---|
| 2 | 60 % | 41 % | 6,4 | 35 % | 31 % |
| 3 | 29 % | 27 % | 13,1 | 41 % | 33 % |
| 4 | 32 % | 13 % | 17,3 | 54 % | 37 % |

## Kategorien (2 Spieler)
| Kategorie | Spiele | Schwächerer gewinnt | Gleichstand | Streuung |
|---|---|---|---|---|
| Glück | 363 | 41,9 % | 54 | ±49 Punkte |
| Geschick | 171 | 15,2 % | 112 | ±36 Punkte |
| Wissen | 95 | 4,2 % | 88 | ±20 Punkte |

## Was geändert wurde
- Eingaben werden je Minispiel in zufälliger Reihenfolge abgegeben, damit nicht
  immer dieselbe Person zuerst dran ist.
- Gleichstand ist ein eigener Ausgang, kein halber Sieg.

## Offen
- Glück liegt bei 41,9 %, nicht bei 50 %. Die Reihenfolge ist rotiert; der
  Restvorteil sitzt in der Spielwertung (die erste Abgabe setzt den Bezug).
  Das ist eine Regel, keine Zahl – deshalb nicht angefasst.
- Bei zwei Spielern gewinnt der Führende nach R2 60 % (Ziel ≤55 %).
- Die Kategorie-Zahlen sind grob: sie nutzen die echten Punkte aus `awards`,
  aber die Simulation spielt nur einen Aufgabentyp je Spiel.
