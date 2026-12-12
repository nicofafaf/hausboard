# Navigation und Startbild (Runde U)

## Fünf Ziele unten

`components/shell/BottomNav.tsx` zeichnet die Leiste. Sie liegt fest unten,
ist am Handy 72 px hoch (TV 80 px) und hat fünf Ziele:

| Ziel | Weg |
| --- | --- |
| Heute | `/` |
| Essen | `/essen` |
| Haus | `/haus` |
| Spiele | `/bereich/spiele` |
| Mehr | Band von rechts |

„Mehr" ist kein Link, sondern ein Knopf. Das Band enthält Woche, Verlauf,
Einkauf, Müll, Personen (nur Admin) und Einrichten. Es schließt sich durch
Wischen nach rechts, Tippen daneben, Escape oder das ×.

`lib/shell/nav.ts` trägt die Daten. Einträge mit `group: "more"` liegen im
Band; `primaryNav()` und `moreNav()` trennen sie. `navFor(role)` liefert
beides zusammen, damit jede Seite nur eine Liste braucht.

## Startbild

`app/page.tsx` ist das Startbild „Heute": oben drei offene Aufgaben der
Person, eine Zeile für wartende Bestätigungen und der nächste Mülltermin.
Darunter vier Kacheln in 2×2: Essen, Aufgaben, Spiele, Haus. Jede Kachel
zeigt eine Zahl und führt mit einem Tipp in ihren Bereich. Kein Scrollen.

`/heute` bleibt als alte Detailseite bestehen. `/tage`, `/bestaetigen` und
`/papierkorb` bleiben erreichbar, stehen aber nicht mehr in der Leiste.

## Gemeinsame Regeln

- `DetailPage` zeigt oben links immer „Zurück" (sticky) und unten den einen
  Hauptknopf über der Leiste (`.pageaction`, 56 px).
- `EssenShell` nutzt dieselbe Leiste und denselben Hauptknopf.
- Der Hauptknopf ist auf Heute, Essen, Haus, Woche, Verlauf, Müll, Personen,
  Einrichten, Meine, Bestätigen, Einstellungen, Rückblick, Packs und den
  Essen-Unterseiten gesetzt. Einkauf und die Spiele-Bühne nutzen ihr
  Formular bzw. den Karten-Knopf als Hauptaktion.

## Messwerte (lokal, 12.12.2026)

| Breite | Leiste | Startbild | Scrollen | kleinste Fläche |
| --- | --- | --- | --- | --- |
| 390 × 844 | 72 px | 844 px | nein | 71 px (Leiste), 56 px (Band) |
| 360 × 800 | 72 px | 800 px | nein | 71 px |
| 360 × 640 | 72 px | 640 px | nein | 71 px |
| 1280 × 720 | 80 px | 720 px | nein | 79 px |

Band am 390er: 335 px breit, sechs Einträge je 56 px. Schließen per Tipp
daneben und per Wischen nach rechts geprüft.
