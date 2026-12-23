# Ton-Herkunft (AUDIO_CREDITS)

HausBoard nutzt **keine fremden Aufnahmen und keine Audiodateien**. Alle Töne
werden zur Laufzeit mit der Web-Audio-Schnittstelle des Browsers erzeugt
(`lib/sound/tones.ts`): leise Sinus- und Dreieckstöne für Erledigt, Blatt
öffnen/schließen, Fehler und TV-Wechsel.

| Signal | Erzeugung | Herkunft / Lizenz |
| --- | --- | --- |
| `done` | Web Audio, zwei aufsteigende Sinustöne (660 → 880 Hz), 0,05 Gain | Eigene Komposition dieses Projekts, keine Fremdaufnahme; freigegeben wie der Quellcode (CC0 1.0) |
| `sheetOpen` | Web Audio, Sinuston 520 Hz, 0,04 Gain | Eigene Komposition, CC0 1.0 |
| `sheetClose` | Web Audio, Sinuston 420 Hz, 0,035 Gain | Eigene Komposition, CC0 1.0 |
| `error` | Web Audio, zwei fallende Dreieckstöne (300 → 240 Hz), 0,04 Gain | Eigene Komposition, CC0 1.0 |
| `tvSwitch` | Web Audio, Sinuston 740 Hz, 0,03 Gain | Eigene Komposition, CC0 1.0 |
| Kistenklänge | Web Audio, `lib/kisten/klang.ts` | Eigene Komposition, CC0 1.0 |

Es sind keine CC-BY-Fremdwerke enthalten. Neue Töne dürfen nur als eigene
Web-Audio-Signale oder als CC0-/CC-BY-Aufnahme mit Eintrag in dieser Datei
hinzukommen.
