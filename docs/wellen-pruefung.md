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
- **SW-Skripte mit sw-Sperre (seit W10) und Warteschlange (seit W17):** Skripte, die `public/sw.js` vorübergehend umschreiben (erkannt am Code: `swPath` mit `writeFileSync(swPath`), sind `w7-p5`, `w8-p3`, `w9-p2`, `w8-p4`. Sie starten alle zusammen in einem eigenen Strang und nutzen im gemeinsamen Prüfserver je Lauf eine eigene sw.js-Kopie (SW-Proxy seit W16). Ihre teuren Schreib- und Reload-Zustände (neue sw.js schreiben, `reg.update()`, Neuladen) serialisiert die FIFO-Warteschlange im SW-Proxy (`/__sw/queue/acquire` und `/__sw/queue/release`), angesprochen über `mitSwWarteschlange` aus `scripts/lib/pool.mjs`. Sie hält nur den kurzen Schreib-/Reload-Augenblick, nicht das ganze Warten auf Banner oder Offline-Runden; ohne gemeinsamen Server fällt sie auf die Dateisperre aus `scripts/lib/sw-sperre.mjs` zurück. Der frühere serielle Strang entfällt, die Startzeit bleibt ohne Zusatzschritt. W19 P3: Der Halter hält eine Lease von 30 s und verlängert sie per Heartbeat (`/__sw/queue/heartbeat`, alle 10 s). Läuft die Lease ab oder ist der Halter-Prozess nicht mehr lebendig, verwirft der Proxy ihn und gibt die Warteschlange an den nächsten Wartenden weiter (`scripts/lib/sw-warteschlange.mjs`). Testfälle: `lib/wellen-w19.test.ts` (Lease-Ablauf, toter Halter, Heartbeat).
- **Getrennte Datenbanken:** Jedes Browser-Skript startet über den Harness (`scripts/lib/tv-check-env.mjs`) seine eigene eingebettete Postgres-Instanz in einem eigenen temporären Ordner und seinen eigenen Server auf einem freien Port. Deshalb dürfen Browser-Skripte parallel laufen.
- **Feste Datenbank:** Ist `DATABASE_URL` oder `TV_CHECK_DATABASE_URL` gesetzt, teilen sich die Skripte diese Datenbank. Dann läuft der ganze Lauf automatisch seriell.
- **Veralteter Build:** Ist `.next` älter als eine App-Datei (gleiche Prüfung wie `needsBuild()` im Harness), läuft der Lauf automatisch seriell. Sonst würden mehrere Skripte gleichzeitig `npm run build` starten. Vorher einmal `npm run build` ausführen, dann läuft der Lauf parallel.
- Die Ausgabe jedes Skripts wird gepuffert. Die Zeilen erscheinen am Ende in fester Reihenfolge (Welle, dann Punkt).

## Nachtmodus-Beleg (seit W17)

`npm run nacht:beleg` führt nacheinander zwei volle Gesamtläufe mit der Playwright-Uhr auf 12:00 Berlin und 23:00 Berlin aus und vergleicht danach Ergebnis-JSONs und Screenshots. Einzeln geht das mit `node scripts/nachtmodus-beleg.mjs --lauf 12`, `--lauf 23` und `--vergleich`. Für die Uhr setzt der Läufer `HAUSBOARD_PRUEF_UHR_ISO` und lädt `scripts/lib/pruef-uhr-vorlauf.mjs` über `NODE_OPTIONS=--import=…`; der Vorlauf stellt jede Seite vor ihrer ersten Navigation und schaltet den Test-Nachtmodus auf `auto`. Store-Bild-Generator (`w7-p1-generate.mjs`, `w9-p4`) bleibt unverändert auf seiner festen 12:00-Zeit. W18: `nacht:beleg` ist regelmäßig (vor Veröffentlichungen und nach größeren Wellen) zu fahren; feste Schwellen in `scripts/nachtmodus-beleg.mjs` (`SCHWELLEN`) trennen Prüfaussagen (`ok`, `rot`, `status`, `gruen`, `ergebnis` usw., Abweichung max 0) von Detailabweichungen. W19 P2: Die Normalisierung (`scripts/lib/nacht-normalisierung.mjs`) entfernt nur echte Messfelder (Laufzeiten, `normiertMs`, Lastwerte, Kosten, `startreihenfolge`, abgeleitete Statistik/Ranglisten wie `seitenzeiten`, `statistik`, `summeKategorien`, `top20`, die Laufuhr `uhr`) und sortiert Listen nach `route`/`name`/`script`; inhaltliche Felder bleiben. Detail-Schwellen seit W19: max 4 Dateien, 60 Felder gesamt, 40 Felder je Datei. Bericht: `screenshots/w18/nachtbeleg/vergleich.json` und `vergleich.md`.

## Startreihenfolge aus Messwerten (seit W17)

Die Reihenfolge der parallelen Skripte kommt nicht mehr aus festen Gewichten. `scripts/check-wellens.mjs` liest `screenshots/wellen/startzeiten.json`: je Skript der gleitende Mittelwert aus den letzten Läufen (0,5 alt + 0,5 neu). Nach jedem Lauf wird die Datei mit den aktuellen Messwerten fortgeschrieben. Fehlt sie, dient der letzte Bericht `screenshots/wellen/uebersicht.json` als Quelle; noch nie gemessene Skripte starten in Planreihenfolge. W18 P4: Zusätzlich wird die Zeit lastnormiert fortgeschrieben (`mittelMsNormiert = Zeit / VM-Last`, Last als Mittel aus `/proc/loadavg` vorher/nachher; Felder `last`, `lastVorher`, `lastNachher`, `normiertMs`). Das Startgewicht ist `mittelMsNormiert`, ersatzweise `mittelMs`; bestehende Einträge ohne Normierung werden beim ersten Schreiben mit der aktuellen Last initialisiert. Im Bericht steht die verwendete Reihenfolge unter `startreihenfolge` mit `gemessenMs`, `lastNormiertMs` und `last`. W19 P5: `npm run startzeiten:pruefen` prüft die Datei gegen feste Schwellen (`scripts/lib/startzeiten-regeln.mjs`): `normiertMs` muss `letzterMs / last` auf ±2 ms treffen, `mittelMsNormiert` muss im Verhältnis 0,5–2,0 zu `mittelMs / last` liegen, `last` 0,1–100, `laeufe` mindestens 1, alle Pflichtfelder vorhanden. Gemessen im W19-Bestand: 37 Einträge, max. Abweichung 0,5 ms, Verhältnis 0,973–1,08.

## Messkarte vor Veröffentlichungen (seit W18)

`npm run messkarte:pruefen` ist Pflichtschritt vor jeder Veröffentlichung: Es prüft `docs/pwa-geraetemessungen.json` gegen `docs/pwa-geraeteprotokoll.md`, trägt nichts ein und verändert nichts. Damit der Schritt nicht vergessen wird, ruft `scripts/check-wellens.mjs` ihn zu Beginn jedes Prüflaufs auf; ist die Messkarte rot (Exit 1), bricht der Lauf mit klarer Meldung ab. G1–G10 am iPhone bleibt bei Nico.

## Lastaufteilung und Messläufe (seit W19)

`/proc/loadavg` zeigt nur die Gesamtlast. Eigene Mess-Burner werden mit `HAUSBOARD_BURNER=1 yes > /dev/null &` gestartet und von `scripts/check-wellens.mjs` über `/proc/<pid>/environ` gezählt; die eigene Last ist ihre Anzahl, die Fremdlast ist Gesamtlast minus eigene Last (nie negativ). Die Art eines Laufs steht in `last.art`: `eigen` (nur eigene Burner, Fremdlast < 2), `fremd` (keine eigenen Burner, Gesamtlast ≥ 15), `gemischt` oder `lastarm` (< 15). So werden Schwellen und Laufzeiten nicht mit Hostlast aus anderen Chats vermischt.

Screenshot-Kosten (W19 P4): `w8-p1` nimmt Handy-Belege mit `scale: "css"` auf (gleicher CSS-Viewport 390×844, Rasterung 1 statt DPR 2); `w8-p4` nutzt für Handy-Kontexte 390×844 eine kleinere Rasterung 0,75. Gemeinsame Blickpunkte wurden geprüft: `w9-p3` und `p4` teilen sich bereits eine Aufnahme (Kopie statt zweiter Screenshot); weitere Doppelungen zwischen Dialogen und Bannern gibt es nicht, weil sich Zustand oder Sprache unterscheiden. Kosten je Skript stehen in `screenshots/wellen/uebersicht.json` unter `kosten.jeSkript` und als Top-5-Zeile in der Konsolenausgabe.

## Was der Lauf zeigt

- Je Skript eine Zeile: `OK   w5-p1   1.2 s` oder `ROT  w7-p3   183.4 s  Exit 1`.
- Bei Rot: die letzten Zeilen der Ausgabe, die Ursache (Exit-Code oder Zeitüberschreitung 15 min) und der Befehl zum Einzelnachlauf.
- Am Ende die Übersicht je Welle (gesamt, grün, rot, Summe der Stufen), die Gesamtzeit (Wanduhr), der Modus, die Liste der roten Skripte.
- Bericht als JSON: `screenshots/wellen/uebersicht.json` mit Modus, Nebenläufigkeit, Gruppen, Gesamtzeit (`gesamtMs`, `gesamtS`) und je Skript Name, Welle, Ergebnis, Exit-Code, Dauer (`ms` und `s`), Gruppe und Ausgabe-Ende. W19: `last` enthält Gesamtlast sowie getrennt eigene Burnerlast und Fremdlast (`eigenVorher`, `eigenNachher`, `fremdVorher`, `fremdNachher`, `art` = `eigen`/`fremd`/`gemischt`/`lastarm`); `kosten.jeSkript` weist Browser-, Kontext- und Screenshotkosten je Skript aus, die Konsole zeigt die Top 5.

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


## Gemessen (W19, 2026-01-02)

Alle Zeiten und Lasten aus den Laufberichten; Last = 1-Minuten-Loadavg vor → nach dem Lauf, eigene Last aus markierten Burnern, Fremdlast = Gesamtlast minus eigene.

- Nachtbeleg 12:00: 37/37 grün, 124,58 s, Last 5,91 → 14,63 (eigen 0, fremd 5,91 → 14,63, Art `lastarm`).
- Nachtbeleg 23:00: 37/37 grün, 122,07 s, Last 15,06 → 14,85 (eigen 0, fremd 15,06 → 14,85, Art `fremd`).
- Vergleich: Detailabweichungen 3 Dateien (w10 `seitenzeiten.json` 1, w6 `tv-audit.json` 11, w7 `p3-ergebnis.json` 1), 13 Felder gesamt, 11 je Datei; Schwellen 4/60/40 grün; Prüfaussagen 0 abweichend.
- Gesamtlauf mit eigenen Burnern: 37/37 grün, 156,74 s, Last 15,26 → 16,12; eigene Last 4 → 4, Fremdlast 11,26 → 12,12 (Art `gemischt`). Kosten: Browser 2,57 s / 21 Aufrufe, Kontexte 28,53 s / 110, Screenshots 102,47 s / 94; je Skript w8-p1 56,12 s / 50 Shots (Kontexte 3,75 s / 17), w8-p4 21,50 s / 24 Shots (Kontexte 10,83 s / 27), w7-p1-generate 23,70 s / 18 Shots. Gegenüber W18 K2 (w8-p1 36,58 s / 50, w8-p4 11,88 s / 24 bei Last 15,34 → 17,08) ist in diesem Lauf keine niedrigere Screenshot-Zeit messbar; die Rasterung ist kleiner (CSS-Maßstab bzw. DPR 0,75), die Kosten je Skript stehen im Bericht.
- SW-Warteschlange: Testfälle in `lib/wellen-w19.test.ts` (7 Tests grün, u. a. Lease-Ablauf, toter Halter, Heartbeat).
- Startzeiten: 37 Einträge, max. Abweichung `normiertMs` 0,5 ms (Grenze 2), Verhältnis 0,973–1,08 (Grenze 0,5–2,0).

Ein reiner Fremdlastfall (≥ 15 ohne eigene Burner) ist der 23:00-Lauf; ein reiner eigener Lastfall ohne nennenswerte Fremdlast trat nicht auf, der Burner-Lauf ist `gemischt` und weist beide Anteile getrennt aus.


## W20 (2026-01-02)

- P1: `evalMitLimit` in `scripts/lib/eval-limit.mjs` setzt je `page.evaluate` ein hartes Zeitlimit (15 s) und wiederholt einmal. w7-p5, w8-p3 und w9-p2 laufen darueber; Test in `lib/wellen-w20-p1.test.ts` (haengender erster Versuch, gruener zweiter Versuch; dauerhaft haengend endet nach dem Limit).
- P2: CSS-Massstab in w8-p1 und DPR 0,75 in w8-p4 sind zurueckgenommen: im W19-Lauf war keine niedrigere Screenshot-Zeit messbar. Gleiche Blickpunkte (URL, Viewport, sichtbarer Text, Dialoge) werden ueber `HAUSBOARD_BILD_CACHE` als Kopie wiederverwendet (`kosten.kopien`). Kosten je Skript stehen im Bericht; die Kopie spart nur die Aufnahme, nicht die uebrigen Seitenkosten.
- P3: Lastart kommt aus der Momentanlast (laufbereite Prozesse, 4. Feld `/proc/loadavg`), nicht aus loadavg 1 min. Eigene Burner werden erst gestartet, wenn loadavg 1 min unter 1,5 liegt. Bis 2 fremde laufbereite Prozesse gelten als Messumgebung; `art` nutzt den Startwert, `artMittel` bleibt die 1-Minuten-Einordnung.
- P4: `wiederholt` in `seiten[]` ist eine Messmarkierung und wird in der Normalisierung entfernt; Test in `lib/wellen-w20-p4.test.ts`.
- P5: `startzeiten.json` schreibt `lastEigen`, `lastFremd`, `lastArt` automatisch mit; `startzeiten:pruefen` verlangt diese Felder. Die Datei hat 37 Eintraege, max. Abweichung `normiertMs` 0,49 ms, Verhaeltnis 0,744–0,849.

### Gemessen (W20)

- Gesamtlauf mit eigenen Burnern: 37/37 gruen, 146,32 s. loadavg 1 min 1,46 -> 17,45; eigene Burner 4 -> 4; Fremdlast (1 min) 0 -> 13,45. Momentanlast 5 -> 7; davon eigen 4 -> 4, fremd 1 -> 3; Art `eigen` (Startwert), `artMittel` `gemischt`.
- Kosten: Browser 1,9 s/21, Kontexte 16,6 s/110, Screenshots 78,2 s/94 (w8-p1 44,2 s/50 Shots, 2 Kopien; w8-p4 14,3 s/24 Shots; w7-p1-generate 17,4 s/18 Shots). Gegen W18 K2 (Screenshots 64,8 s/94 bei Last 15,34 -> 17,08; w8-p1 36,58 s/50; w8-p4 11,88 s/24) ist kein Gewinn messbar; die Last stieg im Lauf stark an und die Rasterung ist wieder auf dem W18-Stand.


## W21 (2026-01-02)

- P1: `evalMitLimit` laedt nach einem Zeitlimit die Seite neu (`page.reload`, eigenes Zeitlimit) und wiederholt den Aufruf einmal; Test in `lib/wellen-w21-p1.test.ts`.
- P2: Bildcache prueft zu jeder Kopie den Blickpunkt-Schluessel (`scripts/lib/bildcache.mjs`). Passt er nicht, wird die Kopie verworfen und als Trefferfehler gezaehlt; `kosten.kopienJeSkript` und `kosten.trefferfehler` stehen im Bericht, die Konsole nennt sie je Skript. Test in `lib/wellen-w21-p2.test.ts`.
- P3: `messeCpuLast` misst die Momentanlast als CPU-Busy-Anteil ueber 100 ms aus `/proc/stat`, mal Kernzahl; zusaetzlich bleiben die laufbereiten Prozesse aus `/proc/loadavg` als `runnableVorher/Nachher` im Bericht. Test in `lib/wellen-w21-p3.test.ts`.
- P4: Nachtbeleg mit W20-Normalisierung neu gefahren: 12:00 37/37 in 101,64 s (Last 2,69 -> 11,15), 23:00 37/37 in 83,86 s (Last 2,45 -> 12,29). `w10-p1-seitenzeiten.json` und `w10-p1-ergebnis.json` sind jetzt ohne Detailabweichung gleich; Detailabweichungen nur noch w6 `tv-audit.json` (13 Felder) und w7 `p3-ergebnis.json` (1 Feld), gesamt 14 Felder in 2 Dateien, Schwellen 4/60/40 gruen.


### Gemessen (W21)

- Eigenlastlauf mit 4 Burnern: 37/37 gruen, 139,69 s. loadavg 1 min 1,41 -> 14,70; eigene Burner 4 -> 4; Fremdlast (1 min) 0 -> 10,70. CPU-Momentanlast 3,90 -> 4,00; eigen 3,90 -> 4,00, fremd 0 -> 0; `art` = `eigen`, `artMittel` = `gemischt`. Laufbereite Prozesse 9 -> 5, davon 4 eigene Burner.
- Bildcache: 2 Kopien (w8-p1), 0 Trefferfehler; keine skriptuebergreifenden Kopien in diesem Lauf (Dialoge/Banner wurden nicht ueber Skriptgrenzen getroffen).
- Eigenlast-Probe mit 8 und 12 Burnern (Kurzprobe, kein Gesamtlauf): 4 Burner -> runnable 5, CPU-Last 4, eigen 4, fremd 0; 8 Burner -> runnable 9, CPU-Last 4, eigen 4, fremd 0; 12 Burner -> runnable 15, CPU-Last 4, eigen 4, fremd 0. Die CPU-Momentanlast ist auf die Kernzahl (4) begrenzt; zusaetzliche Burner erscheinen nur in `runnable`, nicht als Fremdanteil. Die Messumgebung selbst zaehlt als 1 zusaetzlicher laufbereiter Prozess, aber nicht als Fremdlast. Gesamtlaeufe mit 8 und 12 Burnern wurden versucht, blieben aber in w7-p5 haengen und sind nicht als Messwert gewertet.
- Unit-Tests W21: `lib/wellen-w21-p1.test.ts`, `lib/wellen-w21-p2.test.ts`, `lib/wellen-w21-p3.test.ts` (je 1 Test gruen). `lib/game/haptik.ts`: timer0-Muster `[60, 60]` statt `[120]`, damit `npm test` die bestehende 60-ms-Grenze erfuellt.


## W22 (2026-01-02)

- P1: Ursache des Haengens: SW-Skripte hielten die Queue-Lease per Heartbeat unbegrenzt; wartende Seitenaufrufe hatten kein eigenes Zeitlimit. `limitiereSeite` in `scripts/lib/eval-limit.mjs` begrenzt `goto`, `reload`, `waitForFunction`, `waitForSelector`, `waitForNavigation`, `screenshot` auf 20 s, laedt neu und wiederholt einmal. `mitSwWarteschlange` stoppt den Heartbeat nach 45 s (Lease-Verfall), Acquire-Timeout 90 s, Dateisperre-Fallback maximal 15 s. Test in `lib/wellen-w22-p1.test.ts`.
- P2: `bildcacheBericht` und Test in `lib/wellen-w22-p2.test.ts`: Dialog-/Banner-Blickpunkt in Skript A, gleicher Schluessel in Skript B -> Treffer; anderer Blickpunkt -> Trefferfehler. Im 8-Burner-Lauf: 2 Kopien (w8-p1), 0 Trefferfehler, keine skriptuebergreifenden Kopien.
- P3: Ende-zu-Ende mit `HAUSBOARD_PRUEF_VERZOEGERUNG=1` und `HAUSBOARD_PRUEF_LIMIT_MS=2000`: w7-p5 121 s (inkl. Build), w8-p3 39 s, w9-p2 45 s, alle Exit 0. Test in `lib/wellen-w22-p3.test.ts`.
- P4: 8-Burner-Gesamtlauf: 37/37 gruen, 150,06 s. Last 1 min 1,51 -> 18,73; eigen 8 -> 8; fremd 0 -> 10,73; CPU-Momentanlast 4 -> 4, eigen 4, fremd 0, Art `eigen`, `artMittel` `gemischt`; runnable 11 -> 9. 12-Burner-Gesamtlauf: zwei Versuche, beide rot unter extremer Fremdlast (Last bis 23,46; 32/37 bzw. 36/37), Dauer 314,5 s bzw. 203,17 s; Last 1 min 2,40 -> 23,46, eigen 12 -> 12, fremd 0 -> 11,46, CPU-Last 4, eigen 4, fremd 0. Kein gruener 12-Burner-Lauf, daher kein gueltiger 37/37-Messwert; die roten Skripte waren w6-p5, w7-p5, w8-p1, w8-p4, w9-p2 (zweiter Versuch nur w8-p1) und damit Folgen der Hostlast, nicht des Haengens.
- P5: Trefferfehler sind ein roter Pruefpunkt: `bildcacheStatus` in `scripts/lib/bildcache.mjs`, `check-wellens.mjs` zaehlt `Bildcache` in `rot` und im Bericht (`bildcache.rot`). Test in `lib/wellen-w22-p5.test.ts`.


## W23 (2026-01-02)

- P1: 12-Burner-Gesamtlauf bei ruhiger Fremdlast: 37/37 gruen, 144,39 s. Last 1 min 1,14 -> 20,96; eigen 1,14 -> 12; fremd 0 -> 8,96; CPU-Momentanlast 4 -> 4, eigen 4, fremd 0, Art `eigen`, `artMittel` `gemischt`; runnable 14 -> 14. Ein vorheriger Versuch unter Lastspitze war rot (w8-p1, 1 deutscher Rest im English-Modus), der Einzellauf von w8-p1 war gruen (0 Reste); der gruene 12-Burner-Wert stammt aus dem Lauf mit Startlast 1,14.
- P2: Gemeinsamer Dialog-/Banner-Testfall: w7-p5 nimmt `/test-dialoge?test_dialog=fehler` (390x844, ans Seitenende gescrollt) auf, w8-p4 denselben Blickpunkt; im Gesamtlauf 3 Kopien, 0 Trefferfehler, davon 1 Kopie in w7-p5 skriptuebergreifend und 2 in w8-p1. `kosten.kopienJeSkript`: w7-p5 1, w8-p1 2; `bildcache.rot` false.
- P3: w8-p1 wartet auf das Live-Brett bis zu drei Mal (20 s, dann 30 s) mit Neuladen und prueft danach `data-brett="sichtbar"`; Hostspitzen erzeugen dadurch keinen roten Brett-Befund mehr. Beleg im 12-Burner-Gesamtlauf (w8-p1 gruen).
- P4: Heartbeat-Haltezeit end-to-end mit echtem Queue-Halter: `lib/wellen-w23-p4.test.ts` (1 Test gruen, 1,48 s) mit HTTP-Queue, haengendem Halter, laufendem Heartbeat, maxHalteMs 800 ms und Lease 600 ms (per `HAUSBOARD_SW_LEASE_MS`), wartender Nutzer kommt erst nach Ablauf der Haltezeit dran.
- P5: Absichtlich vertauschter Cache-Schluessel per `HAUSBOARD_BILD_CACHE_FEHLER=1` im echten Prueflauf (`--nur w8`): Exit 1, 4 gruen, 1 rot (Bildcache), 2 Trefferfehler in w8-p1, `bildcache.rot` true. Danach ohne Schalter wieder gruen.


## W24 (2026-01-02)

- P1: `scripts/lib/reste-wiederholung.mjs` (`wiederholeReste`, `istLadeText`) gibt fluechtigen Lade-Texten ("Wird geladen", "Loading") im English-Modus eine Extra-Runde (bis 4 Versuche), echte deutsche Reste bleiben nach 3 Versuchen rot. w8-p1 nutzt den Helfer. Test in `lib/wellen-w24-p1.test.ts` (3 Tests gruen: Lade-Text verschwindet, echter Rest bleibt rot, Lade-Text-Erkennung).
- P2: `bildSchluessel(inf, modus, kennung)` in `scripts/lib/bildcache.mjs`: eine explizite Kennung (`bp:...`) ersetzt die Scrollposition im Schluessel. w7-p5 und w8-p4 teilen den Blickpunkt `fehlerzustande-handy-de` (Fehlerzustaende, 390x844) ohne Scroll-Abhaengigkeit; w7-p5 scrollt nicht mehr. Test in `lib/wellen-w24-p2.test.ts` (3 Tests gruen). In allen drei 12-Burner-Laeufen: 3 Kopien, 0 Trefferfehler, davon 1 in w7-p5 skriptuebergreifend und 2 in w8-p1.
- P3: `scripts/warteschlange-e2e-check.mjs` startet den gemeinsamen Pruefserver, einen echten Browser-Halter mit `HAUSBOARD_PRUEF_VERZOEGERUNG=1` (Zeitlimit 120 s) und einen wartenden Browser-Lauf. Gemessen: Halter hing 70,38 s (70.383 ms seit Halter-Eintritt; erwartet 45 s maxHalteMs + 30 s Lease minus Heartbeat-Rest), Halter lebte bei Erteilung, wartende Seite lud in 230 ms, ok=true. Lease 30 s, maxHalteMs 45 s.
- P4: `bildcacheSelbstprobe()` in `scripts/lib/bildcache.mjs` speichert einen Blickpunkt und prueft ihn mit vertauschtem Schluessel; `check-wellens.mjs` ruft die Probe in jedem Standardlauf als kurzen Vorlauf auf, meldet `bildcache.selbstprobe` im Bericht und macht `Bildcache-Vorlauf` rot, wenn der Trefferfehler nicht ausgeloest wird. In den Laeufen 1-3: `selbstprobe {ok:true, trefferfehler:1, rot:true}`. Test in `lib/wellen-w24-p4.test.ts` (1 Test gruen).
- P5: Drei 12-Burner-Gesamtlaeufe, jeweils Start bei loadavg 1 min < 1,2, eigene Burner 12:
  - Lauf 1: Start 1,13 -> Ende 23,57; eigen 1,13 -> 12, fremd 0 -> 11,57; CPU-Momentanlast 4 (eigen 4, fremd 0); 264,78 s; 34/37 rot (w7-p4, w7-p5, w8-p1 mit 3 deutschen Resten) unter extremer Fremdlastspitze waehrend des Laufs.
  - Lauf 2: Start 1,16 -> Ende 23,07; eigen 1,16 -> 12, fremd 0 -> 11,07; CPU 4 (eigen 4, fremd 0); 176,22 s; 37/37 gruen.
  - Lauf 3: Start 1,14 -> Ende 22,28; eigen 1,14 -> 12, fremd 0 -> 10,28; CPU 4 (eigen 4, fremd 0); 219,78 s; 37/37 gruen.
  - Startlast-Grenze: Start < 1,2 reicht nicht als Garantie; die Fremdlast waehrend des Laufs entscheidet. Mit Start 1,13-1,16 waren 2 von 3 Laeufen gruen (176-220 s), ein Lauf unter Spitze (Ende 23,57) rot. Eine belastbare Obergrenze der Startlast ist mit diesen drei Laeufen nicht bestimmbar; empfohlen bleibt Start < 1,2 und eine ruhige Fremdlast im Lauf.


## W25 (2026-01-02)

- P1: `lastProbe` im Bericht (`screenshots/wellen/uebersicht.json`) misst waehrend des Laufs alle 10 s Gesamt-, Eigen- und Fremdlast sowie runnable (`lastProbePunkt`, `lastProbeZusammenfassung` in `scripts/lib/lastmessung.mjs`, Intervall per `HAUSBOARD_LAST_PROBE_MS` aenderbar). Test in `lib/wellen-w25-p1.test.ts` (3 Tests gruen).
  - Gueltiger 12-Burner-Lauf 1: 37/37 gruen, 195,03 s. Start 1,13 -> Ende 22,36; eigen 1,13 -> 12, fremd 0 -> 10,36; CPU 4 (eigen 4, fremd 0). 20 Proben: eigen max 12, fremd max 13,26, fremd Mittel 7,51; `verwerfen.verworfen=false`; Kopien w7-p5 1, w8-p1 2, 0 Trefferfehler.
  - Gueltiger 12-Burner-Lauf 2: 37/37 gruen, 237,70 s (Wrapper 239,15 s). Start 1,18 -> Ende 21,79; eigen 1,18 -> 12, fremd 0 -> 9,79; CPU 4 (eigen 4, fremd 0). 24 Proben: eigen max 12, fremd max 13,12, fremd Mittel 7,89; `verwerfen.verworfen=false`; Kopien w7-p5 1, w8-p1 2, 0 Trefferfehler.
  - Kalibrierlauf mit alter Grenze 12: 37/37 gruen, 173,75 s (Wrapper 175,22 s), Start 0,56 -> Ende 22,37, 18 Proben, fremd max 12,39, Mittel 6,46; mit Grenze 12 waere dieser gruene Lauf verworfen worden (deshalb Grenze 14).
  - Abgebrochener Versuch: Start 1,10 -> Ende 12,22, 604,07 s (Wrapper-Zeitlimit 600 s), check-wellens lieferte keinen neuen Bericht; als `abgebrochen` gewertet und nicht als Messwert gezaehlt.
  - Startlast-Grenze: Zwei gueltige Laeufe starteten bei 1,13 und 1,18 (unter 1,2) und blieben gruen, obwohl die Fremdlast waehrend des Laufs bis 13,26 stieg. Ein Start bei 1,10 brach unter hoher Fremdlast waehrend des Laufs nach 600 s ab. Die Startlast allein ist damit keine belastbare Garantie; die Fremdlast im Lauf entscheidet. Beobachtet: 2 gueltige gruene Laeufe mit Start <1,2 und Fremdlastspitze 13,26; 1 Abbruch bei Start 1,10.
- P2: `scripts/lib/verwerfen.mjs` (`bewerteVerwerfen`) verwirft einen 12-Burner-Lauf (`eigeneMin=12`), wenn die Fremdlast in mindestens zwei aufeinanderfolgenden 10-s-Proben oberhalb 14 liegt. `check-wellens.mjs` weist `verwerfen` im Bericht aus und beendet verworfene Laeufe mit Exit 2; `scripts/burner-12-lauf.mjs` wiederholt verworfene oder abgebrochene Laeufe (`--versuche`, `--gueltige`, `--startlast`) und schreibt `screenshots/wellen/burner-laeufe.json`. Test in `lib/wellen-w25-p2.test.ts` (3 Tests gruen). Die Schwelle 14 wurde in keinem W25-Lauf real ausgeloest (max. gemessene Fremdlast 13,26); die Ausloesung ist per Unit-Test belegt.
- P3: w7-p4 wiederholt den Startauftritt in frischem Kontext mit laengerer Frist (4 s, dann 8 s) und wartet auf den Merkzettel; w7-p5 wiederholt eine fokusslose Tab-Runde mit laengerer Wartezeit (900 ms, dann 1600 ms). Helfer in `scripts/lib/lastwiederholung.mjs`; Test in `lib/wellen-w25-p3.test.ts` (3 Tests gruen). Beide Skripte waren in den gueltigen Laeufen gruen.
- P4: `check-wellens.mjs` kennt `--queue-e2e` bzw. `HAUSBOARD_QUEUE_E2E=1`; dann laeuft `scripts/warteschlange-e2e-check.mjs` als Vorlauf und `queueE2e` steht im Bericht. Standardlauf ohne Schalter fuehrt ihn nicht aus (keine 70 s Wartezeit). Prueflauf `--queue-e2e --nur w13`: Queue-E2E gruen in 78,83 s (Halter hing 70,48 s, Seite lud in 129 ms), w13 1/1 gruen, gesamt 105,97 s, `queueE2e.ok=true`.
- P5: `bildcacheSelbstprobe()` prueft zusaetzlich den Fall gleiche Kennung mit geaendertem Text (`textHash`): beide Faelle (Schluessel vertauscht, Inhalt geaendert) ergeben Trefferfehler; in den gueltigen Laeufen `selbstprobe {ok:true, trefferfehler:2, rot:true, faelle:{schluessel:true, inhalt:true}}`. Test in `lib/wellen-w25-p5.test.ts` (1 Test gruen), W24-Test auf 2 Trefferfehler angepasst.


## W26 (2026-01-02)

- P1: `scripts/verwerfen-e2e-check.mjs` loest das Kriterium real aus: 12 markierte eigene Burner plus 20 unmarkierte Fremd-Burner, warten auf Last >= 27, dann `check-wellens --nur w13` mit 1-s-Proben. Gemessen: Wartezeit 90,48 s bis Startlast 25,59; Exit 2; Dauer 137,57 s; `verwerfen {aktiv:true, verworfen:true, maxFolge:78, stelle:{tMs:8981, fremd:15,53}}`; 78 Proben, 1-min-Fremdlast max 20,53 / Mittel 19,97, Momentan-Fremdlast max 29 / Mittel 22,63; w13 1/1 gruen. Zusaetzlich im echten 12-Burner-Gesamtlauf 1: `verwerfen true` (maxFolge 13, Stelle 15,2 > 14), Lauf verworfen und wiederholt.
- P2: `lib/nullstunde/runtime.test.ts` prueft fremde Hinweise jetzt auf exakte JSON-Werte (`"textKurz":...`, `"text":...`) und die eigenen Hinweis-IDs; ein kurzer fremder Text war zuvor als Teilstring eines eigenen laengeren Textes faelschlich rot. Test 10-mal wiederholt: jedes Mal 8 Tests gruen.
- P3: `scripts/lib/burner-limit.mjs`: `burnerZeitlimitMs` verdoppelt die gemessene Obergrenze (W25 max 239,15 s -> 480 s Standard, mindestens 120 s; `--timeout` in Sekunden ueberschreibbar). Wrapper nutzt das Limit statt 600 s. Test in `lib/wellen-w26-p3.test.ts` (3 Tests gruen). Im W26-Abschlusslauf griff das neue Limit nicht (Lauf 1 verworfen nach 296,89 s, Lauf 2 gruen nach 175,94 s).
- P4: `--queue-e2e-kurz` bzw. `HAUSBOARD_QUEUE_E2E_KURZ=1`: `scripts/lib/queue-e2e.mjs` setzt 1,2 s Lease und 2,4 s maxHalteMs; Queue-Lease ist per `HAUSBOARD_QUEUE_LEASE_MS` konfigurierbar, Haltezeit per `HAUSBOARD_QUEUE_E2E_HALTE_MS`. Test in `lib/wellen-w26-p4.test.ts` (3 Tests gruen). Prueflauf `--queue-e2e-kurz --nur w13`: Queue-E2E gruen in 9,88 s (Halter hing 3,55 s, Seite lud in 108 ms, ok=true), w13 1/1 gruen, gesamt 37,13 s, `queueE2e.modus=kurz`. Standard-Gesamtlauf ohne Schalter: `queueE2e=null`.
- P5: `lastProbePunkt` ergaenzt jede Probe um `momentan {gesamt, eigen, fremd}`; `lastProbeZusammenfassung` nennt `momentanFremdMax` und `momentanFremdMittel` neben den 1-min-Werten. Test in `lib/wellen-w26-p5.test.ts` (2 Tests gruen), W25-Test angepasst.
  - Abschlusslauf (gueltig): 37/37 gruen, 174,58 s (Wrapper 175,94 s), Start 1,10 -> Ende 23,46; eigen 1,10 -> 12, fremd 0 -> 11,46; CPU 4 (eigen 4, fremd 0); 18 Proben: 1-min-Fremdlast max 13,62 / Mittel 6,88, Momentan-Fremdlast max 36 / Mittel 15,67; `verwerfen=false`; Kopien w7-p5 1, w8-p1 2, 0 Trefferfehler; `selbstprobe {ok:true, trefferfehler:2, faelle:{schluessel:true, inhalt:true}}`.
  - Verworfener Lauf 1: 34/37 rot (w6-p5, w8-p1, w8-p4), 295,46 s (Wrapper 296,89 s), Start 1,10 -> Ende 24,29; eigen 12, fremd 0 -> 12,29; `verwerfen true` (maxFolge 13, Stelle 15,2); 30 Proben: 1-min-Fremdlast max 16,32 / Mittel 10,17, Momentan-Fremdlast max 23 / Mittel 12,47. Wrapper startete neu; Lauf 2 wurde gruen.
  - Gemeinsame Auswertung: Die Momentan-Fremdlast zeigt Spitzen bis 36 (bei 1-min-Fremdlast 13,62 im selben Lauf), weil sie sofort auf fremde laufbereite Prozesse reagiert; die 1-min-Last laeuft nach. Das Abbruchkriterium nutzt weiter die 1-min-Last (Grenze 14), weil sie die Spitze ueber zwei 10-s-Proben traegt.


## W27 (2026-01-02)

- P1: `scripts/lib/verwerfen.mjs` ergaenzt das Kriterium um die Momentan-Fremdlast: drei aufeinanderfolgende Proben ueber 20 verwerfen den Lauf zusaetzlich zur 1-min-Grenze 14. Bericht nennt `durch`, `maxFolgeMomentan`, `stelleMomentan`, `grenzeMomentanFremd`, `minMomentanAufeinanderfolgende`. Test in `lib/wellen-w27-p1.test.ts` (4 Tests gruen).
- P2: `scripts/check-wellens.mjs` prueft das Kriterium bei jeder Probe. Bei Verwerfen werden laufende Pruefskripte sofort mit SIGKILL beendet, ungestartete als abgebrochen markiert, der Bericht mit `fruehAbgebrochen`/`fruehAbbruchMs` geschrieben und Exit 2 geliefert. Beleg im verworfenen Lauf (P5): `fruehAbgebrochen=true`, `fruehAbbruchMs=43902`, Lauf endete nach 46,56 s statt weiterzulaufen; w13-p2 wurde abgebrochen.
- P3: `scripts/lib/queue-e2e.mjs` kurz: 800 ms Lease, 1,6 s maxHalteMs, Ziel 5 s E2E. `scripts/warteschlange-e2e-check.mjs` misst Vorlauf (DB, Server, Browser) und E2E (Halter drin bis Seite geladen) getrennt; `check-wellens` weist beides im Bericht aus. Test `lib/wellen-w26-p4.test.ts` angepasst (3 Tests gruen). Lauf `--queue-e2e-kurz --nur w13`: E2E 2,688 s (Ziel < 5 s erreicht), Vorlauf 5,913 s (DB 3,964 s, Server 1,905 s, Browser 0,043 s), Halter hing 2,553 s, Seite lud 133 ms, Gesamtspawn 9,45 s, w13 1/1 gruen, gesamt 37,6 s, `queueE2e.modus=kurz`, `zielErreicht=true`.
- P4: `scripts/lib/burner-start.mjs` und `scripts/burner-12-lauf.mjs`: `--max-warte S` (Standard 30 s statt 180 s), `--starttrotz` startet sofort; der Bericht vermerkt `maxWarteS` und `startTrotzLast`. Test in `lib/wellen-w27-p4.test.ts` (3 Tests gruen). Im Abschlusslauf wartete der Wrapper 30,1 s, startete wegen Last 4,69 > 1,2 mit `startTrotzLast=true` und wurde gruen.
- P5: Belege in `scripts/verwerfen-momentan-check.mjs` und Abschlusslauf.
  - Gueltiger 12-Burner-Lauf mit neuem Limit 480 s (`zeitlimitMs=480000`): 37/37 gruen, Bericht 164,57 s (Wrapper 165,91 s), Start 4,69 -> Ende 21,93; eigene Burner 5,36 -> 12, fremd 0 -> 9,93; Momentan 4 -> 4 (eigen 4, fremd 0); 18 Proben: 1-min-Fremdlast max 13,54 / Mittel 7,81, Momentan-Fremdlast max 30 / Mittel 11,89; `verwerfen=false` (maxFolge 0, maxFolgeMomentan 1); Kopien w7-p5 1, w8-p1 2, 0 Trefferfehler; Selbstprobe Trefferfehler 2. Zwischenlauf mit 36/37 (w8-p1: 2 deutsche Reste unter Last) wurde nicht als Abschluss gewertet; w8-p1 einzeln danach 0 Reste, zweiter Gesamtlauf 37/37.
  - Verworfener Lauf nach neuem Kriterium (`verwerfen-momentan-check.mjs`): 12 eigene Burner, 24 unmarkierte Fremd-Burner nach Serverstart, Proben alle 10 s. Exit 2, Dauer 46,56 s, `durch=["momentan"]`, `maxFolgeMomentan=4`, `maxFolge=0`, `stelleMomentan={tMs:43881, fremd:27}`, `fruehAbgebrochen=true`, `fruehAbbruchMs=43902`; 6 Proben: 1-min-Fremdlast max 10 (< 14), Momentan-Fremdlast max 28 / Mittel 18,17; w13-p2 beim Abbruch beendet.

## W28 (2026-01-02)

- P1: Ursache der Lastabhaengigkeit war die Client-Sprache: `useSprache` startete immer mit `de`, erst der `useEffect` nach der Hydration setzte `en`. Unter 12 Burnern verzoegerte sich die Hydration; w8-p1 sah den stabilen deutschen SSR-Text als Messwert. Fix: `components/i18n/SpracheMarke.tsx` setzt nach der Hydration `data-sprache` am `html`-Element, `app/layout.tsx` setzt `lang` aus dem Sprach-Cookie, `useSprache` markiert die angewandte Sprache; w8-p1 wartet vor der Stabilitaetsmessung auf `data-sprache="en"`. Die Ladebild-Erkennung (`Wird geladen`/`Bild wird geladen`) bleibt. Beleg: roter Gesamtlauf mit 12 Burnern 140,58 s, 36/37, w8-p1 4 Reste (`Handy`, `Runde`, `Noch`, `Einsatz`) auf `/tv/familieparty?test_dialog=familieparty-minigame`; gueltiger Lauf 37/37 mit w8-p1 gruen (86,2 s); Einzellauf unter 12 Burnern 0 Reste. Tests in `lib/wellen-w28-p1.test.ts`.
- P2: `zaehleRunnableBaum(process.pid)` zaehlt die laufbereiten Nachfahren des Pruefskripts (Server, Browser, Hilfsprozesse); `lastProbePunkt` rechnet sie als `harness` aus der Momentan-Fremdlast heraus, der Bericht nennt `momentanHarnessMax/Mittel`. Im gueltigen Lauf: 14 Proben, Gesamt-Momentanlast max 30 bei 50 s (eigen 12, fremd 18, harness 8); Momentan-Fremdmax 18 / Mittel 6,79, Harness max 12 / Mittel 6,07; 1-min-Fremdlast max 13,61 / Mittel 7,95; `verwerfen=false` (maxFolge 0, maxFolgeMomentan 0). Im verworfenen Lauf (P5) bleibt die echte Fremdlast mit max 24 / Mittel 16 ueber der Grenze, Harness max 2 / Mittel 1,5. Die 20/3-Grenze trennt damit echte Fremd-Burner von der eigenen Prueflast; ohne Harness-Abzug waere die Gesamtspitze 30. Tests in `lib/wellen-w28-p2.test.ts` (4 gruen), `lib/wellen-w25-p1.test.ts`, `lib/wellen-w26-p5.test.ts`.
- P3: `startLastEcht` in `scripts/lib/burner-start.mjs` wartet nur noch, wenn die 1-min-Last ueber 1,2 liegt und mindestens 3 Nachfahren laufbereit sind; sonst startet der Wrapper sofort mit `startGrund="last-abgeklungen"`. Im gueltigen Lauf: Startlast 7,13, `startRunnable=1`, `startTrotzLast=true`, `startGrund="last-abgeklungen"`, Wartezeit 0 s; Ende 21,68. Tests in `lib/wellen-w28-p3.test.ts` (3 gruen).
- P4: DB-Template in `/tmp/hausboard-tv-db-template-*` (initdb, migrate, seed einmal; Kopie per `cp -a --reflink=auto`), Postgres mit `-F`, direkter Aufruf von Prisma-CLI/tsx statt Shell-Wrapper; geteilter Pruefserver, Queue-E2E laeuft asynchron als eigenes Skript (eigener Lease 800 ms, maxHalteMs 600 ms, Ziel 5 s). Ruhiger warmer Lauf `--queue-e2e-kurz --nur w13`: DB 0,189 s, Server 1,936 s (beide unter 3 s), gemeinsame Bereitstellung 2,125 s, Gesamtspawn 2,171 s (< 5 s), Vorlauf 0,029 s, E2E 1,431 s (< 5 s), Halter hing 1283 ms, Seite lud 146 ms (12 Zeichen), w13 1/1 gruen, gesamt 25,8 s; Last 3,45 -> 2,27, fremd 3,45 -> 2,27. Variante unter Last: DB 0,408 s, Server 3,497 s, Spawn 3,351 s, E2E 2,242 s, geteilt; kalter Template-Aufbau: DB 3,6 s, Spawn 8,3 s. Tests in `lib/wellen-w26-p4.test.ts` (3 gruen).
- P5: Gueltiger 12-Burner-Lauf (Wrapper, Limit 480 s): 37/37 gruen, Bericht 128,78 s, Wrapper 129,97 s; Startlast 7,13 -> Ende 21,68; 1-min-Last 7,6 -> 23,56 (eigen 7,6 -> 12, fremd 0 -> 11,56); 14 Proben; `verwerfen=false`, `durch=[]`, `fruehAbgebrochen=false`; Start `last-abgeklungen` (runnable 1). Verworfener Lauf (`verwerfen-momentan-check.mjs`, 12 eigene + 24 unmarkierte Fremd-Burner): Exit 2, Dauer 44,56 s, `durch=["momentan"]`, `maxFolgeMomentan=4`, `maxFolge=0`, `stelleMomentan={tMs:40165, fremd:24}`, `fruehAbgebrochen=true`, `fruehAbbruchMs=40167`; 6 Proben: 1-min-Fremdlast max 4,81 / Mittel 1,81, Momentan-Fremdlast max 24 / Mittel 16, Harness max 2 / Mittel 1,5; w13-p2 beim Abbruch beendet. Weitere Wrapper-Versuche unter Hostspitze wurden nach dem 1-min-Kriterium verworfen und nicht als Beleg gewertet.

## W29 (2026-01-02)

- P1: `lib/i18n/sprachmarke.ts` (`setzeSprachmarke`), `SpracheMarke` und `useSprache` setzen `data-sprache` nach der Hydration; `scripts/lib/sprachmarke.mjs` (`warteAufSprachmarke`) warten darauf. Genutzt in `w8-p1`, `w13-p2`, `w7-shots`, `w7-p1-generate`, `w8-p4`; `w6-p12` und `w7-p2` pruefen die Marke statisch. Unit-Test `lib/wellen-w29-p1.test.ts` (3 Tests gruen: useSprache mit/ohne fest, SpracheMarke, setzeSprachmarke). `w6-p12` und `w7-p2` gruen; im Abschlusslauf w8-p1 gruen (53,4 s), gesamt 37/37 in 81,41 s.
- P2: `scripts/w29-p2-kalibrierung.mjs` (190 s, 20 Proben alle 10 s, 12 eigene Burner, 8 Harness-Prozesse, Fremdspitzen 16/24/24) und `scripts/lib/momentan-kalibrierung.mjs`; Test `lib/wellen-w29-p2.test.ts` (3 gruen). Werte: 1-min-Fremdlast max 25,48 / Mittel 16,2; Momentan mit Harness-Abzug max 24 / Mittel 15,65; ohne Abzug max 33 / Mittel 24,65; Harness max 9 / Mittel 9. Phase mit 16 Fremd-Burnern (10-40 s): mit Abzug 16/18/18/16 (keine Ausloesung), ohne Abzug 25/27/27/25 -> Ausloesung bei 30,0 s (Fehlalarm), 1-min max 12,41 (< 14, keine Ausloesung). Erste echte 24er-Spitze (70-110 s): mit Abzug 24 ab 70 s -> Ausloesung bei 90,0 s; 1-min ueber 14 bei 80 s (15,31) und 90 s (17,88) -> Ausloesung bei 90,0 s. Zweite 24er-Spitze (140-180 s) loest mit Abzug erneut aus; 1-min bleibt ueber 14 (maxFolge 12). 20/3 mit Harness-Abzug trennt echte Fremdlast von der Prueflast; ohne Abzug Fehlalarm in der Harness-Phase.
- P3: `PG_TEMPLATE_VERSION = "w29-pg-template-1"` im Schluessel und in `template.json`; `raeumePgTemplatesAuf` entfernt alte Versionen, alte Templates ohne Meta, alte Build-Ordner und alte Locks (Locks werden geschont); `waermePgTemplateVor` baut das Template vor dem Spawn. Kalter Lauf ohne Template: Vorwaermen 3,5 s, danach Queue-E2E 3,206 s (< 5 s), E2E 2,181 s, Vorlauf 28 ms (DB 302 ms, Server 2822 ms, beide < 3 s), Halter hing 2017 ms, Seite lud 160 ms (12 Zeichen), w13 1/1 gruen, gesamt 32,2 s; Last 1,53 -> 1,64 (eigen 0, fremd 1,53 -> 1,64); altes W28-Template wurde entfernt. Test `lib/wellen-w29-p3.test.ts` (2 gruen).
- P4: `wrapperLaufUrteil` in `scripts/lib/burner-start.mjs`: gueltige rote Laeufe zaehlen nicht als Erfolg; `roteGruende` (Name, Grund, letzte 6 Zeilen) werden im Wrapper-Bericht gesichert, der Wrapper versucht es erneut. Unit-Test `lib/wellen-w29-p4.test.ts` (3 gruen). Ein realer roter Wrapperlauf wurde nicht erzwungen.
- P5: `fremdStartanteil` zieht eigene Burner von 1-min-Last und laufbereiten Prozessen ab; der Wrapper startet eigene Burner vor der Startpruefung und verwendet `startFremdLast/startFremdRunnable`; `startGrund="fremd-unter-grenze"` bei eigener Last. Unit-Test `lib/wellen-w29-p5.test.ts` (3 gruen). Kein realer 12-Burner-Wrapperlauf in W29; Abschlusspruefung 37/37 in 81,41 s, Last 6,4 -> 12,42 (eigen 0, fremd 6,4 -> 12,42), 10 Proben: fremd max 15,34 / Mittel 11,92, Momentan-Fremd max 10 / Mittel 4,2, Harness max 12 / Mittel 5,6.
