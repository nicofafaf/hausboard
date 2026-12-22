# Runde 13: Design-Pass Welle A + B

## Gebaut

- `app/design-system.css` (zuletzt im Root-Layout geladen): Tokens für Farben (`#0b0d10`, `#12161c`, `#1e252e`, `#c9a227`, `#f2efe9`, `#9aa3ad`), Abstände 4/8/12/16/24/32/48, Radien, Schatten, Übergänge; Bausteine `.hb-btn` / `.hb-btn--primary` / `.hb-btn--secondary`, `.hb-card`, `.hb-chip`; verbindlicher Fokusring 3 px Messing, 4 px Abstand, weicher Schein. Bestehende `.btn`, `.btn--quiet`, `.btn--ghost`, `.chip`, `.panel`, `.settings-card` zeigen auf dieselben Werte.
- Farben: alle gelben/neon/fremdfarbigen Hex-Werte in `app/` und `components/` auf die sechs Tokens umgestellt (165 + 324 + 1081 Ersetzungen); außerhalb von `design-system.css` bleibt kein Hex-Wert außerhalb der Palette.
- `/fernbedienung` (Welle B): eigene TV-Fassung ab 1200 px. Ungelpariert links „TV steuern“ mit Bildschirm-Symbol und einem Satz, rechts Kopplung; sechs Ziffern-Kästchen mit Messing-Rahmen am aktiven Feld, ein Primärknopf „Koppeln“, Status „Nicht gekoppelt“, Hinweis „Der Code steht am Fernseher.“ Gekoppelt: TV-Bild oben, Dock darunter (Steuerkreuz, Bereiche, TV-Ansichten, Wiedergabe, Aufgaben, Schalter). Handy: drei Schritte, 16-px-Text, 48-px-Ziele.
- TV-Fernbedienung: räumliche Pfeiltasten-Navigation über alle sichtbaren Ziele, Enter aktiviert, Escape/Backspace führt zurück zum Start; `TvMirror` ist in der TV-Fassung nicht fokussierbar, damit die Pfeiltasten im Dock bleiben.
- `app/tv/layout.tsx` unverändert.

## Messwerte (s. `screenshots/design-a-b/messwerte.json`)

Ungelpariert: 1920×1080 / 1280×720: min. Text 32 px, min. Ziel 112×48 px, kein Scrollen, 8 fokussierbare Elemente, Reaktion auf „Koppeln“ 172/93 ms; 390×844: min. Text 16 px, min. Ziel 51×64 px, kein Scrollen, 8 fokussierbar, 3 Schritte, Reaktion 109 ms.
Gekoppelt: 1920×1080 / 1280×720: min. Text 32 px, min. Ziel 68×56 px, kein Scrollen, 33 fokussierbare Elemente; 390×844: min. Text 16 px, min. Ziel 76×48 px, 35 fokussierbar (Handy scrollt). Erfolgreiche Kopplung bis TV-Ansicht sichtbar: 309 ms.

## Prüfungen

- `npx tsc --noEmit`: 0 Fehler; `npm run build`: Exit 0; `npm test`: 241 Dateien, 1697 Tests grün.
- Fokus-Audit per Tastatur auf `/einstellungen` (15 Ziele) und `/` (16 Ziele): alle mit `3px solid rgb(201, 162, 39)`, Offset 4 px, Schein.
- Tastaturtest 1920×1080: Tab → Start, Tab → Ziffer 1, „123456“ verteilt sich, Pfeil runter → Koppeln, Enter → Fehlermeldung, Escape → `/`.

## Design-Check übrige Seiten

- **Gelb außer Messing:** keins mehr als Farbwert (Hex-Scan: 0 Werte außerhalb der sechs Tokens). Ein `--fp-gold` in `app/familieparty.css` (z. B. Z. 3076) nutzt bereits `#c9a227`.
- **Fokusring:** global in `design-system.css`; lokale `outline: none`-Regeln werden per `!important`-Fokusring übersteuert: `app/(shell)/shell.css:23`, `:2556`, `app/globals.css:2110`, `app/wochenpack.css:152`, `app/haus/haus.css:125`, `:1645`, `app/tv/buehne/buehne.css:1030`, `components/welt/world-diorama.css:94`, `:359`, `:464`.
- **Radien/Abstände außerhalb des Rasters (offen, nicht umgebaut):**
  - `gap: 10px` (270×), z. B. `app/fundament.css:300`, `app/wochenpack.css:1289`, `app/wochenpack.css:1471`
  - `gap: 6px` (216×), z. B. `app/wochenpack.css:46`, `app/wochenpack.css:95`
  - `gap: 2px` (120×), z. B. `app/wochenpack.css:1024`, `app/familieparty.css:238`
  - `padding: 10px` (118×), z. B. `app/wochenpack.css:1686`, `app/familieparty.css:239`
  - `border-radius: 14px` (81×), z. B. `app/fundament.css:164`, `app/familieparty.css:241`
  - `border-radius: 10px` (64×), z. B. `app/wochenpack.css:413`, `app/wochenpack.css:786`
  - `border-radius: 18px` (52×), z. B. `app/familieparty.css:565`, `app/familieparty.css:1812`
  - `padding: 14px` (55×), z. B. `app/wochenpack.css:1701`, `app/familieparty.css:290`
- **Emojis (Bestand, Spielinhalte, nicht angefasst):** `components/spiele/MemoryGame.tsx:6–11`, `app/(shell)/woche/page.tsx:178`, `components/shopping/ShoppingBoard.tsx:122`, `components/familieparty/FamiliePartyTv.tsx:328`, `components/familieparty/FeedbackSchalter.tsx:43`, `components/familieparty/RacePad.tsx:64` u. a. (24 Treffer).
