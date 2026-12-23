# Runde 24 – Welle T (Feinzustände) + offene Reste aus Runde 23

Ziel: Keine Fläche zeigt rohe oder leere Zustände; Spielbildschirme und Sonderkarten sind auf hb-Bausteinen/Symbolen; fehlende Spielassets sind ersetzt; lange Gerichtnamen bleiben lesbar.

## Abnahme
- Feinzustände-Prüfskript: alle 61 Handy-Seiten und 19 TV-Bühnen je in Laden, Leer, Fehler, Erfolg; Messwerte in `tmp/r24-design-t.log` (Seitenzahl, Zustände je Seite, Überlappungen, kleinste Schrift, kleinste Ziele, waagerechtes Scrollen).
- `scripts/tv-welle-i-check.mjs` 32 Fälle 0 Fehler, `scripts/design-pq-check.mjs` grün, `scripts/design-rs-check.mjs` 61/61 + 19/19, `npm run assets:check` grün.
- Screenshots `screenshots/design-t/`: vorher/nachher je Zustand (Handy 390×844, TV 1280×720) plus `/spiele` vorher/nachher; Nachher-Bilder selbst ansehen.
- `npx tsc --noEmit`, `npm run build`, `npm test` grün.
- Design-Bibel um Runde 24 ergänzen; ein Commit auf `freebuff/stand-2026-12-22`, Push, kein Deploy.

## Arbeitspakete
1. **Hb-Zustände + Prüfschicht (ich):** `Laden` mit ruhigem Skelett, `Leer`/`Fehler`/`Erfolg` mit klaren Texten/Aktionen; globaler Zustandswechsler `?zustand=laden|leer|fehler|erfolg` (nur Admin) für Messung und Screenshots; `scripts/design-t-check.mjs`.
2. **Echte Zustände an Einsatzstellen:** `loading.tsx`/`error.tsx` mit „Nochmal“ (Handy + TV), Heute ohne Aufgaben, Müll ohne Termine, leerer Einkauf, kein Essen im Wochenpack, TV ohne Kopplung, falscher Code; Erfolg mit Taler-/Punkte-Rückmeldung.
3. **Spielbildschirme:** FamiliePartyTv/Pad, SofortTv/Pad, RoomTv, PackTv, WeekTv, WeltTv, WoLiegtWasTv auf hb-Knöpfe/Karten/Symbole; Gamepad-CSS nur noch für Spielfeld.
4. **Sonderkarten:** RoomList, HouseBoard, Haus3dPhone, WorldDiorama-Steuerknöpfe auf hb-Bausteine/Symbole.
5. **Assets:** fehlende `familieparty3d`-Dateien (Welle F/G) als eigene GLB/LOD/Generator-Dateien erzeugen, damit `assets:check` grün ist; Spiel-Cover für Quiz, Reaktion, Wer bin ich als eigene SVGs (640×360 und 1280×720, feste Palette) statt KI-Bilder; `/spiele` zeigt echte Bilder.
6. **Textumbruch:** TV-Sammlung und `/essen/sammlung` zeigen lange Gerichtnamen mit fester Zeilenzahl und lesbarer Schrift.

## Regeln
- Palette unverändert `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`; kein Neon, kein Glas, keine Emojis, keine fremden Icons.
- Keine neuen Abhängigkeiten, keine KI-Bilder, keine zweite Styleguide-Seite.
- Server bleibt autoritativ; Oberflächentexte deutsch, Du-Form, kurz.
