# Kopfgeld am Handy: vollständige Prüfung mit festem Seed (30.12.2026)

Auftrag: KOPFGELD ohne fremde Hilfe bis ins Letzte prüfen – Bankstufen, Arena,
alle fünf Duelle, Finale, Trink, Handy-Bedienung, TV bei 1280×720 und
1920×1080, Bildrate – und gefundene Fehler beheben. Branch
`freebuff/stand-2026-12-22`, kein Deploy. Basis `3b18df0b`; vor dem Push auf
`bf2b1e95` (Nachtrag 18, Activity-Team-Partie) rebased, danach der Prüflauf
auf diesem Stand erneut ausgeführt.

## 1. Prüfstand

- **Seed-Seam** (`lib/kopfgeld/runtime.ts`, Commit `df5c4a47`): `KOPFGELD_SEED`
  setzt den Zufall der Engine auf Mulberry32 (wie beim Schwarzmarkt). Jeder
  neu geöffnete Raum beginnt mit derselben Folge; `resetKopfgeldRuntimeForTests`
  setzt zurück. Im Betrieb bleibt die Variable leer → `Math.random`.
  Test in `lib/kopfgeld/runtime.test.ts` („fester Prüf-Seed … wiederholbar“).
- **Seed 10641** (Suche über 20.000 Seeds mit der Spielregel der Prüfung):
  In drei Runden Blitz 20 (Trink) erscheinen alle fünf Duelle, alle drei
  Bankstufen (ALL-IN mit Chips-Polster), Tausch und eine Konterkarte.
- **Neuer Prüflauf** `scripts/kopfgeld-handy-check.mjs`, fest in
  `npm run check:tv` als `kopfgeld-handy-check` (Seed 10641, `TV_STATE=tv`,
  `AUTH_STATE=admin`). Ablauf: TV `/tv/kopfgeld` → „Blitz 20“, „Trink“ →
  Gast-Handy „Oma“ und angemeldetes Handy „Nico“ über `/verbinden?code=` →
  Start. Danach spielt der Lauf **über die echten Knöpfe am Handy**:
  Würfeln, Arena-Ziel, Bankstufe (gierig: zuerst die noch fehlende höchste
  bezahlbare Stufe), Sabotagekarte + Ziel, Konter, alle fünf Duelle
  (Lichtschlag tippen, Tresor-Zahl, Herzschlag-Stopp, Hohe Kante, Kategorie-
  Blitz erst „Xy“ dann Lösung aus `content.ts`), „Karten halten“ (gedrückt
  halten → Hand und Mission, loslassen → zu), Finale, „Nochmal“ – bis drei
  Finale erreicht sind (205 s).
- **Messungen**: Handy 390×844 in 55 Zuständen (Text ≥ 16 px, Ziele ≥ 44 px,
  nichts abgeschnitten/überlaufen/überdeckt, nichts unter der festen
  „Verbunden“-Leiste, kein Scrollen); TV 1280×720 und 1920×1080 in 32
  Zuständen (64 Messungen: Text ≥ 28 px, Ziele ≥ 56 px, Leiste frei, keine
  überdeckten Ziele, kein Scrollen); Bildrate per rAF (2,5 s, Median) in
  einem laufenden Zug bei beiden Größen; Serverautorität: TV-Sicht ohne
  Hände, Missionen, private Eingaben (1186 Proben), Handy-Sicht ohne die
  Mission des anderen Handys; 401 für `view=play` als TV.

## 2. Befunde und Fixes (alle in `df5c4a47`)

| Ort | Befund (im Screenshot gesehen) | Fix | Prüfung |
|---|---|---|---|
| Handy 390×844, alle Spielzustände | Die feste „Verbunden · Kopfgeld / Trennen“-Leiste (66 px hoch, 24 px über der Kante) überdeckte den unteren Rand des Handy-Inhalts: „Der TV leitet die Runde.“ (Lobby), „Schau auf den Fernseher.“ (Finale), der Knopf „Ablehnen“ (Konter) und der dritte Bankknopf „All-in“ lagen bis zu 6 px unter der Leiste. Ursache: `.kfhand` reservierte unten nur 84 px, die Leiste beginnt 90 px über dem Boden | `components/kopfgeld/kopfgeld-handy.css`: unten **104 px** Polster (14 px Luft); die Messung prüft jetzt Text und Ziele gegen die Leiste (`unterBarN`) | Vorher-Screenshots (Bank, Konter, Lobby) zeigten den Überstand; nachher 55/55 Messungen 0 Treffer, Screenshots `handy-bank-wahl-all-in-b-390x844.png`, `handy-konter-mit-karte-b-390x844.png`, `handy-lobby-a-390x844.png` |
| TV 1280×720, Lobby | „KOPFGELD“ (132 px) lief aus der linken Spalte unter das Spieler-Panel (das „D“ war halb verdeckt) | `components/kopfgeld/kopfgeld-tv.css`: `.kftv__titelgross` `clamp(84px, 8.8vw, 132px)` (bei 1280 112,6 px, bei 1920 weiter 132 px) | Screenshot `tv-lobby-1280x720.png` (Titel endet vor dem Panel), `tv-lobby-1920x1080.png` unverändert; `kopfgeld-leiste-check` 6/6 |
| TV 1280×720, Kategorie-Blitz | Die Bühnenkarte war halb durchscheinend; Ringfelder (8, 11, 13) und Figuren zeichneten sich durch die Schrift („N“ über „Nico: wartet“) | `.kfstage` fast deckend (`rgba(11, 13, 16, 0.985)`) + Schatten | Screenshot `tv-running-minigame-active-kategorie-blitz-eingabe-1280x720.png`: Text sauber, Ringfelder hinter der Karte nicht mehr durchgemischt |
| SSE `app/api/kopfgeld/[code]/events/route.ts` | Aufräumen nur in `cancel()`; ein Client, der ohne sauberes Schließen verschwindet, konnte Zuhörer und 20-s-Timer hängen lassen | Aufräumen genau einmal (Abort-Signal, `cancel`, Schreibfehler), wie `/api/events` | `npx tsc --noEmit` 0; Lauf ohne Seitenfehler |

Zusätzlich als Test festgehalten (`lib/kopfgeld/engine.test.ts`):
Finale-Gleichstand entscheidet in fester Reihenfolge Chips → Arena-Siege →
weniger Schlucke → niedrigerer Sitz (im echten Lauf trat der Fall ein:
Finale 3 Oma 20 Punkte/9 Chips vor Nico 20 Punkte/5 Chips, nach Missionsbonus
für Oma).

## 3. Ergebnis des Prüflaufs (Seed 10641)

`node scripts/kopfgeld-handy-check.mjs`: **18/18 grün, 0 rot**, 0 Seiten- und
Konsolenfehler. Gesehen und gespielt:

- Duelle: `TRESOR_ZAHL`, `KATEGORIE_BLITZ` (1× falsch „Xy“, dann richtig),
  `LICHTSCHLAG` (1 Tipp), `HERZSCHLAG_STOPP` (2 Stopps), `HOHE_KANTE` (2×
  halten); Tresor 2 Abgaben.
- Bank: `HOCH`, `SICHER`, `ALL_IN` am Handy gewählt; Ergebnisse u. a.
  ALL-IN verloren (Schlucke +3), SICHER gewonnen/verloren, HOCH gewonnen.
- Sabotage: 4 Angebote, 4 Karten mit Ziel (Blinder Wurf, Zielwechsel,
  Tausch), Konter „Spiegel spielen“.
- Arena: 5 Zielwahlen. Felder: TRESOR, VERRAT, ARENA, SYNDIKAT, BANK, ZIEL,
  GLUECK_PECH. Vault: Hand + Mission sichtbar, schließt beim Loslassen.
- Finale: drei Runden bis FINAL mit „Nochmal“ dazwischen; Trink-Schlucke und
  Platzierung an Handy und TV; Finale 1 Nico 24 (Mission erfüllt, +4),
  Finale 2 Oma 20, Finale 3 Oma 20/9 Chips vor Nico 20/5 Chips.
- Bildrate TV: 1280×720 Median **59,9 fps** (Mittel 60,4), 1920×1080 Median
  **59,9 fps** (Mittel 59,6).
- Serverautorität: 1186 TV-Proben ohne `hand`, `missionId`, private Eingaben;
  fremde Mission am Handy nie sichtbar; 401 für `view=play` als TV.

`node scripts/kopfgeld-leiste-check.mjs` (nach den CSS-Änderungen):
**6/6 grün**, 0 Treffer bei 1280×720 und 1920×1080, 0 Seitenfehler (die
Leiste-Screenshots `screenshots/kopfgeld-leiste/` sind neu erzeugt).

## 4. Prüfungen

| Prüfung | Ergebnis |
|---|---|
| `npx tsc --noEmit` | 0 Fehler |
| `npx vitest run lib/kopfgeld` | 6 Dateien, 51 Tests grün (runtime 7, engine 23) |
| `npm run build` (im Prüflauf) | 0 |
| `node scripts/kopfgeld-handy-check.mjs` | 18/18 grün, 205 s Spielzeit (Lauf auf dem rebasten Stand `bf2b1e95`) |
| `node scripts/kopfgeld-leiste-check.mjs` | 6/6 grün |
| `--only=kopfgeld-handy-check` über `scripts/check-tv.mjs` | Eintrag gesetzt (`KOPFGELD_SEED=10641`), Skript direkt aufgerufen |

Screenshots: `screenshots/kopfgeld-handy/` (122 Bilder: 58 Handy-Bilder,
64 TV-Bilder = 32 Zustände × 2 Größen, angesehen: Lobby, Bank SICHER/HOCH/ALL-IN, Konter,
Kategorie-Blitz, Sabotage, Finale, Vault, TV-Lobby, TV-Finale, TV-Bank,
TV-Kategorie-Blitz) und neu `screenshots/kopfgeld-leiste/`.

## 5. Offen (ehrlich)

| Punkt | Beobachtung | Status |
|---|---|---|
| Mehr als zwei Spieler | Geprüft mit zwei Handys (Nico, Oma); 3–6 Spieler (Sitzliste am TV, 6 Karten im Finale, Handy mit 6 Einträgen) nicht gespielt | nicht gemessen |
| TV 1280×720, hohe Duelle | Die Bühnenkarte (Kategorie-Blitz) überdeckt weiterhin die Ringfelder 8, 11, 13 teilweise; jetzt deckend, kein Text mehr über Figuren. Eine kürzere Karte ginge nur mit kleinerer Schrift (< 28 px) oder Umbau des Rings | bewusst so belassen, im Screenshot angesehen |
| Ton/Haptik | Web Audio und Vibration sind im Headless stumm; nur geprüft, dass die Aufrufe keine Fehler werfen | nicht messbar |
| Kategorie-Blitz-Zähler | Nach einem Fehlversuch schreibt das Handy „Versuch 2 · das Wort passt noch nicht.“ – korrekt gezählt, Text so gewollt | – |
| Live | Kein Deploy; Live-URLs unverändert `https://hausnsu.de/tv/kopfgeld`, `https://hausnsu.de/verbinden`, `https://hausnsu.de/tv/spiele` | nicht ausgerollt |

## Commits (Branch `freebuff/stand-2026-12-22`)

| Hash | Inhalt |
|---|---|
| `df5c4a47` | Seed-Seam, Tests (Seed, Finale-Gleichstand), CSS-Fixes Handy/TV, SSE-Aufräumen, Prüflauf `scripts/kopfgeld-handy-check.mjs` + Eintrag in `check-tv.mjs` |
| (dieser Commit) | Bericht + Screenshots `screenshots/kopfgeld-handy/`, `screenshots/kopfgeld-leiste/` |
