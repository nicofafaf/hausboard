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


# Runde „TV-Fernbedienung Pro“ (Gesten am Handy, Fokus am TV)

Datum: 22.12.2026
Basis: `origin/freebuff/runde-taler` (`a08de51`), Branch `freebuff/tv-fernbedienung-pro`.
Gemessen mit Playwright (Chromium) gegen den lokalen Produktions-Build
(`next start`, `127.0.0.1:3027`) und embedded Postgres (Port 5452, Datenbank
`hausboard_pro`). Skript: `tmp/tv-pro-measure.mjs`, Rohwerte in
`screenshots/runde-tv-pro/messwerte.json`, Bilder `01`–`06` im selben Ordner.
Alle sechs Screenshots wurden angesehen.

## 1. Gesten auf der Touch-Fläche (Wischen, Tippen)

Fläche: 176 px hoch, `touch-action: none`, ein Finger wischt (Pfeil) oder tippt
(OK), zwei Finger nach unten senden Zurück. Reaktionszeit = Wisch-Ende bis
sichtbare Änderung am TV (Fokus im Dock).

- Messungen: 20 (5 Runden × 4 Richtungen).
- Reaktionszeit: **Mittel 44,5 ms**, Median 50 ms, min 15 ms, max 67 ms.
- Rohwerte (ms): 33, 32, 15, 67, 49, 32, 33, 66, 34, 16, 65, 65, 16, 50, 50,
  50, 67, 50, 65, 34.
- Trefferquote vier Richtungen: **20 von 20 (100 %)**, 0 Fehlauslösungen,
  0 Doppelsenden (Laufnummer je Geste genau +1).
- Tipp in die Mitte: Fokus Haushalt → OK öffnet `haushalt` (`tapOk: true`).
- Einheitstests decken kurze Wege (ab 24 px), Diagonale ohne klare Richtung
  (nichts senden), Tipp/Halten, zwei Finger nach unten und Doppelsenden ab.

## 2. Maße

| Ansicht | Viewport | kleinste Taste | kleinster Text | unter Grenze | Quer-Scroll |
|---|---|---:|---:|---:|---|
| Handy Fernbedienung | 390×844 | 77×56 px („Start“) | 18 px | 0 (< 44 px) / 0 (< 16 px) | nein |
| Handy Fernbedienung quer | 844×390 | – | – | – | nein (844/844) |
| TV `/tv/budget` | 1920×1080 | 142×56 px | 28 px | 0 | nein |
| TV `/tv/chronik` | 1920×1080 | 275×56 px | 28 px | 0 | nein |
| TV `/tv/kisten` | 1920×1080 | 172×48 px | 28 px | 0 | nein |
| TV `/tv/essen` | 1920×1080 | 195×48 px | 28 px | 0 | nein |
| TV `/tv/familieparty` | 1920×1080 | 153×44 px | 28 px | 0 | nein |

- Kleinste Taste am Handy: 56 px hoch (Grenze 44 px). Kleinster Text 18 px.
- Kleinste Taste am TV: 44 px hoch (`/tv/familieparty`, „HausBoard“), sonst
  48–56 px. Kleinster Text 28 px auf allen geprüften TV-Ansichten.

## 3. Bedienung am TV

- Fokusrahmen: nach Pfeiltaste `outline: 3px solid rgb(201, 162, 39)`,
  Element „Zurück“ auf `/tv/budget`, sichtbar im Bild `03-tv-fokus-1920.png`.
- Physische Pfeiltasten auf `/tv/buehne`: Rechts bewegt den Fokus
  Heute → Haushalt, Enter öffnet `haushalt`, Escape (Zurück) führt zu `heute`.
- Alle TV-Ansichten über die Handy-Fernbedienung erreichbar: Zug → `/tv/zug`,
  Kisten → `/tv/kisten`, Chronik → `/tv/chronik`, Budget → `/tv/budget`,
  Heute → `/tv/buehne` (alle `ok: true`).
- Scrolltest langer TV-Seiten: `/tv/rueckblick` bei 1280×720 (Höhe 885 px,
  sichtbar 720 px): vorher 0, nach PageDown 165, nach PageUp 0. Die dedizierten
  TV-Flächen bei 1920×1080 scrollen nicht (Scrollhöhe = sichtbare Höhe).
- Karussell `stage__track` und Wisch-Bereiche behalten ihre Pfeiltasten
  (`tvKeyAction` liefert dort `none`, per Test belegt).

## 4. „TV läuft“ am Handy

- Startseite bei laufendem TV: Bereich „TV läuft“ mit TV-Titel („Wochenpack“),
  Hinweis und Knopf „TV steuern“; Tipp öffnet `/fernbedienung`
  (`openedRemote: true`), Bild `04-handy-tv-laeuft-390.png`.
- Schalter „Öffnen, wenn der TV läuft“ in der Fernbedienung lokal gemerkt:
  0 → 1, neues Öffnen der Startseite landet automatisch auf `/fernbedienung`
  (`geoeffnet: true`).

## 5. Prüfungen

- `npx tsc --noEmit`: 0 Fehler.
- `npm test`: 232 Dateien, **1621 Tests** grün (neu: `lib/tv/remoteGesture.test.ts`,
  `lib/tv/keys.test.ts`, `lib/tv/presence.test.ts`; `remote.test.ts` und
  `buehne.test.ts` an die neuen Bereiche Kisten/Chronik/Budget angepasst).
- `npm run build`: erfolgreich.
- Konsolenfehler: keine (`handy: []`, `tv: []`, `tv401: []`).

## 6. Screenshots (`screenshots/runde-tv-pro/`)

1. `01-handy-fernbedienung-flaeche-390.png` – Fernbedienung mit Touch-Fläche
2. `02-handy-aktive-bereiche-390.png` – aktiver Bereich „Essen“ markiert
3. `03-tv-fokus-1920.png` – Messing-Fokusrahmen am TV
4. `04-handy-tv-laeuft-390.png` – Bereich „TV läuft“ auf der Startseite
5. `05-handy-quer-844x390.png` – Fernbedienung quer
6. `06-tv-scroll-1280.png` – Scrolltest `/tv/rueckblick` 1280×720


---

# Messwerte Runde „TV-Scroll und Wochenzug am Fernseher“

Datum: 22.12.2026
Basis: `origin/freebuff/runde-taler` (`a08de51`), Branch `freebuff/tv-scroll`.
Kein Deploy, kein Merge.

Gemessen mit Playwright (Chromium, `tmp/tv-scroll-mess.mjs`) gegen den lokalen
Produktions-Build (`next start`, `127.0.0.1:3026`) und den Basis-Build
(`a08de51` in getrenntem Worktree, `127.0.0.1:3027`) mit lokaler Postgres
(`127.0.0.1:5462`, Datenbank `hausboard_tvscroll`). TV-Kontext: 1920×1080,
User-Agent Sony BRAVIA (`BRAVIA 4K GB ATV3`), angemeldet als Nico (ADMIN).
Rohwerte: `screenshots/fix-tv-scroll/messwerte-before.json` und
`messwerte-after.json`; Bilder `01`–`12` (plus `02b`) im selben Ordner.
Alle Screenshots wurden angesehen.

## 1. Wochenzug auf `/woche/zug` (TV, 1920×1080)

**Vorher (`a08de51`):** `/woche/zug` blieb auf der Handy-Bühnenansicht.

| Schritt | Wert |
|---|---|
| Pfad nach dem Öffnen | `/woche/zug` |
| `.detail__main` vor Pfeil runter | scrollTop 0, maxScroll 0 (bei 1280×720: maxScroll 21) |
| Pfeil runter (2×) | scrollTop 0 → 0, aktives Element `BODY` |
| OK (Enter) | kein Zug, `confirmVisible: false`, `WeekDraw` für 2026-W52: **0** |
| „Jetzt ziehen?“-Karte offen (bei 1280×720) | `Abbrechen`-Taste unten abgeschnitten (`detail` maxScroll 21; Pfeil runter bleibt bei scrollTop 21 stehen) |
| „Ja, jetzt ziehen“ per Pfeil runter + Enter | scrollTop 0, Fokus `BODY`, `WeekDraw`: **0** |

**Nachher:** `/woche/zug` leitet am TV auf `/tv/zug`; „Jetzt ziehen“ ist eine
große Messing-Taste (277×68 px, Schrift 32 px) und ist fokussiert.

| Schritt | Wert |
|---|---|
| Pfad nach dem Öffnen | `/tv/zug` |
| „Jetzt ziehen“ | `top 36, bottom 104, left 1450, right 1727`, vollständig im Bild, 32 px, Fokusring `4px solid rgb(242, 239, 233)` |
| Pfeil runter | Fokus bleibt auf „Jetzt ziehen“ |
| OK (Enter) | `POST /api/tv/zug` → **200**; Phase `draw`, Karte sichtbar; Ende `result` |
| Zug gespeichert | `WeekDraw` für 2026-W52: **1**, Nico 15 · Selina 15 · Lukas 15 Punkte |
| Desktop 1920 (Maus/Tastatur, Standard-UA) | bleibt `/woche/zug`, scrollTop 0 → 0, Fokus `BODY`, kein `tv-fokus` |
| Handy 390×844 | bleibt `/woche/zug`, scrollTop 0 → 0, Fokus `BODY`, kein `tv-fokus` |

Hinweis: Bei 1920×1080 ohne Browserleiste passt die Bestätigungskarte in der
alten Ansicht knapp ins Bild; auf dem Gerät (kleinere sichtbare Höhe) und bei
1280×720 wird sie unten abgeschnitten (Bild `02b`). Entscheidend ist in beiden
Fällen: Pfeil runter und OK erreichten keine Taste, der Zug startete nicht.

## 2. Vertikales Scrollen am TV (1920×1080)

| Seite | Scroller | Ausgangslage | Pfeil runter | PageDown | Ende + Pfeil runter | Pfeil hoch |
|---|---|---|---|---|---|---|
| `/haus` | `.detail__main` | scrollTop 0, max 2173 | 0 → **648** (+648) | 648 → **1728** (+1080) | scrollTop bleibt **2173**; Fokus auf Button „Waschküche: Geräte-Außenflächen putzen“ (`.tv-fokus`, `3px solid rgb(201, 162, 39)`, Rect 130–200 px, im Bild) | 2173 → 1525 (−648) |
| `/essen` | Fenster | 0, max 1224 | 0 → **648** | – | – | – |
| `/essen/kisten/staffel` | Fenster | 0, max 95 | 0 → **95** (Ende) | – | – | – |
| `/woche` | TV-Fläche (`WeekTv`) | 0, max 0, kein Bedienziel im Bild | bleibt 0 (Layout unverändert) | – | – | – |
| `/bereich/spiele` | Fenster | 0, max 301 | Karte fokussiert: 0 → **301** (Seite scrollt, Karussell unverändert) | – | – | – |

- Karussell-Schutz: Ereignis auf `stage__track`, das vorher `preventDefault()`
  bekommen hat, wirkt nicht doppelt: scrollBefore 0, scrollAfter **0**, Fokus
  `BODY`, kein `tv-fokus`. Auf `/bereich/spiele` bleibt die aktive Karte vorher
  und nachher `familieparty` (Pfeil runter/rechts), wie im Basis-Build.
- Fokus blieb in allen Messungen innerhalb des Bildes (`inView: true`).
- Konsolenfehler und `pageerror`: **0** in allen Läufen (vorher und nachher).

## 3. Prüfungen

- `npx tsc --noEmit`: **0 Fehler**
- `npm test`: **230 Testdateien, 1612 Tests grün** (10 neue in `lib/shell/tvScroll.test.ts`)
- `npm run build`: **erfolgreich**
- `node --check tmp/tv-scroll-mess.mjs`: ok

## 4. Screenshots (`screenshots/fix-tv-scroll/`)

1. `01-vorher-woche-zug-1920.png` – Handy-Bühne auf `/woche/zug` am TV
2. `02-vorher-bestaetigung-1920.png` – „Jetzt ziehen?“-Karte (1920×1080)
2b. `02b-vorher-bestaetigung-1280x720.png` – Karte unten abgeschnitten
3. `03-vorher-bestaetigung-nach-pfeil-enter-1920.png` – nach Pfeil runter + Enter unverändert
4. `03-nachher-tv-zug-taste-1920.png` – `/tv/zug` mit großer Taste „Jetzt ziehen“ und Fokusring
5. `04-nachher-tv-zug-animation-1920.png` – Zieh-Animation läuft (`draw`)
6. `05-nachher-tv-zug-ergebnis-1920.png` – Ergebnis nach OK
7. `06-nachher-haus-nach-pfeil-runter-1920.png` – `/haus` nach einem Pfeil runter (648 px)
8. `07-nachher-haus-ende-fokus-1920.png` – Ende, Seite bleibt stehen, Fokusring sichtbar
9. `08-nachher-essen-nach-pfeil-runter-1920.png` – `/essen` gescrollt
10. `09-nachher-woche-tv-1920.png` – `/woche` TV-Fläche unverändert
11. `10-nachher-kistenstaffel-nach-pfeil-runter-1920.png` – Kistenstaffel gescrollt
12. `11-desktop-1920-woche-zug-unveraendert.png` – Desktop bleibt Handy-Bühne
13. `12-handy-390-woche-zug-unveraendert.png` – Handy 390 unverändert

## 5. Offen

- Die TV-Erkennung nutzt TV-Browser-Kennzeichen (Sony BRAVIA, Android TV,
  Tizen, webOS …) oder Großbild ohne feinen Zeiger (≥ 1000 px). Ein Desktop
  mit Maus/Tastatur bleibt bewusst außen vor.
- `/woche` zeigt am TV die eigene TV-Fläche ohne Scrollbedarf; dort gibt es
  keine langen Listen. `/haus`, `/essen`, `/woche/zug` und die Kistenstaffel
  sind abgedeckt.
- Die Wiedergabe am echten Sony-Gerät wurde in dieser Runde nicht wiederholt;
  gemessen wurde per Playwright mit BRAVIA-Kennzeichen bei 1920×1080.
