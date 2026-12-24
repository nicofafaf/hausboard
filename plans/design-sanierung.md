# Runde 31 – Design-Grundsanierung: Plan und Leitbilder

Datum 23.12.2026 · Branch `freebuff/stand-2026-12-22` · Basis `d51677a` (Runde 29) · kein Deploy, kein SSH.
Kein Produktivcode umgebaut. Neu sind nur dieser Plan, `plans/prototypen/` und `screenshots/runde-31/`.

## 0. Ehrlicher Befund zuerst

Nico hat am Sony-TV Dunkelblau, Knallgelb und ein riesiges Funk-Symbol auf `/tv/koppeln` gesehen.
Was der Stand `d51677a` **und** die live ausgelieferte CSS von `hausnsu.de` tatsächlich enthalten:

- **0 alte Blau-Hex-Werte.** Alle Hex-Werte in CSS sind aus der Palette (`#0b0d10`, `#12161c`, `#1e252e`, `#c9a227`, `#f2efe9`, `#9aa3ad`, `#7bbf9a`, `#d98c5f`). Auch in TSX/SVG: 0 fremde Hex-Werte.
- **40 alte Blau-/Türkis-/Neon-rgb-Werte in 8 CSS-Dateien** (breit gezählt inkl. Grün/Türkis und warmem Licht: 79 in 12 Dateien). Sie sitzen fast alle in Spiel-/Welt-/FamilieParty-CSS, nicht auf `/` oder `/tv/koppeln`.
- Die live geladene CSS (`/_next/static/css/*.css`) ist farbgleich mit dem Repo. Ein dunkelblauer Grund mit knallgelben „Dein Tag“-Knöpfen oder ein Neon-„TV · KOPPELN 21:02“ ist mit diesem Stand **nicht reproduzierbar**. Mögliche Ursachen: älterer Build am TV, TV-Browser-Cache oder ein anderes Geräteprofil. Das wird in Welle 0 am echten Sony geprüft (Build-Kennung und Cache leeren), bevor jemand blind CSS sucht.
- **Was in jedem Fall stimmt:** Das Design ist „aufgesetzt statt abgelöst“. Die Tokens gibt es, aber darüber liegen weiter alte Schichten:
  - `TvFace` zeichnet auf **jeder** TV-Bühne ein festes, bis zu 500 px großes Symbol mit `opacity: 0.2` hinter den Inhalt (`z-index: -1`). Auf `/tv/koppeln` ist das das „Funk-Symbol als Wasserzeichen hinter dem Text“.
  - `.tvkeys` ist eine feste Leiste unten (`position: fixed`, `z-index: 200`). Seiten halten sich mit Padding-Hacks Platz frei; `/tv/koppeln` hat dafür `padding-bottom: clamp(120px, 15vh, 150px)`. Im Zustand „Nur im TV-Modus“ (`Leer`) ragt der Inhalt über diese Reserve und schiebt sich unter die Farbtasten-Zeile.
  - 66 feste Elemente, 159 `z-index`-Werte, 243 `!important` (davon 90 in `tv-wave-i.css`), 477 Verläufe, 7 `backdrop-filter` (Glas) und 89 Pseudo-Elemente liegen über und neben den Tokens.
  - 4.661 Farbwerte stehen als Literal im CSS, nur 3.506 `var()`-Aufrufe stehen davor. 40 % der CSS (26.548 Zeilen) wird auf **jeder** Seite geladen.

Kurz: Die Farben sind schon die richtigen. Die **Bauweise** ist der Schrott – und sie erzeugt genau die beschriebenen Überlagerungen.

## 1. Bestandsaufnahme mit Zahlen

### 1.1 Seiten und Zustände

| Art | Anzahl | Zustände je Seite | Summe Zustände |
| --- | --- | --- | --- |
| Geprüfte Handy-Seiten (390 × 844) laut `scripts/design-t-check.mjs` | 61 | normal + Laden + Leer + Fehler + Erfolg (`?zustand=…`) | 305 |
| Geprüfte TV-Bühnen (1280 × 720 / 1920 × 1080) | 19 | normal + Laden + Leer + Fehler + Erfolg | 95 |
| **Summe geprüfte Flächen** | **80** | 5 | **400** |
| Weitere Routen mit `page.tsx` (dynamische Detailrouten, `/dev/*`, `/willkommen`, `/spiele/[game]`, `/essen/kisten/[box]`, `/tv/essen/[box]`, `/bereich/*`, `/fernbedienung`) | 26 | dynamisch bzw. Rollen/Login | nicht in der 400er-Zählung |
| Sonderzustände TV | TV-Gate ungekoppelt (`/tv` mit `TvGate`), TV-Anmeldung, Koppeln ohne Code/abgelaufen/falsch | je 1 eigener Screen | in Runde 29 belegt |

Alle 80 Flächen tragen zusätzlich das globale Paket aus 9 CSS-Dateien (Tabelle 1.3). Jede TV-Fläche trägt zusätzlich `TvFace` (Wasserzeichen), `.tvkeys` (feste Leiste) und `tv-frame`-Overrides.

### 1.2 CSS-Zahlen (Stand `d51677a`, ohne Kommentare gezählt)

| Kennzahl | Gesamt | Davon global auf jeder Seite geladen |
| --- | --- | --- |
| CSS-Dateien | 83 | 9 |
| Zeilen | 66.269 | 26.548 (40 %) |
| Farb-Literale (Hex + rgb) | 4.661 in 4.118 Deklarationen | 1.635 |
| davon `var(--…)`-Aufrufe | 3.506 | 1.778 |
| alte Blau-/Türkis-/Neon-rgb (eng) | 40 in 8 Dateien | 0 (nur Erfolgsgrün/Warmlicht, kein Altblau) |
| Verläufe (linear/radial/conic) | 477 | 138 |
| `backdrop-filter` (Glas) | 7 | 5 |
| `position: fixed` | 66 | 26 |
| `z-index` | 159 | 60 |
| `!important` | 243 | 73 |
| `::before`/`::after` | 89 | – |
| fremde Hex-Werte (nicht Palette) | 0 | 0 |

**Stellen, die NICHT die Tokens nutzen:** 4.661 Farb-Literale (davon 1.635 immer global) stehen direkt im CSS statt als Token. Zusätzlich 26 Inline-Style-Farben in TSX; die 333 SVG-`fill`/`stroke`-Hex in TSX sind dagegen alle Palettenwerte.

### 1.3 Die schwersten Altlasten (Dateien)

| Datei | Zeilen | Farb-Literale | alte Blau/Neon-rgb | Verläufe | Glas | fixed | `!important` | Urteil |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `app/(shell)/shell.css` | 8.848 | 602 | 0 | 37 | 1 | 5 | 31 | **ablösen** (Start/Home dreifach überschrieben, `min-height:48px !important` global) |
| `app/familieparty.css` | 7.948 | 658 | 15 | 57 | 1 | 8 | 14 | **ablösen** (Türkis/Navy/Neon-Gelb) |
| `app/globals.css` | 7.649 | 320 | 0 | 30 | 3 | 8 | 16 | **teilen**: Tailwind-Theme + Tokens behalten, Rest löschen |
| `components/kisten/kisten.css` | 2.475 | 158 | 4 | 46 | 0 | 1 | 3 | **ablösen** (Neon-Gelb `rgba(230,197,90,…)`) |
| `app/packs/packs.css` | 2.305 | 225 | 0 | 62 | 0 | 1 | 8 | **ablösen** (62 Verläufe) |
| `app/haus/haus.css` | 2.296 | 210 | 0 | 8 | 0 | 3 | 0 | **ablösen** |
| `app/wochenpack.css` | 2.166 | 234 | 0 | 43 | 0 | 1 | 3 | **ablösen** |
| `app/tv/tv-wave-i.css` | 1.516 | 15 | 0 | 1 | 0 | 2 | **90** | **ersetzen** durch `tv-frame.css` (Wasserzeichen raus, keine `!important`-Kaskade) |
| `app/spiele/welt/welt.css` | 1.094 | 59 | 8 | 7 | 0 | 1 | 0 | **ablösen** (Violett `rgba(27,17,64,…)`) |
| `components/familieparty/schleuse/SchleuseStage.module.css` | 791 | 171 | 6 | 57 | 1 | 0 | 0 | **ablösen** (Türkis/Mint) |
| `app/fundament.css` | 396 | 27 | 0 | 9 | 0 | 1 | 4 | **auflösen** in Basisschicht + Tokens |
| `app/tv/tv-welle-f.css` | 193 | 0 | 0 | 0 | 0 | 1 | 0 | **auflösen** in `tv-frame.css` |
| `app/tv/tv-hb.css` | 648 | 8 | 0 | 0 | 0 | 0 | 15 | **auflösen** in `tv-frame.css` |
| `components/tv/TvFace.tsx` | – | – | – | – | – | – | – | **Wasserzeichen entfernen** (Symbol nur noch als kleines Kopf-Icon) |
| `components/tv/TvColorKeys.tsx` | – | – | – | – | – | – | – | **in den Rahmen einbauen** (Fußzeile im Grid statt `fixed`) |

Weitere alte Werte in: `components/familieparty/stage/FamiliePartyStage.module.css` (3), `components/welt/wo-liegt-was.css` (2), `components/welt/woliegtwas-room.css` (1), `app/mein-verlauf/mein-verlauf.css` (1).

### 1.4 Wo sich etwas überlagert

| Stelle | Überlagerung | Ursache | Lösung im Zielbild |
| --- | --- | --- | --- |
| Alle TV-Bühnen | Großes Symbol (bis 500 px) hinter Texten | `.tvface__icon` fest, `opacity: 0.2`, `z-index: -1` | Wasserzeichen streichen; Symbol nur als 40-px-Kopf-Icon |
| `/tv/koppeln` (Leer-Zustand „Nur im TV-Modus“) | `.tvk__pairstate` schiebt sich unter die Farbtasten-Zeile | `.tvkeys` fest (z-index 200) + feste 6-Zeilen-Bühne + nur Padding-Reserve | Farbtasten als eigene Grid-Zeile im gemeinsamen Rahmen; Inhalt scrollt nie, Zeile reserviert |
| `/tv` Bühne/Dock | Dock und Farbtasten liegen als zwei feste Leisten übereinander | `body:has(.tvb) .tvkeys { bottom: 166px }` + festes Dock | ein Fußbereich im Rahmen: Farbtasten-Zeile, darunter (nur wo nötig) Dock; kein `fixed` |
| `/tv/uebersicht`, `/tv/essen`, `/tv/budget` … | Ältere `!important`-Overrides (90 in `tv-wave-i.css`) schlagen Seiten-CSS | Kaskade per `!important` statt einer Rahmen-CSS | ein Rahmen `tv-frame.css` ohne `!important`; Seiten liefern nur Inhalts-CSS |
| Handy-Start `/` | `.home` wurde dreifach definiert (Welle HH, Haustelefon, Welle D) | `shell.css` 8.848 Zeilen, letzte Regel gewinnt | eine `home.css` aus Tokens, ~300 Zeilen |
| Globale Overlays | `backdrop-filter` (Glas) auf Topbar/Install/Menüs | alte Glas-Schicht | deckende Fläche `#0b0d10`/`#12161c`, keine Weichzeichnung |
| TV-Fußzeile | Farbtasten-Zeile 28 px + 56 px Ziele braucht ~72 px; Seiten reservieren mal 104, mal 150 px | uneinheitliche Rahmenhöhe | Rahmen definiert `--tv-foot: 88px` fest, alle Bühnen teilen ihn |

### 1.5 Was bleibt, was rausfliegt

**Bleibt (Quelle der Wahrheit):**
- `app/design/tokens.ts` + `app/design/tokens.css` (Farben, Typo, Abstände, Radien, Licht, Bewegung).
- `app/design-system.css` als schmale Basisschicht (Fokus, Knöpfe, Karte, Chip); wird von Alt-Overrides befreit.
- `components/ui/hb/*` (Bausteine, `hb.css`, 40 eigene Symbole in `Icon.tsx`) – Karten/Knöpfe/Leisten bleiben.
- Eigene Assets: `public/brand/*`, `public/kulissen/*`, `public/icons/*`; Schrift Inter/Inter Tight (OFL, bereits über `next/font`).
- Inhalte, Logik, Datenflüsse: **nichts** an Funktion, API, Datenbank oder Fernbedienung (Runde 30 bleibt unberührt).

**Fliegt raus (nach Wellen, nichts vorher löschen):**
- `app/fundament.css` (in Basisschicht + Tokens aufgelöst).
- `app/globals.css` Altteil (nur Tailwind-Theme + Basis bleibt).
- `app/(shell)/shell.css` Altteil (in `base.css`, `home.css`, `stage.css` aufgelöst).
- `app/familieparty.css` (in `spiele/familieparty.css` + Tokens neu geschrieben).
- `app/tv/tv-wave-i.css`, `app/tv/tv-welle-f.css`, `app/tv/tv-hb.css` → **eine** `app/tv/tv-frame.css`.
- Doppelte/überholte Schichten: `app/essen/essen-welle-e.css`, `app/essen/essen-budget-fix.css`, `components/tv/sonntag-tv.css` (in Seiten-CSS aufgehen), `components/tv/TvFace.tsx` Hintergrundsymbol, `TvColorKeys.tsx` als feste Leiste.
- Alle 477 Verläufe außer den zwei erlaubten Lichtscheinen (Bühne, Handy-Kopf) und allen `backdrop-filter`.
- Alle 40 alten Blau-/Türkis-/Neon-Werte.

### 1.6 Seitenstand je Route (Mittelwerte inkl. globalem Paket)

Spalten: eigene CSS-Dateien (nicht global) · Farb-Literale inkl. global · Nicht-Palette-rgb (breit, inkl. Erfolgsgrün; Altblau nur wo > 43). Jede Route hat 5 Zustände. Alle Werte aus `tmp/r31-routen.json` (Skript im Anhang); dynamische Routen und über Komponenten importierte CSS sind der kleinsten passenden Route zugeordnet.

| Route | Eigene CSS | Farb-Literale | Nicht-Palette-rgb |
| --- | --- | --- | --- |
| `/` | entry.css | 1649 | 43 |
| `/heute` | — | 1635 | 43 |
| `/meine` | — | 1635 | 43 |
| `/tage` | tage.css | 1657 | 43 |
| `/woche` | wochenpack.css | 1869 | 43 |
| `/woche/pack` | — | 1635 | 43 |
| `/woche/zug` | — | 1635 | 43 |
| `/einkauf` | — | 1635 | 43 |
| `/muell` | — | 1635 | 43 |
| `/verlauf` | verlauf.css | 1669 | 43 |
| `/mein-verlauf` | mein-verlauf.css | 1650 | 45 |
| `/chronik` | chronik.css, essen.css, wochenpack.css | 1989 | 43 |
| `/kalender` | kalender.css | 1638 | 43 |
| `/figur` | figur.css | 1660 | 43 |
| `/einstellungen` | einstellungen.css, codechange.css | 1675 | 43 |
| `/verwaltung` | codechange.css | 1645 | 43 |
| `/verwalten` | verwalten.css | 1688 | 43 |
| `/personen` | — | 1635 | 43 |
| `/mehr` | mehr.css | 1644 | 43 |
| `/gast-info` | — | 1635 | 43 |
| `/zuruecksetzen` | zuruecksetzen.css | 1645 | 43 |
| `/bestaetigen` | — | 1635 | 43 |
| `/rueckblick` | — | 1635 | 43 |
| `/papierkorb` | papierkorb.css | 1639 | 43 |
| `/haus` | haus.css, entry.css | 1859 | 43 |
| `/haus/3d` | haus3d.css | 1731 | 43 |
| `/haus/wohnzimmer` | (Weiterleitung) | 0 | 0 |
| `/bereich/charaktere` | — | 1635 | 43 |
| `/bereich/einkauf` | — | 1635 | 43 |
| `/bereich/einstellungen` | — | 1635 | 43 |
| `/bereich/haushalt` | — | 1635 | 43 |
| `/bereich/muell` | — | 1635 | 43 |
| `/bereich/spiele` | — | 1635 | 43 |
| `/bereich/spiele/einzelspiel` | — | 1635 | 43 |
| `/bereich/verwaltung` | — | 1635 | 43 |
| `/bereich/pflegen` | — | 1635 | 43 |
| `/spiele` | — | 1635 | 43 |
| `/spiele/solo` | — | 1635 | 43 |
| `/spiele/beitreten` | — | 1635 | 43 |
| `/spiele/welt` | welt.css | 1694 | 51 |
| `/spiele/welt/beitreten` | welt.css | 1694 | 51 |
| `/weltkarte` | — | 1635 | 43 |
| `/wo-liegt-was` | — | 1635 | 43 |
| `/familieparty` | — | 1635 | 43 |
| `/abend` | abend.css | 1663 | 43 |
| `/tag` | tag.css | 1696 | 43 |
| `/sonntag` | sonntag.css | 1694 | 43 |
| `/pflegen` | — | 1635 | 43 |
| `/essen` | essen-welle-e.css, essen.css, budget.css | 1807 | 43 |
| `/essen/kisten` | essen-welle-e.css, essen.css, budget.css | 1807 | 43 |
| `/essen/kisten/alltag` | (dynamisch) | 0 | 0 |
| `/essen/budget` | essen-budget-fix.css, essen-welle-e.css, essen.css, budget.css | 1807 | 43 |
| `/essen/duell` | duell.css, essen-welle-e.css, essen.css, budget.css | 1856 | 43 |
| `/essen/einkauf` | essen-welle-e.css, essen.css, budget.css | 1807 | 43 |
| `/essen/rueckblick` | essen-budget-fix.css, essen-welle-e.css, essen.css, budget.css | 1807 | 43 |
| `/essen/sammlung` | essen-welle-e.css, essen.css, kochbuch.css, budget.css, dishsheet.css | 1899 | 43 |
| `/packs` | packs.css, dishsheet.css | 1883 | 43 |
| `/packs/sammlung` | packs.css, dishsheet.css | 1883 | 43 |
| `/packs/tv` | packs.css, dishsheet.css | 1883 | 43 |
| `/fernbedienung` | fernbedienung.css | 1653 | 43 |
| `/dev/styleguide` | styleguide.css | 1636 | 43 |
| `/tv` | tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1702 | 43 |
| `/tv/buehne` | buehne.css, haus3d-tv.css, tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1830 | 43 |
| `/tv/uebersicht` | tv-hb.css, tv-wave-i.css, tv-welle-f.css, uebersicht.css | 1716 | 43 |
| `/tv/haus` | buehne.css, tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1790 | 43 |
| `/tv/essen` | essen.css, essen-tv.css, tv-hb.css, tv-wave-i.css, tv-welle-f.css, wochenpack.css | 2053 | 43 |
| `/tv/essen/alltag` | (dynamisch) | 0 | 0 |
| `/tv/essen/duell` | duell.css, essen.css, essen-tv.css, tv-hb.css, tv-wave-i.css, tv-welle-f.css, wochenpack.css | 2102 | 43 |
| `/tv/essen/sammlung` | tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1702 | 43 |
| `/tv/zug` | tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1702 | 43 |
| `/tv/kisten` | tv-hb.css, tv-wave-i.css, tv-welle-f.css, wochenpack.css, kisten.css | 2094 | 47 |
| `/tv/chronik` | chronik-tv.css, tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1727 | 43 |
| `/tv/budget` | budget-tv.css, tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1730 | 43 |
| `/tv/muell` | tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1702 | 43 |
| `/tv/sonntag` | tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1702 | 43 |
| `/tv/koppeln` | koppeln-tv.css, tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1737 | 43 |
| `/tv/erinnerung` | tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1702 | 43 |
| `/tv/rueckblick` | tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1702 | 43 |
| `/tv/familieparty` | familieparty-tv.css, tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1711 | 43 |
| `/tv/pack` | tv-hb.css, tv-wave-i.css, tv-welle-f.css | 1702 | 43 |

Hinzu kommen pro Route die Schichten aus 1.4: auf allen TV-Routen Wasserzeichen + feste Farbtasten-Leiste + `!important`-Kaskade; auf allen Handy-Routen die dreifach überschriebene `.home`-Schicht, Glas-Topbar, 138 globale Verläufe.

## 2. Art Direction

**Leitsatz:** Wohnzimmer-Display, das man aus 3 m ansieht, plus Handy als ruhiger Begleiter. Warmes Licht auf schwarzem Grund, Messing nur als Akzent. Kein Blau, kein Neon, kein Glas, keine Emojis, kein Wasserzeichen hinter Text.

**Farben (fest, unverändert):** Grund `#0b0d10`, erhöhte Fläche `#12161c`, Kante `#1e252e`, Messing `#c9a227`, warmes Licht `#f2efe9`, Sekundär `#9aa3ad`. Funktion nur bei Bedarf: Erfolg `#7bbf9a`, Warnung `#d98c5f`.

**Typo-Skala**
- TV: Uhr 52 px, Titel 44–56 px, Inhalt 30–34 px, kleinste Stufe 28 px. Nie darunter. Inter Tight für Titel, Uhr und Zahlen; Inter für Text und Labels.
- Handy: Titel 28 px, Karte 18–26 px, Text 16 px, Nebentext 14 px. Nie darunter.
- Mikro-Label: Großbuchstaben, 0,14–0,18 em Laufweite, Sekundärgrau. Nur eine kurze Zeile pro Karte.
- Zahlen: tabellarisch, Inter Tight, Messing nur wenn die Zahl eine Belohnung oder offene Menge ist.

**Flächen und Tiefe**
- Zwei Ebenen: Grund `#0b0d10` und Karte `#12161c` mit leicht hellerem oberen Rand (`inset 0 1px 0 rgba(242,239,233,.06)`).
- Tiefe kommt aus Schatten nach unten (weich, fast schwarz) und einem Lichtschein oben links auf der Karte – nicht aus Rahmen, nicht aus Glas.
- Ecken: Karten 24–28 px, Knöpfe und Chips rund oder 16–18 px. Keine Doppelrahmen.
- Ein warmer Lichtschein pro Bildschirm (Bühne oder Kopf), nie hinter Text.

**Messing-Dosierung**
- Höchstens drei messingfarbene Stellen pro Bildschirm: eine klare Aktion (OK, Code), die aktive/überfällige Stelle, eine dünne Linie (Eyebrow-Strich, aktive Task-Marke).
- Messing ist nie Flächenfarbe für ganze Kartenhintergründe, nie Textfarbe für Fließtext, nie Neon.
- Status läuft über Symbol + Text + Form, nie über Farbe allein.

**Bewegung**
- Drei Zeiten: 120 ms für Fokus/Hover, 240 ms für Karte/Dialog, 380 ms für Bühnen- und Seitenwechsel. Zahlen rollen in 500 ms.
- Einblenden von unten (10 px) mit Auslauf-Kurve, gestaffelt 80 ms. Kein Springen, kein Pulsieren außer einem langsamen Atem-Punkt (4,8 s) für „TV läuft/gekoppelt“.
- `prefers-reduced-motion: reduce`: alles steht still.

**TV-Gefühl**
- Ruhe und große Zeilen. Höchstens zwei Hauptblöcke nebeneinander, 48 px Sicherheitsrand, feste Kopf- und Fußzeile im Grid (nie `fixed`).
- Farbtasten stehen als leise Hinweiszeile im Fuß; darunter liegt nie Inhalt. Der Kopplungscode ist der Held: fünf Ziffern, 150–228 px, Messing, ein Satz Anleitung.
- Ein Blick aus 3 m beantwortet: Was ist jetzt dran? Was steht an? Ist alles verbunden?

**Handy-Gefühl**
- Ein ruhiger Begleiter, alles im Daumenbereich. Eine Karte oben sagt, was der TV gerade zeigt; darunter das Steuerkreuz mit großem OK; darunter vier klare Tasten und die Bereiche.
- Ziele mindestens 48 px, Abstand mindestens 8 px, keine langen Erklärtexte. Status einmal, Hinweis einmal.

## 3. Leitbilder (echte Prototypen)

Ort: `plans/prototypen/` (Start: `index.html`), gemeinsame Sprache: `plans/prototypen/leitbild.css`. Schrift: Inter und Inter Tight als OFL-TTF in `plans/prototypen/fonts/` (gleiche Familien wie `next/font` im Produkt). Keine KI-Bilder; alle Symbole sind eigenes SVG/CSS.

| Leitbild | Datei | Daten | Screenshot |
| --- | --- | --- | --- |
| TV-Übersicht | `plans/prototypen/tv-uebersicht.html` | Aufgaben, Personen, Räume aus `data/tasks.json`; Gericht „Hähnchen-Curry mit Brokkoli“ aus dem Wochenpack; nächster Termin „Bioabfall, Di 29.12.“ aus `data/abfall-neckarsulm.json` | `screenshots/runde-31/01-tv-uebersicht-1920x1080.png`, `05-…-1280x720.png` |
| TV-Koppeln | `plans/prototypen/tv-koppeln.html` | 5-stelliger Code `42 718` (Länge wie `PAIR_CODE_LENGTH`), 21:02, Gültigkeit 4:37 | `screenshots/runde-31/02-tv-koppeln-1920x1080.png`, `06-…-1280x720.png` |
| TV-Haus 3D | `plans/prototypen/tv-haus-3d.html` | vier Ebenen (UG/EG/1. OG/2. OG), leuchtende Räume = offene Aufgaben (Küche, Bad S & N) | `screenshots/runde-31/03-tv-haus-3d-1920x1080.png`, `07-…-1280x720.png` |
| Handy-Fernbedienung | `plans/prototypen/handy-fernbedienung.html` | Nico, TV „Übersicht“, 3 Aufgaben offen, Bioabfall in 6 Tagen, 21:02 | `screenshots/runde-31/04-handy-fernbedienung-390x844.png` |

**Was die Leitbilder konkret anders machen als heute**
- Kein `TvFace`-Wasserzeichen hinter Text; nur ein Messing-Diamant in der Marke. Kein Raster, kein blauer Verlauf. Hintergrund ist `#0b0d10` mit einem weichen warmen Schein.
- Der Kopplungscode liegt auf einer eigenen Fläche mit Messing-Kante; Text, Code und Ziffern überlappen nicht (Abstand als Grid-Lücke, nicht als Augenmaß).
- Farbtasten-Zeile ist eine **eigene Fußzeile im Grid**. Sie schiebt sich nie über Inhalt; „Nur im TV-Modus“ hätte hier Platz im Inhaltsbereich.
- TV-Text ist durchgehend 28 px oder größer; das Haus-3D-Konzept nutzt Licht als Information (leuchtende Räume) und nennt die Räume zusätzlich als Text in der Seitenliste.

**Messung der Prototypen** (Playwright, Chromium 159, 23.12.2026; Rohwerte in `screenshots/runde-31/messung.json`)

| Prototyp | Größe | Kleinste Schrift | Kleinste Ziele | Text-Überlappungen | Außerhalb | Scrollen | Grundfarbe |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TV-Übersicht | 1920 × 1080 | 28 px | keine Ziele (Hinweiszeile) | 0 | 0 | nein | `rgb(11, 13, 16)` |
| TV-Koppeln | 1920 × 1080 | 28 px | keine Ziele | 0 | 0 | nein | `rgb(11, 13, 16)` |
| TV-Haus 3D | 1920 × 1080 | 28 px (SVG-Texte 44 px skaliert) | keine Ziele | 0 | 0 | nein | `rgb(11, 13, 16)` |
| Handy-Fernbedienung | 390 × 844 | 14 px | 171 × 54 px | 0 | 0 | nein | `rgb(11, 13, 16)` |
| TV-Übersicht / Koppeln / Haus 3D | 1280 × 720 | 28 / 28 / 28 px | keine Ziele | 0 / 0 / 0 | 0 / 0 / 0 | nein | `rgb(11, 13, 16)` |

Alle sieben Bilder wurden vom Ersteller angesehen. Gemessene TV-Schrift in den Prototypen: 28 px kleinste Stufe, nie darunter; kleinste Handy-Ziele 54 px hoch.

**Design-Entscheidung für die Umsetzung:** Die Leitbilder sind eigenständige HTML-Dateien und ersetzen **nicht** die App. Die Werte (Abstände, Radien, Farben, Schriftgrößen) werden in Welle 1–2 als Tokens/Bausteine in `app/tv/tv-frame.css` und die Seiten-CSS übernommen; die Messkriterien gelten unverändert.

## 4. Umbauplan in Wellen

Jede Welle ist einzeln lieferbar und live stellbar: Branch → Prüfungen → Merge → TV/Handy ansehen. Keine Welle beginnt, bevor die vorherige grün ist. Kein Wellenumbau fasst Fernbedienungs-Verbindung (`lib/tv/*`, `app/api/tv/remote/*`, Runde 30) an; `koppeln` wird nur optisch und im Layout berührt.

**Gemeinsame Abnahme je Welle (alle Punkte, sonst nicht liefern):**
1. **Altfarben-Scan:** 0 alte Blau-/Türkis-/Neon-rgb und 0 fremde Hex-Werte in den betroffenen Seiten-CSS und im globalen Paket; neuer Wert nur aus Tokens (`var(--ds-…)`) oder zentralem Token.
2. **Keine Überlagerung:** 0 Textüberlappungen; kein Text unter Bild, Wasserzeichen oder fester Leiste (Prüfung Text vs. sichtbare Flächen/Fußzeile).
3. **TV (1280 × 720 und 1920 × 1080):** kleinste Schrift ≥ 28 px, kleinste Ziele ≥ 56 px, kein horizontales/vertikales Scrollen, 0 Elemente außerhalb.
4. **Handy (390 × 844):** kleinste Ziele ≥ 44 px (Ziel: 48 px), kein horizontales Scrollen, 0 Überlappungen, Schrift ≥ 14 px.
5. **Bestehende Checks grün:** `npx tsc --noEmit`, `npm test`, `npm run build`, `node scripts/design-t-check.mjs`, `node scripts/design-rs-check.mjs`, `node scripts/design-pq-check.mjs`, `node scripts/tv-welle-i-check.mjs`; `npm run assets:check` bei berührten Assets.
6. **Sichtprüfung:** Screenshots 1920 × 1080, 1280 × 720, 390 × 844 nach `screenshots/runde-31/welle-N/`; Ersteller schaut sie an.

| Welle | Inhalt | Sichtbar wird | Dateien (ca.) |
| --- | --- | --- | --- |
| **0** | Build/Cache am Sony prüfen, Messwerkzeug festzurren | gleiche Optik, aber Klarheit: welche Version zeigt der TV? | 1 Messskript, 0 Produktdateien |
| **1** | TV-Rahmen + `/tv/koppeln` | **zuerst bauen:** Koppeln mit großem Code, ohne Wasserzeichen, Farbtasten im Fuß | 8 |
| **2** | TV-Übersicht, Bühne/Dock, Haus 3D | TV-Startseite und Haus 3D im Leitbild-Look, ein Fußbereich | 12 |
| **3** | Gemeinsame Basis | Alle Seiten tragen nur noch Tokens: keine Glas-Topbar, keine 138 globalen Verläufe | 10 |
| **4** | Restliche TV-Bühnen (Essen, Kisten, Chronik, Budget, Müll, Sonntag, Zug, Erinnerung, Rückblick, FamilieParty, Pack) | Alle 19 TV-Bühnen ruhig, 28 px, 56 px Ziele, kein Scrollen | 18 |
| **5** | Handy-Kern (Start, Tag, Woche, Essen, Müll, Haus, Fernbedienung, Chronik, Verlauf) | Startseite und wichtigste Handy-Seiten im Leitbild-Look | 20 |
| **6** | Spiele, FamilieParty, Welt, Kisten | Alte Türkis-, Violett- und Neon-Werte sind weg; Spielfelder bleiben eigenständig, aber in der Palette | 17 |
| **7** | Restliche Nebenseiten + Abriss | Letzte Altdateien gelöscht, Gesamtmessung „0 Altfarben, 0 Überlagerungen“ | 22 + Löschungen |

**Summe:** ca. 100–110 berührte Dateien (83 CSS, ca. 25 TSX) + 7 gelöschte/aufgelöste CSS-Dateien. Reihenfolge nach Risiko: TV zuerst (dort sitzen die gemeldeten Fehler), Basis dann, Spiele zuletzt.

### Welle 0 – Klarheit schaffen (klein, sofort) · umgesetzt in Runde 32

**Ergebnis Runde 32 (23.12.2026, ohne Gerätezugriff):** Die live ausgelieferte Seite `https://hausnsu.de/` sendet `cache-control: private, no-cache, no-store, max-age=0, must-revalidate`; `public/sw.js` hat keinen Cache-Zweig (`fetch`-Listener leer, `cache-control: public, max-age=0`, `last-modified: 15.12.2026`). Alle CSS-Stände seit dem ersten Commit (09.12.2026) tragen in `shell.css`/`globals.css` nur die feste Palette; die einzigen alten Blau-/Türkis-/Neon-Werte am Stand `d51677a` liegen in `app/familieparty.css`, `app/spiele/welt/welt.css`, `components/familieparty/schleuse/*.module.css` und `components/kisten/kisten.css` – also auf Spiel-/FamilieParty-Flächen, nicht im TV-Rahmen. Die blaue Optik auf Nicos TV ist damit weder im aktuellen Build noch in der Live-CSS belegbar. Zwei mögliche Ursachen bleiben: ein alter Build/Browser-Cache vor Runde 21 (Tokens) oder eine offene Spiel-/FamilieParty-Fläche mit Navy/Türkis/Neon. Klärung am Sony: Build-Kennung im TV-Browser mit dem Server vergleichen, Cache leeren, Screenshot; nicht per SSH erreichbar.
- Am Sony: TV-Browser-Cache leeren, Build-Kennung mit dem Server vergleichen, Screenshot machen. Ergebnis in `docs/abnahme-teil-1.md`. Falls der TV noch den alten Look zeigt, ist das ein Deploy-/Cache-Thema, kein CSS-Thema.
- `scripts/runde-31-check.mjs` festlegen: Farb-Scan (Hex + rgb, Palette aus `tokens.ts`), Text-Überlappung, Text-vs-Fußzeile, minText/minTarget, Scrollfreiheit für 61 Handy- und 19 TV-Routen mit 5 Zuständen.
- **Abnahme:** Skript läuft auf `d51677a`, Zahlen stimmen mit Abschnitt 1 überein.

### Welle 1 – TV-Rahmen und Koppeln (zuerst bauen) · umgesetzt in Runde 32
- `components/tv/TvFace.tsx`: Hintergrundsymbol und `z-index: -1` entfernen; Thema-Symbol nur als 40-px-Kopf-Icon.
- `app/tv/tv-wave-i.css` + `tv-welle-f.css` + `tv-hb.css` → **eine** `app/tv/tv-frame.css`: Grid mit Kopf, Inhalt, Fuß; Fußzeile enthält die Farbtasten-Hinweise (ersetzt `position: fixed`); Farbtasten-Ziele im Fuß, 56 px hoch.
- `components/tv/TvColorKeys.tsx`: als Fußzeilen-Bestandteil rendern (keine feste Leiste, kein `z-index: 200`).
- `app/tv/koppeln/koppeln-tv.css` + `components/tv/TvPairPage.tsx`: Aufbau wie Leitbild `tv-koppeln.html` (Titel, ein Satz, Code-Platte, Schritte, Status); alle Zustände (Code, wartet, leer „Nur im TV-Modus“, Fehler, Netz weg, fertig) im selben Grid; keine feste Reserve mehr nötig.
- **Abnahme:** `/tv/koppeln` in allen Zuständen: 0 Überlappung mit Fußzeile, 0 Wasserzeichen, minText 28 px, Ziele ≥ 56 px, kein Scrollen bei 1280 × 720 und 1920 × 1080. `tv-welle-i-check` und `runde-29-check` grün (Fernbedienungslogik unverändert).

### Welle 2 – TV-Übersicht, Bühne, Haus 3D · umgesetzt in Runde 32
- `app/tv/page.tsx`/`TvScreen`, `components/tv/TvUebersicht.tsx`, `uebersicht.css`, `app/tv/buehne/*`, `TvBuehne.tsx`, `TvHausStage`, `haus3d-tv.css`: Aufbau wie Leitbild (`tv-uebersicht.html`, `tv-haus-3d.html`).
- Übersicht: eine große Heute-Karte + drei ruhige Karten (Essen, Müll, Personen) + Fußzeile mit Farbtasten und Status.
- Bühne: Dock in den Fußbereich integrieren (kein `fixed`, kein `bottom: 166px`-Hack); Farbtasten-Zeile und Dock teilen sich eine Fußzeile oder zwei feste Grid-Zeilen mit fester Höhe.
- Haus 3D: leuchtende Räume als Information, Raum- und Aufgabennamen in der Seitenliste; keine Schrift auf verdeckten Flächen.
- **Abnahme:** `/tv`, `/tv/buehne`, `/tv/uebersicht`, `/tv/haus` mit allen 5 Zuständen: 0 Überlappung, 28 px, 56 px Ziele, kein Scrollen; `tv-welle-i-check` (Pause bei Berührung, Pfeiltasten) grün.

### Welle 3 – Gemeinsame Basis (der eigentliche Schnitt) · TV-Basis umgesetzt in Runde 33

**Stand Runde 33:** Die gemeinsame TV-Basis liegt in `app/tv/tv-base.css` (Tokens `--tv-*` / `--tvf-*`, Karte `.tv-card`, Knöpfe `.tv-btn`/`.tv-btn--primary`, Chip `.tv-chip`). Route-Klassen sitzen serverseitig am Wurzel-Element: `.tv-shell.tv-route` im TV-Layout sowie `tv-start` (`TvGate`), `tv-koppeln` (`TvPairPage`), `tv-buehne` (`TvBuehne`), `tv-haus` (`TvHausStage`), `tv-uebersicht` (`TvScreen`, `TvUebersicht`). Alle TV-CSS und die von TV-Seiten importierten Regeln kommen ohne Elternteil-Selektor, ohne `color-mix()`, ohne `oklch()` und ohne `@container` aus (17 TV-CSS-Dateien: 0 Treffer; `wochenpack.css` 17 und `duell.css` 1 `color-mix()` durch feste Palettenwerte ersetzt; TV-Regeln in `globals.css`/`shell.css` entfernt; `.kkv`-Regeln in `kisten.css` entfernt). Alte TV-CSS entschlackt: `tv-welle-f.css` −157 Zeilen (alte feste Farbtastenleiste, Elternteil-Regeln), `tv-wave-i.css` −82 Zeilen (Wasserzeichen-Rahmen, alte feste Leiste, totes `:root`), `tv-frame.css` +32/− (Rahmen mit `100vh`-Rückfall, `top/right/bottom/left`, mobile Scrollfreigabe). Der CSS-Parser-Test in `scripts/runde-33-check.mjs` lädt jede TV-Fläche mit gefiltertem CSS (1006 `:has`-, 647 `color-mix`-Stellen wie ein alter Chromium entfernt) und misst weiter 0 Fehler. **Rest der Welle 3 (offen):** allgemeine Auflösung von `globals.css`, `fundament.css`, `shell.css` für Konsolenseiten; dort stehen noch weitere `:has()`-/`color-mix()`-Regeln (nicht TV).
- `app/globals.css`: nur Tailwind-Theme + `:root`-Aliase + Grundtypografie; alle Seiten-Altregeln (Waste, History, TV-Grundgerüst) raus (wandern in ihre Seiten-CSS oder entfallen).
- `app/fundament.css` auflösen: Typo-/Bewegungsskala nach `tokens.css`, Tiefe/Akzentregeln nach `design-system.css`.
- `app/(shell)/shell.css` auflösen: Basis-Shell (Topbar, Navigation, Karten, BottomNav) nach `app/base.css` (Tokens, ohne Glas, ohne 138 Verläufe); Startseite nach `app/home.css`; Detail-/Stagen-Rahmen nach `app/stage.css`. Die dreifachen `.home`-Blöcke werden **einer**.
- `app/layout.tsx`: neue Importliste (globals, tokens, design-system, hb, base, home, stage, tv-frame je nach Route). `backdrop-filter` auf Topbar/Install/Menü entfernen.
- **Abnahme:** Alle 80 Flächen sehen ohne Altlasten gleich aus oder besser; 0 `backdrop-filter` im globalen Paket; globale CSS-Zeilen von 26.548 auf < 3.500; Farb-Scan: 0 Altfarben; bestehende Checks grün. Diese Welle ist unsichtbarer Kern – Screenshots als Vorher/Nachher für `/`, `/tag`, `/woche`, `/tv/koppeln`.

### Welle 4 – Restliche TV-Bühnen · umgesetzt in Runde 34
- Seiten-CSS und Komponenten: `essen-tv.css`, `essen.css` (TV-Teil), `duell.css`, `kisten.css`, `chronik-tv.css`, `budget-tv.css`, `muell-tv.css`, `sonntag-tv.css`, `woche-tv.css`, `zug-tv.css`, `familieparty-tv.css`, `wochenpack.css` (TV-Teil), `TvWeekStart`, `TvReminder`, `ReviewTv`.
- Jede Bühne nutzt `tv-frame.css` + Tokens; Verläufe und `!important` entfallen; Kisten-Neongelb raus.
- **Abnahme:** 19/19 TV-Bühnen × 5 Zustände: 0 Überlappung, minText ≥ 28 px, Ziele ≥ 56 px, kein Scrollen; `design-t-check` und `design-rs-check` grün; Farb-Scan 0 Altfarben in allen TV-Dateien.

### Welle 5 – Handy-Kern
- `components/deintag/entry.css`, `app/tag/tag.css`, `app/haus/haus.css`, `app/essen/essen.css` + `essen-welle-e.css` + `essen-budget-fix.css` + `duell.css` + `kochbuch.css` + `budget.css` + `collection.css` + `dishsheet.css`, `components/muell/*`, `app/wochenpack.css`, `app/chronik/chronik.css`, `app/verlauf/verlauf.css`, `app/mein-verlauf/mein-verlauf.css`, `app/fernbedienung/fernbedienung.css`, `app/packs/packs.css` (Handy-Teil).
- Die überholten Zusatzschichten (`essen-welle-e.css`, `essen-budget-fix.css`, `sonntag-tv.css`) gehen in die jeweilige Seiten-CSS auf und werden gelöscht.
- Fernbedienung wie Leitbild `handy-fernbedienung.html`: eine Statuskarte, großes Steuerkreuz, eine Reihe klarer Tasten, Bereiche; **keine Verbindungslogik ändern**.
- **Abnahme:** 61/61 Handy-Seiten × 5 Zustände: Ziele ≥ 44 px (48 px Ziel), 0 Überlappung, Schrift ≥ 14 px, kein waagerechtes Scrollen; `design-rs`/`design-t` grün.

### Welle 6 – Spiele, FamilieParty, Welt, Kisten
- `app/familieparty.css` in `app/spiele/familieparty.css` + `components/familieparty/**` neu aus Tokens; alle Türkis-/Mint-/Navy-Werte (`rgba(94,156,139,…)`, `rgba(27,42,91,…)`, `rgba(143,227,214,…)`) ersetzen durch Grund/Messing/Sekundär; Spielfeld-Sonderfarben nur wenn sie Information tragen (Team A/B), sonst Palette.
- `app/spiele/welt/welt.css` (Violett `rgba(27,17,64,…)` raus; `--welt-cyan/lime/magenta` werden zu Sekundär/Messing und heißen sachlich), `components/welt/*`, `components/kisten/kisten.css`, `app/spiele/welt/welt.css`, `components/familieparty/tvstage/FlagshipStage.module.css`, `sofort/*`.
- **Abnahme:** Farb-Scan 0 Altfarben in allen Spiele-/Welt-/FamilieParty-Dateien; TV- und Handy-Ziele/Schrift wie oben; `npm run assets:check`, `welt:pruefen` und Spieletests grün; Screenshots der wichtigsten Spielbildschirme (TV + Handy).

### Welle 7 – Restliche Nebenseiten und Abriss
- `einstellungen.css`, `verwalten.css`, `tage.css`, `kalender.css`, `figur.css`, `mehr.css`, `zuruecksetzen.css`, `papierkorb.css`, `abend.css`, `sonntag.css`, `willkommen.css`, `dev.css`, `styleguide.css`, `brand.css`, `moment.css`, `tvstart.css`, `kisten.css`-Reste, `settings/*`.
- Danach löschen: `app/fundament.css`, `app/tv/tv-wave-i.css`, `app/tv/tv-welle-f.css`, `app/tv/tv-hb.css`, `app/familieparty.css`, `app/essen/essen-welle-e.css`, `app/essen/essen-budget-fix.css`, `components/tv/sonntag-tv.css`; toter CSS-Code in `globals.css`/`shell.css` ist bereits in Welle 3 entfallen.
- **Abschlussmessung:** vollständiger Farb-Scan über `app/` und `components/` (Hex + rgb): 0 Altfarben, 0 fremde Hex-Werte; 0 `backdrop-filter`; 0 `position: fixed` in TV-Rahmen; `!important` in TV-CSS = 0; Text-Überlappung 0 auf allen 80 Flächen × 5 Zuständen; `npx tsc --noEmit`, `npm run build`, `npm test`, `design-t`, `design-rs`, `design-pq`, `tv-welle-i` grün; Screenshot-Serie in `screenshots/runde-31/abschluss/`.

**Abbruchkriterien:** Wenn eine Welle einen bestehenden Check rot macht oder eine TV-Fläche überläuft, wird sie nicht geliefert. Sie wird zurückgenommen oder innerhalb derselben Welle behoben; kein „später nachziehen“.

**Aufwand grob:** Wellen 1–2 je 1 Sitzung, Welle 3 1–2 Sitzungen, Wellen 4–7 je 1–2 Sitzungen. Wellen 4–7 können nach Welle 3 parallel in eigenen Branches vorbereitet werden, aber nur nacheinander auf `main`.

## 5. Offen und Abnahmeprotokoll

- **Stand Runde 33:** Welle 3 (TV-Basis) ist gebaut; Ursache der alten TV-Optik gefunden: Amazon Silk (alter Chromium) kennt `:has()` nicht, dadurch fielen `body:has(...)`-Regeln aus und alte Regeln blieben sichtbar. 36 CSS-Dateien nutzten `:has()`; TV und TV-Importe sind jetzt frei davon (Beleg: `scripts/runde-33-check.mjs`, `screenshots/runde-33/`). Alte TV-CSS-Reste für Welle 4: `tv-wave-i.css` (1435 Zeilen, Bühnenstile), `tv-hb.css` (647), `tv-welle-f.css` (269, Fokus/56-px-Ziele). Nichts deployt, kein SSH. Als Nächstes: Welle 4 (Handy-Fernbedienung und restliche TV-Bühnen).
- **Stand Runde 32:** Wellen 0–2 sind gebaut und gemessen (Belege in `docs/abnahme-teil-1.md`, `screenshots/runde-32/`). `/tv/haus` bleibt aus Rücksicht auf `welle-wx-check.mjs` die begehbare Etagenansicht (`.tvhaus .tvx-floorbtn`, Raumkacheln); das Haus 3D ist der erste Moment auf `/tv` (8 s bzw. erste Eingabe) und die Bühne `haus3d` auf `/tv/buehne`. Nichts deployt, kein SSH. Als Nächstes: Welle 3 (gemeinsame Basis).
- **Aufgeklärt in Runde 33:** Die helle Blau/Gelb-Optik am Sony kam nicht aus einem alten Build oder Cache, sondern vom fehlenden `:has()` im alten Chromium von Amazon Silk. `body:has(.tvstart)` und verwandte Regeln griffen dort nicht, deshalb blieben alte Regeln sichtbar. Seit Runde 33 trägt das TV-Wurzelelement die Klassen direkt; TV-CSS nutzt kein `:has()`, kein `color-mix()`, kein `oklch()`, kein `@container`. Prüfung am echten Sony durch Nico bleibt offen.
- **Echte Geräte:** Alle Prototyp-Messungen sind Playwright (Chromium 159) auf 1920 × 1080, 1280 × 720 und 390 × 844. Der Sony aus 3 m und das echte Handy bleiben die Abnahme durch Nico.
- **Runde 30:** Fernbedienungs-Verbindung wird nicht angefasst; Welle 1 ändert an `TvPairPage` nur Layout/Klassen, nicht an Fetch/Pairing. Beim Merge mit Runde 30 muss `tv-welle-i-check` und `runde-29-check` erneut laufen.
- **Inhaltliche Lücke im Haus-3D-Leitbild:** Im Schnittmodell sind nur Räume der obersten Ebene beschriftet; die übrigen Aufgaben stehen in der Liste rechts. In Welle 2 wird entschieden, ob zusätzlich eine Etagenwahl (wie heute `/tv/haus`) die Räume je Ebene zeigt.
- **Messskript im Repo:** `scripts/runde-32-check.mjs` ist eingecheckt (Farb-Scan, 16 Fälle inkl. Koppelzustände, /tv-Einstieg und Handy; Messung in `screenshots/runde-32/messung.json`). `scripts/tv-welle-i-check.mjs` prüft TvFace jetzt auf „kein Wasserzeichen“ statt auf Symbol/Rahmen.
- **Offene Altlasten nach Runde 33:** `tv-wave-i.css` (Bühnenstile für Welle 4), `tv-hb.css` (hb-Bausteine in TV-Größen) und Reste in `tv-welle-f.css` (Fokusring, Mindestziele) werden noch gebraucht. Konsolenseiten (nicht TV) haben weiterhin `:has()` und `color-mix()` in `globals.css`, `shell.css` und einigen Seiten-CSS; das gehört zur allgemeinen Welle 3/4.



## Runde 34 – Welle 4: Handy-Fernbedienung, restliche TV-Bühnen, Konsolen-CSS

- **Handy-Fernbedienung `/fernbedienung`** nach Leitbild neu gebaut: `app/fernbedienung/fernbedienung.css` von 2192 auf ~830 Zeilen ersetzt (kein `:has()`, kein `color-mix()`, keine Altklassen). Oben Zustand (Start, Titel, Status-Pille „TV zeigt …“, Rat), Karte „Am Fernseher“ mit Bereich, Meta und Uhr, ruhige Steuerfläche (Zurück/Home/Pause/Bild aus, Messing-Steuerkreuz 78 px, OK rund), darunter die Bereiche als 3-spaltiges Raster, „Mehr“ als aufklappbare Karte. `TvRemote.tsx` von `hb-*`-Klassen entkoppelt, `TvMirror`-Titel „Am Fernseher“; alle Verträge (`.tvr--pair .tvr__pairstage`, 5 `.tvr__digit`, 1 `.tvr__statechip`, 1 `.tvr__pairhint`, `.tvr__paircard .tvr__warn`, „Koppeln“/„Weiter“/„Fernbedienung öffnen“, `[data-tv-advice]`, `[data-tv-status]`) bleiben. Handy 390×844: Text ≥ 16 px, Ziele ≥ 48 px (kleinstes 75×48), Grund `rgb(11, 13, 16)`, 0 Überlappungen, kein waagerechtes Scrollen.
- **Restliche TV-Bühnen auf `tv-base.css`:** Welle-4-Schicht in `app/tv/tv-frame.css` (Karten, Knöpfe, Chips, Kopfzeilen, Fokus, 56-px-Ziele, reduzierte Bewegung) nutzt `.tv-card`/`.tv-btn`/`.tv-chip` und `--tv-*`; `TvUebersicht`, `TvBuehne`, `TvHausStage`, `/tv/buehne` und `/tv/haus` tragen `tv-card`. Gemeinsame Regeln aus `tv-welle-f.css` sind in `app/tv/tv-base.css` übernommen; **`tv-welle-f.css` (269 Zeilen) gelöscht**. `tv-wave-i.css` von 1435 auf 1369 Zeilen bereinigt (alter fester `.tvframe`-Block, `.tvface`-Duplikat, toter `.budtv__bar`, alte Kartenfarbe). `tv-hb.css` bleibt (647 Zeilen; jede Regel wird von hb-Bausteinen in TV-Seiten genutzt, 0 tote Selektoren). TV-CSS weiter ohne `:has()`, `color-mix()`, `oklch()`, `@container`.
- **Konsolen-CSS:** `body:has()` in allen 22 CSS-Dateien durch Routenklassen auf `<body>` ersetzt (`lib/routeTags.ts`, Inline-Skript `components/shell/RouteTags.tsx` vor dem Inhalt, Abgleich in `AppFrame` bei Seitenwechsel). Nicht-`body`-`:has()` auf Klassen umgestellt (`ess__page--action`, `stage--detail--action`, `body.r-duell`, `body.r-hausd`, `body.r-abend`, `body.r-verwalten`, `body.r-einstellungen`, `body.r-fptv`, `.fp-mode input:checked + .fp-mode__body`, `.fp-duration input:checked + span`, `.start__grid--abend`, `gamepad`/`body.r-fp-minigame` via Effekt in `FamiliePartyPad`, `.fp-tv` ohne Endbonus-`:has()`); Feld-`:has(input[type=…])` durch `:focus-within` am Feld ersetzt. Alle `color-mix()` in `globals.css`, `shell.css`, `hb.css`, `packs.css`, `familieparty.css` und beiden FamilieParty-Modulen durch feste Paletten-/Statuswerte ersetzt. **0 `:has()`, 0 `color-mix()`, 0 `oklch()`, 0 `@container` in allen 85 CSS-Dateien; 0 `body:has()`.**

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-34-check.mjs` – Scan (85 CSS-Dateien) | **0** `:has()`, **0** `color-mix()`, **0** `oklch()`, **0** `@container`, **0** `body:has()`, **0** alte Blau-/Neon-Werte in TV + Fernbedienung, **0** `position: fixed` im TV-Rahmen; `tv-welle-f.css` 0 Zeilen (gelöscht), `tv-wave-i.css` 1369, `tv-hb.css` 648 | `screenshots/runde-34/messung.json` |
| `scripts/runde-34-check.mjs` – Alt-Browser-Parser | Parser entfernt **0** `:has`/`color-mix`/`oklch`/`@container` (nichts mehr zu entfernen); **41 Fälle** grün: Handy 390×844 + 20 TV-Flächen × 1920×1080 und 1280×720; alle TV-Fälle: Grund `rgb(11, 13, 16)`, 0 Blau-/Neon-Hintergründe, 0 `fixed`-Rahmen, minText 28 px, kleinste Ziele ≥ 56 px (kleinstes 56×56), 0 Überlappungen, 0 abgeschnitten, 0 außerhalb, kein Scrollen; Handy: minText 16 px, kleinstes Ziel 75×48 px, 0 Überlappungen, 0 abgeschnitten, kein waagerechtes Scrollen | `screenshots/runde-34/messung.json` |
| `scripts/runde-32-check.mjs` | **bestanden:** 16/16 Fälle, Farb-Scan 0/0/0/0 | `tmp/r32.log` |
| `scripts/runde-33-check.mjs` | **bestanden:** 43/43 Fälle, 0 Fehler | `tmp/r33.log` |
| `scripts/runde-30-check.mjs` | **bestanden** (Koppeln, Pause, „Weiter“, Cookies) | `tmp/r30c.log` |
| `scripts/welle-wx-check.mjs` | **bestanden** | `tmp/wx.log` |
| `scripts/tv-welle-i-check.mjs` | **bestanden:** 42/42 Fälle, 0 Fehler (nach sauberem Kopplungs-State) | `tmp/tvi.log` |
| `scripts/design-pq-check.mjs` | **bestanden:** Konsolenseiten 56/56, TV-Flächen 19/19 | `tmp/pq.log` |
| `npx tsc --noEmit` | 0 Fehler | – |
| `npm run build` | Exit 0 | `tmp/r34-build4.log` |
| `npm test` | 257 Testdateien, 1760 Tests grün | `tmp/test34.log` |

Screenshots: `screenshots/runde-34/` (Handy-Fernbedienung 390×844 in Kopplungs- und verbundenem Zustand; 17 TV-Flächen bei 1920×1080, 7 bei 1280×720; alle mit dem Alt-Browser-Parser). Angesehen: Handy verbunden + Koppeln, `/tv/buehne`, `/tv/budget`, `/tv/haus`. **Offen:** Prüfung am echten Sony/Handy durch Nico; Welle 5 (restliche Handy-Seiten: Start, Tag, Haus, Essen, Spiele, Mehr); `tv-wave-i.css`/`tv-hb.css` können erst ganz verschwinden, wenn die letzten Bühnenkomponenten auf eigene Welle-4-Bausteine umgezogen sind; allgemeine Altfarben außerhalb TV/Fernbedienung (Spiele/FamilieParty-Module) folgen in Welle 6.

## Runde 35 – Welle 5: Handy-Seiten auf Fernbedienungs-Basis (umgesetzt)

**Stand Runde 35:** Der Start (`/`) ist jetzt das Haus in 3D als erster Moment. `components/start/StartHouse.tsx` lädt dieselbe Szene wie am TV (`Haus3dStage` → `HausScene`, `ssr: false`, eine Ebene, ohne Labels, DPR `[1, 1.15]`, ohne Antialiasing); ohne WebGL erscheint ein ruhiges SVG-Haus. Die Familie steht als kleine Figuren aus SVG am Haus (Nico, Selina, Lukas, Wochenpunkte; wer vorn liegt, trägt Messing), darüber ein warmer Lichtschein. Unter dem Haus stehen genau zwei ruhige Zeilen: „Heute“ (wichtigster Punkt) und „Offen“ (offene Aufgaben und Punkte). Die alte Dreikartenreihe (`homeblocks`) ist vom Start entfernt. Die neue gemeinsame Schicht `app/handy-welle5.css` gilt für Start, `/tag`, `/haus`, `/essen`, `/spiele` und `/mehr`: ein Rhythmus, ein Kartenstil, eine Kopfzeile, 16 px Text, Ziele ab 48 px, feste Farben nur `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad` (Flächen als `rgba` dieser Farben), ruhige Übergänge und sichtbares Press-Feedback; `prefers-reduced-motion` stoppt Figuren, Zeilen und Übergänge. Die Routenklassen `r-start`, `r-mehr` und `r-spiele` setzt `lib/routeTags.ts`. Auf `/tag` steht die große Erledigt-Fläche jetzt im Fluss der Heute-Karte statt fest über Text; auf `/spiele` ist der Schnellstart eine ruhige Zeilenliste; auf `/mehr` eine Spalte ohne doppelte Überschrift; die 3D-/Mehr-Spalten sind eigene Scrollbereiche über der festen Leiste, sodass keine Leiste Text verdeckt.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-35-check.mjs` | **6/6 Seiten grün** (Start, `/tag`, `/haus`, `/essen`, `/spiele`, `/mehr` bei 390×844): minText 16, kleinstes Ziel 48 px, 0 Überlappungen, 0 abgeschnitten, 0 außerhalb, kein Querscrollen, Grund `rgb(11, 13, 16)`, 0 Blau/Neon-Hintergründe; Start: 3D-Canvas bereit, 3 Figuren, 2 Zeilen, 0 alte Karten; reduced-motion: Figuren und Zeilen stehen still; Scan 86 CSS-Dateien: 0 Verbotenes, 0 Altfarben in Welle-5-Dateien, 0 Palettenverstöße in `app/handy-welle5.css`, Parser 0 | `screenshots/runde-35/messung.json` |
| `scripts/design-pq-check.mjs` | bestanden (Konsolenseiten 390×844 + TV 19/19) | `tmp/r35-design-pq.log` |
| `scripts/runde-32-check.mjs` / `runde-33-check.mjs` / `runde-34-check.mjs` | 16/16 · 43/43 · 41/41 bestanden | `tmp/r35-r32.log`, `tmp/r35-r33.log`, `tmp/r35-r34.log` |
| `scripts/tv-welle-i-check.mjs` / `runde-30-check.mjs` / `welle-wx-check.mjs` | 42/42 · bestanden · bestanden | `tmp/r35-tvi.log`, `tmp/r35-r30.log`, `tmp/r35-wwx.log` |
| `npx tsc --noEmit` / `npm run build` / `npm test` | 0 Fehler / Exit 0 / 257 Dateien, 1760 Tests grün | `tmp/r35-tsc.log`, `tmp/r35-build.log`, `tmp/r35-test.log` |

**Offen:** Prüfung am echten Handy (kein Gerät/SSH); verbleibende 36 alte Blau-/Türkiswerte in Modulen außerhalb der Welle-5-Seiten (`app/familieparty.css`, `app/spiele/welt/welt.css`, FamilieParty-Module, `app/globals.css`, `hb.css`, `tokens.css`, `settings`, `mein-verlauf`) gehören zu Welle 6 (Spiele/FamilieParty). Die alten Zusatzschichten `essen-welle-e.css`/`essen-budget-fix.css` bleiben als Altbestand liegen; auf den Welle-5-Seiten gewinnt `app/handy-welle5.css`.


## Runde 36 – Welle 6: Spiele- und FamilieParty-Flächen, Restfarben weg

Alle alten Blau-/Türkis-/Neon-Werte in den Welle-6-Dateien sind aufgelöst (`app/familieparty.css`, `app/spiele/welt/welt.css`, alle FamilieParty-Module, `app/globals.css`, `components/ui/hb/hb.css`, `app/design/tokens.css`, `app/mein-verlauf/mein-verlauf.css`, `components/settings/passkeySettings.css`). Der Scan `scripts/runde-36-scan.mjs` zählt **vorher 39** Altwerte (36 rgba aus Runde 35 plus 3 Hex-Treffer: `#7bbf9a` in Tokens/Globals und `--tr-ok` in der Fernbedienung) und **475 Fremdfarben** in 21 strengen Dateien; **nachher 0 und 0**. Die Design-Tokens (`app/design/tokens.ts` → `npm run design:tokens`) nutzen dieselben vier Palettenwerte; `FP_PALETTE`, die erzeugten FamilieParty-SVGs (80 Dateien) und die Brett-3D-Texturen sind auf `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad` umgestellt. Dreizehn alte SVG-Dateien in `public/assets/familieparty/hand/` und `public/assets/familieparty/uebersicht.html` waren ungenutzt und sind gelöscht.

Die Handy-Flächen liegen auf der Welle-5-Basis (`app/handy-welle6.css`, Tokens aus `app/handy-welle5.css`): `/spiele/solo` ist eine Detailseite mit Kopf, Memory-Karte, großen Kartenzielen und Zurück zu Spiele; `/familieparty/brett` ist eine Spalte mit ruhigen Karten und vollen Messing-Tasten; `/familieparty` nutzt am Handy denselben Kopf, dieselbe Karte, gestapelte Schritte (Modus, Dauer, Spieler), festen Startknopf und die führende Leiste. `/tv/familieparty` steht auf `app/tv/tv-base.css` (Kopf, Inhalt, Fuß; Text 28 px, Ziele 56 px, `.tvgate` ohne `position: fixed`); `/tv/kisten` bleibt auf der TV-Basis. `/tv/spiele` existiert nicht (404) und wird im Check als fehlend notiert.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-36-scan.mjs` | **vorher:** 39 Altfarben, 475 Fremdfarben (21 Dateien); **nachher:** 0 Altfarben, 0 Fremdfarben; 87 CSS-Dateien | `tmp/r36-scan-before.json`, `tmp/r36-scan-after.json` |
| `scripts/runde-36-check.mjs` | 6/6 Seiten grün (4× Handy 390×844, 2× TV 1920×1080): 0 Überlappungen, 0 abgeschnitten, 0 außerhalb, 0 Querscrollen, 0 Altfarben; Handy minText 16 px, kleinstes Ziel 44×44 px (Memory/Brett 48 px); TV minText 28 px, kleinstes Ziel 56 px; Assets 80/80 palettenrein; 0 `:has`/`color-mix`/`oklch`/`@container`; Alt-Engine-UA (Sony Silk) 6/6 grün; reduced-motion grün | `screenshots/runde-36/messung.json` |
| `scripts/runde-35-check.mjs` | 6/6 Seiten grün; CSS-Scan 0 Verbotenes, 0 Altfarben gesamt | `screenshots/runde-35/messung.json` |
| `scripts/runde-32/33/34-check.mjs` | 16/16 · 43/43 · 41/41 | `tmp/r36-c32.log`, `tmp/r36-c33.log`, `tmp/r36-c34.log` |
| `scripts/design-pq-check.mjs`, `tv-welle-i-check.mjs` | bestanden (TV 19/19) · 42/42 | `tmp/r36-pq.log`, `tmp/r36-tvi.log` |
| `tsc` / `build` / `npm test` | 0 / 0 / 257 Dateien, 1760 Tests grün | – |

**Offen:** Prüfung am echten Sony und echten Handy (kein Gerät/SSH); `/tv/spiele` fehlt weiterhin als Route; Altfarben in nicht zu Welle 6 gehörenden Bestandsdateien (z. B. `shell.css`, `packs.css`, `wo-liegt-was.css`) bleiben für eine spätere Runde.


## Runde 37 – Welle 7: Sprache, Barrierefreiheit, Tempo

**Sprache:** 70 sichtbare Texte in 33 Dateien vereinheitlicht (deutsch, Du-Form, kurz, ein Satz mit Vorfall und nächstem Schritt). System- und Fülltexte wie „Bitte alle fünf Ziffern eintippen“, „Nochmal?“ und „Bitte noch einmal“ sind ersetzt, ebenso „ehrlich 0“ und „Einen Moment …“; leere Zustände nennen jetzt eine klare Aktion (z. B. „Trage die erste oben ein.“, „Starte eine am Handy.“). Doppelte Hinweise sind auf den vier sichtbaren Flächen entfernt (0), u. a. das doppelte „Spiele“ auf `/spiele/beitreten` und die zwei Kopplungshinweise auf `/fernbedienung`. Betroffene Erwartungen in `lib/tv/pairing.test.ts`, `lib/login/messages.test.ts` und `lib/onboarding/profile.test.ts` sind mitgezogen.

**Barrierefreiheit:** Punkte auf dem Start werden über eine visuell verborgene `role="status"`/`aria-live="polite"`-Zeile angesagt; TV-Status (`.tvr__status`) und Kopplung (`.tvr__statechip`) haben `aria-live="polite"`. `EscapeBack` führt auf Detailseiten und im FamilieParty-Menü per Escape zurück (z. B. `/familieparty/brett` → `/bereich/spiele`); `/fernbedienung` führt am Handy per Escape zurück auf `/`, am TV weiter eine Ebene hoch. Tastatur-Durchlauf auf 7 Flächen grün: alle Bedienelemente und Symbole benannt, Fokus sichtbar, Reihenfolge und Escape stimmen. Kontrast aus berechneten CSS-Farben inklusive Verläufen: 0 Verstöße auf 9 Flächen, kleinste Textquote 5,34:1 (`tvr__label`), kleinste große Schrift 5,35:1 (`hb-number__label`); Grenzen 4,5:1 bzw. 3:1. Für die kleinen Erklärungstexte in `.fp-mode`/`.fp-duration`/`.fp-player`/`.fp-switch` auf `/familieparty` wurde `--h5-muted` durch die vorhandene helle Palettenfarbe `--h5-light` ersetzt (vorher 3,39:1 auf dem hellsten Verlaufspunkt).

**Tempo:** Drei Bremsen genannt und behoben, ohne Umbau: (1) Das 3D-Haus lud mit seinen Chunks (171.824 B + 52.054 B) schon beim ersten Rendern; `StartHouse` lädt `Haus3dStage` jetzt erst nach `load` + `requestIdleCallback`, zuerst stehen Figuren, Punkte, SVG-Rückfall und die zwei Textzeilen. (2) `loadStartData` lud Snapshot, Müll, Bestätigungen, Wochenpack und Einkauf nacheinander; jetzt `Promise.all`. `/fernbedienung` las `readGuestControl` doppelt; `readRemotePoll` bekommt den Wert durchgereicht. (3) Beide Root-Schriften wurden vorgeladen; `Inter_Tight` hat jetzt `preload: false` (Inter bleibt vorgeladen).

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-37-check.mjs` | **0 Fehler**: 70 Texte / 33 Dateien, 0 doppelte Hinweise, Tastatur 7/7 grün, Kontrast 0 Verstöße (min 5,34 / 5,35), Start: 2 Zeilen bei DOMContentLoaded, kein Canvas, Canvas nach Idle, späte JS-Chunks 221 KB nach Load | `screenshots/runde-37/messung.json` |
| Ladezeiten (Median aus 3 Läufen, 390×844) | Start: TTFB 12→8 ms, FCP 152→68, DCL 89→43, LCP 208→116, Load 176→100; `/fernbedienung`: TTFB 15→7, FCP 124→60, DCL 100→35, LCP 124→60, Load 152→99 | `screenshots/runde-37/messung.json` |
| Screenshots | `vorher-*` und `nachher-*`: Start, `/fernbedienung`, `/familieparty/brett` (390×844), `/tv` (1920×1080) | `screenshots/runde-37/` |
| `scripts/runde-32/33/34/35/36-check.mjs` | 16/16 · 43/43 · 41/41 · 6/6 · 6/6 bestanden | `tmp/r32-check.log` … `tmp/r36-check.log` |
| `scripts/design-pq-check.mjs`, `scripts/tv-welle-i-check.mjs` | bestanden (TV 19/19) · 42/42 | `tmp/design-pq-check.log`, `tmp/tvi-check.log` |
| `npx tsc --noEmit` / `npm run build` / `npm test` | 0 Fehler / Exit 0 / 257 Dateien, 1760 Tests grün | `tmp/test-r37.log` |

**Offen:** Prüfung am echten Sony und echten Handy (kein Gerät/SSH); Kontrast misst berechnete CSS-Farben inkl. Verläufen, nicht die Pixel des 3D-Canvas; weitere Servermeldungen in API-Routen und Nebenseiten außerhalb der geprüften Flächen sind noch nicht auf dieselbe Sprachregel gezogen; `/tv/spiele` bleibt 404; die 3D-Chunks (~221 KB) laden weiterhin nach dem ersten Bild, und die Root-Bundles (JS ~377 KB, CSS ~81 KB) blieben ohne Strukturumbau unverändert.

## Runde 38 – Welle 8: Abschluss Teil 1

**Sprache:** API-Fehlerantworten (113 Ersetzungen in `app/api/**/route.ts`) und Meldungen in `lib/` (60) sowie auf den Nebenseiten/BAusteinen (40 + Nachzügler in Haushalt/Kisten/Fehlerseiten) auf kurz, ruhig, Du-Form und „Vorfall + nächster Schritt“ gezogen. Alte Muster (`Bitte …`, `Nochmal`, `noch einmal`, `ehrlich`, `Einen Moment`, `Nicht angemeldet.`, `Nicht erlaubt.`, `Raum nicht gefunden`, `Ungültiger Aufruf`, `Kein Zugang.`) sind in den geprüften Bereichen auf 0.

**`/tv/spiele`:** Neue TV-Fläche (`app/tv/spiele/page.tsx` + `spiele.css`) im Stil der anderen Bühnen: Kopf mit Uhr, drei große Karten (FamilieParty mit laufendem Stand, Kistenstaffel, Rückblick), Text 28 px, Ziele 56 px+, kein Scrollen bei 1920×1080 und 1280×720. `TvPagePresence stage="spiele"` und `TvFace topic="spiele"` sind angebunden.

**Bundles:** Root-JS initial bis `load` 140.515 → 140.504 B (Ziel < 300 KB erreicht). Gesamt inklusive lazy 3D 377.161 → 377.154 B; die 3D-Chunks (`three` 171.824 B, `@react-three/fiber` 52.054 B) sind nachgelagert und bleiben als Punkt für Teil 2. `components/haus3d/HausScene.tsx` nutzt Named Imports aus `three`.

**CSS-Schichten:** `tv-wave-i.css` 1369 → 1348 Zeilen, `tv-hb.css` 647 → 621 Zeilen; 8 tote Regeln entfernt, danach 0 tote Regeln. Beide Dateien bleiben, weil 160/168 bzw. 104/108 Klassen noch referenziert werden; ein Entfernen der Imports lässt `tv-welle-i` und `design-pq` scheitern.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-38-check.mjs` | 0 Fehler: 0 Altmeldungen, 13/13 Seiten mit Treffer, 0 Dubletten, `/tv/spiele` 200, 47 CSS-Zeilen gelöscht | `screenshots/runde-38/messung.json` |
| `scripts/runde-32` bis `runde-37`, `design-pq`, `tv-welle-i` | 16/16, 43/43, 41/41, 6/6, 6/6, 0 Fehler; TV 19/19; 42/42 | `tmp/r38-check-*.log` |
| `tsc` / `build` / `npm test` | 0 / 0 / 257 Dateien, 1760 Tests grün | `tmp/r38-tsc.log`, `tmp/build-r38.log`, `tmp/r38-test.log` |

**Offen:** Prüfung am echten Sony und echten Handy (kein Gerät/SSH); Gesamt-JS inklusive 3D unter 300 KB (Teil 2); Altfarben in `shell.css`, `packs.css`, `wo-liegt-was.css`; Sprachregel für Spiele-/Welt-Texte in Teil 2.

## Runde 39 – /woche repariert und gestaltet

**Ursache:** `.stage--detail .weekplan__row` war ein 3-Spalten-Grid (`28px minmax(0,1fr) 20px`) für alte direkte Kinder. Mit `Aufgabenzeile` (`hb-taskrow`) als einzigem Kind lag die ganze Zeile in der 28-px-Spalte; der Titel wurde 0 px breit und brach Buchstabe für Buchstabe um (bis 608 px hoch). `overflow-wrap: anywhere` verstärkte das.

**Lösung:** `.weekplan__row` ist nur noch Link-Rahmen (`display: block`); `hb-taskrow__title` bricht nur an Wortgrenzen (`overflow-wrap: break-word`, `word-break: normal`). Neue `app/(shell)/woche/woche.css` in Palettenfarben; Wochenplan je Person als `Karte`, Aufgaben als `Aufgabenzeile`, Kopf mit `Zahlenanzeige` und `Fortschritt`, Essen als `Karte`. `deviceRotation.css`, `zug-panel.css`, `woche-tv.css` auf Palette und 16 px Mindesttext gezogen.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-39-check.mjs` | 0 Fehler: 0 Einzelzeichen-Zeilen, 0 Überläufe, min. Text 16 px, min. Ziel 48 px, Kontrast 0 Verstöße, 0 Altfarben (390×844, 360×800, 1280×800) | `screenshots/runde-39/messung.json` |
| Screenshots | `woche-390x844.png`, `woche-1280x800.png` | `screenshots/runde-39/` |

**Offen:** Prüfung am echten Handy und TV; Altfarben außerhalb der `/woche`-Dateien.

- **Runde 40 (Teil A):** `/sonntag`, `/willkommen`, `/verwalten`, `/einstellungen`, `/personen`, `/kalender` auf hb/Tokens; 0 Fremdfarben, 0 Überläufe, 0 Einzelzeichen-Zeilen, min. 16 px Text, min. 44 px Ziele, Kontrast 0 Verstöße, 4 Zustände je Seite, `screenshots/runde-40/messung.json`.

### Runde 40 – Teil A: sechs alte Handy-Seiten neu auf der gemeinsamen Schicht

## Runde 40 – Teil A: sechs alte Handy-Seiten auf der hb-/Welle-5-Schicht

**Seiten und Änderungen:**
- **`/sonntag`:** `sonntag.css` auf Tokens und Palettenfarben gezogen (`#12161c` und Glow-Verläufe entfernt), Fortschrittsbalken wieder in Messing, Schrittreihe passt bei 360 px ohne abgeschnittene Beschriftung. `Karte`, `Zahlenanzeige`, `Fortschritt` und Knöpfe bleiben im Einsatz; alle Schritte, Formulare und Aktionen erhalten.
- **`/willkommen`:** `OnboardingFlow` nutzt jetzt `Karte`, `PrimaerKnopf` und `SekundaerKnopf` aus `components/ui/hb`; neue `willkommen.css` nur für Rahmen und Abstände, „Später einrichten“ führt zurück auf `/`. Drei Schritte, Felder, Profilfarben und Speichern unverändert; `prefers-reduced-motion` beachtet.
- **`/verwalten`:** `verwalten.css` vollständig auf Tokens umgestellt (alte Fremdfarben, `backdrop`-Reste und 14/15-px-Texte entfernt), Kopfzeile passt bei 360 px, Hauptaktion „Person“ mit klarer Messingfläche; `muell-manager.css` auf Palette und 16 px. Personen, Räume, Aufgaben, Zugang und Müll bleiben vollständig.
- **`/einstellungen`:** `einstellungen.css` auf Tokens umgestellt; rote Warnfarben durch Messing ersetzt, Schalter auf `--ds-color-surface`, Kopfzeile bei 360 px passend, Checkboxen in Palettenfarbe, fester „Einrichten“-Knopf mit klarer Fläche. `codechange.css`, `passkeySettings.css` und `securityGate.css` ohne Fremdfarben; Sicherheitswort ohne Glas/Backdrop-Blur. Alle Formulare, Code-Änderung, Sicherheitswort und Passkeys bleiben.
- **`/personen`:** neue `personen.css` nur für Layout und Tokens; Personenliste, Tagesformulare und Sicherheitswort-Tor auf Palette (Backdrop deckend dunkel, keine Fremdfarben mehr). `CodeChangeForm` lädt `codechange.css` jetzt selbst; `Person anlegen`, Gast, Rollen, Tage und Löschen bleiben.
- **`/kalender`:** `kalender.css` auf Tokens umgestellt, alten `rgba(38,44,52,.9)`-Rahmen durch `var(--ds-color-line)` ersetzt, Hauptaktion und Kopfzeile auf Palette. Adresse erzeugen, Familienparty-Formular, Eintragen und Essen-Karte bleiben.

**Gemeinsam:** Vier Zustände (normal, leer, laden, Fehler) über den gemeinsamen Zustandswechsler `?zustand=laden|leer|fehler` für alle sechs Seiten geprüft; Lade- und Fehlerzustand haben `aria-live`/`role=status|alert`. Kein `:has()`, kein `color-mix()`, kein `oklch()`, kein `@container`, kein Glas, kein Neon, kein Blau in den Seiten-CSS; keine eigenen Farben außerhalb der Tokens/Palette. Rückwege und nächste Aktionen sind auf jeder Seite vorhanden (u. a. „Später einrichten“ auf `/willkommen`).

**Zahlen aus `scripts/runde-40-check.mjs` (`screenshots/runde-40/messung.json`), 12 Fälle (6 Seiten × 390×844 und 360×800):**

| Prüfung | Ergebnis |
| --- | --- |
| Status | 12/12 Fälle 200 |
| Einzelzeichen-Zeilen | 0 |
| Überläufe / Querscrollen | 0 / 0 |
| Kleinster Text | 16 px |
| Kleinstes Ziel | 44×44 px |
| Kontrastverstöße | 0 (min. 4,57:1 normal) |
| Altfarben (berechnet + Skript-Scan) | 0 / 0 (Seiten-CSS 0, Seiten-TSX 0) |
| Neon/Blau, Glas, Parser-Reste | 0, 0, `:has` 0 / `color-mix` 0 / `oklch` 0 / `@container` 0 |
| Zustände normal/leer/laden/Fehler | alle 6 Seiten je Zustand 200 und sichtbar; `aria-live` 2 im Lade-/Fehlerzustand |
| Screenshots | 12 PNGs je Seite bei 390×844 und 360×800 |

**Dateien:** `app/sonntag/sonntag.css`, `app/willkommen/willkommen.css`, `components/auth/OnboardingFlow.tsx`, `components/auth/auth.css`, `app/(shell)/verwalten/verwalten.css`, `components/verwalten/muell-manager.css`, `app/(shell)/einstellungen/einstellungen.css`, `components/settings/codechange.css`, `components/settings/CodeChangeForm.tsx`, `components/settings/passkeySettings.css`, `components/settings/securityGate.css`, `components/deintag/entry.css`, `app/(shell)/personen/page.tsx`, `app/(shell)/personen/personen.css`, `app/(shell)/kalender/kalender.css`, `scripts/runde-40-check.mjs`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-40/`.

**Weitere Pflichtchecks:** `tsc` 0, `build` 0, `npm test` 257 Dateien / 1760 Tests grün; `runde-32` 16/16, `runde-33` 43/43, `runde-34` 41/41, `runde-35` 6/6, `runde-36` 6/6, `runde-37` 0 Fehler, `runde-38` 0 Fehler, `runde-39` 0 Fehler, `design-pq` bestanden, `tv-welle-i` 42/42.

**Offen:** Prüfung am echten Sony/Handy (kein Gerät/SSH); Teil B folgt.

## Runde 40 – Teil B: die restlichen sieben Handy-Seiten

**Lösung:** `/meine`, `/chronik`, `/muell`, `/packs`, `/essen/budget`, `/essen/kisten`, `/essen/sammlung` auf die hb-/Welle-5-Schicht gezogen. Neue Seitenschichten `meine.css`, `muell.css`, `kisten.css` (nur Layout/Tokens); `chronik.css`, `packs.css`, `essen-budget-fix.css`, `kochbuch.css` sowie die gemeinsamen Legacy-Dateien `essen.css`, `essen-welle-e.css`, `wochenpack.css`, `budget.css`, `collection.css`, `dishsheet.css` auf Tokens/Palette normalisiert, Gradienten/Glas/Fremdfarben entfernt und Mindestschrift 16 px. Budget-Kopf und Sammlung-Kopf zweizeilig, Suche ohne Überlauf, Zähler ohne Einzelzeichen-Umbruch; Kistenbalken über `stages.ts` in Messing/Neutral. `.tvlive` in `shell.css` auf Palettenfläche.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-40b-check.mjs` | 14/14 Fälle 200; 0 Einzelzeichen-Zeilen, 0 Überläufe, 0 Querscrollen; min. Text 16 px, min. Ziel 44×44 px; Kontrast 0 Verstöße (min. 4,74:1); Altfarben 0/0/0; Neon/Blau/Glas 0; Parser 0; 4 Zustände je Seite, `aria-live` 2 in Laden/Fehler | `screenshots/runde-40b/messung.json` |
| Screenshots | 14 PNGs (7 Seiten × 390×844/360×800) | `screenshots/runde-40b/` |
| Weitere Checks | `tsc` 0, `build` 0, `npm test` 257/1760; `runde-32`–`runde-40`, `design-pq`, `tv-welle-i` grün | `tmp/r40b-*.log` |

**Offen:** Prüfung am echten Sony/Handy (kein Gerät/SSH); alle Handy-Seiten sind durch, als Nächstes der TV.

## Runde 41 – alle TV-Flächen

**Lösung:** 20 TV-Routen (inkl. `/tv/spiele`) bei 1920×1080 und 1280×720 geprüft. TV-CSS auf die vier Palettenfarben gezogen, Fremdfarben durch Palettenflächen ersetzt und Verläufe entfernt (TvFace-Atmosphäre bleibt für `tv-welle-i`). `/tv/rueckblick` und `/tv/haus` mit Paletten-Übersteuerungen für alte `shell.css`-/`fundament.css`-Regeln. `ZustandProbe` für TV auf 44/28 px und 56-px-Ziele gebracht, Lade-/Fehlerzustand mit `aria-live`; Weiterleitungen `/tv/pack` und `/tv/erinnerung` reichen `?zustand=` weiter. `TvBuehne`: Autocycle 45 s, Pause bei Berührung, Reduced Motion.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-41-check.mjs` | 40/40 Fälle 200; 0 Scrollen, 0 Überläufe, 0 abgeschnitten; min. Text 28 px, min. Ziel 56×56 px; Kontrast 0 Verstöße; Altfarben 0, Verläufe 0, Parser 0; 20×4 Zustände ok; Fokus/Reduced Motion/Autocycle ok | `screenshots/runde-41/messung.json` |
| Weitere Checks | `tsc` 0, `build` 0, `npm test`, `runde-32`–`runde-40`, `design-pq`, `tv-welle-i` grün | `tmp/r41-*.log` |

**Offen:** echtes Sony-Gerät/Handy (kein Gerät/SSH); TvFace-Atmosphäre als einziger Verlauf wegen bestehendem `tv-welle-i`-Check.


## Runde 42 – die 60 Symbole

**Lösung:** Icon-Familie auf 60 eigene SVGs erweitert (24×24, Strich 1,75, runde Enden, `fill="none"`, `currentColor`, keine Flächen, Titel je Symbol). Styleguide zeigt 60 Karten in 20/28/56 px mit Namen; 22 Text-/Platzhalter-Stellen in 17 UI-Dateien durch `Icon` ersetzt; Doppelte Pfade bereinigt. `design-pq-check.mjs` auf die neue Symbolvorgabe angepasst, `scripts/runde-42-check.mjs` neu.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-42-check.mjs` | 60/60 Symbole/Titel, 0 doppelte Pfade, 0 Fremdfarben/Flächen, 180 Styleguide-SVGs, 0 Emojis, TV 20/20 grün | `screenshots/runde-42/messung.json` |
| Weitere Checks | `tsc` 0, `build` 0, `runde-41`, `runde-39`, `design-pq`, `tv-welle-i` grün | `tmp/r42-*.log` |

**Offen:** echtes Sony/Handy (kein Gerät/SSH).

## Runde 43 – Karten, Kisten, Taler und Packs

**Lösung:** Kartenbild (`DishCard`) mit Fläche, Rahmen, Stufenband, Symbol, Name, Stufe, Zustand und Wert; `lib/packs/value.ts` als einzige Quelle für Kartenpunkte (1/2/4/8) und Taler (×2). Kiste (`ChestArt`) mit eigenen SVG-Formen für Deckel, Griff, Scharnier und Beschlag; Deckel 520 ms ease-out, Licht aus dem Inneren, Karte steigt und setzt sich (520 ms), Reduced Motion nur Zustandswechsel. Packs mit Schritten „Öffnen, Aufdecken, Ergebnis“, einzeln antippbarer Handy-Ergebnisliste und TV-Liste (7 Zeilen + Summe, 1080p ohne Scrollen). `StufenBand` mit Schloss für leere Stufen, Mythic-Kiste mit Schloss/Schlüssel. `Zahlenanzeige` max. 600 ms und feste Breite in `ch`. Palette-only in `DishArt`, `PackFoil`, Teller-Saucen/Akzenten und Prisma-Tönen; TV-SSE-Stempel um Kartenanzahl/Kerben ergänzt, damit Zwischenkarten am TV ankommen.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-43-check.mjs` | 17 Fälle, 0 Fehler; Palette 0 Altfarben, 0 Verläufe, Parser 0; Handy 16 px/44 px, TV 28 px/56 px; Kontrast 0; Szenarien Pack und Kiste grün | `screenshots/runde-43/messung.json` |
| Weitere Checks | `tsc` 0, `build` 0, `runde-42`, `runde-41`, `design-pq`, `tv-welle-i`, Vitest packs/kisten/taler/wochenpack grün | `tmp/r43-*.log` |

**Offen:** echtes Sony/Handy (kein Gerät/SSH).
## Runde 44 – Marke (Bildmarke, Wortmarke, App-Icon, Splash, Typografie)

**Lösung:** Die Marke HausBoard ist eine eigene, selbst gezeichnete Familie aus `lib/brand/marke.ts`. Die Bildmarke verbindet Haus und Board in vier Pfaden im 24er-Raster (Dach, Haus, zwei Boardlinien), Strich 1,75, runde Enden, Messing `#c9a227` auf `#0b0d10` – dieselben Linien wie die 60 Symbole aus Runde 42. Die Wortmarke „HausBoard“ besteht aus neun Buchstabenpfaden im Raster `0 0 152 32` (Strich 2,8, runde Enden), ganz ohne `<text>` und ohne Schriftdatei; Sperrung und Mindestabstand (`BRAND_MIN_CLEARANCE = 0.5`, `BRAND_LOCKUP_GAP = 0.5`) sind fest in der Quelle. Varianten: hell auf dunkel, dunkel auf hell (nur Druck/PDF, auf Papier `#f2efe9`), einfarbig, klein (16 px) und die dezente TV-Ecke. App-Icon (192/512), maskierbares Icon (512), Apple-Touch-Icon, Favicons, Splash-Bilder und OG-Bild werden mit `scripts/brand-assets.ts` aus derselben Bildmarke erzeugt – kein KI-Bild, keine Fremdassets, alle SVG-Quellen ohne Text, Bild, Verlauf oder Fremd-URL. Eingesetzt ist die Marke im Kopf der Startseite (`.start__brand`), in der TV-Ecke der Bühne (`.tvb__brandcorner`, 158×40 px, 78 % Deckkraft, unter der Uhr), im Fußbereich von `/mehr`, im Ladebildschirm der PWA (`BrandLoader` mit Pfad-Wortmarke), auf `/tv/koppeln` und im Stage-Kopf. Die öffentliche Seite `/dev/marke` zeigt alle Varianten, Größen 16/24/32/48/96 px, Mindestabstand, Icon/Splash und Do/Don't – ohne Login. PDF-/Druckkopf gibt es im Repo nicht; `/dev/marke` hat stattdessen eine Druckansicht (Papierfläche, dunkle Marke). Die 1280×720-Checkliste der TV-Kiste wurde für vier Zutaten enger gesetzt (Ziele bleiben 56 px), damit nichts überläuft. Farben, Typografie-Grundlagen und Abläufe sind unverändert; keine neuen Farben, Verläufe, Glas oder Emojis.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-44-check.mjs` | 14 Fälle, 0 Fehler: 6 Seiten (Start, `/mehr`, `/tv/buehne` 1920, `/tv/koppeln` 1920, `/dev/marke` 390/1920) und 8 Assets (Manifest, 3 SVGs, Icon 192/512/maskable, Splash) je 200; 7 SVG-Quellen ohne `<text>`, ohne Fremd-URL, ohne Bild, 0 doppelte Pfade; Bildmarke 4 Pfade/Strich 1,75/runde Enden, Wortmarke 9 Pfade; Icons 192/512/maskable 512 PNG; Wortmarke bei 16 px: 76×16 px, Strich 1,4 px, 9 Pfade; Kontrast Messing auf Dunkel 8,04, Licht auf Dunkel 16,95, Dunkel auf Papier 16,95, Gedämpft auf Dunkel 7,61; Mindestabstand 0,5, 5 Größen, 5 Varianten, Do/Don't vorhanden | `screenshots/runde-44/messung.json`, `marke-390.png`, `marke-1920.png`, `start-390.png`, `mehr-390.png`, `tv-buehne-1920.png`, `tv-koppeln-1920.png` |
| Weitere Checks | `tsc` 0, `build` 0, `runde-43` 17/17, `runde-42` 60/60 + TV 20/20, `runde-41` 40/40, `design-pq` alle bestanden, `tv-welle-i` 42/42, Vitest `lib/brand/marke.test.ts` 4/4 | `tmp/r44-*.log`, `tmp/tsc44.log`, `tmp/build44.log` |

**Dateien:** `lib/brand/marke.ts`, `lib/brand/marke.test.ts`, `components/brand/BrandMark.tsx`, `components/brand/BrandLoader.tsx`, `components/brand/index.ts`, `components/brand/brand.css`, `app/page.tsx`, `app/handy-welle5.css`, `app/(shell)/mehr/page.tsx`, `app/(shell)/mehr/mehr.css`, `components/tv/TvPairPage.tsx`, `components/tv/TvBuehne.tsx`, `app/tv/buehne/buehne.css`, `components/shell/StageChrome.tsx`, `app/dev/marke/page.tsx`, `app/dev/marke/marke.css`, `components/kisten/kisten.css`, `scripts/brand-assets.ts`, `scripts/runde-44-check.mjs`, `public/brand/*`, `public/icons/*`, `public/favicon.ico`, `public/og/hausboard-og.png`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-44/`.

**Offen:** Prüfung am echten Sony-Fernseher und Handy (kein Gerät/SSH); Dark-on-light ist nur für Druck/PDF auf Papierfläche gedacht und nicht im dunklen UI eingesetzt; PDF-/Druckkopf der Doku-Ausgaben existiert im Repo nicht, daher nur Print-CSS in `/dev/marke`.

## Runde 45 – Haus und Personen in 3D

**Lösung:** Eine feste Lichtsetzung für alle 3D-Ansichten liegt in `lib/haus/licht.ts`: warmes Hauptlicht `#f2efe9`/Messing-Mischung von schräg oben (`[6, 9, 5]`, Intensität 1,5), kühle schwache Füllung aus Palettengrau/Messing (`[-6, 5, -5]`, 0,32, ohne Blauüberhang), weiches kurzes Grundlicht und Schatten mit Radius 3 auf 512er Karte. Die Signatur `abendfenster-v1` tragen Start, `/haus/3d`, TV-Haus und TV-Bühne identisch am Canvas. Acht Materialien je Bauteil (Boden, Wände, Dach, Fenster, Türen, Treppe, Möbel, Messinggriff) sind aus den vier Palettenfarben gemischt, nie reines Weiß oder Schwarz; glänzend sind nur Fensterglas (Rauheit 0,2) und Messinggriff (Metallanteil 0,85). Fenster leuchten warm nach außen (Emissionsstärke 0,62), Dächer, Türen und Treppen sind ergänzt. Die drei Figuren sind Mii-artig aus Kapseln, Kugeln und Ringen gebaut (Kopf, Hals, Oberkörper, Arme, Beine, Augen, Haaransatz, Gürtel): Nico in Messing mit Brille, Selina in warmem Licht mit Haarband und Dutt, Lukas in Grau mit Kopfhörern; Breite und Größe unterscheiden die Silhouetten. Ruhiges Atmen (Oberkörper), leichte Kopfdrehung zur Kamera, Schritt-Übergang in den gewählten Raum mit Beinschwung; `prefers-reduced-motion` setzt Position, Haltung und Bewegung sofort still. Farben, Texte und Abläufe der UI bleiben unverändert.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-45-check.mjs` | 13 Fälle, 0 Fehler: 4 Ansichten (Start 390, `/haus/3d` 390, TV-Haus `/tv` 1920, TV-Bühne 1920) je 200 und mit 3D-Szene, Bewegung an/aus; Lichtwerte in 8 Ansichten identisch (`abendfenster-v1`); 8 Materialien für 8 Bauteile, nur `fenster`/`griff` glänzend; 3 Figuren mit 3 eigenen Palettenfarben, 3 Details, 3 Silhouetten, Kontrast 8,04/16,95/7,61; Bewegung an: Canvas-Bilder unterscheiden sich, Reduced Motion: gleiche Bilder und `data-haus-bewegung="aus"` in allen Ansichten; 0 Fremd-URLs, 0 Fremdmodelle, 0 reine Weiß-/Schwarz-Werte | `screenshots/runde-45/messung.json`, 12 PNGs (4 Ansichten je Bewegung an/aus, 2 Bewegung-Proben) |
| Weitere Checks | `tsc` 0, `build` 0, `runde-44`, `runde-43`, `runde-41`, `design-pq`, `tv-welle-i` grün | `tmp/tsc45.log`, `tmp/build45.log`, `tmp/r45-*.log` |

**Dateien:** `lib/haus/licht.ts`, `components/haus3d/HausScene.tsx`, `scripts/runde-45-check.mjs`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-45/`.

**Offen:** Prüfung am echten Sony-Fernseher und Handy (kein Gerät/SSH); `prefers-reduced-motion` über Browser-Emulation geprüft, nicht an einem Gerät beobachtet; die 2D-Fläche `/tv/haus` (`TvHausStage`) bleibt unverändert, das 3D-Haus am TV läuft über `/tv` (Intro) und `/tv/buehne` mit Bereich Haus 3D.

## Runde 46 – FamilieParty auf Palette, Marke und Figuren

**Lösung:** FamilieParty nutzt auf allen Seiten und TV-Bühnen nur die vier Palettenfarben; Verläufe und Glas sind entfernt (auch die Überschreibungen aus `handy-welle5/6.css`). Die Marke sitzt zurückhaltend in Kopf/Ecke (Hauptmenü, Brett, Spielbühne, Sofort-TV, `/tv/familieparty`, `/tv/spiele`). Die drei Figuren aus Runde 45 stehen als 3D-Figur auf dem FamilieParty-Brett und als `FpFigur` in Raumschiene, Spielerliste, Karten-Zielauswahl und Figurenleiste. TV: Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen; Handy: Text ≥ 16 px, Ziele ≥ 44 px, Kontrast ≥ 4,5:1; `prefers-reduced-motion` stoppt alle Animationen und Übergänge. Keine Regel, Punktzahl, Rechte oder API geändert.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-46-check.mjs` | 24 Fälle, 0 Fehler; 6 Seiten 200; Altfarben/Verläufe/Glas je 0; Marke 6/6; 3 Figuren mit eigener Farbe; TV 28/56, Handy 16/44; Kontrast grün; kein TV-Scrollen; Reduced Motion grün | `screenshots/runde-46/messung.json` |
| Weitere Checks | `tsc`, `build`, `runde-45`, `runde-44`, `runde-43`, `design-pq`, `tv-welle-i` grün | `tmp/r46-*.log` |

**Offen:** echtes TV/Handy, Reduced Motion nur emuliert, laufende Runde mit mehreren Personen nicht am Gerät geprüft.


## Runde 47 – Eigener, ruhiger Klang-Satz

**Lösung:** Zentraler Klang-Satz `lib/audio/toene.ts` mit 13 eigenen Tönen (Sinus/Dreieck, gefilterter Rauschimpuls, kurze Hüllkurven, keine Dateien): `aufgabe`, `punkte`, `kiste`, `fehler`, `spielerwechsel`, `rundeStart`, `rundeEnde`, `aufdecken`, `intro`, `richtig`, `falsch`, `ticken`, `sieg`; max. 400 ms, Gain ≤ 0,05, 120-ms-Sperre je Ton. Schalter „Töne“ in den Einstellungen (`components/audio/AudioSwitch.tsx`, `localStorage hb:audio:an`, Standard an, tastaturbedienbar); `prefers-reduced-motion` hebt Ton nicht auf. Alte Klang-Bausteine sind Wrapper auf `lib/audio`; Bühnen und `WoLiegtWasTv` ohne eigenen `AudioContext`. TV-Intro über `TvIntroTon`, Runde/Sieg in `FamiliePartyTv`, Punkte/Aufgabe in `TaskSheet`. Keine Regel, Punktzahl, Rechte oder API geändert.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-47-check.mjs` | 17 Fälle, 0 Fehler; 13 Töne, 13 Fingerprints, 21 Frequenzen; max. 400 ms, Gain 0,05; 0 Fremd-URLs, 0 Emojis, 0 Fremddateien; Kontrast min. 7,61:1; Schalter an/aus, Reload, Tastatur, 120-ms-Sperre, Reduced Motion grün | `screenshots/runde-47/messung.json` |
| Weitere Checks | `tsc`, `build`, `runde-43`, `runde-44`, `runde-45`, `runde-46` grün | `tmp/r47-*.log` |

**Offen:** echtes Handy/TV, Klangeindruck auf Lautsprechern, Reduced Motion nur emuliert.


## Runde 48 – Abnahme, ehrlich und gemessen

**Lösung:** `scripts/runde-48-check.mjs` misst 21 Seiten × 3 Größen (390×844, 1280×720, 1920×1080) gegen den Produktions-Build, 5 echte Bedienfälle mit Antippen/Tastatur, die 13 Töne, 120-ms-Sperre, Schalter-Reload und Reduced Motion. `docs/abnahme-teil-1.md` ist neu geschrieben mit Seitentabelle, Fällen, Klang, offener Liste und `screenshots/runde-48/` (handy-.png,handy-tag.png,handy-familieparty-brett.png,laptop-haus.png,laptop-woche.png,laptop-einstellungen.png,tv-tv-buehne.png,tv-tv-haus.png,tv-tv-familieparty.png,fall-a-aufgabe-390.png,fall-b-kiste-390.png,fall-c-familieparty-tv.png,fall-d-tv-buehne-tastatur.png,fall-e-ton-aus-390.png PNGs, `messung.json`).

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-48-check.mjs` | 63 Messungen, 21 Seiten; Verstöße: Status 3, Überlauf X 2, Cut 3, Schrift 10, Ziele 4, Kontrast 6, Altfarben 14, Emoji 0, Konsole 3, TV-Scrollen 0; Fälle 4/5; Klang 13/13, Sperre, Reload, Reduced Motion grün | `screenshots/runde-48/messung.json`, `tmp/r48.log` |
| Weitere Checks | `tsc` 0, `build` 0, `runde-43` bis `runde-47` je 0 | `tmp/tsc48.log`, `tmp/build48.log`, `tmp/r48-r*.log` |

**Offen:** FamilieParty-Runde allein nicht startbar (Lobby 1/4, Fall c); `/dev/artbibel` 404; `/dev/marke` Überlauf/Kontrast; 14-px-Texte, Rest-Altfarben, kleine Ziele; Kisten-Ton im UI; echtes TV/Handy/iPhone und Lautsprecher ungeprüft.


## Runde 49 – FamilieParty startet mit 2 Spielern, Klänge am echten Ablauf

**Ursache:** Die FamilieParty-Lobby verlangt zwei Spieler (nicht vier); im Abnahmelauf war nur der Gastgeber beigetreten, deshalb war „Runde starten“ deaktiviert und der TV sah nur die Lobby. Mit beigetretener zweiter Person startet die Runde sofort (HTTP 200, Zug in ~0,2 s am Handy und TV). Zusätzlich fehlten zwei Klang-Anschlüsse: der TV-Zugwechsel-Ton und die Kisten-Ton-Kopplung an den Schalter „Töne“.

**Änderung:** `components/familieparty/FamiliePartyTv.tsx` spielt `spielerwechsel` beim ersten Zug nach der Lobby und bei jedem Zugwechsel und ruft `armHausAudio()`; `components/familieparty/stage/FamiliePartyStage.tsx` entsperrt Audio per Geste über `armHausAudio()`. `components/kisten/KistenStaffelPhone.tsx` und `KistenStaffelTv.tsx` hängen mit `useHausAudio()` am Schalter „Töne“ (localStorage `hb:audio:an`, Standard an) statt am alten `mealSound`; `app/essen/kisten/staffel/page.tsx` und `app/tv/kisten/page.tsx` übergeben keinen alten Tonwert mehr. Keine Regel, Punkte, Rechte oder API geändert.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| Fall 1: FamilieParty mit 2 Spielern starten | bestanden: Lobby 1/4 → 2/4 (Nico, Selina), Start HTTP 200 in 190 ms am Handy, TV-Brett mit „Runde 1 von 7“, „Nico ist dran“, beide Spieler in 193 ms; TV-Ton `spielerwechsel`; TV-Seite zeigt „Partie läuft · Code 269250“ mit „Bühne öffnen“ | `scripts/runde-49-check.mjs`, `screenshots/runde-49/messung.json` |
| Fall 2: Kiste mit Schalter „Töne“ | bestanden: Ton an → Ziehen geöffnet, Töne `kiste, ticken`; Ton aus (`hb:audio:an=aus`) → Kiste geöffnet, 0 Töne im Log; Kisten-Ton-Knopf zeigt an/aus passend zum Schalter | `screenshots/runde-49/messung.json` |
| Weitere Checks | `tsc` 0, `build` 0, `runde-43` bis `runde-47` grün, `runde-48` mit bekannten Verstößen | `tmp/tsc49.log`, `tmp/build49.log`, `tmp/r49-r*.log` |

**Test-Fixture:** Für zwei echte Kistenziehungen setzt `runde-49-check.mjs` den Talerstand der Test-DB auf 30 (vorher 0/9); danach wieder 30. Keine App-Regel geändert. **Offen:** zweite Spieler-Sitzung kommt in der Prüfung aus einer lokalen Selina-Sitzung (`AUTH_STATE2`), nicht von einem echten zweiten Handy; echtes TV/Handy weiterhin ungeprüft.


## Runde 50 – Messfehler der Abnahme weggeräumt

**Vorher → nachher (63 Seitenmessungen, 21 Seiten × 3 Größen):** HTTP nicht 200: 3 → 0; waagerechter Überlauf: 2 → 0; abgeschnittener Text: 3 → 0; Schrift unter Grenze: 10 → 0 (kleinste Schrift jetzt 16 px, TV-Bühnen 28 px); zu kleine Ziele: 4 → 0; Kontrastverstöße: 6 → 0 (Druck-Hinweis jetzt #0b0d10 auf #f2efe9); Altfarben: 14 → 0; Konsolenfehler: 3 → 0.

**Änderungen:** 14/15-px-Texte und Token `--ds-type-mobile-small` auf 16 px; TV-Seiten zeigen am Handy unter 700 px eine ruhige Hinweisfläche („Am Fernseher öffnen“) statt abgeschnittener Bühnen; `/dev/artbibel` leitet ohne halbe Seite auf `/dev/styleguide` (kein Plan im Repo, keine Verweise); `/dev/marke` ohne Überlauf, Marken-SVGs skalieren in Karten, Druck-Hinweis auf Papier dunkel; Abmelden, Passkey-Felder, Schalter, Slider und Kisten-Schalter mindestens 48 px; Altfarben `#12161c`, `#14181d`, `#3f6ea8`, `#dbae87`, `#5a3a24`, Weiß und Nicht-Palette-Alphas durch die vier Palettenfarben ersetzt (Avatarfarben auf Palettenwerte abgebildet); `h3d__togglebtn` ohne Farbübergang, damit keine Zwischenfarbe messbar ist.

**Prüfung:** `scripts/runde-50-check.mjs` Exit 0, 63 Messungen, 0 Verstöße; `tsc` 0, `build` 0, Checks `runde-43` bis `runde-49` Exit 0. `runde-48-check.mjs` an die Zwei-Spieler-Lobby aus Runde 49 und die TV-Bühne angepasst; feste offene Punkte zu Artbibel/Marke/Kistenton entfernt. Offen bleiben die Datenpunkte (Wochenpokal, Wochenpack-CSV, Selina /woche /sonntag, 409-Test-DB-Ziehung, Push-Abo iPhone, echtes TV/iPhone, Ladezeit, /dev ohne Login, /tv/haus 2D).


## Runde 51 – Kamera und Zoom im 3D-Haus

**Vorher (aus dem alten CameraRig):** keine Fahrt, kein Umlauf (0 Fahrten je Stockwerk), nur ein Sinus-Zittern ±0,08 m (Bahn-Auslenkung 0,093 m, Periode 52,4 s) und Zoom nur nach Raumauswahl; Ziel lag nie still, ein fester 12-s-Umlauf fehlte.

**Nachher (gemessen mit `scripts/runde-51-check.mjs`, `window.__haus3dKamera`):** je Stockwerk (UG, EG, 1. OG, DG) eine Fahrt mit Modus `fahrt`, Bahnradius 1,200 m (Soll 1,2 m), Kamera-Y konstant 9,000 m, Ziel (0,0); EG-Umlauf gemessen 12,00 s (zwei Nulldurchgänge bei t=33 s und t=45 s), Zoom-Hub 5,5 % (ein ruhiger Atemzug, keine Sprünge), maximale Schrittzahl 0,64 m/s; Etagenwechsel weich (max. 0,64 m/s, Zoom max. 19,3/s, kein Sprung); Fokus auf Wohnzimmer: `fokus`, `imRaum: true`, Zoom landet bei 51,71 (Ziel 51,72), Orbit auf 0,004 m; kleines Fenster 320x568: 0 Wackeln (Y konstant, Schritt 0,63 m/s, Canvas 284x278); `prefers-reduced-motion`: `still`, Schritt 0, Zoom direkt gleich Ziel; Handy-Framerate 42,5 fps (Median 16,7 ms, p95 33,4 ms, LOD unverändert); TV-Bühne 1920x1080: Fahrt, Enter öffnet Fokus im Raum, kein Scrollen (1920x1080). `/tv/haus` ist 2D (bekannt offen) und scrollt nicht.

**Änderung:** `components/haus3d/HausScene.tsx` (CameraRig neu: 12-s-Orbit mit 1,2 m Radius, ein Zoomhub, weich gedämpftes Ziel, kein Sinus-Zittern, kein Allokieren pro Frame, Debug-Messwerte, reduzierte Bewegung stoppt alles und landet direkt); `components/haus3d/Haus3dTv.tsx` (TV-Übersicht zeigt die Fahrt, Enter öffnet den Raum-Zoom). Keine Regeln, Punkte, Rechte, API oder Daten geändert; keine neuen Assets.

## Runde 52 – Leuchten im Haus

**Vorher:** Keine Raumleuchte. Offene Aufgaben zeigten nur eine pulsierende Messingkante (Sinus 6 s, Opacity 0,42–0,91) – das war eine Dauer-Animation und sagte nichts über die Dringlichkeit. Es gab keinen Helligkeitswert je Raum, keine Zeile auf dem Start und keine Verbindung von „letzte Aufgabe erledigt“ zu einer Blende.

**Nachher (gemessen mit `scripts/runde-52-check.mjs`, `window.__haus3dLeuchten`):** Jeder Raum hat eine Leuchte aus der Palette: Grundlicht 0,16 `#9aa3ad` bei 0 Aufgaben, warm 0,55 `#c9a227` bei einer Aufgabe, hell und warm 0,95 `#f2efe9` bei mehreren oder heute fälligen Aufgaben. 16 Räume auf 4 Stockwerken: 9 offen (5 hell, 4 warm), 7 Grundlicht; Flackern 0 (max. Schwankung 0,0000 über 0,8 s). Messwerte je Raum: UG Hobbyraum 1 → 0,55, Waschküche 2 → 0,95, Bad UG 0 → 0,16, Gäste-WC UG 0 → 0,16; EG Wohnzimmer 4 → 0,95, Küche 5 → 0,95, Flur / Haustür 3 → 0,95, Treppenhaus 1 → 0,55, Gäste-WC EG 1 → 0,55, Terrasse / Garten 2 → 0,95; 1. OG Schlafzimmer Selina & Nico 1 → 0,55, Bad Selina & Nico 0 → 0,16, Gästezimmer 0 → 0,16; DG Zimmer / Ankleideraum / Bad Lukas je 0 → 0,16. Treppenhaus nach letzter Aufgabe erledigt: 1 → 0 (Helligkeit 0,55 → 0,16, Farbe `#c9a227` → `#9aa3ad`), Blende 400 ms; Aufgabe wieder offen: 0,55 / `#c9a227`. `prefers-reduced-motion`: `reduziert: true`, Abweichung Helligkeit zu Ziel 0,0000, kein Übergang. Start `/`: alle 6 EG-Räume mit Aufgaben sichtbar leuchtend ohne Tippen; Zeile nach 2,5 s (Soll ~2 s) „Küche und Wohnzimmer haben heute etwas, dazu 7 weitere Räume.“, 16 px am Handy (Höhe 44 px), 28 px am großen Bildschirm (Höhe 73 px), kein waagerechter Überlauf. TV-Bühne 1920×1080: gleiche Helligkeiten wie am Handy (0 Abweichungen), kein Scrollen (1080/1080); `/tv/haus` bleibt 2D und scrollt nicht (1920×1080). Runde-51-Check weiter Exit 0 (Framerate unverändert, Leuchten ohne zusätzliche Lichtquelle in der Szene).

**Änderung:** `lib/haus3d/leuchte.ts` neu (Stufen, Helligkeit, Farbe, Blende 400 ms); `components/haus3d/HausScene.tsx` (Leuchte je Raum als Lampe mit Hof und Bodenlicht, ruhige 400-ms-Blende ohne Dauer-Animation, reduzierte Bewegung springt direkt, Messwerte über `window.__haus3dLeuchten`; alte pulsierende Kante entfernt); `components/start/StartHouse.tsx` und `app/page.tsx` (ruhige Zeile nach 2 s aus den offenen Räumen); `app/handy-welle5.css` (Zeile 16 px / 28 px, 44 px / 56 px hoch, `prefers-reduced-motion` ohne Übergang). Keine Regeln, Punkte, Rechte, API oder Dateninhalte geändert (Test-Fixture für die Treppenhaus-Aufgabe nach der Messung wieder entfernt); keine neuen Assets, kein `:has()`, kein `color-mix()`.

## Runde 53 – Figuren-Idle

**Vorher (aus dem alten `FigurMesh`):** Atemhub ±3,0 % (Torso-Skala 0,03) im 3,7-s-Takt, Kopf drehte ±0,16 rad im 12,6-s-Takt; keine Gewichtsverlagerung, kein Blinzeln, kein gemeinsamer 6–10-s-Zyklus. Die drei Phasen 0 / 1,7 / 3,1 s waren vorhanden, aber Atem und Kopf liefen in verschiedenen Takten. `prefers-reduced-motion` setzte Atem und Kopf bereits auf 0, war aber nicht als Messwert belegt.

**Nachher (gemessen mit `scripts/runde-53-check.mjs`, `window.__haus3dFiguren`):** 3 bewegte Figuren; Amplitude (Anteil der Körperhöhe, Soll = gemessen): Nico 1,326 %, Selina 1,449 %, Lukas 1,272 % (alle unter 2 %); ein gemeinsamer Zyklus 8,4 s; Phasenversatz 0 / 1,7 / 3,1 s = 0 / 20,2 / 36,9 % des Zyklus, kleinster Abstand 1,4 s, Werte nicht gleichphasig; Blinzeln 1× je Figur in 9 s (0,16 s weich); Positionshub 0,020 m waagerecht und 0,010 m senkrecht, maximale ruhige Schrittgeschwindigkeit 0,012 m/s (keine Sprünge, kein Flackern). `prefers-reduced-motion`: Abweichung der Figur-Position 0,0000, alle drei still, kein Blinzeln, kein Übergang. Framerate Handy 390×844 (Headless, `requestAnimationFrame`, 3×1,4 s je Fall): mit Bewegung 58,6 fps, ohne Figuren-Bewegung 59,3 fps, Abweichung 0,7 fps (Grenze 1,0); die Kamera lief in beiden Fällen weiter. TV-Bühne 1920×1080: dieselben 3 Figuren mit gleichen Werten wie am Handy (0 Abweichungen), kein Scrollen (1080/1080).

**Änderung:** `components/haus3d/HausScene.tsx` (`FIGUR_IDLE`: 8,4-s-Takt, Atem ±1,1 % Torsohöhe, Gewichtsverlagerung 0,010 m mit leichter Neigung 0,014 rad, ruhiger Bob 0,005 m, Kopf ±0,06 rad, Blinzeln über die Augen-Skala in 0,16 s; versetzte Phasen 0 / 1,7 / 3,1 s; `animate=false` und der Test-Schalter `window.__haus3dFigurenAus` setzen alles direkt auf die Ruhelage; Messwerte je Figur über `window.__haus3dFiguren`); `scripts/runde-45-check.mjs` (Atem-Prüfung akzeptiert `atem` neben `breath`, weil die Variable mit der Runde 53 umbenannt wurde). Keine neuen Assets, keine Farben außerhalb der Palette, keine Regeln, Punkte, Rechte, API oder dauerhaften Dateninhalte geändert; kein `:has()`, kein `color-mix()`.

## Runde 54 – Haushalts-Animationen im 3D-Haus

**Vorher:** Keine Haushalts-Animation in den Räumen; Küche, Bad, Waschküche und Wohnzimmer waren statisch, nur die Leuchte aus Runde 52 und der Figuren-Idle aus Runde 53 liefen.

**Nachher (gemessen mit `scripts/runde-54-check.mjs`, `window.__haus3dHaushalt`):** Vier Haushalts-Typen, nur bei heutiger offener oder erledigter Aufgabe aktiv (neues Feld `todayActive` im Modell aus offenen Aufgaben plus heute erledigten bestätigten Aufgaben). Küche: Dampf über dem Herd, Amplitude 0,040 m (gemessen 0,040), Zyklus 6,20 s (gemessen 6,08 s); Bad: feiner Dampf am Becken, 0,025 m (0,025), 7,20 s (7,17 s); Waschküche: drehende Trommel mit Messingmarke, 0,040 m (0,040), 6,00 s (5,89 s); Wohnzimmer: ruhiges warmes Flackern auf dem Fernseher, Opacity-Amplitude 0,060 (0,052), 6,40 s (6,39 s). 6 Räume mit Bewegung im Haus (Küche, Wohnzimmer, Gäste-WC EG, Waschküche, Bad UG; dazu Bad Selina & Nico auf 1. OG; beprobt wurden 5 davon auf UG und EG); 4 Räume ohne heutige Aufgabe: Bewegung 0, Amplitude 0; aktive Räume ohne Bewegung: keine. `prefers-reduced-motion`: Abweichung 0,0000, alle aktiven Räume still, kein Übergang. Framerate Handy 390×844 (Headless, abwechselnd 7×0,85 s mit/ohne): mit Animation 48,5 fps, ohne 47,5 fps, Abweichung 1,0 fps (Grenze 1,5). TV-Bühne 1920×1080: dieselben aktiven Räume mit denselben Werten wie am Handy, Bewegung gemessen, kein Scrollen (1080/1080).

**Änderung:** `lib/haus3d/model.ts` (`doneToday` und `todayActive` je Raum aus dem vorhandenen Snapshot); `components/haus3d/HausScene.tsx` (`RoomHaushaltFx`: Dampf aus zwei weichen Kugeln, Trommelring mit Marke, warmes TV-Flächenlicht; nur bei `todayActive`, `prefers-reduced-motion` und Test-Schalter `window.__haus3dHaushaltAus` stoppen direkt; Messwerte je Raum über `window.__haus3dHaushalt`; statische Räume schreiben ihren Messwert einmal statt pro Frame). Keine neuen Assets, keine Farben außerhalb der Palette, keine Regeln, Punkte, Rechte, API oder dauerhaften Dateninhalte geändert; kein `:has()`, kein `color-mix()`.

## Runde 55 – Reaktionen im 3D-Haus

**Vorher:** Das 3D-Haus reagierte nicht auf Aufgaben. Erledigen auf `/tag` löste nur den Moment mit Ton aus, Anlegen einer Aufgabe nur stilles Neuladen. Der vorhandene SSE-Strom (`/api/events`) meldete nur `change` ohne Anlass; das 3D-Haus hatte weder Kopfnicken noch Kopfdrehung noch ein kurzes Aufleuchten des Raums.

**Nachher (gemessen mit `scripts/runde-55-check.mjs`, `window.__haus3dLeuchten`, `window.__haus3dFiguren`, `window.__haus3dReaktion`):** Aufgabe auf `/heute` neu angelegt (Küche, täglich, 0 Punkte, Figur Nico): Kopf dreht 1× zum Raum (max. 0,699 rad, ein Segment, 396 ms), Raum Küche leuchtet 1× auf (Messingspitze 0,3994, Helligkeit 0,95 → 1,3494 → 0,95, `#c9a227`, ein Segment, 396 ms). Aufgabe auf `/tag` erledigt: Figur nickt 1× (max. 0,2185 rad, ein Segment, 519 ms), Licht 1× (0,3944, 0,95 → 1,3444 → 0,95, 519 ms), Ton `aufgabe` aus `lib/audio/toene.ts` im Protokoll (`["aufgabe"]`). Zweimal hintereinander angelegt: je 1 Segment, 326 ms, danach Kopf 0, Licht 0,95; zweimal hintereinander erledigt: je 1 Segment, 433 ms, 1 s danach Helligkeit 0,95, Flash 0, Nicken 0, Kopf 0. `prefers-reduced-motion`: Figur-Abweichung 0,0000 (Nicken 0, Kopf 0), Licht reagiert 1× (0,3807, 0,95 → 1,3307 → 0,95, ein Segment, 440 ms). Leerlauf ohne Aktion: Lichtänderung 0, Flash 0, Nicken 0, Kopf 0, keine Reaktion. Handy 390×844: 44,0 fps Median (Proben 47,3 / 44,0 / 43,1), Reaktion im Leerlauf ohne Kosten. TV-Bühne 1920×1080: Reaktion sichtbar, kein Scrollen (1920×1080). Runde-43-bis-54-Checks nach der letzten Codeänderung erneut Exit 0 (siehe Bericht). Test-Aufgaben (`R55 Reaktion A/B/C`) über die echte Oberfläche angelegt und danach aus der Test-DB entfernt; 0 Punkte, keine Regeländerung.

**Änderung:** `lib/haus3d/reaktion.ts` neu (Typen, Dauer 600 ms, kurze Warteschlange); `components/haus3d/HausReaktionBridge.tsx` neu (lauscht einmal am vorhandenen SSE-Strom, reicht die Reaktion weiter); `app/layout.tsx` (Bridge eingebunden); `lib/events.ts` und `app/api/events/route.ts` (Änderung darf eine Reaktion `erledigt`/`angelegt` mitbringen); `lib/haushalt/actions.ts` (Erledigung meldet Figur + Raum), `lib/haushalt/taskActions.ts` und `lib/haushalt/quickActions.ts` (Anlegen meldet Figur + Raum); `components/haus3d/HausScene.tsx` (einmaliges Nicken/Kopfdrehen, Messingspitze am Raum, danach exakt Grundzustand, reduced motion nur Licht, Debug-Werte); `components/haus3d/Haus3dTv.tsx` und `components/haus3d/Haus3dPhone.tsx` (bei Raum auf anderer Ebene dorthin wechseln); `scripts/runde-55-check.mjs` neu. Keine neuen Assets, keine Farben außerhalb der Palette, kein neuer Ton, keine Regeln, Punkte, Rechte oder dauerhaften Dateninhalte geändert; kein `:has()`, kein `color-mix()`.


## Runde 56 – Bestandsaufnahme, Zielbild und Design-Sanierung (nur Planung)

**Auftrag:** Nichts umbauen, nichts löschen. Nur Bestand zählen, Zielbild festlegen und die Reihenfolge in kleinen Runden planen. Grundlage: `find app -name 'page.tsx' | wc -l` = **109** Dateien (nicht 111; die Abweichung sind vermutlich zwei Sonderseiten wie `app/error.tsx` und `app/global-error.tsx`, die keine `page.tsx` sind). Stand: letzter Commit `1cb3b6f` (R55), R56-Arbeitsstand uncommittet und nicht Teil dieses Plans.

### 1. Diagnose in fünf Sätzen

1. Die App hat 109 `page.tsx`, davon 15 reine Entwicklerseiten und 11 alte Weiterleitungen; 83 Seiten sind echte Inhalte, viele davon doppeln sich in alter und neuer Generation.
2. Für dieselbe Sache gibt es zwei bis drei Wege: `/` vs. `/heute` vs. `/tag`, `/woche` vs. `/sonntag` vs. `/rueckblick`, `/verlauf` vs. `/mein-verlauf`, `/verwalten` vs. `/verwaltung`, `/essen/kisten` vs. `/packs`.
3. Die untere Leiste hat fünf Ziele, aber „Mehr“ öffnet ein Band und `/mehr` ist eine weitere Seite; `/einkauf` und `/muell` sind täglich, liegen aber zwei Tipps entfernt.
4. Die Startseite zeigt ein 3D-Haus und zwei Zeilen, erklärt aber nirgends in einem Satz, wofür die fünf Bereiche da sind; alte und neue Seiten benutzen verschiedene Gerüste (`DetailPage` vs. Wellen-5/6-Bühnen).
5. Die Figuren im 3D-Haus sind bewusst aus Kapseln und Kugeln gebaut (`FigurMesh`, Runde 45); echte GLB-Charaktere liegen unter `public/3d/char/`, werden aber nur im Figuren-Editor (`AvatarScene`) benutzt, nicht im Haus.

### 2. Bestandsaufnahme aller 109 Seiten

Legende Generation: **alt** = klassische `DetailPage`-/Konsole-Seite, **neu** = Bühne der Wellen 5/6 (hb-Komponenten, Handy/TV), **W** = reine Weiterleitung, **Dev** = Entwicklerseite. Navigation: **unten** = `HOUSEHOLD_PRIMARY`, **Mehr** = `moreNav`, **Start** = Zeile auf `/`, **aus Seite** = nur über einen Link in einer anderen Seite, **nein** = kein regulärer Einstieg.

#### 2.1 Heute und Zeit (15)

| Route | Was sie tut | Gen | Nav erreicht? | Dublette / Ziel |
| --- | --- | --- | --- | --- |
| `/` | Start „Zu Hause“: 3D-Haus, zwei Zeilen (Heute, Offen), TV-Knopf | neu | unten (Heute) | Hauptseite Heute; bleibt |
| `/tag` | „Dein Tag“ am Handy: Vorname, Wochenpunkte, Taler, Gerätedienst, heutige Aufgaben | neu | Start (Zeile) | tägliche Detailseite unter `/`; bleibt |
| `/heute` | Alte Heute-Bühne mit Erinnerungen, Punkten, Müll-Teaser, Schnellaufgabe | alt | aus Seite (`/bestaetigen`, `/meine`) | Dublette zu `/` und `/tag` → `/` |
| `/meine` | Alle eigenen Aufgaben, Abwesenheit, Übergaben, Bestätigungen | alt | aus Seite (`/heute`, `/tag`) | Unterseite Heute; bleibt |
| `/abend` | Ab 19:00 die heutigen offenen Aufgaben | alt | nein | wird Abschnitt auf `/` (ab 19 Uhr) → `/tag` |
| `/bestaetigen` | Bestätigungen anderer Personen | alt | aus Seite (`/heute`, `/meine`) | Unterseite Heute; bleibt |
| `/chronik` | Hauschronik am Handy, ruhige Liste | neu | aus Seite (`/verlauf`) | Unterpunkt Verlauf; bleibt |
| `/verlauf` | Verlauf als Zeitachse, alle Personen | alt | Mehr | Hauptseite Verlauf; bleibt |
| `/mein-verlauf` | Nur eigene Zeilen, neueste zuerst | neu | aus Seite (`QuickTaskPanel`) | Dublette zu `/verlauf` mit Filter „nur ich“ → `/verlauf` |
| `/rueckblick` | Wochenrückblick: Zahlen, ein Satz Fazit | alt | aus Seite (`/woche`) | Dublette zum Rückblick-Block auf `/woche` → `/woche` |
| `/woche` | Wochenplan, Essen, Müll, gemeinsame Last, Rückblick | alt | Mehr | Hauptseite Woche; bleibt |
| `/woche/zug` | Wochenzug-Ergebnis am Handy | neu | nein | Weiterleitung auf `/tv/zug` (bestehend) |
| `/sonntag` | Sonntagsritual in vier Schritten | neu | nur mittelbar | Dublette zum Abschluss auf `/woche` → `/woche` |
| `/tage` | Nächste fünf Tage, kein Archiv | neu | aus Seite | Unterpunkt Ausblick; bleibt |
| `/kalender` | Kalender-Abo mit geheimem Token | neu | Mehr (Freunde/Gäste) | bleibt; für Haushalt unter Einstellungen verlinken |

#### 2.2 Essen und Einkauf (13)

| Route | Was sie tut | Gen | Nav erreicht? | Dublette / Ziel |
| --- | --- | --- | --- | --- |
| `/essen` | Drei Karten: Wochenpack, Budget, Rückblick | neu | unten (Essen) | Hauptseite Essen; bleibt |
| `/essen/kisten` | Kistenregal, freie Plätze, Einstieg Kistenstaffel | neu | aus Seite (`/essen`) | Haupt-Unterseite Wochenpack; bleibt |
| `/essen/kisten/[box]` | Eine Kiste / ein Pack | neu | aus Seite | bleibt |
| `/essen/kisten/staffel` | Kistenstaffel am Handy: wählen, Chancen lesen, ziehen | neu | aus Seite (`/essen/kisten`) | bleibt |
| `/essen/sammlung` | Kochbuch: was kann ich jetzt kochen, Suche und Filter | neu | aus Seite (`/essen`) | bleibt |
| `/essen/budget` | Ausgegeben, gespart, Ausgabe eintragen | neu | aus Seite (`/essen`) | bleibt |
| `/essen/rueckblick` | Punkte, Taler-Gutschrift, Ausgaben, Gespartes | neu | aus Seite (`/essen`) | bleibt |
| `/essen/duell` | Koch-Duell am Handy | neu | aus Seite | bleibt |
| `/essen/einkauf` | Einkauf, alte Einbettung | alt | aus Seite | Dublette zu `/einkauf` → `/einkauf` |
| `/einkauf` | Einkaufsliste „Was fehlt?“ | neu | Mehr | Hauptseite Einkauf; bleibt (zusätzlich Karte auf `/essen`) |
| `/packs` | Alte Rezept-Kisten: vier Packs, sieben Karten, kein Einsatz | alt | Mehr (Freunde/Gäste) | Dublette zu `/essen/kisten` → `/essen/kisten` |
| `/packs/sammlung` | Alte Sammlung gezogener Gerichte | alt | aus Seite (`/packs`) | → `/essen/sammlung` |
| `/packs/tv` | Alte TV-Bühne für Packs | alt | aus Seite (`/packs`) | → `/tv/essen` |

#### 2.3 Haus, Mehr und Verwalten (14)

| Route | Was sie tut | Gen | Nav erreicht? | Dublette / Ziel |
| --- | --- | --- | --- | --- |
| `/haus` | Haus: Räume mit Zustand, Geräte, Einstieg 3D und „Dein Tag“ | neu | unten (Haus) | Hauptseite Haus; bleibt |
| `/haus/[area]` | Ein Raum mit offenen Aufgaben | neu | aus Seite (`/haus`) | bleibt |
| `/haus/3d` | 3D-Haus mit vier Ebenen (auch Start/TV) | neu | aus Seite (`/haus`, `/`) | bleibt; hier werden die Figuren getauscht |
| `/muell` | Müllplan: was muss wann raus | neu | Mehr | Hauptseite Müll; bleibt (zusätzlich Karte auf `/haus`) |
| `/figur` | Figureneditor, für Familie voll, für Gäste vier Schritte | neu | aus Seite (`/haus`, `/verwalten`) | bleibt |
| `/einstellungen` | Konto, Code, Figur, Benachrichtigungen, Sicherung | neu/alt | aus Seite (`/mehr`) | bleibt |
| `/personen` | Personen und Gastzugänge | alt | Mehr (nur Admin) | Unterpunkt Verwalten; bleibt |
| `/verwalten` | Alles Einrichten an einer Stelle (Admin) | neu | Mehr (Admin) | Hauptseite Verwalten; bleibt |
| `/verwaltung` | Einrichten für Familie; Admin wird auf `/verwalten` umgeleitet | alt | Mehr (Familie) | Dublette zu `/verwalten` → `/verwalten` |
| `/mehr` | Zwei Spalten: Wege, Installation, Abmelden | neu | nein (Band öffnet direkt) | Band und Seite auf eine Quelle `mehrLinks`; bleibt |
| `/gast-info` | Haus-Info für Gäste: fünf Stichpunkte | neu | aus Seite (`/mehr`, Nav Gäste) | bleibt |
| `/papierkorb` | Gelöschte Einträge wiederherstellen | alt | aus Seite (`/einstellungen`) | bleibt unter Einstellungen |
| `/zuruecksetzen` | Zurücksetzen von Daten/Demozustand | alt | nein | → `/einstellungen` (Sicherung/Abschnitt) |
| `/willkommen` | Erstprofil: Name, Gesicht, Farbe | alt | Weiterleitung von `/` | bleibt First-Run |

#### 2.4 TV und Fernbedienung (21)

| Route | Was sie tut | Gen | Nav erreicht? | Dublette / Ziel |
| --- | --- | --- | --- | --- |
| `/fernbedienung` | Fernbedienung am Handy; TV-Gerät wird auf `/tv` geleitet | neu | unten (TV) | Hauptseite TV am Handy; bleibt |
| `/tv` | Großer Bildschirm / Bühne | neu | TV-Gerät | Hauptseite TV-Bildschirm; bleibt |
| `/tv/buehne` | Bühnenrahmen mit Bereich, Inhalt, Hinweis | neu | TV/Remote | bleibt |
| `/tv/haus` | Haus mit Etagen groß am TV | neu | TV/Remote | bleibt |
| `/tv/uebersicht` | Aufgabe und Übersicht, höchstens N Aufgaben links | neu | TV/Remote | bleibt |
| `/tv/budget` | Essensbudget und Wochenrückblick am TV | neu | aus Seite (`/tv`) | bleibt |
| `/tv/chronik` | Hauschronik am TV | neu | aus Seite | bleibt |
| `/tv/erinnerung` | Ruhige TV-Erinnerung als eigene Route | neu | TV/Remote | bleibt |
| `/tv/familieparty` | FamilieParty am TV | neu | TV/Remote | bleibt |
| `/tv/kisten` | Kisten-Zug am TV | neu | TV/Remote | bleibt |
| `/tv/muell` | Müllkarte am TV | neu | TV/Remote | bleibt |
| `/tv/koppeln` | Handy als Fernbedienung koppeln | neu | aus Seite (`/tv`) | bleibt |
| `/tv/pack` | Alter Pack-Bildschirm | alt | nein | → `/tv/essen` |
| `/tv/rueckblick` | Wochenrückblick am TV | neu | aus Seite (`/rueckblick`) | bleibt |
| `/tv/sonntag` | Sonntagsritual am TV, vier Bereiche | neu | TV/Remote | bleibt |
| `/tv/spiele` | Spiele-Auswahl am TV | neu | TV/Remote | bleibt |
| `/tv/zug` | Wochenzug am TV | neu | TV/Remote | bleibt |
| `/tv/essen` | Kisten-Auswahl am TV | neu | TV/Remote | bleibt |
| `/tv/essen/[box]` | Ein Wochenpack am TV | neu | aus Seite | bleibt |
| `/tv/essen/duell` | Koch-Duell am TV | neu | aus Seite | bleibt |
| `/tv/essen/sammlung` | Gerichtesammlung am TV | neu | aus Seite | bleibt |

Die TV-Seiten sind keine eigenen Nutzerziele, sondern Spielstände und Bühnen derselben TV-Route. Sie bleiben technisch bestehen, werden aber nicht in der Navigation vermehrt. Ein späterer TV-Audit kann prüfen, welche Ableger die Fernbedienung wirklich braucht.

#### 2.5 Spiele, FamilieParty, Welt (20)

| Route | Was sie tut | Gen | Nav erreicht? | Dublette / Ziel |
| --- | --- | --- | --- | --- |
| `/bereich/spiele` | Spiele-Hub: fünf Spiele als Bühne | neu | unten (Spiele) | Hauptseite Spiele; bleibt |
| `/bereich/spiele/einzelspiel` | Bibliothek aller Minispiele ohne Lobby | neu | aus Seite (`/bereich/spiele`) | bleibt |
| `/bereich/spiele/einzelspiel/[game]` | Ein Minispiel sofort, Ergebnis und Rekord | neu | aus Seite | bleibt |
| `/familieparty` | Einstieg FamilieParty: Modus, Dauer, Spielerzahl | neu | aus Seite (`/bereich/spiele`) | bleibt |
| `/familieparty/brett` | Spiele als klare Kacheln | neu | aus Seite (`/familieparty`) | bleibt |
| `/familieparty/spiel` | Alter Einstieg in die Partie | neu | aus Seite | → `/familieparty/brett` |
| `/familieparty/spiel/sofort` | Sofortspiel ohne Partie | neu | aus Seite | bleibt |
| `/familieparty/spiel/sofort/[code]` | Sofortspiel mit Code | neu | aus Seite | bleibt |
| `/familieparty/spiel/tv` | Alte TV-Weiterleitung der Partie | neu | TV | → `/familieparty/brett` |
| `/spiele/beitreten` | Mit Code beitreten | neu | aus Seite (`/bereich/spiele`) | bleibt |
| `/spiele/[game]` | Alte Spiel-Detailseite | alt | nein | → `/bereich/spiele/einzelspiel/[game]` |
| `/spiele/[game]/[code]` | Handy-Controller einer Partie | neu | aus Seite (`/spiele/beitreten`) | bleibt |
| `/spiele/[game]/[code]/tv` | Öffentliche Anzeige einer Partie | neu | TV/Remote | bleibt |
| `/spiele/familieparty/[code]/zuschauer` | Zuschauen in FamilieParty | neu | aus Seite | bleibt |
| `/spiele/solo` | Memory als Solospiel | neu | aus Seite (`/bereich/spiele`) | bleibt |
| `/spiele/welt` | Bühne Blitzduell / Welt | neu | aus Seite | bleibt |
| `/spiele/welt/[code]` | Handy-Controller Blitzduell | neu | aus Seite | bleibt |
| `/spiele/welt/beitreten` | Raumcode für Welt eingeben | neu | aus Seite | bleibt |
| `/weltkarte` | Weltkarte als Diorama (TV/Handy) | neu | aus Seite | bleibt (Spiele) |
| `/wo-liegt-was` | Spiel „Wo liegt was?“ (TV/Handy) | neu | aus Seite (`/familieparty/brett`) | bleibt (Spiele) |

#### 2.6 Bestehende Weiterleitungen (11)

| Route | Ziel | Status |
| --- | --- | --- |
| `/bereich/charaktere` | `/figur` | bleibt Weiterleitung |
| `/bereich/einkauf` | `/einkauf` | bleibt Weiterleitung |
| `/bereich/einstellungen` | `/einstellungen` | bleibt Weiterleitung |
| `/bereich/haushalt` | `/woche` | bleibt Weiterleitung |
| `/bereich/muell` | `/muell` | bleibt Weiterleitung |
| `/bereich/verwaltung` | `/verwaltung` → künftig `/verwalten` | Ziel anpassen |
| `/haushalt` | `/haus` | bleibt Weiterleitung |
| `/pflegen` | `/verwaltung` → künftig `/verwalten` | Ziel anpassen |
| `/bereich/pflegen` | `/verwaltung` → künftig `/verwalten` | Ziel anpassen |
| `/woche/pack` | `/essen/kisten` | bleibt Weiterleitung |
| `/spiele` | `/bereich/spiele` | bleibt Weiterleitung |

#### 2.7 Entwicklerseiten (15, nicht Teil der Nutzer-App)

| Route | Zweck | Schutz in Produktion | Ziel |
| --- | --- | --- | --- |
| `/dev/artbibel` | Weiterleitung auf Styleguide | keine (nur W) | kann gelöscht werden |
| `/dev/styleguide` | Design-Bibel als Schaufenster | nur Admin | bleiben, intern |
| `/dev/heute` | Heute ohne Anmeldung | 404 | bleiben, intern |
| `/dev/einkauf` | Einkauf ohne Anmeldung | 404 | bleiben, intern |
| `/dev/muell` | Müll ohne Anmeldung | 404 | bleiben, intern |
| `/dev/spiele` | Spiele ohne Anmeldung | 404 | bleiben, intern |
| `/dev/verwaltung` | Einrichten ohne Anmeldung | 404 | bleiben, intern |
| `/dev/woche` | Woche ohne Anmeldung | 404 | bleiben, intern |
| `/dev/familieparty` | Echter Raum ohne Login | 404 (außer `FP_DEV_ROUTE=1`) | bleiben, intern |
| `/dev/schleuse-horkheim/pad` | Handysicht eines Raums | 404 | bleiben, intern |
| `/dev/marke` | Marken-Schaufenster | **ungeschützt** | absichern oder verschieben |
| `/dev/teller` | 60 Kategorien | **ungeschützt** | absichern oder verschieben |
| `/dev/teller/gerichte` | 12 Gerichte | **ungeschützt** | absichern oder verschieben |
| `/dev/teller/gleich` | gleiche Zeichnung | **ungeschützt** | absichern oder verschieben |
| `/dev/wochenpack` | Wochenpack-Ansicht | **ungeschützt** | absichern oder verschieben |

**Zählung:** 109 = 67 eigenständige Nutzerseiten + 27 Weiterleitungen (11 bestehen, 16 neu) + 15 Dev-Seiten. Vor dem Aufräumen gibt es 83 echte Inhaltsseiten (109 − 11 Weiterleitungen − 15 Dev); danach sind es 67. Das sind **42 von 109 Seiten weniger als eigene Seiten** (15 Dev + 27 Weiterleitungen) bzw. **16 Inhaltsseiten weniger** (83 → 67).

### 3. Zielbild: fünf Bereiche unten, „Mehr“ mit höchstens fünf Einträgen

Untere Leiste: **Heute · Essen · Haus · TV · Spiele**. Sie ist die einzige Hauptnavigation. „Mehr“ ist ein Band mit höchstens fünf Einträgen: **Woche, Verlauf, Einkauf, Müll, Verwalten** (für Nicht-Admins „Einrichten“). Alles Tägliche ist in einem Tipp erreichbar: Heute über die Heute-Zeile, Essen inklusive Einkauf über `/essen`, Haus inklusive Müll über `/haus`, TV über `/fernbedienung`, Spiele über `/bereich/spiele`.

| Bereich | Eine Hauptseite | Unterseiten (bleiben) | Fliegt weg / wird Weiterleitung |
| --- | --- | --- | --- |
| **Heute** | `/` (Start mit Haus, Tageslage, fünf Bereichszeilen) | `/tag` (Dein Tag), `/meine` (alle Aufgaben), `/woche`, `/verlauf` (mit `/chronik`), `/tage`, `/bestaetigen`, `/kalender` | `/heute` → `/`; `/sonntag` → `/woche`; `/rueckblick` → `/woche`; `/mein-verlauf` → `/verlauf`; `/abend` → `/tag` (Abschnitt ab 19 Uhr); `/woche/zug` → `/tv/zug` |
| **Essen** | `/essen` | `/essen/kisten` (+ `[box]`, `/staffel`), `/essen/sammlung`, `/essen/budget`, `/essen/rueckblick`, `/essen/duell`, `/einkauf` (Karte auf `/essen`, zusätzlich in Mehr) | `/essen/einkauf` → `/einkauf`; `/packs` → `/essen/kisten`; `/packs/sammlung` → `/essen/sammlung`; `/packs/tv` → `/tv/essen` |
| **Haus** | `/haus` | `/haus/[area]`, `/haus/3d`, `/muell` (Karte auf `/haus`, zusätzlich in Mehr), `/figur`, `/einstellungen`, `/personen` (Admin), `/gast-info`, `/willkommen` (Erststart), `/papierkorb` | `/verwaltung` → `/verwalten`; `/zuruecksetzen` → `/einstellungen`; alle alten `/bereich/*`, `/haushalt`, `/pflegen` bleiben Weiterleitungen |
| **TV** | `/fernbedienung` (Handy), `/tv` (Bildschirm) | alle TV-Bühnen und Spielstände (`/tv/haus`, `/tv/uebersicht`, `/tv/kisten`, `/tv/zug`, `/tv/essen…`, `/tv/familieparty`, `/tv/spiele`, `/tv/muell`, `/tv/chronik`, `/tv/budget`, `/tv/koppeln`, `/tv/sonntag`, `/tv/erinnerung`, `/tv/rueckblick`) | `/tv/pack` → `/tv/essen`; übrige TV-Ableger bleiben, werden aber nur über TV/Remote erreicht |
| **Spiele** | `/bereich/spiele` | `/bereich/spiele/einzelspiel` (+ `[game]`), `/familieparty`, `/familieparty/brett`, `/familieparty/spiel/sofort` (+ `[code]`), `/spiele/beitreten`, `/spiele/[game]/[code]` (+ `/tv`), `/spiele/solo`, `/spiele/welt` (+ `[code]`, `/beitreten`), `/spiele/familieparty/[code]/zuschauer`, `/weltkarte`, `/wo-liegt-was` | `/familieparty/spiel` → `/familieparty/brett`; `/familieparty/spiel/tv` → `/familieparty/brett`; `/spiele/[game]` → `/bereich/spiele/einzelspiel/[game]`; `/spiele` bleibt Weiterleitung auf `/bereich/spiele` |
| **Mehr** | Band (eine Quelle `mehrLinks`) + `/mehr` | `/einstellungen`, `/gast-info`, `/personen` (Admin) | Band und `/mehr` zeigen dieselben Ziele; keine doppelten Listen |

**Regeln:** Jede Weiterleitung ist eine dauerhafte `permanentRedirect`-Seite ohne eigene Oberfläche. Kein Datenbankfeld, keine Regel, keine Punkte und keine Rechte werden geändert. Alte Links aus Lesezeichen und vom TV müssen weiter funktionieren. Dev-Seiten werden nicht gelöscht, nur aus der Nutzerzählung genommen und in Produktion zuverlässig auf 404 gesetzt.

### 4. Erklärung auf der Startseite

Auf `/` steht unter dem Haus ein ruhiges Verzeichnis „Die fünf Bereiche“ mit genau fünf Zeilen. Jede Zeile ist ein Tipp auf den Bereich und trägt einen Satz, kein Handbuch:

| Bereich | Satz auf der Startseite | Ziel |
| --- | --- | --- |
| Heute | „Was heute dran ist und was warten muss.“ | `/tag` |
| Essen | „Was diese Woche gekocht wird, was es kostet und was übrig ist.“ | `/essen` |
| Haus | „Räume, Aufgaben und Müll – was im Haushalt ansteht.“ | `/haus` |
| TV | „Der große Bildschirm und die Fernbedienung in deiner Hand.“ | `/fernbedienung` |
| Spiele | „Zusammen spielen – FamilieParty, Sofortspiel und Weltkarte.“ | `/bereich/spiele` |

Regeln: fünf Zeilen, je eine Zeile Text, 13–14 px, Farbe `#9aa3ad`, Name in `#f2efe9`, Pfeil in `#c9a227`. Kein Fließtext, keine Aufklapp-Hilfe, keine Emojis, keine siebte Zeile. Die zweite Startzeile „Offen“ wird durch den Bereich „Haus“ ersetzt; „Alle Aufgaben“ bleibt als Aktion auf `/tag` und `/meine` erreichbar. Auf Desktop steht dieselbe Liste in der Rail.

### 5. Figuren: warum sie wie Strichelmännchen wirken und was ein echtes Modell braucht

**Befund im Code:** `components/haus3d/HausScene.tsx` zeichnet jede Figur in `FigurMesh` aus Grundformen: zwei Kapselbeine, zwei Kapselarme, einen Kapseloberkörper, eine Kugel als Kopf, Punktaugen und einen farbigen Gürtel. Es gibt keine Frisur, keine Kleidungsgeometrie, keine Nase, keinen Mund, keine Schuhe und nur eine Personalfarbe für den ganzen Körper. Das war Runde 45 als bewusste „Mii-artige“ Lösung gedacht. Die Bewegungsarbeit der Runden 51–55 (Kamera, Licht, Idle, Nicken) sitzt auf diesem einfachen Körper und kann daher nicht wie ein Charakter wirken.

**Vorhandene Assets:** `public/3d/char/` enthält 10 echte GLB-Dateien (zusammen ca. 1 MB): `base_male.glb`, `base_female.glb`, sechs Frisuren (`Hair_Buns`, `Hair_Buzzed`, `Hair_BuzzedFemale`, `Hair_Long`, `Hair_SimpleParted`, `Hair_Beard`) sowie `Eyebrows_Female.glb` und `Eyebrows_Regular.glb`. Laut `lib/characters/assets.ts` stammen sie aus dem **Universal-Base-Characters-Paket**; der Katalog ist die einzige Wahrheit für Pfad und Name. Sie haben ein Skelett und werden bereits in `components/avatar3d/AvatarScene.tsx` über `useGLTF` geladen, auf figurgerechte Größe normalisiert und in Haut und Kleidung geteilt (`splitBody`). Im 3D-Haus werden sie **nicht** verwendet.

**Was ein richtiges Charakter-Modell braucht:** eine modellierte Kopfform mit Gesicht (Augen, Brauen, Nase, Mund, Ohren), passende Frisuren und Bart als eigene Meshes, Kleidung als eigene Meshes (Oberteil, Hose, Schuhe) statt nur einer eingefärbten Körperhälfte, glaubwürdige Proportionen (Kopf zu Körper, Schultern, Hände, Füße), saubere Materialien mit Haut-, Stoff- und Haar-Rauigkeit, weiche Schatten und Kontakt am Boden, mindestens Idle-, Geh- und Nick-Animationen sowie LOD/geringe Polygonzahl für Handy und TV. Die vorhandenen Basiskörper sind ein solider Anfang für Proportionen und Skelett, aber **kein weltklasse Charaktermodell**: Gesichter und Kleidung sind nicht ausmodelliert, es gibt keine Texturen und keine eigene Kleidungsbibliothek.

**Optionen, ehrlich benannt:**

| Option | Was sie bringt | Aufwand | Herkunft/Lizenz |
| --- | --- | --- | --- |
| **A – Vorhandene GLB im Haus nutzen** | Figuren aus `base_male/female` + Frisur + Bart + Brauen, Haut/Kleidung wie im Editor einfärben, Schatten an, LOD prüfen; sofort sichtbarer Sprung weg vom Klötzchen | klein bis mittel (1–2 Runden) | bereits im Repo, Herkunft Universal Base Characters ist dokumentiert; Lizenztext im Repo ablegen |
| **B – Kleidung und Gesichter nachmodellieren** | Zusätzliche Meshes für Shirt, Hose, Schuhe, Mund/Nase und saubere Augen; gleiche Figuren in Editor, Haus und TV | mittel bis groß (3–5 Runden) | eigene Arbeit oder beauftragte Modellierung; keine KI-Bilder, keine fremden Pakete ohne schriftliche Herkunft |
| **C – Externes Profi-Modell/Charakterpaket** | Weltklasse-Figuren mit Animationen und Kleidung | groß, Kosten und Pflege | nur mit klarer Lizenz und Herkunftsnachweis im Repo; ohne Nachweis nicht verwenden |

**Empfehlung:** Zuerst Option A umsetzen (echte GLB im 3D-Haus, vorhandene Frisuren und Farben, Schatten, Kamera-Abstand prüfen), danach Option B für Kleidung/Gesichter. Ein echtes „weltklasse“ Modell fehlt im Repo; es wird nicht durch weitere Kapsel-Details ersetzt, sondern klar als fehlend benannt und nur mit sauberer Herkunft beschafft.

### 6. Rundenplan (je etwa 30 Minuten)

| Runde | Ziel | Inhalt | Fertig, wenn |
| --- | --- | --- | --- |
| **R57** | Heute/Zeit aufräumen | `/heute` → `/`, `/abend` → `/tag`, `/sonntag` → `/woche`, `/rueckblick` → `/woche`, `/mein-verlauf` → `/verlauf`; interne Links anpassen | tsc 0, Build 0, alte Links landen am Ziel |
| **R58** | Essen aufräumen | `/essen/einkauf` → `/einkauf`; `/packs` → `/essen/kisten`; `/packs/sammlung` → `/essen/sammlung`; `/packs/tv` → `/tv/essen`; Einkauf-Karte auf `/essen`; `FRIEND/GUEST_NAV` anpassen | tsc 0, Build 0, alte Links landen am Ziel |
| **R59** | Haus/Verwalten/Spiele aufräumen | `/verwaltung` → `/verwalten`; `/zuruecksetzen` → `/einstellungen`; `/familieparty/spiel` und `/familieparty/spiel/tv` → `/familieparty/brett`; `/spiele/[game]` → `/bereich/spiele/einzelspiel/[game]`; alte Bereichs-Weiterleitungen auf neue Ziele | tsc 0, Build 0, alte Links landen am Ziel |
| **R60** | Dev und TV trennen | `/dev/marke`, `/dev/teller*`, `/dev/wochenpack` in Produktion schützen oder aus `app/` verschieben; `/tv/pack` → `/tv/essen`; `/dev/artbibel` entfernen | Dev-Seiten in Produktion 404, Nutzerseiten unverändert |
| **R61** | Navigation und „Mehr“ | `nav.ts` und `mehr.ts` auf eine Quelle; „Mehr“ zeigt höchstens fünf Einträge (Woche, Verlauf, Einkauf, Müll, Verwalten/Einrichten); Band und `/mehr` identisch; aktive Zustände für `/tag` | Handy 390: alle fünf Bereiche in einem Tipp, Mehr max. 5 |
| **R62** | Startseite erklären | Unter dem Haus fünf Bereichszeilen mit je einem Satz; „Offen“ ersetzen; „Alle Aufgaben“ auf `/tag`; TV-Knopf ruhig weiterführen | 5 Zeilen, kein Handbuch, Desktop und Handy passen |
| **R63** | Figuren: Bestand prüfen und verdrahten | `useBodyModel`/`figureParts` und `AvatarScene` für das Haus nutzbar machen; LOD, Material, Schatten; noch keine neuen Assets | eine Testfigur aus GLB im 3D-Haus sichtbar, Handy-FPS im Rahmen |
| **R64** | Figuren: Haus umstellen | `FigurMesh` durch echte GLB-Körper mit Frisur, Bart, Brauen ersetzen; Haut/Kleidung wie im Editor; Reaktionen (Nicken, Kopfdrehen, Idle) auf das neue Skelett übertragen | alle Familienfiguren als Charaktere sichtbar, Reaktionen aus R55 funktionieren |
| **R65** | Figuren: Kleidung und Gesicht | Option B: Shirt, Hose, Schuhe, Mund/Nase als eigene Meshes; Farben aus der Palette; Herkunft/Lizenztext in `public/3d/char/` dokumentieren | Figur wirkt als Person, nicht als Kapsel; reduced motion still |
| **R66** | Feinschliff Start und Heute | Typografie, Abstände, Karten auf `/` und `/tag`; Bereichszeilen ruhig; Kontraste prüfen | Handy und TV ohne Überlauf, Checks grün |
| **R67** | Feinschliff Essen, Haus, Spiele | Kartenflächen, Linien, Zustände, leere Zustände; keine neuen Farben außer `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad` | dieselben Checks grün |
| **R68** | Abnahme | Seitenzählung (67 Inhalte, 27 Weiterleitungen, 15 Dev), Klickwege Handy/TV, Reduced Motion, Doku aktualisieren | Abnahmebericht mit ehrlichen Messwerten |

**Nicht in diesem Plan:** kein Code, kein Löschen, kein Deploy, keine Änderung an Pflichtfeldern, Regeln, Punkten, Rechten oder Dateninhalten. R56 bleibt gestoppt; die uncommitteten R56-Dateien werden nicht mitcommittet.

**Runden gesamt: 12 (R57–R68).**

## Runde 57 – umgesetzt (Struktur aufräumen, Schritt 1 von 4)

Abweichung vom Zielbild, weil der Auftrag die Ziele vorgibt: `/abend` → `/`, `/rueckblick` → `/verlauf`, `/packs/tv` → `/tv/pack`, `/familieparty/spiel` → `/familieparty`, `/familieparty/spiel/tv` → `/tv/familieparty`, `/dev/artbibel` → `/dev/styleguide`. Die Weiterleitungen stehen als `redirect()` in der Seitendatei und als `redirects()` in `next.config.ts` (echte HTTP 307; `redirect()` allein liefert in Next 15.5 im Streaming nur 200 mit Meta-Refresh).

| Route | alt | neu | Links umgebogen | Seite entfernt / ersetzt |
| --- | --- | --- | --- | --- |
| `/heute` | Tagesübersicht | `/` | ja – Start, Navigation, Push, Quick-Aktionen, Tests | Inhalt entfernt, Redirect-Seite; QuickTaskPanel auf `/` verschoben |
| `/abend` | Abendansicht | `/` | ja – Navigation, Start, Push | Inhalt entfernt, Redirect-Seite |
| `/sonntag` | Sonntagsbudget | `/woche` | ja – Wochenseite, Start, Navigation | Inhalt entfernt, Redirect-Seite |
| `/rueckblick` | Rückblick | `/verlauf` | ja – Navigation, TV/Start-Karten | Inhalt entfernt, Redirect-Seite |
| `/mein-verlauf` | persönlicher Verlauf | `/verlauf` | ja – AppNav, Meine-Seite | Inhalt entfernt, Redirect-Seite |
| `/essen/einkauf` | Einkauf im Essenbereich | `/einkauf` | ja – Essen, Kisten-API, PackLibrary | Inhalt entfernt, Redirect-Seite |
| `/packs` | Pack-Start | `/essen/kisten` | ja – Essen, Wochenpack-Aktionen, Navigation | Inhalt entfernt, Redirect-Seite |
| `/packs/sammlung` | Pack-Sammlung | `/essen/sammlung` | ja – PackLibrary, Essen | Inhalt entfernt, Redirect-Seite |
| `/packs/tv` | Pack-TV | `/tv/pack` | ja – PackLibrary, Aktionen | Inhalt entfernt, Redirect-Seite |
| `/verwaltung` | Verwaltung | `/verwalten` | ja – Admin-Bühne, Bereichsweiterleitung, Navigation | Inhalt entfernt, Redirect-Seite |
| `/zuruecksetzen` | Zurücksetzen | `/einstellungen` | ja – Einstellungen, Reset-Aktionen, Navigation | Inhalt entfernt, Redirect-Seite |
| `/familieparty/spiel` | Spielstart | `/familieparty` | ja – Solo-Link/Test, FamilyCodesPanel, Navigation | Inhalt entfernt, Redirect-Seite |
| `/familieparty/spiel/tv` | TV-Spielstand | `/tv/familieparty` | ja – Gate-Href, TV-Familieparty | Inhalt entfernt, Redirect-Seite mit Query (`code`, `debug`) |
| `/dev/artbibel` | Artbibel | `/dev/styleguide` | ja – Dev-Unterseiten | Inhalt entfernt, Redirect-Seite |

Außerdem: 5 Dev-Seiten (`/dev/marke`, `/dev/teller`, `/dev/teller/gerichte`, `/dev/teller/gleich`, `/dev/wochenpack`) mit `requireAdminPage()` abgesichert; `/tv/familieparty` zeigt bei `?code=` die Live-Bühne, sonst das Gate.

**Messwerte R57:** `npx tsc --noEmit` Exit 0; `npx next build` Exit 0; `scripts/runde-57-check.mjs` Exit 0 (14/14 Weiterleitungen 307 mit Ziel 200, 5/5 Dev-Seiten ohne Login blockiert und als Admin 200, 190 feste + 16 dynamische Links geprüft, 0 tote Links); 6 gezielte Vitest-Dateien (54 Tests) Exit 0.

**Alte Checks (R43–R55):** grün: R44 (auf Admin-Zugriff für `/dev/marke` angepasst), R45, R46 (alter `/familieparty/spiel`-Fall entfernt), R47, R51, R52. Rot: R43 (Test selektiert entfernte `/packs/sammlung`-Oberfläche), R48 (Cut auf `/tag`, Kontrast auf `/essen/sammlung`, keine offene Aufgabe auf `/tag`), R49 (Fall 1: `hostTwo=false disabled=true`), R50 (Cut auf `/tag`, Kontrast auf `/essen/sammlung`), R53/R54 (FPS-Abweichung), R55 (`tv-ready`: Debug-Figuren auf `/tv/buehne` nicht gefunden). R56 bleibt gestoppt; die R56-Dateien sind nicht in diesem Commit.
