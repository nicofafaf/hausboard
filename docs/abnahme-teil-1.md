# Abnahme Teil 1 – Design-Sanierung HausBoard (Stand Runde 38)

- **Datum:** 24.12.2026
- **Gegenstand:** Design-Ausbau Teil 1, Wellen 0–8 (Runden 31–38)
- **Branch / Stand:** `freebuff/stand-2026-12-22`, Runde 38 auf `8f1a93f` (Runde 37)
- **Prüfumgebung:** Produktions-Build (`npx next start`) auf `http://127.0.0.1:3012`, Playwright/Chromium, Handy 390 × 844, TV 1280 × 720 und 1920 × 1080, QA-Datenbestand. **Kein echter Fernseher, kein echtes Handy, kein SSH.**
- **Belege:** `screenshots/runde-31/` bis `screenshots/runde-38/` mit `messung.json`; Runde 37 zusätzlich `vorher-*`/`nachher-*`; Runde 38 zusätzlich `tv-spiele-1920x1080.png` und `tv-spiele-1280x720.png`.
- **Merge-Schutz:** `components/familieparty/brett3d/brett-gebaut.ts`, `lib/familieparty/design.ts`, `scripts/handkarten-assets.mjs` wurden in Runde 38 nicht angefasst.

## Urteil

**Teil 1 ist im Code abnehmbar; offen bleibt die Prüfung an echten Geräten und die 3D-/Spiele-Welt (Teil 2).**

- Alle 19 TV-Bühnen und die Handy-Seiten liegen auf der neuen Basis: TV-Text mindestens 28 px, TV-Ziele mindestens 56 px, Handy-Text mindestens 16 px, Handy-Ziele mindestens 44–48 px.
- Auf allen geprüften Flächen: **0 Überlappungen**, **0 abgeschnittene Texte**, **0 Querscrollen** (TV), **0 Altfarben** in den strengen Dateien, **0 Parser-Reste** (`:has()`, `color-mix()`, `oklch()`, `@container`).
- Kontrast: **0 Verstöße** in Runde 37 über berechnete CSS-Farben inklusive Verläufen (normal min. **5,34:1**, große Schrift min. **5,35:1**); `/tv/spiele` in Runde 38: **0 Verstöße**, min. **7,15:1**.
- Sprache: Runde 37 hat 70 Texte in 33 Dateien vereinheitlicht; Runde 38 hat API-Fehlerantworten und die Meldungen auf 13 Nebenseiten nachgezogen. **0 verbotene Altmeldungen**, **0 Seiten ohne Sprachregel-Treffer**, **0 doppelte Meldungen**.
- `/tv/spiele` ist gebaut und liefert **200** (beide TV-Auflösungen, ohne Scrollen, Text min. 28 px, Ziele min. 568 px hoch).
- Root-JS initial bis `load`: **140.504 B (≈ 140,5 KB)**, damit unter dem Ziel 300 KB. Inklusive des nachgeladenen 3D-Chunks (lazy, nach `load` + Idle) sind es **377.154 B (≈ 377,2 KB)**; dieser Wert liegt technisch in `three` + `@react-three/fiber` und ist ein Punkt für Teil 2.
- CSS-Zusatzschichten: 47 Zeilen in `tv-wave-i.css` und `tv-hb.css` gelöscht (8 tote Regeln, 0 tote Regeln danach). Die Dateien selbst bleiben, weil 160 von 168 bzw. 104 von 108 Klassen noch von aktiven Bühnen referenziert werden; ein Entfernen der Imports macht `tv-welle-i` und `design-pq` rot.

## Was gebaut wurde (Runden 31–38)

| Welle / Runde | Ergebnis |
| --- | --- |
| Welle 0/1 – Runde 32 | TV-Rahmen, Koppeln, Übersicht und Haus 3D auf neue Basis; 16 Fälle grün, Farb-Scan 0 Fremdfarben. |
| Welle 2/3 – Runde 33 | TV-Basis `tv-base.css`, alte TV-Browser-Klassen; 43 Fälle grün, 17 CSS-Dateien geprüft. |
| Welle 4 – Runde 34 | Handy-Fernbedienung `/fernbedienung`, restliche TV-Bühnen, Konsolen-CSS ohne `body:has()`; 41 Fälle grün, 88 CSS-Dateien, 0 Parser-Reste. |
| Welle 5 – Runde 35 | Handy-Seiten auf Fernbedienungs-Basis (Start mit 3D-Haus, `/tag`, `/haus`, `/essen`, `/bereich/spiele`, `/mehr`); 6/6 Seiten grün, 0 Überlappungen. |
| Welle 6 – Runde 36 | Spiele- und FamilieParty-Flächen, Restfarben weg; 6/6 Seiten grün, 87 CSS-Dateien, 0 Altfarben / 0 Fremdfarben in strengen Dateien, Alt-Browser-Parser 6/6. |
| Welle 7 – Runde 37 | Sprache (70 Texte / 33 Dateien), Barrierefreiheit (Tastatur 7/7, aria-live, Kontrast 0 Verstöße), Tempo (3D lazy, parallele Daten, Font-Preload aus); Start-LCP 208→188 ms in diesem Lauf, vorherige Runde 208→116 ms (Median 3 Läufe). |
| Welle 8 – Runde 38 | Letzte API-/Nebenseitenmeldungen, `/tv/spiele`, Bundle- und CSS-Prüfung, Abnahme-Doku; 13 Nebenseiten geprüft. |

## Zahlen je Fläche

Alle Werte aus den jeweiligen `messung.json`-Dateien; „–“ heißt: in diesem Lauf nicht einzeln gemessen. Kontrast wurde in Runde 37 für die neun Leitflächen gemessen; die übrigen Flächen erben Tokens und Palettenwerte und wurden nicht einzeln nachgemessen. Ladezeiten wurden in Runde 37 als Median aus 3 Läufen für Start und `/fernbedienung` gemessen; die übrigen Flächen wurden funktional (DOM, Text, Ziele, Überlappung), nicht mit einem eigenen Laufzeit-Median geprüft.

| Fläche (Viewport) | Text min. | Ziel min. | Überlappungen | Kontrast | Ladezeit / Quelle |
| --- | --- | --- | --- | --- | --- |
| Start `/` (390×844) | 16 px | 48 px | 0 | 0 Verstöße, normal min. 5,54:1, groß min. 16,95:1 | TTFB 13 ms, FCP 108 ms, DCL 48 ms, LCP 188 ms, Load 141 ms (R37; Median 3) |
| `/fernbedienung` (390×844) | 16 px | 48 px | 0 | 0 Verstöße, normal min. 5,34:1, groß min. 11,89:1 | TTFB 8 ms, FCP 76 ms, DCL 53 ms, LCP 76 ms, Load 113 ms (R37; Median 3) |
| `/tag`, `/haus`, `/essen`, `/bereich/spiele`, `/mehr` (390×844) | 16 px | 48 px | 0 | 0 Verstöße (R37: `/bereich/spiele` min. 5,89:1) | – (R35; funktional 6/6) |
| `/spiele/solo`, `/bereich/spiele`, `/familieparty/brett`, `/familieparty` (390×844) | 16 px | 48 px (`/familieparty`: 44 px) | 0 | 0 Verstöße (R37: solo 5,62:1, brett 5,62:1, familieparty 5,94:1) | – (R36; funktional 4/4) |
| 19 TV-Bühnen (1280×720 und 1920×1080) | 28 px | 56 px | 0 | 0 Verstöße (R37: `/tv` 7,61:1, `/tv/familieparty` 6,24:1, `/tv/kisten` 5,35:1; TV-Text ist groß ≥ 28 px) | – (R32–R34, R36; 40+ TV-Fälle) |
| `/tv/spiele` (1920×1080) | 28 px (13 Texte) | 568–884 px hoch (3 Ziele) | 0 | 0 Verstöße, min. 7,15:1 | 200, kein Scrollen, kein Frame-Scroll (R38) |
| `/tv/spiele` (1280×720) | 28 px (13 Texte) | 568–884 px hoch (3 Ziele) | 0 | 0 Verstöße, min. 7,15:1 | 200, kein Scrollen, kein Frame-Scroll (R38) |
| Nebenseiten (390×844, R38) | nicht einzeln gemessen | nicht einzeln gemessen | 0 (Sprach-/Hinweisprüfung) | nicht einzeln gemessen | 13/13 Status 200, 0 doppelte Hinweise; Sprache siehe unten |

### Nebenseiten-Sprachscan Runde 38

Gescannt wurden die Quelldateien der jeweiligen Seite und ihrer Bausteine (ohne Kommentare, ohne Tests). „Treffer“ sind Stellen, die die neue Sprachregel erfüllen (Vorfall + nächster Schritt, Du-Form, kurze Aktion).

| Seite | Treffer | Dateien |
| --- | --- | --- |
| `/verwalten` | 8 | 8 |
| `/einstellungen` | 18 | 12 |
| `/personen` | 24 | 14 |
| `/kalender` | 20 | 13 |
| `/meine` | 1 | 1 |
| `/essen` | 39 | 18 |
| `/essen/kisten` | 36 | 7 |
| `/essen/einkauf` | 10 | 4 |
| `/essen/budget` | 23 | 9 |
| `/packs` | 14 | 13 |
| `/muell` | 23 | 9 |
| `/chronik` | 3 | 2 |
| `/wochenzug` | 43 | 34 |

Summe: **0 Seiten ohne Treffer**, **0 verbotene Altmeldungen** (`Bitte`, `Nochmal`, `noch einmal`, `nochmal`, `ehrlich`, `Einen Moment`, `Nicht angemeldet.`, `Nicht erlaubt.`, `Raum nicht gefunden`, `Ungültiger Aufruf`, `Kein Zugang.`, Lade-Ellipsen), **0 doppelte sichtbare Hinweise** in der Browserprüfung.

## Bundles, CSS und tote Schichten (Runde 38)

- **Root-JS initial bis `load`:** 140.515 B → **140.504 B** (Ziel < 300.000 B erreicht). Die Seite lädt zuerst React/Next-Shared-Chunks und die Startseite; das 3D-Haus kommt als eigener, nachgelagerter Chunk.
- **Gesamt-JS inklusive lazy 3D nach 1400 ms:** 377.161 B → **377.154 B**. Größte nachgeladene Chunks: `three` 171.824 B und `@react-three/fiber` 52.054 B. Diese beiden sind kein Root-JS, sondern gehören zur 3D-Szene; eine echte Senkung unter 300 KB gesamt braucht den 3D-Umbau (Teil 2).
- **CSS:** Start-CSS unverändert ca. 81 KB (80.954 B). Geprüft wurden alle 88 CSS-Dateien; die alten Zusatzschichten `tv-wave-i.css` (1369 → 1348 Zeilen) und `tv-hb.css` (647 → 621 Zeilen) wurden um **47 Zeilen** und **8 tote Regeln** verkleinert (3 + 5). Nach dem Scan: **0 tote Regeln**. Referenziert bleiben 160 von 168 Klassen in `tv-wave-i.css` bzw. 104 von 108 in `tv-hb.css`; deshalb bleiben beide Dateien als aktive Basis der TV-Bühnen stehen.
- Die drei geschützten Dateien (`brett-gebaut.ts`, `design.ts`, `handkarten-assets.mjs`) sind unverändert.

## Offene Prüfungen am echten TV und Handy

1. **Sony-Fernseher aus ca. 3 m:** Lesbarkeit von 28-px-Text und 56-px-Zielen, Kontrast auf dem realen Panel (besonders `#9aa3ad` auf dunklem Grund und Verlaufsflächen), kein Overscan, Fokusring mit echter Fernbedienung, Farbtasten und Zurück-Taste.
2. **Echtes Handy (Notch/Safe-Area):** 390×844 und kleinere/größere Geräte, echte Touch-Ziele mit Daumen, `100dvh`-Verhalten bei eingeblendeter Adressleiste, Tastatur über Formularen, Pull-to-Refresh/Offline-Umschaltung.
3. **Echtes WLAN/Funk:** Kopplungscode am TV bei Verbindungsabbruch, TV-Fernbedienung mit Latenz, Offline-Gate, Pairing-Cookie über einen echten Browser.
4. **Echte Kamera/Face ID:** Passkey- und Code-Anmeldung, Sicherheitswort-Freigabe, Aufnahme am Gerät.
5. **3D am echten Fernseher:** GPU-Leistung, Bildwiederholrate, Speicher und Ladezeit des nachgeladenen 3D-Hauses; auf dem Prüf-Chromium läuft SwiftShader.
6. **Kontrast über Canvas-Pixel:** Die Messung nutzt berechnete CSS-Farben, nicht die gerenderten Pixel des 3D-Canvas.

## Offene Punkte für Teil 2 (3D-Welt und Spiele)

1. **3D-Gesamtgröße:** `three` + `@react-three/fiber` (ca. 224 KB encoded) machen den Unterschied zwischen 140 KB Root-JS und 377 KB Gesamt-JS. Für Teil 2 prüfen: R3F nur für eine Szene, Raw-`three` mit Named Imports oder Aufteilen der 3D-Szenen, damit Gesamt-JS unter 300 KB fällt.
2. **3D-Welt und Spiele ausbauen:** Die neue `/tv/spiele`-Auswahl ist die Einstiegsfläche; als Nächstes folgen die eigentlichen Spielewelten und die FamilieParty-/Kisten-Bühnen auf der neuen Basis.
3. **Altfarben außerhalb der strengen Dateien:** `app/(shell)/shell.css`, `app/packs/packs.css`, `components/welt/wo-liegt-was.css` und weitere Bestandsdateien wurden in Runde 36 nicht auf streng umgestellt; in Teil 2 mit eigenem Scan nachziehen.
4. **Restliche alte CSS-Schichten:** `tv-wave-i.css` und `tv-hb.css` sind noch aktive Basis; nach dem Umbau der Bühnen in Teil 2 erneut scannen und dann ganz entfernen, wenn keine Bühne sie mehr braucht.
5. **Weitere Sprachrunde:** Die Spiel- und Welt-Flächen (`components/familieparty/`, `lib/games/`, `components/welt/`) enthalten noch eigene Übungstexte („Nochmal“ als Spielhandlung, „noch einmal“ in Minigames); sie wurden in Runde 38 bewusst nicht angefasst, weil sie zur Spiele-Welt gehören. In Teil 2 auf die Sprachregel ziehen.
6. **Messlücke Ladezeit je Fläche:** Nur Start und `/fernbedienung` haben einen Median aus 3 Läufen; für die übrigen Flächen in Teil 2 LCP/DCL je Route messen.
7. **Design-T-/Design-RS-Altlauf:** Die breiten Alt-Checks (`design-t`, `design-rs`) wurden in Runde 38 nicht neu ausgeführt; die aktuellen Pflichtchecks (`runde-32` bis `runde-38`, `design-pq`, `tv-welle-i`, `tsc`, `build`, `npm test`) sind grün.

## Pflichtchecks Runde 38

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-38-check.mjs` | **0 Fehler**: 0 Altmeldungen, 13/13 Seiten mit Treffer, 0 doppelte Hinweise, `/tv/spiele` 200, Root-JS initial 140.504 B, 47 CSS-Zeilen gelöscht, 0 tote Regeln | `screenshots/runde-38/messung.json` |
| `scripts/runde-32-check.mjs` | 16/16 Fälle grün, Farb-Scan 0/0/0/0 | `tmp/r38-check-32.log` |
| `scripts/runde-33-check.mjs` | 43/43 Fälle grün | `tmp/r38-check-33.log` |
| `scripts/runde-34-check.mjs` | 41/41 Fälle grün, 88 CSS-Dateien, 0 Verbote | `tmp/r38-check-34.log` |
| `scripts/runde-35-check.mjs` | 6/6 Seiten grün, Start 3D nachgeladen, Reduced Motion grün | `tmp/r38-check-35.log` |
| `scripts/runde-36-check.mjs` | 6/6 Seiten grün, Alt-Engine 6/6, 0 Alt-/Fremdfarben; `/tv/spiele` jetzt 200 (Hinweis „Route vorhanden“) | `tmp/r38-check-36.log` |
| `scripts/runde-37-check.mjs` | 0 Fehler: 70 Texte, 0 Dubletten, Tastatur 7/7, Kontrast 0 Verstöße, 3D lädt nach | `screenshots/runde-37/messung.json` |
| `scripts/design-pq-check.mjs` | TV-Flächen 19/19 OK, alle Prüfungen bestanden | `tmp/r38-check-dpq.log` |
| `scripts/tv-welle-i-check.mjs` | 42/42 Fälle, 0 Fehler | `tmp/r38-check-tvi.log` |
| `npx tsc --noEmit` | 0 Fehler | `tmp/r38-tsc.log` |
| `npm run build` | Exit 0; `/tv/spiele` 1,4 kB / 132 kB First Load | `tmp/build-r38.log` |
| `npm test` | 257 Testdateien, 1760 Tests grün | `tmp/r38-test.log` |

## Rundenchronik (Kurzfassung)

- **Runde 31:** Plan und Leitbilder für die Sanierung.
- **Runde 32:** Welle 0–2, TV-Rahmen und Haus 3D; 16 Fälle.
- **Runde 33:** Welle 3, TV-Basis und alte TV-Browser; 43 Fälle.
- **Runde 34:** Welle 4, Handy-Fernbedienung und TV-Bühnen; 41 Fälle, 88 CSS-Dateien.
- **Runde 35:** Welle 5, Handy-Seiten inklusive Start mit 3D; 6/6.
- **Runde 36:** Welle 6, Spiele-/FamilieParty-Flächen, Restfarben; 6/6, 87 CSS-Dateien.
- **Runde 37:** Welle 7, Sprache, Barrierefreiheit, Tempo; 70 Texte, Kontrast 0 Verstöße, 3D lazy.
- **Runde 38:** Welle 8, letzte Meldungen, `/tv/spiele`, CSS-Bereinigung, Abnahme Teil 1.

## Runde 39 – /woche repariert und auf die neue Basis gezogen

**Ursache:** `.stage--detail .weekplan__row` in `app/(shell)/shell.css` war noch ein 3-Spalten-Grid (`28px minmax(0, 1fr) 20px`) für die alten direkten Kinder Titel/Meta/Pfeil. Seit die Zeile mit `Aufgabenzeile` (`hb-taskrow`) gebaut wird, ist dieser Baustein das einzige Kind des Links und landet in der 28-px-Spalte. Dadurch wurde der Titel auf 0 px Breite gequetscht und brach Buchstabe für Buchstabe um (Titelhöhe bis 608 px, Breite 0 px). `hb-taskrow__title` nutzte zusätzlich `overflow-wrap: anywhere`.

**Behoben und gebaut:**
- `.weekplan__row` ist jetzt nur noch der Link-Rahmen (`display: block`, keine feste Spalte, kein Padding); die `hb-taskrow` darin füllt die volle Breite. `hb-taskrow__title` bricht nur an Wortgrenzen (`overflow-wrap: break-word`, `word-break: normal`, `hyphens: none`).
- Neue Seitenschicht `app/(shell)/woche/woche.css` nur mit den vier Palettenfarben `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad` (auch als rgba): Rangliste, Wochenplan-Karten, Essen, Müll, Last, Rückblick, Geräte-Rotation, Wochenzug. Kein Neon, kein Blau, kein Glas, keine Emojis, kein `:has()`/`color-mix()`/`oklch()`/`@container`.
- Wochenplan: äußeres Raster, je Person eine gemeinsame `Karte` (`hb-card`) statt einer großen Sonderfläche; jede Aufgabe eine `Aufgabenzeile` mit 56-px-Ziel und 16-px-Text.
- Wochenkopf: `Zahlenanzeige` für Punkte und `Fortschritt` für den Wochenfortschritt („x von y Aufgaben erledigt“). Essen diese Woche nutzt ebenfalls die gemeinsame `Karte`.
- `deviceRotation.css`, `zug-panel.css` und `woche-tv.css` auf die Palette gezogen (`#12161c`/`rgb(16,20,26)` ersetzt), Meta- und Pflichttexte auf mindestens 16 px angehoben; große Namen brechen an Wortgrenzen statt mit Ellipse abgeschnitten zu werden.

**Zahlen aus `scripts/runde-39-check.mjs` (`screenshots/runde-39/messung.json`):**

| Fall | Status | Einzelzeichen-Zeilen | Überläufe | Kleinster Text | Kleinstes Ziel | Kontrast | Altfarben |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 390×844 | 200 | 0 | 0 | 16 px | 65×48 px | 0 Verstöße, min. 5,96:1 | 0 |
| 360×800 | 200 | 0 | 0 | 16 px | 60×48 px | 0 Verstöße, min. 5,96:1 | 0 |
| 1280×800 | 200 | 0 | 0 | 28 px | 56×56 px | 0 Verstöße, min. 5,59:1 (groß) | 0 |

- CSS-Scan der vier `/woche`-Dateien: 0 Fremdfarben, 0 alte Blau-/Neon-Werte, 0 Parser-Reste.
- Screenshots: `screenshots/runde-39/woche-390x844.png`, `screenshots/runde-39/woche-1280x800.png`.

**Offene Punkte Runde 39:** Prüfung am echten Handy (Safe-Area, echte Touch-Flächen) und am echten TV für die TV-Ansicht von `/woche`; die Last- und Rückblick-Blöcke wurden auf 390×844 und 360×800 gemessen und gesichtet, nicht an echten Geräten. Die übrigen Altfarben außerhalb der `/woche`-Dateien (z. B. `shell.css` außerhalb der Wochenblöcke) bleiben für eine spätere Runde.

## Runde 40 – Teil A: sechs alte Handy-Seiten auf der hb-/Welle-5-Schicht

**Seiten und Änderungen:**
- **`/sonntag`:** `sonntag.css` auf Tokens und Palettenfarben gezogen (`#12161c` und Glow-Verläufe entfernt), Fortschrittsbalken wieder in Messing, Schrittreihe passt bei 360 px ohne abgeschnittene Beschriftung. `Karte`, `Zahlenanzeige`, `Fortschritt` und Knöpfe bleiben im Einsatz; alle Schritte, Formulare und Aktionen erhalten.
- **`/willkommen`:** `OnboardingFlow` nutzt jetzt `Karte`, `PrimaerKnopf` und `SekundaerKnopf` aus `components/ui/hb`; neue `willkommen.css` nur für Rahmen und Abstände, „Später einrichten“ führt zurück auf `/`. Drei Schritte, Felder, Profilfarben und Speichern unverändert; `prefers-reduced-motion` beachtet.
- **`/verwalten`:** `verwalten.css` vollständig auf Tokens umgestellt (alte Fremdfarben, `backdrop`-Reste und 14/15-px-Texte entfernt), Kopfzeile passt bei 360 px, Hauptaktion „Person“ mit klarer Messingfläche; `muell-manager.css` auf Palette und 16 px. Personen, Räume, Aufgaben, Zugang und Müll bleiben vollständig.
- **`/einstellungen`:** `einstellungen.css` auf Tokens umgestellt; rote Warnfarben durch Messing ersetzt, Schalter auf `--ds-color-surface`, Kopfzeile bei 360 px passend, Checkboxen in Palettenfarbe, fester „Einrichten“-Knopf mit klarer Fläche. `codechange.css`, `passkeySettings.css` und `securityGate.css` ohne Fremdfarben; Sicherheitswort ohne Glas/Backdrop-Blur. Alle Formulare, Code-Änderung, Sicherheitswort und Passkeys bleiben.
- **`/personen`:** neue `personen.css` nur für Layout und Tokens; Personenliste, Tagesformulare und Sicherheitswort-Tor auf Palette (Backdrop deckend dunkel, keine Fremdfarben mehr). `CodeChangeForm` lädt `codechange.css` jetzt selbst; `Person anlegen`, Gast, Rollen, Tage und Löschen bleiben.
- **`/kalender`:** `kalender.css` auf Tokens umgestellt, alten `rgba(38,44,52,.9)`-Rahmen durch `var(--ds-color-line)` ersetzt, Hauptaktion und Kopfzeile auf Palette. Adresse erzeugen, Familienparty-Formular, Eintragen und Essen-Karte bleiben.

**Gemeinsam:** Vier Zustände (normal, leer, laden, Fehler) über den gemeinsamen Zustandswechsler `?zustand=laden|leer|fehler` für alle sechs Seiten geprüft; Lade- und Fehlerzustand haben `aria-live`/`role=status|alert`. Kein `:has()`, kein `color-mix()`, kein `oklch()`, kein `@container`, kein Glas, kein Neon, kein Blau in den Seiten-CSS; keine eigenen Farben außerhalb der Tokens/Palette. Rückwege und nächste Aktionen sind auf jeder Seite vorhanden (u. a. „Später einrichten“ auf `/willkommen`).

**Zahlen aus `scripts/runde-40-check.mjs` (`screenshots/runde-40/messung.json`), 12 Fälle (6 Seiten × 390×844 und 360×800):**

| Prüfung | Ergebnis |
| --- | --- |
| Status | 12/12 Fälle 200 |
| Einzelzeichen-Zeilen | 0 |
| Überläufe / Querscrollen | 0 / 0 |
| Kleinster Text | 16 px |
| Kleinstes Ziel | 44×44 px |
| Kontrastverstöße | 0 (min. 4,57:1 normal) |
| Altfarben (berechnet + Skript-Scan) | 0 / 0 (Seiten-CSS 0, Seiten-TSX 0) |
| Neon/Blau, Glas, Parser-Reste | 0, 0, `:has` 0 / `color-mix` 0 / `oklch` 0 / `@container` 0 |
| Zustände normal/leer/laden/Fehler | alle 6 Seiten je Zustand 200 und sichtbar; `aria-live` 2 im Lade-/Fehlerzustand |
| Screenshots | 12 PNGs je Seite bei 390×844 und 360×800 |

**Dateien:** `app/sonntag/sonntag.css`, `app/willkommen/willkommen.css`, `components/auth/OnboardingFlow.tsx`, `components/auth/auth.css`, `app/(shell)/verwalten/verwalten.css`, `components/verwalten/muell-manager.css`, `app/(shell)/einstellungen/einstellungen.css`, `components/settings/codechange.css`, `components/settings/CodeChangeForm.tsx`, `components/settings/passkeySettings.css`, `components/settings/securityGate.css`, `components/deintag/entry.css`, `app/(shell)/personen/page.tsx`, `app/(shell)/personen/personen.css`, `app/(shell)/kalender/kalender.css`, `scripts/runde-40-check.mjs`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-40/`.

**Weitere Pflichtchecks:** `tsc` 0, `build` 0, `npm test` 257 Dateien / 1760 Tests grün; `runde-32` 16/16, `runde-33` 43/43, `runde-34` 41/41, `runde-35` 6/6, `runde-36` 6/6, `runde-37` 0 Fehler, `runde-38` 0 Fehler, `runde-39` 0 Fehler, `design-pq` bestanden, `tv-welle-i` 42/42.

**Offen:** Prüfung am echten Sony/Handy (kein Gerät/SSH); Teil B folgt.

## Runde 40 – Teil B: die restlichen sieben Handy-Seiten auf der hb-/Welle-5-Schicht

**Seiten und Änderungen:**
- **`/meine` (Mein Verlauf):** neue `meine.css` nur für Layout und Tokens; Verlauf, Filter, Karten und Aktionen bleiben vollständig (`Karte`, `PrimaerKnopf`, `SekundaerKnopf` im Einsatz), Einzelaktionen und Rückwege erhalten.
- **`/chronik` (Hauschronik):** `chronik.css` auf Tokens und Palettenfarben umgestellt, kleine Schriften auf 16 px; Einträge als `Karte`, TV-Link als `SekundaerKnopf`, kein Eintrag und keine Verlinkung entfernt.
- **`/muell` (Müllabfuhr, Müllmanager):** neue `muell.css` nur für Layout und Tokens; Kopf, Termine, Einstellungen und letzte Meldungen auf `Karte`/Knöpfe und Palette; Formulare, Termine nachtragen, Entfernen und alle Meldungen bleiben.
- **`/packs` (Pack-Öffnen):** `packs.css` auf Tokens und Palette normalisiert (Gradienten, Glas, Fremdfarben und 13–15-px-Texte entfernt); Pack-Öffnen, Karten und `SekundaerKnopf` bleiben, `dishsheet.css` auf Palette. `lib/wochenpack/stages.ts` färbt die Stufen jetzt in Messing/Neutral statt Blau/Lila/Pink/Rot.
- **`/essen/budget` (Essensbudget):** `essen-budget-fix.css` mit zweizeiligem Handy-Kopf (Zurück, Rückblick, Titel), Checkboxen in Palettenfarbe und ohne kaputten `body.r-budgt`-Override; `budget.css` auf Palette, weiter mit „Punkte“ und „Taler“ (1 Punkt = 2 Taler), kleinster Text 18 px; alle Beträge, Formulare und Aktionen bleiben.
- **`/essen/kisten` (Kisten, Staffel):** neue `kisten.css` nur für Layout und Tokens; Kistenbalken über `BoxBars` mit den neuen Palettenfarben aus `stages.ts`, Abstufung über `opacity`; `wochenpack.css` auf Palette und 16 px, Regal, Staffel und Kistenaktionen bleiben.
- **`/essen/sammlung` (Rezepte, Sammlung):** `kochbuch.css` mit zweizeiligem Kopf, Suche ohne Überlauf und 16-px-Zähler ohne Einzelzeichen-Umbruch; `collection.css` auf Palette; Rezepte, Suche, Filter und Aktionen bleiben.

**Gemeinsam:** Vier Zustände (normal, leer, laden, Fehler) über `?zustand=laden|leer|fehler` für alle sieben Seiten; Lade- und Fehlerzustand mit `aria-live` (je 2). Kein `:has()`, kein `color-mix()`, kein `oklch()`, kein `@container`, kein Glas, kein Neon, kein Blau, keine Emojis in den Seiten-CSS; keine eigenen Farben außerhalb der Tokens/Palette. Zusätzlich `.tvlive` in `app/(shell)/shell.css` von `#12161c` auf eine Palettenfläche umgestellt.

**Zahlen aus `scripts/runde-40b-check.mjs` (`screenshots/runde-40b/messung.json`), 14 Fälle (7 Seiten × 390×844 und 360×800):**

| Prüfung | Ergebnis |
| --- | --- |
| Status | 14/14 Fälle 200 |
| Einzelzeichen-Zeilen | 0 |
| Überläufe / Querscrollen | 0 / 0 |
| Kleinster Text | 16 px |
| Kleinstes Ziel | 44×44 px |
| Kontrastverstöße | 0 (min. 4,74:1 normal) |
| Altfarben (berechnet + Skript-Scan) | 0 / 0 (Seiten-CSS 0, Seiten-TSX 0) |
| Neon/Blau, Glas, Parser-Reste | 0, 0, `:has` 0 / `color-mix` 0 / `oklch` 0 / `@container` 0 |
| Zustände normal/leer/laden/Fehler | alle 7 Seiten je Zustand 200 und sichtbar; `aria-live` 2 in Laden/Fehler |
| Screenshots | 14 PNGs je Seite bei 390×844 und 360×800 |

**Dateien:** `app/(shell)/meine/meine.css`, `app/(shell)/meine/page.tsx`, `app/(shell)/muell/muell.css`, `app/(shell)/muell/page.tsx`, `app/essen/kisten/kisten.css`, `app/essen/kisten/page.tsx`, `app/chronik/chronik.css`, `app/packs/packs.css`, `app/essen/essen-budget-fix.css`, `app/essen/sammlung/kochbuch.css`, `app/essen/essen.css`, `app/wochenpack.css`, `components/essen/budget.css`, `components/essen/collection.css`, `components/packs/dishsheet.css`, `lib/wochenpack/stages.ts`, `app/(shell)/shell.css`, `scripts/runde-40b-check.mjs`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-40b/`.

**Weitere Pflichtchecks:** `tsc` 0, `build` 0, `npm test` 257 Dateien / 1760 Tests grün; `runde-32` 16/16, `runde-33` 43/43, `runde-34` 41/41, `runde-35` 6/6, `runde-36` 6/6, `runde-37` 0 Fehler, `runde-38` 0 Fehler, `runde-39` 0 Fehler, `runde-40` 12/12, `design-pq` bestanden, `tv-welle-i` 42/42.

**Offen:** Prüfung am echten Sony/Handy (kein Gerät/SSH); danach geht es an den TV. `runde-37` kann beim Start-Check selten flackern, weil React den Inhalt kurz in einem versteckten Streaming-Container hält (nicht durch Teil B verursacht); ein Lauf mit sichtbaren Zeilen ist grün.

## Runde 41 – alle TV-Flächen aus 3 m lesbar und ohne Scrollen

**Flächen und Änderungen (20 Routen, 19 bestehende plus `/tv/spiele`):**
- **`/tv`, `/tv/buehne`, `/tv/haus`, `/tv/essen`, `/tv/essen/alltag`, `/tv/essen/duell`, `/tv/essen/sammlung`:** TV-CSS auf die vier Palettenfarben gezogen; `#12161c`, `#1e252e`, `rgba(18, 22, 28)` und `rgba(38, 44, 52)` durch Palettenflächen (`rgba(242, 239, 233, …)`) ersetzt. Verläufe entfernt; die TvFace-Atmosphäre bleibt als einzige Ausnahme, weil `tv-welle-i` sie als feste signierte Hintergrundfläche prüft. `/tv/haus` ohne Verlauf auf `.tvx-house`/`.tvx-floor`.
- **`/tv/koppeln`, `/tv/zug`, `/tv/kisten`, `/tv/chronik`, `/tv/budget`, `/tv/muell`, `/tv/sonntag`, `/tv/rueckblick`, `/tv/familieparty`, `/tv/spiele`:** Karten, Hinweise und Rahmen auf Palette; Verläufe durch deckende/durchsichtige Palettenflächen ersetzt. `/tv/rueckblick` zusätzlich mit Paletten-Übersteuerung für `.tvrev`, `.tvrev__person` und `.tvrev__dot` (alte Werte lagen in `shell.css`).
- **`/tv/uebersicht`, `/tv/pack`, `/tv/erinnerung`:** bestehende Ziele und Funktionen bleiben; `/tv/pack` leitet weiter auf `/tv/essen`, `/tv/erinnerung` außerhalb des Fensters auf `/tv?ambient=1`. Beide Routen reichen `?zustand=` jetzt weiter, damit die vier Zustände auch dort greifen.
- **Zustände:** `ZustandProbe` zeigt auf TV-Flächen Titel in 44 px, Text in 28 px und Knöpfe ab 56 px; Ladezustand mit `role=status`/`aria-live=polite`, Fehlerzustand mit `role=alert`/`aria-live=assertive`. Leer- und Fehlertexte bleiben kurz, ruhig, in Du-Form, mit Vorfall und nächstem Schritt.
- **Autocycle:** `TvBuehne` wechselt jetzt nach 45 Sekunden Ruhe und danach alle 45 Sekunden (`data-autocycle-ms="45000"`); Berührung pausiert Bild und Wechsel (`data-touch-paused`), Loslassen setzt fort. `prefers-reduced-motion` schaltet die Szenenanimation ab; Fokus ist auf `/tv`, `/tv/spiele` und `/tv/koppeln` per Tab sichtbar (Messing-Rahmen).
- **Unangetastet:** `app/tv/layout.tsx`, `lib/familieparty/design.ts`, `components/familieparty/brett3d/brett-gebaut.ts`, `app/dev/familieparty`.

**Zahlen aus `scripts/runde-41-check.mjs` (`screenshots/runde-41/messung.json`), 40 Fälle (20 Routen × 1920×1080 und 1280×720):**

| Prüfung | Ergebnis |
| --- | --- |
| Status | 40/40 Fälle 200 |
| Scrollen (Höhe/Breite) | 0 Fälle; Scrollhöhe gleich Fensterhöhe |
| Überläufe / Abgeschnittenes | 0 / 0 |
| Kleinster Text | 28 px |
| Kleinstes Ziel | 56×56 px |
| Kontrastverstöße | 0 (mind. 4,5:1 geprüft) |
| Altfarben (berechnet + CSS-Scan) | 0 / 0 (25 TV-CSS-Dateien) |
| Verläufe | 0 berechnet, 0 im CSS-Scan (TvFace-Atmosphäre ausgenommen, von `tv-welle-i` gefordert) |
| Verbotene CSS-Funktionen | `:has` 0, `color-mix` 0, `oklch` 0, `@container` 0; Glas 0, Emoji 0 |
| Zustände normal/leer/laden/Fehler | 20 Routen × 4 Zustände 200 und sichtbar; Lade-/Fehlerzustand mit `aria-live` |
| Fokus / Reduced Motion / Autocycle | Fokus sichtbar auf 3 Prüfrouten; `animationName: none` bei Reduced Motion; 45.000 ms gesetzt, Pause bei Berührung an/aus |
| Screenshots | 40 PNGs (20 Flächen × 2 Auflösungen) |

**Dateien:** `app/tv/tv-base.css`, `app/tv/tv-wave-i.css`, `app/tv/tv-hb.css`, `app/tv/tv-frame.css`, `app/tv/tv-controller.css`, `app/tv/buehne/buehne.css`, `app/tv/buehne/haus3d-tv.css`, `app/tv/essen/essen-tv.css`, `app/tv/budget/budget-tv.css`, `app/tv/chronik/chronik-tv.css`, `app/tv/koppeln/koppeln-tv.css`, `app/tv/uebersicht/uebersicht.css`, `app/tv/familieparty/familieparty-tv.css`, `app/tv/spiele/spiele.css`, `app/tv/pack/page.tsx`, `app/tv/erinnerung/page.tsx`, `components/tv/*.css`, `components/tv/TvBuehne.tsx`, `components/muell/muell-tv.css`, `components/zug/zug-tv.css`, `components/kisten/kisten.css`, `components/essen/collection.css`, `components/essen/budget.css`, `app/essen/essen.css`, `app/essen/duell/duell.css`, `app/wochenpack.css`, `components/ui/ZustandProbe.tsx`, `components/ui/ZustandProbe.css`, `scripts/runde-41-check.mjs`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-41/`.

**Weitere Pflichtchecks:** `tsc` 0, `build` 0, `npm test` grün; `runde-32` bis `runde-40`, `design-pq`, `tv-welle-i` grün.

**Offen:** Prüfung am echten Sony-Fernseher und am echten Handy (kein Gerät/SSH); die TvFace-Atmosphäre bleibt als einziger Verlauf, weil der bestehende `tv-welle-i`-Check sie verlangt.


## Runde 42 – die 60 Symbole

**Lösung:** `components/ui/hb/Icon.tsx` auf 60 eigene Linien-Symbole erweitert (40 bestehende + 20 neue: `task`, `family`, `guest`, `weather`, `recycle`, `bottle`, `key`, `points`, `lock`, `open`, `minus`, `filter`, `sort`, `copy`, `share`, `upload`, `download`, `question`, `door`, `plant`). Alle im 24er-Raster, Strich 1,75 px, runde Enden, `fill="none"`, `stroke="currentColor"` (Farbe erbt), keine Flächen, keine Fremdquellen; jedes Symbol mit `aria-label` und `<title>` aus `ICON_LABELS`. Die Variante `filled` bleibt nur als Kompatibilitätsname und zeichnet ebenfalls als Linie. Doppelte Pfade bereinigt (`box` neu gezeichnet). Styleguide zeigt alle 60 Karten mit Namen, Bedeutung und je 20/28/56 px; Introtext auf 60/1,75 px aktualisiert. `design-pq-check.mjs` auf die neue Vorgabe angepasst (60 Karten, 180 SVGs, Strich 1,75, Größen 20/28/56), übrige Prüfungen unverändert. In `runde-41-check.mjs` wartet die Zustandsprüfung nach Weiterleitungen auf die hydrierte Probe (gleiche Zusicherungen, kein Timing-Flake).

**Ersetzte Stellen (22 Stellen in 17 UI-Dateien):** Schließen-× in `RoomSheet` und `PersonSheet`; Pfeile in `InstallHint` (Teilen), `WasteFeedLink`, `SecurityGate`, `VerwaltenDeck`, `FamiliePartyMainMenu`, `Haus3dTv`; Zurück-Pfeile und Ton-Zustand in `FamiliePartyStage`; Ton/Bewegung in `FeedbackSchalter`; Checkpoint-Punkte, Richtungs-/Halte-/Loslass-/Tippflächen in `RacePad`; Taler-Punkt in `ZugSequenz`; Erledigt-Quadrat in `ShoppingBoard`; Links/Rechts in `HeilbronnPads`; Zug-Pfeil in `FamiliePartyTv`; Zustandszeichen in `WeltPad` und `WeltFigures`.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-42-check.mjs` | 60 Symbole, 60 Titel, 71 Pfade, 0 doppelte Pfade, 0 Fremdfarben/Flächen, Strich 1,75, 24er-Raster; Styleguide 60 Karten/180 SVGs, alle 20 px sichtbar, nur Palette, 20/28/56 px; 0 Emojis in 504 UI-Dateien; TV 20/20 grün | `screenshots/runde-42/messung.json`, `styleguide.png` |
| Weitere Checks | `tsc` 0, `build` 0, `runde-41`, `runde-39`, `design-pq`, `tv-welle-i` grün | `tmp/r42-*.log`, `tmp/tsc42.log`, `tmp/build42.log` |

**Dateien:** `components/ui/hb/Icon.tsx`, `app/(shell)/dev/styleguide/Styleguide.tsx`, `app/(shell)/dev/styleguide/styleguide.css`, `components/verwalten/RoomSheet.tsx`, `components/verwalten/PersonSheet.tsx`, `components/verwalten/VerwaltenDeck.tsx`, `components/ui/InstallHint.tsx`, `components/waste/WasteFeedLink.tsx`, `components/settings/SecurityGate.tsx`, `components/familieparty/FamiliePartyMainMenu.tsx`, `components/familieparty/FamiliePartyTv.tsx`, `components/familieparty/FeedbackSchalter.tsx`, `components/familieparty/HeilbronnPads.tsx`, `components/familieparty/RacePad.tsx`, `components/familieparty/ZugSequenz.tsx`, `components/familieparty/stage/FamiliePartyStage.tsx`, `components/haus3d/Haus3dTv.tsx`, `components/shopping/ShoppingBoard.tsx`, `components/welt/WeltPad.tsx`, `components/welt/WeltFigures.tsx`, `scripts/design-pq-check.mjs`, `scripts/runde-42-check.mjs`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-42/`.

**Offen:** echtes Sony/Handy (kein Gerät/SSH); verbleibende dekorative Sonderzeichen in MemoryGame-Karten und Boot-Markierung sind Spielbild, kein UI-Platzhalter.

## Runde 43 – Karten, Kisten, Taler und Packs

**Lösung:** Karten sind jetzt ein eigenes Kartenbild (`DishCard`): Fläche, Rahmen mit Messing-Ecken, Stufenband mit Stufe und Punktwert, Tellerbild mit Schloss-Overlay bei gesperrten Karten, Name, Zustand („Neu“, „Doppelt“, „Gesperrt“) und Wert (Punkte und Taler). Wert und Zustand kommen aus `lib/packs/value.ts` (Bronze 1, Silber 2, Gold 4, Prisma 8 Punkte; 1 Punkt = 2 Taler); Züge, Schlüssel, Preise, Stufen, Chronik und Belohnungen bleiben unverändert. Die Kistenzeichnung (`ChestArt`) ist neu gebaut: Deckel, Griff, zwei Scharniere und Beschlag sind eigene SVG-Gruppen, das Licht liegt hinter der Karte; der Deckel öffnet in 520 ms ease-out, die Karte steigt in 520 ms auf und setzt sich, bei `prefers-reduced-motion` gibt es nur den Zustandswechsel. Die Kistenstaffel nutzt die Zustände zu/bereit/öffnend/offen und zeigt Mythic gesperrt mit Schloss, mit Schlüssel mit Schlüssel-Symbol. `Zahlenanzeige` zählt bei Änderung höchstens 600 ms hoch, mit `min-width` in `ch` für festen Ziffernstand. Packs folgen sichtbar „Öffnen → Aufdecken → Ergebnis“; am Handy gibt es eine Ergebnisliste aus einzeln antippbaren Zeilen (öffnet das Kartenblatt), am TV eine kompakte Liste aus sieben Zeilen plus Gesamtpunktzahl und Taler-Wert, vollständig im 1920×1080-Bild ohne Scrollen. Sammlung und Staffel teilen das Stufenband mit Schloss bei leeren Stufen. Alte Verläufe und Fremdfarben in `DishArt`, `PackFoil`, `teller.ts` (Saucen/Akzente) und `staffel.ts` (Prisma-Töne) sind auf die vier Palettenfarben gezogen; `PackFoil`-Muster bleiben Muster, keine Verläufe.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-43-check.mjs` | 17 Fälle bei 390×844 und 1920×1080; 0 Fehler; Handy min. Text 16 px, Ziele ab 44 px; TV min. Text 28 px, Ziele ab 56 px; Kontrast 0 Verstöße; Überläufe 0; Altfarben 0 im Quell- und Rendering-Scan; Verläufe 0; `:has`/`color-mix`/`oklch`/`@container`/Glas/Emojis je 0; TV-Pack-Ergebnis ohne Scrollen (7 Zeilen, Summe sichtbar); Kisten-Deckel 0,52 s ease-out, Karte `kk-card-rise` 0,52 s; beide Szenarien (Pack aufdecken → TV sieht Karte; Alltagskiste öffnen → TV sieht Gewinn) grün | `screenshots/runde-43/messung.json`, 12 PNGs |
| Weitere Checks | `tsc` 0, `build` 0, `runde-42`, `runde-41`, `design-pq`, `tv-welle-i` grün; `lib/packs`, `lib/kisten`, `lib/taler`, `lib/wochenpack` 136/136 Tests grün (ein Laufzeit-Timeout unter Build-Last einzeln grün) | `tmp/tsc43.log`, `tmp/build43.log`, `tmp/r43-*.log` |

**Dateien:** `lib/packs/value.ts`, `lib/packs/teller.ts`, `lib/kisten/staffel.ts`, `components/ui/hb/Zahlenanzeige.tsx`, `components/ui/hb/hb.css`, `components/packs/DishCard.tsx`, `components/packs/DishArt.tsx`, `components/packs/PackFoil.tsx`, `components/packs/PackLibrary.tsx`, `components/packs/PackTv.tsx`, `components/packs/StufenBand.tsx`, `components/kisten/ChestArt.tsx`, `components/kisten/KistenStaffelPhone.tsx`, `components/kisten/KistenStaffelTv.tsx`, `app/packs/sammlung/page.tsx`, `app/packs/packs.css`, `components/kisten/kisten.css`, `app/api/packs/session/[code]/route.ts`, `scripts/runde-43-check.mjs`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-43/`.

**Offen:** Prüfung am echten Sony-Fernseher und Handy (kein Gerät/SSH); `prefers-reduced-motion` ist über die CSS-Regel gesetzt, nicht an einem echten Gerät beobachtet.
## Runde 44 – Marke (Bildmarke, Wortmarke, App-Icon, Splash, Typografie)

**Lösung:** Die Marke HausBoard ist eine eigene, selbst gezeichnete Familie aus `lib/brand/marke.ts`. Die Bildmarke verbindet Haus und Board in vier Pfaden im 24er-Raster (Dach, Haus, zwei Boardlinien), Strich 1,75, runde Enden, Messing `#c9a227` auf `#0b0d10` – dieselben Linien wie die 60 Symbole aus Runde 42. Die Wortmarke „HausBoard“ besteht aus neun Buchstabenpfaden im Raster `0 0 152 32` (Strich 2,8, runde Enden), ganz ohne `<text>` und ohne Schriftdatei; Sperrung und Mindestabstand (`BRAND_MIN_CLEARANCE = 0.5`, `BRAND_LOCKUP_GAP = 0.5`) sind fest in der Quelle. Varianten: hell auf dunkel, dunkel auf hell (nur Druck/PDF, auf Papier `#f2efe9`), einfarbig, klein (16 px) und die dezente TV-Ecke. App-Icon (192/512), maskierbares Icon (512), Apple-Touch-Icon, Favicons, Splash-Bilder und OG-Bild werden mit `scripts/brand-assets.ts` aus derselben Bildmarke erzeugt – kein KI-Bild, keine Fremdassets, alle SVG-Quellen ohne Text, Bild, Verlauf oder Fremd-URL. Eingesetzt ist die Marke im Kopf der Startseite (`.start__brand`), in der TV-Ecke der Bühne (`.tvb__brandcorner`, 158×40 px, 78 % Deckkraft, unter der Uhr), im Fußbereich von `/mehr`, im Ladebildschirm der PWA (`BrandLoader` mit Pfad-Wortmarke), auf `/tv/koppeln` und im Stage-Kopf. Die öffentliche Seite `/dev/marke` zeigt alle Varianten, Größen 16/24/32/48/96 px, Mindestabstand, Icon/Splash und Do/Don't – ohne Login. PDF-/Druckkopf gibt es im Repo nicht; `/dev/marke` hat stattdessen eine Druckansicht (Papierfläche, dunkle Marke). Die 1280×720-Checkliste der TV-Kiste wurde für vier Zutaten enger gesetzt (Ziele bleiben 56 px), damit nichts überläuft. Farben, Typografie-Grundlagen und Abläufe sind unverändert; keine neuen Farben, Verläufe, Glas oder Emojis.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-44-check.mjs` | 14 Fälle, 0 Fehler: 6 Seiten (Start, `/mehr`, `/tv/buehne` 1920, `/tv/koppeln` 1920, `/dev/marke` 390/1920) und 8 Assets (Manifest, 3 SVGs, Icon 192/512/maskable, Splash) je 200; 7 SVG-Quellen ohne `<text>`, ohne Fremd-URL, ohne Bild, 0 doppelte Pfade; Bildmarke 4 Pfade/Strich 1,75/runde Enden, Wortmarke 9 Pfade; Icons 192/512/maskable 512 PNG; Wortmarke bei 16 px: 76×16 px, Strich 1,4 px, 9 Pfade; Kontrast Messing auf Dunkel 8,04, Licht auf Dunkel 16,95, Dunkel auf Papier 16,95, Gedämpft auf Dunkel 7,61; Mindestabstand 0,5, 5 Größen, 5 Varianten, Do/Don't vorhanden | `screenshots/runde-44/messung.json`, `marke-390.png`, `marke-1920.png`, `start-390.png`, `mehr-390.png`, `tv-buehne-1920.png`, `tv-koppeln-1920.png` |
| Weitere Checks | `tsc` 0, `build` 0, `runde-43` 17/17, `runde-42` 60/60 + TV 20/20, `runde-41` 40/40, `design-pq` alle bestanden, `tv-welle-i` 42/42, Vitest `lib/brand/marke.test.ts` 4/4 | `tmp/r44-*.log`, `tmp/tsc44.log`, `tmp/build44.log` |

**Dateien:** `lib/brand/marke.ts`, `lib/brand/marke.test.ts`, `components/brand/BrandMark.tsx`, `components/brand/BrandLoader.tsx`, `components/brand/index.ts`, `components/brand/brand.css`, `app/page.tsx`, `app/handy-welle5.css`, `app/(shell)/mehr/page.tsx`, `app/(shell)/mehr/mehr.css`, `components/tv/TvPairPage.tsx`, `components/tv/TvBuehne.tsx`, `app/tv/buehne/buehne.css`, `components/shell/StageChrome.tsx`, `app/dev/marke/page.tsx`, `app/dev/marke/marke.css`, `components/kisten/kisten.css`, `scripts/brand-assets.ts`, `scripts/runde-44-check.mjs`, `public/brand/*`, `public/icons/*`, `public/favicon.ico`, `public/og/hausboard-og.png`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-44/`.

**Offen:** Prüfung am echten Sony-Fernseher und Handy (kein Gerät/SSH); Dark-on-light ist nur für Druck/PDF auf Papierfläche gedacht und nicht im dunklen UI eingesetzt; PDF-/Druckkopf der Doku-Ausgaben existiert im Repo nicht, daher nur Print-CSS in `/dev/marke`.

## Runde 45 – Haus und Personen in 3D

**Lösung:** Eine feste Lichtsetzung für alle 3D-Ansichten liegt in `lib/haus/licht.ts`: warmes Hauptlicht `#f2efe9`/Messing-Mischung von schräg oben (`[6, 9, 5]`, Intensität 1,5), kühle schwache Füllung aus Palettengrau/Messing (`[-6, 5, -5]`, 0,32, ohne Blauüberhang), weiches kurzes Grundlicht und Schatten mit Radius 3 auf 512er Karte. Die Signatur `abendfenster-v1` tragen Start, `/haus/3d`, TV-Haus und TV-Bühne identisch am Canvas. Acht Materialien je Bauteil (Boden, Wände, Dach, Fenster, Türen, Treppe, Möbel, Messinggriff) sind aus den vier Palettenfarben gemischt, nie reines Weiß oder Schwarz; glänzend sind nur Fensterglas (Rauheit 0,2) und Messinggriff (Metallanteil 0,85). Fenster leuchten warm nach außen (Emissionsstärke 0,62), Dächer, Türen und Treppen sind ergänzt. Die drei Figuren sind Mii-artig aus Kapseln, Kugeln und Ringen gebaut (Kopf, Hals, Oberkörper, Arme, Beine, Augen, Haaransatz, Gürtel): Nico in Messing mit Brille, Selina in warmem Licht mit Haarband und Dutt, Lukas in Grau mit Kopfhörern; Breite und Größe unterscheiden die Silhouetten. Ruhiges Atmen (Oberkörper), leichte Kopfdrehung zur Kamera, Schritt-Übergang in den gewählten Raum mit Beinschwung; `prefers-reduced-motion` setzt Position, Haltung und Bewegung sofort still. Farben, Texte und Abläufe der UI bleiben unverändert.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-45-check.mjs` | 13 Fälle, 0 Fehler: 4 Ansichten (Start 390, `/haus/3d` 390, TV-Haus `/tv` 1920, TV-Bühne 1920) je 200 und mit 3D-Szene, Bewegung an/aus; Lichtwerte in 8 Ansichten identisch (`abendfenster-v1`); 8 Materialien für 8 Bauteile, nur `fenster`/`griff` glänzend; 3 Figuren mit 3 eigenen Palettenfarben, 3 Details, 3 Silhouetten, Kontrast 8,04/16,95/7,61; Bewegung an: Canvas-Bilder unterscheiden sich, Reduced Motion: gleiche Bilder und `data-haus-bewegung="aus"` in allen Ansichten; 0 Fremd-URLs, 0 Fremdmodelle, 0 reine Weiß-/Schwarz-Werte | `screenshots/runde-45/messung.json`, 12 PNGs (4 Ansichten je Bewegung an/aus, 2 Bewegung-Proben) |
| Weitere Checks | `tsc` 0, `build` 0, `runde-44`, `runde-43`, `runde-41`, `design-pq`, `tv-welle-i` grün | `tmp/tsc45.log`, `tmp/build45.log`, `tmp/r45-*.log` |

**Dateien:** `lib/haus/licht.ts`, `components/haus3d/HausScene.tsx`, `scripts/runde-45-check.mjs`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-45/`.

**Offen:** Prüfung am echten Sony-Fernseher und Handy (kein Gerät/SSH); `prefers-reduced-motion` über Browser-Emulation geprüft, nicht an einem Gerät beobachtet; die 2D-Fläche `/tv/haus` (`TvHausStage`) bleibt unverändert, das 3D-Haus am TV läuft über `/tv` (Intro) und `/tv/buehne` mit Bereich Haus 3D.

## Runde 46 – FamilieParty auf Palette, Marke und Figuren

**Lösung:** Alle FamilieParty-Flächen (Brett, `/familieparty`, `/familieparty/brett`, `/familieparty/spiel`, Sofortspiele, `/tv/familieparty`, `/tv/spiele` und die TV-Bühnen) nutzen nur noch die vier Palettenfarben `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad` mit ihren Alphastufen. 97 Verlaufs-Deklarationen und 9 Glas-/Unschärfe-Stellen in FamilieParty-CSS und Modulen sind durch flache Palettenflächen ersetzt; auch die Regeln aus `handy-welle5/6.css`, die zuvor Verläufe auf `/familieparty` und `/familieparty/brett` legten, sind für diese Flächen flach überschrieben. Die Marke kommt zurückhaltend als `BrandCorner` (Bildmarke + Wortmarke, ca. 78 % Deckkraft) in Ecke oder Kopf von Hauptmenü, Brett, Spielbühne, Sofort-TV, `/tv/familieparty` und `/tv/spiele`; die Spielbühne selbst bleibt frei. Die drei Figuren aus Runde 45 (`HAUS_FIGUREN`) ersetzen die Platzhalter: als 3D-Figur auf dem FamilieParty-Brett (`brett-gebaut.ts`, eigenes Detail Brille/Haarband/Kopfhörer) und als kleine SVG-Figur `FpFigur` in Raumschiene, Spielerliste der TV-Bühne, Ziel-Auswahl der Handkarten und als Figurenleiste auf `/familieparty/brett`. Karten, Kacheln und Rundungen bleiben die bestehenden HausBoard-Bausteine; kein Kasino-Look, keine Glitzer-Effekte. Text am TV mindestens 28 px (Sofortspiele in fünf Spalten, ohne Scrollen), Ziele mindestens 56 px; am Handy Text mindestens 16 px, Ziele mindestens 44 px, Kontrast mindestens 4,5:1. `prefers-reduced-motion` schaltet über eine globale Regel in `app/familieparty.css` alle Animationen und Übergänge auf reine Zustandswechsel. Keine Regel, Punktzahl, Rechte oder API geändert.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-46-check.mjs` | 24 Fälle, 0 Fehler: 6 FamilieParty-Seiten je 200 (3 Handy, 3 TV); Altfarben 0, Verläufe 0, Glas 0 im Quell- und Rendering-Scan; Marke auf allen 6 Seiten sichtbar; 3 Figuren mit 3 eigenen Farben/Details in Quelle und DOM; Handy Text ≥ 16 px, Ziele ≥ 44 px, Kontrast ≥ 4,5:1; TV Text ≥ 28 px, Ziele ≥ 56 px, Kontrast ≥ 4,5:1, kein Scrollen; Reduced Motion: 0 laufende Animationen, 0 Übergänge; 0 Fremd-URLs | `screenshots/runde-46/messung.json`, 6 PNGs (`brett-handy`, `brett-tv`, `start-handy`, `spielerleiste`, `solo-spiel`, `tv-familieparty`) |
| Weitere Checks | `tsc` 0, `build` 0, `runde-45`, `runde-44`, `runde-43`, `design-pq`, `tv-welle-i` grün | `tmp/tsc46.log`, `tmp/build46.log`, `tmp/r46-*.log` |

**Dateien:** `app/familieparty.css`, `app/familieparty/page.tsx`, `app/familieparty/brett/page.tsx`, `app/tv/familieparty/familieparty-tv.css`, `app/tv/spiele/spiele.css`, `components/familieparty/FpFigur.tsx`, `components/familieparty/FamiliePartyTv.tsx`, `components/familieparty/HandkartenLeiste.tsx`, `components/familieparty/brett3d/BrettScene.tsx`, `components/familieparty/brett3d/brett-gebaut.ts`, `components/familieparty/stage/FamiliePartyStage.tsx`, `components/familieparty/stage/FamiliePartyStage.module.css`, `components/familieparty/tvstage/FlagshipStage.tsx`, `components/familieparty/tvstage/FlagshipStage.module.css`, `components/familieparty/sofort/SofortTv.tsx`, `components/familieparty/sofort/Sofort.module.css`, `components/familieparty/HeilbronnStage.tsx`, `components/kisten/kisten.css`, `components/familieparty/FamiliePartyMainMenu.module.css`, `components/familieparty/familiepartyCards.module.css`, `components/familieparty/minigame/MinispielRahmen.module.css`, `components/familieparty/schleuse/SchleusePad.module.css`, `components/familieparty/schleuse/SchleuseStage.module.css`, `scripts/runde-46-check.mjs`, `docs/abnahme-teil-1.md`, `plans/design-sanierung.md`, `screenshots/runde-46/`.

**Offen:** Prüfung am echten Sony-Fernseher und Handy (kein Gerät/SSH); `prefers-reduced-motion` über Browser-Emulation und CSS-Regel geprüft, nicht an einem Gerät beobachtet; die 3D-Szene des Bretts und die laufende TV-Runde mit mehreren Personen wurden nicht im laufenden Spiel geprüft (nur Quell- und DOM-Nachweis der Figuren).


## Runde 47 – Eigener, ruhiger Klang-Satz

**Lösung:** HausBoard hat einen zentralen Klang-Satz `lib/audio/toene.ts` mit 13 eigenen, zur Laufzeit erzeugten Tönen (Sinus/Dreieck, gefilterter Rauschimpuls bei `kiste` und `aufdecken`, kurze Hüllkurven, keine Dateien, keine Fremdquellen): `aufgabe`, `punkte`, `kiste`, `fehler`, `spielerwechsel`, `rundeStart`, `rundeEnde`, `aufdecken`, `intro`, `richtig`, `falsch`, `ticken`, `sieg`. Alle Töne sind höchstens 400 ms lang, Gain höchstens 0,05, nie Rechteck/Sägezahn; derselbe Ton klingt innerhalb von 120 ms nur einmal. Ein Hook (`lib/audio/useHausAudio.ts`) und der Schalter „Töne“ (`components/audio/AudioSwitch.tsx`, `role=switch`, 48 px hoch, per Tastatur bedienbar) sitzen in den Einstellungen; die Wahl liegt in `localStorage` unter `hb:audio:an` (Standard an). `prefers-reduced-motion` schaltet den Ton nicht ab. Alte Klang-Module (`lib/sound/tones.ts`, `lib/kisten/klang.ts`, `lib/wochenpack/tone.ts`, `components/familieparty/klang-spiel.ts`, `useRaceSound.ts`, `brett-sound.ts`, `RecordTone.tsx`, `lib/shell/tone.ts`) sind Wrapper auf den neuen Satz; die Bühnen (`FlagshipStage`, `SchleuseStage`) und `WoLiegtWasTv` bauen keine eigenen Oszillatoren mehr. TV-Intro über `components/audio/TvIntroTon.tsx` in `app/tv/page.tsx`; Runde-Start/-Ende, Sieg und Minispiel-Sieg in `FamiliePartyTv.tsx`; Taler/Punkte und Aufgabe in `TaskSheet.tsx`. Keine Regel, Punktzahl, Rechte oder API geändert.

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-47-check.mjs` | 17 Fälle, 0 Fehler: 13 Töne vorhanden, 13 eindeutige Fingerprints, 21 verschiedene Frequenzen; max. Dauer 400 ms, max. Gain 0,05, 0 schrille Wellenformen; 0 Audio-Dateien (größte 0 B), neue Dateien max. 16,8 KB; 0 Fremd-URLs (Quelle und Browser); 0 Emojis in neuen Dateien; 0 eigene Oszillatoren außerhalb `lib/audio`; Schalter „Töne“ 89×48 px, `role=switch`, Label „Töne“, fokussierbar; Kontrast min. 7,61:1 (Titel 16,95, Hinweis 7,61); Schalter an/aus wirkt und bleibt nach Reload, Tastatur schaltet an; 120-ms-Sperre greift; `prefers-reduced-motion` blockiert Ton nicht; alle 13 Ereignisse an bestehende Bausteine angeschlossen | `screenshots/runde-47/messung.json`, `einstellungen-toene-390.png`, `toene-schalter.png` |
| Weitere Checks | `tsc` 0, `build` 0, `runde-43`, `runde-44`, `runde-45`, `runde-46` grün | `tmp/tsc47.log`, `tmp/build47.log`, `tmp/r47-r4*.log` |

**Dateien:** `lib/audio/toene.ts`, `lib/audio/useHausAudio.ts`, `components/audio/AudioSwitch.tsx`, `components/audio/TvIntroTon.tsx`, `app/globals.css`, `app/(shell)/einstellungen/page.tsx`, `app/tv/page.tsx`, `lib/sound/tones.ts`, `lib/shell/tone.ts`, `lib/kisten/klang.ts`, `lib/wochenpack/tone.ts`, `components/familieparty/klang-spiel.ts`, `components/familieparty/useRaceSound.ts`, `components/familieparty/brett3d/brett-sound.ts`, `components/familieparty/RecordTone.tsx`, `components/familieparty/tvstage/FlagshipStage.tsx`, `components/familieparty/schleuse/SchleuseStage.tsx`, `components/familieparty/FamiliePartyTv.tsx`, `components/welt/WoLiegtWasTv.tsx`, `components/haushalt/TaskSheet.tsx`, `components/verwalten/SoundSwitch.tsx`, `scripts/runde-47-check.mjs`, `screenshots/runde-47/`.

**Offen:** Prüfung auf echtem Handy und TV (kein Gerät/SSH); `prefers-reduced-motion` nur über Browser-Emulation geprüft; tatsächlicher Klangeindruck (Lautstärke, Wärme) nicht auf Lautsprechern beurteilt; die alten Tests der Module (`tones.test.ts` usw.) wurden nicht erneut ausgeführt.
