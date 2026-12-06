# HausBoard-Assets

Alle Bilder liegen lokal und werden über `srcSet` in 640 px und 1280 px ausgeliefert.

## Spiel-Cover

| Datei | Spiel | Format | Quelle |
| --- | --- | --- | --- |
| `games/quiz-640.webp`, `games/quiz-1280.webp` | Haushalts-Quiz | WebP, 16:9, aus 1392×752 generiert und beschnitten | KI-generiert für HausBoard, Dezember 2026 |
| `games/reaktion-640.webp`, `games/reaktion-1280.webp` | Reaktionsduell | WebP, 16:9 | KI-generiert für HausBoard, Dezember 2026 |
| `games/werbinich-640.webp`, `games/werbinich-1280.webp` | Wer bin ich? | WebP, 16:9 | KI-generiert für HausBoard, Dezember 2026 |
| `evening/cover-640.webp`, `evening/cover-1280.webp` | Abendspiele (18+) | WebP, 16:9 | KI-generiert für HausBoard, Dezember 2026 |

Die Bilder enthalten bewusst keinen Text und keine Logos. Alt-Texte stehen in `lib/games/types.ts`.

## Regeln für neue Assets

- Lokal ablegen, keine Hotlinks.
- WebP (Fotos/Illustrationen) oder SVG (Icons/Flächen), 640/1280-Varianten für breite Bilder.
- Keine Schrift im Bild; Beschriftung bleibt HTML.
- Alt-Text auf Deutsch, dekorative Bilder `alt=""`.
- Vor dem Einchecken auf versehentliche Buchstaben, Logos und Marken prüfen.
- Quelle und Lizenz hier ergänzen.
