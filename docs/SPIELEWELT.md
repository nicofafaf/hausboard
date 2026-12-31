# Spielewelt: Blitzduell am TV

Stand: 9. Dezember 2026 · Diese Datei beschreibt nur, was im Code steht.

Die Spielewelt ist ein eigener Bereich neben FamilieParty: Am TV läuft eine
Bühne, jedes Handy tritt mit einem Code bei. Gespielt wird das **Blitzduell**:
fünf Reize, ein Tipp je Reiz, die schnellste gültige Eingabe gewinnt.

## Wo der Code liegt

| Stelle | Inhalt |
| --- | --- |
| `lib/spielewelt/engine.ts` | Regeln: fünf Reize (`WELT_ROUNDS`), 3 s Countdown, 8 s je Reiz, 2,5 s Ergebnis, Gleichstand teilt den Punkt |
| `lib/spielewelt/runtime.ts` | Räume im Speicher, Abos für die Bildschirme, Fortschritt über `ping` |
| `lib/spielewelt/resume.ts` | Wiedereinstieg nach einem Verbindungsabbruch |
| `components/welt/WeltTv.tsx`, `WeltPad.tsx`, `useWeltRoom.ts` | Bühne am TV, Handy und der gemeinsame Raumhaken |
| `app/(shell)/bereich/spiele` und `/spiele/welt` | Einstieg, Lobby, Beitritt |

## Fairness

- Jede Zeit kommt vom Server. Der Client darf seine gemessene Dauer
  mitschicken; sie wird nur als Diagnose gespeichert.
- Nach dem sichtbaren Ende dürfen Tipps noch 750 ms ankommen (Funkloch).
- Ein Platz bleibt erhalten: Nach 12 s Stille gilt eine Person als weg, nach
  90 s als „weg“, gelöscht wird niemand.
- 2 bis 8 Plätze, acht Sitze am TV.

## Barrierefreiheit

- Reize sind Form **und** Farbe (`WELT_SHAPES`, `WELT_COLORS`) – nie nur Farbe.
- Die Farben liegen in Messing und Warmtönen (Messing `#c9a227`, Warmlicht `#f2efe9`,
  Nebel `#9aa3ad`, Sand `#d8c9a3`); kein Neon, kein Blau.
- Das Handy braucht nur eine große Fläche; keine Wischgeste, kein Ton.
- `prefers-reduced-motion` wird in den Bühnenstilen beachtet.

## Verhältnis zu FamilieParty

FamilieParty ist das Flaggschiff: Stadtkarte, 30 Minigame-Karten, Duell- und
Teamrunden. Die Spielewelt ist die kurze Runde für zwischendurch und hat eine
eigene Engine (`lib/spielewelt/`), getrennt von `lib/games/engine.ts`.

Nicht mehr geplant und nicht im Code: Hausrallye, Horkheim-Schleuse als eigenes
Spiel, „Sag's anders“, „Siebzehn Sekunden“, „Brückenbauer“, „Wer war's?“. Diese
Entwürfe aus dem alten Planungsdokument sind am 9. Dezember 2026 entfallen;
FamilieParty deckt Brett und Minispiele ab.

## Prüfungen

| Befehl | Ergebnis |
| --- | --- |
| `npx vitest run lib/spielewelt` | grün |
| `npx tsc --noEmit` | 0 |
| `npm run build` | 0 |
