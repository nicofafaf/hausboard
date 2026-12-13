# Runde BT – Simulation spielt wirklich

## Ursache der Gleichstände
- Bei Raster-, Folgen- und Auswahlspielen hat die Simulation für alle dieselbe
  Eingabe geschickt (`index: 0`). Ergebnis: gleiche Punkte, Gleichstand.
- Bei Tippspielen waren die Tippzahlen fast gleich, und die Uhr stand still.

## Was jetzt passiert
- Raster/Folge/Auswahl: jede Person rät eine eigene Zelle.
- Tippspiele: 3 bis 4 Tipps je nach Fertigkeit, und die bessere Person tippt
  schneller (200 ms gegen 300 ms je Tipp).
- Schätzen: Streuung um das Ziel, bei Glück für beide gleich.

## Zwei Spieler: warum 60 %?
Die 60 % waren ein Messfehler. Die Simulation hat dem stärkeren Spieler in
Wissensspielen die richtige Antwort fest gegeben. Das ist kein Spiel, sondern
ein Automatiksieg. Mit geratenen Antworten und kleinen Tipp-Abständen sinkt die
Quote auf **51 %**.

## Tabelle (100 Läufe je Spielerzahl, zwei Läufe identisch)
| Spieler | Führend nach R2 gewinnt | Letzter gewinnt | Abstand | letzte Runde dreht | Schlüssel |
|---|---|---|---|---|---|
| 2 | 51 % | 53 % | 5,8 | 33 % | 31 % |
| 3 | 41 % | 31 % | 12,6 | 54 % | 29 % |
| 4 | 31 % | 11 % | 18 | 61 % | 30 % |

## Kategorien (2 Spieler)
| Kategorie | Spiele | entschieden | Quote entschieden | Schwächerer gewinnt (alle) |
|---|---|---|---|---|
| Glück | 369 | 321 | 87 % | 48,0 % |
| Geschick | 160 | 64 | 40 % | 46,9 % |
| Wissen | 100 | 69 | 69 % | 59,4 % |

## Offen
- Geschick bleibt bei 40 % entschiedenen Spielen (Ziel 70 %). Viele
  Geschick-Spiele brauchen Halten, Lenken oder ein Rennen; diese Eingaben kann
  die Simulation nicht senden, deshalb enden sie 0:0.
- Zwei Spieler: 51 %, Ziel erreicht. Die Balance-Werte blieben unverändert.
