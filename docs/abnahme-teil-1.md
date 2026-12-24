# Abnahme Teil 1 – Design-Ausbau Wellen N–U (Runde 25/26)

- **Datum:** 23.12.2026
- **Gegenstand:** Design-Ausbau Teil 1, Wellen N–U (Artifact `01a2a22c-12c9-7419-9df8-4f29c75c1f89`)
- **Code-Stand:** `c4dc1b3` (Runde 24) + Runde 25 + Runde 26 auf Branch `freebuff/stand-2026-12-22` (Runde 26 baut auf `ac3e6b8` auf)
- **Prüfumgebung:** Produktions-Build (`.next/standalone`) auf `http://127.0.0.1:3012`, Chromium 1255 per Playwright, Handy 390 × 844, TV 1280 × 720 (TV-Checks zusätzlich 1920 × 1080), QA-Datenbestand. **Kein echtes Handy, kein echter Fernseher.**
- **Belege:** Runde 25: `tmp/r25-abnahme.log`, `tmp/r25-after.log`, `tmp/r25-pair.log`, `screenshots/abnahme-1/` · Runde 26: `tmp/r26-abnahme.log`, `tmp/r26-screens.log`, `tmp/r26-leer.log`, `tmp/r26-sammlung-check.mjs`, `screenshots/abnahme-2/

## Urteil (Stand Runde 26)

**Im Code fertig; offen ist nur die Prüfung an echten Geräten.**

Runde 26 hat die drei im Code lösbaren Befunde aus Runde 25 behoben und neu belegt:

1. **TV-Sammlung (`/tv/essen/sammlung`):** 4×2-Raster mit 8 Karten je Seite, 343 Seiten für 2742 Gerichte, Name vollständig bei 28 px, Stufe und Zeit darunter, Blättern über `?seite=` und ↑↓/PageUp/PageDown, kein Abschneiden, kein Scrollen.
2. **Verborgene Dialog- und Spielschirme:** rohe kleine Schriftwerte in `packs.css`, `dishsheet.css`, `quickTask.css`, `world-diorama.css` und `familieparty*` sind durch Tokens ersetzt; die Schirme wurden mit Playwright geöffnet und gemessen.
3. **Abdeckung und Leerzustände:** `tv-welle-i-check.mjs` prüft alle 19 Bühnen (21 Fälle inkl. 5 neuer Bühnenfälle, × 2 Auflösungen = 42 Fälle). Die fünf Leerzustände sind über die isolierte QA-Datenbank `hausboard_leer` erreichbar und im Browser belegt.

**Offen bleibt nur die Prüfung an echten Geräten** (echter TV aus 3 m, echtes Handy mit Notch/Safe-Area, echtes Funk-Offline); siehe Prüfliste unten.

## Stand je Welle N–U (je ein Satz)

- **Welle N – Design-Tokens:** Farben, Schrift, Abstände, Radien, Schatten/Licht und Bewegung liegen als eine Quelle in `app/design/tokens.ts` mit generiertem `app/design/tokens.css`; die Werte sind in Runde 25 unverändert.
- **Welle O – Komponenten-Bibliothek und Styleguide:** Die hb-Bausteine (`components/ui/hb/`) und die lebende Übersicht `/dev/styleguide` (ohne zweite Styleguide-Seite) sind vorhanden und werden von allen 61 Handy-Routen und 19 TV-Routen genutzt.
- **Welle P – Symbolfamilie:** 40 eigene Symbole in drei Varianten ersetzen Fremd-Icons und Emojis; der Emoji-Scan über `app/`, `components/`, `lib/` ergibt 0 Treffer.
- **Welle Q – Bewegung:** Karte, Dialog, Bereich, Bühne, Zahl und Erfolg laufen über die Tokens (120/90/240/380/500 ms); in Runde 25 wurde die Kartenanimation auf `animation-fill-mode: backwards` korrigiert, damit sie keinen dauerhaften Transform als Bezugsrahmen für `position: fixed` hinterlässt.
- **Welle R – Handy-Flächen auf hb:** Alle 61 Handy-Routen sind auf hb-Bausteine, Raster und 48-px-Ziele umgestellt; in Runde 25 wurden letzte alte Klassen (`.btn`/`.empty` im Memory, `.panel` auf `/muell`) und Layoutfehler (u. a. `/tag`, `/essen/duell`, `/essen/sammlung`) behoben.
- **Welle S – TV-Flächen auf hb:** Alle 19 TV-Routen nutzen `tvframe`, hb-Bausteine, 28-px-Text und 56-px-Ziele; in Runde 25 wurden abgeschnittene Senken bei der Sammlung, die falsche Seitenanzeige („Seite 1“ ohne Blättern) und gekürzte Wortteile in `/tv/essen/alltag` korrigiert.
- **Welle T – Feinzustände, Spiele, Assets, Textumbruch:** Laden/Leer/Fehler/Erfolg sind je Seite über den Zustandswechsler und echte Pfade abgedeckt; neu behoben sind fehlende nächste Schritte in Leerzuständen, falsche Fehlertexte bei der Kopplung und ein globaler Netz-weg-Zustand, während die TV-Sammlung weiterhin lange Namen kürzt.
- **Welle U – Abnahme:** Diese Runde baut nichts Neues, sondern prüft, behebt die im Code lösbaren Befunde und hält Messwerte, offene Punkte, Seitenlisten und die Geräteprüfliste fest.

## Messwerte (mit Quelle)

Alle Läufe vom 23.12.2026, Protokoll in `tmp/r25-abnahme.log` (Zeitstempel je Lauf).

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/design-t-check.mjs` | **bestanden:** Handy 61/61 Seiten OK · 244/244 Zustände · TV 19/19 Bühnen OK · 76/76 Zustände · Fehler 0 (Exit 0) | `tmp/r25-abnahme.log` |
| `scripts/design-rs-check.mjs` | **bestanden:** Handy 61/61 OK · TV 19/19 OK · Fehler 0 (Exit 0). *Hinweis:* Zwei Läufe direkt nach dem Komplettlauf maßen 47,3 px statt 48 px, weil die 240-ms-Kartenanimation bei 450 ms Wartezeit unter Last noch lief (48 × 0,985); die Wartezeit in `scripts/design-rs-check.mjs` wurde auf 800 ms erhöht, danach 61/61 OK. Die Fehlläufe stehen unverändert im Protokoll. | `tmp/r25-abnahme.log`, `tmp/r25-design-rs.log` |
| `scripts/design-pq-check.mjs` | **bestanden:** Konsolenseiten 56/56 OK · TV-Flächen 19/19 OK · 40 Symbole/120 SVGs OK · Bewegung/TV-Wechsel OK (Exit 0); `/tv/essen/sammlung` meldet 8 abgeschnittene Textboxen als Hinweis (siehe offener Punkt 1) | `tmp/r25-abnahme.log` |
| `scripts/tv-welle-i-check.mjs` | **bestanden:** `DONE abnahme cases 32 errors 0 failures 0` (Exit 0); 16 Bühnen × 2 Auflösungen, Touch-Pause und Reduced-Motion OK; Hinweis `lowContrast kkv__draw` = Fehlalarm Verlauf (Text auf Verlaufshintergrund) | `tmp/r25-abnahme.log`, `tmp/r25-tv-welle-i.json` |
| `npm run assets:check` | **bestanden:** 28 volle Assets + 28 LOD, Maße und Dreiecke OK (Exit 0) | `tmp/r25-abnahme.log` |
| `npx tsc --noEmit` | **bestanden:** Exit 0, keine Fehler | `tmp/r25-abnahme.log` |
| `npm run build` | **bestanden:** Exit 0, Build 6 (Log `tmp/r25-build-6.log`); nach Build 6 keine Quelländerung außer dem Wartezeit-Fix im Prüfskript | `tmp/r25-build-6.log` |
| `npm test` | **bestanden:** 249 Testdateien, 1728 Tests, alle grün (Exit 0) | `tmp/r25-abnahme.log` |

### Eigene Abnahmemessungen (Playwright, 390 × 844 / 1280 × 720)

Quelle: `tmp/r25-after.log`, `tmp/r25-pair.log`, `tmp/r25-gate-after.log`; Bilder in `screenshots/abnahme-1/`.

- **`/tag`:** `.tagdone` liegt bei `y=738…828` (vorher `y=453…543` mitten in der Karte), `Alle 16 Aufgaben zeigen` bei `y=592…640`, Überlappung **nein**; Aufgabenzeilen ohne Abschneiden (`scrollHeight=clientHeight=103/94/94`), doppelte Nebenangabe entfernt.
- **`/essen/duell`:** kein `.pageaction` mehr; `Duell starten` `y=717…765`, BottomNav ab `y=772` → **keine Überlappung** (vorher lag der feste Knopf „Essen“ bei `y=716…764` über `Duell starten` `y=729…777`).
- **`/essen/sammlung`:** Titel `Was kann ich kochen?` `scrollWidth=clientWidth=362`, Höhe `27/27`, kein Ellipsis (vorher `Was kann i…`).
- **`/essen/kisten/alltag`:** Gerichtname `Spaghettieis-Dessert im Glas` vollständig, `scrollHeight=clientHeight=65`, `line-height 1.12` (vorher `Spaghettieis-Dess… im Glas`, `60/57`).
- **`/tv/essen/alltag`:** Kartenname und Überschrift beide `Spaghettieis-Dessert im Glas`; Überschrift `100/100`, Karte `141/142` (Rundung), `cardOverflow=0`; vorher `Spaghettieis-Dess… im Glas`.
- **`/tv/essen/sammlung`:** Stufen-Beschriftung `overflow: visible`, Zeitwerte ohne Abschneiden (`clippedLabels=[]`); Seite `1 / 131 · 21 Gerichte`; `ArrowDown` → `?seite=2`, Fuß `Seite 2 / 131`; `ArrowLeft` → `?stufe=gold`, Fuß `Seite 1 / 2`.
- **Netz weg (Handy):** Overlay `.offline-gate` mit Titel `Keine Verbindung.`, Ursache und nächstem Schritt; `Nochmal` im Offline-Zustand → `Immer noch offline. Prüfe WLAN oder mobile Daten – danach geht es hier weiter.`; nach `online` verschwindet das Overlay wieder.
- **Netz weg (TV):** Overlay `.offline-gate.tvframe`, Titel 44 px, Text 32 px, Knopf 64 px hoch / 28 px Schrift.
- **Kopplung:** leerer Code → `Bitte alle sechs Ziffern eintippen. Der Code steht am Fernseher.`; falscher Code bei aktivem TV-Code → `Der Code passt nicht. Prüfe den Code am Fernseher und versuche es noch einmal.`; abgelaufener Code → `Der Code ist abgelaufen. Der Fernseher zeigt gleich einen neuen. Tippe den neuen Code ein.`; TV mit abgebrochenem API-Aufruf → `Kein Code verfügbar. Der Fernseher konnte gerade keinen Code erzeugen. Versuche es noch einmal.`

## Behobene Befunde

1. **`/tag` – „Erledigt“-Knopf mitten in der Karte, verdeckt „Alle 16 Aufgaben zeigen“; Aufgabenzeilen schnitten Status/Punkte ab.**
   - Ursache: `.hb-card` nutzte `animation-fill-mode: both`; der Endzustand `transform: none` blieb als Transform-Wert stehen und machte die Karte zum Bezugsrahmen für `.tagdone { position: fixed }`.
   - Fix: `components/ui/hb/hb.css` auf `backwards`; `app/tag/tag.css` Aufgabenzeile füllt die Zeile ohne Doppelrahmen, `.tagrow` wächst mit; doppelte Meta-Zeile in `components/deintag/TagTasks.tsx` entfernt.
   - Beleg: `vorher-tag.png` / `nachher-tag.png`.
2. **`/tag` – Off-Palette-Farbe `#d9b342` im Erledigt-Knopf.**
   - Fix: `app/tag/tag.css` nutzt `rgba(242,239,233,0.24)` auf `var(--ds-color-brass)`; kein Fremd-Hex mehr.
3. **`/essen/duell` – fester Knopf „Essen“ überdeckte „Duell starten“ und die BottomNav; Knopf lag zusätzlich 4 px unter der Leiste.**
   - Fix: doppelte Secondary-Aktion in `app/essen/duell/page.tsx` entfernt; mobile Abstände in `app/essen/duell/duell.css` so gesetzt, dass `Duell starten` bei `y=717…765` über der Leiste (`y=772`) endet.
   - Beleg: `vorher-essen-duell.png` / `nachher-essen-duell.png`.
4. **`/essen/kisten` – gleiche doppelte feste Aktion „Essen“ (Duplikat des Zurück-Wegs).**
   - Fix: `action` in `app/essen/kisten/page.tsx` entfernt; Seite bleibt ohne feste Leiste normal scrollbar, Inhalt bleibt erreichbar.
   - Beleg: `vorher-essen-kisten.png` / `nachher-essen-kisten.png`.
5. **`/essen/sammlung` – Überschrift „Was kann ich kochen?“ wurde mobil zu „Was kann i…“.**
   - Fix: `app/essen/sammlung/kochbuch.css` mobiler Kopf zweizeilig (Zurück + Zähler oben, Titel volle Breite unten, Umbruch erlaubt).
   - Beleg: `vorher-essen-sammlung.png` / `nachher-essen-sammlung.png`.
6. **`/essen/kisten/alltag` und `/tv/essen/alltag` – Gerichtname mitten im Wort gekürzt (`Spaghettieis-Dess… im Glas`), Zeilenhöhe 0,99 beschnitt Unterlängen.**
   - Fix: `DishCard` ruft `shortenDishName(name, 46)` ohne Wort-Hartkürzung auf; `WeekPackTv` nutzt `shortenDishName(name, 60)` ohne 18-Zeichen-Wortkürzung; CSS `line-height: 1.12`, TV 3 Zeilen, Kopf bis 3 Zeilen, Unterlängen frei.
   - Beleg: `vorher-essen-kisten-alltag.png` / `nachher-essen-kisten-alltag.png`, `vorher-tv-essen-alltag.png` / `nachher-tv-essen-alltag.png`.
7. **`/tv/essen/sammlung` – Stufen- und Zeitbeschriftungen schnitten Unterlängen ab; Fußzeile behauptete „Seite 1“ ohne Blätterfunktion.**
   - Fix: `components/essen/collection.css` kompaktere Karte, `overflow: visible` für Stufe, `line-height` für Zeit; `app/tv/essen/sammlung/page.tsx` liest `?seite=`, `components/essen/TvCollection.tsx` blättert mit `↑`/`↓`/`PageUp`/`PageDown`, Fuß zeigt `Seite x / y`.
   - Beleg: `vorher-tv-essen-sammlung.png` / `nachher-tv-essen-sammlung.png` / `nachher-tv-essen-sammlung-seite2.png`.
8. **`/spiele/solo` – alte Klassen `.btn btn--quiet`, `.empty`, `.panel__hint`; kein hb-Erfolg.**
   - Fix: `components/spiele/MemoryGame.tsx` nutzt `SekundaerKnopf`, `Laden`, `Erfolg` mit „Neu mischen“ als nächstem Schritt und `.memory__hint`; CSS in `app/globals.css`.
   - Beleg: `vorher-spiele-solo.png` / `nachher-spiele-solo.png`.
9. **`/muell` – alte Klasse `.panel` auf der Karte „Nächster Termin“.**
   - Fix: `app/(shell)/muell/page.tsx` nutzt `hb-card waste-next`; Abstand, Rahmen und Schatten entsprechen den übrigen hb-Karten.
   - Beleg: `vorher-muell.png` / `nachher-muell.png`.
10. **Netz weg – Offline-Klick landete auf der englischen Chrome-Fehlerseite.**
    - Fix: neues `components/ui/OfflineGate.tsx` (+ CSS) global in `app/layout.tsx`; zeigt hb-`Fehler` mit Ursache, nächstem Schritt, „Nochmal“ (bei weiter offline aktualisierter Hinweis), blendet bei `online` automatisch aus; TV-Größen 44/32/28 px und 64-px-Ziel.
    - Beleg: `vorher-offline.png` / `nachher-offline.png`, `nachher-tv-offline.png`.
11. **Kopplung – falsche Ursache „Der TV ist gerade nicht im TV-Modus“ bei jedem Fehler; Meldungen ohne nächsten Schritt.**
    - Fix: `components/tv/TvPairPage.tsx` trennt Netz-/Serverfehler („Keine Verbindung.“ bzw. „Kein Code verfügbar.“ mit Grund und „Versuche es noch einmal.“); `components/tv/TvRemote.tsx` ergänzt nächste Schritte für leer, ungültig, abgelaufen, gesperrt, Netz.
    - Beleg: `vorher-tv-koppeln-ohne-code.png` / `nachher-tv-koppeln-ohne-code.png`, `nachher-fernbedienung-falscher-code.png` (Wortlaut vorher: „Bitte alle sechs Ziffern eintippen.“ / „Der Code passt nicht. Bitte noch einmal.“ / „Keine Verbindung. Bitte gleich noch einmal.“).
12. **Leerzustände ohne nächsten Schritt.**
    - Fix: `/verlauf` (Text ergänzt, `vorher-verlauf.png` / `nachher-verlauf.png`), `/kalender` (Text für Gast-Ansicht), `/meine` (Text + Knopf „Zur Woche“), `/sonntag` (Text je nach Bearbeitungsrecht), `/woche` (Text je Gruppe).
13. **Gedeckte Farben knapp unter 4,5:1 und Off-Palette.**
    - Fix: `.essshelf__kicker`, `.essband__hint`, `.haus__people-title` von `rgba(242,239,233,0.48)` auf `0.62` (Kontrast ~6,5:1 statt 4,47:1); `#151a1f` in `components/familieparty/klang-spiel.ts` auf `#12161c`.
    - Beleg: `vorher-essen-kisten-alltag.png` / `nachher-essen-kisten-alltag.png`.
14. **`/wo-liegt-was` (Handy und TV) – sichtbarer Design-Hinweis „Foto startet als Detail und zieht sich auf die Totale.“ statt Nutzertext; Bildunterschrift 13 px.**
    - Fix: Text in `components/welt/WoLiegtWas.tsx` und `WoLiegtWasTv.tsx` durch „Ausschnitt aus dem gesuchten Ort.“ ersetzt; Bildunterschrift 16 px (TV 28 px), Platzhalter-Hinweis 16 px.
    - Beleg: `vorher-wo-liegt-was.png` / `nachher-wo-liegt-was.png`.
15. **`/personen` und `/zuruecksetzen` – Sicherheits-Gate zeigte zwei fast gleiche Aktionen zum selben Ziel („Zu den Einstellungen“ und „Zurück zu den Einstellungen“); alte CSS-Regel färbte den hb-Knopf grau und unterstrichen.**
    - Fix: `components/settings/SecurityGate.tsx` zeigt den Rückweg nur noch, wenn ein Sicherheitswort eingegeben werden kann (`hasPhrase`); alte `.security-gate__back`-Überschreibung entfernt; kleine CSS-Werte im Gate auf 1 rem (16 px) gesetzt.
    - Beleg: `vorher-sicherheitsgate.png` / `nachher-sicherheitsgate.png`.

## Seitenliste Handy (61 Routen, 390 × 844)

11 der 61 Routen sind dauerhafte Weiterleitungen; sie liefern die Zielseite im neuen Design und haben keinen eigenen Befund.

| Route | Befund |
| --- | --- |
| `/` | OK |
| `/heute` | OK |
| `/meine` | Befund behoben: Leerzustand ohne nächsten Schritt (Text + „Zur Woche“) |
| `/tage` | OK |
| `/woche` | Befund behoben: Leerzustand je Gruppe ohne nächsten Schritt (Text) |
| `/woche/pack` | OK (Weiterleitung → `/essen/kisten`) |
| `/woche/zug` | OK |
| `/einkauf` | OK |
| `/muell` | Befund behoben: alte `.panel`-Klasse durch `hb-card` ersetzt |
| `/verlauf` | Befund behoben: Leerzustand ohne nächsten Schritt (Text) |
| `/mein-verlauf` | OK |
| `/chronik` | OK |
| `/kalender` | Befund behoben: Leerzustand Gastansicht ohne nächsten Schritt (Text) |
| `/figur` | OK |
| `/einstellungen` | OK |
| `/verwaltung` | OK (Weiterleitung → `/verwalten`) |
| `/verwalten` | OK |
| `/personen` | OK |
| `/mehr` | OK |
| `/gast-info` | OK |
| `/zuruecksetzen` | OK |
| `/bestaetigen` | OK |
| `/rueckblick` | OK |
| `/papierkorb` | OK |
| `/haus` | Befund behoben: Hilfsüberschrift `.haus__people-title` Kontrast 0,48 → 0,62 |
| `/haus/3d` | OK |
| `/haus/wohnzimmer` | OK |
| `/bereich/charaktere` | OK (Weiterleitung → `/figur`) |
| `/bereich/einkauf` | OK (Weiterleitung → `/einkauf`) |
| `/bereich/einstellungen` | OK (Weiterleitung → `/einstellungen`) |
| `/bereich/haushalt` | OK (Weiterleitung → `/woche`) |
| `/bereich/muell` | OK (Weiterleitung → `/muell`) |
| `/bereich/spiele` | OK |
| `/bereich/spiele/einzelspiel` | OK |
| `/bereich/verwaltung` | OK (Weiterleitung → `/verwalten`) |
| `/bereich/pflegen` | OK (Weiterleitung → `/verwalten`) |
| `/spiele` | OK (Weiterleitung → `/bereich/spiele`) |
| `/spiele/solo` | Befund behoben: alte `.btn`/`.empty`/`panel__hint` → hb-Knopf, Laden, Erfolg |
| `/spiele/beitreten` | OK |
| `/spiele/welt` | OK |
| `/spiele/welt/beitreten` | OK |
| `/weltkarte` | OK |
| `/wo-liegt-was` | Befund behoben: Design-Hinweis als Bildunterschrift ersetzt, Schrift 16 px |
| `/familieparty` | OK |
| `/abend` | OK |
| `/tag` | Befund behoben: Erledigt-Knopf/Fixposition, Aufgabenzeilen, Off-Palette-Farbe |
| `/sonntag` | Befund behoben: Leerzustand ohne nächsten Schritt (Text) |
| `/pflegen` | OK (Weiterleitung → `/verwalten`) |
| `/essen` | OK |
| `/essen/kisten` | Befund behoben: doppelte feste Aktion „Essen“ entfernt, Kicker-Kontrast 0,62 |
| `/essen/kisten/alltag` | Befund behoben: Gerichtname vollständig, Zeilenhöhe 1,12, Kicker-Kontrast 0,62 |
| `/essen/budget` | OK |
| `/essen/duell` | Befund behoben: feste Aktion „Essen“ überdeckte „Duell starten“; Abstände korrigiert |
| `/essen/einkauf` | OK |
| `/essen/rueckblick` | OK |
| `/essen/sammlung` | Befund behoben: Überschrift „Was kann ich kochen?“ nicht mehr abgeschnitten |
| `/packs` | OK |
| `/packs/sammlung` | OK |
| `/packs/tv` | OK |
| `/fernbedienung` | Befund behoben: Fehlertexte leer/falsch/abgelaufen/Netz mit nächstem Schritt |
| `/dev/styleguide` | OK |

## Seitenliste TV (19 Routen, 1280 × 720)

3 der 19 Routen sind Weiterleitungen (`/tv/uebersicht`, `/tv/erinnerung`, `/tv/pack`).

| Route | Befund |
| --- | --- |
| `/tv` | OK |
| `/tv/buehne` | OK |
| `/tv/uebersicht` | OK (Weiterleitung → `/tv/buehne`) |
| `/tv/haus` | OK |
| `/tv/essen` | OK |
| `/tv/essen/alltag` | Befund behoben: Gerichtname in Karte und Überschrift vollständig, Unterlängen frei |
| `/tv/essen/duell` | OK |
| `/tv/essen/sammlung` | Befund behoben (Runde 26): 4×2-Raster, 8 Karten je Seite, vollständige Namen bei 28 px, Stufe/Zeit darunter, 343 Seiten, kein Abschneiden, kein Scrollen |
| `/tv/zug` | OK |
| `/tv/kisten` | OK |
| `/tv/chronik` | OK |
| `/tv/budget` | OK |
| `/tv/muell` | OK |
| `/tv/sonntag` | OK |
| `/tv/koppeln` | Befund behoben: Fehlerursache und nächster Schritt statt „nicht im TV-Modus“; Netz-weg-Overlay |
| `/tv/erinnerung` | OK (Weiterleitung → `/tv?ambient=1`) |
| `/tv/rueckblick` | OK |
| `/tv/familieparty` | OK |
| `/tv/pack` | OK (Weiterleitung → `/tv/essen`) |

## Runde 26 – Nachtrag 23.12.2026

### Änderungen

1. **TV-Sammlung `/tv/essen/sammlung`:** `TV_COLLECTION_PAGE_SIZE = 8` (vorher 21), `components/essen/collection.css` auf 4×2-Raster umgebaut, Karte kompakter, Name ohne Clamp/Ellipsis (28 px, `overflow-wrap: break-word`, `hyphens: auto`), Stufe und Zeit als eigene Zeile mit 10-px-Abstand in `.samtv__meta`; `TvCollection.tsx` zeigt Stufe+Zeit darunter; `lib/wochenpack/collection.test.ts` sichert 8 Karten, 343 Seiten und die letzte Seite mit 6 Karten. Blättern bleibt über `?seite=` und ↑↓/PageUp/PageDown; Fußzeile „Seite x / y · N Gerichte“.
2. **Lange Namen `/tv/essen/alltag` und `/essen/kisten/alltag`:** `shortenDishName`-Aufrufe aus `DishCard.tsx`, `WeekPackTv.tsx` und `PackReel.tsx` entfernt; `.dishcard__name`, `.ktv__cardinfo h1`, `.ktv__fancard strong` und `.reel__name` ohne Clamp/Ellipsis. TV-Karte 430×540 (bei ≤ 740 px Höhe 400×500), Name 34 px, Überschrift 44 px; Fächer 7 Spalten; Handykarte „Spaghettieis-Dessert im Glas“ ohne Abschneiden.
3. **Verborgene Dialog-/Spielschirme:** 170 rohe kleine Schriftwerte in `app/packs/packs.css`, `components/packs/dishsheet.css`, `components/haushalt/quickTask.css`, `components/welt/world-diorama.css`, `app/familieparty.css`, `components/familieparty/**/*.css` durch Tokens (`--ds-type-mobile-*`/`--ds-type-tv-*`) ersetzt; QuickTask-Checkbox 44×44 px; FamilieParty-TV-Lobby (`.fp-stage`-Overrides) und Weltkarte-TV auf 28 px/56 px. `lib/design/smallFont.test.ts` prüft die genannten Dateien auf rohe Werte < 16 px (inkl. `clamp()`-Untergrenzen); die einzige Ausnahme ist der Alt-Text-Trick `font-size: 0` in `FamiliePartyMainMenu.module.css`.
4. **TV-Prüfskript:** `scripts/tv-welle-i-check.mjs` um die fünf fehlenden Bühnen `/tv/essen/alltag`, `/tv/essen/duell`, `/tv/essen/sammlung`, `/tv/rueckblick`, `/tv/familieparty` erweitert. Weiterleitungen `/tv/pack` → `/tv/essen` und `/tv/erinnerung` → `/tv?ambient=1` (außerhalb des Erinnerungsfensters) werden als Fälle geführt. Insgesamt 21 Bühnenfälle × 2 Auflösungen = 42 Fälle; die Tastenleisten-Regel ist nur gelockert, wenn die Bühne keine `.tvkeys` hat.
5. **QA-Leerstand:** neues Skript `scripts/qa-leerstand.mjs`. Es prüft, dass `DATABASE_URL` auf `127.0.0.1`/`localhost` zeigt, legt nur die isolierte Datenbank `hausboard_leer` an (kein Eingriff in QA- oder Prod-Daten), spielt das Schema per `prisma db push` ein, legt Nico (ADMIN) und Freund (FRIEND) plus Sitzungen an, setzt einen frischen Müll-Abgleich und leert Partytemine/Aufgaben. Storage-States: `tmp/qa-leer-admin.json`, `tmp/qa-leer-freund.json`.

### Messwerte Runde 26

Alle Läufe vom 23.12.2026, Protokoll in `tmp/r26-abnahme.log`.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/design-t-check.mjs` | **bestanden:** Handy 61/61 Seiten OK · 244/244 Zustände · TV 19/19 Bühnen OK · 76/76 Zustände · Fehler 0 (Exit 0) | `tmp/r26-abnahme.log` |
| `scripts/design-rs-check.mjs` | **bestanden:** Handy 61/61 OK · TV 19/19 OK · Fehler 0 (Exit 0) | `tmp/r26-abnahme.log`, `tmp/r26-design-rs.log` |
| `scripts/design-pq-check.mjs` | **bestanden:** Konsolenseiten 56/56 OK · TV-Flächen 19/19 OK (davon `/tv/essen/sammlung` jetzt `clipped=0`, `unter28=0`, `überlappung=0`) · 40 Symbole/120 SVGs OK · Bewegung/TV-Wechsel OK (Exit 0) | `tmp/r26-abnahme.log`, `tmp/r26-design-pq.json` |
| `scripts/tv-welle-i-check.mjs` | **bestanden:** `DONE abnahme cases 42 errors 0 failures 0` (Exit 0); 19 Bühnen + 2 Weiterleitungen × 2 Auflösungen, Touch-Pause und Reduced-Motion OK; Hinweis `lowContrast kkv__draw` = Fehlalarm, `samtv__stage` 4,32:1 bei 28 px (Großtext-Schwelle 3:1) | `tmp/r26-abnahme.log`, `tmp/r26-tv-welle-i.json` |
| `npm run assets:check` | **bestanden:** 28 volle Assets + 28 LOD, Maße und Dreiecke OK (Exit 0) | `tmp/r26-abnahme.log` |
| `npx tsc --noEmit` | **bestanden:** Exit 0, keine Fehler | `tmp/r26-abnahme.log` |
| `npm run build` | **bestanden:** Exit 0, „Compiled successfully“, Typprüfung OK (Log `tmp/r26-build-final.log`) | `tmp/r26-build-final.log` |
| `npm test` | **bestanden:** 251 Testdateien, 1732 Tests, alle grün (Exit 0) | `tmp/r26-abnahme.log` |

### Eigene Messungen Runde 26 (Playwright)

Quelle: `tmp/r26-screens.log`, `tmp/r26-sammlung-check.mjs`, `tmp/r26-alltagprobe.mjs`, `tmp/r26-leer.log`; Bilder in `screenshots/abnahme-2/`.

- **TV-Sammlung `/tv/essen/sammlung`:** bei 1280×720 und 1920×1080 je Seite **8 Karten**, 0 Kartenüberläufe, kein horizontales/vertikales Scrollen (`scrollX=false`, `scrollY=false`); Seite 1 zeigt „Seite 1 / 343 · 8 Gerichte“, Seite 145 „Seite 145 / 343 · 8 Gerichte“; längster Name (85 Zeichen, „Koshari aus Reis, Linsen, kleinen Nudeln, Kichererbsen, Tomatensauce und Röstzwiebeln“) vollständig in der Karte; Stufe/Zeit mit 10 px Abstand („Alltag 35 Min.“); ↑↓ blättert (`?seite=2`), ← wechselt Filter (`?stufe=gold`).
- **TV-Alltag `/tv/essen/alltag`:** DOM-Injektion mit 46, 60 und 85 Zeichen auf 1280×720: Name/Überschrift vollständig innerhalb der Karte bzw. des Info-Bereichs, kein Scrollen, 85-Zeichen-Überschrift bis y=645 bei 720 px Höhe. Kein Ellipsis mehr in Karte oder Überschrift.
- **Handy `/essen/kisten/alltag`:** 390×844, Name „Spaghettieis-Dessert im Glas“ 28,86 px, kein Abschneiden, Karte 358×417 px.
- **Dialoge/Schirme (390×844):** `.dishsheet` auf `/packs` (nach „Sieben Karten ansehen“ + RevealBand) und `/essen/sammlung` (Kochbuch): min 16 px, 0 unter 16 px, 0 unter 44 px Zielen, 3 Ziele, 0 geclippt, kein Scrollen. QuickTask auf `/heute` (`.quick__box`): min 16 px, 0 unter 16 px, 9 Ziele alle ≥ 44 px, 0 geclippt. `/weltkarte?view=handy`: min 16 px, 0 unter 16 px, 26 Ziele ≥ 44 px, 0 geclippt (Seite scrollt absichtlich). `/familieparty` (Menü), `/familieparty/spiel` (Modus, Charaktere, Lobby mit Code): min 16 px, 0 unten, 10/17/5 Ziele ≥ 44 px, 0 geclippt, kein Scrollen.
- **TV-Flächen:** `/weltkarte` (1280×720): min 28 px, 0 unter 28 px, 0 unter 56 px Zielen, 26 Ziele; `.worldmap__stage` meldet Overflow, das ist die absichtlich beschnittene Kartenfläche (kein UI-Text), die Seite scrollt (keine dedizierte TV-Bühne). `/familieparty/spiel/tv?code=…`: min 28 px, 0 unter 28 px, 0 unter 56 px Zielen, 4 Ziele, 0 geclippt, kein Scrollen.
- **Screenshots angesehen:** TV-Sammlung Seite 1 und Seite 145, TV-Alltag 85 Zeichen, Handy Kisten-Alltag, Dialog Packs, QuickTask, Weltkarte TV, FamilieParty-TV-Lobby, Leerzustände `/heute`, `/muell`, `/meine`, `/woche`.

### QA-Leerzustände (isolierte Datenbank `hausboard_leer`)

Aufruf: `DATABASE_URL='…/hausboard?schema=public' SESSION_SECRET='…' node scripts/qa-leerstand.mjs`; Server auf Port 3013 mit `DATABASE_URL=…/hausboard_leer?schema=public`.

| Seite | Konto | Erwarteter Text | Belegt |
| --- | --- | --- | --- |
| `/heute` | Nico (ADMIN) | „Für heute ist nichts offen.“ + „Meine Aufgaben ansehen“ (48 px) | ja, `leer-heute.png` |
| `/muell` | Nico (ADMIN) | „Noch keine Mülltermine.“ + „Termine eintragen“ (48 px) | ja, `leer-muell.png` |
| `/meine` | Nico (ADMIN) | „Nichts offen.“ + „Zur Woche“ (48 px) | ja, `leer-meine.png` |
| `/woche` | Nico (ADMIN) | „Keine Aufgaben in dieser Gruppe.“ | ja, `leer-woche.png` |
| `/kalender` | Freund (FRIEND, ohne Haushaltsrechte) | „Keine Einträge.“ | ja, `leer-kalender.png` |

Hinweis: Ein GUEST-Konto wird von der Shell auf `/bereich/spiele` umgeleitet und sieht `/kalender` nicht; deshalb nutzt der QA-Leerstand ein FRIEND-Konto. Die normale QA-Datenbank (`hausboard`) und Produktionsdaten bleiben unverändert.

## Offene Punkte (Stand Runde 26)

Innerhalb der Reichweite liegen keine offenen Punkte mehr. Offen bleibt nur, was in dieser Umgebung nicht prüfbar ist:

1. **Echter Fernseher (1280 × 720, 3 m Abstand, echte Fernbedienung/Gesten):** Lesbarkeit aus 3 m (mindestens 28 px), kein Scrollen, Wischen/Dock, Pause bei Berührung, 380-ms-Übergang, Sichtprüfung der Farben/Unterlängen auf dem echten Panel, Netzausfall bei `/tv/koppeln`.
2. **Echtes Handy (390 × 844, Notch/Safe-Area, Daumen):** Safe-Area unten (BottomNav, fester `pageaction`, `/tag`-Knopf), Flugmodus/Netz weg auf `/heute`, echte Touch-Ziele und Lesbarkeit am Gerät.
3. **Kontrast-Hinweis `lowContrast kkv__draw`:** weiterhin ein Fehlalarm durch den Verlaufshintergrund (Text `#0b0d10` auf Messing); kein offener Punkt.

## Prüfliste für echtes TV und echtes Handy

**Echter TV (1280 × 720, 3 Meter Abstand, echte Fernbedienung/Gesten):**
- Alle 19 Bühnen ab `/tv`: Text aus 3 m lesbar (mindestens 28 px), keine Überlappung, kein Scrollen; besonders `/tv/essen/alltag` (Name und Überschrift) und `/tv/essen/sammlung` (Kartenraster, abgeschnittene Namen, Seitenwechsel mit ↑/↓).
- Dock und Wischen: jede Bühne per Dock und Wischen erreichbar; Wischen scrollt nicht versehentlich die Seite; Pause bei Berührung spürbar; 380-ms-Übergang ruhig.
- `/tv/koppeln`: Code groß und klar; bei Netzausfall erscheint „Keine Verbindung.“ mit „Nochmal“ (nicht die Browser-Fehlerseite) und die Fernbedienung bleibt bedienbar; nach Kopplung eines Handys aktualisiert sich der Status.
- Sichtprüfung Farben/Unterlängen auf dem echten Panel (Messing auf Dunkel, `samtv__stage` und `samtv__time` in der Sammlung).

**Echtes Handy (390 × 844, Notch/Safe-Area, Daumen):**
- `/tag`: „Erledigt“ liegt unten rechts in der Daumenzone, überdeckt nicht „Alle 16 Aufgaben zeigen“; Aufgabenzeilen zeigen Titel, Punkte und Status vollständig; Scrollen unter dem Knopf bis zum Ende möglich.
- `/essen/duell`: „Duell starten“ vollständig über der BottomNav sichtbar und antippbar; `/essen/kisten`: kein doppelter fester „Essen“-Knopf mehr.
- `/essen/sammlung`: Überschrift „Was kann ich kochen?“ vollständig in zwei Zeilen; `/essen/kisten/alltag`: „Spaghettieis-Dessert im Glas“ ohne Abschneiden.
- `/spiele/solo`: „Neu mischen“ als hb-Sekundärknopf; nach gelöstem Spiel erscheint der Erfolg-Zustand mit „Neu mischen“.
- `/muell`: Karte „Nächster Termin“ im hb-Kartenstil; `/wo-liegt-was`: Bildunterschrift „Ausschnitt aus dem gesuchten Ort.“ statt Design-Hinweis.
- Leerzustände mit leeren Daten prüfen: `/verlauf`, `/kalender` (Gast), `/meine`, `/sonntag`, `/woche` – jeweils Meldung mit Ursache und nächstem Schritt.
- Flugmodus/Netz weg: auf `/heute` WLAN und mobile Daten aus → Overlay „Keine Verbindung.“ mit Ursache und „Nochmal“; „Nochmal“ bleibt bei weiter offline mit „Immer noch offline…“; nach Netzrückkehr verschwindet das Overlay, ohne Chrome-Fehlerseite.
- `/fernbedienung`: leerer Code, falscher Code, abgelaufener Code und Netz weg – jede Meldung nennt Ursache und nächsten Schritt.
- Safe-Area unten (Home-Indikator): BottomNav, fester `pageaction` und `/tag`-Knopf überdecken keine Inhalte.

## Belege in `screenshots/abnahme-1/`

- Bereichsübersichten: `uebersicht-heute.png`, `uebersicht-woche.png`, `uebersicht-einkauf-muell.png`, `uebersicht-haus.png`, `uebersicht-essen.png`, `uebersicht-spiele.png`, `uebersicht-mehr.png`, `uebersicht-tv.png`.
- Vorher/Nachher je behobener Stelle: `vorher-*.png` / `nachher-*.png` für Tag, Essen-Duell, Essen-Kisten, Essen-Sammlung, Essen-Kisten-Alltag, Spiele-Solo, Müll, Verlauf, Wo-liegt-was, Sicherheits-Gate, Zurücksetzen, Offline, TV-Essen-Alltag, TV-Essen-Sammlung, TV-Koppeln; zusätzlich `nachher-tv-essen-sammlung-seite2.png`, `nachher-tv-offline.png`, `nachher-fernbedienung-falscher-code.png`.
- Die Nachher-Bilder wurden angesehen; die Übersichten zeigen den Stand nach Runde 25.

## Belege in `screenshots/abnahme-2/` (Runde 26)

- TV-Sammlung: `r26-tv-sammlung-1280-p1.png`, `r26-tv-sammlung-1280-seite145.png`, `r26-tv-sammlung-1920-seite145.png`.
- TV-Alltag / Handy Kisten-Alltag: `r26-tv-alltag.png`, `r26-tv-alltag-46.png`, `r26-tv-alltag-60.png`, `r26-tv-alltag-85.png`, `r26-handy-kisten-alltag.png`.
- Verborgene Schirme: `r26-dialog-packs.png`, `r26-dialog-kochbuch.png`, `r26-quicktask.png`, `r26-weltkarte-tv.png`, `r26-weltkarte-handy.png`, `r26-familieparty-menu.png`, `r26-familieparty-spiel.png`, `r26-familieparty-charaktere.png`, `r26-familieparty-lobby.png`, `r26-familieparty-tv-lobby.png`.
- Leerzustände: `leer-heute.png`, `leer-muell.png`, `leer-meine.png`, `leer-woche.png`, `leer-kalender.png`.
- Die Bilder wurden angesehen; die Leerzustände wurden nach dem Scrollen zur Meldung aufgenommen.


## Runde 27 – Welle V (Marke und Auftritt) + Welle Y (Große Momente)

Datum 23.12.2026, Branch `freebuff/stand-2026-12-22`. Kein Deploy, kein SSH.

**Neu:** handgezeichnetes HausBoard-Zeichen (Ring/Haus/H) als SVG in `public/brand/` und React unter `components/brand/`; App-Symbole 192/512/maskable 512, Apple-Touch 180, Favicon-Set und ICO, Splash-Bilder und OG-Bild 1200×630 aus `scripts/brand-assets.ts`; Titel/Favicon/Adressleiste/OG in `app/layout.tsx`; ruhiges Marken-Ladebild ohne Spinner in `app/loading.tsx`, `app/tv/loading.tsx` und `hb/Laden`; einmalige Begrüßung `FirstVisitWelcome`; gemeinsamer `MomentOverlay` für Erledigen (`/tag`, `TaskSheet`), Taler-Auszahlung und Sonntag (`/sonntag`, TV-Abschluss), Wochenpokal (Kistenkonto, `/tv/kisten?moment=pokal`); `AUDIO_CREDITS.md`. Nebenbefund: Hydration in `/sonntag` durch ungültige `<p>`-Verschachtelung behoben; Abschluss- und Budget-Formular geben ihr Ergebnis als Server-Action zurück und wechseln anschließend per `window.location.assign` zu Schritt 2 bzw. 4 (kein Verlass auf einen Action-Redirect); `/tv/budget` bei 1280×720 ohne Beschnitt/Überlappung.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/welle-vy-check.mjs` | **bestanden:** 50 Prüfungen OK, 0 Fehler; 17 Assets 200, Manifest, Titel, Theme-Farbe, Favicon, OG, Begrüßung genau einmal, Ladebild ohne Spinner; Erledigen: Zahl 1 → 1, TV +1 Punkt (34 → 35); Auszahlung: Moment + „Zum Rückblick“; Sonntag: Budget 160,00 €, „Fertig“ → `/tag`, TV sieht Budget; TV-Overlay minText 28 px, Button 834×56 px, Panel 900×681 px; Wochenpokal leer auf Handy und TV; `prefers-reduced-motion`: Overlay ohne Animation/Übergang | `tmp/r27-welle-vy.log`, `tmp/r27-welle-vy.json` |
| `scripts/design-t-check.mjs` | **bestanden:** Handy 61/61 Seiten · 244/244 Zustände · TV 19/19 Bühnen · 76/76 Zustände · Fehler 0 | `tmp/r27-t-final.log` |
| `scripts/design-rs-check.mjs` | **bestanden:** Handy 61/61 OK · TV 19/19 OK · Fehler 0 | `tmp/r27-rs.log` |
| `scripts/design-pq-check.mjs` | **bestanden:** Konsolenseiten 56/56 OK · TV-Flächen 19/19 OK | `tmp/r27-pq.log` |
| `scripts/tv-welle-i-check.mjs` | **bestanden:** 42 Fälle, 0 Fehler, 0 Fehlschläge; `/tv/budget` 1280×720 minText 28 px, minTarget 142×56 px, overlaps 0, clipped 0 | `tmp/r27-tv.log` |
| `npm run assets:check` | **bestanden** (3D-Assets unverändert) | `tmp/r27-assets.log` |
| `npx tsc --noEmit` | **bestanden:** 0 Fehler | `tmp/r27-final-tsc.log` |
| `npm run build` | **bestanden:** Exit 0 | `tmp/r27-final-build.log` |
| `npm test` | **bestanden:** 253 Testdateien, 1742 Tests grün (neu: `lib/brand/marke.test.ts`, `lib/moments/moments.test.ts`) | `tmp/r27-test.log` |

**Belege:** `screenshots/welle-v/` (Begrüßung, Ladebilder, Vollmarke, OG, App-Symbole, echtes TV-Ladebild) und `screenshots/welle-y/` (Erledigen, Auszahlung, Sonntag Handy/TV, TV-Budget, Wochenpokal Handy/TV, 1920×1080); die Bilder wurden angesehen. **Offen:** kein Deploy/SSH (Merge durch den Nutzer), Prüfung an echtem Handy/TV, Wochenpokal absichtlich ohne Datenquelle leer.

## Runde 28 – Welle W (Anmeldung und erster Start) + Welle X (Das Haus als Schau-Stück)

Datum 23.12.2026, Branch `freebuff/stand-2026-12-22`. Kein Deploy, kein SSH.

**Neu:** Anmeldung für Handy/Web als `LoginFlow` (Personenauswahl mit `AvatarPortrait`, großes Code-Feld, warme Fehler wie „Der Code passt nicht. Nochmal?“, direkter Übergang per `window.location.assign`; `enterCodeAction` liefert ein Ergebnis); erster Start einmalig über `Person.profileDoneAt` (Migration `20261223120000_profil_start`) und `/willkommen` mit `OnboardingFlow` (Name → Gesicht → Farbe, ein Schritt pro Bildschirm, `saveProfileAction`); TV-Kopplung als geführter Drei-Schritt-Moment in `TvPairPage` und `TvRemote` mit `lib/tv/pairing.ts` und allen Zuständen (leer, falsch, abgelaufen, kein Code, Netz weg, gesperrt), Code bleibt sechsstellig, fünf Minuten gültig und einmalig; `HausScene` mit warmen Materialien und Licht aus `HAUS3D_PALETTE`, langsamer Kamerafahrt zum ausgewählten, angehobenen und messingumrandeten Raum, eigener Raumbeschriftungsebene über dem Canvas (keine Portale im 3D-Baum), LOD (DPR 1–1,1, weniger Segmente am Handy); `/tv/haus` mit Etagentasten und antippbaren Raumkacheln, Bedienung per Pfeilen, OK und Zurück; TV-Etagenbühne Haus 3D mit eigener Tastenführung (Konflikt mit der Dock-Tastensteuerung in `TvBuehne` behoben). Nebenbefund: `pairRemoteDevice` unterscheidet „abgelaufen“ (kürzlich abgelaufen) und „kein Code“ sauber, damit alte Codes aus früheren Sitzungen den Zustand „kein Code“ nicht verdecken.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/welle-wx-check.mjs` | **bestanden:** alle Prüfungen OK, 0 Fehler; Anmeldung 4 Gesichter (min. 152×146 px), falscher Code warm, `/willkommen`; Profil gespeichert, zweites Gerät sieht „Wella“ und wird von `/willkommen` nach `/` geführt; Kopplung: 3 Schritte, „kein Code“, „Keine Verbindung. Prüfe dein Netz und versuche es nochmal.“, „Der Code ist abgelaufen. Der TV zeigt gleich einen neuen.“, „Der Code passt nicht. Nochmal?“, Handy „Fertig“, TV „Ein Handy ist gekoppelt.“; TV-Kopplung minText 28 px, Ziele ≥ 56 px, kein Scrollen; Haus 3D Handy: 6 Raumnamen, Tipp wählt „Flur / Haustür“, Kamerafahrt, Etagentaste 1 → 0, reduziert still; `/tv/haus`: Pfeil rechts Etage, Pfeil unten Raum „Schlafzimmer Selina & Nico“, Zurück schließt Auswahl, Zurück führt zu `/tv/buehne`; TV-Bühne Haus 3D: Pfeil rechts Etage, OK öffnet „Bad Selina & Nico“, Modell-Label „Bad S&N“, minText 28 px, Ziele ≥ 56 px, kein Scrollen, Zurück schließt | `tmp/r28-final-wx.log`, `tmp/r28-welle-wx.json` |
| Ladezeit Haus 3D am Handy | **1677 ms** im gedrosselten WLAN (390×844, 4 Mbit/s down, 1 Mbit/s up, 40 ms Latenz, CDP, Software-GL), 1076 ms lokal; Ziel < 3000 ms erfüllt; LOD niedrig | `screenshots/welle-x/ladezeit.json` |
| `scripts/design-t-check.mjs` | **bestanden:** Handy 61/61 Seiten · 244/244 Zustände · TV 19/19 Bühnen · 76/76 Zustände · Fehler 0 | `tmp/r28-final-design-t.log` |
| `scripts/design-rs-check.mjs` | **bestanden:** Handy 61/61 OK · TV 19/19 OK · Fehler 0 | `tmp/r28-final-design-rs.log` |
| `scripts/design-pq-check.mjs` | **bestanden:** Konsolenseiten 56/56 OK · TV-Flächen 19/19 OK | `tmp/r28-final-design-pq.log` |
| `scripts/tv-welle-i-check.mjs` | **bestanden:** 42 Fälle, 0 Fehler, 0 Fehlschläge | `tmp/r28-final-tv-welle-i.log` |
| `npm run assets:check` | **bestanden** (3D-Assets unverändert) | `tmp/r28-final-assets.log` |
| `npx tsc --noEmit` | **bestanden:** 0 Fehler | `tmp/r28-final-tsc.log` |
| `npm run build` | **bestanden:** Exit 0 | `tmp/r28-final-build.log` |
| `npm test` | **bestanden:** 257 Testdateien, 1757 Tests grün (neu: `lib/login/people.test.ts`, `lib/login/messages.test.ts`, `lib/onboarding/profile.test.ts`, `lib/tv/pairing.test.ts`) | `tmp/r28-final-test.log` |

**Belege:** `screenshots/welle-w/` (16 Bilder) und `screenshots/welle-x/` (9 Bilder plus `ladezeit.json`); die Bilder wurden angesehen. **Offen:** kein Deploy/SSH (Merge durch den Nutzer, Migration `20261223120000_profil_start` mit `prisma migrate deploy`), Prüfung an echtem Handy/TV und echte WLAN-Messung auf dem Zielgerät; bestehende Personen sehen den ersten Start nach der nächsten Anmeldung einmal.

## Runde 29 – Erster Eindruck am TV und Fernbedienung

Datum 23.12.2026, Branch `freebuff/stand-2026-12-22`. Kein Deploy, kein SSH.

**Neu:** TV-Gate `components/tv/TvGate.tsx` + `components/tv/tvstart.css` im HausBoard-Design (Grund `#0b0d10`, Marke `#c9a227`, Text `#f2efe9`, Sekundär `#9aa3ad`, Code 188 px, Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen, keine Emojis/Glas/Neon); `app/api/tv/gate/route.ts` erstellt für einen frischen TV die Gerätesitzung und liefert direkt einen fünfstelligen Kopplungscode, `app/tv/page.tsx` zeigt `TvGate` bis zum ersten gekoppelten Handy, danach die normale TV-Übersicht; Anmelden am TV bleibt als leiser zweiter Weg im Gate (5 Slots, Ziffernfeld, Fernbedienungsnavigation, warmer Fehler). `/fernbedienung` (`TvRemote`) auf eine Karte aufgeräumt: ein Status-Chip, ein Hinweis, fünf Ziffernfelder, großer Koppeln-Knopf (315 × 59 px), warme Fehler; Status am Handy über `RemotePoll.tvPair` / `readTvPairPresence()` mit „wartet“, „abgelaufen“, „kein Code“, „gekoppelt“. Einheitliche Länge **5 Ziffern** (`PAIR_CODE_LENGTH = 5`) in TV-Anmeldung, Kopplungscode, Handy-Eingabe und Texten (`TvPairPage` 2+3).

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-29-check.mjs` | **bestanden:** Szenarien TV-Gate, Code am TV, falscher/abgelaufener Code, kein Code, Netz weg, gekoppelt/Zuhause, TV-Anmeldung; TV 1920×1080 & 1280×720 minText 28 px, minTarget 56 px, kein Scrollen; Handy 5 Felder, 1 Status, 1 Hinweis, Knopf 315 × 59 px, 0 Ziele unter 44 px | `tmp/r29-check.log`, `tmp/r29-check.json` |
| `scripts/welle-wx-check.mjs` | **bestanden** | `tmp/r29-welle-wx.log` |
| `scripts/design-t-check.mjs` | **bestanden:** Handy 61/61 · 244/244 Zustände · TV 19/19 · 76/76 Zustände · Fehler 0 | `tmp/r29-design-t.log` |
| `scripts/design-rs-check.mjs` | **bestanden:** Handy 61/61 · TV 19/19 · Fehler 0 | `tmp/r29-design-rs.log` |
| `scripts/design-pq-check.mjs` | **bestanden:** Konsolenseiten 56/56 · TV-Flächen 19/19 | `tmp/r29-design-pq.log` |
| `scripts/tv-welle-i-check.mjs` | **bestanden:** 42 Fälle, 0 Fehler, 0 Fehlschläge | `tmp/r29-tv-welle-i.log` |
| `npm run assets:check` | bestanden (3D-Assets unverändert) | `tmp/r29-assets.log` |
| `npx tsc --noEmit` | 0 Fehler | `tmp/r29-tsc.log` |
| `npm run build` | Exit 0 | `tmp/r29-build-final.log` |
| `npm test` | 257 Testdateien, 1758 Tests grün | `tmp/r29-test.log` |

Screenshots: `screenshots/runde-29/` (TV 1920×1080 und 1280×720, Handy 390×844, alle Zustände) sowie `00-vorher-nachher.png`/`.md` (Foto-Befund hellblau/neongelb gegen neues Bild); die Bilder wurden angesehen. **Offen:** kein Deploy/SSH (Merge durch den Nutzer), Prüfung an echtem Sony/Handy; die normale TV-Übersicht meldet sich (wie bisher) nicht an die Fernbedienung.

## Runde 31 – Design-Grundsanierung: Plan und Leitbilder

Datum 23.12.2026, Branch `freebuff/stand-2026-12-22`, Basis `d51677a`. Kein Produktivcode umgebaut, kein Deploy, kein SSH.

**Neu:** Plan `plans/design-sanierung.md` (Bestandsaufnahme mit Zahlen, Art Direction, Wellen 0–7 mit Abnahmekriterien), vier HTML/CSS-Leitbilder in `plans/prototypen/` (TV-Übersicht, TV-Koppeln, TV-Haus 3D, Handy-Fernbedienung; echte Daten aus `data/tasks.json`, Wochenpack und `data/abfall-neckarsulm.json`, Schrift Inter/Inter Tight OFL), Screenshots in `screenshots/runde-31/` (1920 × 1080, 1280 × 720, 390 × 844) mit Rohmessung `messung.json`. Befund: 83 CSS-Dateien, 66.269 Zeilen, 4.661 Farb-Literale, 3.506 `var()`, 477 Verläufe, 7 `backdrop-filter`, 66 `fixed`, 159 `z-index`, 243 `!important`; 0 fremde Hex-Werte, 40 alte Blau-/Türkis-/Neon-rgb in 8 Dateien (breit 79 in 12). Belegte Überlagerungen: `TvFace`-Wasserzeichen auf allen TV-Bühnen, feste `.tvkeys`-Leiste über dem Inhalt von `/tv/koppeln` („Nur im TV-Modus“), doppelte feste Leisten auf `/tv/buehne`, 90 `!important` in `tv-wave-i.css`. Prototyp-Messung: alle 7 Läufe 0 Überlappungen, 0 Elemente außerhalb, kein Scrollen; TV kleinste Schrift 28 px, Handy kleinste Ziele 54 px hoch, kleinste Schrift 14 px.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `tmp/pw/runde31.mjs` (Playwright, Chromium 159) | **bestanden:** 4 Leitbilder bei 1920 × 1080 / 390 × 844 plus 3 TV bei 1280 × 720; 0 Textüberlappungen, 0 Elemente außerhalb, kein Scrollen; TV minText 28 px, Handy minText 14 px, minZiel 171 × 54 px; Grund `rgb(11, 13, 16)` | `screenshots/runde-31/messung.json` |
| Farb-/CSS-Zählung (Python-Scan über `app/`, `components/`) | 83 CSS, 66.269 Zeilen, 4.661 Literale, 3.506 `var()`, 477 Verläufe, 7 Glas, 66 `fixed`, 159 `z-index`, 243 `!important`; 0 fremde Hex-Werte; 40 alte Blau-/Neon-rgb in 8 Dateien | in `plans/design-sanierung.md` Abschnitt 1 |

**Offen:** Wellen 1–7 sind noch nicht gebaut (Empfehlung: Welle 1 TV-Rahmen + `/tv/koppeln` zuerst). Klärung am echten Sony steht aus: der am TV gesehene blaue/neon-gelbe Look ist am Stand `d51677a` und in der live geladenen CSS nicht nachweisbar (0 alte Blau-Hex, live CSS farbgleich) – Welle 0 prüft Build-Version und TV-Browser-Cache. Kein Deploy/SSH; echte Geräteprüfung (Sony aus 3 m, echtes Handy) durch Nico; Runde 30 (Fernbedienungs-Verbindung) bleibt unberührt.

## Runde 30 – Die Fernbedienung erreicht den TV wirklich

Datum 23.12.2026, Branch `freebuff/stand-2026-12-22`. Kein Deploy, kein SSH. Basis `d51677a`.

**Ursache:** Die normale TV-Übersicht `components/tv/TvScreen.tsx` meldete sich weder an die Fernbedienung noch hörte sie auf `/api/tv/buehne`; mehrere TV-Seiten (`/tv/haus`, `/tv/essen`, `/tv/essen/duell`, `/tv/essen/sammlung`, `/tv/essen/[box]`, `/tv/familieparty`, `/tv/rueckblick`, `/tv/erinnerung`, `/tv/koppeln`) hatten kein `<TvPagePresence>`.

**Neu:** `TvScreen` sendet alle 1 s `/api/tv/remote/report` (Stufe `heute`/`pause`/`aus`, Titel „Haus · <Etage>“) und pollt `/api/tv/buehne` alle 400 ms; `remote.seq` übernimmt `paused`/`screenOn`, eine neue `TvStage.updatedAt` führt per `tvStagePath()` auf die passende TV-Seite, OK auf der Übersicht pausiert wie die OK-Taste am Fernseher, Bildschirm aus zeigt eine dunkle „Bildschirm aus“-Ansicht. `/api/tv/key` erlaubt `pause` und `keepController`; `executeLocalTvCommand` lässt den Steuerungsnamen dabei stehen. `<TvPagePresence>` auf allen fehlenden TV-Seiten eingebunden, Meldetakt 1000 ms. Neues `components/tv/TvControllerNotice.tsx` + `app/tv/tv-controller.css` im TV-Layout: „<Name> steuert“ 4 s, 28 px, 56 px hoch, `#0b0d10`/`#c9a227`/`#f2efe9`, unter `prefers-reduced-motion` ohne Animation; `.tvb__who` ebenfalls mindestens 56 px. `areaStep()` in `lib/tv/remote.ts`: horizontale Wische im `TvMirror` senden Bereichsbefehle (links weiter, rechts zurück, mit Umlauf); Offline-Texte „Kein Bild · <Uhrzeit>“ und „Prüfe dein Netz oder schalte den Fernseher ein.“ `TvRemote`: Status „TV aus / keine Verbindung“ / „TV zeigt <Bereich>“ / „TV zeigt Pause“ / „Bildschirm aus“, ein Ratssatz `.tvr__advice` je Zustand, `pairHintFor()` in `lib/tv/pairing.ts` für jeden Kopplungszustand. Kopplung bleibt 180 Tage (TV- und Handy-Cookie) und über Neuladen erhalten.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-30-check.mjs` | **bestanden:** Handy koppelt; `/tv` meldet sich („TV zeigt Heute“, Spiegel „Haus · Oberste Etage“, kein „TV antwortet nicht“); Neuladen von Handy und TV bleibt gekoppelt (Kekse je 180 Tage); `/tv/haus` → „TV zeigt Haus“, `/tv/essen` → „TV zeigt Essen“; Tippen pausiert den TV („TV zeigt Pause“, Rat „Weiter“, „Nico steuert“ 28 px / 56 px, `reduced-motion` ohne Animation); Wischen links → `/tv/buehne` Haushalt („TV zeigt Haushalt“, „Nico steuert“ 30 px / 56 px), rechts zurück zu Heute; Handy 0 Ziele unter 44 px; TV aus → „TV aus / keine Verbindung“ + Satz „Prüfe dein Netz oder schalte den Fernseher ein.“; Code abgelaufen → Chip, Satz und Fehler warm | `tmp/r30-check.log`, `tmp/r30-check.json` |
| `scripts/runde-29-check.mjs` | **bestanden** | `tmp/r30-runde-29.log` |
| `scripts/welle-wx-check.mjs` | **bestanden** | `tmp/r30-welle-wx.log` |
| `scripts/design-t-check.mjs` | **bestanden:** Handy 61/61 · 244/244 Zustände · TV 19/19 · 76/76 Zustände · Fehler 0 (zweiter Lauf; erster Lauf hatte bei `/tv/pack` zwei Zustände im Weiterleitungsfenster verpasst) | `tmp/r30-design-t.log` |
| `scripts/design-rs-check.mjs` | **bestanden:** Handy 61/61 · TV 19/19 · Fehler 0 | `tmp/r30-design-rs.log` |
| `scripts/design-pq-check.mjs` | **bestanden:** Konsolenseiten 56/56 · TV-Flächen 19/19 | `tmp/r30-design-pq.log` |
| `scripts/tv-welle-i-check.mjs` | **bestanden:** 42 Fälle, 0 Fehler, 0 Fehlschläge | `tmp/r30-tv-welle-i.log` |
| `npm run assets:check` | bestanden | `tmp/r30-assets.log` |
| `npx tsc --noEmit` | 0 Fehler | `tmp/r30-tsc.log` |
| `npm run build` | Exit 0 | `tmp/r30-build5.log` |
| `npm test` | 257 Testdateien, 1760 Tests grün (neu 2 Tests) | `tmp/r30-test.log` |

Screenshots: `screenshots/runde-30/` (17 Bilder: Handy 390×844, TV 1920×1080, Paare im selben Moment plus gemeinsame Vergleichsbilder `01`–`04`/`06`, `05-handy-tv-aus.png`, `04b-tv-heute-nach-rechts.png`); alle angesehen. **Offen:** kein Deploy/SSH (Merge durch den Nutzer), Prüfung an echtem Sony/Handy; die temporären Steuerhinweise überlagern auf der Bühne kurz die Kopfzeile (nur 4 s sichtbar).

## Runde 32 – Wellen 0, 1 und 2: TV-Rahmen, Koppeln, Übersicht und Haus 3D

Datum 23.12.2026, Branch `freebuff/stand-2026-12-22`, auf Runde 30 (`c8195a5`) aufgesetzt. Kein Deploy, kein SSH. Runde 30 bleibt intakt: „Nico steuert“ und der Pause-Zustand („Pausiert“ als Chip im Kopf) sind weiter sichtbar.

**Welle 0 – Klarheit:** Live `https://hausnsu.de/` liefert `cache-control: private, no-cache, no-store, max-age=0, must-revalidate`; `public/sw.js` hat keinen Cache-Zweig (`cache-control: public, max-age=0`, `last-modified: 15.12.2026`). Alle CSS-Stände seit 09.12.2026 tragen nur die feste Palette; die letzten alten Blau-/Türkis-/Neon-Werte am Stand `d51677a` stehen in `app/familieparty.css`, `app/spiele/welt/welt.css`, `components/familieparty/schleuse/*.module.css` und `components/kisten/kisten.css` (Spiel-/FamilieParty-Flächen, nicht TV). Ergebnis: Die blaue Optik ist weder im aktuellen Build noch in der Live-CSS belegbar; sie kommt entweder aus einem alten Build/Browser-Cache vor Runde 21 oder von einer offenen Spiel-/FamilieParty-Fläche. Am Sony zu klären: Build-Kennung, Cache leeren, Foto.

**Welle 1 – TV-Rahmen und Koppeln:** Neuer Rahmen `app/tv/tv-frame.css`: `.tv-shell` ist ein Grid aus Inhalt und Farbtasten-Fußzeile; die Fußzeile `.tvkeys` ist `position: static` (nicht mehr `fixed`, kein `z-index: 200`), 76 px (1920×1080) bzw. 68 px (1280×720) hoch. `TvFace` ist nur noch ein warmer Hintergrund (kein SVG, kein Rahmen, kein Wasserzeichen). `TvPairPage`/`koppeln-tv.css` neu aufgebaut wie Leitbild `tv-koppeln.html`: Marke + Uhr im Kopf, Titel, ein Satz, Code-Platte mit großem Messing-Code (1920: 208 px, 1280: 116 px), drei Schritte, Status; „Nur im TV-Modus“, „Wartet auf dein Handy“, „Fehler: kein Code“ / „Keine Verbindung“ stehen im selben Grid, ohne Überlappung. `TvColorKeys` heißt im Fuß „Farbtasten:“.

**Welle 2 – Übersicht, Bühne, Haus 3D:** `/tv` zeigt beim Öffnen zuerst das Haus 3D (HausBoard-Kopf + `Haus3dTv`, 8 s oder erste Eingabe), danach die Infos: große Heute-Karte (offene Aufgaben mit Person/Raum, „heute fällig“), drei Karten (Essen, Müll, offen je Person), Fußzeile mit Fortschritt und Punkten. `/tv/buehne`: Dock `.tvb__dock` steht als eigene Grid-Zeile im Rahmen (`position: static`), genau wie die kurzen Hinweise „Nico steuert“/Lautstärke; die Bühne `haus3d` zeigt Modell links, Räume/Geräte rechts. `/tv/uebersicht`: warme Karten, Essen-/Müll-Texte gekürzt, bei 720p kein Beschnitt. `/tv/haus`: Etagenansicht mit den neuen Farben und demselben Grid-Fuß; das Haus 3D bleibt auf `/tv` und `/tv/buehne` (die bestehende Prüfung `welle-wx-check` verlangt auf `/tv/haus` die Etagenansicht). 

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-32-check.mjs` | **bestanden:** 16 Fälle; TV 1920×1080 & 1280×720: minText 28 px, minZiele ≥ 56 px (kleinste 84×56), 0 Textüberlappungen, 0 Elemente außerhalb, 0 abgeschnitten, kein Scrollen; Koppeln: Code 208 px / „Wartet auf dein Handy“, „Nur im TV-Modus“, „Fehler: kein Code“; `/tv` Start Haus 3D dann Infos; `/tv/buehne` Haus 3D, `/tv/haus`, `/tv/uebersicht`; Handy 390×844 `/fernbedienung`: minText 16 px, minZiel 76×48 px, 0 Überlappungen, kein waagerechtes Scrollen. Farb-Scan der 11 angefassten Dateien: 0 fremde Hex-Werte, 0 alte Blau-/Türkis-/Neon-Werte, 0 `position: fixed`, 0 Wasserzeichen | `screenshots/runde-32/messung.json` |
| `scripts/tv-welle-i-check.mjs` | **bestanden:** 42 Fälle (21 TV-Flächen × 2 Auflösungen), 0 Fehler, 0 Fehlschläge; Pause bei Berührung und reduzierte Bewegung grün | `tmp/r32-welle-i.log`, `tmp/r32-welle-i.json` |
| `scripts/design-pq-check.mjs` | **bestanden:** Konsolenseiten 56/56, TV-Flächen 19/19 | `tmp/r32-design-pq.log` |
| `scripts/welle-wx-check.mjs` | **bestanden:** alle Welle-W/X-Prüfungen inkl. Kopplung am TV und Haus 3D | `tmp/r32-welle-wx.log` |
| `scripts/runde-30-check.mjs` | **bestanden:** Kopplung, TV-Übersicht, Tippen/Pause („Pausiert“ als Chip im Kopf), „Nico steuert“ sichtbar; Runde 30 bleibt intakt | `tmp/r32-check30.log` |
| `npx tsc --noEmit` | 0 Fehler | – |
| `npm test` | 257 Testdateien, 1760 Tests grün (Runde-30-Tests aus `c8195a5` enthalten) | – |
| `npm run build` | Exit 0 | – |

Screenshots: `screenshots/runde-32/` (15 Bilder: TV 1920×1080 und 1280×720, Handy 390×844; Start-Haus-3D, Infos, Koppeln-Code, Nur im TV-Modus, Fehler, Bühne Haus 3D, Heute, `/tv/haus`, `/tv/uebersicht`, Fernbedienung), alle angesehen. **Offen:** Welle 3 (gemeinsame Basis, Altdateien `tv-wave-i.css`/`tv-welle-f.css`/`tv-hb.css` ablösen), Prüfung am echten Sony/Handy durch Nico, kein Deploy/SSH.


## Runde 33 – Welle 3 (TV-Basis) und alte TV-Browser

Datum 23.12.2026, Branch `freebuff/stand-2026-12-22`, Basis `40780d1`. Kein Deploy, kein SSH.

**Ursache der alten TV-Optik:** Der Sony-Browser (Amazon Silk, altes Chromium) kennt `:has()` nicht. 36 CSS-Dateien im Projekt nutzten es; im TV-Bereich fielen dadurch z. B. `body:has(.tvstart)` und die TV-Regeln in `globals.css`/`shell.css` aus, dadurch blieben alte Regeln sichtbar. Farben im TV-CSS waren schon vorher nur die Palette (0 alte Blau-/Türkis-/Neon-Werte). `color-mix()` kam im TV-Bereich in `wochenpack.css` (17×) und `duell.css` (1×) vor, `oklch()` und `@container` nirgends.

**Welle 3 – gemeinsame TV-Basis:** Neu `app/tv/tv-base.css` (Tokens `--tv-*`/`--tvf-*`, `.tv-card`, `.tv-btn`/`.tv-btn--primary`, `.tv-chip`) als erste TV-CSS im Layout. Route-Klassen am Wurzel-Element, serverseitig: `.tv-shell.tv-route` (Layout), `tv-start` (`TvGate`), `tv-koppeln` (`TvPairPage`), `tv-buehne` (`TvBuehne`), `tv-haus` (`TvHausStage`), `tv-uebersicht` (`TvScreen`, `TvUebersicht`). `.tv-shell` trägt selbst Grund `#0b0d10` und Schrift `#f2efe9`, `position: absolute` + `top/right/bottom/left` am Rahmen, `100vh`-Rückfall vor `100dvh`, mobil (≤ 900 px) Scrollfreigabe; deshalb braucht der TV-Rahmen kein `body:has()`. `.tvstart` ist absolut im Rahmen statt `fixed`. Alter CSS-Ballast entfernt: alle `body:has()`-Regeln aus TV-Dateien und TV-Importen (`essen-tv`, `budget-tv`, `chronik-tv`, `sonntag-tv`, `familieparty-tv`, `tvstart`, `buehne`, `wochenpack` `.ktv`, `kisten` `.kkv`, TV-Blöcke in `globals.css`/`shell.css`), alte feste Farbtasten-Leiste und tote Wasserzeichen-Regeln aus `tv-welle-f.css` (−157 Zeilen) und `tv-wave-i.css` (−82 Zeilen), `color-mix()` in `wochenpack.css`/`duell.css` durch feste Palettenwerte ersetzt. Beim Nachmessen zeigte der TvGate-Code eine 6-px-Überlappung mit dem Hinweis; `.tvstart__code` hat jetzt `line-height: 1.12` (0 Überlappungen). TV-CSS behält `tv-wave-i.css` (1435), `tv-hb.css` (647), `tv-welle-f.css` (269) für die Bühnen in Welle 4; der Rest ist gelöscht.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `grep -rn ":has(\|color-mix(\|oklch(\|@container" app/tv components/tv app/design/tokens.css` | **0 Treffer** (17 CSS-Dateien) | – |
| `scripts/runde-33-check.mjs` – Scan | 17 TV-CSS-Dateien: 0 verbotene Konstrukte, 0 alte Blau-/Neon-Werte, 0 fremde Hex-Werte, 0 `position: fixed` im Rahmen; TV-Importe: 0 TV-`:has()`/Mischfunktionen | `screenshots/runde-33/messung.json` |
| `scripts/runde-33-check.mjs` – CSS-Parser-Test | Parser entfernt wie alter Chromium **1006 `:has`-Regeln, 647 `color-mix`-Deklarationen** aus 415 ausgelieferten CSS-Antworten; **43 TV-Fälle** (21 Flächen × 2 Auflösungen + Infos nach Haus 3D) alle grün: Grund `rgb(11, 13, 16)` (dunkel), 0 helle Blau-/Neon-Hintergründe, 0 `fixed`-Rahmen (auch 0 `fixed` überhaupt in der Hülle), minText 28 px, kleinste Ziele 84×56 px, 0 Textüberlappungen, 0 abgeschnitten, 0 außerhalb, kein Scrollen | `screenshots/runde-33/messung.json` |
| Handy 390×844 (`/fernbedienung`) | grün: minText 16 px, kleinste Ziele 76×48 px, 0 Überlappungen, kein waagerechtes Scrollen | `screenshots/runde-33/messung.json` |
| `scripts/runde-32-check.mjs` | **bestanden:** 16/16 Fälle, Farb-Scan 0/0/0/0 | `tmp/r33-r32check.log` |
| `scripts/tv-welle-i-check.mjs` | **bestanden:** 42/42 Fälle, 0 Fehler | `tmp/r33-wellei.log` |
| `scripts/design-pq-check.mjs` | **bestanden:** Konsolenseiten 56/56, TV-Flächen 19/19 | `tmp/r33-design-pq.log` |
| `scripts/runde-30-check.mjs` | **bestanden** (Fernbedienung/Pause unverändert) | `tmp/r33-check30.log` |
| `scripts/welle-wx-check.mjs` | **bestanden** | `tmp/r33-welle-wx.log` |
| `npx tsc --noEmit` | 0 Fehler | – |
| `npm run build` | Exit 0 | `tmp/r33-build.log` |
| `npm test` | 257 Testdateien, 1760 Tests grün | – |

Screenshots: `screenshots/runde-33/` (17 PNG: 12 TV-Flächen bei 1920×1080, 3 bei 1280×720, `/tv`-Infos nach Haus 3D, Handy-Fernbedienung 390×844; TV-Bilder mit dem gefilterten CSS für alte Browser aufgenommen). Angesehen: `/tv`-Start, `/tv`-Infos, Koppeln, `/tv/haus`, `/tv/kisten`, Haus 3D, Handy-Fernbedienung. **Offen:** Prüfung am echten Sony durch Nico (kein SSH/Gerät); Welle 4 (Handy-Fernbedienung und restliche TV-Bühnen: `essen`, `duell`, `kisten`, `chronik`, `budget`, `muell`, `sonntag`, `woche`, `zug`, `familieparty`, `wochenpack`); allgemeine Welle-3-Auflösung von `globals.css`/`fundament.css`/`shell.css` für Konsolenseiten (dort noch `:has()`/`color-mix()` außerhalb TV).


## Runde 34 – Welle 4: Handy-Fernbedienung und restliche TV-Bühnen

Die Handy-Fernbedienung ist nach `plans/prototypen/handy-fernbedienung.html` neu gebaut: dunkler Grund `#0b0d10`, Messing `#c9a227`, warmes Licht `#f2efe9`, Sekundärgrau `#9aa3ad`; oben Zustand und Rat, Karte „Am Fernseher“ mit Bereich/Meta/Uhr, ruhige Steuerfläche mit 56-px-Tasten und 78-px-Steuerkreuz (OK rund in Messing), darunter die Bereiche, „Mehr“ aufklappbar. `app/fernbedienung/fernbedienung.css` wurde komplett ersetzt (2192 → ~830 Zeilen), `TvRemote.tsx` nutzt keine `hb-*`-Klassen mehr; Kopplung, Pause/Weiter, Bild aus, Zug, Schalter und Offline-Zustände bleiben unverändert. Foto: `screenshots/runde-34/runde-34-handy-fernbedienung-verbunden-390x844.png`.

Die übrigen TV-Bühnen nutzen die gemeinsame Basis (`tv-base.css`: `.tv-card`, `.tv-btn`, `.tv-chip`, `--tv-*`); die Welle-4-Schicht in `tv-frame.css` vereinheitlicht Karten, Knöpfe, Chips, Kopfzeilen und Fokus. `tv-welle-f.css` (269 Zeilen) ist gelöscht, die gemeinsamen Regeln stehen in `tv-base.css`; `tv-wave-i.css` schrumpfte von 1435 auf 1369 Zeilen. `tv-hb.css` bleibt für die hb-Bausteine in TV-Seiten. Alle TV-CSS bleibt frei von `:has()`, `color-mix()`, `oklch()` und `@container`.

Konsolenseitig ist kein `body:has()` mehr im ausgelieferten CSS: Routenklassen setzt `lib/routeTags.ts` per Inline-Skript vor dem Inhalt und `AppFrame` bei jedem Wechsel; die übrigen `:has()`-Regeln (Essen, Haus, Abend, Verwalten, Einstellungen, FamilieParty, Spiele) wurden auf Klassen, Nachbarselektoren und `body.r-*` umgestellt, alle `color-mix()`-Werte durch feste Paletten-/Statusfarben ersetzt.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-34-check.mjs` | **41/41 grün** (Handy 390×844 + 20 TV-Flächen × 1920×1080/1280×720), Alt-Browser-Parser: 0 zu entfernende Regeln; Scan: 0 `:has()`/`color-mix()`/`oklch()`/`@container`, 0 `body:has()`, 0 Blau/Neon, 0 `fixed` im Rahmen; Handy minText 16, Ziel 75×48; TV minText 28, Ziel ≥ 56, 0 Überlappung/abgeschnitten/außerhalb/Scroll | `screenshots/runde-34/messung.json` |
| `scripts/runde-32-check.mjs` | 16/16 bestanden | `tmp/r32.log` |
| `scripts/runde-33-check.mjs` | 43/43 bestanden | `tmp/r33.log` |
| `scripts/tv-welle-i-check.mjs` | 42/42 bestanden | `tmp/tvi.log` |
| `scripts/design-pq-check.mjs` | 56/56 + 19/19 bestanden | `tmp/pq.log` |
| `scripts/runde-30-check.mjs` | bestanden | `tmp/r30c.log` |
| `scripts/welle-wx-check.mjs` | bestanden | `tmp/wx.log` |
| `npx tsc --noEmit` / `npm run build` / `npm test` | 0 Fehler / Exit 0 / 1760 Tests grün | – |

**Offen:** Prüfung am echten Sony und echten Handy (kein SSH/Gerät); Welle 5 (Start, Tag, Haus, Essen, Spiele, Mehr am Handy); letzte Altregeln in `tv-wave-i.css`/`tv-hb.css` und Altfarben in Spiele-/FamilieParty-Modulen (Welle 6).


## Runde 35 – Welle 5: Handy-Seiten, allen voran der Start

Der Start zeigt beim Öffnen zuerst das Haus in 3D: `components/start/StartHouse.tsx` lädt dieselbe Szene wie am TV und unter `/haus/3d` (eine Ebene, ohne Beschriftung, sparsam, mit SVG-Rückfall ohne WebGL). Die Familie steht als kleine Figuren am Haus, mit Namen und Wochenpunkten; die führende Person trägt Messing. Warmes Licht liegt über der Szene, Messing bleibt feiner Akzent. Darunter stehen höchstens zwei ruhige Zeilen („Heute“, „Offen“) statt der alten drei Karten. Fotos: `screenshots/runde-35/runde-35-start-390x844.png` und `runde-35-start-ruhig-390x844.png`.

`/tag`, `/haus`, `/essen`, `/spiele` und `/mehr` nutzen dieselbe Handy-Basis wie die Fernbedienung aus Runde 34 (`app/handy-welle5.css`): eine Kopfzeile, ein Kartenstil, ein Rhythmus, Text ab 16 px, Ziele ab 48 px, nur die vier Farben `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`. Der Erledigt-Knopf auf `/tag` steht im Fluss der Karte, damit er keinen Text mehr verdeckt. Auf `/haus` sind die Räume ein ruhiges Zweispalten-Raster; auf `/spiele` ist der Schnellstart eine Zeilenliste; auf `/mehr` eine Spalte ohne doppelte Überschrift. Übergänge und Press-Feedback sind ruhig; `prefers-reduced-motion` stoppt Figuren, Zeilen und Übergänge. Kein `:has()`, kein `color-mix()`, kein `oklch()`, kein `@container`.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-35-check.mjs` | 6/6 Seiten grün: minText 16, kleinstes Ziel 48 px, 0 Überlappungen, 0 abgeschnitten, 0 außerhalb, kein Querscrollen, Grund `rgb(11, 13, 16)`, 0 Blau/Neon; Start mit 3D-Canvas, 3 Figuren, 2 Zeilen; reduced-motion grün; 86 CSS-Dateien: 0 Verbotenes, 0 Altfarben in Welle-5-Dateien | `screenshots/runde-35/messung.json` |
| `scripts/design-pq-check.mjs` | bestanden (Konsolenseiten 390×844, TV 19/19) | `tmp/r35-design-pq.log` |
| `scripts/runde-32/33/34-check.mjs` | 16/16 · 43/43 · 41/41 | `tmp/r35-r32.log`, `tmp/r35-r33.log`, `tmp/r35-r34.log` |
| `scripts/tv-welle-i-check.mjs`, `runde-30-check.mjs`, `welle-wx-check.mjs` | 42/42 · bestanden · bestanden | `tmp/r35-tvi.log`, `tmp/r35-r30.log`, `tmp/r35-wwx.log` |
| `tsc` / `build` / `npm test` | 0 / 0 / 257 Dateien, 1760 Tests grün | – |

**Offen:** echtes Handy (kein Gerät/SSH); Welle 6 (Spiele/FamilieParty-Flächen und die 36 verbliebenen alten Blau-/Türkiswerte in den übrigen Modulen); alte Essens-Zusatzschichten bleiben als Altbestand.


## Runde 36 – Welle 6: Spiele- und FamilieParty-Flächen, Restfarben weg

Alle Altfarben der Welle-6-Dateien sind entfernt: `app/familieparty.css`, `app/spiele/welt/welt.css`, alle FamilieParty-Module, `app/globals.css`, `components/ui/hb/hb.css`, `app/design/tokens.css`, `app/mein-verlauf/mein-verlauf.css` und `components/settings/passkeySettings.css` nutzen nur noch `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad` (Flächen als rgba). Der Scan `scripts/runde-36-scan.mjs` zeigt vorher 39 Altwerte und 475 Fremdfarben, nachher 0 und 0. `app/design/tokens.ts` (Quelle der Tokens), `FP_PALETTE`, die 80 erzeugten FamilieParty-SVGs und die 3D-Brettfarben sind auf dieselbe Palette umgestellt; 13 ungenutzte alte Dateien unter `public/assets/familieparty/` sind gelöscht.

`app/handy-welle6.css` bringt `/spiele/solo`, `/familieparty/brett` und `/familieparty` (Handy) auf die Welle-5-Basis (Kopf, Karte, Rhythmus, Druckfeedback, reduced-motion). `/tv/familieparty` nutzt `app/tv/tv-base.css` mit Kopf/Inhalt/Fuß, 28-px-Text und 56-px-Zielen; `/tv/kisten` bleibt auf der TV-Basis. `/tv/spiele` existiert nicht (404) und wird als fehlend geführt.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-36-scan.mjs` | vorher 39 Altfarben / 475 Fremdfarben; nachher **0 / 0** (87 CSS-Dateien, 21 strenge Dateien) | `tmp/r36-scan-before.json`, `tmp/r36-scan-after.json` |
| `scripts/runde-36-check.mjs` | **6/6 Seiten grün** (4× 390×844, 2× 1920×1080): 0 Überlappungen, 0 abgeschnitten, 0 außerhalb, 0 Querscrollen; Handy minText 16 px / Ziel 44 px, TV minText 28 px / Ziel 56 px; 80/80 SVGs palettenrein; Alt-Engine-UA 6/6; reduced-motion grün | `screenshots/runde-36/messung.json` |
| `scripts/runde-35-check.mjs` | 6/6 Seiten grün | `screenshots/runde-35/messung.json` |
| `scripts/runde-32-check.mjs` | 16/16 bestanden | `tmp/r36-c32.log` |
| `scripts/runde-33-check.mjs` | 43/43 bestanden | `tmp/r36-c33.log` |
| `scripts/runde-34-check.mjs` | 41/41 bestanden | `tmp/r36-c34.log` |
| `scripts/tv-welle-i-check.mjs` | 42/42 bestanden | `tmp/r36-tvi.log` |
| `scripts/design-pq-check.mjs` | Konsolenseiten + TV 19/19 bestanden | `tmp/r36-pq.log` |
| `npx tsc --noEmit` / `npm run build` / `npm test` | 0 Fehler / Exit 0 / 257 Dateien, 1760 Tests grün | – |

**Offen:** Prüfung am echten Sony und echten Handy (kein Gerät/SSH); `/tv/spiele` fehlt als Route; Altfarben in Bestandsdateien außerhalb von Welle 6 (z. B. `app/(shell)/shell.css`, `app/packs/packs.css`, `components/welt/wo-liegt-was.css`) bleiben für eine spätere Runde.


## Runde 37 – Welle 7: Sprache, Barrierefreiheit und Tempo

Teil 1 ist mit dieser Runde auf den sichtbaren Flächen sprachlich, barrierefrei und im Tempo abnehmbar. 70 Texte in 33 Dateien sind auf kurz, ruhig, Du-Form und einen Satz mit Vorfall + nächstem Schritt gezogen; 0 doppelte Hinweise auf Start, `/fernbedienung`, `/familieparty/brett` und `/tv`. Leere Zustände nennen eine Aktion. Tastatur-Durchlauf auf 7 Handy- und TV-Flächen grün (Fokus sichtbar, Namen für Bedienelemente und Symbole, Escape führt zurück). Drei Live-Stellen sind angesagt: Punkte (`.start__livetext`), TV-Status (`.tvr__status`), Kopplung (`.tvr__statechip`). Kontrast: 0 Verstöße, Text min. 5,34:1, große Schrift min. 5,35:1.

Tempo: Das 3D-Haus lädt erst nach `load` + Idle; die zwei Textzeilen und Figuren stehen vorher. Start-Daten und Fernbedienungsdaten laden parallel, `readGuestControl` wird nicht mehr doppelt gelesen, `Inter_Tight` wird nicht mehr vorgeladen. Median aus 3 Läufen: Start TTFB 12→8 ms, FCP 152→68, DCL 89→43, LCP 208→116; `/fernbedienung` TTFB 15→7, FCP 124→60, DCL 100→35, LCP 124→60.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-37-check.mjs` | 0 Fehler; 70 Texte, 0 Dubletten, Tastatur 7/7, Kontrast 0 Verstöße, 3D lädt nach | `screenshots/runde-37/messung.json` |
| `runde-32/33/34/35/36`, `design-pq`, `tv-welle-i` | 16/16 · 43/43 · 41/41 · 6/6 · 6/6 · bestanden · 42/42 | `tmp/r32-check.log` … `tmp/tvi-check.log` |
| `tsc` / `build` / `npm test` | 0 / 0 / 257 Dateien, 1760 Tests grün | `tmp/test-r37.log` |

**Offen:** echtes Sony/Handy (kein Gerät/SSH); Kontrast über berechnete CSS-Farben statt Canvas-Pixel; weitere API-/Nebenseitenmeldungen; `/tv/spiele` 404; Root-Bundles unverändert.
