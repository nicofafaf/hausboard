# Runde 14 – Welle C: TV-Bild, Gesten und Fernbedienung

Basis: `9f141b7` (Runde 13). Merge-Stand `010339a` lag nicht im Remote; der lokale Stand von `BrettScene.tsx` und `HousePlan.tsx` nutzt weiterhin nur die sechs Palettenfarben.

## Gebaut

1. **Dock:** `.tvr__dock` ist ein einziger `.hb-card`-Block unter dem TV-Bild. Steuerkreuz mittig, links `Zurück`/`Home`, rechts `Pause`/`Bildschirm aus`, darunter eine Reihe Bereichs-Chips (`.hb-chip`) auf TV; am Handy umbrechend, damit alle elf Bereiche ohne Scrollen sichtbar sind. Weitere Steuerung (Ton, Aufgaben, Zug, Auto-öffnen, Gaststeuerung, weitere Ansichten) liegt im ruhigen `Mehr`-Bereich. TV-Bild-Vorschau und doppelte Fläche entfallen; keine doppelte Beschriftung.
2. **Gestenfläche:** TV-Bild ist die Gestenfläche. Erste Nutzung zeigt einmal ein Overlay mit „Wischen: Zeiger. Tippen: Klick.“ und drei Strichsymbolen (Zeiger, Klick, Zurück). Nach der ersten Geste verschwindet es (localStorage), `?` holt es zurück.
3. **Latenz:** `TvMirror` fragt `/api/tv/presence` nun alle 100 ms statt 500 ms ab und aktualisiert den React-Zustand nur bei echter Änderung (`sameView`). Vorher 515 ms bis zum Titelwechsel im TV-Bild, jetzt im Mittel 72–102 ms (max. 141 ms lokal). Wischen zeigt den Pfeil nach 1–2 ms.
4. **Handy/TV:** 390×844 ohne Scrollen (Bild 358×201 px, Dock 415 px inkl. umgebrochener Bereichszeile), TV 1920×1080 und 1280×720 ohne Scrollen, Text mindestens 32 px, kleinste Ziele 48×48 px (TV) bzw. 44×44 px (Handy).
5. **Emojis:** 24 Stellen in Spielinhalten und weitere Symbolzeichen durch schlichte Formen oder Text ersetzt (MemoryGame, Gedächtnis-Wette, Glockenfolge, Nachtduell, FamiliePartyTv/Pad/Stage/FeedbackSchalter/RacePad, Woche, ShoppingBoard, Welt, Avatar, TvScreen, WeltKeypad, Brettfelder). Scan auf Emoji-/Symbolbereiche in Code und CSS: 0 Treffer.
6. **Raster:** In `app/fernbedienung/fernbedienung.css` die letzten Ausreißer (2 px, 10 px, 64 px, 1 px) auf Tokens/Raster 4/8/12/16/24/32/48 gezogen.

## Messwerte (lokal, Chromium)

| Ansicht | Kleinster Text | Kleinstes Ziel | Scrollen | Latenz (Mittel / max.) | Fokussierbar |
| --- | --- | --- | --- | --- | --- |
| 1920×1080 | 32 px | 48×48 px | nein | 99,7 / 118 ms | 22 |
| 1280×720 | 32 px | 48×48 px | nein | 101,7 / 141 ms | 22 |
| 390×844 | 16 px | 44×44 px | nein | 89,0 / 126 ms | 24 |

Wischen am Handy: Pfeil im TV-Bild nach 1–2 ms. Tastaturweg 1920: 22 Tab-Stopps, überall Fokusring `3px solid #c9a227` mit 4 px Abstand; räumliche Pfeile und Enter auf Bereichstaste wechseln den Bereich in 164 ms; Escape führt zu `/`. Details in `screenshots/design-c/messwerte.json`.

## Prüfungen

- `npx tsc --noEmit`: 0
- `npm run build`: ok
- `npm test`: 241 Dateien, 1697 Tests grün (Lauf ohne Zeitlimit-Fälle)
- `app/tv/layout.tsx`: unverändert

## Dateien

- `components/tv/TvRemote.tsx`, `components/tv/TvMirror.tsx`, `app/fernbedienung/fernbedienung.css`
- Emoji-/Symbolbereinigung: `components/spiele/MemoryGame.tsx`, `app/(shell)/woche/page.tsx`, `components/shopping/ShoppingBoard.tsx`, `components/familieparty/FamiliePartyTv.tsx`, `components/familieparty/FamiliePartyPad.tsx`, `components/familieparty/FeedbackSchalter.tsx`, `components/familieparty/RacePad.tsx`, `components/familieparty/stage/FamiliePartyStage.tsx`, `components/welt/WeltFigures.tsx`, `components/welt/WeltPad.tsx`, `components/welt/WeltKeypad.tsx`, `components/avatar/AvatarEditor.tsx`, `components/tv/TvScreen.tsx`, `lib/familieparty/board.ts`, `lib/familieparty/minigames/games.ts`, `lib/familieparty/minigames/minigame-18-kilianskirche-glockenfolge.ts`, `lib/familieparty/minigames/minigame-28-bukowski-nachtduell.ts` und zugehöriger Test
- `screenshots/design-c/` (Bilder und `messwerte.json`)

## Offen

- Merge-Stand `010339a` inklusive der vier Server-Konfliktlösungen war nicht im Remote abrufbar; BrettScene und HousePlan wurden im lokalen Runde-13-Stand per Farbprüfung kontrolliert, nicht im Server-Merge ausgeführt.
- Kein echtes Amazon-Silk-/TV-Gerät; alle Messungen kommen aus Chromium/Playwright lokal.
- Die Miniatur-Dockleiste im TV-Bild ist bei 1280×720 weiterhin stark gekürzt; sie ist `aria-hidden` und nur Abbild, nicht der neue Bedien-Dock.
