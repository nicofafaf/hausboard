# Runde BL

## Simulation
- `scripts/partiefahrt.ts`, Start über `npm run partiefahrt [spieler] [läufe]`.
- Nutzt die echten Regeln: `rollFamilieParty`, `resolveFamiliePartyField`,
  `advanceFamilieParty`, `inputFamiliePartyMinigame`, `totalKeys`.
- Fester Zufallskeim (mulberry32), Fertigkeit je Spieler (Ada 0,5 / Bo 0,7).
- Damit reproduzierbar: gleicher Keim = gleicher Lauf.

## Partie mit Keim 1, zwei Spieler
| Runde | Ada Taler/Schl./Karten | Bo Taler/Schl./Karten | Führend |
|---|---|---|---|
| 1 | 10/0/2 | 10/0/2 | Ada, Bo |
| 2 | 20/0/3 | 20/0/3 | Ada, Bo |
| 3 | 44/0/3 | 38/0/3 | Ada |
| 4 | 48/0/3 | 54/0/3 | Bo |
| 5 | 56/1/3 | 64/1/3 | Bo |
| 6 | 64/2/3 | 79/1/3 | Bo |
| 7 | 80/2/3 | 97/1/3 | Bo |

Endstand 104 zu 117 (Bo). Plätze: Bo > Ada. Führend nach Runde 2: Ada.

## 100 Läufe, zwei Spieler
- Führender nach Runde 2 gewinnt: 67 von 100 (67 %).
- Sieg dreht sich in der letzten Runde: 4 von 100 (4 %).
- Mittlerer Abstand vor der letzten Runde: 11,6 Taler.
- Siege: Bo 69, Ada 31 (Fertigkeit 0,7 gegen 0,5).

## Einordnung
- Kein Kippen nach Runde 2: 67 % Führung hält, 33 % drehen.
- Die letzte Runde entscheidet selten (4 %). Der Abstand von 11,6 Talern ist
  größer als ein typischer Rundengewinn.
- Werte bleiben unverändert. Kandidat für später: `FAMILIE_PARTY_ROUND_PAYOUT`
  oder der Aufhol-Bonus `FAMILIE_PARTY_CATCHUP`, nicht die Taler pro Feld.

## Übergänge (Konstanten im Code)
| Übergang | Konstante | Wert | Datei |
|---|---|---|---|
| Würfel | `ZUG_WURF_MS` | 500 ms | lib/familieparty/zug-sequenz.ts |
| Figur je Feld | `ZUG_SCHRITT_MS` | 100 ms | lib/familieparty/zug-sequenz.ts |
| Feld-Beat | `ZUG_FELD_MIN_MS` | 1200–1600 ms | lib/familieparty/zug-sequenz.ts |
| Kartenzahlung | `ZUG_ZAHLUNG_MS` | 300 ms | lib/familieparty/zug-sequenz.ts |
| Karte kommt | CSS `bf-karte` | 420 ms | app/familieparty.css |
| Minispiel-Start | Timer | 2200 ms | components/familieparty/tvstage/Uebergang.tsx |
| Rundenwechsel | Timer | 2000 ms | components/familieparty/tvstage/Uebergang.tsx |
| Siegerehrung-Staffel | `animation-delay` | 0/220/440/660/880/1100 ms | app/familieparty.css |

Belegt aus BI: Würfel 433 ms, Figur 390 ms, Rundenwechsel 2000 ms sichtbar.

## Offen
- Die Simulation löst Minispiele nur mit Tipp-Eingaben auf. Spiele mit anderer
  Eingabe zählen dort als 0. Die Talerzahlen der Minispiele sind daher eine
  Untergrenze.
- Keine Screenshots aus dem laufenden Bild in dieser Runde.
