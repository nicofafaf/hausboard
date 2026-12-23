# Abnahme Teil 1 – Design-Ausbau Wellen N–U (Runde 25, Welle U)

- **Datum:** 23.12.2026
- **Gegenstand:** Design-Ausbau Teil 1, Wellen N–U (Artifact `01a2a22c-12c9-7419-9df8-4f29c75c1f89`)
- **Code-Stand:** `c4dc1b3` (Runde 24) + Runde 25 auf Branch `freebuff/stand-2026-12-22`
- **Prüfumgebung:** Produktions-Build (`.next/standalone`) auf `http://127.0.0.1:3012`, Chromium 1255 per Playwright, Handy 390 × 844, TV 1280 × 720 (TV-Checks zusätzlich 1920 × 1080), QA-Datenbestand. **Kein echtes Handy, kein echter Fernseher.**
- **Belege:** `tmp/r25-abnahme.log` (Skripte mit Datum), `tmp/r25-after.log`, `tmp/r25-pair.log`, `screenshots/abnahme-1/`

## Urteil

**Nicht fertig.**

Der Code-Stand ist stabil, alle automatischen Prüfungen sind grün und die im Code lösbaren Befunde sind behoben. Für „fertig“ fehlen aber drei Dinge, die nicht schöngeredet werden:

1. **TV-Sammlung (`/tv/essen/sammlung`):** Gerichtnamen werden nach zwei Zeilen abgeschnitten. Die Datenbank hat 2742 Gerichte mit durchschnittlich 45,1 und bis zu 85 Zeichen; ins 7×3-Raster bei 28 px passen nur rund 18 Zeichen pro Karte. Die Aussage aus Runde 24, dort stehe der volle Name, stimmt nicht. Das ist ohne Umbau des Rasters (weniger Karten pro Seite) nicht lösbar und bleibt offen.
2. **Nicht alle Flächen sind im Standardlauf sichtbar:** Bestimmte Dialoge, Pack- und Spielschirme (u. a. `packs.css`, `dishsheet.css`, `quickTask.css`, `world-diorama.css`, `familieparty*`, `securityGate.css`) enthalten weiter kleine CSS-Schriftwerte (< 14/16 px). Ob sie im geöffneten Zustand sichtbar werden, ist nicht für alle geprüft.
3. **Echte Geräte fehlen:** Lesbarkeit aus drei Metern, Wischen und Dock am echten TV, Notch/Safe-Area und Daumenbedienung am echten Handy sowie echtes Funk-Offline sind nur im Browser emuliert, nicht am Gerät geprüft (Prüfliste unten).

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
| `/tv/essen/sammlung` | Befund teilweise behoben: Unterlängen und Seitenwechsel korrigiert; lange Namen bleiben gekürzt (offen) |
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

## Offene Punkte

1. **`/tv/essen/sammlung` – lange Gerichtnamen bleiben nach zwei Zeilen gekürzt.** Im 7×3-Raster mit 28 px sind etwa 18 Zeichen pro Karte lesbar; 2742 Gerichte haben im Schnitt 45,1 Zeichen (maximal 85, z. B. „Koshari aus Reis, Linsen, kleinen Nudeln, Kichererbsen, Tomatensauce und Röstzwiebeln“). Die Karten zeigen deshalb weiter Ellipsen wie „Adas Polo – Rei…“; `design-pq-check` meldet dort 8 abgeschnittene Textboxen als Hinweis (vorher 36, nach der Korrektur der Stufe/Zeit). Ein vollständiger Name braucht eine andere Aufteilung (z. B. 4 Spalten × 2 Reihen mit 8 Karten je Seite). Das ist eine Designentscheidung, keine Runde-25-Korrektur. Die Seitenanzeige und das Blättern sind jetzt korrekt.
2. **Sehr lange Namen in `/tv/essen/alltag` und `/essen/kisten/alltag`:** Die Wort-Hartkürzung ist entfernt; Namen über 46 Zeichen (TV-Karte) bzw. 60 Zeichen (TV-Überschrift) werden an der Wortgrenze mit Ellipsis gekürzt. Auf dem Handy sind zwei Zeilen fest; sehr lange Namen bleiben dort gekürzt. Vollständige Namen für alle 2742 Gerichte sind mit dem bestehenden Kartenlayout nicht möglich.
3. **Kleine CSS-Schriftwerte in versteckten Modulen:** `app/packs/packs.css`, `app/essen/sammlung/kochbuch.css` (DishSheet), `components/*quickTask*`, `components/welt/world-diorama.css` und `familieparty*` enthalten weiter rohe px/rem-Werte unter 14/16 px. Am Handy zieht `components/shell/TextFloor.tsx` jedes Element mit Text unter 16 px nach dem Laden auf 16 px; die Standardläufe messen auf allen 61/19 Seiten 16 px bzw. 28 px. Geöffnete Dialoge/Spielschirme (Pack-Reiß-Overlay, DishSheet, QuickTask, FamilieParty-Spielschirme) wurden nicht flächendeckend durchgeklickt; das muss am Gerät bzw. in einer eigenen Spielrunde geprüft werden. (`securityGate.css` ist in Runde 25 bereinigt.)
4. **Abdeckungslücke im bestehenden TV-Skript:** `scripts/tv-welle-i-check.mjs` prüft 32 Fälle = 16 Bühnen × 2 Auflösungen. Nicht enthalten sind `/tv/essen/alltag`, `/tv/essen/duell`, `/tv/essen/sammlung`, `/tv/rueckblick`, `/tv/familieparty` sowie die Weiterleitungen; diese fünf hat diese Abnahme mit `design-pq-check` (19/19) und eigenen Messungen/Screenshots geprüft. Eine Erweiterung des Skripts auf alle 19 Bühnen steht aus.
5. **Kontrast-Hinweise:** `tv-welle-i-check` meldet weiter `lowContrast kkv__draw` in den Kisten; das ist ein Fehlalarm durch einen Gradient-Hintergrund (Text `#0b0d10` auf Messing). In der TV-Sammlung hat die Fußzeile `rgba(242,239,233,0.48)` auf `#0b0d10` etwa 4,47:1; bei 28 px greift die Großtext-Schwelle 3:1, sie ist trotzdem bewusst als Hinweis notiert.
6. **Echte Leerzustände im QA-Bestand nicht erreichbar:** `/heute` (keine Aufgaben), `/muell` (keine Termine), `/meine` (nichts offen), `/kalender` (Gast ohne Einträge) und `/woche` (leere Gruppe) sind im QA-Bestand nicht oder nur als Gast erreichbar. Texte und Aktionen sind im Code ergänzt; die echte Anzeige mit leeren Daten ist am Gerät/datenleer zu prüfen.
7. **Design-Bibel:** Der Satz aus Runde 24 „TV-Sammlung zeigt den vollen Namen mit festem Umbruch auf zwei Zeilen“ war nicht korrekt und ist in der Runde-25-Ergänzung klargestellt.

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
