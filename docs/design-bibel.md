# HausBoard Design-Bibel

Stand: Runde 22 (Wellen P + Q), 23. Dezember 2026

Diese Bibel ist die kurze, verbindliche Grundlage für alle Oberflächen von
HausBoard. Die Werte selbst stehen an genau einer Stelle:
`app/design/tokens.ts`. Die CSS-Variablen in `app/design/tokens.css` werden
daraus erzeugt (`npm run design:tokens`), der Test `lib/design/tokens.test.ts`
hält beide synchron. Die lebende Übersicht ist `/dev/styleguide` (nur Admin).

## Leitbild

HausBoard ist ein ruhiges Haus: warmes Licht, Messing als ein Akzent, klare
Schrift, keine Unruhe. Am Fernseher liest man aus drei Metern, am Handy mit
dem Daumen. Jede Fläche sagt zuerst, was jetzt wichtig ist, und lässt den Rest
still.

Der TV-Rahmen aus Runde 20 (`.tvframe`, vierzehn Bühnen, eigenes Messing-Symbol
je Thema) bleibt die Grundlage. Er wird nicht ersetzt, sondern von den neuen
Tokens, Bausteinen und der gemeinsamen Symbolfamilie aus Runde 22 umschlossen.

## Regeln

1. **Eine Quelle.** Farben, Schriftgrößen, Abstände, Radien, Schatten/Licht,
   Bewegungsdauern und Kurven kommen aus `app/design/tokens.ts`. Keine neuen
   Hex-Werte, Pixelgrößen oder Kurven in Seiten-CSS.
2. **Farben.** Grund `#0b0d10`, erhöhte Fläche `#12161c`, Kante `#1e252e`,
   Messing `#c9a227`, warmes Licht `#f2efe9`, Sekundärtext `#9aa3ad`. Dazu
   zwei ruhige Funktionsfarben: Erfolg `#7bbf9a` und Warnung `#d98c5f`.
   Farbe ist nie die einzige Information; Text, Symbol und Form begleiten sie.
3. **Schrift.** Am TV: Titel 56, Bereich 44, Inhalt 32, kleinste Stufe 28.
   Am Handy: Titel 28, Karte 18, Text 16, Nebentext 14. Nichts darunter.
4. **Abstände und Radien.** Abstände nur 4, 8, 12, 16, 24, 32, 48. Radien nur
   8, 12, 16, 24. Keine Zwischenwerte wie 10, 14 oder 18.
5. **Licht statt harter Kante.** Zwei Schattenebenen (`--ds-shadow-1`,
   `--ds-shadow-2`), eine Fokus-Aura (`--ds-shadow-focus`), weiche
   Messing-Wäsche und feine Lichtkanten. Kein Neon, kein Glas.
6. **Fokus und Ziele.** Fokusring immer 3 px Messing mit 4 px Abstand. Klickziele
   mindestens 48 × 48 px, am TV 56 × 56 px.
7. **Bewegung.** Sechs Dauern: Fokus 120 ms, Drücken 90 ms, Karte 240 ms,
   Bereich 380 ms, Bühne 380 ms, Zahl 500 ms. Zwei Kurven: Standard und
   Auslauf. Keine Sprünge; bei `prefers-reduced-motion: reduce` steht alles still.
8. **Ein Baustein, ein Aussehen.** Karte, Aufgabenzeile, Personen-Chip,
   Knöpfe, Zahlenanzeige, Leiste, Fokusring, Dialog, Fortschritt, Symbolknopf,
   `Icon` und die vier Zustände kommen aus `components/ui/hb/`. Seiten dürfen
   sie nicht einzeln nachbauen oder überschreiben.
9. **Symbole.** 40 eigene Zeichnungen im 24er-Raster, 2 px Strich, runde
   Enden, `currentColor`, Messing auf Dunkel. Drei Varianten: Linie (Standard),
   gefüllt (aktiv/Fokus am TV) und klein (14 px im Text). Keine Emojis, keine
   fremden Bilder, keine KI-Bilder. Neue Symbole nur über `Icon` und
   `ICON_NAMES`.
10. **Sprache.** Deutsch, Du-Form, kurz und ruhig. Keine technischen Meldungen
    auf dem Bildschirm; Fehler sagen die Ursache und bieten einen Rückweg.
11. **TV-Rahmen.** `app/tv/tv-wave-i.css` bleibt für alle TV-Bühnen gültig.
    Neue Bausteine dürfen ihn nicht verschieben; TV-Text bleibt ab 28 px.
12. **Handy und TV.** Jede neue Fläche wird bei 390 × 844, 1280 × 720 und
    1920 × 1080 geprüft: keine Überlappung, kein abgeschnittener Text, kein
    Scrollen am TV, keine Elemente außerhalb des Bildes.

## Tokens

| Gruppe | Quelle | CSS-Variablen | Werte |
| --- | --- | --- | --- |
| Farben | `designTokens.colors` | `--ds-color-*` | 8 Farben (6 Hausfarben + Erfolg/Warnung) |
| Schrift TV | `designTokens.typography.tv` | `--ds-type-tv-*` | 56 / 44 / 32 / 28 px |
| Schrift Handy | `designTokens.typography.mobile` | `--ds-type-mobile-*` | 28 / 18 / 16 / 14 px |
| Abstände | `designTokens.space` | `--ds-space-1 … 7` | 4 / 8 / 12 / 16 / 24 / 32 / 48 px |
| Radien | `designTokens.radii` | `--ds-radius-sm … xl` | 8 / 12 / 16 / 24 px |
| Schatten | `designTokens.shadows` | `--ds-shadow-1/2/focus` | leise Tiefe, Fokus-Aura |
| Licht | `designTokens.light` | `--ds-light-*` | Messing-Wäsche, Kante, Erfolg/Warnung-Wäsche |
| Bewegung | `designTokens.motion` | `--ds-dur-*`, `--ds-ease-*` | 120 / 90 / 240 / 380 (Bereich) / 380 (Bühne, `--ds-dur-stage`) / 500 ms, 2 Kurven |

Die alten Namen `--ds-bg`, `--surface`, `--line`, `--text`, `--accent`,
`--ds-space-*`, `--ds-radius-*`, `--ds-dur-fast/mid/slow` und `--ds-ease*`
sind in `tokens.css` Aliase auf dieselben Tokens. `app/design-system.css`
dupliziert keine Werte mehr; `app/globals.css` hält nur noch die
Tailwind-Theme-Namen (`@theme`, für Tailwind-Utilities) und Aliase.
`app/fundament.css`, `app/familieparty.css` und einzelne Seiten-CSS tragen
noch alte Einzelwerte (siehe Seitenstand).

## Komponentenliste

Alle Komponenten liegen in `components/ui/hb/`, das CSS in
`components/ui/hb/hb.css`. Export über `components/ui/hb/index.ts`.

| Code-Name | CSS-Klasse | Aufgabe | Eingesetzt in |
| --- | --- | --- | --- |
| `Karte` | `.hb-card` | Ruhige Fläche für Inhalt, Lichtkante, Schatten; öffnet mit 240 ms | Styleguide, `/personen`, `/mehr` |
| `Aufgabenzeile` | `.hb-taskrow` | Titel, Nebenzeile, Status, Punkte, Aktion; `collapsible`/`collapsed` klappt in 240 ms ruhig zu | Styleguide, Erfolg |
| `PersonenChip` | `.hb-person` | Bild oder Buchstabe, Name, Rolle, inaktiv | Styleguide, `/personen` |
| `PrimaerKnopf` | `.hb-btn.hb-btn--primary` | Die eine klare Aktion (Button oder Link), gibt beim Drücken 90 ms nach | Styleguide, `/personen`, Dialog |
| `SekundaerKnopf` | `.hb-btn.hb-btn--secondary` | Ruhige zweite Aktion | Styleguide, `/personen`, `/mehr`, Zustände |
| `Zahlenanzeige` | `.hb-number` | Zahl mit Label/Einheit, zählt in 500 ms per rAF hoch | Styleguide, Erfolg |
| `Leiste` | `.hb-bar` | Segment-Leiste für Reiter, Filter, Bereiche | Styleguide |
| `Fokusring` | `.hb-focusring` | Sichtbarer Messing-Ring für Tastatur/Fernbedienung, 120 ms | Styleguide |
| `Dialog` | `.hb-dialog` | Rückfrage oder Bestätigung, inline oder Overlay, öffnet in 240 ms | Styleguide |
| `Fortschritt` | `.hb-progress` | Balken mit Wert und Label, Farbe nie allein | Styleguide |
| `Symbolknopf` | `.hb-iconbtn` | Quadratisches Ziel mit Symbol und lesbarem Namen | Styleguide, Dialog |
| `Laden` | `.hb-state.hb-state--loading` | Spinner plus Statuszeile, weiche Kurve statt linear | Styleguide |
| `Leer` | `.hb-state.hb-state--empty` | Sagt, was fehlt, mit Aktion | Styleguide, `/personen` |
| `Fehler` | `.hb-state.hb-state--error` | Ursache und Rückweg, `role="alert"` | Styleguide, `/personen` |
| `Erfolg` | `.hb-state.hb-state--success` | Kurze Bestätigung mit Haken, 240 ms | Styleguide, `/personen` |
| `Icon` | `.hb-icon`, `.hb-icon--line/filled/small` | Zentrales Symbol mit Namensliste und Typen; 40 Symbole, drei Varianten | Navigation, Konsole, TV-Bühnen, Spiele, Welt, Kisten, Taler, Chronik, Budget, Müll, Styleguide |

Zusätzlich: `Icon` (`components/ui/hb/Icon.tsx`) ist die Quelle für alle
Symbole (`ICON_NAMES`, `IconName`, `ICON_LABELS`, `iconForTvTopic`,
`iconForHref`). `Symbol` (`components/ui/hb/Symbol.tsx`) bleibt als
Kompatibilitäts-Re-Export für ältere Aufrufe; `SYMBOL_NAMES` wird aus
`ICON_NAMES` gespeist.

## Symbolliste

`Icon name="…"`, alle 24er-Raster, 2 px Strich, runde Enden, drei Varianten:
`line` (Standard), `filled` (aktiv/Fokus am TV), `small` (14 px im Text).
Alle 40 stehen in `/dev/styleguide#symbole` mit Name und Code.

| Name | Bedeutung |
| --- | --- |
| `plus` | Hinzufügen |
| `check` | Erledigt / Erfolg |
| `close` | Schließen / Abbrechen |
| `chevron-left` | Zurück |
| `chevron-right` | Weiter |
| `clock` | Zeit / offen |
| `trash` | Löschen / Müll |
| `edit` | Bearbeiten |
| `home` | Zuhause |
| `list` | Liste / Einkauf |
| `play` | Start / Abspielen |
| `pause` | Anhalten / Pause |
| `warn` | Warnung / Fehler |
| `info` | Hinweis |
| `user` | Person |
| `settings` | Einstellungen |
| `refresh` | Aktualisieren |
| `calendar` | Kalender / Tag |
| `search` | Suchen |
| `star` | Favorit / Belohnung |
| `sun` | Heute / Tag |
| `week` | Woche / Wochenzug |
| `plate` | Essen |
| `house3d` | Haus / Haus 3D |
| `tv` | TV / Fernbedienung |
| `gamepad` | Spiele |
| `globe` | Welt / Weltkarte |
| `chest` | Kisten |
| `coin` | Taler |
| `book` | Chronik / Rückblick |
| `budget` | Budget |
| `moon` | Abend |
| `crown` | Mythic / Erfolg |
| `box` | Pack / Box |
| `bell` | Erinnerung |
| `link` | Koppeln |
| `grid` | Übersicht |
| `broom` | Haushalt / Pflegen |
| `trophy` | Punkte / Spielstand |
| `compass` | Übersicht / Orientierung |

## Bewegungsliste

Einzige Quelle: `designTokens.motion` in `app/design/tokens.ts`. Die alten
Namen `--motion-fast/mid/slow`, `--ease-standard/out` zeigen auf dieselben
Werte; TV nutzt `--ds-dur-stage` (380 ms) und die Auslauf-Kurve.

| Name | Dauer | Kurve | Wofür |
| --- | --- | --- | --- |
| Fokus | 120 ms | Standard `cubic-bezier(0.4, 0, 0.2, 1)` | Fokusring, Hover, Farbwechsel (auch box-shadow am Fokus) |
| Drücken | 90 ms | Standard | Knopf gibt beim Tippen minimal nach (`:active`) |
| Karte | 240 ms | Auslauf `cubic-bezier(0.22, 1, 0.36, 1)` | Karte öffnen (`hb-card-open`), Dialog/Backdrop (`hb-dialog-open`), Erfolg, Aufgabenzeile klappt zu |
| Bereich | 380 ms | Auslauf | Bereichswechsel/Seiteneinblendung (`hb-view-in`), Styleguide `#ablaeufe` |
| Bühne | 380 ms | Auslauf | TV-Bühnenwechsel (`tvf-fade`), am TV langsam und mit Pause bei Berührung |
| Zahl | 500 ms | Auslauf (rAF) | Zahlenanzeige zählt ruhig hoch, z. B. Taler 12 → 15 |

Tatsächlich umgesetzt: Karte öffnen, Dialog, Bereichswechsel, Zahl zählt hoch,
Erfolg (Taler hochzählen und Aufgabenzeile klappen), TV-Bühnenwechsel mit
Pause bei Berührung. `prefers-reduced-motion: reduce` schaltet Animationen und
Übergänge ab; Zahlen springen sofort, die TV-Pause bleibt erhalten.

## Seitenstand (Runde 22)

**Symbolfamilie und Bewegung umgesetzt**

- `components/ui/hb/Icon.tsx`: 40 eigene Symbole, 24er-Raster, 2 px Strich,
  runde Enden, Varianten `line`/`filled`/`small`, feste Namensliste und Typen.
- Symbole in Konsole (`BottomNav`, `DesktopRail`, `AreaRail`, `AppNav`,
  `DetailPage`/`Stage`, Hero-Überschriften, `/mehr`, `/personen`,
  `/einstellungen`, Start, Tag, Woche, Essen, Haus, Müll), allen `/tv/*`-Bühnen
  (Dock, Titel, Zustände, Kisten, Taler, Chronik, Budget, Müll, Zug, Sonntag,
  Rückblick, Erinnerung, Familieparty, Essen/Sammlung/Duell, Wochenpack),
  Spielen/Welt, Kisten, Budget und Chronik.
- `/dev/styleguide`: alle 40 Symbole × 3 Varianten mit Name und Code unter
  `#symbole`, sechs Bewegungskacheln und echte Abläufe zum Auslösen unter
  `#ablaeufe` (Karte, Dialog, Bereichswechsel, Zahl, Erfolg).
- Geprüft mit `scripts/design-pq-check.mjs`: 56 Konsolenseiten bei 390 × 844
  (kein horizontales Scrollen, Text ≥ 16 px, Ziele ≥ 48 px, 0 Elemente
  außerhalb) und 19 TV-Flächen bei 1280 × 720 (Text ≥ 28 px, Ziele ≥ 56 px,
  0 Überlappungen, 0 Elemente außerhalb). Dazu `scripts/tv-welle-i-check.mjs`
  mit 32 Fällen, 0 Fehlern, Pause bei Berührung und reduzierter Bewegung.
- Screenshots in `screenshots/design-p/`: vorher/nachher für Konsolenseiten
  und TV-Bühnen sowie die Symbolsektion des Styleguides.

**Weiter offen**

- Viele Konsolen- und TV-Flächen nutzen weiterhin ihre eigenen CSS-Klassen
  statt der React-Bausteine aus `components/ui/hb/`; die Symbole und die
  Mindestziele sind dort jetzt gesetzt, die Bausteine stehen noch aus.
- `/spiele` zeigt auf den Karten Platzhalter, weil die 3D-Assets unter
  `public/assets/familieparty3d/` im Checkout fehlen (`npm run assets:check`
  meldet das; nicht durch Runde 22 verursacht).
- Die TV-Sammlung kürzt lange Gerichtnamen per Zeilenbegrenzung; die
  Sichtprüfung ist in `design-pq-check` als Hinweis geführt, nicht als Fehler.
- Das alte `.tvframe`-Rahmen-CSS aus Runde 20 bleibt für alle TV-Bühnen
  gültig; neue Bausteine verschieben es nicht.

## Seitenstand (Runde 23)

**Wellen R (Handy) und S (TV) umgesetzt**

- Alle 61 Konsolenseiten (390 × 844) auf die Bausteine aus `components/ui/hb/`
  umgestellt: `Karte`, `Aufgabenzeile`, `PersonenChip`, `PrimaerKnopf`,
  `SekundaerKnopf`, `Zahlenanzeige`, `Leiste`, `Fokusring`, `Dialog`,
  `Fortschritt`, `Symbolknopf` sowie `Laden`/`Leer`/`Fehler`/`Erfolg`.
  Insgesamt 140 Dateien unter `app/` und `components/` nutzen die hb-Bausteine.
- Die 40 eigenen Symbole aus `components/ui/hb/Icon.tsx` werden überall
  benutzt; keine Emojis, keine Fremd-Icons, keine Fremd-URLs (Scan: 0 Treffer).
- Alte Karten-, Knopf- und Zeilen-Klassen der Konsolenflächen sind ersetzt; auch
  die letzten `.btn`-Reste in `familieparty/spiel/sofort`, `AccountMenu`,
  `InstallHint` und `FamiliePartyPracticeOffer` hängen jetzt an hb-Knöpfen.
  Layout und Funktion bleiben erhalten; Essen- und Kochbuch-Raster mobil auf
  `minmax(0, 1fr)` bzw. natürliches vertikales Scrollen begrenzt, die
  Wischseite `/essen` bleibt fest hoch.
- Alle 19 TV-Bühnen (1280 × 720) nutzen denselben `tvframe` plus hb-Bausteine
  und Symbole: Übersicht, Haus, Essen (Kisten, Alltag, Duell, Sammlung), Zug,
  Kisten, Chronik, Budget, Müll, Sonntag, Koppeln, Erinnerung, Rückblick,
  FamilieParty und Pack. Die TV-Größen stehen zentral in `app/tv/tv-hb.css`
  (Text ≥ 28 px, Ziele ≥ 56 px) und sind in `app/tv/layout.tsx` eingebunden;
  Dock, Wischen und Pause bei Berührung bleiben unverändert.
- Farben unverändert: `#0b0d10`, Messing `#c9a227`, warmes Licht `#f2efe9`,
  Sekundärgrau `#9aa3ad`; kein Neon, kein Glas, keine Emojis; keine neuen
  Abhängigkeiten, keine KI-Bilder.

**Messung mit `scripts/design-rs-check.mjs` (`tmp/r23-design-rs.log`, `.json`)**

- Handy 390 × 844: 61/61 Seiten OK; Überlappungen 0, Elemente außerhalb 0,
  kleinste Schrift 16 px (0 unter 16), kleinste Ziele 48 × 48 px (0 unter 48),
  waagerechtes Scrollen 0 Seiten.
- TV 1280 × 720: 19/19 Bühnen OK; Überlappungen 0, Elemente außerhalb 0,
  kleinster gemessener Text 28 px (0 unter 28), kleinste Ziele 56 × 56 px
  (0 unter 56), waagerechtes Scrollen 0 Bühnen.
- `scripts/tv-welle-i-check.mjs`: 32 Fälle, 0 Fehler, 0 Fehlschläge (inkl.
  Pause bei Berührung und reduzierter Bewegung; `tmp/r23-tv-check.log`).
- `scripts/design-pq-check.mjs`: Symbole (40 Karten, 120 SVGs), Bewegung,
  56/56 Konsolenseiten und 19/19 TV-Flächen bestanden (`tmp/r23-design-pq.log`).
- `npx tsc --noEmit`, `npm run build`, `npm test` grün (249 Testdateien,
  1728 Tests; `tmp/r23-test.log`).
- Screenshots vollständig pro Seite: `screenshots/design-r/` mit
  `vorher-`/`nachher-` für alle 61 Handy-Seiten (Vorher aus Runde 22, `53f4467`)
  und `screenshots/design-s/` mit `vorher-`/`nachher-` für alle 19 TV-Bühnen,
  jeweils 390 × 844 bzw. 1280 × 720.

**Weiter offen**

- Die 3D-Assets unter `public/assets/familieparty3d/` fehlen weiterhin
  (`npm run assets:check` endet mit Exit 1); `/spiele` zeigt auf den Karten
  deshalb weiter die fehlenden Bilder statt neuer Platzhalter.
- Interne Spielpad-/Spielbildschirme außerhalb der festen `/tv/*`-Bühnen
  (u. a. `FamiliePartyTv`, `FamiliePartyPad`, Sofort-/Room-/Pack-/Week-/
  Welt-/WoLiegtWas-Tv) sowie Sonderkarten (`RoomList`, `HouseBoard`,
  `Haus3dPhone`, `WorldDiorama`-Steuerknöpfe) nutzen weiter eigene
  Gamepad-/Sonder-CSS und `.btn`-Klassen; die festen TV-Bühnen sind umgestellt.
- Die TV-Sammlung kürzt lange Gerichtnamen weiter per Zeilenbegrenzung; die
  Sichtprüfung bleibt Hinweis in `design-pq-check`, kein Fehler.
- `/essen/sammlung` kürzt den langen Titel auf 390 px per Ellipsis
  (bestehendes Layout); Suche und Zähler stehen jetzt vollständig im Raster.

## Seitenstand (Runde 24)

**Welle T (Feinzustände) und Reste aus Runde 23 umgesetzt**

- Jede Seite und jede TV-Bühne hat jetzt echte Zustände statt weißer Fläche
  oder Textrest:
  - **Laden**: `Laden` zeigt Spinner, Statuszeile und ein ruhiges Skelett aus
    drei Balken (hb.css/tv-hb.css, reduced motion beachtet). Dazu globale
    Lade- und Fehlergrenzen mit „Nochmal“ für Handy und TV:
    `app/loading.tsx`, `app/error.tsx`, `app/global-error.tsx`,
    `app/tv/loading.tsx`, `app/tv/error.tsx`.
  - **Leer**: klare Ansage, was fehlt, plus nächster Schritt. Echte Stellen:
    keine Aufgaben heute, keine Mülltermine, leerer Einkauf, kein Essen im
    Wochenpack, TV ohne Kopplung (`TvPairPage`), leere Gruppen im Wochenplan,
    kein Push eingerichtet.
  - **Fehler**: Ursache und Knopf „Nochmal“. Echte Stellen: falscher
    Beitritts-Code (`/spiele/beitreten?code=000000`), fehlgeschlagene
    Serveraktionen (z. B. Aufgaben erledigen, Einkauf, Tag speichern) und die
    Fehlergrenzen.
  - **Erfolg**: kurze Bestätigung mit Taler-/Punkte-Rückmeldung
    (`+P Punkte · +T Taler gutgeschrieben.`) bei erledigten Aufgaben,
    Tag-Aufgaben und in der Aufgabenkarte; Erfolgszustand auch nach
    gespeicherten Einstellungen (`/tage?ok=1`) und Zutaten in der
    Einkaufsliste.
- Zustandswechsler für Messung und Screenshots: `components/ui/ZustandProbe.tsx`
  mit `?zustand=laden|leer|fehler|erfolg`, nur für angemeldete Nutzer oder mit
  TV-Cookie `hausboard_tv`; blendet den Seiteninhalt aus und setzt den
  hb-Zustand an Stelle der Seite (TV mit `.tvframe`-Klasse für die
  TV-Größen).
- TV-Bühnen laufen in `components/shell/AppFrame.tsx` als eigene Bühne
  (`/tv`, `/tv/*`) ohne Handy-Hülle; damit erscheint auf TV-Seiten kein
  „HausBoard“-Brand mehr über dem Rahmen.
- Interne Spielbildschirme auf hb-Bausteine und die 40 Symbole umgestellt:
  `FamiliePartyTv`, `FamiliePartyPad`, `FamiliePartySpectator`,
  `SoloMinigame`, `RacePad`, `HeilbronnPads`, `JoinCodeForm`,
  `RoomController`, `SofortTv`/`SofortPad`, `RoomTv`, `PackTv`, `WeekTv`,
  `WeltTv`, `WoLiegtWasTv`. Eigene Gamepad-CSS bleibt nur für das Spielfeld
  (Steuerkreuz, Wischfläche), nicht für Knöpfe und Karten.
- Sonderkarten auf hb-Bausteine und Symbole umgestellt: `RoomList`,
  `HouseBoard`, `Haus3dPhone`, `WorldDiorama`-Steuerknöpfe (samt CSS).
- Fehlende Assets ergänzt:
  - 13 fehlende FamilieParty-3D-Assets (Fluss, Ufer, Weg, Brücke Neckarsteg,
    Brücke Wartberg, Sockel 01–08) als eigene GLB-, LOD- und
    Generator-Dateien über `scripts/generate-missing-3d.mjs`; der Ordner
    `public/assets/familieparty3d/` enthält jetzt 86 Dateien
    (28 volle Modelle, 28 LODs, 28 Generatoren + README).
  - Sechs eigene SVG-Spielcover (640 × 360 und 1280 × 720) für Quiz,
    Reaktion und Wer bin ich in der festen Palette (`#0b0d10`, `#c9a227`,
    `#f2efe9`, `#9aa3ad`); die alten KI-WebP-Cover sind gelöscht,
    `lib/games/types.ts` zeigt auf die SVGs, `/spiele` und
    `/bereich/spiele` zeigen echte Bilder. Keine Emojis, keine Fremdassets.
- Lange Gerichtnamen: TV-Sammlung (`/tv/essen/sammlung`) zeigt den vollen
  Namen mit festem Umbruch auf zwei Zeilen bei 28 px; `/essen/sammlung` bricht
  Namen ebenfalls auf zwei Zeilen bei 16 px um, statt sie einzeilig
  abzuschneiden.

**Messung mit `scripts/design-t-check.mjs` (`tmp/r24-design-t.log`, `.json`)**

- Handy 390 × 844: 61/61 Seiten OK, 244/244 Zustände (Laden, Leer, Fehler,
  Erfolg je Seite); Überlappungen 0; kleinste Schrift 16 px; kleinste Ziele
  93 × 48 px; waagerechtes und senkrechtes Scrollen: nein.
- TV 1280 × 720: 19/19 Bühnen OK, 76/76 Zustände; Überlappungen 0; kleinste
  Schrift 28 px; kleinste Ziele 158 × 56 px; waagerechtes Scrollen: nein.
- Echte Einsatzstellen im Lauf geprüft: falscher Code
  (`/spiele/beitreten?code=000000`), Erfolg Gespeichert (`/tage?ok=1`),
  TV ohne Kopplung (`/tv/koppeln`). Zusätzlich im QA-Bestand angesehen:
  leerer Einkauf (`/einkauf`) zeigt den Leer-Zustand; `/heute` und `/muell`
  haben im Bestand offene Daten, ihr Leer-Zustand ist über die Probe und die
  Komponenten abgedeckt.
- `scripts/design-rs-check.mjs`: Handy 61/61 OK, TV 19/19 OK, Fehler 0
  (`tmp/r24-design-rs.log`).
- `scripts/design-pq-check.mjs`: 56/56 Konsolenseiten OK, 19/19 TV-Flächen OK,
  40 Symbole/120 SVGs OK, alle Prüfungen bestanden (`tmp/r24-design-pq.log`);
  die Wartezeit vor der Messung wurde von 420 ms auf 750 ms erhöht, damit die
  240-ms-Eingangsanimation der hb-Karten abgeschlossen ist.
- `scripts/tv-welle-i-check.mjs`: 32 Fälle, 0 Fehler, 0 Fehlschläge
  (`tmp/r24-tv-check.log`), inklusive Pause bei Berührung und reduzierter
  Bewegung.
- `npm run assets:check`: 28 volle Dateien, 28 LOD-Dateien, alle Prüfungen
  bestanden (`tmp/r24-assets.log`).
- `npx tsc --noEmit`, `npm run build`, `npm test` grün (249 Testdateien,
  1728 Tests; `tmp/r24-test.log`).
- Screenshots in `screenshots/design-t/` (21 PNGs): je Zustand vorher/nachher
  für Handy 390 × 844 (Laden, Leer, Fehler, Erfolg) und TV 1280 × 720
  (Laden, Leer, Fehler, Erfolg, ohne Kopplung), dazu `/spiele` vorher/nachher
  und der falsche Code am Handy. Die Nachher-Bilder wurden angesehen.

**Weiter offen**

- Die echten Leerzustände von `/heute` (keine Aufgaben) und `/muell` (keine
  Mülltermine) sind im aktuellen QA-Datenbestand nicht erreichbar, weil dort
  Aufgaben und Mülltermine vorhanden sind; Code, Probe und Tests decken sie ab.
- Der `lowContrast`-Hinweis in `tv-welle-i-check` für „Ziehen · Gratis“ in
  den Kisten (Textfarbe gleich Hintergrund) bleibt ein Hinweis ohne Fehler und
  wurde in Runde 24 nicht angefasst.
- Kein Deploy in dieser Runde.

## Seitenstand (Runde 25)

**Welle U – Abnahme von Teil 1 (Wellen N–U)**

- Ehrliche Abnahme aller 61 Handy-Routen (390 × 844), 19 TV-Routen
  (1280 × 720), Zustände, Kopplung und Netz weg; vollständiges Protokoll mit
  Seitenlisten, Messwerten und Geräteprüfliste in `docs/abnahme-teil-1.md`.
  Urteil: **nicht fertig** (TV-Sammlung kürzt lange Gerichtnamen weiter,
  verborgene Dialog-/Spiel-CSS nicht flächendeckend geprüft, echte Geräte
  fehlen).
- Behoben: `.hb-card` öffnet mit `animation-fill-mode: backwards`, damit
  `position: fixed` auf `/tag` wieder am Fenster klebt; doppelte feste
  Aktionen auf `/essen/duell` und `/essen/kisten` entfernt; mobiler
  Kochbuch-Kopf ohne Ellipsis; Gerichtnamen ohne Wort-Hartkürzung und mit
  freien Unterlängen (`/essen/kisten/alltag`, `/tv/essen/alltag`); Memory
  `/spiele/solo` auf hb-Knopf, `Laden` und `Erfolg`; `.panel` auf `/muell`
  durch `hb-card` ersetzt; Off-Palette `#d9b342` und `#151a1f` sowie
  Kontrastwerte 0,48 → 0,62 bereinigt; Design-Hinweis als Bildunterschrift
  auf `/wo-liegt-was` ersetzt; Sicherheits-Gate zeigt nur noch einen Weg zu den
  Einstellungen; Leerzustände mit nächstem Schritt ergänzt.
- Neu: globales `components/ui/OfflineGate.tsx` (Netz-weg-Zustand mit Ursache,
  nächstem Schritt und TV-Größen); TV-Sammlung liest `?seite=` und blättert
  mit ↑/↓, Fuß zeigt `Seite x / y`.
- Korrektur zu Runde 24: Die TV-Sammlung zeigt den vollen Gerichtnamen
  **nicht** – bei durchschnittlich 45,1 Zeichen und 7×3-Raster bleiben Namen
  nach zwei Zeilen gekürzt; das ist als offener Punkt geführt.
- Belege: `screenshots/abnahme-1/` (8 Bereichsübersichten, Vorher/Nachher der
  behobenen Stellen) und `tmp/r25-abnahme.log` (Skripte mit Datum).
- Kein Deploy in dieser Runde.
