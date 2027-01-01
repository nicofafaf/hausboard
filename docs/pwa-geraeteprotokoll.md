# PWA-Geräteprotokoll (am echten Handy)

Formular für den echten Durchlauf am iPhone und am Android-Handy.
Zeitbedarf: **20 Minuten** (Vorbereitung 3 min, iPhone 7 min, Android 7 min,
Abgleich 3 min). Die ausführliche Fassung mit denselben Schritten steht in
`docs/pwa-pruefung-ergebnis.md` („Geräte-Checkliste in 20 Minuten“).

Was das Prüfskript `scripts/w9-p2-check.mjs` in der Chromium-Emulation misst,
steht dort unter „Was das Skript misst“. Dieses Protokoll gilt nur für den
echten Durchlauf am Gerät. Ohne Eintrag hier gilt nichts als „am Gerät
getestet“ – alle Tabellen unten sind offen.

## Ablauf in 20 Minuten

### Vorbereitung (3 min, einmal am Rechner)

1. Zwei Geräte bereitlegen: iPhone (Safari) und Android (Chrome), beide mit Netz.
2. Eine zweite Person oder ein Terminal bereithalten, die/der für G8 und G9
   zweimal eine neue Fassung auf `https://hausnsu.de` ausrollen kann.
3. `node scripts/w9-p2-check.mjs` laufen lassen und das Datum des Skriptlaufs
   notieren (`docs/pwa-pruefung-ergebnis.md`). Dieses Datum brauchst du beim
   Abgleich.
4. Kopf-Tabelle unten für beide Geräte ausfüllen (Datum, Modell, Version,
   Installationsart, Testperson, Uhrzeit).

### Prüfung am Gerät (je 7 min: iPhone, dann Android)

Jede Zeile G1–G10 einmal am iPhone und einmal am Android durchgehen. Kurz
tippen, kurz schauen, Ergebnis in die passende Tabelle eintragen:
**B** = bestanden, **NB** = nicht bestanden, **NZ** = nicht zutreffend.
Bei NB den Abweichungstext kurz dazuschreiben.

| Zeile | Zeit | Was du tippst | Was du sehen musst | In Protokoll |
|---|---|---|---|---|
| G1 | 60 s | `https://hausnsu.de` öffnen, anmelden. iPhone: Teilen → „Zum Home-Bildschirm“ → Hinzufügen. Android: Menü (drei Punkte) → „App installieren“. Dann App über das neue Symbol öffnen. | Eigenes Fenster ohne Adressleiste, angemeldet. | G1: Datum, Gerät, Version, Ergebnis |
| G2 | 15 s | In der App die Startseite ansehen (`https://hausnsu.de/`). | Aufgaben und Navigation sind da, nichts bleibt leer oder lädt endlos. | G2 |
| G3 | 15 s | In der App zu Einkauf wechseln (`https://hausnsu.de/einkauf`). | Einkaufsliste ist sichtbar. | G3 |
| G4 | 20 s | Flugmodus einschalten. App ganz schließen und über das Symbol neu öffnen. | Start zeigt letzten Stand oder ruhige Seite „Offline – Kein Netz …“. Kein Browser-Fehlerbild. | G4 |
| G5 | 20 s | In der App zu Einkauf wechseln (`https://hausnsu.de/einkauf`). | Zuletzt geladene Liste bleibt sichtbar, oben der Streifen „Offline – letzter Stand“. Kein leerer Bildschirm. | G5 |
| G6 | 20 s | In der App einen Artikel abhaken. | Haken reagiert ruhig, keine Fehlermeldung. Stand wird offline nicht gespeichert. | G6 |
| G7 | 20 s | Flugmodus ausschalten. App neu laden (herunterziehen oder schließen und öffnen). | Aktueller Stand erscheint, Offline-Streifen ist weg. | G7 |
| G8 | 40 s | App geöffnet lassen. Zweite Person rollt eine neue Fassung aus. Bis 15 s warten, dann auf „Später“ tippen. | Banner „Neue Fassung bereit.“ mit „Neu laden“ und „Später“. Nach „Später“: Banner weg, Seite lädt nicht neu. | G8 |
| G9 | 30 s | Zweite Person rollt eine zweite neue Fassung aus. Bis 15 s warten, dann auf „Neu laden“ tippen. | Banner erscheint erneut. Nach „Neu laden“: Seite lädt neu, neue Fassung aktiv, Banner weg. | G9 |
| G10 | 10 s | Auf Fernseher oder Rechner `https://hausnsu.de/tv` öffnen, während eine neue Fassung bereitsteht. | TV zeigt keinen Update-Hinweis. | G10 |

Fehlt die Möglichkeit für G8/G9 (keine neue Fassung verfügbar), trägst du
**NZ** ein und holst die beiden Zeilen später nach.

### Abgleich (3 min, am Rechner)

1. Beide Tabellen unten vollständig ausfüllen: jede Zeile G1–G10 braucht
   Datum, Gerät, Version und Ergebnis (B / NB / NZ).
2. Bei NB oder Abweichung den Text in die Spalte „Abweichung“ schreiben und
   zusätzlich in `docs/pwa-geraetemessungen.json` unter `messungen.G4 = [{ datum, geraet, version, ergebnis, abweichung }]` eintragen.
3. In `docs/pwa-geraetemessungen.json` unter `abgleich` die drei Fragen aus
   „Abgleich mit dem Skript-Protokoll“ eintragen:
   `abweichend` („ja“ oder „nein“), `zeile` (z. B. „G5“, sonst leer) und
   `skriptDatum` (Datum des Skriptlaufs).
4. `node scripts/w9-p2-check.mjs` erneut laufen lassen: die Prüfpunkte
   „Abweichung G1“…„Abweichung G10“, „Geräteprotokoll iPhone vollständig“,
   „Geräteprotokoll Android vollständig“ und „Abgleich mit dem Skript-Protokoll“
   prüfen deine Einträge. Ohne Eintrag bleibt alles grün mit dem Hinweis
   „nicht am Gerät getestet“.

`docs/pwa-geraetemessungen.json` enthält keine Messwerte, solange nichts
getestet ist (`messungen: {}`). Ein Eintrag dort heißt: am Gerät geprüft,
Ergebnis siehe `ergebnis` und `abweichung`.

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

| Frage | Antwort | Eintrag in `pwa-geraetemessungen.json` |
|---|---|---|
| Weicht ein Gerät vom Skript ab? (ja/nein) | — (offen) | `abgleich.abweichend` |
| Welche Zeile weicht ab und wie? | — (offen) | `abgleich.zeile` (z. B. „G5“, sonst leer) |
| Skript-Protokoll vom selben Tag? (Datum) | — (offen) | `abgleich.skriptDatum` (JJJJ-MM-TT) |

## Notizen

- 
