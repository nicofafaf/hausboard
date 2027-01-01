# PWA-Geräteprotokoll (am echten Handy)

Formular für den echten Durchlauf am iPhone und am Android-Handy.
Zeitbedarf: **20 Minuten** (Vorbereitung 3 min, iPhone 7 min, Android 7 min,
Abgleich 3 min). Die ausführliche Fassung mit denselben Schritten steht in
`docs/pwa-pruefung-ergebnis.md` („Geräte-Checkliste in 20 Minuten“).

Was das Prüfskript `scripts/w9-p2-check.mjs` in der Chromium-Emulation misst,
steht dort unter „Was das Skript misst“. Dieses Protokoll gilt nur für den
echten Durchlauf am Gerät. Ohne Eintrag hier gilt nichts als „am Gerät
getestet“ – alle Tabellen unten sind offen.

> **Trockenlauf (W13 P4):** Ablauf und Zeitboxen wurden am Schreibtisch
> durchgegangen und an den Schritten unten geprüft. Dabei wurden **keine**
> Messwerte erhoben und **kein** Gerät getestet; alle Werte bleiben
> „— (offen)“ und `docs/pwa-geraetemessungen.json` bleibt `messungen: {}` bis
> zum echten Durchlauf.

## Ablauf in 20 Minuten

### Vorbereitung (3 min, einmal am Rechner)

1. Zwei Geräte bereitlegen: iPhone (Safari) und Android (Chrome), beide mit
   Netz. Prüfen, dass auf beiden https://hausnsu.de im Browser lädt.
2. Rollout für G8 und G9 vorbereiten: Eine zweite Person (oder ein Terminal)
   muss innerhalb der Prüfung **zweimal** eine neue Fassung auf
   `https://hausnsu.de` ausrollen können (z. B. zwei neue Builds mit erhöhtem
   Cache-Namen in `public/sw.js`). Der Rollout muss vor dem Tippen fertig sein.
   Geht das nicht, werden G8 und G9 **NZ** und später nachgeholt.
3. `node scripts/w9-p2-check.mjs` starten und das Datum des Skriptlaufs
   notieren (heute, Format JJJJ-MM-TT). Der Lauf dauert etwa 1–2 Minuten –
   er kann laufen, während du die Geräte installierst und die Kopf-Tabelle
   ausfüllst. Das Datum brauchst du beim Abgleich.
   Protokoll: `docs/pwa-pruefung-ergebnis.md`.
4. Kopf-Tabelle unten für beide Geräte ausfüllen: Datum, Modell, Version,
   Browser/Installationsart, Testperson, Uhrzeit Beginn/Ende. Wichtig für den
   Abgleich: In der Spalte **Gerät** muss „iPhone“ (oder „iPad“/„iOS“) bzw.
   „Android“ stehen, z. B. „iPhone 15“ und „Pixel 8 / Android“ – das Skript
   ordnet die Einträge nur daran zu. Uhrzeit Beginn / Ende beim Start bzw.
   am Schluss nachtragen.

### Prüfung am Gerät (je 7 min: iPhone, dann Android)

Jede Zeile G1–G10 einmal am iPhone und einmal am Android durchgehen. Kurz
tippen, kurz schauen, Ergebnis in die passende Tabelle eintragen:
**B** = bestanden, **NB** = nicht bestanden, **NZ** = nicht zutreffend.
Bei NB den Abweichungstext kurz dazuschreiben (was hast du getippt, was war
zu sehen). Die 7 Minuten je Gerät sind mit den Zeiten unten knapp 4½ Minuten
Prüfschritte plus 2½ Minuten Reserve für Installieren und Wartezeiten.

| Zeile | Zeit | Was du tippst | Was du sehen musst |
|---|---|---|---|
| G1 | 60 s | `https://hausnsu.de` im Browser öffnen, anmelden. iPhone: Teilen-Symbol → „Zum Home-Bildschirm“ → Hinzufügen. Android: Menü (drei Punkte) → „App installieren“ (oder „Zum Startbildschirm hinzufügen“). Dann die App über das neue Symbol öffnen. | Eigenes Fenster ohne Adressleiste, angemeldet. |
| G2 | 15 s | In der App die Startseite ansehen (`https://hausnsu.de/`). | Aufgaben und Navigation sind da, nichts bleibt leer oder lädt endlos. |
| G3 | 15 s | In der App zu Einkauf wechseln (`https://hausnsu.de/einkauf`), warten bis die Liste da ist. Danach die App einmal schließen (App-Umschalter: iPhone vom unteren Rand nach oben wischen und App hochwischen, Android vom unteren Rand nach oben wischen und App wegwischen) und über das Symbol neu öffnen. | Einkaufsliste ist sichtbar; nach dem Neustart ist die Startseite wieder da (jetzt vom Service Worker geladen). |
| G4 | 20 s | Flugmodus einschalten: iPhone Kontrollzentrum (vom oberen rechten Rand wischen) → Flugzeug-Symbol; Android Schnelleinstellungen (von oben wischen) → Flugzeug-Symbol. App ganz schließen und über das Symbol neu öffnen. | Start zeigt letzten Stand oder ruhige Seite „Offline – Kein Netz …“. Kein Browser-Fehlerbild. |
| G5 | 20 s | In der App zu Einkauf wechseln (`https://hausnsu.de/einkauf`). | Zuletzt geladene Liste bleibt sichtbar, oben der Streifen „Offline – letzter Stand“. Kein leerer Bildschirm. |
| G6 | 20 s | In der App einen Artikel abhaken. | Haken reagiert ruhig, keine Fehlermeldung. Stand wird offline nicht gespeichert. |
| G7 | 20 s | Flugmodus ausschalten (gleiche Stelle wie in G4). App neu laden (herunterziehen oder schließen und öffnen). | Aktueller Stand erscheint, Offline-Streifen ist weg. |
| G8 | 40 s | App geöffnet lassen. Zweite Person rollt **neue Fassung 1** aus (neuer Build, Cache-Name erhöht). Bis 15 s warten. Erscheint das Banner nicht: App schließen, online neu öffnen, wieder bis 15 s warten. Dann auf „Später“ tippen. | Banner „Neue Fassung bereit.“ mit „Neu laden“ und „Später“. Nach „Später“: Banner weg, Seite lädt nicht neu (gleicher Stand). |
| G9 | 30 s | Zweite Person rollt **neue Fassung 2** aus (wieder ein neuer Build). Bis 15 s warten, dann auf „Neu laden“ tippen. | Banner erscheint erneut. Nach „Neu laden“: Seite lädt neu, neue Fassung aktiv, Banner weg. |
| G10 | 10 s | Solange eine neue Fassung bereitsteht (z. B. während der 15 s Wartezeit in G8/G9): auf Fernseher oder Rechner `https://hausnsu.de/tv` öffnen und die Seite einige Sekunden offen lassen. | TV zeigt keinen Update-Hinweis. |

Fehlt die Möglichkeit für G8/G9 (keine neue Fassung verfügbar), trägst du
**NZ** mit kurzem Grund ein und holst die beiden Zeilen später nach. G10
trägst du **NZ** ein, wenn in dem Moment kein Fernseher/Rechner mit `/tv`
bereitsteht. Gilt eine Zeile als **NB** (z. B. Banner erscheint auch nach
Neustart nicht, App startet nicht am Symbol, Offline-Seite fehlt), schreibst
du den Abweichungstext in die Tabelle und trägst ihn beim Abgleich in die
JSON-Datei ein.

### Abgleich (3 min, am Rechner)

1. Beide Tabellen unten vollständig ausfüllen: jede Zeile G1–G10 braucht
   Datum (JJJJ-MM-TT), Gerät (mit „iPhone“ bzw. „Android“), Version
   (iOS-/Android-Version oder Browser) und Ergebnis (B / NB / NZ).
2. Bei NB oder Abweichung den Text in die Spalte „Abweichung“ schreiben und
   zusätzlich in `docs/pwa-geraetemessungen.json` unter
   `messungen.G4 = [{ datum, geraet, version, ergebnis, abweichung }]`
   eintragen (Schlüssel ist die Zeile, z. B. `"G4"`; `ergebnis` groß
   schreiben: `B`, `NB` oder `NZ`; `abweichung` bei B leer lassen oder `""`).
3. In `docs/pwa-geraetemessungen.json` unter `abgleich` die drei Fragen aus
   „Abgleich mit dem Skript-Protokoll“ eintragen:
   `abweichend` („ja“ oder „nein“), `zeile` (z. B. „G5“, sonst leer) und
   `skriptDatum` (Datum des Skriptlaufs, Format JJJJ-MM-TT).
   Regeln des Skripts: `abweichend: "ja"` braucht eine Zeile G1–G10 **und**
   einen Abweichungseintrag in `messungen`; `abweichend: "nein"` darf keinen
   Abweichungseintrag haben. Beides anders eingetragen ergibt rot.
4. `node scripts/w9-p2-check.mjs` erneut laufen lassen: die Prüfpunkte
   „Abweichung G1“…„Abweichung G10“, „Geräteprotokoll iPhone vollständig“,
   „Geräteprotokoll Android vollständig“ und „Abgleich mit dem Skript-Protokoll“
   prüfen deine Einträge. Ohne Eintrag bleibt alles grün mit dem Hinweis
   „nicht am Gerät getestet“. Nach einem Eintrag müssen für jedes Gerät alle
   zehn Zeilen vollständig sein, sonst wird der Vollständigkeits-Punkt rot.

`docs/pwa-geraetemessungen.json` enthält keine Messwerte, solange nichts
getestet ist (`messungen: {}`). Ein Eintrag dort heißt: am Gerät geprüft,
Ergebnis siehe `ergebnis` und `abweichung`. Das Skript zählt 13 vorbereitete
Geräte-Prüfpunkte (10 Abweichungen + 2 Vollständigkeiten + 1 Abgleich); mit den
17 Browser-Prüfungen sind es 30 Prüfpunkte.

## Kopf

| Feld | iPhone | Android |
|---|---|---|
| Datum (JJJJ-MM-TT) | — (offen) | — (offen) |
| Gerät (Hersteller, Modell; „iPhone“/„Android“ muss vorkommen) | — (offen) | — (offen) |
| iOS- oder Android-Version | — (offen) | — (offen) |
| Browser / Installationsart (Homescreen-PWA oder Browser-Tab) | — (offen) | — (offen) |
| Testperson | — (offen) | — (offen) |
| App-Fassung / Cache-Name (falls bekannt; sonst leer lassen) | — (offen) | — (offen) |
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
