# HausBoard Design-Bibel

Stand: Runde 21 (Wellen N + O), 23. Dezember 2026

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
Tokens und Bausteinen umschlossen.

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
   mindestens 44 × 44 px, am TV 56 × 56 px.
7. **Bewegung.** Fünf Dauern: Fokus 120 ms, Drücken 90 ms, Karte 240 ms,
   Bereich 380 ms, Zahl 500 ms. Zwei Kurven: Standard und Auslauf. Keine
   Sprünge; bei `prefers-reduced-motion: reduce` steht alles still.
8. **Ein Baustein, ein Aussehen.** Karte, Aufgabenzeile, Personen-Chip,
   Knöpfe, Zahlenanzeige, Leiste, Fokusring, Dialog, Fortschritt, Symbolknopf
   und die vier Zustände kommen aus `components/ui/hb/`. Seiten dürfen sie
   nicht einzeln nachbauen oder überschreiben.
9. **Symbole.** Eigene Linienzeichnungen im 24er-Raster, 2 px Strich, runde
   Enden, `currentColor`. Keine Emojis, keine fremden Bilder, keine KI-Bilder.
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
| Bewegung | `designTokens.motion` | `--ds-dur-*`, `--ds-ease-*` | 120 / 90 / 240 / 380 / 500 ms, 2 Kurven |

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
| `Karte` | `.hb-card` | Ruhige Fläche für Inhalt, Lichtkante, Schatten | Styleguide, `/personen`, `/mehr` |
| `Aufgabenzeile` | `.hb-taskrow` | Titel, Nebenzeile, Status, Punkte, Aktion | Styleguide |
| `PersonenChip` | `.hb-person` | Bild oder Buchstabe, Name, Rolle, inaktiv | Styleguide, `/personen` |
| `PrimaerKnopf` | `.hb-btn.hb-btn--primary` | Die eine klare Aktion (Button oder Link) | Styleguide, `/personen`, Dialog |
| `SekundaerKnopf` | `.hb-btn.hb-btn--secondary` | Ruhige zweite Aktion | Styleguide, `/personen`, `/mehr`, Zustände |
| `Zahlenanzeige` | `.hb-number` | Zahl mit Label/Einheit, 500-ms-Einzug | Styleguide |
| `Leiste` | `.hb-bar` | Segment-Leiste für Reiter, Filter, Bereiche | Styleguide |
| `Fokusring` | `.hb-focusring` | Sichtbarer Messing-Ring für Tastatur/Fernbedienung | Styleguide |
| `Dialog` | `.hb-dialog` | Rückfrage oder Bestätigung, inline oder Overlay | Styleguide |
| `Fortschritt` | `.hb-progress` | Balken mit Wert und Label, Farbe nie allein | Styleguide |
| `Symbolknopf` | `.hb-iconbtn` | Quadratisches Ziel mit Symbol und lesbarem Namen | Styleguide, Dialog |
| `Laden` | `.hb-state.hb-state--loading` | Spinner plus Statuszeile | Styleguide |
| `Leer` | `.hb-state.hb-state--empty` | Sagt, was fehlt, mit Aktion | Styleguide, `/personen` |
| `Fehler` | `.hb-state.hb-state--error` | Ursache und Rückweg, `role="alert"` | Styleguide, `/personen` |
| `Erfolg` | `.hb-state.hb-state--success` | Kurze Bestätigung mit Haken | Styleguide, `/personen` |

Zusätzlich: `Symbol` (`components/ui/hb/Symbol.tsx`) liefert die 20
Linien-Symbole; `SYMBOL_NAMES` ist die Quelle für die Symbolliste.

## Symbolliste

`Symbol name="…"`, alle 24er-Raster, 2 px Strich, runde Enden:

| Name | Bedeutung |
| --- | --- |
| `plus` | Hinzufügen |
| `check` | Erledigt / Erfolg |
| `close` | Schließen / Abbrechen |
| `chevron-left` | Zurück |
| `chevron-right` | Weiter |
| `clock` | Zeit / offen |
| `trash` | Löschen |
| `edit` | Bearbeiten |
| `home` | Heute / Zuhause |
| `list` | Liste / Mehr |
| `play` | Start / Abspielen |
| `pause` | Anhalten / Pause bei Berührung |
| `warn` | Warnung / Fehler |
| `info` | Hinweis / Leer |
| `user` | Person |
| `settings` | Einstellungen |
| `refresh` | Neu versuchen / Aktualisieren |
| `calendar` | Kalender / Woche |
| `search` | Suchen |
| `star` | Belohnung / Favorit |

## Bewegungsliste

| Name | Dauer | Kurve | Wofür |
| --- | --- | --- | --- |
| Fokus | 120 ms | Standard `cubic-bezier(0.4, 0, 0.2, 1)` | Fokusring, Hover, Farbwechsel |
| Drücken | 90 ms | Standard | Knopf gibt beim Tippen minimal nach |
| Karte | 240 ms | Auslauf `cubic-bezier(0.22, 1, 0.36, 1)` | Karte, Balken, Fortschritt |
| Bereich | 380 ms | Auslauf | Bühnenwechsel, Seiten- und Bereichseinblendung (Runde 20) |
| Zahl | 500 ms | Auslauf | Zahlenanzeige zählt ruhig ein |

`prefers-reduced-motion: reduce` schaltet Animationen und Übergänge ab; die
Pause bei Berührung auf der TV-Bühne bleibt erhalten.

## Seitenstand (Runde 21)

**Auf die Bibliothek umgestellt**

- `/dev/styleguide` (`app/(shell)/dev/styleguide/page.tsx`) – nur Admin,
  Schaufenster aller Tokens, Komponenten, Zustände, Symbole und Bewegungen.
- `/personen` (`app/(shell)/personen/page.tsx`) – `Karte`, `PersonenChip`,
  `PrimaerKnopf`, `SekundaerKnopf`, `Leer`, `Erfolg`, `Fehler`; die
  Detailformulare pro Person sind noch alte Einzellösungen.
- `/mehr` (`app/(shell)/mehr/page.tsx`) – `Karte`, `SekundaerKnopf`; die
  Wegeliste ist noch altes Markup.

**Teilweise umgestellt**

- `/fernbedienung` (`components/tv/TvRemote.tsx`) nutzt die alten
  `hb-btn`/`hb-card`/`hb-chip`-Klassen; sie zeigen jetzt auf die neuen
  Bausteinwerte, sind aber noch kein React-Baustein.

**Noch alte Einzel-Lösungen** (eigene CSS-Klassen, nicht auf `components/ui/hb`)

- Konsole `(shell)`: `/heute`, `/woche`, `/woche/pack`, `/woche/zug`,
  `/verlauf`, `/mein-verlauf`, `/einkauf`, `/muell`, `/kalender`, `/tage`,
  `/haushalt`, `/haus`, `/haus/[area]`, `/bereich/*`, `/figur`, `/meine`,
  `/personen` (Formulare), `/einstellungen`, `/verwaltung`, `/verwalten`,
  `/bestaetigen`, `/rueckblick`, `/papierkorb`, `/gast-info`, `/zuruecksetzen`,
  `/mehr` (Wegeliste).
- TV: alle Flächen unter `/tv/*` (`/tv`, `/tv/buehne` mit Haushalt, Haus 3D,
  Spiele, Essen, `/tv/haus`, `/tv/muell`, `/tv/essen`, `/tv/zug`, `/tv/kisten`,
  `/tv/chronik`, `/tv/budget`, `/tv/sonntag`, `/tv/koppeln`, `/tv/uebersicht`,
  `/tv/pack`, `/tv/rueckblick`, `/tv/erinnerung`, `/tv/familieparty`,
  `/tv/essen/*`). Sie behalten bewusst den gemeinsamen `.tvframe`-Rahmen und
  ihre eigene, in Runde 20 gemessene CSS-Schicht.
- Spiele und Welt: `/spiele`, `/spiele/[game]`, `/spiele/[game]/[code]`,
  `/spiele/[game]/[code]/tv`, `/spiele/beitreten`, `/spiele/solo`,
  `/spiele/welt`, `/spiele/welt/[code]`, `/spiele/welt/beitreten`,
  `/spiele/familieparty/[code]/zuschauer`, `/familieparty`,
  `/familieparty/spiel`, `/familieparty/spiel/sofort`, `/familieparty/spiel/tv`,
  `/weltkarte`, `/wo-liegt-was`.
- Weitere: `/essen`, `/essen/budget`, `/essen/duell`, `/essen/einkauf`,
  `/essen/kisten`, `/essen/kisten/[box]`, `/essen/kisten/staffel`,
  `/essen/rueckblick`, `/essen/sammlung`, `/haus/3d`, `/chronik`, `/sonntag`,
  `/packs`, `/packs/sammlung`, `/packs/tv`, `/tag`, `/abend`, `/pflegen`,
  `/bereich/pflegen`, `/fernbedienung` (Altmarkup), `/dev/*` (außer
  `/dev/styleguide`), `/dev/familieparty`, `/dev/teller/*`, `/dev/wochenpack`,
  `/dev/schleuse-horkheim/pad` und die Startseite `/`.
- Große alte Bausteine: `components/TaskCard.tsx`, `components/shell/Stage.tsx`,
  `components/shell/DetailPage.tsx`, `components/ui/ScoreStrip.tsx`,
  `components/week/*`, `components/waste/*`, `components/familieparty/*`.

Die Umstellung dieser Flächen ist die nächste Etappe: zuerst die Konsole
(`/heute`, `/meine`, `/einkauf`, `/muell`, `/woche`), danach die TV-Bühnen
gemeinsam mit dem Runde-20-Rahmen, zuletzt Spiele und Welt.
