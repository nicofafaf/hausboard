# Wellen-Prüfung (W5 bis W9)

Ein Befehl läuft alle Prüfskripte der Wellen:

```
npm run check:wellen
```

Aufbau der Skripte: `scripts/wN-pM-check.mjs` je Punkt (W5: 1–13, W6: 1–12, W7: 1–5, W8 und W9: vorhandene p1..pN).
W8 und W9 werden zur Laufzeit erkannt: liegt ein `scripts/w8-pN-check.mjs` oder `scripts/w9-pN-check.mjs` da, läuft es mit.

## Filter und Schalter

```
node scripts/check-wellens.mjs --nur w5,w7    nur diese Wellen
node scripts/check-wellens.mjs --ab w6        ab Welle 6 bis zur letzten
node scripts/check-wellens.mjs --nur w9      nur Welle 9
node scripts/check-wellens.mjs --parallel 3   Nebenläufigkeit ändern (1–8, Standard 4)
node scripts/check-wellens.mjs --sequenziell  alles nacheinander
```

Auch `CHECK_WELLEN_PARALLEL=3 npm run check:wellen` setzt die Nebenläufigkeit.

## Parallele Ausführung (seit W9, SW-Skripte seit W10 parallel)

- Unabhängige Skripte laufen gleichzeitig, bis zur eingestellten Nebenläufigkeit (Standard 4).
- **SW-Skripte mit sw-Sperre (seit W10) und Warteschlange (seit W17):** Skripte, die `public/sw.js` vorübergehend umschreiben (erkannt am Code: `swPath` mit `writeFileSync(swPath`), sind `w7-p5`, `w8-p3`, `w9-p2`, `w8-p4`. Sie starten alle zusammen in einem eigenen Strang und nutzen im gemeinsamen Prüfserver je Lauf eine eigene sw.js-Kopie (SW-Proxy seit W16). Ihre teuren Schreib- und Reload-Zustände (neue sw.js schreiben, `reg.update()`, Neuladen) serialisiert die FIFO-Warteschlange im SW-Proxy (`/__sw/queue/acquire` und `/__sw/queue/release`), angesprochen über `mitSwWarteschlange` aus `scripts/lib/pool.mjs`. Sie hält nur den kurzen Schreib-/Reload-Augenblick, nicht das ganze Warten auf Banner oder Offline-Runden; ohne gemeinsamen Server fällt sie auf die Dateisperre aus `scripts/lib/sw-sperre.mjs` zurück. Der frühere serielle Strang entfällt, die Startzeit bleibt ohne Zusatzschritt.
- **Getrennte Datenbanken:** Jedes Browser-Skript startet über den Harness (`scripts/lib/tv-check-env.mjs`) seine eigene eingebettete Postgres-Instanz in einem eigenen temporären Ordner und seinen eigenen Server auf einem freien Port. Deshalb dürfen Browser-Skripte parallel laufen.
- **Feste Datenbank:** Ist `DATABASE_URL` oder `TV_CHECK_DATABASE_URL` gesetzt, teilen sich die Skripte diese Datenbank. Dann läuft der ganze Lauf automatisch seriell.
- **Veralteter Build:** Ist `.next` älter als eine App-Datei (gleiche Prüfung wie `needsBuild()` im Harness), läuft der Lauf automatisch seriell. Sonst würden mehrere Skripte gleichzeitig `npm run build` starten. Vorher einmal `npm run build` ausführen, dann läuft der Lauf parallel.
- Die Ausgabe jedes Skripts wird gepuffert. Die Zeilen erscheinen am Ende in fester Reihenfolge (Welle, dann Punkt).

## Nachtmodus-Beleg (seit W17)

`npm run nacht:beleg` führt nacheinander zwei volle Gesamtläufe mit der Playwright-Uhr auf 12:00 Berlin und 23:00 Berlin aus und vergleicht danach Ergebnis-JSONs und Screenshots. Einzeln geht das mit `node scripts/nachtmodus-beleg.mjs --lauf 12`, `--lauf 23` und `--vergleich`. Für die Uhr setzt der Läufer `HAUSBOARD_PRUEF_UHR_ISO` und lädt `scripts/lib/pruef-uhr-vorlauf.mjs` über `NODE_OPTIONS=--import=…`; der Vorlauf stellt jede Seite vor ihrer ersten Navigation und schaltet den Test-Nachtmodus auf `auto`. Store-Bild-Generator (`w7-p1-generate.mjs`, `w9-p4`) bleibt unverändert auf seiner festen 12:00-Zeit. W18: `nacht:beleg` ist regelmäßig (vor Veröffentlichungen und nach größeren Wellen) zu fahren; feste Schwellen in `scripts/nachtmodus-beleg.mjs` (`SCHWELLEN`) trennen Prüfaussagen (`ok`, `rot`, `status`, `gruen`, `ergebnis` usw., Abweichung max 0) von Detailabweichungen (max 10 Dateien, 1500 Felder gesamt, 1200 Felder je Datei; mindestens 3 Screenshot-Paare und 3 dunklere Paare). Bericht: `screenshots/w18/nachtbeleg/vergleich.json` und `vergleich.md`.

## Startreihenfolge aus Messwerten (seit W17)

Die Reihenfolge der parallelen Skripte kommt nicht mehr aus festen Gewichten. `scripts/check-wellens.mjs` liest `screenshots/wellen/startzeiten.json`: je Skript der gleitende Mittelwert aus den letzten Läufen (0,5 alt + 0,5 neu). Nach jedem Lauf wird die Datei mit den aktuellen Messwerten fortgeschrieben. Fehlt sie, dient der letzte Bericht `screenshots/wellen/uebersicht.json` als Quelle; noch nie gemessene Skripte starten in Planreihenfolge. W18 P4: Zusätzlich wird die Zeit lastnormiert fortgeschrieben (`mittelMsNormiert = Zeit / VM-Last`, Last als Mittel aus `/proc/loadavg` vorher/nachher; Felder `last`, `lastVorher`, `lastNachher`, `normiertMs`). Das Startgewicht ist `mittelMsNormiert`, ersatzweise `mittelMs`; bestehende Einträge ohne Normierung werden beim ersten Schreiben mit der aktuellen Last initialisiert. Im Bericht steht die verwendete Reihenfolge unter `startreihenfolge` mit `gemessenMs`, `lastNormiertMs` und `last`.

## Messkarte vor Veröffentlichungen (seit W18)

`npm run messkarte:pruefen` ist Pflichtschritt vor jeder Veröffentlichung: Es prüft `docs/pwa-geraetemessungen.json` gegen `docs/pwa-geraeteprotokoll.md`, trägt nichts ein und verändert nichts. Damit der Schritt nicht vergessen wird, ruft `scripts/check-wellens.mjs` ihn zu Beginn jedes Prüflaufs auf; ist die Messkarte rot (Exit 1), bricht der Lauf mit klarer Meldung ab. G1–G10 am iPhone bleibt bei Nico.

## Was der Lauf zeigt

- Je Skript eine Zeile: `OK   w5-p1   1.2 s` oder `ROT  w7-p3   183.4 s  Exit 1`.
- Bei Rot: die letzten Zeilen der Ausgabe, die Ursache (Exit-Code oder Zeitüberschreitung 15 min) und der Befehl zum Einzelnachlauf.
- Am Ende die Übersicht je Welle (gesamt, grün, rot, Summe der Stufen), die Gesamtzeit (Wanduhr), der Modus, die Liste der roten Skripte.
- Bericht als JSON: `screenshots/wellen/uebersicht.json` mit Modus, Nebenläufigkeit, Gruppen, Gesamtzeit (`gesamtMs`, `gesamtS`) und je Skript Name, Welle, Ergebnis, Exit-Code, Dauer (`ms` und `s`), Gruppe und Ausgabe-Ende.

Exit-Code 0 heißt: alles grün. Sonst 1.

## Gemessen (W10, 1. Januar 2027)

Voller Lauf mit 36 Skripten (W5 bis W9): **Wanduhr 2 min 14 s** (134 s) im Modus „parallel, bis 4 übrige Skripte, SW-Skripte zusammen mit sw-Sperre“; 35/36 grün. Der eine rote Punkt war `w8-p1`: Im English-Modus erschien während des gleichzeitigen sw.js-Wechsels der Update-Hinweis mit deutschem Text („Neue Fassung bereit.“, „Neu laden“, „Später“) – ein echter Textfund, kein Zeitproblem (Einzelheiten im W10-Bericht).

Einzelmessungen (1. Januar 2027):
- `w7-p5` allein: **33 s** (vorher 2 min 42 s), 15/15 grün. Ursachen der alten Dauer: zwei `waitUntil: "networkidle"`-Aufrufe (scheitern an der offenen SSE-Verbindung `/api/events`, je 30 s Zeitlimit) und ein Klick auf ein fehlendes Begrüßungs-Overlay mit 30-s-Standardzeitlimit je Route.
- `w8-p3` allein: **29 s**, 18/18 grün; `networkidle` ebenfalls durch Warten auf den SW-Cache ersetzt.
- `w7-p5` + `w8-p3` + `w9-p2` gleichzeitig gestartet: **66 s Wanduhr**, alle drei grün (15/15, 18/18, 17/17), `public/sw.js` danach byte-identisch zurückgeschrieben.
- Vergleich W9: 4 min 9 s (249 s) mit serieller SW-Gruppe (`w7-p5` 2 min 41 s, `w8-p3` 30,3 s, `w9-p2` 58,1 s).

## Gemessen (W17, 2. Januar 2027)

- **P1 Einzelmessungen:** `w8-p1` braucht 32 s (Scan 23,2 s, 118 Seiten, 0 Reste; vorher 82 s). `w9-p2` braucht 37 s (Update 20,84 s, Online 8,75 s, Offline 3,88 s, Reconnect 3,17 s; vorher 93 s).
- **P1 drei Gesamtläufe bei VM-Last ≥ 15:** 4 Hintergrundprozesse als Zusatzlast, Suite erzeugt selbst Last bis etwa 19. Alle drei Läufe 37/37 grün: **118,8 s** (Last 15,06 → 19,06), **120,5 s** (Last 17,85 → 18,08), **142,1 s** (Last 16,96 → 15,94). Unter 120 s hält es damit nicht stabil; alle Läufe blieben grün, zwei lagen knapp über 120 s, einer bei 142 s.
- **P2:** Gesamtlauf nach der SW-Warteschlange 37/37 in 105 s (Last 1,96 → 12,38); davor 111 s (Last 1,85 → 11,81). Startzeit unverändert.
- **P3:** Gesamtlauf mit Uhr 12:00 Berlin 37/37 in 98,6 s (Last 9,55 → 14,05), mit Uhr 23:00 Berlin 37/37 in 114,8 s (Last 12,93 → 16,41). Vergleich: Prüfaussagen gleich; 86 von 90 Screenshot-Paaren bei 23:00 dunkler (Verhältnis Nacht/Tag 0,74–0,84 in der Auswahl).
- **P5:** `npm run messkarte:pruefen` meldet 10/10 offene Werte je Gerät (G1–G10) und Exit 0; ein absichtlich eingetragener Wert ergab Exit 1, die Datei wurde unverändert wiederhergestellt.

## Hinweise

- Statische Skripte (W5 fast alle, W6, W7 P1/P2) brauchen nur Node und Vitest.
- Die Browser-Skripte (W6 P5, W7 P3–P5, W8, W9) starten den Harness (`scripts/lib/tv-check-env.mjs`): eingebettetes Postgres, Build, Server, Chromium. Der Harness baut nur neu, wenn sich App-Dateien geändert haben.
- Der Läufer setzt in dieser Umgebung selbst `LD_LIBRARY_PATH` auf `/tmp/chromedeps/root/...` und `FONTCONFIG_PATH` auf `/tmp/chromedeps/etc/fonts` (ersatzweise `/tmp/chromedeps/root/etc/fonts`), wenn die Ordner vorhanden sind. Auf anderen Rechnern bleiben die Werte unberührt.
- Jedes Browser-Skript nutzt seine eigene eingebettete Datenbank. Ein Lauf verändert keine echten Daten.
- Der Seed setzt im Prüf-Harness automatisch die Prüfdaten (Tausch, Urlaub, Einkauf, Testfoto).
- Skripte schreiben ihre Berichte und Screenshots in getrennte Dateien (`screenshots/wN/...`), deshalb stören sie sich parallel nicht.
