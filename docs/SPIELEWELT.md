# Spielewelt: Design- und Planungsdokument

Stand: 7. Dezember 2026 · Grundlage: `docs/ASSETS.md`, der laufende Code unter
`app/`, `lib/` und `components/`, sowie die unten verlinkten Quellen.

> **Hinweis zur Vorgabe:** Ein `docs/WELTKLASSE.md` existiert in diesem Repo
> nicht – weder im Arbeitsbaum noch in der Git-Historie (`git log --all --
> docs/WELTKLASSE.md` ist leer, `git ls-files | grep -i weltklasse` auch).
> Aufgebaut wird deshalb auf `docs/ASSETS.md` und auf dem, was der Code heute
> wirklich kann. Nichts hier ist kopiert.

Dieses Dokument plant eine eigene Spielewelt für HausBoard: einen Bereich, der
nichts mit Putzplan, Punkten und Haushalt zu tun hat, am Esstisch mit Handy und
TV funktioniert und den Anspruch „Mario Party / Activity für die Familie“ ernst
nimmt. Es beschreibt Design, Technik, Inhalte und Etappen – **keine Umsetzung**.

---

## 1. Leitidee in drei Sätzen

Die Spielewelt ist eine Bühne im Wohnzimmer: Der Fernseher zeigt eine große,
beleuchtete 3D-Welt, jedes Handy ist ein eigener Controller und eine private
Karte, und niemand muss etwas installieren oder ein Konto anlegen. Sie ist
absichtlich laut, schnell und übertrieben – eine eigene Bildsprache aus
Nachtblau, Neon und Scheinwerferlicht, die sich klar vom ruhigen Messing-Gold
des Haushalts absetzt. Gespielt wird in Runden von 10 bis 45 Minuten, in denen
jede Person gewinnen kann, bis die letzte Sekunde läuft.

---

## 2. Eigene Bildsprache

### 2.1 Warum überhaupt eine eigene Sprache?

Der Haushalt ist ein ruhiges Brett: `#0b0d10`, Messing `#c9a227`, gedämpfter
Text, keine Bewegung ohne Grund. Die Spielewelt muss das Gegenteil sein, sonst
fühlt sie sich wie eine weitere Aufgabe an. Der Wechsel soll beim Öffnen sofort
spürbar sein – wie das Licht, das im Kino ausgeht.

### 2.2 Drei Richtungen mit Stärke und Schwäche

**A – „Bühnenlicht“ (Empfehlung).** Dunkle Bühne, violett-schwarzer Grund,
Scheinwerferkegel, Cyan- und Magenta-Kanten, warmes Spotlight auf den Figuren.
Stärke: wirkt sofort wie eine Show, trägt große 3D-Szenen und Namens-Einblendungen,
funktioniert am TV aus drei Metern. Schwäche: braucht gutes Licht-Setup und
Disziplin, sonst wird es ein Neon-Chaos; auf billigen TVs saufen dunkle Flächen ab.

**B – „Papier & Neon“.** Eine gebaute Brettspiel-Diorama-Welt aus mattem Karton,
darüber neongrüne und pinke Markierungen. Stärke: sehr familienfreundlich, wirkt
handgemacht, verzeiht einfache Modelle. Schwäche: weniger „episch“, und die
vielen hellen Flächen blenden am Abend.

**C – „PSX-Retro“.** Pixelige Texturen, niedrige Auflösung, bewusst alt. Stärke:
preiswert und charmant, ein eigenes Minispiel-Niveau. Schwäche: als *ganze*
Spielewelt zu billig für den Anspruch, und der Stilbruch zu den glatten
Figuren aus dem Charakter-Editor wäre groß.

**Empfehlung:** A als Grundsprache, B als Materiallogik (matte Diorama-Flächen
statt Chrom), C höchstens als bewusstes Einzelminispiel (das PSX-Paket liegt
mit 20 Dateien im Bestand, siehe `docs/ASSETS.md`).

### 2.3 Konkrete Werte

| Element | Wert | Begründung |
| --- | --- | --- |
| Bühnenhintergrund | `#0E0A24` (Nachtviolett) | klar weg vom Haushalts-Schwarz `#0b0d10`, lässt Neon leuchten |
| Zweiter Grund | `#1B1140` (Tiefviolett) | Tiefe für Kulissen, ohne schwarz zu wirken |
| Akzent 1 | `#26E0F0` (Cyan) | Spieler 1, „kaltes“ Licht, hoher Kontrast auf Violett |
| Akzent 2 | `#FF3D9A` (Magenta) | Spieler 2, Gegenspiel, gute Unterscheidung zu Cyan auch bei Deuteranopie |
| Akzent 3 | `#C6F24E` (Limette) | Team/Erfolg, dritte Farbe mit eigenem Helligkeitswert |
| Warmlicht | `#FFB347` | Scheinwerfer auf Figuren, ersetzt das Haushalts-Messing |
| Text | `#FFF6E6` | 16,9:1 auf `#0E0A24` (berechnet nach WCAG-Relativluminanz) |
| Gedämpft | `#B9AEDB` | ≥ 7:1 auf `#0E0A24`, auch am TV aus 3 m lesbar |
| Fehler/Warnung | `#FF6B5A` **plus** Symbol | nie nur Farbe (siehe Abschnitt 8) |
| TV-Titel | 64–96 px | TV-Typografie beginnt bei 28 px, Titel 48–80 px (Amazon, Smashing, Alicia) |
| TV-Fließtext | 32–40 px | 28–36 px sind Untergrenze; wir gehen darüber |
| TV-Zeilenabstand | 1,15–1,25 | aus 3 m trennen sich Zeilen sonst nicht |
| Handy-Label | 18–22 px | Einhandbedienung, Daumen erreicht die Mitte |
| Handy-Ziel | 56 × 56 px, mindestens 44 × 44 px | WCAG 2.5.5 (44 px) als Ziel, 2.5.8 (24 px) als harte Untergrenze |
| Fokusring | 3 px `#26E0F0`, Offset 3 px | sichtbar auf allen Hintergründen, nie nur Farbe als Zustand |
| Kamera (TV) | 35–40° FOV, Höhe 1,2–1,6 Einheiten | Bühnenblick, keine Egoperspektive; Figuren bleiben erkennbar |
| Kamerafahrt | 0,8 s `cubic-bezier(0.16,1,0.3,1)` | ruhig genug für Familien, schnell genug für „Show“ |
| Kamera-Shake | 2–4 px, max. 250 ms | Gänsehaut ja, Übelkeit nein |
| Übergang | 180–240 ms | Spielewelt ist schneller als der Haushalt (480 ms) |
| Countdown | 3–2–1, je 700 ms, letzter Schlag 0 ms | feste Choreografie für Ton, Licht, Bild |
| Bildrate Ziel | 60 fps am TV, 30 fps Untergrenze | 60 fps fühlt sich direkt an; 30 fps nur als Rückfall |
| Draw Calls | TV ≤ 300, Handy ≤ 100 (Handy zeigt ohnehin kein 3D) | mobile Budgets: ~100 Draw Calls, Desktop deutlich mehr (R3F, three.js-Tipps) |
| Texturgröße | TV 1024 px, Handy 512 px | 2048 px sind auf Mobilgeräten meist möglich, aber unnötig teuer (web.dev) |
| Postprocessing | nur TV: Bloom + Vignette; Handy: aus | Bloom ist ein Fullscreen-Pass pro Pixel; mobil oft der teuerste Posten |
| Musik | 120–128 BPM, Bass 45–60 Hz | Tanz-/Partytempo, Bass ist am TV körperlich spürbar |
| Stinger | 0,6–1,2 s, −6 dBFS, Ducking −12 dB | kurz, laut, sofort wieder weg |
| Audio-Latenz | Ziel < 25 ms Ausgabe | Web Audio nennt 3–6 ms bis 25–50 ms als brauchbar |

**Warum das nicht wie Haushalt aussieht:** andere Grundfarbe (Violett statt
Schwarz), andere Akzente (Cyan/Magenta/Limette statt Messing), andere
Bewegung (Kamera, Shake, Konfetti statt stiller Flächen), anderes Tempo
(180–240 ms statt 480 ms), andere Typografie (große, fette Show-Titel statt
ruhiger Zeilen) und Ton (Bass, Stinger statt Stille). Der Wechsel ist kein
Theme-Schalter, sondern ein Ortswechsel.

### 2.4 Typografie

Für die Spielewelt wird eine schwere, breite Grotesk gebraucht – TV-Titel in
`font-weight: 800`, enge Laufweite (`-0.02em`), Handy-Labels in `600`. Solange
keine eigene Schrift eingebunden ist, läuft es über die System-Grotesk
(`ui-sans-serif`, `system-ui`), die auf allen Geräten vorhanden ist. Eine
selbst gehostete Variable Font (z. B. Bricolage Grotesque, SIL Open Font
License) ist eine spätere Entscheidung, keine Voraussetzung – sie kostet
Ladezeit und muss auf dem TV aus 3 m trotzdem ruhig wirken.

---

## 3. Technische Architektur

### 3.1 Rollenverteilung

- **TV = Bühne.** Ein Browser im Vollbild (Laptop per HDMI, Apple TV/Android-TV-
  Browser oder ein Mini-PC). Er rendert die 3D-Welt, spielt Musik und zeigt
  öffentliche Informationen: Brett, Punktestand, Countdown, Auflösung.
- **Handy = Controller und Privatkarte.** Ein Browser, keine App, kein Konto.
  Es zeigt nur, was diese Person braucht: 1–3 große Knöpfe, eine geheime Rolle,
  einen Zeichenbereich, eine Schätz-Zahl. Genau diese Trennung ist der Trick,
  der Jackbox groß gemacht hat: Das Handy begrenzt die Eingabe, schafft aber
  Platz für private Information, die nur eine Person sieht
  ([Built In](https://builtin.com/articles/jackbox-games-design-party-pack)).
- **Server = Schiedsrichter.** Er hält den Raumzustand, validiert jede Eingabe
  und entscheidet über Punkte, Reihenfolge und Sieg. Kein Handy und kein TV
  darf Punkte selbst vergeben.

### 3.2 Was heute schon da ist

Der Code hat bereits das passende Skelett: Räume mit vierstelligem Code,
Spieler- und Gastfiguren, ein In-Memory-Raumzustand (`lib/games/runtime.ts`),
Server-Actions für jeden Zug und einen Gastmodus, der sechs Stunden gilt und
nur Spiele öffnet. Der Partymodus (`lib/party/`) und die Kartenspiele nutzen
dieselbe Idee. Für die Spielewelt wird das erweitert, nicht ersetzt.

Heute aktualisieren die Spiele per HTTP-Polling (rund alle 2 s im Partymodus).
Das reicht für ein Brett, nicht für ein Reaktionsduell.

### 3.3 Transport: WebSocket-Relay, nicht WebRTC

**Empfehlung: ein WebSocket-Relay in derselben Next.js-Anwendung** (eigener
kleiner Node-Prozess im selben Container, hinter dem vorhandenen Caddy).

Begründung:

- Alle Spieler sitzen im selben WLAN, der Server steht im Haus. Der Weg ist
  kurz; ein Relay kostet hier wenige Millisekunden.
- WebRTC-Peers sparen theoretisch einen Hop, kosten aber ICE/STUN/TURN,
  NAT-Fälle, mobile Safari-Eigenheiten und einen zweiten Fehlerpfad. Für
  „Familie im Wohnzimmer“ ist das kein guter Tausch.
- WebSocket over TCP ist zuverlässig und geordnet – richtig für Punkte,
  Rollen und alles, was nicht verloren gehen darf. Der Nachteil (Head-of-Line-
  Blocking bei Paketverlust) trifft vor allem schnelle Positionsupdates; die
  lösen wir durch Verwerfen alter Pakete und kleine Puffer, nicht durch einen
  zweiten Transport ([SitePoint](https://www.sitepoint.com/webrtc-data-channels-vs-websockets-for-browser-games)).
- Messungen zeigen: Im Loopback ist WebSocket sogar schneller als WebRTC-Daten-
  kanäle (Median 0,05 ms gegenüber 0,085–0,09 ms), im echten Netz liegen beide
  im Bereich weniger Millisekunden bis einige zehn
  ([Benchmark](https://github.com/yohimik/ws-webrtc-benchmark),
  [brkho](https://blog.brkho.com/2017/03/15/dive-into-client-server-web-games-webrtc)).
  Ein NSDI-Paper von 2025 findet WebSocket unter Paketverlust am schlechtesten,
  WebTransport am besten – das ist der Grund, WebTransport später als Option
  vorzumerken, aber nicht als Startbedingung
  ([Paper](https://aaron.gember-jacobson.com/docs/nsdi2025browser-networking.pdf)).

**Rückfallebene:** Wenn WebSocket blockiert ist (fremdes WLAN, Proxy), fällt der
Raum auf das bestehende Polling (500 ms) zurück und zeigt „Verbindung langsam“
an. Reaktionsduelle sind dann gesperrt, Brett- und Activity-Spiele laufen weiter.

### 3.4 Latenz-Ziel

Gemessen wird vom Fingertipp bis zum sichtbaren Bild am TV:

| Abschnitt | Ziel | Anmerkung |
| --- | --- | --- |
| Touch → WebSocket | 10–30 ms | WLAN im Haus, geschätzt |
| Server-Tick | 0–50 ms | 20 Hz; Eingaben werden sofort verbucht, nicht erst im Tick |
| Broadcast → TV | 10–25 ms | gleiches WLAN, geschätzt |
| TV-Render | ≤ 16 ms | 60 fps |
| **Summe** | **60–120 ms** | Ziel: unter 100 ms im Normalfall |

Für ein Reaktionsduell ist alles unter 100 ms gefühlt „sofort“; 100–200 ms
wirken träge, darüber bricht Wettkampfgefühl
([Latency-Bänder](https://simplified.media/guides/webrtc-multiplayer)).
Forschung nennt für schnelle Spiele sogar 45–60 ms als bessere Zielmarke
([Raaen](https://www.ntnu.no/ojs/index.php/nikt/article/download/5252/4728/20457)).
Deshalb: Duell-Ergebnisse werden **serverseitig** nach Empfangszeit entschieden,
nicht nach der Uhr des Handys.

### 3.5 Verbindungsabbruch

- **Handy weg/gesperrt:** Der Spieler bleibt 30 s im Raum, sein Zug wird
  pausiert. Danach übernimmt für Brettzüge ein „Autopilot“ (würfelt weiter,
  kauft nichts), in Duellen wird die Runde ohne ihn gewertet.
- **TV weg:** Die Runde läuft auf dem Server weiter; beim Neuladen steht sofort
  wieder das aktuelle Bild da. Der TV ist Anzeige, nicht Autorität.
- **Host weg:** Nach 60 s übernimmt die nächste Familie im Raum die
  Spielleitung (Start, Auswahl, Weiter). Gäste können nie Host werden.
- **Server-Neustart:** Laufende Runden sind weg – wie heute bei den Spielen.
  Das ist für einen Abend okay, muss aber vorher klar kommuniziert werden.

### 3.6 Andocken des Gastmodus

Der bestehende Gastmodus passt ohne Umbau: Gäste haben eine Sitzung, keinen
Datensatz, und die Sitzung gilt sechs Stunden. Sie betreten die Spielewelt über
den Raumcode, wählen einen Namen und eine Figur, und alles, was sie tun, bleibt
im Raum. Nichts davon landet in der Datenbank. Familien bekommen zusätzlich
ihre gespeicherte Figur (Seed plus Frisur/Bart/Augenbrauen) und ihre
Punktestatistik; Gäste starten bei null – das ist gewollt und wird im UI
gesagt.

---

## 4. Synchronisation und Fairness

### 4.1 Tick-Rate

| Spieltyp | Tick | Warum |
| --- | --- | --- |
| Reaktionsduell, Blitzrunde | 20 Hz Server-Tick, Ereignisse sofort | 50 ms sind fein genug für Reaktion, grob genug für WLAN |
| Hausrallye, Schleuse (bewegte Figuren) | 20 Hz | Bewegung wirkt flüssig, Zustand bleibt klein |
| Activity, Wer war's, Schätzspiele | ereignisbasiert (kein Tick) | nur Züge und Abstimmungen, keine Simulation |

Snapshots gehen mit 15 Hz an den TV (jeder vierte Tick bleibt aus), Eingaben
sofort. Das Handy schickt höchstens 10 Eingaben pro Sekunde; alles darüber ist
bei unseren Spielen ohnehin kein echter Input.

### 4.2 Eingabe-Puffer

- Jede Eingabe bekommt eine laufende Nummer und einen Client-Zeitstempel.
- Der Server puffert 120 ms und verarbeitet in Reihenfolge. Fehlt eine Nummer,
  wartet er maximal 60 ms, dann überspringt er sie – ein verlorenes „Würfeln“
  darf die Runde nicht blockieren.
- Jitter von 1–2 Frames ist normal und wird pro Spieler gepuffert, nicht
  global ([codersblock](https://codersblock.org/multiplayer-fps/part8)).
- Der TV interpoliert zwischen zwei Snapshots (max. 100 ms Verzögerung) und
  zeigt nie den rohen letzten Stand ruckartig.

### 4.3 Wer hat Autorität?

**Server-Autorität, überall.** Das ist keine Geschmacksfrage: Sobald Punkte,
Rollen oder Siege berechnet werden, darf kein Client entscheiden. Der Server
prüft jede Eingabe gegen den Raumzustand („ist diese Person dran?“, „ist das
Duell noch offen?“, „wurde diese Karte schon gespielt?“) und verwirft
Unmögliches still.

**Host-Autorität nur für den Rahmen:** Spielauswahl, Start, „noch eine Runde“,
Pause. Der Host ist der Daumen am Abend, nicht der Schiedsrichter.

Warum nicht Peer-to-Peer? Weil ein Handy nicht vertrauenswürdig ist, weil
Reconnects sonst Zustände zwischen Geräten aushandeln müssten, und weil der
Server ohnehin die Punkte für die Familie speichert. Das Relay ist die einzige
Stelle, die den Zustand kennt – das macht Fehlersuche am Esstisch erträglich.

### 4.4 Reaktionsduelle fair messen

Das ist der empfindlichste Teil der ganzen Spielewelt.

1. **Uhr angleichen.** Beim Beitritt und danach alle 5 s schickt der Server
   seine Zeit; das Handy rechnet die halbe Round-Trip-Zeit heraus
   (Cristian-Algorithmus). Ziel: ±10 ms.
2. **Start erst, wenn alle bereit sind.** Der Countdown beginnt, wenn jedes
   Handy „bereit“ gemeldet hat – oder nach 3 s für alle, die nicht reagieren.
3. **Signal kommt vom Server.** Das „JETZT“ wird vom Server gesendet, nicht vom
   Handy ausgelöst. Das Handy misst nur die Zeit vom Empfang des Signals bis
   zum Tippen und schickt diese Dauer mit.
4. **Serverseitige Kontrolle.** Der Server vergleicht die gemeldete Dauer mit
   der Zeit, die zwischen Senden und Empfangen vergangen ist. Wer behauptet,
   schneller als physikalisch möglich gewesen zu sein (unter 40 ms), wird auf
   die physikalische Untergrenze gesetzt und bekommt einen Hinweis.
5. **Best of 3, Ausreißer raus.** Duelle gehen über drei Läufe; der Median
   entscheidet. Ein einzelner WLAN-Aussetzer soll nicht das ganze Duell
   kosten.
6. **Gleichstand ist Gleichstand.** Bei weniger als 5 ms Unterschied gibt es
   keinen Sieger, sondern eine Wiederholung. Das ist am Esstisch lustiger als
   ein zufälliger Sieger und fairer als ein willkürlicher Millisekunden-Sieg.

**Grenze der Ehrlichkeit:** Ohne Server-Uhr im Handy lässt sich Manipulation
nicht vollständig ausschließen. Für eine Familie ist das kein Bedrohungsmodell;
für „wer darf als Erster klingeln“ reicht die serverseitige Plausibilitäts-
prüfung völlig.

---

## 5. Die Spiele

Alle Spiele teilen dieselbe Hülle: Raumcode, Figuren, ein TV, Handys als
Controller, Punkte über eine Serie. Jedes Spiel hat einen „Gänsehaut-Moment“
(siehe Abschnitt 6), der bewusst inszeniert wird.

### 5.1 Hausrallye – das Brett durchs echte Haus

**Idee:** Ein Mario-Party-Brett, dessen Felder die echten Räume sind –
Wohnzimmer, Küche, Flur, Bad, Garten – und auf dem die Figuren der Familie
um den „Hausstern“ laufen.

**Steuerung:** 1 Knopf (würfeln), gelegentlich 2 (Item einsetzen/aussetzen).

**Dauer:** 30–45 Minuten · **Spieler:** 2–8 · **Team:** nein.

**Ablauf:** Reihum würfeln, Figur zieht, Feld löst aus (Aufgabe, Überraschung,
Duell, Geschenk). Wer auf dem Sternfeld steht, kauft den Stern für Münzen.
Nach jeder vollen Runde ein Minispiel (aus 5.5 oder 5.8). Nach der letzten
Runde: Bonussterne für „meiste Minigame-Siege“, „meiste gelaufene Felder“,
„bestes Duell“ – das hält das Rennen offen.

**Warum es Spaß macht:** Mario Party funktioniert, weil das Brett langsam ist
und die Minigames schnell sind; die Mischung aus Glück (Würfel) und Können
(Minigame) hält alle im Spiel, und Aufhol-Mechanismen verhindern, dass jemand
hoffnungslos zurückfällt – genau das beschreibt eine Design-Analyse der Reihe
([Brandon the Game Dev](https://brandonthegamedev.com/5-lessons-from-mario-party-for-board-game-developers)).
Offiziell ist das Rezept: würfeln, Münzen sammeln, Sterne kaufen, Minigame nach
jeder Runde ([Nintendo](https://www.nintendo.com/en-gb/Games/Nintendo-Switch-games/Mario-Party-Superstars-1987416.html)).
Bonussterne am Ende sind belegter Bestandteil der Serie
([Common Sense Media](https://www.commonsensemedia.org/game-reviews/mario-party-superstars)).

**Gänsehaut:** Wenn die letzte Runde eingeläutet wird, fährt die Kamera über das
ganze Haus, das Licht geht auf „Abend“, und der Stern leuchtet auf.

### 5.2 Horkheim-Schleuse – das eigene Spiel

**Idee:** Die echte Schleuse Horkheim als Koordinationsspiel: Zwei Teams
bringen Schiffe durch die Kammer, indem sie Tore, Wasserstand und Winde
bedienen – ohne dass die Kammer überläuft.

**Steuerung:** 1 Knopf (halten = Wasser/ Tor), 2 Knöpfe für die zweite Kammer.

**Dauer:** 8–12 Minuten · **Spieler:** 2–8 (zwei Teams oder alle gegen die Uhr).

**Ablauf:** Ein Schiff fährt an, die Kammer muss auf das richtige Niveau
gebracht werden. Jedes Teammitglied bedient einen Teil: Tor, Pumpe, Winde.
Reden ist erlaubt und nötig. Mit jeder Runde kommen Schiffe schneller und die
Kammer enger. Punkte für jede saubere Durchfahrt, Abzug für „Schiff berührt
das Tor“.

**Warum es Spaß macht:** Es ist ein kooperatives „Alle ziehen am selben Seil“-
Spiel mit sofort sichtbarem Ergebnis am TV. Die echten Daten geben dem Ganzen
Gewicht: Die Schleuse Horkheim liegt bei Neckar-Kilometer 117,54, hat zwei
Kammern von 110 m Nutzlänge und 11,90 m Nutzbreite, die durchschnittliche
Fallhöhe beträgt 7,37 m, und das Kraftwerk leistet 4,3 MW
([Wikipedia](https://de.wikipedia.org/wiki/Schleuse_Horkheim)). Die Kammern
sind am Neckar üblicherweise 12 m breit und rund 110 m lang, die Hubhöhen
liegen zwischen 3,60 und 8,39 m
([WSA Neckar](https://www.wsa-neckar.wsv.de/Webs/WSA/Neckar/DE/Wasserstrassen/02_BauwerkeAnlagen/bauwerkeanlagen_node.html)).
Die rechte Kammer wurde 1951 in Betrieb genommen, die linke 1960
([Denkmalpflege BW, PDF](http://www.denkmalpflege-bw.de/fileadmin/media/denkmalpflege-bw/publikationen_und_service/01_publikationen/06_infobroschueren/05_weitere_infobroschueren/unser-neckarkanal/unser-neckarkanal.pdf));
aktuell wird die rechte Kammer für 135-m-Schiffe verlängert
([Binnenschifffahrt](https://binnenschifffahrt-online.de/2018/10/featured/5035/baugrunduntersuchungen-schleuse-horkheim-gehen-weiter)).
Das Spiel benutzt diese Zahlen als Level-Parameter, nicht als Behauptung.

**Gänsehaut:** Das Wasser steigt, der Bass brummt, das Schiff passt um 20 cm
nicht – und im letzten Moment dreht jemand das Tor.

### 5.3 Blitzduell – das Reaktionsspiel

**Idee:** Zwei (oder alle) warten auf das Signal und tippen. Wer zu früh tippt,
verliert den Lauf; wer zu spät tippt, auch.

**Steuerung:** 1 Knopf, die ganze Zeit.

**Dauer:** 3–5 Minuten pro Serie · **Spieler:** 2–8 (im K.-o.-Modus oder als
Liga).

**Warum es Spaß macht:** Es ist die reinste Form von „ich war schneller“, ohne
Erklärung, ohne Regelstudium. Fall Guys zeigt, wie weit Ein-Tasten-Spiele
tragen, wenn die Hindernisse lesbar sind und die Runde kurz ist
([Polygon](https://www.polygon.com/2020/8/20/21375212/fall-guys-game-design-randomness-esports-success-sales));
das Spiel verzichtet bewusst auf einen Angriffsknopf und ersetzt Kämpfen durch
Wettbewerb ([GamesIndustry.biz](https://www.gamesindustry.biz/fall-guys-the-battle-royale-where-you-dont-kill-anyone)).

**Gänsehaut:** Totenstille, ein Herzschlag Bass, dann das Signal – und der TV
zeigt den Sieger in Großaufnahme, während das Handy des Verlierers kurz vibriert.

### 5.4 Sag's anders – das Activity-Spiel

**Idee:** Erklären, pantomimisch darstellen oder zeichnen – die klassische
Activity-Mischung, aber die Karte liegt auf dem Handy und der TV zeigt nur die
Uhr und den Punktestand.

**Steuerung:** 1 Knopf („geschafft“), 1 Knopf („weiter“), beim Zeichnen ein
Finger. Kein Mikrofon nötig.

**Dauer:** 20–30 Minuten · **Spieler:** 3–8, zwei Teams.

**Warum es Spaß macht:** Der Witz entsteht aus den Menschen, nicht aus der
Grafik. Jackbox baut genau darauf: Die Spiele liefern den Rahmen, die Spieler
den Inhalt, und das Handy ist die private Karte
([Built In](https://builtin.com/articles/jackbox-games-design-party-pack)).
Die Grenze des Formats ist bekannt: Wer nicht gern im Rampenlicht steht, leidet.
Deshalb gibt es „Zeichnen“ und „Erklären“ als gleichwertige Wege, und niemand
muss singen.

**Gänsehaut:** Die Auflösung, wenn alle gleichzeitig lachen – der TV zeigt die
Zeichnung riesig, während der Name der zeichnenden Person eingeblendet wird.

### 5.5 Siebzehn Sekunden – die Blitzrunde

**Idee:** Fünf Mikrospiele hintereinander, jedes genau 17 Sekunden, jedes mit
einem Knopf: Tippen, wenn der Balken im grünen Feld ist; halten, bis der Zeiger
passt; im Takt tippen; den falschen von vier Kreisen treffen; den Countdown
abwarten. Die 17 Sekunden sind die gemeinsame Uhr – kurz genug, dass niemand
lange falsch liegt, lang genug für einen echten Versuch.

**Steuerung:** 1 Knopf (kurz oder halten).

**Dauer:** 3–4 Minuten · **Spieler:** 2–8.

**Warum es Spaß macht:** Kurze Runden erzeugen viele kleine Siege; Fall Guys
setzt auf dasselbe Prinzip (Runden von wenigen Minuten, lesbare Hindernisse,
Zufall als Ausgleich) ([LA Times](https://www.latimes.com/entertainment-arts/story/2020-10-02/fall-guys-anatomy-of-a-level-in-2020s-unexpected-breakout-hit)).
Die Blitzrunde ist außerdem der beste Ort, um neue Ideen auszuprobieren, ohne
die große Rallye zu ändern.

**Gänsehaut:** Der Sekundenzeiger läuft rückwärts, die Musik wird leiser, und
beim letzten Mikrospiel steht der ganze Raum still.

### 5.6 Brückenbauer – das Teamspiel

**Idee:** Zwei Teams bauen gleichzeitig eine Brücke über den Neckar (oder durch
den Flur): Jedes Mitglied hält ein Seil, hebt einen Balken, setzt ein Teil –
nur gemeinsam passt es.

**Steuerung:** 1 Knopf (halten/loslassen), 2 Knöpfe (hoch/runter).

**Dauer:** 10–15 Minuten · **Spieler:** 4–8, zwei Teams.

**Warum es Spaß macht:** Teamspiele sind der soziale Klebstoff einer Partie;
Mario Party hat dafür eigene 2-gegen-2- und 1-gegen-3-Minigames
([Nintendo](https://mariopartysuperstars.nintendo.com/minigames/)). Hier kommt
hinzu, dass man sich im Raum ansieht und nicht auf den Bildschirm: Wer zieht,
wer zögert, wer rettet.

**Gänsehaut:** Der Balken kippt, alle schreien, und im letzten Moment hält die
andere Hälfte des Teams dagegen – der TV zeigt „gehalten“ in Zeitlupe.

### 5.7 Wer war's? – das Deduktionsspiel

**Idee:** Eine Person im Haushalt hat heimlich den Kuchen gegessen (oder den
Müll nicht rausgebracht). Alle bekommen auf dem Handy geheime Hinweise, eine
Person bekommt eine falsche Version und muss bluffen.

**Steuerung:** 1 Knopf (Frage stellen), 1 Knopf (beschuldigen), Freitext
optional.

**Dauer:** 15–20 Minuten · **Spieler:** 4–8.

**Warum es Spaß macht:** Social Deduction lebt von privater Information auf
dem Handy – genau das, was Jackbox als Stärke des Zwei-Bildschirm-Formats
nennt ([Presskit](https://www.jackboxgames.com/presskit)). Am Esstisch ist der
Reiz, dass man sich gegenseitig ansieht statt auf den Bildschirm.

**Gänsehaut:** Die Abstimmung, ein Gleichstand, die letzte Stimme – und die
Wahrheit erscheint als großer Stempel über dem TV.

### 5.8 Minispiel-Sammlung (Rahmen)

Die Blitzrunde und die Rallye ziehen aus einem gemeinsamen Vorrat: 12–16
Mikrospiele, je 10–20 Sekunden (die Blitzrunde nutzt die 17-Sekunden-Uhr), je
ein Knopf. Sie sind bewusst klein und
einzeln ersetzbar. Das ist die Stelle, an der neue Ideen am billigsten
ankommen – und die Stelle, an der die Familie nach zwei Abenden merkt, welche
drei Spiele wirklich getragen haben.

---

## 6. Der Gänsehaut-Katalog

Zehn Momente, die bewusst inszeniert werden. „Auslöser“ ist das Ereignis,
„Wirkung“ das, was im Raum passiert. Alle Zeiten sind Zielwerte.

| # | Moment | Auslöser | Wirkung |
| --- | --- | --- | --- |
| 1 | **Licht aus, Bühne an** | Spielstart | Raumlicht (falls per Smart-Home vorhanden) dimmt auf 30 %, TV-Bild fährt in 0,8 s von Schwarz auf die Bühne, Bass-Layer setzt ein |
| 2 | **Der Countdown** | Runde beginnt | 3–2–1 mit je 700 ms, jede Zahl ein tieferer Schlag, letzter Schlag mit kurzem Bild-Freeze |
| 3 | **Namensnennung** | Person ist dran / gewinnt | Name in 96 px, Aussprache als Text (keine Sprachsynthese nötig), Farbe der Person als Scheinwerfer |
| 4 | **Der Stern** | Sternfeld betreten | Kamera fährt auf den Stern, Umgebung dunkel, goldener Puls; alle Handys vibrieren kurz (wo unterstützt) |
| 5 | **Wasser steigt** | Schleuse, letzte 10 % | Bass 45 Hz, leichtes Kamerawanken, Töne der Winden werden höher; am TV liegt ein Summen im Raum |
| 6 | **Foto-Finish** | Duell innerhalb 5 ms | Bild friert ein, Zeitlupe 1,5 s, beide Namen gleichzeitig, dann Auflösung |
| 7 | **Die Rettung** | Teamspiel hält in letzter Sekunde | Konfetti, alle Handys vibrieren, TV zeigt „GEHALTEN“ in 120 px, Musik geht für 0,5 s aus und dann doppelt so laut weiter |
| 8 | **Die Aufholjagd** | Letzte Runde, Abstand < 3 Punkte | Ansager-Text „Alles ist noch möglich“, Kamera zieht weit zurück, alle Figuren leuchten gleichzeitig |
| 9 | **Stille vor der Wahrheit** | Auflösung (Wer war's, Activity) | Musik duckt auf −20 dB, 1,2 s Stille, dann Stempel/Schlag; kein Dauerfeuer |
| 10 | **Zugabe** | Serie endet | Konfettiregen 2,5 s, Podest, Gruppenbild-Moment (nur Figuren, keine Kamera), Handys zeigen „Noch eine Runde?“ |

**Regeln für alle zehn:** maximal ein großer Effekt pro 30 Sekunden; kein
Flackern über drei Mal pro Sekunde; jeder Effekt hat eine ruhige Variante für
`prefers-reduced-motion`; Ton nie als einzige Information (siehe Abschnitt 8).

---

## 7. Trinkversion

Die Spielewelt ist für die Familie gebaut. Eine Erwachsenen-Variante ist
möglich, aber sie ist ein **eigener, gesperrter Modus**, kein Schalter mitten
im Spiel.

### 7.1 Sperre

- **Dreifach:** (1) nur Familienkonten mit gesetztem 18+-Merkmal (`Person.adult`,
  existiert bereits im Datenmodell), (2) ein Admin schaltet „Erwachsenenrunde“
  in den Einstellungen frei, (3) der Host bestätigt am Abend ausdrücklich mit
  einem langen Druck auf „Erwachsenenrunde starten“.
- Gäste können eine Erwachsenenrunde **nicht starten**. Sie können nur
  beitreten, wenn der Host die Runde bereits geöffnet hat, und bestätigen
  dabei „Ich bin 18 oder älter“.
- Der Umschalter ist im normalen UI nicht sichtbar; er liegt hinter den
  Einstellungen und ist ohne Admin-Recht nicht erreichbar. Kein versehentliches
  Starten durch Kinder: Der Bestätigungsdialog verlangt das Wort „ERWACHSEN“
  als Eingabe.

### 7.2 Wortlaut und Grenzen

- Die Runde heißt **„Erwachsenenrunde“**, nicht „Trinkspiel“. Kein Spieltext
  fordert zum Trinken auf; er fordert zu einer **Aufgabe** auf, die optional
  mit einem Schluck verbunden werden kann.
- **Harte Grenzen im Code:** höchstens ein Schluck pro Runde und Person,
  Ansage „Wasser dazwischen“ nach jeder zweiten Runde, kein „Ex“, kein
  Wett-Trinken, keine Mengenangaben, keine Alkoholsorten.
- **Immer alkoholfrei möglich:** Jede Aufgabe funktioniert mit Wasser, Saft
  oder Limonade. Die App fragt nie, was im Glas ist.
- **Stopp zu jeder Zeit:** Ein „Stopp“-Knopf auf jedem Handy beendet die
  Erwachsenenrunde sofort für alle; der TV zeigt keine Aufgaben mehr.
- **Keine Blöße:** Keine Aufgaben, die Kleidung, Körper oder Aufnahmen
  verlangen. Das ist eine Familien-App, auch im Erwachsenenmodus.

### 7.3 Verantwortung

Die Verantwortung bleibt bei den Erwachsenen im Raum. Die App kann keine
Promille messen und will es nicht. Sie erinnert vor dem Start an drei Sätze:
„Nur Erwachsene. Wasser steht bereit. Wer nicht mehr will, sagt Stopp – das
gilt sofort.“ Diese Erinnerung ist keine Rechtsberatung und ersetzt keine
Aufsicht. Für Kinder bleibt der Modus unsichtbar und gesperrt; das ist die
wichtigste technische Schutzmaßnahme.

---

## 8. Barrierefreiheit

### 8.1 Am TV aus 3 Metern

- **Schriftgröße:** Fließtext 32–40 px, Menüs 36–44 px, Titel 64–96 px.
  TV-Empfehlungen beginnen bei 28 px für Fließtext auf 1080p
  ([Amazon Fire TV](https://developer.amazon.com/docs/fire-tv/design-and-user-experience-guidelines)),
  andere Quellen nennen 28–36 px Body, 48–80 px Titel
  ([Alicia](https://www.alicia.design/post/solving-small-text-and-contrast-issues-for-large-screen-readability)).
  tvOS liegt mit 29 pt Standard und 23 pt Minimum in derselben Größenordnung
  ([Apple HIG](https://developer.apple.com/design/human-interface-guidelines/typography)).
- **Sicherheitszone:** 5 % Rand frei halten, alle wichtigen Elemente in den
  inneren 90 % ([Amazon](https://developer.amazon.com/docs/fire-tv/design-and-user-experience-guidelines));
  Apple empfiehlt 60 pt oben/unten und 80 pt seitlich
  ([Smashing](https://www.smashingmagazine.com/2025/09/designing-tv-principles-patterns-practical-guidance)).
- **Kontrast:** mindestens 7:1 für Text am TV, nicht nur die 4,5:1 von WCAG –
  TV-Bildverarbeitung und Abstand fressen Kontrast
  ([Alicia](https://www.alicia.design/post/solving-small-text-and-contrast-issues-for-large-screen-readability)).
- **Keine Information nur über Farbe:** Spielerfarben immer mit Form, Symbol
  oder Namen kombinieren; dieselbe Regel gilt am Handy
  ([Xbox 103](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103),
  [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/basic/)).

### 8.2 Am Handy in einer Hand

- **Ziele:** 56 × 56 px, mindestens 44 × 44 px; WCAG 2.5.5 nennt 44 px,
  2.5.8 ist die harte Untergrenze von 24 px
  ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)).
- **Daumenbereich:** Die wichtigste Aktion liegt in der unteren Bildschirmhälfte,
  nichts Wichtiges in den oberen 20 %.
- **Keine D-Pads, keine Joysticks:** Smartphone-Controller-Guidelines raten
  ausdrücklich davon ab; große, beschriftete Flächen sind besser
  ([AirConsole](https://developers.airconsole.com/smartphones-as-controllers)).
- **Nicht aufs Handy schauen müssen:** Jede Aktion ist am TV gespiegelt; das
  Handy zeigt nur, was privat ist (Rolle, Karte, Zahl).

### 8.3 Farbsehschwäche

- Palette aus Cyan/Magenta/Limette ist bewusst nicht rot/grün; zusätzlich
  trägt jede Person eine **Form** (Kreis, Raute, Stern, Dreieck) und ihren
  Namen.
- Punkte und Zustände haben Text („du bist dran“, „2 Punkte“), nicht nur
  Farbe.
- Ein Farbmodus „hoher Kontrast“ (weiß auf schwarz, keine Verläufe) ist
  Pflicht, kein Extra.

### 8.4 Reduzierte Bewegung

- `prefers-reduced-motion` schaltet ab: Kamerafahrten (harter Schnitt),
  Shake, Konfetti, Partikel, Parallaxe, Pulsieren. Nicht abgeschaltet werden:
  Countdown, Punkteänderung, Text – die Information bleibt.
- Zusätzlich ein Schalter in den Spiel-Einstellungen, weil manche Leute die
  Systemeinstellung nicht kennen.
- Kein Flackern über drei Mal pro Sekunde; Blitz- und Muster-Grenzen nach
  WCAG 2.3.1 und den Game Accessibility Guidelines
  ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html),
  [GAG](https://gameaccessibilityguidelines.com/avoid-flickering-images-and-repetitive-patterns)).
- Ruhige Variante jedes Gänsehaut-Moments (siehe Abschnitt 6).

### 8.5 Vorlesen und Töne

- Der TV ist eine `aria-live`-Region für das Wichtige: „Nico ist dran“,
  „Runde 3 von 5“, „Selina gewinnt“. Nicht jede Animation wird vorgelesen.
- Am Handy sind alle Knöpfe echte `<button>` mit Namen; der Zeichenbereich
  hat eine textliche Alternative („Zeichnung von Nico“).
- Untertitel für alle gesprochenen Ansagen; Ton ist nie die einzige Quelle.
- Getrennte Lautstärken für Musik, Effekte und Sprache – wie es die
  Game Accessibility Guidelines fordern
  ([GAG](https://gameaccessibilityguidelines.com/basic/)).

### 8.6 Timeouts

- Jede Runde hat eine sichtbare Uhr. Auf dem Handy gibt es „+30 s“ (host-
  gesteuert) und „Pause“; ein Timeout darf nie eine Person aus der ganzen
  Serie werfen, nur aus der einen Runde.
- Jackbox bietet für viele Spiele „Extended Timers“ an – dasselbe Prinzip,
  nur konsequent für alle Spiele
  ([Jackbox Spielerzahlen](https://support.jackboxgames.com/hc/en-us/articles/15794756085015)).
- Bei allen Duellen gilt: Wer nicht reagiert, verliert den Lauf, nicht das
  Spiel.

---

## 9. 3D-Asset-Plan

Grundlage sind die echten Zahlen aus `docs/ASSETS.md`. Nichts davon wird hier
erfunden; was dort „ungenutzt“ heißt, bleibt ungenutzt, bis es einen Anlass
gibt.

### 9.1 Was wir aus dem Bestand nutzen können

| Paket | Dateien | Nutzung in der Spielewelt | Priorität |
| --- | ---: | --- | --- |
| Universal Base Characters | 122 | Figuren (2 Körper, 5 Frisuren, Bart, 2 Augenbrauen) – im Editor bereits verdrahtet | P0, vorhanden |
| Animation Library 1 | 9 | Idle, Walk, Dance, Interact – Bühne, Brett, Podest | P0, vorhanden |
| Animation Library 2 | 13 | Emotes (Winken, Sitzen, Feiern) für Lobby und Siegerehrung | P1, einbinden |
| PokerSet | 295 | Pokertisch als Requisite für „Wer war's?“ und Kartenabend | P2, vorhanden |
| Medieval Village | 936 | Haus-Kulisse von außen, Dach, Straße, Nachbarhäuser für die Rallye | P1, sichten und importieren |
| Stylized Nature | 454 | Garten, Bäume, Hecken, Terrasse als letztes Brettdrittel | P1 |
| Fantasy Races | 47 | Gast-Figuren mit anderem Kopf (Elf, Zwerg) als Bonus, nicht als Standard | P3 |
| Bestiary | 22 | Kleine Tiere/Gegner in Mikrospielen (Maulwurf, Möwe) | P3 |
| PSX | 20 | Ein bewusst pixeliges Mikrospiel, nicht die ganze Welt | P3 |
| Waifus | 850 | **nicht verwenden** – passt nicht zum Familienbild | – |

**Wichtig:** Medieval Village, Stylized Nature, Bestiary und Fantasy Races
liegen bisher **nicht im Repo** (`docs/ASSETS.md` sagt das ausdrücklich). Der
Plan ist, sie zu sichten (Lizenz, Polycount, Texturen) und einzeln
einzubinden – nicht blind zu importieren.

### 9.2 Was Nico per Meshy neu bauen muss

Priorisiert danach, was E3 und E5 spielbar macht. Größen und Aufwand sind
**geschätzt**.

| # | Asset | Wofür | Budget | Aufwand |
| --- | --- | --- | --- | --- |
| 1 | **Haus-Diorama** (Wohnzimmer, Küche, Flur, Bad, Garten als Brettfelder) | Hausrallye, TV-Bühne | 5 Teile, je ≤ 15k Tris, 1024er Texturen | 2–4 Tage Meshy + Nacharbeit |
| 2 | **Schleuse Horkheim** (zwei Tore, Kammer, Schiff, Kraftwerk) | Horkheim-Schleuse | 1 Szene, ≤ 30k Tris, 1024er | 2–3 Tage |
| 3 | **Hausstern / Trophäe** | Sieg, Podest, Rallye | ≤ 5k Tris, emissive | 0,5 Tag |
| 4 | **Mikrospiel-Requisiten** (Balken, Zeiger, Teller, Eimer, Kuchen) | Blitzrunde | 8–12 Teile, je ≤ 2k Tris | 2 Tage |
| 5 | **Bühnenrahmen** (Vorhänge, Scheinwerfer, Podest) | TV-Bühne | ≤ 10k Tris | 1 Tag |
| 6 | **Emote-Figuren** (Jubel, Frust, Staunen) | Lobby, Sieg | 3 Clips oder 3 Standbilder | 1 Tag |
| 7 | **Saison-Skins** (Herbst, Winter, Geburtstag) | Wiedererkennung | je 3–5 Teile | später |

**Meshy-Regeln:** keine fotorealistischen Menschen (Stilbruch), keine
Markenlogos, keine Waffen, alles als GLB mit eingebetteten WebP-Texturen, eine
Skala (1 Einheit = 1 m), Ursprung bei 0. Jedes Asset wird erst im Editor
geprüft, dann im Spiel verwendet – wie bei den Frisuren in Auftrag 19.

### 9.3 Performance-Budget

- **TV:** ≤ 300 Draw Calls, ≤ 1 Mio. Dreiecke, ≤ 80 MB Texturspeicher, ein
  Shadow-Map 1024–2048, Bloom an. 60 fps Ziel, 30 fps Rückfall.
- **Handy:** **kein 3D**, nur DOM/CSS, damit alte Geräte mitspielen. Das ist
  die wichtigste Entscheidung gegen „3D auf jedem Handy“.
- **Texturen:** 512 px mobil, 1024 px TV; 2048 px nur für Held-Assets. Auf
  Mobilgeräten sind 2048 px meist möglich, aber Speicher und Ladezeit skalieren
  mit ([web.dev](https://web.dev/case-studies/hobbit)).
- **Draw Calls** sind der Engpass, nicht Dreiecke; ~100 pro Frame gelten als
  mobiles Ziel, Desktop verträgt deutlich mehr
  ([R3F](https://r3f.docs.pmnd.rs/advanced/scaling-performance),
  [three.js-Tipps](https://www.utsubo.com/blog/threejs-best-practices-100-tips)).
- **Postprocessing** kostet pro Pixel und Pass; mobil wird es oft zuerst
  abgeschaltet
  ([threejsresources](https://threejsresources.com/guides/post-processing),
  [xImmersion](https://ximmersion.dev/blogs/webgl-on-mobile-performance-budget)).

---

## 10. Etappen

Nach **E1** steht bereits etwas Spielbares am TV. Jede Etappe hat ein sichtbares
Ergebnis; Größen sind geschätzt für eine Person, die nebenbei daran arbeitet.

| Etappe | Ziel | Sichtbares Ergebnis | Größe |
| --- | --- | --- | --- |
| **E1 – Bühne & Blitzduell** | Spielewelt öffnen, Raumcode, TV-Bühne, ein spielbares Duell | Zwei Handys treten am TV gegeneinander an; Countdown, Sieger, Punkte | 3–5 Tage |
| **E2 – Lobby & Serie** | Raum mit 2–8, Reconnect, Gastmodus, Serie über mehrere Spiele | Alle sitzen am TV, jedes Handy zeigt seinen Namen; „noch eine Runde“ | 1 Woche |
| **E3 – Hausrallye** | Brett mit echten Räumen, Würfel, Stern, Bonussterne | Eine vollständige Rallye über 20 Runden mit Siegerehrung | 2–3 Wochen |
| **E4 – Mikrospiele** | Framework + 8–12 Mikrospiele, faire Auswertung | Blitzrunde am TV, jede Runde unter 20 s | 2 Wochen |
| **E5 – Horkheim-Schleuse** | Eigenes Spiel mit echten Schleusendaten | Zwei Teams bringen ein Schiff durch; Wasserstand sichtbar | 1–2 Wochen |
| **E6 – Sag's anders** | Activity mit privater Karte, Zeichnen, Punkten | Ein Abend mit Lachen und einer riesigen Zeichnung am TV | 1–2 Wochen |
| **E7 – Team & Deduktion** | Brückenbauer und Wer war's? | Zwei Teams ziehen gemeinsam; eine Abstimmung mit Stempel | 2 Wochen |
| **E8 – Gänsehaut & Feinschliff** | Alle zehn Momente, Barrierefreiheit, Erwachsenenmodus, Performance | Ein Abend, der sich „fertig“ anfühlt; Audit bestanden | 2 Wochen |

**Reihenfolge-Logik:** E1 beweist die riskanteste Annahme (Latenz und
Zwei-Bildschirm-Bedienung) mit dem kleinsten Spiel. Erst danach lohnt sich das
Brett, weil es dieselbe Technik benutzt. Die Spiele mit viel Text und Inhalt
(E6, E7) kommen nach dem Framework, weil sie von Mikrospielen und Lobby
profitieren.

---

## 11. Grenzen und Risiken

### 11.1 Was bewusst nicht geht

- **Kein Echtzeit-3D auf jedem Handy.** Handys sind Controller. Das schützt
  alte Geräte, Akku und Aufmerksamkeit.
- **Keine Smart-TV-App.** Der TV läuft über einen Browser (Laptop, Stick,
  Konsole); eine eigene TV-App wäre ein zweites Produkt.
- **Kein Online-Spiel über das Internet.** Die Spielewelt ist fürs Wohnzimmer;
  Remote ist eine spätere Idee.
- **Keine Konten für Gäste.** Keine E-Mail, kein Passwort, keine Speicherung.
- **Keine Ranglisten über Abende hinweg** in v1. Punkte gelten für den Abend;
  der Haushalt hat sein eigenes Punktesystem, das hier nicht konkurriert.

### 11.2 Technische Fallstricke

- **WebSocket in Next.js:** Der App Router bringt keinen WebSocket-Server mit.
  Lösung: kleiner Node-Prozess im selben Container, hinter Caddy, mit
  gemeinsamem Room-Store. Das ist die größte architektonische Änderung.
- **iOS-Safari im Hintergrund:** Sobald das Handy gesperrt wird, schläft der
  Socket. Reconnect mit Resume-Token ist Pflicht, kein Extra.
- **Autoplay:** Musik startet erst nach einer Berührung; der Raumcode-Screen
  ist der natürliche „Touch to start“.
- **WLAN:** Acht Geräte im selben Netz, TV streamt 1080p – Bandbreite ist
  knapp. Deshalb kleine Nachrichten (unter 1 KB), kein Video, keine Texturen
  über das Netz nachladen.
- **WebGL-Kontexte:** Wie in Auftrag 19 gesehen, laufen Browser in ein Limit,
  wenn Szenen nicht aufgeräumt werden. Der TV hat **eine** Szene, nicht viele.
- **Uhren:** Handy-Uhren können Minuten falsch gehen. Deshalb Server-Zeit und
  Latenzausgleich, nie `Date.now()` als Wahrheit.
- **Nagle-Algorithmus:** Auf TCP-Sockets kann er Latenz in den Sekundenbereich
  treiben; für den Relay abschalten
  ([Chalmers](https://odr.chalmers.se/server/api/core/bitstreams/9df9cce4-937e-4fa2-aaef-12115d0f32f1/content)).
- **Alte Handys:** 30 fps, wenig RAM. DOM-Controller statt Canvas ist der
  billigste Weg, sie mitzunehmen.

### 11.3 Datenschutz

- Gäste: Sitzung, Anzeigename, Figur – alles nur im Raum, sechs Stunden, dann
  weg. Keine IP-Speicherung über das technisch Nötige hinaus.
- Familie: Figur und Punkte wie bisher; die Spielewelt fügt keine neuen
  personenbezogenen Daten hinzu.
- Keine Kamera, kein Mikrofon, keine Standortdaten. Zeichnungen bleiben im
  Raum und werden nicht gespeichert, außer die Familie will ein „Bild des
  Abends“ – dann lokal, nicht in der Cloud.
- Der TV zeigt Namen im Raum; das ist gewollt und wird beim Beitritt gesagt.

### 11.4 Weitere Risiken

- **Scope:** Acht Etappen sind groß. Wenn nur E1–E3 fertig werden, ist das
  trotzdem ein spielbarer Abend.
- **Reizüberflutung:** Zu viele Effekte werden schnell anstrengend. Der
  Katalog begrenzt sich selbst (ein großer Effekt pro 30 s).
- **Erwachsenenmodus:** rechtlich und sozial heikel; deshalb gesperrt, spät
  (E8) und ohne Zwang.
- **Asset-Lizenzen:** Meshy-Ausgaben und die Pakete müssen vor
  Veröffentlichung geprüft werden; kommerzielle Nutzung ist nicht automatisch
  erlaubt.

---

## 12. Offene Entscheidungen für Nico

Mehr als fünf brauchen wir nicht. Je eine Empfehlung.

1. **Wo läuft der TV?** Browser auf Laptop/HDMI, Apple TV oder Android-TV-Stick?
   *Empfehlung:* Laptop/HDMI als Standard (volle Kontrolle, 60 fps), Apple TV
   als bequeme Alternative. Keine eigene TV-App.

2. **Transport: WebSocket-Relay oder WebRTC?**
   *Empfehlung:* WebSocket-Relay im eigenen Container. WebRTC erst, wenn
   Remote-Spiel oder Paketverlust im Heimnetz wirklich weh tun.

3. **Bildsprache: „Bühnenlicht“, „Papier & Neon“ oder „PSX-Retro“?**
   *Empfehlung:* Bühnenlicht (A) als Grundsprache, Papier-Materialien als
   Unterbau, PSX höchstens als ein Mikrospiel.

4. **Brett: echtes Haus als Diorama oder abstraktes Spielfeld?**
   *Empfehlung:* echtes Haus, stilisiert – Wiedererkennung ist der halbe
   Gänsehaut-Effekt („das ist unser Flur“).

5. **Erwachsenenmodus in v1 oder später?**
   *Empfehlung:* später (E8), hinter Admin-Freigabe und 18+-Merkmal. Erst muss
   die Familienversion tragen.

---

## Quellen

**Jackbox und Zwei-Bildschirm-Spiele**
- Jackbox: How to Play – https://www.jackboxgames.com/how-to-play
- Jackbox Support: Getting started – https://support.jackboxgames.com/hc/en-us/articles/15794771245975-How-do-I-get-started-playing-Jackbox-Games
- Jackbox: Party Games („easy to explain, quick to start, and fun whether you're winning or losing“) – https://www.jackboxgames.com/page/party-games
- Jackbox Press Kit (private Eingaben, keine zusätzlichen Controller) – https://www.jackboxgames.com/presskit
- Jackbox Support: Spielerzahlen und Extended Timers – https://support.jackboxgames.com/hc/en-us/articles/15794756085015
- Built In: Design Principles (Handy als Controller, private Information) – https://builtin.com/articles/jackbox-games-design-party-pack
- Pocket Gamer: Interview Allard Laban (JackPad-Reibung, Web-Roomcode) – https://www.pocketgamer.com/the-jackbox-party-pack-12/interview-with-allard-laban-cco
- Nintendo Life: „an app was friction“ – https://www.nintendolife.com/features/time-to-laughter-is-like-zero-jackbox-games-ceo-on-quiplash-t-shirts-and-10-years-of-party-packs
- Explosion Network: „we already built around phone-controller latency“ – https://explosionnetwork.com/jackboxs-mike-bilder-and-allard-laban-on-jackbox-party-pack-11-board-games-and-streaming-plans
- AirConsole: Smartphones as Controllers – https://developers.airconsole.com/smartphones-as-controllers
- SmartControllerJS (einfachster Controller gewinnt) – https://arxiv.org/html/2208.02043v2

**Mario Party, Fall Guys, Rocket League**
- Nintendo: Mario Party Superstars (würfeln, Münzen, Sterne, Minigame) – https://www.nintendo.com/en-gb/Games/Nintendo-Switch-games/Mario-Party-Superstars-1987416.html
- Nintendo Store: 5 Boards, 100 Minigames – https://www.nintendo.com/us/store/products/mario-party-superstars-switch/
- Nintendo: Minigame-Kategorien (4 Spieler, 1v3, 2v2, Duelle) – https://mariopartysuperstars.nintendo.com/minigames/
- Brandon the Game Dev: Catch-up-Mechanismen in Mario Party – https://brandonthegamedev.com/5-lessons-from-mario-party-for-board-game-developers
- Common Sense Media: Bonussterne und Comebacks – https://www.commonsensemedia.org/game-reviews/mario-party-superstars
- Polygon: Fall Guys, Lesbarkeit und Zufall – https://www.polygon.com/2020/8/20/21375212/fall-guys-game-design-randomness-esports-success-sales
- GamesIndustry.biz: kein Angriffsknopf, „replace combat with competition“ – https://www.gamesindustry.biz/fall-guys-the-battle-royale-where-you-dont-kill-anyone
- Push Square: Fall Guys barrierefrei, leicht zuzuschauen – https://www.pushsquare.com/news/2020/08/interview_fall_guys_devs_on_ps_plus_post_launch_support_and_craig_charles
- Gamepur: 60 Spieler als richtiges Chaos – https://www.gamepur.com/features/fall-guys-developers-q-and-a
- LA Times: Fall Guys Runden von wenigen Minuten – https://www.latimes.com/entertainment-arts/story/2020-10-02/fall-guys-anatomy-of-a-level-in-2020s-unexpected-breakout-hit
- gamedesign.consulting: Rocket League, Zugänglichkeit – https://gamedesign.consulting/the-design-of-rocket-league
- Game Developer: Rocket League, Tiefe durch wenige Mechaniken – https://www.gamedeveloper.com/design/game-design-deep-dive-rocket-jumping-in-i-rocket-league-i-
- Android Police: Rocket League Sideswipe, Touch-Steuerung – https://www.androidpolice.com/hands-on-with-rocket-league-sideswipe

**Netzwerk, Synchronisation, Latenz**
- NSDI 2025: Browser-Networking für Echtzeitspiele (WebSocket vs. WebRTC vs. WebTransport) – https://aaron.gember-jacobson.com/docs/nsdi2025browser-networking.pdf
- WebSocket/WebRTC-Benchmark (Loopback-Zahlen) – https://github.com/yohimik/ws-webrtc-benchmark
- brkho: WebRTC vs. WebSocket, Round-Trip und Paketverlust – https://blog.brkho.com/2017/03/15/dive-into-client-server-web-games-webrtc
- SitePoint: Head-of-Line-Blocking, wann WebSocket besser ist – https://www.sitepoint.com/webrtc-data-channels-vs-websockets-for-browser-games
- Latency-Bänder (unter 50 ms sofort, 100–200 ms träge) – https://simplified.media/guides/webrtc-multiplayer
- Raaen: Latency Thresholds for Usability in Games – https://www.ntnu.no/ojs/index.php/nikt/article/download/5252/4728/20457
- codersblock: Jitter 1–2 Frames, Eingabepuffer – https://codersblock.org/multiplayer-fps/part8
- Carleton: Handy-Controller und Latenz – https://www.cs.carleton.edu/cs_comps/2021/multiplayergame/index.php
- Chalmers: Nagle-Algorithmus und Latenzspitzen – https://odr.chalmers.se/server/api/core/bitstreams/9df9cce4-937e-4fa2-aaef-12115d0f32f1/content

**3D im Browser**
- React Three Fiber: Scaling performance (Draw Calls, Instancing) – https://r3f.docs.pmnd.rs/advanced/scaling-performance
- 100 Three.js Tips (Draw-Call-Budget, ~100 mobil) – https://www.utsubo.com/blog/threejs-best-practices-100-tips
- web.dev: WebGL on mobile (Low-Poly, Texturgrößen, halbe Auflösung) – https://web.dev/case-studies/hobbit
- xImmersion: Mobile WebGL Performance Budget (30 fps, Postprocessing aus) – https://ximmersion.dev/blogs/webgl-on-mobile-performance-budget
- Vokint: Budgets für Draw Calls, Texturen, Postprocessing – https://invokfung.github.io/blog/2025/08/26/threejs_08_low_end_performance
- threejsresources: Post-Processing, Kosten pro Pass – https://threejsresources.com/guides/post-processing
- Web Audio API: Latenz 3–6 ms bis 25–50 ms – https://www.w3.org/TR/webaudio/
- Mozilla: AudioWorklet, 128 Frames ≈ 3 ms – https://hacks.mozilla.org/2020/05/high-performance-web-audio-with-audioworklet-in-firefox/

**TV, Barrierefreiheit, Lesbarkeit**
- Amazon Fire TV: Design Guidelines (Overscan 5 %, 14sp ≈ 28px @1080p) – https://developer.amazon.com/docs/fire-tv/design-and-user-experience-guidelines
- Smashing Magazine: Designing for TV (Safe Areas, 24px+) – https://www.smashingmagazine.com/2025/09/designing-tv-principles-patterns-practical-guidance
- Alicia: TV-Textgrößen und Kontrast – https://www.alicia.design/post/solving-small-text-and-contrast-issues-for-large-screen-readability
- Apple HIG: Typography (tvOS 29 pt / min. 23 pt) – https://developer.apple.com/design/human-interface-guidelines/typography
- WCAG 2.2: Target Size Minimum (24 px) / Enhanced (44 px) – https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- WCAG 2.3.1: Three Flashes or Below Threshold – https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html
- Game Accessibility Guidelines: Basic – https://gameaccessibilityguidelines.com/basic/
- Game Accessibility Guidelines: Flackern und Muster – https://gameaccessibilityguidelines.com/avoid-flickering-images-and-repetitive-patterns
- Apple HIG: Accessibility / Reduce Motion – https://developer.apple.com/design/human-interface-guidelines/accessibility
- Xbox Accessibility Guideline 103: Farbe allein – https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/103

**Horkheim**
- Wikipedia: Schleuse Horkheim (km 117,54; 110 m; 11,90 m; 7,37 m; 4,3 MW) – https://de.wikipedia.org/wiki/Schleuse_Horkheim
- WSA Neckar: Bauwerke und Anlagen (12 m × 110 m, Hubhöhen) – https://www.wsa-neckar.wsv.de/Webs/WSA/Neckar/DE/Wasserstrassen/02_BauwerkeAnlagen/bauwerkeanlagen_node.html
- Denkmalpflege BW: Unser Neckarkanal (Kammern 1951/1960, PDF) – http://www.denkmalpflege-bw.de/fileadmin/media/denkmalpflege-bw/publikationen_und_service/01_publikationen/06_infobroschueren/05_weitere_infobroschueren/unser-neckarkanal/unser-neckarkanal.pdf
- Stadtarchiv Heilbronn: Neckarschleusen – https://stadtarchiv.heilbronn.de/stadtgeschichte/geschichte-a-z/n/neckarschleusen.html
- Binnenschifffahrt: Verlängerung der rechten Kammer für 135-m-Schiffe – https://binnenschifffahrt-online.de/2018/10/featured/5035/baugrunduntersuchungen-schleuse-horkheim-gehen-weiter

**Intern**
- `docs/ASSETS.md` (Bestand und tatsächliche Nutzung im Repo)
