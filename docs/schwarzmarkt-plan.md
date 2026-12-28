# SCHWARZMARKT – Komplettplan (Blöcke A bis H)

Branch `freebuff/stand-2026-12-22`, Ausgangsstand `4d9d11b` (NULLSTUNDE und KOPFGELD live).
SCHWARZMARKT ist das nächste TV-Spiel für HausBoard: ein dunkler Verhandlungstisch,
ein geheimer Koffer, drei Leben als Patronen und ein Schwarzmarkt, der jeden Bluff
bezahlt. 3 bis 8 Spieler, eine Partie dauert 6 bis 15 Minuten.

Leitlinie: Der Server ist die Wahrheit. Der TV ist Bühne, das Handy ist Werkzeug,
der Tresor am Handy ist die einzige Stelle, an der ein Geheimnis sichtbar wird.

## A – Repo-Abgleich und Integration

### Wiederverwendet (unverändert)

| Baustein | Ort | Nutzung |
| --- | --- | --- |
| Lobby-Dienst | `lib/lobby/service.ts` | `openLobby(tvId, "schwarzmarkt")`, `currentLobby`, `closeLobby`, `controlLobby` (Trennen) |
| Verbinden-Code | `lib/connect/*`, `/verbinden` | 4-stelliger Code, QR, Gast-Sitzung, `redeemConnectCode`, `resolveBinding` |
| Bühnenhülle | `app/tv/layout.tsx`, `tv-*.css`, `TvKeyart`/`useTvFocus` | TV-Rahmen, Farbtasten, Zurück-Taste, Fokusführung |
| Live-Transport | Muster aus `app/api/nullstunde/[code]/{state,events}` | SSE + ruhiger Poll als Sicherheitsnetz |
| Ablage | `lib/runtime/persist.ts` (`loadJson`, `saveJson`) | `data/runtime/schwarzmarkt.json`, atomar über temp+rename |
| Handy-Rahmen | `app/verbinden`, `ConnectBoundBar`, `Welcome` | Beitritt, „Neuer Code“, „Trennen“ |
| Audio-Muster | `lib/nullstunde/audio.ts` | eigenes Modul `lib/schwarzmarkt/audio.ts` (Web Audio, keine Dateien) |
| Keyart-Muster | `docs/nullstunde-plan.md`, `docs/asset-herkunft.md` | gleiche Palette, gleiche Herkunftsliste |

Nicht angefasst: `lib/kopfgeld/*`, `lib/nullstunde/*`, `lib/activity/*`, `app/tv/kopfgeld`, `app/tv/nullstunde`, `app/nullstunde`, `app/api/nullstunde`, `components/nullstunde`, `components/kopfgeld`, `components/activity`.

### Neue Module

- `lib/schwarzmarkt/types.ts` – reine Typen, Konstanten, Zeitwerte, Palette-freie Regeln.
- `lib/schwarzmarkt/umschlaege.ts` – Koffer-Gewichte (GOLD/NIETE/SCHARF, dynamisch),
  Ziehung, die acht Schwarzen Umschläge, Effekt-Texte, Seitenwetten-Auszahlung.
- `lib/schwarzmarkt/engine.ts` – reine Zustandsmaschine (`createRoom`, `addPlayer`,
  `removePlayerBeforeStart`, `startGame`, `applyAction`, `advance`, `getClientView`).
- `lib/schwarzmarkt/runtime.ts` – Raum-Registry, Timer, SSE-Listener, Ablage,
  Beitritt/Verlassen, Sichtabruf mit Lebenszeichen, Idempotenz.
- `lib/schwarzmarkt/server.ts` – Aktionsparser (Whitelist), Spieler-Kennung aus dem Viewer.
- `lib/schwarzmarkt/audio.ts` – Web-Audio-Synthese, Vibration, Stumm-Schalter.
- `lib/schwarzmarkt/balance.ts` – Monte-Carlo für Spielzeit und Ausscheidungsdruck.
- `components/schwarzmarkt/*` – `SchwarzmarktTvApp`, `SchwarzmarktHand`,
  `SchwarzmarktBuehne` (2D-Tisch), `Koffer3D` (WebGL nur nach Prüfung, dynamisch),
  `SchwarzmarktSymbole` (SVG), `useSchwarzmarktRoom`, TV- und Handy-CSS.
- `app/tv/schwarzmarkt/page.tsx` – TV-Einstieg, öffnet die Lobby selbst.
- `app/schwarzmarkt/[code]/page.tsx` – Handy-Seite (Beitritt, Reconnect).
- `app/api/schwarzmarkt/new/route.ts` – TV: frische Lobby.
- `app/api/schwarzmarkt/[code]/action/route.ts` – Handy-Aktionen.
- `app/api/schwarzmarkt/[code]/action/tv/route.ts` – TV-Aktionen (Einstellungen, Start, NOCHMAL).
- `app/api/schwarzmarkt/[code]/state/route.ts` – Schnappschuss (`?view=tv|play`).
- `app/api/schwarzmarkt/[code]/events/route.ts` – SSE-Kanal (`?view=tv|play`).
- `scripts/schwarzmarkt-spiel-check.mjs` – Playwright-Abnahme.
- Tests: `lib/schwarzmarkt/{umschlaege,engine,runtime,balance}.test.ts`,
  `lib/lobby/schwarzmarkt.test.ts`.

### Gezielte Erweiterungen in gemeinsamen Dateien

| Datei | Änderung |
| --- | --- |
| `lib/connect/code.ts` | `ConnectKind` und `ConnectContext` um `"schwarzmarkt"` erweitern, Titel „Schwarzmarkt“ |
| `lib/connect/server.ts` | Zweig `kind === "schwarzmarkt"`: Beitritt, Lebenszustand, Verlassen |
| `lib/lobby/kinds.ts` | `"schwarzmarkt"` in `LOBBY_KINDS`, `schwarzmarkt: SchwarzmarktTvSicht \| null` in `LobbyView` |
| `lib/lobby/service.ts` | Zweige für Öffnen, Suchen, Schließen, Trennen, Sicht |
| `components/connect/TvConnectHost.tsx` | `/tv/schwarzmarkt` zeigt Code und QR selbst |
| `next.config.ts` | no-store für `/api/schwarzmarkt/:path*`, `/schwarzmarkt/:path*`, `/tv/schwarzmarkt` |
| `app/tv/spiele/page.tsx` | Spiele-Karte „Schwarzmarkt“ mit Keyart und Status |

### Start, Reconnect, NOCHMAL

- **Start:** `/tv/schwarzmarkt` öffnet `openLobby(tvId, "schwarzmarkt")`; der Code ist
  zugleich Raum- und Connect-Code. „Spiel starten“ ist ab 3 und bis 8 Spielern aktiv.
  Der Server setzt Geld und Leben nach Länge, mischt das Umschlag-Deck, bestimmt den
  ersten Geber (Sitz 0) und zieht den ersten Koffer nach Gewicht.
- **Reconnect:** Jede Person behält ihre Kennung (`p:<personId>` oder `g:<sessionId>`).
  Ein Neuladen der Handy-Seite holt dieselbe Sicht (Rolle, Geheimnis nur der Geber,
  eigener Tipp, eigenes Gebot). Der TV findet seine Lobby über `currentLobby(tvId)`.
  Die Runtime liegt in `data/runtime/schwarzmarkt.json` und überlebt einen Neustart.
- **NOCHMAL:** TV-Aktion `NOCHMAL` (nur in `GAME_OVER`): frisches Spiel mit denselben
  Spielern, gleichen Einstellungen, neuen Kontoständen, Leben, Statistiken und Deck,
  `runde = 1`. Code und Handy-Verbindungen bleiben.
- **Neue Runde:** `/api/schwarzmarkt/new` öffnet eine frische Lobby mit neuem Code.

## B – Assets und Art Direction

Palette: `#0b0d10` (Tiefe), `#c9a227` (Messing), `#f2efe9` (warmes Licht),
`#9aa3ad` (kaltes Grau). Kein Neon, kein Blau, keine Emojis. Einzige Ausnahme:
der scharfe Schuss als abgedunkeltes Rost- und Alarmlicht (`#b5541c`-Ton, nur über
der Bühne, nie als Textfarbe).

### Keyarts (Zielgrößen und Dateinamen)

| Zweck | Datei | Format / Größe |
| --- | --- | --- |
| TV-Menü / Spiele-Karte | `public/art/keyart/start/spiele/schwarzmarkt.jpg` (Kopie von `schwarzmarkt-menue.jpg`) | JPEG 1392 × 752 |
| TV-Lobby / Menü | `public/kulissen/schwarzmarkt/schwarzmarkt-menue.jpg` | JPEG 1392 × 752 |
| Verhandlungstisch mit geschlossenem Koffer | `public/kulissen/schwarzmarkt/schwarzmarkt-tisch.jpg` | JPEG 1392 × 752 |
| Schwarzer Umschlag und Auktion | `public/kulissen/schwarzmarkt/schwarzmarkt-umschlag.jpg` | JPEG 1392 × 752 |
| Gold-Koffer-Öffnung | `public/kulissen/schwarzmarkt/schwarzmarkt-oeffnung.jpg` | JPEG 1392 × 752 |
| Siegerehrung | `public/kulissen/schwarzmarkt/schwarzmarkt-sieg.jpg` | JPEG 1392 × 752 |

Herkunft, Maße und SHA-256 stehen in `docs/asset-herkunft.md`. Die Oberfläche ist
vollständig aus CSS, SVG und WebGL gebaut. Die drei Keyart-Motive TV-Menü,
Schwarzer Umschlag und Siegerehrung sind KI-Keyarts, am 2026-12-28 mit der
Bildfunktion von Freebuff (`generate_image`) erzeugt (Rohbild PNG, als JPG
gespeichert); das vierte Motiv (Gold-Koffer-Öffnung) bleibt vorerst die eigene
SVG/Sharp-Vektorillustration, das KI-Bild kommt separat nach. Zu jedem Motiv
gehören AVIF-Varianten mit 480, 960 und 1392 Pixeln Breite. Sie werden im Menü,
in der Lobby, bei Auktion und Reveal sowie in der Siegerehrung mit fester Größe,
`srcSet`, `sizes` und `loading="lazy"` (außer dem LCP-Bild) angezeigt.

### Keyart-Prompts (Wortlaut, dunkler Messing-Stil)

Alle Prompts nennen die Palette ausdrücklich und verbieten Text, Menschen, Neon und Blau.

1. **TV-Menü:** „Cinematic AAA game key art, 16:9. A secret underground auction
   salon in near-black: a round dark wooden negotiation table with one closed black
   leather briefcase bound in warm brass, a heavy brass lock on its front, deep
   shadows, thin warm shafts of light through haze. Palette strictly: near-black
   #0b0d10, brass gold #c9a227, warm ivory light #f2efe9, cool grey #9aa3ad. Moody
   chiaroscuro, volumetric light, photorealistic, ultra detailed, no people, no text,
   no letters, no numbers, no neon, no blue.“
2. **Verhandlungstisch:** „Cinematic game environment art, 16:9. Top-down
   three-quarter view of a dark round negotiation table in a black room: one closed
   black leather briefcase with brass corners, brass latches and a heavy brass padlock
   sits alone in the centre, a single warm low lamp light falls from the upper left,
   dust in the air, empty chairs in shadow. Palette strictly: near-black #0b0d10,
   brass gold #c9a227, warm ivory #f2efe9, cool grey #9aa3ad. Photorealistic,
   dramatic, no people, no text, no letters, no numbers, no neon, no blue.“
3. **Schwarzer Umschlag und Auktion:** „Cinematic game art, 16:9. A sealed black
   wax-sealed envelope with a brass emblem resting on a dark auction block beside a
   small brass auction gavel, heavy dark velvet curtain behind, one warm spotlight
   from above, gold dust in the air, a second blurred envelope in the background.
   Palette strictly: near-black #0b0d10, brass gold #c9a227, warm ivory #f2efe9, cool
   grey #9aa3ad. Photorealistic, mysterious, no people, no text, no letters, no
   numbers, no neon, no blue.“
4. **Gold-Koffer-Öffnung:** „Cinematic game art, 16:9. A black leather briefcase with
   brass corners and brass latches opening on a dark table, brilliant warm gold coins
   and golden light pouring out through the widening lid, brass padlock hanging open,
   glowing dust, near-black background with blackened steel walls. Palette strictly:
   near-black #0b0d10, brass gold #c9a227, warm ivory #f2efe9, cool grey #9aa3ad.
   Photorealistic, awe-inspiring, no people, no text, no letters, no numbers, no
   neon, no blue.“
5. **Siegerehrung:** „Cinematic game art, 16:9. A dark awards podium in a near-black
   hall: three brass-framed steps, on the highest step a black leather briefcase with
   brass corner fittings glowing under a single warm spotlight, thin golden light
   rays and floating gold dust, dark velvet curtain behind. Strictly symmetrical,
   heraldic, triumphant. Palette strictly: near-black #0b0d10, brass gold #c9a227,
   warm ivory #f2efe9, cool grey #9aa3ad. Photorealistic, no people, no text, no
   letters, no numbers, no neon, no blue.“

### SVG-Symbole (`components/schwarzmarkt/SchwarzmarktSymbole.tsx`, `currentColor`)

| Symbol | Name | Verwendung |
| --- | --- | --- |
| Koffer | `KofferSymbol` | Bühne, Tresor, Lobby, Auktion |
| Schloss | `SchlossSymbol` | Messing-Schloss am Koffer, Zoom-Ziel im Reveal |
| Patrone | `PatroneSymbol` | Leben 0 bis 3 je Spieler |
| Gold-Chip | `ChipSymbol` | Kontostand, Einsätze, Gebote |
| Umschlag | `UmschlagSymbol` | Schwarzer Umschlag, Auktion |
| Waage | `WaageSymbol` | Seitenwette, Bluff, Abwägung |
| Hammer | `HammerSymbol` | Auktions-Zuschlag |
| Tribunal | `TribunalSymbol` | Wett-Jury, ausgeschiedene Spieler |

Alle Symbole sind dekorativ (`aria-hidden`), die Bedeutung trägt immer Text.

## C – Audio und Haptik

`lib/schwarzmarkt/audio.ts`, reine Web-Audio-Synthese (Sinus, Dreieck, Sägezahn,
gefiltertes Rauschen), keine Dateien. Ton startet erst nach einer echten Geste
(`armKlang`). Ein Schalter („Ton an“ / „Ton aus“, `localStorage` `schwarzmarkt:stumm`)
stellt Ton und Vibration gemeinsam stumm. `navigator.vibrate` nur am Handy.

| Signal | Aufbau (Web Audio) | Dauer | Vibration (Handy) |
| --- | --- | --- | --- |
| `koffer_aufschlag` | 70 Hz Sinus + tiefes Bandpass-Rauschen 900 → 180 Hz | 220 ms | – |
| `schloss_klick` | zwei Dreieck-Klicks 620 Hz und 930 Hz + kurzer Rausch-Transient | 140 ms | – |
| Stille vor der Öffnung | keine Klänge, kein Rauschen, alle laufenden Stimmen werden bei Reveal-Start beendet | 2000 ms | – |
| `sub_bass_schuss` | 48 Hz Sinus 620 ms mit Abfall auf 38 Hz, 96 Hz Sägezahn 140 ms, Rauschstoß | 620 ms | [120, 60, 220] |
| `gold_regen` | aufsteigende Sinus-Leiter 392/523/659/784/988 Hz + hohes Rausch-Schimmern | 820 ms | [40, 50, 40] |
| `niete` | dumpfer 110 Hz Dreieck + gefiltertes Rauschen | 300 ms | [50] |
| `auktions_hammer` | zwei Holzschläge 190 Hz + Bandpass-Rauschen 2 kHz | 360 ms | [70, 40, 70] |
| `tick` | 880 Hz Dreieck, 45 ms | 45 ms | – |
| `geber_signal` | 330 Hz Dreieck 2× kurz | 200 ms | [30, 80, 30, 80] |
| `wette_gewonnen` | 523 Hz + 784 Hz Sinus | 260 ms | [40, 40, 80] |
| `wette_verloren` | 196 → 147 Hz Dreieck | 260 ms | [70] |

Regeln: `tick` nur in den letzten 5 Sekunden eines Zugfensters (einmal je Sekunde).
Bei `prefers-reduced-motion` bleibt Audio erlaubt, Vibration ebenfalls. Am TV wird nie
vibriert. Jedes Signal endet vor 1 s; Gain ≤ 0,065.

## D – VFX, Kamera und Timing (Millisekunden)

Bühne am TV: 2D-Tisch mit Messing-Koffer (SVG/CSS). 3D-Zoom nur dynamisch: WebGL-Probe
(`webgl2`/`webgl`), kein `prefers-reduced-motion`, Fehlergrenze fängt Abstürze und
zeigt die 2D-Bühne. Der 2D-Rückfall ist gleichwertig und immer bedienbar.

### Koffer-Übergabe (KOFFER_INSIGHT → OFFER_DECISION)

| ms | Ereignis |
| --- | --- |
| 0 | Geber wählt das Ziel; Phase wechselt zu OFFER_DECISION |
| 0–450 | Koffer gleitet vom Geber-Platz zum Ziel-Platz, `cubic-bezier(0.2, 0.8, 0.2, 1)` |
| 450 | `koffer_aufschlag`, kurzer 6-px-Rückschlag bis 600 |
| 450–1500 | Zustandstext „Ziel entscheidet“; Seitenwetten-Fenster offen |

### KOFFER_REVEAL (4000 ms, feste Zeitachse ab `reveal.startAt`)

| ms | Bild | Ton | Kamera |
| --- | --- | --- | --- |
| 0–2000 | Stille. Koffer ruht, Schloss im Fokus, Text „Stille.“ | alle Klänge stoppen, nichts | Zoom 1,00 → 1,18 auf das Schloss, ease-out (3D: Kamera-Z 6,6 → 5,2) |
| 2000–2350 | Deckel klappt auf (2D: Lichtspalt wächst; 3D: Deckel dreht `rotateX`) | `schloss_klick` bei 2000 | Zoom bleibt bei 1,18 |
| 2350–2550 | Öffnung abgeschlossen, Lichtfuge | Windzug-Rauschen 120 ms | – |
| 2600–3400 | Effekt: GOLD Goldregen, NIETE grauer Rauch, SCHARF Rost-/Alarmlicht + Stoß, VERNICHTET Stempel „Vernichtet“ | `gold_regen` / `niete` / `sub_bass_schuss` | Stoß 8 px bei SCHARF (nur 2D-Bild, kein Text) |
| 3400–4000 | Seitenwetten-Auszahlung am TV (Name, Tipp, +/−, Schlucke) | `wette_gewonnen` / `wette_verloren` am Handy | zurück auf 1,00 |

`prefers-reduced-motion`: kein Zoom, kein Gleiten, kein Regen, kein Stoß, keine
3D-Szene. Die Effekte erscheinen als ruhiger Wechsel (Opacity ≤ 150 ms), die
Zeitachse und alle Texte bleiben identisch.

### Weitere Übergänge

| Übergang | Dauer | Bewegung |
| --- | --- | --- |
| Auktions-Zuschlag | 700 ms | Umschlag landet auf dem Tisch, Effekt-Karte rastet mit 8-px-Feder ein, Hammer bei 0 |
| Ausscheiden | 500 ms | Patrone erlischt, Name wird grau, Status „Wett-Jury“ |
| Runde → Auktion | 350 ms | Tisch räumt den Koffer nach links |
| GAME_OVER | 400 ms | Podium baut sich von Platz 3 nach Platz 1 auf |

„Sony Silk“ heißt hier: ruhige, gefederte Bewegungen unter 800 ms, keine
Endlos-Animation außer dem dezenten Lichtflackern (nur ohne reduzierte Bewegung),
kein Neon, kein Blau, Text nie unter 28 px am TV, Ziele nie unter 56 px am TV.

## E – Koffer-Wahrscheinlichkeiten und Umschlag-Pool

### Koffer-Gewichte

Basis: **GOLD 50, NIETE 30, SCHARF 20** (Summe 100). GOLD bleibt immer 50.
SCHARF wird gegen zu schnelle Eliminierung gedämpft, NIETE nimmt den Rest:

```
scharf = 20
wenn runde <= 1:                 scharf *= 0.55   (→ 11)
wenn minLebenLebende <= 1:       scharf *= 0.40   (bei 2 Leben: *= 0.75)
wenn Ø Leben der Lebenden <= 1,5: scharf *= 0.70
SCHARF = max(5, round(scharf))
NIETE  = 100 - 50 - SCHARF
```

Beispiele: Runde 1 mit 3 Spielern → 50 / 39 / 11. Ab Runde 2 normal → 50 / 30 / 20.
Ein Spieler mit einem Leben, alle anderen mit drei → 50 / 42 / 8. Ein Spieler mit
einem Leben und alle bei zwei Leben (Ø ≤ 1,5) → 50 / 44 / 6. Mindestwert 5.

`zieheKoffer(gewichte, rng)`: `r = rng() * 100`; `< GOLD` → GOLD, `< GOLD + NIETE`
→ NIETE, sonst SCHARF.

### Acht Schwarze Umschläge

Deck aus 8 Karten, zu Spielbeginn gemischt, jede Auktion zieht die nächste
(Auktion in Runde 3, 6, 9, 12, 15). Der Effekt ist am TV sichtbar, bevor geboten
wird. Höchstbietender zahlt sein Gebot an die Bank, der Effekt wirkt sofort.

| Nr. | Karte | Text am TV | Wirkung |
| --- | --- | --- | --- |
| 1 | `LEBEN` | Ein Leben dazu | +1 Leben (auch über 3 hinaus); Ausgeschiedene bleiben ausgeschieden |
| 2 | `DOPPELSCHADEN` | Doppelter Schaden | nächster scharfer Koffer kostet 2 Leben |
| 3 | `SCHULDENERLASS` | Schuldenerlass | nächste eigene Zahlung (Preis, Seitenwette, Gebot) bis 30.000 € frei |
| 4 | `DOPPELGOLD` | Doppelter Gold-Koffer | nächster GOLD bringt +100.000 € statt +50.000 € |
| 5 | `PANZER` | Panzer | nächster scharfer Koffer kostet kein Leben |
| 6 | `ZEHNT` | Zehnt | jeder andere zahlt 10.000 € an den Inhaber (höchstens sein Kontostand) |
| 7 | `GNADE` | Gnade | +25.000 € aus der schwarzen Kasse |
| 8 | `KONTER` | Konter | der nächste Preis, den der Inhaber als Geber zahlt, halbiert sich |

### Knappe UI-Texte

- KOFFER_INSIGHT: TV „Der Geber prüft den Koffer.“ · „Ziel wählen am Handy.“
  Handy Geber: „Du bist Geber. Tresor halten, dann Ziel wählen.“ · Ziel: „{Name} wählt ein Ziel.“
- OFFER_DECISION: TV „{Ziel}, deine Entscheidung.“ · „{Geber} drückt den Koffer.“
  Ziel: „Annehmen“ / „Zurückschieben“ · Preis: 10.000 bis 30.000 € in 5.000er-Schritten.
  Geber: „Selbst annehmen“ / „{Preis} € zahlen“.
  Seitenwette: „Wahrheit – Koffer trifft das Ziel“ / „Bluff – Koffer wird abgewehrt“.
- KOFFER_REVEAL: „Stille.“ → „Gold! +50.000 €“ / „Niete. 0 €“ / „Scharf. Ein Leben weg.“ /
  „Vernichtet. {Preis} € an {Ziel}.“
- AUCTION_ROUND: „Schwarzer Umschlag“ · „Geheime Gebote am Handy“ · „Zuschlag: {Name}, {Betrag} €“.
- ROUND_END: „Runde {n} vorbei.“ · „{Name} ist pleite: ein Leben weg.“
- GAME_OVER: „{Name} gewinnt.“ · „Vermögensrangliste“ · „Der Eiskalte“ · „Die Witwenmacherin“ · „Der Zocker“ · „Nochmal“.

## F – Balancing und Grenzfälle

### Spielzeit (Schätzung aus `lib/schwarzmarkt/balance.ts`, Monte-Carlo)

Eine Runde dauert im Normalfall: KOFFER_INSIGHT 10 s (endet beim Ziel-Wählen, meist
nach 4 bis 8 s) + OFFER_DECISION 15 s (endet bei Auflösung, meist nach 8 bis 15 s) +
KOFFER_REVEAL 4 s + ROUND_END 3,5 s ≈ 30 bis 35 s. Jede dritte Runde kommt eine
Auktion von 15 s + 3,5 s dazu.

| Spieler | STANDARD (3 Leben, bis einer lebt, max. 15 Runden) | BLITZ (2 Leben, 8 Runden) |
| --- | --- | --- |
| 3 | 2 bis 4 Runden aktiv, 60 bis 140 s; mit 2 Ausscheidungen 90 bis 180 s | 60 bis 170 s, oft Entscheidung über Geld |
| 5 | 4 bis 8 Runden, 130 bis 290 s | 90 bis 240 s |
| 8 | 6 bis 12 Runden, 200 bis 430 s | 120 bis 280 s |

Die genauen Messwerte stehen in `balance.test.ts` (deterministischer Seed,
2 000 Partien je Größe).

### Regeln und Grenzfälle

- **Start:** 100.000 € und 3 Leben (STANDARD) bzw. 75.000 € und 2 Leben (BLITZ).
  3 bis 8 Spieler. Start nur in der Lobby mit 3 bis 8 Spielern.
- **Rundenlimit:** STANDARD höchstens 15 Runden, BLITZ 8 Runden. Nach dem Limit
  gewinnt unter den Lebenden die höchste Summe (Gleichstand: mehr Leben, dann
  kleinerer Sitz). Ohne Lebende unmöglich (eine Person verliert je Runde höchstens
  Leben, nie alle gleichzeitig).
- **Letzter Lebender:** Bleibt am Ende von ROUND_END genau eine lebende Person übrig,
  gewinnt sie sofort, unabhängig vom Geld.
- **Gleichstand bei der Auktion:** Bei gleichem Höchstgebot gewinnt das früher
  abgegebene Gebot (`bei`, dann Reihenfolge). Jede Person kann ihr eigenes Gebot bis
  zum Ende des Fensters erhöhen; das letzte gültige Gebot zählt. Gebote sind
  5.000er-Schritte, mindestens 5.000, höchstens der eigene Kontostand (bei
  Schuldenerlass: Kontostand + 30.000, gedeckelt durch den Erlass).
- **Pleite-Regel (0 €):** Kontostände fallen nie unter 0. Wer 0 € hat, ist pleite:
  keine Seitenwette, kein Gebot, keine Preiszahlung (zahlt 0, Koffer wird trotzdem
  vernichtet). Bei ROUND_END verliert, wer 0 € hat, ein Leben (Insolvenz); bei 0
  Leben ist die Person ausgeschieden.
- **Ausscheiden:** 0 Leben → `ausgeschieden = true`. Ab dann nie mehr Geber oder Ziel,
  aber weiter voll bei Seitenwetten (Wett-Jury) und bei Auktionen dabei (mit eigenem
  Geld). Reihum überspringt Ausgeschiedene.
- **Timeout KOFFER_INSIGHT:** Wählt der Geber nicht innerhalb von 10 s, wählt der
  Server zufällig ein anderes lebendes Ziel; der Koffer bleibt derselbe.
- **Timeout OFFER_DECISION:** Entscheidet das Ziel nicht, gilt ANNEHMEN. Entscheidet
  der Geber nach einem Zurückschieben nicht, gilt ANNEHMEN (der Geber nimmt den
  Koffer selbst). Nach einem Zurückschieben bekommt der Geber bis zu 10 s
  Nachfrist; das Seitenwetten-Fenster bleibt bis zur Auflösung offen.
- **Seitenwetten:** Nur Unbeteiligte (nicht Geber, nicht Ziel; auch Ausgeschiedene).
  Eine Wette je Person und Runde, Einsatz 5.000, 15.000 oder 30.000 € (≤ Kontostand),
  Tipp WAHRHEIT (Koffer trifft das Ziel) oder BLUFF (Koffer trifft das Ziel nicht).
  Gewonnen: +Einsatz. Verloren: −Einsatz. Geheim bis KOFFER_REVEAL.
- **Auktion:** Jede dritte Runde (3, 6, 9, 12, 15) nach ROUND_END, bevor die nächste
  Runde beginnt. Kein Gebot → kein Zuschlag, Umschlag wandert zurück. Der Effekt
  wirkt sofort und sichtbar.
- **Trink-Edition:** Server zählt `schluckeGesamt` und `schluckeRunde`.
  Scharfer Koffer beim Opfer: 3. Als Geber beim Bluff erwischt (Koffer war NIETE oder
  SCHARF, Ziel schiebt zurück, Geber zahlt): 4. Falsche Seitenwette: 1 bei 5.000 €,
  2 bei 15.000 €, 2 bei 30.000 €. Obergrenze 8 Schlucke je Person und Runde; was
  darüber liegt, wird als `gedeckelt` gebucht und nicht gezählt.
- **MVP-Awards:** Der Eiskalte – am häufigsten nach einem Zurückschieben selbst
  angenommen. Die Witwenmacherin – am häufigsten einen scharfen Koffer als Geber
  zugestellt. Der Zocker – höchstes Gesamtvolumen an Seitenwetten. Nur vergeben,
  wenn der Wert > 0 ist; Gleichstand: höherer Kontostand, dann kleinerer Sitz.
- **Ungültige Aktionen:** falsche Rolle (403), falsche Phase oder schon entschieden
  (409), ungültige Werte (400). Jede Hand-Aktion ist ein Lebenszeichen.

## G – Anti-Cheat und Persistenz

- **`getClientView(raum, spielerId, now)`** ist die einzige Sicht-Ausgabe:
  - TV (`spielerId = null`): `art: "tv"`, kein `koffer`, kein `kofferGeheim`, keine
    Tipps, keine Einsätze, keine Gebote vor der Auflösung. Vor KOFFER_REVEAL ist
    `reveal = null`. Während der Auktion nur die Anzahl der Gebote, nicht die Höhe.
  - Handy: `art: "hand"` mit `me`. `kofferGeheim` wird nur für den Geber gesetzt und
    nur in KOFFER_INSIGHT/OFFER_DECISION (vor KOFFER_REVEAL); für alle anderen wird
    das Feld ganz weggelassen. Eigener Tipp und eigenes Gebot nur in `me`.
  - `wettenErgebnis` und `reveal` erscheinen erst ab KOFFER_REVEAL.
  - Unbekannte Spieler-Kennung → `null` (API 403).
- **Rollenprüfung im Server:** Jede Aktion wird gegen Rolle, Phase und Fenster
  geprüft (`WAEHLE_ZIEL` nur Geber in KOFFER_INSIGHT usw.). Beträge werden gegen
  feste Stufen und den aktuellen Kontostand validiert, nie gegen Client-Angaben.
- **Atomare Ablage:** `lib/runtime/persist.ts` schreibt erst in eine Temp-Datei und
  benennt sie dann um (`renameSync`). Datei: `data/runtime/schwarzmarkt.json`.
- **Wettlaufschutz:** Alle Übergänge laufen synchron im einen Node-Prozess. Jede
  Aktion arbeitet auf einer tiefen Kopie, die erst nach Erfolg gespeichert wird
  (Compare-and-set über `revision`). Timer planen sich nach jedem `store` neu
  (Mindestabstand 25 ms, keine 0-ms-Schleife). Hand-Aktionen sind über `actionId`
  idempotent (max. 200 Quittungen, älteste fliegen raus). Zwei gleichzeitige Wetten
  derselben Person: die erste gewinnt, die zweite bekommt 409.
- **Mehrprozess-Hinweis:** Wie NULLSTUNDE und KOPFGELD ist die Runtime auf einen
  App-Container ausgelegt (Docker-Compose).

## H – Bau- und Testplan (Phasen 1 bis 5)

Jede Phase endet mit `npx tsc --noEmit` = 0, `npm run build` = 0, Vitest grün,
Playwright grün und einem kleinen Commit mit Push.

| Phase | Inhalt | Abnahme |
| --- | --- | --- |
| 1 | Typen, Umschläge, Engine, Runtime, API, Lobby-Einbindung, TV-Einstieg | Vitest: Gewichte, Geheimhaltung, Timeouts, Auszahlung, Ausscheiden, Auktion, NOCHMAL; Lobby-Test; `/tv/schwarzmarkt` liefert Lobby mit Code |
| 2 | Verhandlungstisch am TV (2D + 3D nach Prüfung), Tresor am Handy, Handy in drei Zonen, Blickschutz | Playwright: 3 Spieler treten bei, Lobby, Start; Tresor nur beim Geber und nur beim Halten |
| 3 | Koffer-Duell, Zurückschieben, Seitenwetten, KOFFER_REVEAL mit 2 s Stille | Playwright: Zurückschieben + Geber zahlt → exakt umgebucht, Koffer ohne Schaden vernichtet; zwei Seitenwetten → Kontostände exakt; 0 Leben → ausgeschieden, Wette weiter möglich |
| 4 | Auktion, Trink-Edition, Web Audio, Vibration, MVP-Awards, NOCHMAL | Vitest: Trink-Buchung, Cap, Auktion, Awards; Playwright: Auktion mit Zuschlag, NOCHMAL startet neues Spiel |
| 5 | Sony-Silk-Härtung (kein `:has()`, Größen, Kontrast, kein Scrollen, reduced motion, 2D-Rückfall) und Abnahme `scripts/schwarzmarkt-spiel-check.mjs` | Playwright-Suite grün, Messwerte im Bericht, Screenshots gesichtet |

### Pflicht-Szenarien („Wenn ich …, und …, dann sieht der andere …“)

1. **KOFFER_INSIGHT:** Wenn ich als Geber den Tresor halte, und der Koffer ist GOLD,
   dann sehe nur ich den Inhalt – kein anderes Handy und nicht der TV.
2. **Zurückschieben + ZAHLEN:** Wenn das Ziel ZURÜCKSCHIEBEN mit Preis wählt, und der
   Geber zahlt, dann ist der Betrag exakt vom Geber zum Ziel umgebucht, der Koffer ist
   ohne Schaden vernichtet, und niemand verliert ein Leben.
3. **Seitenwetten:** Wenn zwei Unbeteiligte auf WAHRHEIT und BLUFF setzen, und der
   Koffer trifft das Ziel, dann sind nach KOFFER_REVEAL beide Kontostände exakt richtig.
4. **0 Leben:** Wenn ein Spieler bei SCHARF sein letztes Leben verliert, und die
   nächste Runde beginnt, dann ist er nicht mehr Geber oder Ziel, kann aber weiter
   Seitenwetten setzen; seine Wette zählt und wird ausgezahlt.
