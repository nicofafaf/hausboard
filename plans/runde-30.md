# Runde 30 – Die Fernbedienung erreicht den TV wirklich

Datum 23.12.2026 · Branch `freebuff/stand-2026-12-22` · Basis `d51677a` · kein Deploy, kein SSH.

## Ziel

Nico koppelt am Handy, öffnet `/fernbedienung` und sieht dort den TV wirklich (Bildschirm-Spiegelung). Er kann ihn bedienen, ohne dass irgendwo „TV antwortet nicht“ steht, solange der TV offen ist. Jede TV-Seite meldet sich ohne Handy-Sitzung; die Kopplung hält 180 Tage; Zustände sind klar getrennt und sagen einen Satz, was zu tun ist; der TV zeigt sichtbar „<Name> steuert“.

## Ursache

`components/tv/TvScreen.tsx` (die normale `/tv`-Übersicht nach dem Koppeln) hatte weder eine Meldung an `/api/tv/remote/report` noch einen Poll auf `/api/tv/buehne`. Nur `TvBuehne`, die `TvPagePresence`-Seiten (uebersicht, zug, kisten, chronik, budget) und die `useTvPageReport`-Seiten (muell, sonntag) meldeten sich. Außerdem fehlte `<TvPagePresence>` auf `/tv/haus`, `/tv/essen` (inkl. Duell, Sammlung, Kiste), `/tv/familieparty`, `/tv/rueckblick`, `/tv/erinnerung` und `/tv/koppeln`. Der Spiegel zeigte offline „TV nicht verbunden“, die Fernbedienung „TV antwortet nicht – neuer Versuch läuft“; horizontale Wische im Spiegel sendeten nur Steuerkreuz-Befehle statt Bereichswechsel.

## Umsetzung

- **TV-Übersicht meldet und hört zu:** `TvScreen` sendet alle 1 s `/api/tv/remote/report` (Stufe `heute` / `pause` / `aus`, Titel „Haus · <Etage>“ / „Pause“ / „Bildschirm aus“) und pollt `/api/tv/buehne` alle 400 ms. `remote.seq` übernimmt `paused`/`screenOn`, eine neue `updatedAt` der `TvStage` führt per `tvStagePath(stage)` auf die passende TV-Seite. Auf der Übersicht pausiert OK (wie die OK-Taste am Fernseher) über `/api/tv/key` mit `keepController: true`; `/api/tv/key` erlaubt jetzt auch `pause`, `executeLocalTvCommand` kann den Steuerungsnamen kurz stehen lassen. Bildschirm aus zeigt eine dunkle „Bildschirm aus“-Ansicht.
- **Jede TV-Seite meldet sich:** `<TvPagePresence>` auf allen fehlenden Seiten eingebunden (haus → `haus`, essen/duell/sammlung/[box] → `essen`, familieparty → `spiele`, rueckblick → `chronik`, erinnerung/koppeln → `heute`); Intervall auf 1000 ms verkürzt. Die Meldung läuft über `getTvPageViewer()` (TV-Cookie oder Familie), nie über eine Handy-Sitzung.
- **Sichtbar gesteuert:** neue Client-Komponente `components/tv/TvControllerNotice.tsx` im TV-Layout (`app/tv/layout.tsx`), pollt `/api/tv/buehne` alle 300 ms und zeigt „<Name> steuert“ 4 s lang oberhalb jeder TV-Seite außer der Bühne (dort zeigt `.tvb__who` es selbst). Eigenes CSS `app/tv/tv-controller.css`: Grund `#0b0d10`, Rahmen `#c9a227`, Text `#f2efe9`, 28 px, 56 px hoch, `pointer-events: none`, unter `prefers-reduced-motion` ohne Animation; `.tvb__who` auf 56 px Mindesthöhe.
- **Spiegel und Steuerung:** `areaStep(area, dir)` in `lib/tv/remote.ts` (links = nächster Bereich, rechts = vorheriger, mit Umlauf); horizontale Ein-Finger-Wische in `TvMirror` senden `{ kind: "area", area: areaStep(...) }`, vertikale bleiben Steuerkreuz, Tippen bleibt `hitMirrorTarget` (Inhalt → OK). Offline-Texte: `.tvm__meta` „Kein Bild · <Uhrzeit>“, `.tvm__offlineText` „Prüfe dein Netz oder schalte den Fernseher ein.“
- **Klare Zustände am Handy:** `statusText` in `TvRemote`: „Keine Verbindung“, „Gäste gesperrt“, „Nicht gekoppelt“, „TV aus / keine Verbindung“, sonst „TV zeigt <Bereich>“; `whereText("aus")` = „Bildschirm aus“. Neuer Ratssatz `.tvr__advice`: Bild aus → „Tippe auf „TV an“, um das Bild zu wecken.“, Pause → „Tippe auf „Weiter“, um fortzusetzen.“, sonst „Wische über das Bild oder tippe ein Ziel an.“ (bei Verbindungsverlust „Prüfe dein Netz. Die Verbindung kommt von selbst zurück.“). `pairHintFor(presence)` in `lib/tv/pairing.ts` liefert für `code` / `expired` / `no-code` / `paired` je einen klaren Satz; `.tvr__pairhint` nutzt ihn.
- **Kopplung hält:** TV-Gerätesitzung und Fernbedienungs-Cookie laufen beide 180 Tage (Set-Cookie unverändert); Neuladen von `/fernbedienung` und `/tv` bleibt gekoppelt.
- **Tests:** Unit-Tests zuerst rot (`areaStep`, `pairHintFor`), dann grün; neues `scripts/runde-30-check.mjs` mit den Playwright-Szenarien „Wenn ich …, und …, dann sieht der andere …“ und Screenshots unter `screenshots/runde-30/`.

## Messwerte (`tmp/r30-check.json`)

| Stelle | Messwert |
| --- | --- |
| Kopplung | Code 5 Ziffern; Handy-Keks 180 Tage, TV-Keks 180 Tage; Neuladen von Handy und TV bleibt bei „TV zeigt Heute“ |
| TV-Übersicht `/tv` | Handy-Status „TV zeigt Heute“, Spiegel `data-online="true"`, `data-stage="heute"`, Titel „Haus · Oberste Etage“, Rat „Wische über das Bild oder tippe ein Ziel an.“; kein „TV antwortet nicht“ / „TV nicht verbunden“ / „Warte auf den TV“ |
| Andere TV-Seiten | `/tv/haus` → „TV zeigt Haus“, `/tv/essen` → „TV zeigt Essen“, zurück `/tv` → „TV zeigt Heute“ |
| Tippen im Spiegel | TV pausiert, Handy „TV zeigt Pause“ mit Rat „Tippe auf „Weiter“, um fortzusetzen.“; TV-Hinweis „Nico steuert“ 28 px / 56 px; unter `prefers-reduced-motion` `animation-name: none` |
| Wischen im Spiegel | Links: TV `/tv/buehne` `data-stage="haushalt"`, Handy „TV zeigt Haushalt“, Spiegel `haushalt`; „Nico steuert“ 30 px / 56 px; rechts zurück zu „TV zeigt Heute“ |
| Handy-Ziele | 0 Ziele unter 44 px, kein seitliches Scrollen, Status 16 px |
| TV aus | Status „TV aus / keine Verbindung“, Meta „Kein Bild · <Uhrzeit>“, Satz „Prüfe dein Netz oder schalte den Fernseher ein.“; kein „TV antwortet nicht“ |
| Code abgelaufen | Chip „Der Code am TV ist abgelaufen.“, Hinweis „Am TV erscheint gleich ein neuer Code. Tippe ihn dann hier ein.“, Fehler „Der Code ist abgelaufen. Der TV zeigt gleich einen neuen.“ |

## Screenshots (`screenshots/runde-30/`)

`01-handy-und-tv-koppeln.png` (plus Einzelbilder), `02-handy-und-tv-verbunden.png`, `03-handy-und-tv-tippen.png`, `04-handy-und-tv-wischen.png` (plus `04b-tv-heute-nach-rechts.png`), `05-handy-tv-aus.png`, `06-handy-und-tv-code.png`, `06-handy-code-abgelaufen.png` sowie die jeweiligen Handy- und TV-Einzelbilder. Handy 390×844, TV 1920×1080; alle angesehen.

## Pflichtprüfungen

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-30-check.mjs` | bestanden, alle Szenarien OK | `tmp/r30-check.log`, `tmp/r30-check.json` |
| `scripts/runde-29-check.mjs` | bestanden | `tmp/r30-runde-29.log` |
| `scripts/welle-wx-check.mjs` | bestanden | `tmp/r30-welle-wx.log` |
| `scripts/design-t-check.mjs` | Handy 61/61 Seiten · 244/244 Zustände · TV 19/19 Bühnen · 76/76 Zustände · Fehler 0 | `tmp/r30-design-t.log` |
| `scripts/design-rs-check.mjs` | Handy 61/61 OK · TV 19/19 OK · Fehler 0 | `tmp/r30-design-rs.log` |
| `scripts/design-pq-check.mjs` | Konsolenseiten 56/56 OK · TV-Flächen 19/19 OK | `tmp/r30-design-pq.log` |
| `scripts/tv-welle-i-check.mjs` | 42 Fälle, 0 Fehler, 0 Fehlschläge | `tmp/r30-tv-welle-i.log` |
| `npm run assets:check` | bestanden | `tmp/r30-assets.log` |
| `npx tsc --noEmit` | 0 Fehler | `tmp/r30-tsc.log` |
| `npm run build` | Exit 0 | `tmp/r30-build5.log` |
| `npm test` | 257 Testdateien, 1760 Tests grün (neu 2 Tests: `areaStep`, `pairHintFor`) | `tmp/r30-test.log` |

Hinweis: Der erste `design-t`-Lauf hatte bei `/tv/pack` (Weiterleitung auf `/tv/essen`) zwei Zustände nicht gefunden; ein gezielter Nachlauf und der zweite Gesamtlauf waren grün (Flake im Weiterleitungs-Zeitfenster, kein Codefehler).
