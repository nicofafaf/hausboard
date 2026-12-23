# HausBoard-Assets

Alle Bilder liegen lokal und werden über `srcSet` in 640 px und 1280 px ausgeliefert.

## Spiel-Cover

| Datei | Spiel | Format | Quelle |
| --- | --- | --- | --- |
| `games/quiz-640.svg`, `games/quiz-1280.svg` | Haushalts-Quiz | SVG, 16:9, 640×360 / 1280×720 | Eigene SVG-Illustration für HausBoard, Dezember 2026 |
| `games/reaktion-640.svg`, `games/reaktion-1280.svg` | Reaktionsduell | SVG, 16:9, 640×360 / 1280×720 | Eigene SVG-Illustration für HausBoard, Dezember 2026 |
| `games/werbinich-640.svg`, `games/werbinich-1280.svg` | Wer bin ich? | SVG, 16:9, 640×360 / 1280×720 | Eigene SVG-Illustration für HausBoard, Dezember 2026 |

Die Illustrationen sind von Hand als Vektorzeichnung mit der festen Palette
`#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad` gebaut. Sie enthalten bewusst keinen
Text, keine Logos, keine KI-Bilder und keine fremden Assets. Alt-Texte stehen in
`lib/games/types.ts`. Erzeugt werden sie mit `node scripts/generate-missing-3d.mjs`.

## Regeln für neue Assets

- Lokal ablegen, keine Hotlinks.
- SVG für Icons/Illustrationen/Flächen, WebP nur für freigegebene Fotos; 640/1280-Varianten für breite Bilder.
- Keine Schrift im Bild; Beschriftung bleibt HTML.
- Alt-Text auf Deutsch, dekorative Bilder `alt=""`.
- Vor dem Einchecken auf versehentliche Buchstaben, Logos und Marken prüfen.
- Quelle und Lizenz hier ergänzen.
