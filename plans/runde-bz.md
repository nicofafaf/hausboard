# Runde BZ – echte Profile, eine Runde angespielt

## Was jetzt geht
- Zwei **dauerhafte Profile** (`/tmp/bz-ada`, `/tmp/bz-bo`), jedes meldet einen
  Test-Account per PIN an. Login über die Zifferntasten und „OK" klappt.
- Partie über die echte Oberfläche gestartet (Raum 559211, 574727, 947438).
- Bo über `/spiele/beitreten?code=…` beigetreten. Lobby zeigt „Ada (Test) ·
  Gastgeber" und „Bo (Test) · dabei".
- TV zeigt `/familieparty/spiel/tv?code=…` mit „RAUM GEÖFFNET · Mitspielen ·
  2 / 4".
- Beweis: `screenshots/runde-bz/02-lobby.png`, `03-handy-lobby.png`.

## Wo es endet
- Nach „Runde starten" stirbt Chromium, sobald die TV-Bühne die laufende Partie
  zeigt. Drei Läufe, drei Varianten:
  - eigener TV-Profilordner: Absturz,
  - `--disable-webgl` am TV: Absturz,
  - eigener Profilordner plus `--disable-webgl`: Absturz.
- Ansage, Countdown, Minispiel, Ergebnis und Rundenwechsel wurden **nicht**
  gesehen. Es gibt keine Zeitmessung und keine Stufen-Screenshots.

## Handy 390×844
| Seite | Ziele | kleinstes Ziel | kleinster Text | Scrollen | abgeschnitten |
|---|---|---|---|---|---|
| `/familieparty` | 29 | **1 px** | 16 px | **ja** (2937 px) | 3 Texte (Modus/Dauer/Spielerzahl wählen) |
| `/spiele/beitreten` | 8 | 44 px | 16 px | nein | keiner |

- Das 1-px-Ziel und die drei abgeschnittenen Texte liegen an den Auswahlfeldern
  für Modus, Dauer und Spielerzahl. Sie sind vermutlich versteckte native
  Selects hinter einer eigenen Anzeige. **Nicht geprüft**, ob man sie am Handy
  wirklich trifft.

## Offen
- Absturz der TV-Bühne bei laufender Partie (drei Varianten getestet).
- Stufen und Zeiten.
- Ob die Auswahlfelder am Handy bedienbar sind.
