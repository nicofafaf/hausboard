# Runde 16 – Welle E: Essen, Spiele, Mehr

Basis: `freebuff/stand-2026-12-22` @ `0b26766` (Welle D). Nichts deployen.

## Auftrag

- **Essen** (`/essen`): drei klare Karten – Wochenpack, Budget, Rückblick. Je eine
  Zustandszeile und genau eine Aktion. Keine langen Listen, kein Pager.
- **Packs**: Mindestgröße Handy 44 px, TV 56 px Höhe; kein abgeschnittener Text.
- **Spiele** (`/familieparty/brett`): klare Kacheln (FamilieParty), je Name,
  Zustand und eine Aktion. Bisher leitete die Seite auf `/familieparty` um.
- **Mehr** (`/mehr`): zwei ruhige Spalten statt langer Liste.
- Weitere Prüfseiten: `/essen/budget`, `/essen/rueckblick`,
  `/essen/kisten/staffel`, `/verwalten`, `/einstellungen`, `/packs`.
- Harte Regeln: nur #0b0d10, #c9a227, #f2efe9, #9aa3ad; kein Neon, Glas, Emoji,
  Konfetti; TV-Text >= 28 px, Handy >= 16 px; Ziele >= 44 px; kein Dokument-
  Scrollen auf TV-Flächen; Fokusring 3 px Messing; `app/tv/layout.tsx` nicht
  anfassen.

## Baseline (Playwright, Nico, 23.12.2026, Stand 0b26766)

| Seite | Problem |
|---|---|
| `/essen` | 3 Wischseiten, 16 px am TV, 1498/1080 bzw. 1460/720 hoch; Kisten/Duell/Listen |
| `/essen/budget` | 1879/1080 hoch, 18 px am TV |
| `/essen/rueckblick` | 1266/1080 hoch, 18 px am TV |
| `/essen/kisten/staffel` | 1175/1080 hoch, 14 px (ChestArt), Kistenleiste 1069/366 abgeschnitten |
| `/packs` | Packkarten 9,9–12 px, 2,1 Karten sichtbar, Leiste 752/366 abgeschnitten |
| `/familieparty/brett` | leitet auf lange `/familieparty`-Seite um (2282 px hoch) |
| `/mehr` | eine lange Liste, 1280: 791/562 innen scrollend, 15 px Hinweis |
| `/verwalten` | Tabs 15 px, Seite sonst ok |
| `/einstellungen` | 11582 px innen, 16–24 px, viele Ziele < 44 px |

## Plan

1. Reine Logik + Tests: `lib/essen/cards.ts` (Zustandszeilen), `lib/familieparty/brettTiles.ts`
   (Kacheln inkl. laufender Runde).
2. `/essen` auf drei Karten umbauen (Daten: `loadShelf`, `loadMealBudgetCard`,
   `loadTalerWeek`), Pager/WeekBand/Regal/Duell entfernen.
3. `/familieparty/brett` als Kachelseite neu bauen (DetailPage, 4 Kacheln,
   Übungsrunde als Form-Aktion).
4. `/mehr` als zwei Spalten neu bauen.
5. Packs-CSS: 2×2-Raster am Handy, 4 Spalten am TV, Text >= 16/28 px, Karten
   mindestens 44/56 px hoch, kein Überlauf. Packgröße am Handy 220 px, TV 380 px.
6. Essen-Unterseiten + Kistenstaffel: TV-Typografie 28 px, kompakte 2-Spalten-
   Layouts, Kistenchips umbrechen, kein Dokument-Scrollen am TV.
7. Verwalten/Einstellungen: 16 px Handy, 28 px TV, Ziele >= 44/56 px,
   Einstellungen zweispaltig, Foodchips-Ziele >= 44 px.
8. Messskript, Screenshots bei 390×844 / 1280×720 / 1920×1080, Fokus- und
   Clip-Prüfung, Playwright-Szenario Budgetausgabe + Selina, Emoji-Scan.
9. Abschluss: `tsc`, Build, `npm test`, Commit + Push auf
   `freebuff/stand-2026-12-22`.

## Abnahme

- Alle sieben genannten Seiten: TV-Text >= 28 px, Handy >= 16 px, Ziel >= 44 px,
  Fokusring 3 px Messing, kein abgeschnittener Text; TV-Flächen ohne Scrollen
  (Einstellungen als lange Form ausgenommen, innen scrollend).
- Packs: alle vier Karten sichtbar, kein Text abgeschnitten.
- Szenario: Nico trägt 12,50 € aus, Selina sieht den Betrag auf `/essen` und im
  Rückblick.

## Ergebnis

Gebaut:

- `/essen`: drei Karten Wochenpack, Budget, Rückblick; je eine Zustandszeile und
  eine Aktion; dezente Fußlinks Kistenstaffel, Packs, Sammlung. Kein Pager, kein
  Tagesband, kein Regal, kein Duell.
- `/familieparty/brett`: eigene Kachelseite mit vier Kacheln (Partie, Übungsrunde,
  Sofortspiel, Wo liegt was?), je Name, Zustand, eine Aktion; 2×2 auf allen Größen.
- `/mehr`: zwei Spalten, links Wege, rechts Installation und Abmelden.
- `/packs`: 2×2 am Handy (220-px-Folie), 4 Spalten am TV (340-px-Folie); Karten
  mindestens 44/56 px hoch, SVG-Text auf 28 Einheiten (Handy 20,5 px, TV 31,7 px).
  Die doppelte feste „Sammlung“-Leiste ist entfernt, „Sammlung“ steht im Kopf.
- Budget, Rückblick, Kistenstaffel: TV-Fassung mit 28 px, kompakten Rastern,
  Kistenchips als Grid (Nummer über Name), dekorative SVG-Buchstaben aus.
- Verwalten: 16 px Handy-Tabs, 28 px/56 px am TV.
- Einstellungen: zweispaltig am Desktop, 28 px am TV, Checkboxen 44×44 px,
  Foodchips und Formularfelder >= 44 px; lange Form scrollt innen.
- Gemeinsame TV-Regel in `app/(shell)/shell.css` für Brand, zurück und BottomNav.
- `app/tv/layout.tsx` unverändert.

Messung (Details in `screenshots/design-e/messwerte.md`):

- Kleinster Text: 390×844 überall >= 16 px, 1280/1920 überall 28 px.
- Kleinstes Ziel: >= 44 px Höhe überall; am TV >= 56 px außer Schieberegler
  (44 px) und Checkbox (44×44 px) in Einstellungen.
- Dokument-Scrollen bei 1920×1080: nein auf allen neun geprüften Seiten.
  Ausnahmen: `/essen/budget` und `/essen/rueckblick` scrollen bei 1280×720
  (985 bzw. 787 px); `/einstellungen` scrollt innen (langes Formular); `/packs`
  scrollt 390/1280 innen, 1920 nicht.
- Fokussierbar: 8 bis 24 je Seite (Einstellungen 24 im Bild, 190 in der
  Fokusreihenfolge). Schritte zur Hauptaktion: meist 2, Budget 6, Packs 7,
  Kistenstaffel 10; Einstellungen 182–184 bis „Einrichten“ (offener Punkt).
- Emoji-Scan: 0 Treffer. `tsc`, Build, Tests grün.

Szenario: Nico trägt auf `/essen/budget` 12,50 € „Wocheneinkauf“ ein; Selina
sieht danach auf `/essen` „Budget 12,50 € ausgegeben · Budget offen“ und im
Rückblick „Ausgegeben: 12,50 €“ (`ok=true`). Der Zweck erscheint im Rückblick
nicht, dort stehen nur Summen.

Offene Stellen:

- Kein echtes TV-Gerät, nur Chromium/Playwright.
- Budget/Rückblick brauchen bei 1280×720 Dokument-Scroll; bei 1920 nicht.
- Einstellungen: langes Formular, „Einrichten“ erst nach 182–184 Tab-Schritten.
- `/packs`-SVG meldet einen `scrollWidth`-Überlauf, sichtbar ist nichts
  abgeschnitten; 390/1280 scrollt der Pack-Inhalt innen.
- `getViewer`/Test-DB: Szenario nutzt die Test-DB mit Nico und Selina.
