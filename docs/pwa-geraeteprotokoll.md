# PWA-Geräteprotokoll (am echten Handy)

Kurz ausfüllen, während du die App am Gerät prüfst. Die Checkliste mit den
Zeilen G1–G10 steht in `docs/pwa-pruefung-ergebnis.md` (Abschnitt
„Geräte-Checkliste in 5 Minuten“). Zeitbedarf: etwa 5 Minuten.

Was das Prüfskript `scripts/w9-p2-check.mjs` in der Chromium-Emulation misst,
steht im selben Dokument unter „Was das Skript misst“. Dieses Protokoll gilt
nur für den echten Durchlauf am Gerät. Ohne Eintrag hier gilt nichts als
„am Gerät getestet“.

## Kopf

| Feld | Eintrag |
|---|---|
| Datum | |
| Gerät (Hersteller, Modell) | |
| iOS- oder Android-Version | |
| Browser / Installationsart (Homescreen-PWA oder Browser-Tab) | |
| Testperson | |
| App-Fassung / Cache-Name (falls bekannt) | |
| Uhrzeit Beginn / Ende | |

## Ergebnis je Zeile

Ergebnis: **B** = bestanden, **NB** = nicht bestanden, **NZ** = nicht zutreffend.
Bei NB oder NZ bitte eine kurze Notiz.

| Zeile | Was geprüft wird | Ergebnis (B / NB / NZ) | Notiz (was gesehen, Fehlertext) |
|---|---|---|---|
| G1 | Installieren, anmelden, App vom Symbol öffnen | | |
| G2 | Start online laden | | |
| G3 | Einkauf online laden | | |
| G4 | Flugmodus an, Start offline öffnen | | |
| G5 | Einkauf offline öffnen | | |
| G6 | Offline abhaken (wird nicht gespeichert) | | |
| G7 | Flugmodus aus, neu laden | | |
| G8 | Update-Hinweis erscheint, „Später“ | | |
| G9 | Zweite Fassung, „Neu laden“ | | |
| G10 | TV zeigt keinen Update-Hinweis | | |

Gesamtergebnis: ☐ bestanden (alle Zeilen B oder NZ) ☐ nicht bestanden

## Abgleich mit dem Skript-Protokoll

Skriptlauf: `node scripts/w9-p2-check.mjs` · Protokoll: `docs/pwa-pruefung-ergebnis.md`

| Frage | Antwort |
|---|---|
| Weicht das Gerät vom Skript ab? (ja/nein) | |
| Welche Zeile weicht ab und wie? | |
| Skript-Protokoll vom selben Tag? (Datum) | |

## Notizen

- 
