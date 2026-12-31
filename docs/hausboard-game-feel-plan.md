# HausBoard Spiele-Veredelung: Game-Feel-Masterplan

Stand: 31. Dezember 2026. Branch `freebuff/stand-2026-12-22`, Ausgangspunkt
`a74634a6`.
Verbindlich: `docs/hausboard-spielerisches-design.md` (Spielerisches Design),
`docs/design-bibel.md` (Farben, Fokus, Schrift), `docs/hausboard-technik-design.md`
(Geräte, Latenz, Leistung), `plans/hausboard-welt.md` (§7 Der Salon, sechs
Figuren), `docs/spiele-analyse.md`, `AGENTS.md`.

Auftrag: die Spiele von „guter Web-App“ auf lebendiges Partyspiel-Niveau heben,
im eigenen Stil (Obsidian `#0b0d10`, Messing `#c9a227`, warmes Licht `#f2efe9`,
Sekundärgrau `#9aa3ad`), ruhig und edel. Kein Neon, kein Kinder-Look, keine
Emojis. Kein `:has()`, kein `color-mix()`, kein Subgrid, nur `transform` und
`opacity` animiert, `prefers-reduced-motion` überall respektiert, 2D-Rückfall
ohne WebGL gleichwertig.

---

## 1. Bestandsaufnahme

Geprüft: `app/tv/spiele`, `components/tv/TvSpieleStart.tsx`,
`components/buehne/Buehne.tsx`, `components/tv/TvSpielUebergang.tsx`,
`components/activity/`, `components/kopfgeld/`, `components/nullstunde/`,
`components/schwarzmarkt/`, `components/welt/`, `lib/audio/toene.ts`,
`lib/spiele/ruhm.ts`, `AUDIO_CREDITS.md`, die vorhandenen Prüfskripte
(`check-tv.mjs`, `tv-alle-seiten-check.mjs`, `keyart-karten-check.mjs`,
`runde-tv-start-check.mjs`, `handy-rand-check.mjs`).

**Was schon stark ist**

- **Ein Ort und ein Ton.** Jede TV-Seite trägt Keyart, Serifentitel,
  Messingstrich, Uhr und Status (`TvKeyart`). Die Palette ist konsequent, die
  Schriftgrößen (28/56 px TV, 16/44 px Handy), Kontraste und Fokusrahmen sind
  geprüft. Farben sind nie allein Information (Figuren + Namen in Activity).
- **Ein Klang-Satz.** 13 eigene Web-Audio-Signale (`lib/audio/toene.ts`,
  Sinus/Dreieck, ≤ 400 ms, Gain ≤ 0,055, CC0, dokumentiert). Kistenstaffel,
  Kopfgeld und Schwarzmarkt haben eigene kleine Synthesen.
- **Feste Abläufe und Stufen.** Vorbereitung → Ergebnis → Ausklang, Stufe 0
  (Alltag ≤ 400 ms), 1 (Belohnung ≤ 1,5 s), 2 (Höhepunkt ≤ 4,6 s,
  überspringbar). Der Sieg-Ablauf ist beschrieben (Design-Ergänzung §4d).
- **Eigene Welten im Ansatz.** Kopfgeld hat einen Messingtisch
  (`public/kulissen/kopfgeld-tisch.png`), Nullstunde eine Tresor-Bühne,
  Schwarzmarkt eine Bühne mit Regen, Activity ein 3D-Brett mit 2D-Rückfall,
  das 3D-Haus und die Figuren-Werkstatt sind eigene Assets.
- **Sechs Salon-Figuren sind schon benannt** (`lib/spiele/ruhm.ts`,
  `plans/hausboard-welt.md` §7): Wettmeister, Kleine Flamme, Talerhüter,
  Mondwächter, Schlüsselwart, Chronistin, mit klarer Zuständigkeit je Spiel.

**Wo es noch wie eine Webseite wirkt**

| Beobachtung | Beleg | Folge |
| --- | --- | --- |
| Der Spiele-Hub ist eine Kartenliste, kein Ort. | `/tv/spiele`: sieben Karten mit Keyart-Ausschnitten in einer CSS-Grid-Reihe, `TvSpieleStart.tsx`. Kein Raum, keine Figur, kein Moment. | Kein „Ich bin im Spiel“, kein Wiedererkennen. |
| Figuren sind Text oder flache Kreise. | Activity: sechs Farben und Namen (`lib/activity/figuren.ts`); Welt/3D-Figuren stehen still (`components/welt/WeltFigures.tsx`, `components/avatar3d`). | Der Mensch liest zuerst Text, nicht Haltung. |
| Bewegung ist Übergang, kein Spielgefühl. | `prefers-reduced-motion` in 12 Stellen der vier Spiel-CSS-Dateien, aber fast keine Idle-Animation; `TvSpielUebergang` blendet nur Text ein/aus. | Szenen sind Standbilder mit Datenwechsel. |
| Kein gemeinsames Juice-System. | Jedes Spiel hat eigene Keyframes (`kf-puls`, `nstv-puls`, `smbRegen`), eigene Klänge (`kfKlang.ts`), keine gemeinsame Partikel-, Kamera- oder Haptik-Bibliothek. | Uneinheitliches Tempo, keine Familie. |
| Haptik fehlt am Handy. | `navigator.vibrate` kommt in den Spiel-Komponenten nicht vor. | Aktion bleibt stumm in der Hand. |
| Lobby und Siegerehrung sind Listen und Texte. | Lobby zeigt Namen und Knöpfe; Siegerehrung setzt Text und Zahl. | Peak-End wird nicht inszeniert. |
| Der Salon fehlt. | „Salon“ steht nur in `plans/hausboard-welt.md` und `lib/spiele/ruhm.ts`. | Die sechs Figuren sind Namen, keine Welt. |

**Wichtige Verträge, die nicht brechen dürfen** (aus den Prüfskripten
gelesen): am TV sieben Karten in fester Reihenfolge und mit festen
`data-tvs-card`-Werten (`familieparty`, `activity`, `kopfgeld`, `nullstunde`,
`schwarzmarkt`, `kistenstaffel`, `rueckblick`), Activity-Bild
`/art/keyart/start/spiele/activity.jpg`, `.tvs__label` und `.tvs__img`,
`TvKeyart`-Hülle mit `data-tvka-status` („Letzte Partie: …“) und nur den vier
Palettefarben als Textfarbe; am Handy `Buehne` mit `data-bp-card`,
`.bp__card.is-active`, `.bp__frame`, `.bp__tabs`, `data-bp-foot` und den
vorhandenen Kartenmotiven. Bei reduzierter Bewegung null laufende
Animationen, kein Scrollen, Text ab 28/16 px, Ziele ab 56/44 px, Kontrast
≥ 4,5:1, kein Blau, keine Emojis.

---

## 2. Die neue HausBoard-Spielwelt-DNA

**Leitmotiv: „Mechanisches Tabletop-Diorama im Salon des alten Hauses.“**
Jedes Spiel ist ein Tisch oder Raum in demselben Haus: dunkles Holz und Stein
als Bühne, gebürstetes Messing als Bedienung, warmes Punktlicht von oben,
echte Schatten und Tiefe statt flacher CSS-Rahmen. Die Spiele tragen eine
Familie-Farbe (Obsidian, Messing, warmes Licht) und je eine eigene
Bühnen-Stimmung:

| Spiel | Figur | Bühnen-Stimmung | Licht |
| --- | --- | --- | --- |
| Der Salon (Hub) | alle sechs | Saal mit rundem Tisch, Rad an der Wand, Vorhang | warm, Kerzen, Messingschein |
| FamilieParty | Wettmeister | Spieltisch im Wohnzimmer | warm, Lampenlicht von rechts |
| Activity | Kleine Flamme | Atelier mit Zeichenblock, Kartenstapel, Sanduhr | warmes Atelierlicht, weicher Kern |
| Kopfgeld | Schlüsselwart | Tresor-Club mit Feldring | enger Lichtkegel, harte Schatten |
| Nullstunde | Mondwächter | kühler Hochsicherheits-Raum, Tresor | kalt-warmes Gegenlicht, Silber im Schatten (nie Blau) |
| Schwarzmarkt | Talerhüter | ruhiger Verhandlungstisch | gedämpftes Pointenlicht, Rauch als Schleier |
| Kistenstaffel | Talerhüter | Stufenreihe der Kisten | Licht von unten aufsteigend |
| Rückblick | Chronistin | Schreibpult mit Buch | warme Leselampe |

**Farb- und Materialregeln**

- Vier Farben plus Alpha-Tönungen: `#0b0d10` Grund, `#c9a227` Messing,
  `#f2efe9` warmes Licht, `#9aa3ad` Sekundärgrau. Kein Blau (`b > r+40`),
  kein Neon, kein `#e8c34a` (nur überfällige Aufgaben).
- Materialien nur mit CSS-Verläufen und Schatten in derselben Palette:
  gebürstetes Messing (linearer Verlauf mit feinen hellen Kante), dunkles
  Holz (warme dunkle Schatten, 1-px-Lichtkante), Stein (matte Fläche, weicher
  Rand), Samt (tiefe dunkle Fläche mit Alpha). Kein `backdrop-filter`, kein
  Dauer-`blur`, kein `box-shadow`-Animieren.
- Karten und Rahmen sind **geprägte Messing-Schilder**: 2-px-Messingkante,
  dunkle Fase, kleine Niete in den Ecken (CSS-Pseudoelemente), Titel in
  Serif. Der Fokus ist ein **beleuchteter Messingring** (3 px, 2 px Abstand),
  nie ein Leuchtschein.
- Typografie am TV: Titel Serif ≥ 28 px (Sieger ≥ 56 px), Labels halbfett,
  Zahlen mit tabellarischen Ziffern (`font-variant-numeric: tabular-nums`).
- Derzeit kein KI-Bildgenerator verfügbar (Limit erreicht). Deshalb sind alle
  neuen Figuren- und Bühnen-Assets **eigene SVG/CSS-Zeichnungen** im Projekt
  (CC0 1.0), sauber im Code gebaut, keine Platzhalter und keine Fremdware.
  Wo ein späteres Keyart sinnvoll ist, steht es in der Asset-Liste (Abschnitt 6)
  mit Prompt.

**Diegetische UI (3-Sekunden-Regel).** Auf jedem Screen ist in drei Sekunden
klar: Wer ist dran (Figur + Name + Licht am Platz), was passiert (Zustand in
zwei Wörtern), was der nächste Schritt ist (ein fokussierter Messingknopf,
ein Pfeil, eine Zahl). Keine Erklärkästen, keine Textwüsten, keine
Tastaturhinweise.

**Activity-Erweiterung (vereinbart, nur Plan, noch kein Activity-Code).**
Nach „Erraten“ stimmt die Mehrheits-Jury ab: Das Handy zeigt die Abstimmungsfelder
mit **verdeckten Abstimmungspunkten** (niemand sieht, wer wofür stimmt), der TV
zeigt nur die laufende Stimmenzahl. Der **Begriff wird am TV enthüllt**, sobald
die Jury steht; bei **Gleichstand** gilt **OK** (die Mehrheit war nicht eindeutig,
die Runde bleibt für alle offen), und nach **6 Sekunden Timeout** gilt ebenfalls
**OK** ohne Strafe. Der **Feld-für-Feld-Lauf** rastet jedes Feld in **360 ms** ein
(ein Feld nach dem anderen, kein Springen), und im **letzten Viertel** schaltet
das **Endspurt-Licht** ein: eine ruhige Messingkante am Spielfeldrand, kein
Blinken, kein Alarmton. Die Jury bleibt ein Akt der Gruppe, kein Verhör.

**Der Salon** (`/tv/spiele` und `/bereich/spiele`) ist der Pilot dieser DNA:
sieben Plätze in fester Reihenfolge, je Platz eine Figur mit Medaillon,
Siegel, kurzer Zeile und eigenem Moment; beim Öffnen eines Spiels tritt seine
Figur in den Vordergrund; beim Sieg feiert sie mit Goldstaub. Am TV ist der
Salon eine große Karte je Spiel (abgesegnetes Design, 31.12.2026, für
Sony-TV mit Amazon Silk kompaktisiert): Der Kopf ist eine einzige Zeile:
links „Spiele“ mit dem Datum daneben, rechts Uhrzeit und Pill „7 Spiele“.
Keine HAUSBOARD-Leiste, keine Zeile „Letzte Partie“, kein durchscheinendes
Bild hinter dem Kopf (Grund #0b0d10). Die Karte (#14181d, 2 px
Messingrahmen) zeigt links nur Kategorie, Name, Status in Messing und den
Knopf „Öffnen“ mit Play-Symbol, rechts das Charakterbild aus dem Salon
(cover); keine Beschreibung. Darunter sieben Punkte, der aktive als breiter
Messingbalken, keine Pfeile. Schrift, Abstände, Karte und Bild sind mit
vh/clamp aus der Viewport-Höhe abgeleitet, sodass Karte und Punkte bei 400
bis 1080 px Höhe vollständig im Bild bleiben und oben/unten ca. 3vh Luft
bleiben. Pfeiltasten links/rechts und Wischen wechseln, OK öffnet. Geprüft
bei 960×400, 1024×480, 1280×520, 1280×600, 1280×720, 1366×650, 1920×900,
1920×1080 und 390×844 (`spiele-veredelung-check`, `tv-alle-seiten-check`,
`tv-fotos-17-check`).

---

## 3. Figuren- und Animations-System

**Sechs Figuren, ein System.** Jede Figur ist eine eigene SVG-Illustration
mit klarer Silhouette (aus 3 m lesbar: Hut/Schulterbreite/Laterne/Rock/Rad),
warmen Messing-Akzenten und zwei ruhigen Augen. Daten stehen an einer Stelle
(`lib/game/figuren.ts`, deckungsgleich mit `lib/spiele/ruhm.ts`):

| Figur | Silhouette | Akzent | Siegel |
| --- | --- | --- | --- |
| Wettmeister | breite Schultern, hochgekrempelte Ärmel, Rad unterm Arm | Messingschild am Kragen | Rad |
| Kleine Flamme | winziger Docht mit Augen, schwebt | warmer Flammenkern | Flamme |
| Talerhüter | rund, Waage in der Hand, Samtkissen | Münzen | Waage |
| Mondwächter | hoch und schmal, langer silberner Mantel | Mondsichel-Lampe | Mond |
| Schlüsselwart | groß, breiter Filzmantel, Gesicht im Schatten | Laterne, Messingring | Schlüssel |
| Chronistin | schmal, langer Rock, strenge Haare, Brille | Feder und Buch | Feder |

**5 Pflicht-Zustände** (`FigurZustand`, überall gleich benannt):

| Zustand | Wann | Bewegung | Dauer |
| --- | --- | --- | --- |
| `IDLE` | Platz inaktiv | Atmen (Schultern 1,5 %), Wippen 2 px, Kopfdrehen 2°, Blinzeln (Skala Y 1 → 0,1) im 5–7-s-Takt, Versatz je Figur | dauerhaft, ruhig |
| `AKTIV_BEREIT` | Platz fokussiert / an der Reihe | Figur richtet sich auf (4 px), Kopf hebt sich, Messingring pulst 1×/2 s leise, Lichtkegel hellt auf | 240 ms rein, ruhiger Puls |
| `AKTION` | OK/Tippen, Würfeln, Wählen, Öffnen | Antizipation 60 ms (Squash 0,94), dann Streckung 1,06 und Vorwärts (8 px), Follow-Through 160 ms | 320 ms |
| `SIEG_FREUDE` | Sieg, Serie, Champion | zwei kleine Sprünge (je 180 ms, 8 % hoch), Arme/Flamme hoch, warmer Goldglanz hinter der Figur, Funken | 900 ms, einmal, dann `IDLE` |
| `TREFFER_PECH` | Fehler, daneben, Pech | kurzes Zurückweichen (10 px) und Zucken (2× 3°, 60 ms), dann Nicken | 360 ms |

**3D und 2D.** Die Figuren sind heute 2D-SVG (sofort lesbar, klein, kein
WebGL nötig, gleiche Qualität auf Fire TV Silk). Die bestehende Figuren-
Werkstatt (`lib/haus3d`, `components/avatar3d`) bleibt für die echten
Bewohner. Für die Salon-Figuren ist ein 3D-Ausbau (eigene Low-Poly-Modelle,
gleiche Namen, fünf Zustände über AnimationMixer) als Phase 4 vorgesehen; die
SVG-Figuren sind der verbindliche Rückfall und müssen dieselbe Zustandslogik
tragen. Kein Mixamo, kein Ready Player Me, keine Fremdmodelle.

**Zustandswechsel** werden über ein Datenattribut gesetzt
(`data-figur-zustand`), nicht über `:has()`. Bei `prefers-reduced-motion:
reduce` stehen alle Figuren still im Endzustand; nur Zustandswechsel blenden in
200 ms ein.

**Handy.** Figuren erscheinen als Medaillon auf der Karte (48 px), in der
Lobby größer (72 px). Am Handy wird jede Zustandsänderung zusätzlich von
kurzer Vibration begleitet (siehe Abschnitt 5).

---

## 4. Juice-, Kamera- und Partikel-Bibliothek

Ort: `components/game/juice/` (Komponenten + `juice.css`) und `lib/game/`
(Timings, Klang, Figuren). Alles wird von allen Spielen importiert, keiner
baut eigenen Feierstil.

**Timings (ms), alle ohne Quelle Schätzung aus dem Token-Satz 120/240/380/500
und am TV zu messen:**

| Baustein | Auslöser | Ablauf | Dauer | Kurve |
| --- | --- | --- | --- | --- |
| Fokus-Antwort | Pfeiltaste | Platz hebt 2 %, Messingring, Licht +20 % | 120 | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Druck | OK/Tippen | Fläche 0,98 und zurück | 90 + 90 | `cubic-bezier(0.4, 0, 0.2, 1)` |
| Squash & Stretch | Antizipation Aktion | 0,94 für 60 ms, dann 1,06 | 60 + 100 | Ankunft / Antritt |
| Hitstop | großes Ergebnis | 1 Bildstand 80–220 ms (Standard 120, Sieg 200), danach Auslauf | 80–220 | linear |
| Messing-Funken | Einrasten, Fokusmoment | 8–16 kurze Striche, 24–48 px, verglühen | 600–800 | Auslauf |
| Goldstaub | Sieg | ≤ 24 warme Punkte steigen 32–64 px und verblassen | 900 | Auslauf |
| Staub beim Landen | Figur landet | 6–10 Punkte, 8–16 px seitlich | 260 | Auslauf |
| Kamera-Zoom | Ergebnis | Bühne skaliert 1,00 → 1,03, rückt 8 px auf Gewinner | 380 | Auslauf |
| Kamera-Schwenk | Sieger | `translateX` ≤ 16 px zum Sieger, Gegenseite −6 px | 420 | Auslauf |
| Screen Shake | Alarm, Treffer | 3 px / 2 px / 1 px in 3 Schritten, danach 0 | 180 | Antritt |
| Spannungs-Schleier | Ergebnis steht bevor | Dunkelung + Inhalt 4 px zurück | 240 | Antritt |
| Vorhang auf | Salon betreten | zwei Hälften `translateX` ±100 % | 500 | Auslauf |
| Ausblenden | Exit | 8 px sinken, Deckkraft 0 | 200 | Ausklang |
| Stillstand | nach jeder Feier | Fokus erst nach 400 ms | 400 | – |

**Activity-Erweiterung (vereinbart, nur Plan, noch kein Activity-Code).**
| Baustein | Auslöser | Ablauf | Dauer | Kurve |
| --- | --- | --- | --- | --- |
| Feld-für-Feld-Lauf | Antwort/Feld einrasten | ein Feld nach dem anderen rastet ein, Messingkante, kurzer Staub | **360 je Feld** | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Jury-Abstimmung | „Erraten“ vorbei | verdeckte Punkte am Handy, TV zählt nur die Zahl | bis Mehrheit, max. 6000 | linear |
| Gleichstand / 6-s-Timeout | keine Mehrheit | **OK** als ruhiger Abschluss, kein Fehlerton | 200 | Ausklang |
| Begriff-Enthüllung | Jury steht | Begriff klappt am TV auf, warmes Licht | 240 | Auslauf |
| Endspurt-Licht | letztes Viertel | Messingkante am Spielfeldrand glimmt ruhig | Dauer des Viertels | – |

Die Jury-Töne und Bestätigungen laufen über dieselbe Klang-Bibliothek
(`lib/game/klang.ts`), Haptik über `lib/game/haptik.ts`; nichts davon ist
derzeit in Activity eingebaut.

**Regeln.** Nur `transform` und `opacity`. Kein Federn, kein Überschwingen,
kein Wackeln im Alltag. Häufige Bausteine kurz und leise (Prinzip 4), Sieg
selten und groß (Prinzip 5). Jede Folge ist mit OK/Zurück abbrechbar, Fokus
bleibt sichtbar geparkt. Bei `prefers-reduced-motion: reduce`: Endzustand +
200 ms Einblenden, keine Funken, kein Shake, kein Zoom. Helligkeitswechsel
≤ 3× pro Sekunde.

**Partikel.** `Funken` zeichnet per DOM oder Canvas ≤ 24 begrenzte Teilchen
einmalig (kein Dauerlauf). Standard ist DOM (`span` mit `transform`/`opacity`),
weil es ohne Canvas-Kontext und ohne WebGL auf jedem Gerät läuft; die
Komponente startet nur nach Auslöser, räumt sich nach Ende selbst auf und tut
bei reduzierter Bewegung nichts.

**Kamera.** `JuiceKamera` ist eine Hülle mit `data-kamera` (`ruhig`, `zoom`,
`schwenk`, `shake`). Sie animiert nur `transform` der Bühne, nicht der
Fokusziele; bei reduzierter Bewegung `none`.

**Sieg-Folge (Pilot Salon, angelehnt an Design-Ergänzung §4d):**
0–240 ms Spannungs-Schleier, 240–900 ms Figur `SIEG_FREUDE` + kleines
Hitstop (120 ms) am Anfang, 900–1500 ms Goldstaub (≤ 24) und warmer Glanz,
danach Stillstand 400 ms, Fokus auf „Nochmal“ (≤ 2,6 s gesamt statt 4,2 s,
weil der Hub nur eine kurze Feier braucht). Ab 1,2 s mit Zurück abbrechbar.

---

## 5. Audio- und Haptik-System

**Eine Engine:** `lib/game/klang.ts` (Web Audio, Sinus/Dreieck/Rauschen,
Gain ≤ 0,055, jeder Ton ≤ 400 ms, erst nach einer echten Geste). Bestehende
Töne aus `lib/audio/toene.ts` bleiben und werden wiederverwendet. Neue
Spiel-Signale (eigene Komposition, CC0 1.0, Eintrag in `AUDIO_CREDITS.md`):

| Signal | Charakter | Werte (Hz, Start s, Dauer ms) | Wann |
| --- | --- | --- | --- |
| `fokus` | leiser Messing-Klick | Dreieck 660 @ 0 (50), Gain 0,028 | Fokuswechsel |
| `druck` | mechanischer Klick | Dreieck 320 @ 0 (60) + Rauschen 2400→900 (40) | OK/Tippen |
| `figuren-ruf` | kurzer warmer Zweiklang je Figur | zwei Töne 90 + 110 ms, Gain 0,032 | Platz wird aktiv |
| `landen` | dumpfer Holz-/Bass-Impuls | Sinus 90 @ 0 (120), Gain 0,05 | Figur landet |
| `sieg-akkord` | warmer Messing-Akkord | Dreieck 262, 392, 523, 659 versetzt 0/70/140/210 ms, Gain 0,045 | Sieg |
| `fehler` | dumpfes Zurückweichen | Sinus 180→130 (150), Gain 0,036 | `TREFFER_PECH` |

**Globaler Stumm-Schalter:** Einstellung `hausboard.spiele.ton`
(`"an"`/`"aus"`, Standard `an`) in `localStorage`; die Engine liest sie vor
jedem Ton. Die bestehende Einstellung „Töne“ bleibt unberührt. Kein Ton vor
der ersten Geste.

**Haptik:** `lib/game/haptik.ts` kapselt `navigator.vibrate` (Muster in ms,
nur nach Geste, ruhig): Fokus am Handy 8 ms, Tippen 12 ms, Aktion/Öffnen
18 ms, Sieg 30-20-30 ms, Fehler 24 ms. Am TV keine Haptik.

**Synchronität:** Jede Aktion ruft einen gemeinsamen Auslöser auf
(`spieleMoment(art, ziel)`), der Bildzustand, Klang und Haptik im selben
Frame startet (Bild zuerst im DOM, Ton/Haptik direkt danach). Bei reduzierter
Bewegung bleibt der Ton (Schalter gilt), Haptik bleibt kurz.

---

## 6. Umbau-Plan in 4 Phasen

### Phase 1 – Gemeinsame Basis (in diesem Chat)

- `lib/game/figuren.ts`: sechs Figuren (Name, Rolle, Spiel, Siegel, Sage,
  Farbakzent, Zustände), Zuordnung zu `lib/spiele/ruhm.ts`.
- `lib/game/juice.ts`: Timings, Easing, `reduziertBewegung()`,
  `spieleMoment(art, ziel)` verbindet Bild/Ton/Haptik.
- `lib/game/klang.ts`, `lib/game/haptik.ts`: Engine, Stumm-Schalter, Vibrationsmuster.
- `components/game/juice/Figur.tsx`: sechs fertige Figurenbilder (`public/art/salon/figur-*.webp`) mit fünf Zuständen,
  permanente ruhige Idle-Animation, reduziert statisch.
- `components/game/juice/Funken.tsx`: Partikel (Funken, Goldstaub, Staub).
- `components/game/juice/JuiceKamera.tsx`, `JuiceSchild.tsx`: Kamera-Hülle und
  diegetisches Messing-Schild (Knopf/Plakette mit Fokusring).
- `components/game/juice/juice.css`: Materialien, Zustände, Keyframes,
  `prefers-reduced-motion`-Block.
- `lib/game/juice.test.ts`: Figuren, Zustände, Timings-Grenzen, Klang-Werte,
  Stumm-Schalter, Haptik-Muster.
- `AUDIO_CREDITS.md`: neue Signale.

### Phase 2 – Pilot-Spiel auf Weltklasse (in diesem Chat): Der Salon

`/tv/spiele` und `/bereich/spiele` als eigene Welt statt Kartenliste:

- TV: Salon-Bühne mit Messingbogen, Holz-/Steintisch, warmem Punktlicht, Vorhang
  beim Betreten (500 ms, reduziert keiner); sieben geprägte Messingplätze mit
  Figurenmedaillon, Name, kurzer Zeile, Siegel; Fokus startet auf FamilieParty,
  Pfeile mit Umlauf, OK/Enter öffnet; aktiver Platz `AKTIV_BEREIT` mit
  Lichtmoment, kurzem Funkenregen und (ohne Ton am TV) ruhiger Kamera;
  Platz öffnet mit `AKTION`; Rückkehr mit Sieg (`?sieg=<figur>` oder Ereignis
  `hausboard:salon-sieg`) zeigt `SIEG_FREUDE` + Goldstaub.
- Handy: Salon-Bühne mit denselben Figurenmedaillons auf den Karten, Figur im
  Hinweis, `AKTIV_BEREIT`/`AKTION`/`SIEG_FREUDE`, Klang und Haptik nur nach
  Geste, Stumm-Schalter in der Engine; Verträge der `Buehne` bleiben.
- Übergang: `TvSpielUebergang` zeigt Figur + Siegel des Zielspiels (gleiche
  Dauer, reduziert ohne Bewegung).
- Prüfungen: neu `spiele-veredelung-check` in `scripts/check-tv.mjs`
  (Muster „Wenn ich …, und …, dann …“), dazu `tv-alle-seiten-check`,
  `tv-spieluebergang-check`, `activity-check` (Spiele-Karten).
- Alle bisherigen Verträge bleiben: sieben `data-tvs-card` in fester
  Reihenfolge, Activity-Bild, `.tvs__label`/`.tvs__img`, `TvKeyart`-Status,
  `Buehne`-Klassen und Kartenmotive.

### Phase 3 – Rollout auf die übrigen Spiele (umgesetzt in diesem Chat)

Gemeinsam für alle Spiele: `components/game/juice/SpielBuehne.tsx` (Begleitfigur
ohne Text und ohne Zeigerereignisse, fest in einer Ecke, mit eigenem Bühnenbild,
Siegel, Figur in ihren fünf Zuständen) und `useSpielImpuls.ts` (erkennt den
Impuls aus den laufenden Meldungen, ohne die Spiel-Logik zu ändern). Kein
`:has()`, kein `color-mix()`, kein Subgrid, kein Neon.

- **Kopfgeld** (`KopfgeldTvApp.tsx`, `KopfgeldHand.tsx`, Schlüsselwart):
  Messing-Lichtkegel über der Figur des Führenden, **Hitstop 280 ms** bei
  „Kopfgeld gesetzt“ und „ausgezahlt“ (alle CSS-Animationen des Spiels stehen
  kurz still), kurzer Screen Shake 200 ms und dumpfer Bass (`landen`) mit
  Vibration am Handy bei Auszahlung, Messing-Funken am Ziel, am Ende
  `SIEG_FREUDE`.
- **Nullstunde** (`NullstundeTvApp.tsx`, `NullstundeHand.tsx`, Mondwächter):
  kühler Hochsicherheits-Look (Stahlgrau, kühle Kante), Zustände `IDLE` in der
  Lobby, `AKTIV_BEREIT` im Spiel, `AKTION` bei `TRESOR_ACTIVE`; einrastender
  Zylinder als eine Übergangsbewegung (900 ms, bei Impuls 520 ms), dezentes
  Ticken in den letzten 10 Sekunden, Haptik und Klang am Handy, `SIEG_FREUDE`
  beim Protokoll.
- **Schwarzmarkt** (`SchwarzmarktTvApp.tsx`, `SchwarzmarktHand.tsx`,
  Talerhüter): ruhiger Verhandlungstisch, drei Chips als physische
  Messing-Scheiben, bei echter Buchung (Handel/Abschluss) rollt die Zahlenwalze
  als Bild kurz ein (520 ms), Klang nur dann, kein Neon.
- **FamilieParty** (`FamiliePartyTv.tsx`, `FamiliePartyPad.tsx`,
  `TvFamiliePartyStart.tsx`, Wettmeister): Podium-Finale mit Figuren, die
  nacheinander sichtbar die Bühne betreten (560 ms, Versatz 120 ms), plus
  Begleitfigur am TV und am Handy; Rundenwechsel über dieselben Juice-Zeiten
  (460 ms Auftritt).
- **Activity**: nur im Plan (siehe Activity-Erweiterung oben); die
  Activity-Dateien gehören einem anderen Chat und bleiben unangetastet.
- Registrierung in `lib/game/figuren.ts`: `SPIEL_FIGUREN` für alle fünf Spiele,
  `BUEHNEN_PLAETZE` mit je einem Platz für jede der sechs Figuren.
- Jedes Spiel behält seine Verträge und bestehenden Prüfungen; der
  `spiele-veredelung-check` prüft zusätzlich je Spiel die Begleitfigur am TV,
  reduzierte Bewegung und die Leistung.

### Phase 4 – 3D-Ausbau und Feinschliff (umgesetzt in diesem Chat)

- **3D-Rückfall sauber:** Die neuen Figuren sind reines SVG/CSS und brauchen
  kein WebGL. `Figur` zeichnet in jedem Zustand dieselbe Silhouette mit
  denselben fünf Zuständen (`IDLE`, `AKTIV_BEREIT`, `AKTION`, `SIEG_FREUDE`,
  `TREFFER_PECH`) – auch ohne WebGL, mit deaktiviertem JavaScript-freiem
  WebGL-Kontext und bei reduzierter Bewegung. Das FamilieParty-Podium behält
  seinen bestehenden 2D-Rückfall (`AvatarPortrait`) und bekommt die
  SVG-Figuren dazu. Eigene 3D-Modelle (Blender/glTF) bleiben als späterer
  Ausbau offen; es gab keinen Bildgenerator, daher eigene SVG/CSS-Bühnenbilder.
- **`prefers-reduced-motion`:** Alle neuen Animationen (Begleitfigur, Kegel,
  Tisch, Chips, Walze, Ticken, Zylinder, Auftritt, Hitstop-Shake, Podiums-
  Figuren) stehen unter `no-preference`; der `reduce`-Block setzt sie aus,
  Funken und Walze werden ausgeblendet.
- **Keyarts:** sechs eigene SVG-Bühnenbilder in `public/art/spiele-buehnen/`
  (`familieparty.svg`, `activity.svg`, `kopfgeld.svg`, `nullstunde.svg`,
  `schwarzmarkt.svg`, `salon.svg`) plus `zahlwalze.svg`, nur Palette
  (Obsidian, Messing, warmes Licht, Sekundärgrau), keine Personen, kein Text,
  kein Neon. Sie liegen als Bühnenbild unter der Begleitfigur und im Salon.
- **Messung der Idle-Animationen** im Playwright-Lauf
  (`scripts/spiele-veredelung-check.mjs`, Block 9, 3,0 s je Ansicht,
  `tmp/spiele-leistung.json`):

| Ansicht | Größe | fps | Längster Frame-Abstand | Lange Aufgaben (> 50 ms) | Längste Aufgabe | Laufende Animationen |
| --- | --- | --- | --- | --- | --- | --- |
| `/tv/spiele` (Salon) | 1280×720 | 53 | 150,1 ms | 2 | 155,0 ms | 21 |
| `/tv/spiele` (Salon) | 1920×1080 | 59,2 | 50,0 ms | 0 | 0,0 ms | 21 |
| `/bereich/spiele` (Handy) | 390×844 | 47,6 | 150,0 ms | 1 | 71,0 ms | 15 |

Die Zahlen sind Rohwerte aus einem Chromium-Lauf in der Prüf-VM (Headless,
Software-Rendering), kein Labor-Mittelwert. Sie gelten für diese Umgebung und
schwanken von Lauf zu Lauf (frühere Läufe: 55,9 / 59,1 / 53,6 fps, längste
Aufgabe 0 ms; weitere Läufe erreichten 108 ms bzw. 155 ms auf 1280×720).
- Screenshots bei 1280×720, 1920×1080 und 390×844, Sichtprüfung (Phase 2);
  Phase 3: 1280×720 und 1920×1080 je Spiel, Sichtprüfung der Begleitfigur.

---

## 7. Asset-Liste

| Nr. | Asset | Datei / Ort | Format | Qualitätskriterium |
| --- | --- | --- | --- | --- |
| 1 | Sechs Figuren als fertige Kunst | `public/art/salon/figur-<id>.webp`, gerendert in `components/game/juice/Figur.tsx` | WebP 3:4 (880×1184), Qualität 85, 56–77 KB | Sammelfigur auf Holzpodest, dunkler Grund, Messing/Warm-Palette, bei 64 px (Handy) und 78–120 px (TV) scharf |
| 2 | Sechs Siegel | `components/game/juice/Siegel.tsx` (SVG inline) | SVG | Rad, Flamme, Waage, Mond, Schlüssel, Feder; einfarbig, 24–96 px lesbar |
| 3 | Messing-Schild / Plakette | `components/game/juice/juice.css` (`JuiceSchild`) | CSS | Kante 2 px, Fase, Niete, Fokusring 3 px/2 px, Kontrast ≥ 4,5:1 |
| 4 | Partikel (Funken, Goldstaub, Staub) | `components/game/juice/Funken.tsx` | CSS/DOM | ≤ 24 Teilchen, einmalig, 60 fps, reduziert aus |
| 5 | Salon-Bühne | `components/tv/tv-spiele-start.css` + SVG `components/tv/SalonBuehne.tsx` | CSS/SVG | Holz, Stein, Messingbogen, Vorhang, warmes Punktlicht, Tiefe ohne Unschärfe-Dauerzustand |
| 6 | Übergangs-Siegel und Figur | `components/tv/TvSpielUebergang.tsx` | SVG/CSS | Figur+Siegel zum Zielspiel, Dauer 300–500 ms, reduziert ohne Bewegung |
| 7 | Klänge (6 neue Signale) | `lib/game/klang.ts`, `lib/audio/toene.ts` | Web Audio | ≤ 400 ms, Gain ≤ 0,055, CC0, in `AUDIO_CREDITS.md` |
| 8 | Prozedurale 3D-Materialien (später) | `lib/haus3d` / `components/haus3d` | Three.js | Holz, Messing, Stein, Samt; Punktlicht warm; 2D-Rückfall vorhanden |
| 9 | Keyart-Prompts je Bühne (später, Generator) | `public/art/keyart/start/spiele/*` | JPG 1392×752 | „dunkles Holz, Messing, warmes Punktlicht, keine Personen, kein Text, kein Neon, kein Blau“ |
| 10 | Sieg-Moment | `components/game/juice/SiegMoment.tsx` (in SalonSieg) | CSS/DOM | Figur `SIEG_FREUDE`, Goldstaub, ≤ 1,5 s, abbrechbar, reduziert 200 ms |
| 11 | Begleitfigur je Spiel | `components/game/juice/SpielBuehne.tsx` + `juice.css` | WebP-Figur, feste Reserve | eigene Ecke: TV 88-px-Randspalte rechts, Handy neben der Verbunden-Leiste bzw. eigene Zeile im Pad; ohne Text/Knöpfe, `pointer-events: none`, 5 Zustände, reduziert aus |
| 12 | Bühnenbilder der fünf Spiele + Salon | `public/art/spiele-buehnen/*.svg` (6 + `zahlwalze.svg`) | SVG | 1600×900, nur Palette, keine Personen, kein Text, kein Neon, eigenes Werk (CC0 1.0) |
| 13 | Podiums-Figuren FamilieParty | `FamiliePartyTv.tsx` + `app/familieparty.css` | SVG/CSS | drei Salon-Figuren betreten die Bühne (560 ms, Versatz 120 ms), reduziert Standbild |

---

## Activity

**Anti-Schummel-Jury (serverseitig).** Der aktive Darsteller drückt am Handy
„Erraten“, oder der Timer erreicht 0:00. Der Timer stoppt in genau diesem
Moment serverseitig (`turnEndsAt = Stoppzeit`). Der TV zeigt den Begriff groß in
`#f2efe9` mit Messing-Rahmen `#c9a227`; alle anderen Handys bekommen zwei große
Ziele (≥ 56 px): „Stimmt (OK)“ und „Verstoß / Falsch“. Im Team-Modus stimmt nur
das gegnerische Team ab, nicht der Darsteller und nicht sein Team. Entscheidung:
strikte Mehrheit der abgegebenen Stimmen; Gleichstand und fehlende Mehrheit
(etwa eine einzige Gegenstimme) ergeben OK; sind Stimmberechtigte da, löst nach
6 s Timeout die Auswertung mit OK auf. Doppelte Stimme pro Person und Begriff
zählt einmal, nach Ablauf ist keine Änderung möglich. OK gibt Punkt und
Feld-Fortschritt wie bisher, Verstoß nicht. Am TV während der Wahl nur
verdeckte, neutrale Abstimmungspunkte (wer hat abgegeben), keine Tendenz, keine
Farbe pro Stimme.

**Scan-Kopplung (Handy ↔ TV).** Der QR-Code am TV enthält genau
`/verbinden?code=CODE`. Ein Handy, das den QR scannt (Kamera-App oder Link),
gilt ab dem Moment als verbunden: Der Code hat Vorrang vor einem alten
TV-Geräte-Cookie, und ein Scan verbindet ohne Namensschritt sofort als „Gast“
(bzw. mit gemerktem Namen). „TV verbinden“ erscheint nur ohne Kopplung. Bei
„Neue Partie“ werden die Bindungen der vorigen Activity-Lobby desselben TVs
(aktiv oder vor ≤ 10 min durch „Lobby schließen“ beendet) auf die neue Lobby
übertragen; das Handy folgt über `/api/connect/resume` automatisch in
`/activity/NEUER-CODE`, statt im Verbinden-Fenster zu landen.

**Testrunde (eine Person).** In der Lobby startet der TV die „Testrunde“
(`data-act-lobby-test`, nur bei ≤ 1 Person). Die Gegenrolle übernimmt die
„Test-Person“ (`test:gegner`) automatisch; ohne Handy kommt „Test“
(`test:spieler`) als einzige Person dazu. Ziel 3 Punkte, 10 s Zugzeit, 2 Runden.
Ablauf wie in der normalen Partie: Begriff, Erraten, Timer, Jury (die
Test-Person stimmt nach 1,5 s mit OK; bei ihrer eigenen Darstellung stimmt die
eine Person am Handy oder TV mit „Stimmt (OK)“/„Verstoß / Falsch“ ab),
Enthüllung, Punkte, Rundenende, Sieg. Bedienbar per Fernbedienung (Pfeile +
OK/Enter) und am Handy; „Ende“ ist ausgeblendet, nach dem Sieg führt „Zurück
zur Lobby“ in eine aufgeräumte Lobby (Test-Personen entfernt, Punkte 0,
Testmodus aus, Ziel 15, Zugzeit 60 s). Normale Partien bleiben unberührt
(`testmodus` bleibt `false`, kein Test-Feld in der Lobby).

**Figuren-Choreografie (Brett-TV).** OK: Hitstop 280 ms, Messing-Lichtkegel,
warmer Akkord, Antizipation 200 ms in die Knie, dann Feld für Feld 360 ms mit
leichtem Sprungbogen, Messing-Staubring und dumpfem Landeklick, weiches
Kamera-Gleiten; Zielfeld mit kurzem Nachfedern, Drehung zur Kamera und kurzer
Sieges-Pose, bei Restzeit ≤ 5 s zusätzlich goldener Funkenregen. Verstoß:
abgedunkeltes Licht, dumpfer Bass-Impuls, Zurückzucken und Kopfschütteln, kein
Fortschritt. `prefers-reduced-motion` reduziert Sprünge und Partikel, Fokus- und
Farbsignale bleiben.

**Bühne und Bedienung.** Endspurt: steht mindestens eine Figur im letzten
Viertel des Bretts (ab Feld 24), dimmt das Umgebungslicht minimal ab und die
Zielfelder leuchten wärmer in `#c9a227`. Der TV bleibt ruhig mit ein bis zwei
Fokuspunkten, kein Scrollen. Das Handy ist ein-Daumen-bedienbar; Haptik bei
10 s, 5 s und 0 s.

---

## 8. Quellen (kurz)

Partyspiele bündeln ihre Spiele in einem gemeinsamen Bühnenraum mit eigenständigen Figuren (Jackbox-Picker, „die Mutter, die die fünf Jungen füttert“, https://www.jackboxgames.com/blog/behind-the-scenes-of-pp10-art). Der Einstieg ist ein Knopf, Erklärungstext weicht Figuren und kurzen Clips (Fall-Guys-Hub-Redesign, https://www.andrew-connell.com/cs-fall-guys; ND Cube zu Mario Party 10, https://www.nintendolife.com/news/2015/03/interview_nintendo_and_nd_cube_on_bowser_amiibo_and_the_pure_luck_of_the_dice_in_mario_party_10). Wii Party zeigt zur Auswahl Dauer und Empfehlung (https://kentworld-blog.com/archives/21150802.html) und nutzt Figuren als sofort lesbare Identität (Iwata Asks Wii Party, https://www.nintendo.com/en-gb/Iwata-Asks/Iwata-Asks-Wii-Party/Iwata-Asks-Wii-Party/4-Making-It-Worthy-of-the-Wii-Series/4-Making-It-Worthy-of-the-Wii-Series-224505.html). Super Mario Party bestätigt die Charakterwahl in einem zweiten Schritt (https://hyper-polaris.tistory.com/entry/닌텐도-슈퍼-마리오-파티에서-배운-기획). r/MARIOPARTY kritisiert unlogische Roster-Reihenfolge (https://www.reddit.com/r/MARIOPARTY/comments/1h5sqgx/jamborees_character_select_screen_is_terribly/) und das Tempo, mit Wunsch nach überspringbaren Animationen (https://www.reddit.com/r/MARIOPARTY/comments/1hrf2ss/our_jamboree_survey_results_are_in/, https://www.reddit.com/r/MARIOPARTY/comments/1g8d1tv/overall_opinions_of_jamboree_so_far/). Fall Guys Mobile machte Belohnungen mit Tap-to-skip und „Play again“ schneller (https://lidiachia.com/fall-guys-mobile). Lokale Mehrspieler-Menüs scheitern an zu vielen Plätzen und Scrollen (https://ux.stackexchange.com/questions/107977/local-multiplayer-game-menu-design-up-to-16-people/108028, https://forums.ultra-combo.com/t/character-select-screen-idea/14408).

Abgeleitet für HausBoard: feste Reihenfolge ohne Scrollen, je Platz eine
Figur als Identität, kurze (≤ 500 ms) und abbrechbare Übergänge, ruhige
Dauer-Idle-Bewegung, seltene kurze Sieg-Folge, satte Materialien statt Neon.
