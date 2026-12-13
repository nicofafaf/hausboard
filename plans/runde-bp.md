# Runde BP – Balance gemessen

Simulation: `npm run partiefahrt 100` (seeds 1…100, je Spielerzahl dieselben Startbedingungen).

## Vorher (Stand 39585d5) → Nachher

| Spieler | Führend nach R2 gewinnt | Letzter gewinnt | Abstand vor letzter Runde | letzte Runde dreht | Schlüssel entscheiden |
|---|---|---|---|---|---|
| 2 vorher | 75 % | 13 % | 12,4 Taler | 3 % | 22 % |
| 2 nachher | **61 %** | **44 %** | **6,1 Taler** | **32 %** | 35 % |
| 3 vorher | 57 % | 6 % | 22,6 Taler | 6 % | 24 % |
| 3 nachher | **35 %** | **22 %** | **12,8 Taler** | **37 %** | 23 % |
| 4 vorher | 56 % | 0 % | 28,4 Taler | 12 % | 21 % |
| 4 nachher | **20 %** | **19 %** | **16,5 Taler** | **64 %** | 28 % |

Ziel: Führender höchstens ~55 %, Letzter mindestens ~15 %.
Erreicht bei 3 und 4 Spielern. Bei 2 Spielern bleibt der Führende bei 61 % –
das ist offen, siehe unten.

## Änderungen (je ein Satz)

| Wert | Vorher | Nachher | Grund |
|---|---|---|---|
| `FAMILIE_PARTY_CATCHUP` | 1 | 3 | Ein Rückstand von einem Feld soll in einem Zug aufholbar sein, nicht nur kosmetisch wirken. |
| `FAMILIE_PARTY_CATCHUP_MIN_DEFICIT` | 4 | 2 | Der Bonus greift, sobald jemand zwei Taler hinten liegt, nicht erst bei vier. |
| `FAMILIE_PARTY_FIELD_COIN_CAP` | 6 | 9 | Sonst schneidet der Deckel den Aufhol-Bonus und die doppelte letzte Runde wieder ab. |
| `FAMILIE_PARTY_ROUND_PAYOUT` | 10/7/4/2 | 8/7/5/4 | Die Rundenauszahlung war der stärkste „wer vorn ist, bleibt vorn"-Effekt. |

Schlüssel: die Rangfolge im Finale ist `[Schlüssel, Position, Taler]` – ein
Schlüsselvorsprung kann also nicht durch Taler überholt werden. Das ist
unverändert und durch die Kennzahl „Schlüssel entscheiden" belegt (23–35 %).

## Offen
- 2 Spieler: 61 % statt ≤55 %. Bei zwei Spielern entscheidet der
  Fertigkeitsunterschied der Simulation (0,5 gegen 0,7) stärker als jedes
  Gummiband; weitere Aufhol-Boni würden das Spiel kippen (getestet bis
  CATCHUP 4: 68 %).
- Minispiele je Spieltyp (Glück/Geschick/Wissen): Der Code kennt nur die
  Formen `time`, `race`, `survival`, `estimate` – keine Einteilung
  Glück/Geschick/Wissen. Die Simulation löst Minispiele nur mit Tipp-Eingaben
  auf, deshalb ist die Auswertung nach Spieltyp nicht belastbar und fehlt.
