# PWA-Geräteprotokoll (am echten Handy)

Kurz ausfüllen, während du die App am Gerät prüfst. Die Checkliste mit den
Zeilen G1–G10 steht in `docs/pwa-pruefung-ergebnis.md` (Abschnitt
„Geräte-Checkliste in 5 Minuten“). Zeitbedarf: etwa 5 Minuten.

Was das Prüfskript `scripts/w9-p2-check.mjs` in der Chromium-Emulation misst,
steht im selben Dokument unter „Was das Skript misst“. Dieses Protokoll gilt
nur für den echten Durchlauf am Gerät. Ohne Eintrag hier gilt nichts als
„am Gerät getestet“ – alle Tabellen unten sind offen.

## So füllst du aus (3 Schritte)

1. Kopf für iPhone und Android ausfüllen (Datum, Gerät, Version, Installationsart, Testperson).
2. Je Zeile G1–G10 beim Test eine Zeile in der passenden Tabelle ausfüllen: Datum, Gerät, Version, Ergebnis (B / NB / NZ) und Abweichung.
3. Bei NB oder Abweichung den Text kurz eintragen und zusätzlich in `docs/pwa-geraetemessungen.json` eintragen; `node scripts/w9-p2-check.mjs` prüft diese Einträge dann als Abweichungs-Prüfpunkte.

`docs/pwa-geraetemessungen.json` bleibt leer, solange nichts getestet ist. Ein Eintrag dort heißt: am Gerät geprüft, Ergebnis siehe `ergebnis` und `abweichung`.

## Kopf

| Feld | iPhone | Android |
|---|---|---|
| Datum | — (offen) | — (offen) |
| Gerät (Hersteller, Modell) | — (offen) | — (offen) |
| iOS- oder Android-Version | — (offen) | — (offen) |
| Browser / Installationsart (Homescreen-PWA oder Browser-Tab) | — (offen) | — (offen) |
| Testperson | — (offen) | — (offen) |
| App-Fassung / Cache-Name (falls bekannt) | — (offen) | — (offen) |
| Uhrzeit Beginn / Ende | — (offen) | — (offen) |

## Ergebnis je Zeile – iPhone

Ergebnis: **B** = bestanden, **NB** = nicht bestanden, **NZ** = nicht zutreffend.
Bei NB oder NZ bitte Datum, Gerät, Version und kurze Abweichung eintragen.

| Zeile | Was geprüft wird | Datum | Gerät | Version | Ergebnis | Abweichung |
|---|---|---|---|---|---|---|
| G1 | Installieren, anmelden, App vom Symbol öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G2 | Start online laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G3 | Einkauf online laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G4 | Flugmodus an, Start offline öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G5 | Einkauf offline öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G6 | Offline abhaken (wird nicht gespeichert) | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G7 | Flugmodus aus, neu laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G8 | Update-Hinweis erscheint, „Später“ | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G9 | Zweite Fassung, „Neu laden“ | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G10 | TV zeigt keinen Update-Hinweis | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |

## Ergebnis je Zeile – Android

Ergebnis: **B** = bestanden, **NB** = nicht bestanden, **NZ** = nicht zutreffend.
Bei NB oder NZ bitte Datum, Gerät, Version und kurze Abweichung eintragen.

| Zeile | Was geprüft wird | Datum | Gerät | Version | Ergebnis | Abweichung |
|---|---|---|---|---|---|---|
| G1 | Installieren, anmelden, App vom Symbol öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G2 | Start online laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G3 | Einkauf online laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G4 | Flugmodus an, Start offline öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G5 | Einkauf offline öffnen | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G6 | Offline abhaken (wird nicht gespeichert) | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G7 | Flugmodus aus, neu laden | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G8 | Update-Hinweis erscheint, „Später“ | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G9 | Zweite Fassung, „Neu laden“ | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |
| G10 | TV zeigt keinen Update-Hinweis | — (offen) | — (offen) | — (offen) | B / NB / NZ | — (offen) |

Gesamtergebnis: ☐ bestanden (alle Zeilen B oder NZ) ☐ nicht bestanden

## Abgleich mit dem Skript-Protokoll

Skriptlauf: `node scripts/w9-p2-check.mjs` · Protokoll: `docs/pwa-pruefung-ergebnis.md`

| Frage | Antwort |
|---|---|
| Weicht ein Gerät vom Skript ab? (ja/nein) | — (offen) |
| Welche Zeile weicht ab und wie? | — (offen) |
| Skript-Protokoll vom selben Tag? (Datum) | — (offen) |

## Notizen

- 
