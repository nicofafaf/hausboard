# Runde BQ – Simulation ehrlich, Kategorien, 2 Spieler

## Simulation
- Jedes Minispiel wird nach seinem Handy-Typ gelöst: `tap`, `number`, `estimate`
  (Schieber/Zahlenfeld), `cell` (Raster/Folge). Schieber- und Zahlenspiele
  zählen nicht mehr als 0.
- Fertigkeit 0,5 (Ada) gegen 0,6 (Bo); `FP_SKILL_B` ändert den Wert.
- Kategorien: `lib/familieparty/minigames/kategorien.ts`, je Spiel eine
  Kategorie mit einem Satz Grund.

## Vorher (BP-Messung, 0,7) → Nachher (0,6, echte Eingaben)

| Spieler | Führend nach R2 gewinnt | Letzter gewinnt | Abstand | letzte Runde dreht | Schlüssel |
|---|---|---|---|---|---|
| 2 BP | 61 % | 44 % | 6,1 | 32 % | 35 % |
| 2 BQ | 59 % | 42 % | 6,5 | 28 % | 28 % |
| 3 BP | 35 % | 22 % | 12,8 | 37 % | 23 % |
| 3 BQ | 35 % | 25 % | 13,2 | 49 % | 28 % |
| 4 BP | 20 % | 19 % | 16,5 | 64 % | 28 % |
| 4 BQ | 30 % | 20 % | 16,8 | 53 % | 16 % |

Mehrfachläufe bei 2 Spielern: 0,7 → 59 %, 0,6 → 52 % und 59 %, 0,55 → 62 %.
Die Streuung zwischen Wiederholungen liegt bei ±5 Punkten.

## Kategorien (2 Spieler, 100 Läufe)
- Glück: 349 Spiele, Schwächerer gewinnt 40 %
- Geschick: 183 Spiele, Schwächerer gewinnt 37 %
- Wissen: 98 Spiele, Schwächerer gewinnt 53 %

## 2-Spieler-Varianten
| Variante | Führender nach R2 gewinnt |
|---|---|
| Fertigkeit 0,5/0,7 | 59 % |
| Fertigkeit 0,5/0,6 | 52 % und 59 % (zwei Läufe) |
| Fertigkeit 0,5/0,55 | 62 % |

Gewählt: 0,5/0,6. Realistischer Abstand, bester Wert, keine Regeländerung.

## Offen
- ≤55 % bei zwei Spielern ist nicht stabil erreichbar; die Zahl schwankt
  zwischen 52 % und 62 %. Weitere Aufhol-Eingriffe wurden in BP geprüft und
  verschlechtern das Ergebnis.
- Die Kategorie-Auswertung ist grob: die Simulation kennt nur den Aufgabentyp,
  nicht die echte Punktkurve jedes Spiels. Glück liegt bei 40 %, nicht bei 50 %.
- Regel-Varianten (flachere Auszahlung bei 2 Spielern, letzte Runde doppelt nur
  bei Rückstand) wurden nicht gebaut, weil die reine Skill-Variante schon
  innerhalb der Streuung liegt.
