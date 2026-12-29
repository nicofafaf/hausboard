# Runde: TV-Prüfskripte wieder grün (Übersicht und Erreichbarkeit)

Ziel: Die zwei veralteten TV-Prüfskripte an den aktuellen Stand anpassen und
in `npm run check:tv` aufnehmen, damit am Ende keine roten Punkte offen
bleiben. Design-Regeln und die übrigen Prüfskripte bleiben unverändert.

## 1. `scripts/tv-uebersicht-start-check.mjs`

Der Start der Übersicht ist seit der TV-Leiste 76 px tiefer:
`body.has-tvbar .tvka { top: 76px; height: calc(100dvh - 76px) }`. Das Keyart
beginnt also unter der Leiste; bei 1280×720 überdeckt die erste Kartenreihe
die Pill „28 Aufgaben offen“ um 46 px (bei 1920×1080 bleibt sie frei).

- `hintergrundDeckt`: erwartet das Keyart jetzt ab `y = barH` mit Höhe
  `innerH − barH` (gemessen: 1280 → 0/76/1280/644, 1920 → 0/76/1920/1004).
- `geometrie`/`kartenFrei`: misst die Leistenhöhe (`.tvbar`) mit und erwartet
  das aktuelle Layout: Pill ab `barH`, erste Reihe überdeckt die Pill um
  höchstens `barH`, Reihen geordnet und ganz im Bild, aktive Karte steht
  mindestens 16 px über ihrer Reihe (Reihe 2 unterhalb von Reihe 1).
  Gemessen 1280: Pill 337–395, Reihe 1 349–549, Reihe 2 575–698, aktiv
  323–539; 1920: Pill 432–490, Reihe 1 616–890, Reihe 2 918–1048, aktiv
  584–880. Kein Umbau am Layout.
- Kopfkommentar und Messwerte (`leiste`, `ueberstand`) nachgezogen.

## 2. `scripts/tv-erreichbarkeit-check.mjs`

Der alte Schritt „Start → Karte TV → /tv/uebersicht“ gibt es nicht mehr: `/tv`
ist jetzt die Haushalts-Übersicht mit sechs Ansichten und einer Kartenreihe
(Heute → Bühne, Alltag → Müll, Küche → Essen, Spiele → Spiele, Haus → Haus,
dazu „Lobby öffnen“). `/tv/uebersicht` trägt selbst keine Karte mehr auf dem
Start und wird über die Navigation (URL bzw. Fernbedienung `goto`) geöffnet;
die TV-Leiste oben trägt auf jeder Unterseite die fünf Bereiche.

Die Prüfung je Breite (1280×720, 1920×1080):
1. **Start /tv**: sechs Ansichten in der Fußzeile, Pfeil rechts/links wechselt
   die Ansicht (Heute → Woche → Heute), „Karten“ zeigt die fünf Bereichskarten
   mit Titel und Ziel und „Lobby öffnen“ (`/tv/lobby`), Pfeil runter + Enter
   öffnet Alltag (`/tv/muell`). Dort trägt die TV-Leiste die fünf Bereiche;
   Fokus auf „Haus“ + Enter führt zu `/tv/haus`.
2. **Übersicht /tv/uebersicht** (als Navigationsziel geöffnet, 12 Karten):
   die sieben Karten der zweiten Reihe (Offen, Sonntag, Erinnerung, Pack, Zug,
   Budget, Chronik) per Pfeil + Enter öffnen, mit Esc zurück zur Übersicht;
   einmal Backspace statt Esc. Nach dem Zurück setzt die Prüfung den Fokus
   wieder auf die aktive Karte (der Next-Router stellt die Übersicht aus dem
   Zwischenspeicher wieder her; wie beim ersten Öffnen liegt der Fokus sonst
   nicht mehr auf einer Karte).
3. **Spiele → Rückblick** wie bisher (Esc und Backspace zurück zu Spiele).
4. **Abdeckung** aus der echten Navigation: Ziele der Kartenansicht, der
   TV-Leiste und der Übersichtskarten. Alle 15 TV-Seiten sind dabei
   (`fehlend: []`); `/tv/offen` steht auf der Übersicht. `/tv/uebersicht` ist
   das Navigationsziel (`aufStart: false`, `aufUebersicht: true` über die
   Ruhebildschirm-Karte) und wird im Bericht so ausgewiesen.

## 3. App-Fix, der beim Prüfen auffiel: Rückweg ohne Kartenfokus

Auf `/tv/offen` (kein fokussierbares Element) und auf `/tv/erinnerung` mit
0 Karten lief der Rückweg doppelt: `TvKeys` (Fenster-Listener, im Layout
früher angemeldet) öffnete fest `/tv/buehne`, die Seite selbst rief zusätzlich
den gemerkten Rückweg (`useTvKeyartBack` → `router.back()`). Unter
`/tv/uebersicht` stand dann nach Esc die Bühne.

- `components/tv/TvKeyart.tsx`, `TvOffenStart.tsx`, `TvReminder.tsx`: die
  Fenster-Listener für Esc/Backspace laufen jetzt in der Capture-Phase und
  stoppen die Weitergabe (`stopPropagation`), damit der Seiten-Rückweg Vorrang
  vor dem allgemeinen `TvKeys`-Zurück hat. Fokus auf einer Karte (React-`onKeyDown`)
  bleibt unverändert.

## 4. `npm run check:tv`

- `tv-uebersicht-start-check` und `tv-erreichbarkeit-check` stehen in `CHECKS`
  (mit `states: { TV_STATE: "tv" }`, wie `tv-spieluebergang-check`), damit sie
  nicht wieder still veralten: 18 Prüfungen statt 16.

## 5. Prüfungen

- `npx tsc --noEmit` 0, `npm run build` 0.
- `tv-uebersicht-start-check`: 1920×1080 und 1280×720 grün (12 Karten,
  Skala 1,08, Schrift 28 px, Ziel 87×56 bzw. 83×56 px, Kontrast 7,61:1,
  Scroll = Viewport, Keyart unter der Leiste, Pill-Überstand 46 px ≤ 76 px,
  Rückweg Esc/Backspace → `/tv`).
- `tv-erreichbarkeit-check`: 1280×720 und 1920×1080 grün (Start, TV-Leiste,
  sieben Karten mit Esc/Backspace, Rückblick, Abdeckung 15/15, keine Lücke;
  1:29 min).
- `npm run check:tv`: siehe Abschlussbericht (18 Prüfungen).

## Offen

- `/tv/uebersicht` hat auf dem neuen Start keine sichtbare Karte und keinen
  Link mehr aus der Fernbedienung (die vierte Haus-Aktion „Übersicht“ wird von
  `tvSubs.slice(0, 3)` abgeschnitten); erreichbar ist sie über URL bzw. den
  `goto`-Weg der Fernbedienung. Soll sie vom Sofa aus erreichbar sein, braucht
  sie einen sichtbaren Einstieg (eigene Runde).
- `screenshots/tv-spieluebergang/` legt `tv-spieluebergang-check` neu an
  (nicht versioniert, wie bisher).
