# Runde 29 – Der erste Eindruck am TV und die Fernbedienung

Datum 23.12.2026 · Branch `freebuff/stand-2026-12-22` · Basis `296f87c` · kein Deploy, kein SSH.

## Ziel

1. TV-Gate ganz im HausBoard-Design: Grund `#0b0d10`, Marke in Messing `#c9a227`, Text `#f2efe9`, Sekundär `#9aa3ad`. Kein Hellblau, kein Neongelb, kein Glas, keine Emojis. Ruhig, Text ≥ 28 px, Ziele ≥ 56 px, per Fernbedienung bedienbar, kein Scrollen.
2. `/tv` zeigt direkt den Kopplungscode, groß und ruhig. Anmelden am TV bleibt als zweiter, leiser Weg.
3. `/fernbedienung` aufgeräumt: Status nur einmal, Hinweis nur einmal, kein Systemtext, warme Sprache, so viele Felder wie der Code Ziffern hat, großer Koppeln-Knopf, Handy-Ziele ≥ 44 px.
4. Überall dieselbe Ziffernzahl: **5** (`PAIR_CODE_LENGTH = 5`), weil Anmelde-Codes bereits fünfstellig sind und eine Änderung bestehende Codes entwertet hätte.
5. Am Handy den TV-Kopplungsstatus zeigen: `code` (wartet), `paired` (gekoppelt), `no-code` (kein Code), `expired` (abgelaufen), gerechnet in `readTvPairPresence()` / `pairPresenceFor()` und über `RemotePoll.tvPair` geliefert.

## Umsetzung

- **TV-Gate:** neue Client-Komponente `components/tv/TvGate.tsx` mit eigenem CSS `components/tv/tvstart.css` (Klassen `.tvstart*`, keine alten `gate--tv`/`CodeEntry`-Reste). `components/ui/Welcome.tsx` rendert im TV-Pfad `<TvGate />`.
- **Frischer TV:** neuer Endpunkt `app/api/tv/gate/route.ts` (`POST`) erstellt bzw. liest die TV-Gerätesitzung (`createTvDevice()` liefert jetzt `FamilyViewer`), gibt `{ paired, pairedCount }` oder `{ paired: false, pairedCount, code, expiresAt }` zurück. `app/tv/page.tsx` zeigt `TvGate`, solange das TV-Gerät (`personId` beginnt `tv:`) und `countPairedRemotes() === 0`; danach die normale TV-Übersicht.
- **TV-Anmeldung:** zweiter Weg im Gate mit 5 Slots, Ziffernfeld, warmem Fehler über `enterCodeAction` („Der Code passt nicht. Nochmal?“), Fernbedienungsnavigation (Pfeile, Ziffern, Backspace/Escape), Rückweg zur Kopplung; `TvGate` pollt `/api/tv/remote/pair?status=1` alle 2 s und wechselt bei Paarung auf „Fertig“.
- **Handy-Kopplung:** `TvRemote` auf eine Karte reduziert: ein Status-Chip (`data-pair-presence`), Titel, fünf Ziffernfelder, ein Hinweis („Der Code steht am Fernseher. Er gilt fünf Minuten.“), großer Koppeln-Knopf (volle Breite, 60 px), ein warmer Fehler; Drei-Schritt-Intro, Stepper, TV-Demo, „Ich sehe den Code“ und doppelte Hinweise entfernt. „Fertig“-Karte mit „Fernbedienung öffnen“ bleibt. Kopf mobil bereinigt (Marke ausgeblendet, kein Überlappen von „Start“ und Titel), Karte ruhig zentriert.
- **Texte/Status:** `PAIR_PRESENCE_TEXT` und `TvPairPresence` in `lib/tv/pairing.ts`; `PAIR_ERROR_TEXT.empty` = „Tippe alle fünf Ziffern ein.“; API invalid = „Der Code passt nicht. Nochmal?“; `TvPairPage` zeigt 5 Ziffern als 2+3 und fünf Platzhalterstriche.
- **Tests:** `lib/tv/remote.test.ts` und `lib/tv/pairing.test.ts` auf 5 Ziffern und Presence erweitert; `scripts/welle-wx-check.mjs` auf neuen Handy-Flow und 5 Ziffern angepasst; neues `scripts/runde-29-check.mjs` mit Szenarien „Wenn ich …, und …, dann sieht der andere …“ für TV-Gate, Kopplungscode am TV, falschen/abgelaufenen Code, kein Code, Netz weg, gekoppelt/Zuhause und TV-Anmeldung.

## Messwerte (`tmp/r29-check.json`)

| Stelle | Messwert |
| --- | --- |
| TV-Gate 1920×1080 | Grund `rgb(11, 13, 16)`, Marke/Code `rgb(201, 162, 39)`, Text `rgb(242, 239, 233)`, Sekundär `rgb(154, 163, 173)` |
| Kopplungscode | 5 Ziffern, 188 px, `minText` 28 px, kleinste Zielhöhe 56 px, kein Scrollen, kein alter Gate im DOM |
| TV-Anmeldung 1920×1080 | 5 Slots, 12 Tasten, Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen; falscher Code „Der Code passt nicht. Nochmal?“ |
| TV-Gate 1280×720 | Code vollständig im Bild (Unterkante 417 px), Text ≥ 28 px, Ziele ≥ 56 px, kein Scrollen |
| Handy `/fernbedienung` 390×844 | 5 Felder, 1 Status-Chip, 1 Hinweis, Knopf 315 × 59 px, 0 Ziele unter 44 px, kein Scrollen |
| Handy-Status | wartet / abgelaufen / kein Code / gekoppelt je nach Zustand, Fehler warm und einfach |
| Läufe | `welle-wx` grün (Ladezeit Haus 3D 1729 ms im gedrosselten WLAN) |

## Pflichtprüfungen

| Prüfung | Ergebnis | Quelle |
| --- | --- | --- |
| `scripts/runde-29-check.mjs` | bestanden, alle Szenarien OK | `tmp/r29-check.log`, `tmp/r29-check.json` |
| `scripts/welle-wx-check.mjs` | bestanden | `tmp/r29-welle-wx.log` |
| `scripts/design-t-check.mjs` | Handy 61/61 Seiten · 244/244 Zustände · TV 19/19 Bühnen · 76/76 Zustände · Fehler 0 | `tmp/r29-design-t.log` |
| `scripts/design-rs-check.mjs` | Handy 61/61 OK · TV 19/19 OK · Fehler 0 | `tmp/r29-design-rs.log` |
| `scripts/design-pq-check.mjs` | Konsolenseiten 56/56 OK · TV-Flächen 19/19 OK | `tmp/r29-design-pq.log` |
| `scripts/tv-welle-i-check.mjs` | 42 Fälle, 0 Fehler, 0 Fehlschläge | `tmp/r29-tv-welle-i.log` |
| `npm run assets:check` | bestanden | `tmp/r29-assets.log` |
| `npx tsc --noEmit` | 0 Fehler | `tmp/r29-tsc.log` |
| `npm run build` | Exit 0 | `tmp/r29-build-final.log` |
| `npm test` | 257 Testdateien, 1758 Tests grün (neu 1 Test in `lib/tv/pairing.test.ts`) | `tmp/r29-test.log` |

## Screenshots und Vergleich

- `screenshots/runde-29/00-vorher-nachher.png` und `00-vorher-nachher.md`: kurzer Vergleich Foto-Befund (hellblau/neongelb, Gate „Wer ist da?“) gegen das neue Bild; das linke Feld ist eine Nachzeichnung des Befunds, kein Screenshot der alten Seite.
- `01-tv-start-1920x1080.png`, `02-tv-start-1280x720.png`, `03-tv-anmeldung-1920x1080.png`, `04-tv-anmeldung-falsch-1920x1080.png`, `05-tv-angemeldet-1280x720.png`
- `06-handy-koppeln.png`, `07-handy-falsch.png`, `08-handy-abgelaufen.png`, `09-handy-kein-code.png`, `10-handy-netz-weg.png`, `11-handy-fertig.png`, `12-tv-gekoppelt.png`, `13-tv-zuhause.png`, `14-handy-fernbedienung.png`, `15-tv-netz-weg.png`
- Alle Bilder wurden angesehen.

## Offen

- Kein Deploy und kein SSH; Merge macht der Nutzer.
- Prüfung am echten Sony und am echten Handy steht aus (nur Playwright 1920×1080, 1280×720, 390×844).
- Die normale TV-Übersicht (`/tv` nach dem Koppeln) nutzt weiterhin `TvScreen` und meldet sich nicht wie `/tv/buehne` an die Fernbedienung; deshalb zeigt die Handy-Fernbedienung dort im QA-Lauf „TV antwortet nicht“. Das ist nicht Teil dieser Runde und bleibt offen.
