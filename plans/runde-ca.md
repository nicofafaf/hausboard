# Runde CA – Absturz eingegrenzt, Handy geprüft

## Absturz
- TV allein (eigener Browser), live Partie, 15 s beobachtet:
  **kein Absturz**, keine `pageerror`, keine Konsolenfehler. Der TV zeigt
  „Runde 1 von 7 · Ada (Test) ist dran" und die Karte.
- Mit zwei Handy-Seiten und Screenshots im selben Lauf stirbt der Browser nach
  einiger Zeit. Die App-Seite selbst läuft also; der Testaufbau ist die Ursache.
- Server-Log (`docker compose logs`) habe ich **nicht** geprüft.

## Stufen
- Gesehen: **Rundenstart** nach 161–191 ms, Screenshot
  `screenshots/runde-ca/01-rundenstart.png`.
- Ansage, Countdown, Minispiel-Bühne, Minispiel am Handy, Ergebnis und
  Rundenwechsel: **nicht gesehen**.
- Grund: Die Handy-Seiten bleiben auf „Runde 1 · Raum …" stehen; „Würfeln"
  wird nicht ausgelöst. Nach dem Start der Runde müssen die Handys die
  Spielseite neu laden; das passiert jetzt, aber der Knopf reagiert nicht.

## Handy 390×844 (`/familieparty`)
| Prüfung | Ergebnis |
|---|---|
| Auswahlkarten (13) | **358 × 76 px** — Ziel ≥ 44 px erfüllt |
| kleinster sichtbarer Text | 16 px |
| sichtbar abgeschnitten | keiner |
| Scrollen | ja, 2937 px |

Das gemessene 1-px-Ziel und die „abgeschnittenen" Texte aus BZ waren die
**versteckten** Radio-Felder und die `.fp-sr`-Legende (nur für Screenreader).
Sichtbar ist alles in Ordnung.

## PIN
- 5-stelliger Code geht sauber durch: Login mit `12345` (Ada) und `54321` (Bo)
  hat funktioniert. Kein Fehler.

## Offen
- Würfeln am Handy im Test auslösen.
- Alle Stufen und Zeiten.
- Scrollen der Menüseite.
