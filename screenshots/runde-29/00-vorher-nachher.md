# Runde 29 – Vorher/Nachher am TV

**Vorher (Nicos Foto vom Sony, `/tv`):** Gate „Wer ist da?“ in alter Blau/Gelb-Optik – hellblauer Grund, weißes Glas-Kärtchen, neongelb-grüner „OK“-Knopf, fünf Ziffernfelder und „Mit Face ID anmelden“. Kein Kopplungscode, kein Bezug zur HausBoard-Marke. Am Handy war `/fernbedienung` doppelt: „Nicht gekoppelt“ im Kopf und noch einmal in der Karte, Intro „TV steuern“ mit 1-2-3-Liste, sechs leere Felder für einen fünfstelligen Code, Hinweis doppelt, Systemtext „Bitte alle sechs Ziffern eintippen.“

**Nachher (`01-tv-start-1920x1080.png`, `06-handy-koppeln.png`):**

| | Vorher (Foto) | Nachher (gemessen) |
| --- | --- | --- |
| Grund | Hellblau | `#0b0d10` (`rgb(11, 13, 16)`) |
| Marke / Code | Neongelb-grüner Knopf | Messing `#c9a227` (`rgb(201, 162, 39)`) |
| Text | Dunkel auf hellem Glas | `#f2efe9` (`rgb(242, 239, 233)`) |
| Sekundärtext | Blau | `#9aa3ad` (`rgb(154, 163, 173)`) |
| Erster Moment am TV | „Wer ist da?“ + Ziffernfeld + Face ID | Direkt Kopplungscode, 5 Ziffern, 188 px, ruhig im Bild |
| TV-Anmeldung | Erster Weg, alter Stil | Zweiter, leiser Weg „Am TV anmelden“ (5 Slots, 12 Tasten, 56-px-Ziele) |
| Handy-Status | Doppelt („Start“ + „Nicht gekoppelt“ im Kopf, nochmal in der Karte) | Einmal: Chip „Der TV wartet auf deinen Code.“ / „Der Code am TV ist abgelaufen.“ / „Am TV ist gerade kein Code.“ |
| Handy-Hinweis | Doppelt plus Systemtext | Einmal: „Der Code steht am Fernseher. Er gilt fünf Minuten.“ |
| Code-Länge | TV 5, Handy 6 Felder | Überall 5 (`PAIR_CODE_LENGTH = 5`) |
| Koppeln-Knopf | Klein | 315 × 59 px, volle Breite |
| Fehler | „Bitte alle sechs Ziffern eintippen.“ | „Der Code passt nicht. Nochmal?“ |

Bildvergleich: `00-vorher-nachher.png` (links der Befund, rechts das neue Bild). Das linke Feld ist eine Nachzeichnung des Foto-Befunds, kein Screenshot der alten Seite.
