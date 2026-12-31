# HausBoard: Spielerisches Design

Stand: 30. Dezember 2026. Verbindliche Ergänzung zu `docs/design-bibel.md` für
alles, was ein Spiel oder ein Spiel-Moment ist: TV-Start, Dia-Show, Aufgaben,
Taler, Belohnungen, Lobbys, Spiele, Siegerehrung, Handy.

Grundsatz: **Ruhe bleibt die Basis, Feier ist die Ausnahme.** Farben, Schrift,
Fokus, Kontrast und Sicherheitsränder gelten unverändert aus der Design-Bibel.
Bei Bewegung und Ton ersetzt diese Datei die enge Grenze „höchstens 400 ms“ für
Feierfolgen: Einzelbausteine bleiben kurz, Folgen werden aus Bausteinen mit
Pausen gebaut, sind überspringbar und selten. Alltag bleibt leise.

Geprüfter Repo-Stand: `origin/freebuff/stand-2026-12-22` (`components/`,
`app/`, `app/design/tokens.css`, `lib/audio/toene.ts`, `docs/design-bibel.md`).

---

## 1. Kurzurteil

**Was HausBoard jetzt noch zu einer Website macht**

- Der TV-Start ist ein ruhiges Menü: Keyart, Titel, Kartenreihe. Er reagiert
  auf Fokus, aber er erwartet den Gast nicht.
- Ergebnisse erscheinen als Standbild. Der Sieger ist Text plus Figur, kein
  Moment. Die vorhandene Bühne (`act-podest-*`) und das Moment-Overlay bauen
  Spannung nicht auf, sie zeigen nur das Ende.
- Zahlen wechseln, aber sie fließen nicht: Taler, Punkte und Fortschritt sind
  Werte, keine Bewegung.
- Die Figuren (`FpFigur`, `AvatarFigure`, 3D-Haus, `WeltFigures`) stehen und
  schauen. Sie nicken nicht, springen nicht, jubeln nicht.
- Die Lobby listet Namen. Beitritt ist ein Datenwechsel, kein Willkommen.
- Ton ist ein einzelnes Signal, kein Ereignis: 13 Töne, höchstens 400 ms, Gain
  höchstens 0,055. Gut. Aber es gibt keine Steigerung vor dem Ergebnis und
  keinen Ausklang danach.
- Alltag und Spiel sehen gleich aus. Eine erledigte Aufgabe fühlt sich fast an
  wie ein Klick im Einstellungsmenü.

**Was es zum Spiel macht**

1. **Ein Moment hat drei Teile:** Vorbereitung (Anticipation), Ergebnis
   (Payoff), Ausklang (Settle). Ohne Vorbereitung ist ein Sieg nur eine
   Meldung.
2. **Die Figur antwortet zuerst.** Nicht die Zahl, nicht der Text. Der Mensch
   liest Haltung, bevor er liest.
3. **Bewegung hat Ursache und Richtung.** Taler kommen aus der Aufgabe und
   gehen zum Zähler. Die Kamera im 3D-Haus geht zu dem Zimmer, nicht überall
   hin.
4. **Klang markiert seltene Momente** und schweigt im Alltag. Ein Ton pro
   Ereignis, nie Dauerberieselung.
5. **Rituale sind wiederholbar.** Rad, Lobby, Aufgabe, Sieg haben immer denselben
   Ablauf. Das macht sie schnell lesbar und schafft Vorfreude.
6. **Die Runde endet stark.** Peak-End: Der stärkste Moment und das Ende bleiben
   im Gedächtnis. Das Ende wird inszeniert, die Mitte bleibt ruhig.

Was das nicht wird: laute Konfetti-Maschine, blinkende Karussells, Glücksspiel.
Siehe Abschnitt 6.

---

## 2. Zehn Prinzipien

| # | Prinzip | Quelle |
| --- | --- | --- |
| 1 | **Bühne vor Botschaft:** Jeder wichtige Moment hat Vorbereitung, Ergebnis und Ausklang. | Schell, *The Art of Game Design*, Kap. 16 (Interessenkurve, Finale); Thomas & Johnston, *The Illusion of Life* (Anticipation, Follow-through) |
| 2 | **Antwort in 100 ms:** Nach jeder Eingabe beginnt die sichtbare Reaktion innerhalb von 0,1 s; Bewegung darf nie auf den Nutzer warten. | NN/g, *Animation for Attention and Comprehension* |
| 3 | **Rein mit ease-out, raus mit ease-in:** Dinge kommen schnell und landen weich, sie verlassen beschleunigend und kürzer. | NN/g, *Executing UX Animations*; web.dev, *Choosing the right easing* |
| 4 | **Häufigkeit regiert die Lautstärke:** Je öfter ein Baustein vorkommt, desto kürzer, kleiner und leiser wird er. | NN/g, *Executing UX Animations* („the more frequent the animation, the more subtle and shorter“) |
| 5 | **Das Ende ist der Höhepunkt:** Sieg, gerettete Serie und Wochen-Champion bekommen die größte Bühne, der Alltag keine. | NN/g, *Peak–End Rule*; Kahneman et al. (Peak-End) |
| 6 | **Die Figur zeigt das Gefühl, der Text bestätigt es:** Haltung, Sprung, Nicken, Schulterzucken tragen zuerst, die Zeile danach. | Lasseter 1987 (Anticipation, Exaggeration, Appeal); Mediatonic über Fall Guys („Falling over is basically their superpower“) |
| 7 | **Sichtbarer Fortschritt zieht:** Was fast fertig ist, bleibt im Kopf; der Fortschritt steht als Zahl und als Spur da, nie als bloßer Balken. | NN/g, *Zeigarnik Effect in UX*; Duolingo Blog zu Serien |
| 8 | **Gemeinsam im selben Raum:** Der TV ist die Bühne für alle, das Handy ist die private Hand; Autonomie, Kompetenz und Zugehörigkeit treiben die Freude. | Ryan, Rigby & Przybylski 2006 (Selbstbestimmungstheorie); Jackbox, *How to Play* und CEO Mike Bilder („same room, big screen, phones out“) |
| 9 | **Überraschung ja, Druck nein:** Zufall darf Farbe geben, darf aber nie mit Verlust drohen oder Kaufanreize schmücken. | CHI 2022, *The Reward for Luck*; Duolingo Blog (Verlustaversion als Serie); Brignull / NN/g, *Deceptive Patterns* |
| 10 | **Zu viel Juice schadet messbar:** Die ruhige dunkle Marke mit Messing ist eine Qualitätsentscheidung, nicht ein Mangel an Ideen. | *The effects of juiciness in an action RPG* (N = 3.018: „Extreme“ schlechter als „Medium/High“); AVI 2024, *Encouraging Disengagement* |

Leitsatz für jede neue Szene: **Ein Baustein, ein Grund, eine Figur.**
Wer mehr will, baut eine Folge (Abschnitt 4), keine größere Animation.

---

## 3. Bausteine der Freude

Kurven (Tokens, in `app/design/tokens.css` ergänzen):

| Kurve | Bezier | Charakter |
| --- | --- | --- |
| Ankunft (`--ds-ease-out`) | `cubic-bezier(0.22, 1, 0.36, 1)` | schnell starten, weich landen |
| Antritt (`--ds-ease-standard`) | `cubic-bezier(0.4, 0, 0.2, 1)` | ruhig hin und zurück |
| Auslauf (`--ds-ease-settle`) | `cubic-bezier(0.16, 1, 0.3, 1)` | langes, ruhiges Ausrollen (Rad, Podest) |
| Ausklang (`--ds-ease-exit`) | `cubic-bezier(0.4, 0, 1, 1)` | beschleunigt hinaus, nur für Exit |

Kein Federn, kein Überschwingen, kein Wackeln. Ein „Pop“ ist `scale 0.96 → 1.00`,
nicht `1.10 → 1.00`. Alle Dauer- und Kurvenangaben ohne Quelle sind **Schätzung**
aus dem vorhandenen Token-Satz (120/240/380/500 ms) und müssen am TV gemessen
werden.

| Name | Auslöser | Was passiert | Dauer (ms) | Kurve | Wo |
| --- | --- | --- | --- | --- | --- |
| Fokus-Antwort | Richtungstaste | Karte hebt 2 %, Rahmen Messing, Titel halbfett | 120 | Ankunft | TV überall |
| Druck | OK / Tippen | Fläche sinkt auf 0,98 und zurück | 90 + 90 | Antritt | TV, Handy |
| Stempel | Aufgabe erledigt | Haken zeichnet sich, Karte bekommt Messingkante, ein Lichtpunkt löst sich | 240 | Ankunft | Aufgabenliste, TV-Haus |
| Taler-Flug | Taler verdient | 3 bis 5 Messing-Punkte wandern vom Ereignis zum Zähler | 260–320 | Ankunft, versetzt 40 ms | Handy, TV-Zähler |
| Zahlen-Hochlauf | Wert ändert sich | Zahl zählt in 500 ms auf den Endwert, tabellarische Ziffern | 500 | linear | Taler, Punkte, Wochenstand |
| Siegel | Moment abgeschlossen | Ring zeichnet sich um das Symbol, Halo verblasst | 380 + 500 | Ankunft, dann linear | MomentOverlay, Handy |
| Nicken | Bestätigung | Figur neigt Kopf 4°, Schultern heben 2 % | 240 + 240 | Antritt | alle Figuren |
| Hüpfer | eigene gute Tat | Figur beugt sich 60 ms, springt 8 % hoch, landet | 320 | Antritt | Handy, TV-Figurenreihe |
| Jubel | Sieg, Serie, Champion | beide Arme hoch, zwei kleine Sprünge, Stillstand | 900 (Vorlauf 90) | Antritt | Siegerehrung, Haus |
| Beifall-Welle | Gruppe feiert | Figurenreihe hebt nacheinander, Versatz 80 ms | 80 × n + 320 | Ankunft | TV-Lobby, Siegerehrung |
| Lichtschwenk | Zimmer wird aktiv | Zimmerlicht hellt 20 % auf, andere sinken 10 % | 380 + 380 | Antritt | 3D-Haus |
| Spannungs-Schleier | Ergebnis steht bevor | Rahmen dunkelt 40 %, Inhalt rückt 4 px zurück, ein Tick | 240 | Antritt | TV vor jedem Ergebnis |
| Countdown-Tick | letzte 3 Schritte | Zahl wechselt, 1 Frame Pause (Hit-Stop 60 ms) | 60 × 3 | Antritt | Spielstart, Rad-Stopp |
| Rad-Auslauf | Rad-Signal | Rad dreht aus, Ticken pro Feld, letzter Halt mit 200 ms Nachzittern des Zeigers (nur Zeiger, 2°) | 2600–3400 | Auslauf | Activity-Rad |
| Messing-Funke | Höhepunkt | 8 bis 16 kurze Striche fliegen 24–48 px und verglühen | 600–800 | Auslauf | Siegerehrung, Champion, Serie (max. 1× pro Moment) |
| Karte umdrehen | Karte aufgedeckt | Karte dreht um die Hochachse, Vorderseite kommt 60 ms später | 420 | Ankunft | Spiele, Dia-Show |
| Aufstieg | Sieger steht fest | Figur wächst 6 %, rückt 16 px vor, Podestlicht kommt von unten | 900 | Auslauf | Siegerehrung |
| Ausblenden | Fläche verlässt | Inhalt sinkt 8 px, Transparenz auf 0 | 200 | Ausklang | alle Exits |
| Stillstand | nach jeder Feier | 400 ms nichts, dann erst Fokus-Setzen | 400 | – | alle Feierfolgen |

Neue Töne (eigene Web-Audio-Signale, Sinus/Dreieck, ≤ 400 ms, Gain ≤ 0,055,
Eintrag in `AUDIO_CREDITS.md`, erst nach echter Geste): `taler`, `rad-tick`,
`rad-halt`, `serie`, `champion`. Vorhandene Töne aus `lib/audio/toene.ts`
werden wiederverwendet: `aufgabe`, `kiste`, `aufdecken`, `richtig`, `falsch`,
`ticken`, `rundeStart`, `rundeEnde`, `spielerwechsel`, `sieg`, `intro`, `fehler`.

---

## 4. Feste Abläufe

Regeln für alle Folgen:

- **Ort des Tons:** Ton kommt vom Handy (nah an den Menschen). Der TV spielt
  keinen Ton im Spiel, außer `intro` nach Geste beim Start.
- **Überspringen:** OK oder Zurück beendet jede Folge sofort und setzt den Fokus
  auf die nächste Hauptaktion. Vor Ablauf von 1,2 s nur Zurück.
- **Wiederholung:** Jede Folge ist so gebaut, dass sie beim zweiten Mal in
  derselben Sitzung 30 % kürzer läuft (Schätzung; siehe Prinzip 4).
- **Reduzierte Bewegung:** Folge wird auf ihren Endzustand plus ein 200-ms-
  Einblenden zusammengezogen. Ton bleibt, Schalter „Töne“ gilt weiter.
- **Fokus:** Während der Folge ist der Fokus auf dem TV sichtbar geparkt, nie
  unsichtbar, nie auf leerem Bereich.

### (a) Begrüßung (TV-Start, höchstens 1× pro Tag und Sitzung)

| Zeit | TV | Handy | Ton (Handy) | Figur |
| --- | --- | --- | --- | --- |
| 0,0–0,4 s | Keyart des Tages blendet auf, Wortzeichen bleibt ruhig | nichts | keiner (TV `intro` nur nach Geste) | Familienfiguren stehen vor dem Haus |
| 0,4–1,0 s | Unter dem Titel erscheint die Zeile „Willkommen zurück, <Name>“ | Screen bleibt gesperrt/ungestört | keiner | Figuren nicken nacheinander, Versatz 80 ms |
| 1,0–1,6 s | Fokusrahmen setzt sich auf die Tageskarte | – | keiner | eine Figur tritt 4 px in Richtung Karte |
| 1,6–2,0 s | eingeladen: offene Aufgabe, Karte, Lobby-Knopf | – | – | ruhig |
| > 2,0 s | volle Bedienung, kein Dauerlicht | – | – | ruhig |

Gesamt ≤ 2,0 s. Keine Blockade: jede Taste bricht in den Alltag ab.

### (b) Aufgabe erledigt

| Zeit | TV | Handy | Ton (Handy) | Figur |
| --- | --- | --- | --- | --- |
| 0,0–0,09 s | – | Karte sinkt 0,98 | keiner | – |
| 0,09–0,33 s | Hauslicht im zugehörigen Zimmer hellt auf | Stempel zeichnet sich, Karte bekommt Messingkante | `aufgabe` (vorhanden) | Figur im Zimmer dreht sich zur Tür, Nicken |
| 0,33–0,63 s | Zähler im TV-Haus aktualisiert sich | Taler-Flug zum Zähler, 3 Punkte | `taler` (leise, 0,035) | – |
| 0,63–1,13 s | – | Zahlen-Hochlauf 500 ms, darunter „+1 Taler“ | keiner | kleiner Hüpfer (320 ms) |
| 1,13–1,53 s | Zustand ruhig | Fokus auf nächster Aufgabe, 400 ms Stillstand | – | ruhig |

Gesamt ≤ 1,5 s. Bei 5 Aufgaben hintereinander: Flug und Hochlauf entfallen,
nur Stempel und leiser Tick.

### (c) Taler-Belohnung (Auszahlung, Shop-Kauf, Wochenabrechnung)

| Zeit | TV | Handy | Ton (Handy) | Figur |
| --- | --- | --- | --- | --- |
| 0,0–0,24 s | MomentOverlay dunkelt auf (Spannungs-Schleier) | Panel fährt ein, Symbol in der Mitte | `kiste` | – |
| 0,24–0,74 s | – | Siegel zeichnet sich, Halo | `taler` | Figur reibt Hände 1× (optional, nur bei Kauf) |
| 0,74–1,24 s | TV zeigt denselben Betrag, 500 ms Hochlauf | Zahl läuft 500 ms | keiner | Nicken |
| 1,24–1,64 s | Knopf „Weiter“ hat Fokus | Knopf „Weiter“, Fokus sichtbar | keiner | – |

Gesamt ≤ 1,7 s. Kein Kauf-Jubel, kein Funke über einem Kaufpreis (siehe
Abschnitt 6: Feier nie über einer Bezahlung).

### (d) Sieg in einem Spiel (Sieg bei 15, letzte Runde, Einzelspiel)

| Zeit | TV | Handy | Ton (Handy) | Figur |
| --- | --- | --- | --- | --- |
| 0,00–0,24 s | Spannungs-Schleier, Spielfeld dunkelt 40 %, rückt zurück | letzte Eingabe friert ein, Vibration 20 ms | `rundeEnde` | alle Figuren stehen still |
| 0,24–0,90 s | Gewinnerfigur wächst 6 %, 16 px vor | Handy zeigt „Gewonnen“/„Runde vorbei“, kein Ergebnisdetail | `sieg`, letzte Note liegt auf dem Aufstieg | Jubel (900 ms) |
| 0,90–1,80 s | Podestlicht von unten, Name groß (≥ 56 px), „Sieger“ | eigener Punktestand, Sieger des Teams | `taler` (einmal) | Beifall-Welle der anderen, Verlierer klatschen oder zucken mit Schultern |
| 1,80–2,60 s | Punktezeile aller Figuren zählt hoch (je 500 ms, versetzt 80 ms) | dieselbe Liste, kleiner | keiner | ruhig |
| 2,60–3,20 s | optional Messing-Funken (8–16 Striche, 700 ms), danach Stillstand | – | keiner | – |
| 3,20–4,20 s | Knopf „Nochmal“ bekommt Fokus, „Zurück“ in Fußzeile | Knopf „Nochmal“ | – | ruhig |

Gesamt ≤ 4,2 s bis „Nochmal“ fokussiert. Ab 1,2 s mit Zurück abkürzbar.
Bei Team-Partie: Beifall-Welle für beide Teams, das Gewinnerteam zuerst.

### (e) Glücksrad (Activity)

| Zeit | TV | Handy | Ton (Handy) | Figur |
| --- | --- | --- | --- | --- |
| 0,00–0,30 s | Rad wächst 4 %, Zeiger zittert 2°, Spannungs-Schleier | Knopf „Drehen“ sinkt und wird inaktiv | `rad-tick` startet | Figuren treten 4 px näher |
| 0,30–1,90 s | Rad dreht schnell, keine Unschärfe, nur Drehung | „Rad dreht“, kein Zusatz | `rad-tick` pro vorbeiziehendem Feld, Tonhöhe konstant | ruhig, Blick zum Rad |
| 1,90–3,10 s | Auslauf nach Kurve Auslauf, gleichmäßig langsamer | – | Ticken wird leiser, letzte 3 Felder deutlicher | – |
| 3,10–3,30 s | Rad steht, Zeiger zittert 200 ms nach, 60-ms-Hit-Stop | Vibration 30 ms | `rad-halt` | – |
| 3,30–4,10 s | Feld leuchtet Messing, Zahl erscheint (kein Hochlauf unter 3 Feldern) | Ergebnis groß, „Weiter“ | `taler` | Figur springt 8 % hoch (Hüpfer) |
| 4,10–4,50 s | Stillstand, Rad bleibt bis zum nächsten Zug sichtbar | Fokus auf „Weiter“ | – | ruhig |

Gesamt ≤ 4,5 s. Das Rad ist Zufall ohne Einsatz und ohne Option zu kaufen;
Ergebnis ist sofort als Text lesbar (Barrierefreiheit).

### (f) Lobby-Beitritt (Code oder QR)

| Zeit | TV | Handy | Ton (Handy) | Figur |
| --- | --- | --- | --- | --- |
| 0,00–0,24 s | Lobby zeigt Code groß und QR ruhig | Code-Eingabe bestätigt | `spielerwechsel` | leere Plätze als dunkle Figurenumrisse |
| 0,24–0,64 s | Name erscheint in der Liste, Figur tritt aus dem Umriss | „Du bist drin“, eigener Name | keiner | Figur tritt 16 px vor und nickt |
| 0,64–0,84 s | Platz geschlossen, Zähler „3 von 4“ | Figur des Spielers klein, Bereit-Knopf | keiner | – |
| bei jedem weiteren | Versatz 200 ms, Beifall-Welle erst ab 3 Spielern | – | `spielerwechsel` (leiser je Spieler) | nickt |
| alle bereit | Countdown 3 – 2 – 1, je 600 ms, Zahl mit 60-ms-Pause | „Bereit“, dann Großbuchstabe der Runde | `ticken`, dann `rundeStart` | Figuren stehen in Reihe |

Maximal 0,84 s pro Spieler. Kein Namensfeuerwerk; ein neuer Spieler ist ein
Platz, der warm wird.

### (g) Serie gerettet / Serie gehalten

| Zeit | TV | Handy | Ton (Handy) | Figur |
| --- | --- | --- | --- | --- |
| 0,00–0,24 s | Wochenleiste der Familie erscheint, heutiger Punkt dunkel | leeres Feld der Serie pulsiert nicht, ist nur umrandet | keiner | – |
| 0,24–0,64 s | – | letztes Feld füllt sich Messing, Siegel | `serie` | Figur richtet sich auf, Nicken |
| 0,64–1,14 s | – | Zahl „Serie: 7 Tage“ läuft 500 ms, darunter „Diese Woche: 4 von 4“ | keiner | Hüpfer (320 ms) |
| 1,14–1,44 s | TV zeigt denselben Stand in der Wochenleiste | „Weiter“, Fokus | – | ruhig |

Gesamt ≤ 1,5 s. Keine Warnung vor Serienverlust mit Uhrzeit oder Countdown
(Verlustaversion nur als positive Erinnerung: was diese Woche schon steht).

### (h) Wochen-Champion (Sonntagabend oder Abschluss der Woche, 1× pro Woche)

| Zeit | TV | Handy | Ton (Handy) | Figur |
| --- | --- | --- | --- | --- |
| 0,00–0,38 s | Spannungs-Schleier, Hauslicht geht auf die Siegerfarbe (Messing) | Hinweis „Woche abgeschlossen“, `Weiter` | `intro` (leise) | Figuren treten in die Mitte |
| 0,38–0,98 s | drei Plätze, Figuren nehmen nacheinander Aufstellung (Versatz 120 ms) | Platz 1–3 als Liste | `ticken` je Platz | Aufstieg: Champion +16 px, 6 % |
| 0,98–1,88 s | Name des Champions ≥ 64 px, Zeile „Woche vom …“ | Name groß, eigener Wochenwert | `champion` | Jubel (900 ms) |
| 1,88–2,88 s | Wochenzahlen laufen hoch: Taler, Aufgaben, Serie | dieselben Zahlen, kleiner, eigene zuerst | `taler` | Beifall-Welle |
| 2,88–3,58 s | Messing-Funken (8–16, 700 ms), danach Stillstand | – | keiner | ruhig |
| 3,58–4,60 s | Knopf „Neue Woche“ fokussiert | Knopf „Neue Woche“ | – | ruhig |

Gesamt ≤ 4,6 s, 1× pro Woche, mit Zurück abkürzbar. Der Champion bekommt keinen
neuen Kaufvorteil, nur die Bühne und den Eintrag in der Chronik.

---

## 5. Zuordnung auf alle Flächen

Drei Stufen: **Stufe 0 Alltag** (eine Antwort, ≤ 400 ms, kein Ton nötig),
**Stufe 1 Belohnung** (Folge ≤ 1,5 s, ein Ton, Figur reagiert),
**Stufe 2 Höhepunkt** (Folge ≤ 4,6 s, selten, überspringbar, Messing-Funken
möglich).

| Fläche | Stufe | Bausteine | Budget | Was ruhig bleibt |
| --- | --- | --- | --- | --- |
| **TV-Start** | 0, einmal am Tag 1 | (a) Begrüßung, Fokus-Antwort, Keyart-Wechsel 240/320 ms, Lichtschwenk nur im Hintergrund | ≤ 2,0 s Begrüßung | kein Dauerlicht, kein Ton, keine laufende Animation außer der Uhr |
| **Dia-Show** | 0 | Überblendung 300 ms, ruhiger Ken-Burns 1,00 → 1,04 über 8 s (linear, Schätzung), Bildunterschrift steigt 8 px in 240 ms, Zähler „3 / 8“ als Text | Bildstand ≥ 6 s | keine Auto-Weiterschaltung ohne Pause, keine Musik, kein Zoom > 4 % |
| **Aufgabenliste (Handy)** | 0, Serie 1 | (b) Aufgabe erledigt; Zeigarnik: nächste offene Aufgabe leicht hervorgehoben, Zähler „2 von 5 offen“ | ≤ 1,5 s | keine bunten Markierungen, Gelb `#e8c34a` nur bei überfällig |
| **Wochenansicht** | 0 | Wochenleiste mit 7 Feldern, Feld füllt sich in 240 ms, Wochenstand zählt in 500 ms | ≤ 0,6 s | keine Glut, kein Puls auf leeren Tagen |
| **3D-Haus (TV)** | 0, Abend 1 | Lichtschwenk 380 ms, Zimmerlicht +20 %, Figur im Zimmer nickt; bei erledigter Aufgabe Lichtimpuls 240 ms | ≤ 0,8 s je Ereignis | Kamera fährt nur bei echtem Wechsel, nie im Leerlauf |
| **Lobby (TV + Handy)** | 1 | (f) Lobby-Beitritt, Beifall-Welle ab 3 Spielern, Countdown 3 × 600 ms | ≤ 0,84 s je Spieler | Code und QR stehen still, keine Werbung, kein Ton am TV |
| **Jedes Spiel (Rahmen)** | 0 / 2 | Spannungs-Schleier 240 ms vor jedem Ergebnis, Countdown-Tick, richtige/falsche Antwort: Messing-Rahmen plus Symbol `richtig`/`falsch` 240 ms | ≤ 0,4 s | Spielfeld bleibt ruhig, keine Kamerafahrt im Spiel, keine Dauerpartikel |
| **Sieg, „Nochmal“** | 2 | (d) Sieg, Aufstieg, Beifall-Welle, Punkte-Hochlauf, einmal Messing-Funken | ≤ 4,2 s | kein Konfetti, kein Blitz, keine Musikschleife |
| **Handy-Start** | 0, Serie 1 | Tageskarte ruhig, offene Aufgabe oben, Serie als Zeile „4 von 4“; bei Abschluss (g) | ≤ 1,5 s | keine Badges, keine hüpfenden Punkte |
| **Belohnungs-Shop** | 1 | (c) Taler-Belohnung; Ware liegt ruhig im Regal, Preis als Zahl; bei zu wenig Talern nur sachlicher Hinweis | ≤ 1,7 s | kein Kauf-Jubel, kein Funke auf Preis, keine „nur heute“-Hinweise |
| **Siegerehrung / Chronik** | 2 | (d), (h), Siegerfigur bleibt in der Chronik als Standbild mit Messingkante | ≤ 4,6 s | Chronik selbst statisch, sortiert, lesbar |

Takt-Regel für Spiele: Ein 60-s-Spiel hat genau drei laute Momente (Start,
letzte 10 s, Ergebnis). Die 60 s dazwischen tragen Timer-Ring und Tick, sonst
nichts Neues.

---

## 6. Grenzen

**Bewusst nicht gemacht**

1. **Keine blinkenden Effekte.** Kein Flackern, keine Stroboskop-Serien, keine
   Blitze. Maximal drei Helligkeitswechsel pro Sekunde (WCAG 2.3.1), in der
   Praxis einer: das Aufleuchten eines Feldes.
2. **Keine Glücksspiel-Mechanik.** Keine Lootboxen, keine Chance gegen Kauf,
   keine „Fast hätte es geklappt“-Inszenierung (Near-Miss), keine Doppel-
   Ergebnisreste, keine Tokens als Einsatz. Das Rad ist Zufall ohne Einsatz,
   das Ergebnis wird nicht durch Werbeeffekte aufgewertet. Überraschung gibt es
   nur bei der Sache (welche Aufgabe, welches Feld), nicht beim Wert.
3. **Keine Druck-Tricks.** Keine Verlust-Warnung mit Uhrzeit („Serie verfällt
   in 2 h“), keine Fake-Knappheit, keine künstliche Verzögerung, keine
   Bestätigung, die man bereut, kein Feiern über einer Bezahlung. Serie wird
   als Stand gezeigt, nicht als Drohung (vgl. Duolingo/Verlustaversion und
   Brignull/NN-g Deceptive Patterns).
4. **Keine Konfetti-Maschine.** Statt bunter Papierregen: 8 bis 16 kurze
   Messing-Striche, selten, einmal pro Moment. Kein Blau, kein Neon, keine
   Glanzflächen, keine Emojis, keine Witze.
5. **Keine Tests an Menschen ohne Anlass.** Keine A/B-Spielereien mit
   Feierdauer im Alltag; Stufe 0 bleibt stabil, damit sie nicht nervt.

**Barrierefreiheit**

- `prefers-reduced-motion: reduce` (auf TV und Handy): Alle Bausteine der Stufen
  1 und 2 werden auf Endzustand plus 200-ms-Einblendung reduziert. Zahlen
  springen sofort, Figuren bleiben ruhig, Funken entfallen, Rad springt zum
  Ergebnis (mit 300-ms-Überblendung). Der Fortschritt (Timer, Radstand) bleibt
  als Zustand lesbar, nicht als Bewegung.
- Ton ist unabhängig von Bewegung abschaltbar; Schalter „Töne“ wirkt auf alle
  Signale. Kein Ton vor der ersten Geste.
- Die TV-Pause bei Handy-Berührung bleibt erhalten und friert auch Feierfolgen
  ein.
- Farbe trägt nie allein: Ergebnis immer als Text plus Messing/Symbol/Form.
- Alle Folgen sind per OK/Zurück abbrechbar; der Fokus wird nie durch eine
  Animation verschoben oder verdeckt.
- Text in Feierszenen hält die Mindestgrößen: TV ≥ 28 px (Name des Siegers
  ≥ 56 px), Handy ≥ 16 px. Ziele ≥ 56 px TV, ≥ 44 px Handy, auch in der
  Siegerehrung.

**Technik (Fire TV Silk, älteres Chromium)**

- Nur `transform` und `opacity` animieren. Keine Animation von `width`,
  `height`, `top`, `left`, `filter`, `box-shadow` oder `background-position`.
- Kein `:has()`, kein `color-mix()`, kein Subgrid, kein `backdrop-filter`, kein
  `blur` als Dauerzustand.
- Messing-Funken und Taler-Flug als begrenzte DOM-Elemente (≤ 16), keine
  Canvas-Dauerläufe während der Bedienung. Ziel 60 fps, Pflicht ≥ 50 fps Median
  gemäß `AGENTS.md`.

---

## 7. Abnahmekriterien

Messbar, in einem Satz, prüfbar mit Messwerkzeug oder Code-Suche.

1. Jede Eingabe (OK, Zurück, Richtung, Tippen) zeigt ihre sichtbare Reaktion
   innerhalb von 100 ms; gemessen mit Performance-Marks oder Zeitstempel.
2. Jeder Stufe-0-Übergang dauert 120 bis 400 ms; jeder Exit ist kürzer als der
   zugehörige Enter.
3. Jede Stufe-2-Folge ist nach höchstens 1,2 s per Zurück und nach höchstens
   4,6 s bis zur fokussierten Hauptaktion abgeschlossen; keine Folge blockiert
   den Fokus länger.
4. Aufgabe erledigt: vom OK bis zum fertigen Stempel ≤ 700 ms; Taler-Hochlauf
   genau 500 ms; Endwert stimmt mit dem Serverstand überein.
5. Glücksrad: letzter Auslauf ≥ 1,6 s bis Stillstand, gleichmäßige
   Verlangsamung (keine zwei Schritte rückwärts), Radstand als Text lesbar;
   ein Tick pro Feld.
6. Es gibt keine unendliche Animation außer Timer, Rad und Ladeanzeige; alle
   anderen Animationen laufen genau einmal. Prüfung: Suche nach
   `animation: … infinite` in CSS.
7. Bei `prefers-reduced-motion: reduce` laufen null dekorative Animationen
   (Prüfung mit Emulation im Browser); Zahlen stehen sofort auf dem Endwert;
   alle Folgen enden nach höchstens 200 ms Einblendung.
8. Nur `transform` und `opacity` werden animiert: keine Keyframe-Regel ändert
   `width`, `height`, `top`, `left`, `filter`, `box-shadow`, `clip-path`.
9. Kein `:has(`, kein `color-mix(`, kein `subgrid`, kein `backdrop-filter` in
   den Dateien der Spiel-Flächen.
10. fps-Messung am TV mit `requestAnimationFrame`-Zähler während Rad, Sieg und
    Begrüßung: Median ≥ 50 fps bei 1280 × 720 und 1920 × 1080, Ziel 60 fps;
    kein Frame über 50 ms (Schätzung als Zielwert).
11. Keine Laufschrift, kein Laufband, keine Bild-Inhalte über 60 Zeichen Zeile am
    TV / 60 am Handy; Text ≥ 28 px TV und ≥ 16 px Handy (Sieger ≥ 56 px TV).
    Ziele ≥ 56 px TV und ≥ 44 px Handy, gemessen im Siegerbild und in der Lobby.
12. Kontrast ≥ 4,5:1 für jeden Feiertext; `#e8c34a` kommt in Feierflächen nicht
    vor (nur Überfälliges); kein Blau, kein Neon (Farbwert-Prüfung).
13. Kein Helligkeitswechsel mehr als 3× pro Sekunde (WCAG 2.3.1), geprüft an
    der Siegfolge und am Rad.
14. Alle Töne ≤ 400 ms, Gain ≤ 0,055, entstehen per Web Audio, erst nach Geste;
    Schalter „Töne“ stummt alle; die fünf neuen Signale stehen in
    `AUDIO_CREDITS.md`.
15. Jede Fläche aus Abschnitt 5 hat eine beschriebene Folge in Abschnitt 4 oder
    eine Zeile in der Tabelle; keine Fläche erfindet einen eigenen Feierstil.
16. Am TV bei 1280 × 720 und 1920 × 1080 ist in jeder Feierszene kein Text und
    kein Fokusrahmen angeschnitten (Sichtprüfung mit Screenshot).
17. Die TV-Pause bei Handy-Berührung friert laufende Folgen in ≤ 100 ms ein und
    setzt sie danach nicht von selbst fort.

---

## 8. Quellen

**Spiele, Entwickler, Reddit**

- Jackbox Games, „How to Play“ — https://www.jackboxgames.com/how-to-play
- Jackbox Games, „Party Games You Play With Your Phone“ — https://www.jackboxgames.com/page/phone-party-games
- Game Developer, Q&A mit Jackbox-CEO Mike Bilder — https://www.gamedeveloper.com/business/q-a-how-jackbox-ceo-mike-bilder-is-grappling-with-quarantine-driven-success
- Pocket Gamer, Interview mit Allard Laban (Jackbox, Raumcode statt App) — http://www.pocketgamer.com/the-jackbox-party-pack-12/interview-with-allard-laban-cco
- Built In Chicago, „These Design Principles Made Jackbox a Party Game Phenomenon“ — https://www.builtinchicago.org/articles/jackbox-games-design-party-pack
- GDC 2021, Evan Jacover, „The Jackbox Party Pack Unboxed“ — http://gdcvault.com/play/1027202/The-Jackbox-Party-Pack-Unboxed
- r/gamedesign, „These Design Principles Made Jackbox a Party Game Phenomenon“ — https://www.reddit.com/r/gamedesign/comments/hcxst5/these_design_principles_made_jackbox_a_party_game/
- r/gamedesign, „Game Design Breakdown: Party Games“ — https://www.reddit.com/r/gamedesign/comments/qosh8g/game_design_breakdown_party_games
- Brandon the Game Dev, „5 Lessons from Mario Party for Board Game Developers“ — https://brandonthegamedev.com/5-lessons-from-mario-party-for-board-game-developers
- Nintendo, Iwata Asks: Wii Party, „What's a Party?“ — https://www.nintendo.com/en-gb/Iwata-Asks/Iwata-Asks-Wii-Party/Iwata-Asks-Wii-Party/3-What-s-a-Party-/3-What-s-a-Party-224451.html
- Super Mario Wiki, „Bonus Star“ — https://www.mariowiki.com/Bonus_Star
- GameSpot, Mario Party Review — https://www.gamespot.com/reviews/mario-party-review/1900-2544761
- Game Developer, „Q&A: Designing for seasons in bumbling platform royale Fall Guys“ — https://www.gamedeveloper.com/design/q-a-designing-for-seasons-in-bumbling-platform-royale-i-fall-guys-i-
- Polygon, „The silly, chaotic, random design behind Fall Guys' success“ — https://www.polygon.com/2020/8/20/21375212/fall-guys-game-design-randomness-esports-success-sales
- GamesBeat, wie Mediatonic Fall Guys baute („You're there for the falls“) — https://gamesbeat.com/fall-guys-ultimate-knockout-how-mediatonic-crafted-a-cute-battle-royale
- Nintendo, Among Us Entwickler über die Entstehung — https://www.nintendo.com/whatsnew/among-us-dev-recounts-how-the-game-took-flight
- WIRED, „The Science of Why Your Friends Shot You From an Airlock“ — https://www.wired.com/story/among-us-social-deduction-games-psychology
- Game Developer, „Three days with Clash Royale“ — https://www.gamedeveloper.com/design/three-days-with-clash-royale
- Game Developer, „Breaking Down Supercell's Next Hit: Clash Royale“ — https://www.gamedeveloper.com/design/breaking-down-supercell-s-next-hit-clash-royale
- uxdesign.cc, Clash Royale und das Hook-Modell — https://uxdesign.cc/analysis-of-clash-royales-stickiness-using-nir-eyal-s-hook-model-7c766d11a6fa
- Duolingo Blog, „The Duolingo Streak Uses Habit Research“ — https://blog.duolingo.com/how-duolingo-streak-builds-habit
- Duolingo Blog, „Improving the streak“ — https://blog.duolingo.com/improving-the-streak
- Duolingo Blog, „How Streaks keep Duolingo learners committed“ — https://blog.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals
- Duolingo Blog, Streak-Milestone-Design und Animation — https://blog.duolingo.com/streak-milestone-design-animation
- New York Times, „Wordle Is a Love Story“ — https://www.nytimes.com/2022/01/03/technology/wordle-word-game-creator.html
- Game Developer, Josh Wardle über Wordle — https://www.gamedeveloper.com/marketing/josh-wardle-reflects-on-the-the-unconventional-road-to-wordle-s-success
- 60fps.design, Duolingo Lesson-Complete-Interaktion — https://60fps.design/shots/duolingo-lesson-complete-interaction

**Psychologie und UX**

- NN/g, „The Peak–End Rule: How Impressions Become Memories“ — https://www.nngroup.com/articles/peak-end-rule
- NN/g, „How to Use the Zeigarnik Effect in UX“ — https://www.nngroup.com/videos/zeigarnik-effect
- NN/g, „Executing UX Animations: Duration and Easing“ — https://www.nngroup.com/articles/animation-duration
- NN/g, „Animation for Attention and Comprehension“ — https://www.nngroup.com/articles/animation-usability
- NN/g, „The Role of Animation and Motion in UX“ — https://www.nngroup.com/articles/animation-purpose-ux
- NN/g, „Deceptive Patterns in UX“ — https://www.nngroup.com/articles/deceptive-patterns
- web.dev, „Choosing the right easing“ — https://web.dev/articles/choosing-the-right-easing
- Material Design 3, Easing und Duration Tokens — https://m3.material.io/styles/motion/easing-and-duration/tokens-specs
- Ryan, Rigby & Przybylski, „The Motivational Pull of Video Games: A Self-Determination Theory Approach“ (2006) — https://link.springer.com/article/10.1007/s11031-006-9051-8
- Self-Determination Theory, PENS — https://selfdeterminationtheory.org/player-experience-of-needs-satisfaction-pens
- Nir Eyal, „The Hooked Model“ (Trigger, Action, Variable Reward, Investment) — https://www.nirandfar.com/how-to-manufacture-desire
- Lost Garden, „Loops and Arcs“ — https://lostgarden.com/2012/04/30/loops-and-arcs
- Raph Koster, „Why do we like a given game?“ — https://www.raphkoster.com/2013/02/15/why-do-we-like-a-given-game
- ACM CHI 2022, „The Reward for Luck: Random Reward Mechanisms in Video Games“ — https://dl.acm.org/doi/fullHtml/10.1145/3491102.3517642
- Springer, „The Candy Crush Sweet Tooth: Near-misses“ — https://link.springer.com/article/10.1007/s10899-016-9633-7

**Juice, Timing, Animation**

- Jan Willem Nijman (Vlambeer), „The art of screenshake“, INDIGO Classes 2013 — https://www.youtube.com/watch?v=AJdEqssNZ-U
- Martin Jonasson & Petri Purho, „Juice It or Lose It“ (GDC Vault) — https://www.gdcvault.com/play/1016487/Jui
- Game Maker's Toolkit, „Secrets of Game Feel and Juice“ — https://youtube.com/watch?v=216_5nu4aVQ
- Game Developer, Bericht über Vlambeers Screenshake-Vortrag — https://www.gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games
- Lasseter 1987, „Principles of Traditional Animation Applied to 3D Computer Animation“ — http://graphics.cs.cmu.edu/nsp/course/15-464/Fall05/papers/lasseter.pdf
- Squirrel Eiserloh, GDC 2016, „Juicing Your Cameras With Math“ — https://archive.org/stream/GDC2016Eiserloh/GDC2016-Eiserloh_djvu.txt
- Jesse Schell, „The Art of Game Design“ (Lens of the Interest Curve) — https://schellgames.com/art-of-game-design
- Lange / Wissenschaftliches, Loot-Box-Vorlauf (2 s Schütteln als Anticipation) — https://link.springer.com/article/10.1007/s10899-019-09913-5

**Überreizung, Grenzen, Recht**

- S. Deterding u. a., „The effects of juiciness in an action RPG“ (N = 3.018) — https://www.sciencedirect.com/science/article/pii/S1875952118300879
- Hicks et al., CHI PLAY 2019, „Juicy Game Design“ — https://dl.acm.org/doi/fullHtml/10.1145/3311350.3347171
- ACM AVI 2024, „Encouraging Disengagement“ (Juice und Aufmerksamkeit) — https://dl.acm.org/doi/10.1145/3656650.3656694
- Gray et al., CHI 2018, „The Dark (Patterns) Side of UX Design“ — https://dl.acm.org/doi/10.1145/3173574.3174108
- Kansspelautoriteit (NL), „Study into loot boxes“ (2018) — https://kansspelautoriteit.nl/sites/default/files/study_into_loot_boxes_-_a_treasure_or_a_burden_-_eng.pdf
- Belgian Gaming Commission, Untersuchungsbericht Lootboxen (2018) — https://www.gamingcommission.be/sites/default/files/2021-08/onderzoeksrapport-loot-boxen-Engels-publicatie.pdf
- W3C, WCAG 2.3.1 (drei Blitze pro Sekunde) — https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html
- HausBoard, `docs/design-bibel.md` (Farben, Typografie, Fokus, Ton-Grundsatz)
- HausBoard, `AGENTS.md` (Abnahme: fps, Textgrößen, Ziele)
