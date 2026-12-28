# NULLSTUNDE – Komplettplan (Blöcke A bis H)

Branch `freebuff/stand-2026-12-22`, Ausgangsstand `24db6dd` (KOPFGELD fertig).
NULLSTUNDE ist das nächste TV-Spiel für HausBoard: ein kalter Messing-Tresor,
eine Gruppe mit sich ergänzenden Hinweisen, ein oder zwei verdeckte Saboteure.
Niemand scheidet aus. Eine Runde dauert 3 bis 5 Minuten, danach folgt das
Protokoll Zeile für Zeile.

## A – Repo-Abgleich und Integration

### Wiederverwendet (unverändert)

| Baustein | Ort | Nutzung |
| --- | --- | --- |
| Lobby-Dienst | `lib/lobby/service.ts` | `openLobby(tvId, "nullstunde")`, `currentLobby`, `closeLobby`, `controlLobby` (Trennen) |
| Verbinden-Code | `lib/connect/*`, `/verbinden` | 4-stelliger Code, QR, Gast-Sitzung, `redeemConnectCode`, `resolveBinding` |
| Bühnenhülle | `app/tv/layout.tsx`, `tv-*.css`, `TvKeyart`/`useTvFocus` | TV-Rahmen, Farbtasten, Zurück-Taste, Fokusführung |
| Live-Transport | Muster aus `app/api/kopfgeld/[code]/{state,events}` | SSE + ruhiger Poll als Sicherheitsnetz |
| Ablage | `lib/runtime/persist.ts` (`loadJson`, `saveJson`) | `data/runtime/nullstunde.json`, atomar über temp+rename |
| Handy-Rahmen | `app/verbinden`, `ConnectBoundBar`, `Welcome` | Beitritt, „Neuer Code“, „Trennen“ |
| Audio-Muster | `components/kopfgeld/kfKlang.ts` | eigenes Modul `lib/nullstunde/audio.ts` (Web Audio, keine Dateien) |

### Neue Module

- `lib/nullstunde/types.ts` – reine Typen, Konstanten, Zeitwerte.
- `lib/nullstunde/hinweise.ts` – Hinweis-Generator, Regelprüfung, Backtracking-Solver,
  Saboteur-Aufträge (14 Stück), Textformen für TV-Protokoll und Handy.
- `lib/nullstunde/engine.ts` – reine Zustandsmaschine (createRoom, addPlayer,
  startRound, applyAction, advance, getClientView) ohne Node-Importe.
- `lib/nullstunde/runtime.ts` – Raum-Registry, Timer, SSE-Listener, Ablage,
  Beitritt/Verlassen, Sichtabruf mit Lebenszeichen.
- `lib/nullstunde/server.ts` – Aktionsparser, Spieler-Kennung aus dem Viewer.
- `lib/nullstunde/audio.ts` – Web-Audio-Synthese und Vibration (Handy + TV).
- `components/nullstunde/*` – `NullstundeTvApp`, `NullstundeTresor` (2D-Bühne),
  `NullstundeTresor3D` (WebGL nur nach Prüfung, dynamisch geladen),
  `NullstundeHand`, `NullstundeSymbole` (SVG), `useNullstundeRoom`,
  `nullstunde-tv.css`, `nullstunde-handy.css`.
- `app/tv/nullstunde/page.tsx` – TV-Einstieg, öffnet die Lobby selbst.
- `app/nullstunde/[code]/page.tsx` – Handy-Seite (Beitritt, Reconnect).
- `app/api/nullstunde/new/route.ts` – TV: frische Lobby (wie `/api/kopfgeld/new`).
- `app/api/nullstunde/[code]/action/route.ts` – Handy-Aktionen.
- `app/api/nullstunde/[code]/action/tv/route.ts` – TV-Aktionen (Einstellungen, Start, NOCHMAL).
- `app/api/nullstunde/[code]/state/route.ts` – Schnappschuss (`?view=tv|play`).
- `app/api/nullstunde/[code]/events/route.ts` – SSE-Kanal (`?view=tv|play`).
- `scripts/nullstunde-spiel-check.mjs` – Playwright-Abnahme.
- Tests: `lib/nullstunde/{hinweise,engine,runtime,balance}.test.ts`,
  `lib/lobby/nullstunde.test.ts`.

### Gezielte Erweiterungen in gemeinsamen Dateien (KOPFGELD bleibt unberührt)

| Datei | Änderung |
| --- | --- |
| `lib/connect/code.ts` | `ConnectKind` und `ConnectContext` um `"nullstunde"` erweitern, Titel „Nullstunde“ |
| `lib/connect/server.ts` | Zweig `kind === "nullstunde"`: Beitritt, Lebenszustand, Verlassen |
| `lib/lobby/kinds.ts` | `"nullstunde"` in `LOBBY_KINDS`, `nullstunde: NullstundeTvSicht \| null` in `LobbyView` |
| `lib/lobby/service.ts` | Zweige für Öffnen, Suchen, Schließen, Trennen, Sicht |
| `components/connect/TvConnectHost.tsx` | `/tv/nullstunde` zeigt Code und QR selbst |
| `next.config.ts` | no-store für `/api/nullstunde/:path*`, `/nullstunde/:path*`, `/tv/nullstunde` |
| `app/tv/spiele/page.tsx` | Spiele-Karte „Nullstunde“ mit Keyart und Status |

### Start, Reconnect, NOCHMAL

- **Start:** `/tv/nullstunde` öffnet `openLobby(tvId, "nullstunde")`; der Code ist
  zugleich Raum- und Connect-Code. Der TV-Knopf „Runde starten“ ist ab 3 und bis
  8 Spielern aktiv. Der Server mischt Rollen, zieht den Code, erzeugt Hinweise
  und Aufträge und geht in `DOSSIER_DEAL` (10 s).
- **Reconnect:** Jede Person behält ihre Kennung (`p:<personId>` oder
  `g:<sessionId>`). Ein Neuladen der Handy-Seite holt dieselbe Sicht mit Rolle,
  Hinweisen und Auftrag. Ein getrennter Inhaber eines Zugriffs verliert ihn;
  Hinweise eines getrennten Loyalisten gehen still an einen verbundenen
  Loyalisten (nie an den TV, nie an einen Saboteur). Der TV findet seine Lobby
  über `currentLobby(tvId)` wieder.
- **NOCHMAL:** TV-Aktion `NOCHMAL` (nur in `ENDE`): neue Rollen, neuer Code, neue
  Hinweise und Aufträge, Sicherungen voll, Sperren und Zugriff zurückgesetzt,
  `runde + 1`, zurück in `DOSSIER_DEAL`. Der Schluck-Zähler (Trink-Edition)
  läuft über Runden weiter. Raum-Code und Handy-Verbindungen bleiben.

## B – Assets und Art Direction

Palette: `#0b0d10` (Tiefe), `#c9a227` (Messing), `#f2efe9` (warmes Licht),
`#9aa3ad` (kaltes Grau). Kein Neon, kein Blau, keine Emojis. Einzige Ausnahme:
der Tresor-Fehler als abgedunkeltes warmes Alarmlicht (`#b5541c`-Ton, nur
über der Bühne, nie als Textfarbe).

### Keyarts (KI-erzeugt, von Freebuff am 2026-12-28 erstellt, JPG q3)

| Zweck | Datei | Format |
| --- | --- | --- |
| TV-Menü / Spiele-Karte | `public/art/keyart/start/spiele/nullstunde.jpg` (Kopie von `nullstunde-menue.jpg`) | 1392 × 752 |
| Tresor-Bühne (Hintergrund, Tor geschlossen) | `public/kulissen/nullstunde/nullstunde-tresor.jpg` | 1392 × 752 |
| Lockdown / Alarm | `public/kulissen/nullstunde/nullstunde-lockdown.jpg` | 1392 × 752 |
| Tresor-Öffnung (Loyalisten-Sieg) | `public/kulissen/nullstunde/nullstunde-oeffnung.jpg` | 1392 × 752 |
| Kartenrücken Loyalisten | `public/kulissen/nullstunde/nullstunde-karte-loyalist.jpg` | 832 × 1248 |
| Kartenrücken Saboteur | `public/kulissen/nullstunde/nullstunde-karte-saboteur.jpg` | 832 × 1248 |

### Keyart-Prompts (Wortlaut)

Alle Prompts nennen die Palette ausdrücklich und verbieten Text, Menschen,
Neon und Blau.

1. **TV-Menü:** „Cinematic AAA game key art, 16:9. A massive cold industrial
   bank vault door made of dark brass and blackened steel standing in a
   near-black basement chamber. Palette strictly: near-black #0b0d10, brass gold
   #c9a227, warm ivory light #f2efe9, cold grey #9aa3ad. Four heavy combination
   dials on the door, three glowing brass fuse indicators beside it. Thin shafts
   of warm light cut through dust and haze. Moody chiaroscuro, volumetric
   light, photorealistic, ultra detailed, no people, no text, no letters, no
   numbers, no neon, no blue.“
2. **Tresor-Bühne:** „Cinematic game environment art, 16:9. Close frontal view
   of a colossal antique brass vault door with four large numbered-looking
   combination dials (no readable characters), riveted steel frame, heavy
   bolts, a row of three brass fuse cartridges mounted beside the lock. Dark
   concrete room, warm brass key light from the left, deep shadows, dust
   motes. Strict palette: black #0b0d10, brass gold #c9a227, ivory #f2efe9,
   grey #9aa3ad. Photorealistic, dramatic, no people, no text, no neon, no
   blue.“
3. **Lockdown/Alarm:** „Cinematic game art, 16:9. A locked-down vault chamber
   in a state of alarm: heavy steel bolts slammed shut across a brass vault
   door, one dim warm amber alarm lamp casting deep orange-gold light through
   haze, dark machinery silhouettes, smoke. Palette strictly: near-black
   #0b0d10, brass gold #c9a227, ivory #f2efe9, grey #9aa3ad, plus dim warm
   alarm amber. Tense, dramatic, photorealistic, no people, no text, no neon,
   no blue, no red neon.“
4. **Tresor-Öffnung:** „Cinematic game art, 16:9. A giant brass vault door
   opening a hand's width, brilliant warm ivory and gold light pouring out
   through the widening seam, dust and haze glowing, dark blackened steel
   walls around it, dramatic rim lighting. Palette strictly: near-black
   #0b0d10, brass gold #c9a227, warm ivory #f2efe9, grey #9aa3ad.
   Photorealistic, awe-inspiring, no people, no text, no neon, no blue.“
5. **Kartenrücken Loyalisten:** „Vertical game card back illustration, 2:3. A
   stern ancient brass key emblem engraved on dark blackened steel plate with
   riveted corners and thin gold filigree border, subtle warm light from above,
   heraldic and noble, secret society dossier cover. Strict palette: near-black
   #0b0d10, brass gold #c9a227, warm ivory #f2efe9, grey #9aa3ad.
   Photorealistic metal texture, no text, no letters, no numbers, no people, no
   neon, no blue.“
6. **Kartenrücken Saboteur:** „Vertical game card back illustration, 2:3. A
   cracked brass gear with a slender dagger-like crack splitting it, engraved
   on dark blackened steel plate, riveted corners, thin gold filigree border,
   faint ember glow from inside the crack, sinister and secretive. Strict
   palette: near-black #0b0d10, brass gold #c9a227, warm ivory #f2efe9, grey
   #9aa3ad. Photorealistic metal texture, no text, no letters, no numbers, no
   people, no neon, no blue.“

Herkunft, Größen, SHA-256 und Abrufdatum stehen in `docs/asset-herkunft.md`.

### SVG-Symbole (`components/nullstunde/NullstundeSymbole.tsx`, `currentColor`)

| Symbol | Name | Verwendung |
| --- | --- | --- |
| Zylinder | `ZylinderSymbol` | Stelle am Schloss, Fortschritt, Protokoll |
| Sicherung | `SicherungSymbol` | Sicherungen 3/3 bzw. 2/2 am TV und Handy |
| Lockdown | `LockdownSymbol` | Lockdown-Knopf, Abstimmung, Alarm |
| Eingabe-Schloss | `EingabeSchlossSymbol` | Zugriff übernehmen, Tastatur |
| Abzeichen | `AbzeichenSymbol` | Rolle im Dossier, Protokoll |
| Riss | `RissSymbol` | Saboteur, falsche Ziffer, Alarm |

Alle Symbole sind dekorativ (`aria-hidden`), die Bedeutung trägt immer Text.

## C – Audio und Haptik

`lib/nullstunde/audio.ts`, reine Web-Audio-Synthese (Sinus, Dreieck, gefiltertes
Rauschen), keine Dateien. Je Signal höchstens 710 ms (Summe der Teiltöne), Gain ≤ 0,065. Ton startet
erst nach einer echten Geste (`armKlang`). Ein Schalter („Ton an“ / „Ton aus“,
`localStorage` `nullstunde:stumm`) stellt Ton und Vibration gemeinsam stumm und
ist unabhängig von `prefers-reduced-motion`. Eintrag in `AUDIO_CREDITS.md`.

| Signal | Wann | Klang (Web Audio) | Vibration (ms) | Ort |
| --- | --- | --- | --- | --- |
| `tick` | letzte 10 s jeder Sekunde (TV + Handy) | Dreieck 880 Hz, 45 ms, Gain 0,030 | – | TV, Handy |
| `stahlriegel` | richtige Ziffer | Sinus 147 Hz 90 ms → Rauschimpuls 1400→300 Hz 70 ms → Dreieck 294 Hz 160 ms (Basis + Quinte), Gain ≤ 0,060 | `[35, 40, 90]` | TV, Handy (nur Eingebender) |
| `subbassalarm` | falsche Ziffer | Sinus 55 Hz 420 ms mit Hüllkurve, zweiter Sinus 82 Hz 180 ms, Gain 0,065 | `[90, 60, 90, 60, 180]` | TV, Handy (nur Eingebender) |
| `lockdown` | Lockdown ausgelöst / Abstimmung startet | Dreieck 110 Hz 140 ms + 110 Hz 140 ms (Abstand 170 ms) + Sinus 165 Hz 220 ms | `[60, 50, 60]` | TV, Handy alle |
| `herzschlag` | unter 30 s Restzeit, im Takt von 1000 ms | Sinus 52 Hz 70 ms + Sinus 48 Hz 60 ms nach 140 ms, Gain 0,050 | – | TV |
| `tresor_oeffnung` | Code vollständig / Loyalisten-Sieg | Sinus 196 → 262 → 330 → 392 Hz, je 150 ms, letzter Ton 320 ms, Gain ≤ 0,055 | `[40, 60, 140]` | TV, Handy alle |
| `protokoll_klick` | jede Protokollzeile erscheint | Dreieck 520 Hz 28 ms, Gain 0,022 (Handy: Sinus 660 Hz 24 ms, Gain 0,020) | – | TV, Handy |

Zusätzlich: `sieg` (kurzes Dreiklang-Motiv für Saboteur-Sieg, tief, 131/165/196 Hz),
`gesperrt` (zwei fallende Dreiecktöne 247→196 Hz) für den gesperrten Unschuldigen
und `beitritt` (Sinus 392 Hz 60 ms) für ein neues Dossier. Alle Werte stehen als
Tabelle in `audio.ts` und sind damit auditierbar.

## D – VFX, Kamera, Timing (Millisekunden)

| Übergang | Dauer | Ablauf |
| --- | --- | --- |
| Dossier-Austeilung → Tresor | 10 000 ms | TV: Karten fliegen nicht, sondern 3 Kartenrücken leuchten nacheinander (0/180/360 ms), dann Fortschrittsbalken; Handy: Halte-Hinweis pulsiert ab 0 ms, Rolle erscheint erst beim Halten |
| Zugriff übernehmen | 180 ms | Knopf füllt sich von unten (Messing), TV-Zylinderring dreht +12° und hält den Namen 10 000 ms |
| Richtig | 120 ms | Messing-Licht 0 → 100 %, Kamera-Zoom 1,00 → 1,045 in 700 ms (Ease-out), Ziffer dreht in 420 ms ein, +15 s-Zeile blendet 0–350 ms ein, hält 1 400 ms |
| Falsch | 90 ms | Alarmlicht-Flackern 4 Impulse (0, 110, 230, 360 ms, je 70 ms Abfall), Shake 3 px/42 ms, Sub-Bass 420 ms, Sicherung erlischt mit 260 ms Glimmen, Kamera-Zoom 1,00 → 0,975 in 500 ms |
| Lockdown startet | 260 ms | Alarmlicht dauerhaft auf 18 % Helligkeit, Timer friert ein (Ziffernfarbe wechselt auf Grau), Vorhang 260 ms |
| Abstimmung endet | 420 ms | Enthüllung: Name + Ergebnis erscheinen nach 420 ms; Entlarvt: Tresor-Öffnung; Gesperrt: Abzeichen zerfällt (Riss-Symbol blendet 300–700 ms ein) |
| Protokoll-Zeilen | 380 ms je Zeile | Zeile fährt 12 px nach oben ein und blendet ein, ab 60 ms Ruhe; `protokoll_klick` je Zeile; „NOCHMAL“ erscheint nach der letzten Zeile + 500 ms |
| NOCHMAL | 600 ms | Alte Bühne blendet 400 ms aus, neue Kartenrücken 400–600 ms ein |
| Timer unter 30 s | 1 000 ms Takt | Puls des Messingrahmens 1,0 → 1,015 → 1,0, Herzschlag |

- **3D-Zoom:** Die TV-Bühne nutzt eine CSS-3D-Ebene (`perspective: 1400px`,
  `translateZ`, `rotateX`), kein WebGL nötig. Zusätzlich wird eine WebGL-Szene
  (`NullstundeTresor3D`, react-three-fiber) **nur** dynamisch geladen, wenn
  `canvas.getContext("webgl2" | "webgl")` erfolgreich ist und
  `prefers-reduced-motion` nicht gesetzt ist. Die 2D-Bühne ist gleichwertig:
  gleiche Information (Zylinder, Ziffern, Sicherungen, Zugriff, Fristen), kein
  Inhalt hängt an 3D.
- **`prefers-reduced-motion: reduce`:** keine Shakes, keine Zooms, keine
  Blink-Animationen, keine automatische Protokoll-Taktung mit Bewegung (Zeilen
  erscheinen mit 0 ms Versatz ohne Übergang, weiterhin nacheinander per Klick
  oder mit ruhigem 120-ms-Takt), kein 3D. Alarm bleibt als statische warme
  Fläche sichtbar, Information geht nie verloren.
- **Sony Silk:** kein `:has()`, keine Scrollcontainer im Spiel, TV-Schrift
  mindestens 28 px, TV-Ziele mindestens 56 px, Handy-Schrift mindestens 16 px,
  Handy-Ziele mindestens 44 px, Textkontrast ≥ 4,5:1 auf `#0b0d10`
  (Messing 7,9:1, Warmweiß 15,8:1, Grau 7,6:1).

## E – Hinweis-Generator und Solver (`lib/nullstunde/hinweise.ts`)

- **Code:** 4 (STANDARD) oder 5 (ESKALATION) Ziffern 0–9, alle verschieden
  (macht Ordnungs- und Vergleichshinweise sauber und eindeutig). 10·9·8·7 = 5 040
  bzw. 30 240 mögliche Codes, gleichverteilt gezogen (Fisher-Yates).
- **Hinweistypen** (jeder Hinweis ist eine reine Regel + zwei Texte):
  - `EXAKT`: „Zylinder 2 ist 7.“ – Regel `pos = wert`.
  - `PARITAET`: „Zylinder 3 ist gerade.“ – Regel `pos % 2 = 0/1`.
  - `VERGLEICH`: „Zylinder 1 ist größer als Zylinder 2.“ – `a > b` oder `a < b`.
  - `SUMME`: „Zylinder 1 und 2 ergeben zusammen 9.“ oder „Alle Zylinder ergeben
    zusammen 21.“ – Summe über 2 oder alle Stellen.
  - `DIFFERENZ`: „Zylinder 3 liegt um 2 neben Zylinder 4.“ – `|a − b| = d` (d ≥ 1).
  - `AUSSCHLUSS`: „Zylinder 2 ist weder 5 noch 9.“ – zwei verbotene Werte.
  - `REIHENFOLGE`: „Zylinder 1 < Zylinder 2 < Zylinder 4.“ – echte Kette ab 3
    Stellen aufsteigend; in ESKALATION ist mindestens ein Reihenfolge-Hinweis
    Pflicht („zusätzliche Reihenfolge-Regel“), in STANDARD möglich.
- **Erzeugung:** Alle wahren Kandidaten zum Code werden gebaut und gemischt. In
  ESKALATION kommt zuerst eine zufällige Reihenfolge-Kette in den Kern, sonst
  ein zufälliger Start-Hinweis. Dann wird Hinweis für Hinweis gezogen und nach
  jeder Zugabe der Solver befragt. Sobald der Solver **genau eine** Lösung
  findet, ist der Kern fertig. Danach werden – falls nötig – weitere wahre
  Hinweise ergänzt, bis es mindestens so viele Hinweise wie Loyalisten gibt.
  Die Hinweise werden gemischt und reihum an die Loyalisten verteilt (jeder
  Loyalist hat mindestens einen, bei mehr Hinweisen als Loyalisten einzelne
  zwei). Saboteure erhalten keine Hinweise.
- **Solver:** Backtracking über die Stellen (0–9), mit Vorwärtsprüfung je
  Stelle sobald alle beteiligten Stellen belegt sind (EXAKT, PARITAET,
  AUSSCHLUSS sofort; VERGLEICH, SUMME, DIFFERENZ, REIHENFOLGE sobald ihre
  Stellen gesetzt sind). Zählt Lösungen bis zur Grenze 2. Vor jeder Runde wird
  `zaehleLoesungen(kern, N).anzahl === 1` geprüft; ist das je nicht der Fall,
  wirft der Generator und die Runtime zieht neu (Backtracking vor Rundenstart).
- **Texte:** Jeder Hinweis hat `text` (Protokoll, ruhig, ausgeschrieben) und
  `textKurz` (Handy, ≤ 44 Zeichen, z. B. „Zylinder 2 ist 7.“ / „Zyl. 1+2 = 9.“).
  Die TV-Sicht enthält nie Hinweistexte, erst das Protokoll.
- **Saboteur-Aufträge (14):** BRANDSTIFTER (2 Sicherungen), FALSCHE HAND (1
  falsche Ziffer selbst), ZWEITE HAND (2 falsche selbst), STILLE HAND (1 richtige
  selbst + 1 Sicherung weg), ZAUNPFOSTEN (Unschuldiger gesperrt), KALTES BLUT
  (eigener Lockdown sperrt Unschuldigen), UNENTDECKT (nicht entlarvt), UHRENTOD
  (Zeit läuft ab), KNALL (Tresor explodiert), SCHWEIGEND (keine Eingabe, nicht
  entlarvt), ZWEIFEL (2 Stimmen gegen andere), LETZTE HAND (letzte falsche
  Ziffer selbst), RENNEN (Saboteur-Sieg unter 90 s), SABOTEUR-SIEG (Sieg).
  Bei zwei Saboteuren erhalten beide verschiedene Aufträge. Jeder Auftrag wird
  am Rundenende gegen die Fakten geprüft und im Protokoll als erfüllt/nicht
  erfüllt gezeigt.

## F – Balancing und Sonderfälle

### Gewinnquoten (Monte-Carlo-Modell, `lib/nullstunde/balance.ts`)

Modell je Partie: Ein Zugriff dauert im Mittel 4 s bis zur Übernahme plus
Gehzeit; ein Loyalist gibt mit Wahrscheinlichkeit `pL` die richtige Ziffer ein
(er hat sie aus den Hinweisen abgeleitet), sonst eine zufällige der 10 Ziffern;
ein Saboteur gibt mit `pS` absichtlich falsch ein, sonst richtig. Nach je 10 s
Übernahme folgt die nächste Übernahme. Wer übernimmt, wird zufällig unter den
verbundenen Spielern gezogen. Ein Lockdown wird nach zwei Fehlversuchen
ausgelöst und trifft den Saboteur mit Wahrscheinlichkeit `treffer` (sonst einen
Unschuldigen, der dann nicht mehr eingibt). Parameter STANDARD: pL = 0,86,
pS = 0,55; ESKALATION: pL = 0,80, pS = 0,6. 3 000 Partien je Spielerzahl und
Schwierigkeit. Die gemessenen Zahlen stehen unten und im Test `balance.test.ts`
(Ergebnis wird dort ausgegeben und geprüft, dass sie im Rahmen bleiben).

| Spieler | Saboteure | STANDARD Loyalisten-Sieg | ESKALATION Loyalisten-Sieg |
| --- | --- | --- | --- |
| 3 | 1 | 78,2 % (2 347 / 3 000) | 34,3 % (1 030 / 3 000) |
| 4 | 1 | 84,4 % (2 531 / 3 000) | 42,1 % (1 263 / 3 000) |
| 6 | 2 | 77,3 % (2 320 / 3 000) | 35,5 % (1 065 / 3 000) |
| 8 | 2 | 84,3 % (2 529 / 3 000) | 42,3 % (1 268 / 3 000) |

Lesart: STANDARD ist loyalistenfreundlich (79 bis 84 %), ESKALATION mit fünf
Zylindern, zwei Sicherungen und 2:00 kippt klar zum Saboteur (34 bis 42 %).
Mehr Spieler mit zwei Saboteuren statt einem verändern die Quote kaum, weil
sich Trefferchance im Lockdown (mehr Verdächtige) und Saboteur-Anteil an den
Eingaben ungefähr ausgleichen. Die Trefferwahrscheinlichkeit im Lockdown ist
je Spielerzahl gesetzt (3 → 0,35; 4 → 0,38; 6 → 0,50; 8 → 0,48).

### Sonderfälle

- **Gleichzeitige Eingabe:** Alle Übergänge laufen synchron im einen Prozess.
  `EINGABE ÜBERNEHMEN` gewinnt genau eine Person (erste Anfrage setzt
  `zugriff`, jede weitere wird mit 409 abgelehnt). Zwei Ziffern gleichzeitig
  vom selben Inhaber: Die erste setzt `zugriff = null`, die zweite wird als
  „kein Zugriff“ abgelehnt. `actionId` macht Wiederholungen idempotent.
- **10-s-Timeout:** Der Zugriff endet nach 10 000 ms ohne Eingabe, ohne Strafe,
  die nächste Person kann übernehmen. Der Timer des Tresors läuft weiter.
- **10-s-Dossier:** Nach 10 000 ms startet `TRESOR_ACTIVE` automatisch, auch
  wenn niemand ein Dossier gehalten hat.
- **Gleichzeitiger Lockdown:** Nur der erste `TRIGGER_LOCKDOWN`-Aufruf zählt;
  jeder Spieler hat 1 Lockdown je Runde, danach wird mit 409 abgelehnt. Der
  laufende Zugriff verfällt beim Start der Abstimmung (keine Strafe).
- **Abstimmungs-Gleichstand:** Mehrheit heißt strikt mehr als die Hälfte der
  verbundenen Spieler (`floor(n/2)+1`). Erreicht niemand die Mehrheit, ist das
  Ergebnis `GLEICHSTAND` (bei gleicher Spitzenzahl) oder `KEINE_MEHRHEIT`; es
  wird niemand gesperrt, der Timer läuft mit der eingefrorenen Restzeit weiter,
  der auslösende Lockdown ist verbraucht. Eine Abstimmung endet sofort, sobald
  eine Mehrheit rechnerisch feststeht, spätestens nach 30 000 ms.
- **Letzte Sicherung bei 0:00:** Eine Aktion mit `now <= deadline` wird noch
  angenommen; erst `now > deadline` beendet die Runde durch Zeitablauf. Eine
  falsche Ziffer mit der letzten Sicherung bei `now <= deadline` lässt den
  Tresor explodieren (`TRESOR_EXPLODIERT`), die Zeitablauf-Prüfung greift erst
  danach. Beide Fälle sind Saboteur-Sieg, der Protokollgrund ist eindeutig.
- **Verbindungsabbruch eines Hinweis-Trägers:** Meldet sich ein Loyalist
  30 000 ms nicht (jeder Sichtabruf ist ein Lebenszeichen), gilt er als
  getrennt. Seine Hinweise gehen still an den verbundenen Loyalisten mit den
  wenigsten Hinweisen; gibt es keinen, bleiben sie bei ihm. Kein Hinweistext
  erscheint je am TV. Sein Zugriff verfällt sofort. Kehrt er zurück, ist er
  wieder verbunden (ohne Anspruch auf die weitergegebenen Hinweise).
- **Verbindungsabbruch des Inhabers:** Zugriff wird sofort frei, keine Strafe.
- **Trink-Obergrenzen:** Je Spieler und Runde höchstens 10 Schlucke
  (`NULLSTUNDE_TRINK_CAP_PER_ROUND`). Was darüber hinaus anfiele, wird als
  „gedeckelt“ vermerkt und nicht gezählt. Der Gesamt-Zähler läuft über Runden
  und wird serverseitig geführt; das Protokoll nennt je Person die Posten.
- **Lobby-Regeln:** 3 bis 8 Spieler; 3–5 → 1 Saboteur, 6–8 → 2 Saboteure.
  Einstellungen nur in der Lobby. Späte Beitritte nach Start werden abgelehnt
  (bestehende Spieler kommen per Reconnect zurück).

## G – Anti-Cheat und Persistenz

- **`getClientView(state, playerId, now)`** ist die einzige Quelle für beide
  Oberflächen. Die TV-Sicht (`playerId = null`) enthält: Phase, Zeiten,
  Einstellungen, Spielerliste (Name, Sitz, verbunden, gesperrt, ggf. Schluck-
  Gesamt), Sicherungen, aufgedeckte Ziffern, Zugriff-Inhaber, Lockdown-Status
  (nur Anzahl Stimmen), letzte Wirkung (RICHTIG/FALSCH ohne Ziffer) und ab
  `PROTOKOLL_REVEAL` das vollständige Protokoll. Sie enthält **nie** Rollen,
  Hinweise, Aufträge, Stimmen einzelner Personen oder eingegebene Ziffern vor
  dem Protokoll. Die Hand-Sicht enthält zusätzlich nur die eigenen Daten
  (`me.rolle`, `me.hinweise`, `me.auftrag`). Das Protokoll erscheint in beiden
  Sichten erst in `PROTOKOLL_REVEAL`/`ENDE` (dann ist die Runde vorbei).
- **Server-Autorität:** Code, Hinweise, Rollen, Aufträge, Timer, Eingabeprüfung,
  Abstimmung und Protokoll leben nur auf dem Server. Der Client sendet nur
  Aktionsnamen, Ziffer 0–9, Ziel-Kennung und `actionId`. Jede Aktion wird gegen
  Phase, Akteur, Zugriff, Sperre und Frist geprüft; Fehler kommen als 409 mit
  klarem Text, nie mit Geheimnis.
- **Aktions-Whitelist:** `parseNullstundeAktion` verwirft unbekannte Typen,
  Nicht-Ganzzahlen und fremde Felder; Längen sind begrenzt.
- **Persistenz:** `data/runtime/nullstunde.json` (`{ version: 1, rooms: [...] }`)
  über `saveJson` (temp-Datei + `rename`, atomar). Jeder Zustandswechsel
  schreibt sofort. Beim ersten Zugriff wird hydratisiert; abgelaufene Räume
  (2 h ohne Aktivität) werden verworfen. Schreibvorgänge sind synchron, damit
  zwei Anfragen im selben Prozess nie verschränkt schreiben.
- **Rennschutz:** Raumänderungen arbeiten auf einer tiefen Kopie und werden
  erst nach Erfolg gespeichert (Compare-and-set über `revision`). Der Timer
  plant sich nach jedem `store` neu und kann minimal zu früh feuern, ohne in
  eine 0-ms-Schleife zu laufen (Mindestabstand 25 ms). Idempotenz über
  `verarbeiteteAktionen` (max. 200 Einträge, älteste fliegen raus).
- **Mehrprozess-Hinweis:** Wie KOPFGELD ist die Runtime auf einen Node-Prozess
  ausgelegt (Docker-Compose startet einen App-Container). Ein zweiter Prozess
  würde eigene Räume halten; das ist außerhalb dieses Auftrags (Server/Docker
  bleiben unberührt).

## H – Bau- und Testplan (Phasen 1 bis 5)

Jede Phase endet mit `npx tsc --noEmit` = 0, `npm run build` = 0, Vitest grün,
Playwright grün und einem kleinen Commit mit Push.

| Phase | Inhalt | Abnahme |
| --- | --- | --- |
| 0 | Plan, Keyarts, `asset-herkunft.md`, Symbole | Dateien vorhanden, Hashes notiert |
| 1 | Typen, Hinweis-Generator + Solver, Engine, Runtime, API, Lobby-Einbindung, TV-Einstieg | Unit-Tests inkl. Fuzz über 1 000 Partien (immer genau eine Lösung, nie widersprüchlich); Lobby-Test; `/tv/nullstunde` liefert Lobby mit Code |
| 2 | TV-Tresor-Bühne (2D + 3D nach Prüfung), Timer, Zylinder, Sicherungen; Handy in drei Zonen mit Halte-Dossier | Playwright: 4 Spieler starten, genau 1 Saboteur, 3 Loyalisten; keine fremden Rollen/Hinweise in der API; Blickschutz per Halten |
| 3 | Zugriff, Eingabe 0–9, Effekte, Lockdown-Abstimmung mit Einfrieren und Sperre | Playwright: gleichzeitige Übernahme → genau einer; falsche Ziffer → Sicherung weniger, Eintrag erst im Protokoll; Lockdown-Mehrheit auf Saboteur → sofort LOYALISTEN_SIEG |
| 4 | Protokoll-Enthüllung Zeile für Zeile, Trink-Abrechnung, Web Audio, Vibration, NOCHMAL | Vitest Trink-Buchung und Cap; Playwright: Protokoll sichtbar, NOCHMAL startet neue Runde mit neuem Code; `AUDIO_CREDITS.md` |
| 5 | Sony-Silk-Härtung (kein `:has()`, Größen, Kontrast, kein Scrollen, reduced motion) und E2E-Abnahme `scripts/nullstunde-spiel-check.mjs` | Playwright-Suite grün, Messwerte im Bericht, Screenshots gesichtet |

### Pflicht-Szenarien (Vitest und Playwright)

1. **Wenn** 4 Spieler starten, **und** der Server die Rollen zieht, **dann** sieht
   der TV genau einen Saboteur und drei Loyalisten im Protokoll, und kein
   Client sieht fremde Rollen oder Hinweise in der API-Antwort (erst recht nicht
   der TV vor dem Protokoll).
2. **Wenn** zwei Spieler gleichzeitig `EINGABE ÜBERNEHMEN` drücken, **und** die
   Anfragen den Server erreichen, **dann** sieht genau einer den Zugriff (10 s),
   der andere „Jemand anderes hat gerade den Zugriff“.
3. **Wenn** der Inhaber eine falsche Ziffer eingibt, **und** die Runde läuft
   weiter, **dann** sieht der TV eine Sicherung weniger und einen Alarm, aber
   keinen Protokolleintrag; die Ziffer erscheint erst im `PROTOKOLL_REVEAL`.
4. **Wenn** die Mehrheit im Lockdown für den echten Saboteur stimmt, **und** die
   letzte nötige Stimme eintrifft, **dann** endet die Runde sofort mit
   `LOYALISTEN_SIEG`, und das Protokoll erscheint mit Rollen und Stimmen.
