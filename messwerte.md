# Messwerte Runde „Taler-Verdienst aus Haushaltspunkten, Wochenbonus und Essensbudget-Karte“

Datum: 22.12.2026
Basis: `origin/freebuff/runde-mythic` (Commit `def603b`), Branch `freebuff/runde-taler`.
`main` unverändert, kein Live-Deploy.

Gemessen mit Playwright (Chromium) gegen den lokalen Produktions-Build
(`next start`, `127.0.0.1:3026`) und lokale Postgres (embedded, Port 5451,
Datenbank `hausboard_taler`). Demo-Daten über `tmp/taler-seed.ts` (echte
`TaskCompletion`-Zeilen für 2026-W51 und 2026-W52), Ausgaben und Budget über
die echten Formulare am Handy eingetragen (`tmp/taler-measure.mjs`).
Rohwerte: `screenshots/runde-taler/messwerte.json`, Bilder `01`–`10` im selben Ordner.
Alle 10 Screenshots wurden angesehen.

## 1. Taler-Gutschrift und Rechnung

Regel: 1 Haushaltspunkt = 2 Taler, nur aus Haushalt (Quelle `wochenbonus`), kein Kauf mit echtem Geld.

| Woche | Person | Punkte | Punkte × 2 | Gebucht (`TalerEntry`) | ref |
|---|---|---:|---:|---:|---|
| 2026-W51 | Nico | 29 | 58 | 58 | `wochenbonus:2026-W51:nico` |
| 2026-W51 | Selina | 29 | 58 | 58 | `wochenbonus:2026-W51:selina` |
| 2026-W51 | Lukas | 29 | 58 | 58 | `wochenbonus:2026-W51:lukas` |
| 2026-W51 | Haus (Summe) | 87 | 174 | 174 | Summe der drei Zeilen |
| 2026-W51 | Gemeinsamer Bonus | – | – | 10 | `wochenbonus:2026-W51:gemeinsam` |
| 2026-W52 | Nico / Selina / Lukas | 9 / 6 / 3 | 18 / 12 / 6 | 0 (Gutschrift am Montag) | – |
| 2026-W52 | Haus | 18 | 36 | 0 (offen) | – |

- Konto `haushalt`: 174 + 10 = **184 Taler**; Summe aller Einträge = 184.
- Wochenbonus: `evaluateWeekShare` aus echten Erledigungen. 2026-W51: alle drei
  29/29 Punkte → `erfuellt`, Bonus 10 Taler gebucht. Ohne erfüllte Bedingung
  wird kein gemeinsamer Bonus gebucht (Test `lib/taler/store.test.ts`).
- Neuladen/erneutes Öffnen: `reloadCountBefore` 4, `reloadCountAfter` 4,
  Kontostand vorher 184, nachher 184 (`reloadIdempotent: true`). Eindeutigkeit
  über `TalerEntry.ref` (`@unique`) und `wochenbonus:<weekKey>:<personId>` bzw. `:gemeinsam`.

## 2. Essensbudget-Karte

- Ohne Einträge: Karte zeigt **0,00 €** ausgegeben, **Gespart 0,00 €**, Balken 0 %,
  Hinweis „Noch keine Ausgabe eingetragen. Die Karte zeigt ehrlich 0 an.“
- Über die Formulare eingetragen: Wochenbudget 150,00 €, Ausgaben
  „Wocheneinkauf“ 60,00 € und „Markt“ 35,50 € (Datum 22.12.2026, Nico).
- Ergebnis: ausgegeben **95,50 €**, gespart **54,50 €** von mindestens 50,00 €,
  Balken **100 %** (Messing-Füllung). Beide Beträge stehen so auch in der
  Datenbank (`MealExpense`: 6000 + 3550 Cents, `weekKey` 2026-W52;
  `Setting mealBudgetCents` = 15000).
- Gespart wird nur mit gesetztem Wochenbudget und mindestens einem Eintrag
  gerechnet; ohne beides 0.

## 3. Darstellung und Maße im Browser

Alle Texte ohne SVG-Beschriftung, alle sichtbaren Tasten/Links/Eingaben gemessen.

| Ansicht | Viewport | kleinster Text | Texte unter Grenze | kleinste Taste | Tasten unter Grenze | Scroll |
|---|---|---:|---:|---|---:|---|
| Handy `/essen/budget` leer | 390×844 | 18 px | 0 (< 18 px) | 94×56 px | 0 (< 56 px) | quer 390/390, hoch 2133 (scrollt) |
| Handy `/essen/budget` mit Ausgaben | 390×844 | 18 px | 0 (< 18 px) | 94×56 px | 0 (< 56 px) | quer 390/390, hoch 2452 (scrollt) |
| Handy `/essen/rueckblick?woche=vorige` | 390×844 | 18 px | 0 (< 18 px) | 106×56 px | 0 (< 56 px) | quer 390/390, hoch 2034 |
| Handy `/essen/rueckblick` (laufende Woche) | 390×844 | 18 px | 0 (< 18 px) | 106×56 px | 0 (< 56 px) | quer 390/390, hoch 2163 |
| Handy Karte `.budgt__teaser` auf `/essen` | 390×844 | 18 px | 0 (< 18 px) | 130×56 px | 0 (< 56 px) | – |
| TV `/tv/budget` | 1920×1080 | 28 px | 0 (< 28 px) | 142×56 px | 0 (< 44 px) | 1920×1080, kein Scrollen |

- TV: `scrollH 1080 / innerH 1080`, `scrollW 1920 / innerW 1920` → kein Scrollen.
- TV-Start `/tv`: Link „Budget“ im Kopf vorhanden (`tvLink: true`).
- Handy: eine Sache pro Bildschirm (Budgetkarte, dann Formular, dann Einträge,
  dann Budget/Wochenbonus); Ausgabe eintragen in wenigen Tipps (Betrag, Datum
  vorbelegt, Zweck, ein Knopf).
- Konsolenfehler: keine (`consoleErrors: []`).

## 4. Prüfungen

- `npx tsc --noEmit`: 0 Fehler.
- `npm test`: 229 Dateien, **1602 Tests** grün (davon 21 neue in `lib/taler/`).
- `npm run build`: erfolgreich.
- Migrationen in leerem Schema: `prisma migrate deploy` auf leerer Datenbank
  `hausboard_taler` erfolgreich, `prisma migrate reset --force` auf leerer
  Datenbank `hausboard_taler_reset` erfolgreich; alle Migrationen inklusive
  `20261222200000_runde_taler` angewendet.

## 5. Screenshots (`screenshots/runde-taler/`)

1. `01-handy-budget-leer-390.png` – leere Karte, ehrlich 0
2. `02-handy-budget-ausgaben-390.png` – 95,50 € ausgegeben, 54,50 € gespart, Zielbalken voll
3. `03-handy-budget-formular-390.png` – Ausgabe eintragen
4. `04-handy-budget-liste-390.png` – Einträge mit Zweck, Betrag, Datum, Person
5. `05-handy-rueckblick-vorwoche-390.png` – Vorwoche: 29 Punkte, 58 Taler gutgeschrieben
6. `06-handy-rueckblick-woche-390.png` – laufende Woche: Gutschrift am Montag
7. `07-handy-essen-390.png` – Essenbereich
8. `08-handy-budgetkarte-essen-390.png` – Budgetkarte im Essenbereich
9. `09-tv-budget-1920.png` – Budget und Rückblick groß am TV
10. `10-tv-start-budgetzugang-1920.png` – TV-Start mit Zugang „Budget“

## 6. Offen

- Der gemeinsame Bonus hängt an der bestehenden Anteilsregel (`evaluateWeekShare`):
  Offene Aufgaben der Woche erhöhen die Erwartung; der Bonus gilt, wenn alle drei
  Bewohner ihren Anteil geschafft haben.
- „Gespart“ braucht ein vom Haushalt gesetztes Wochenbudget; ohne Budget bleibt
  der Wert ehrlich 0. Ausgaben werden am Handy eingetragen, der TV ist nur Anzeige.
- Kein Push-Hinweis für den Wochenbonus, kein Export der Ausgaben.
