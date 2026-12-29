# Performance-Messung – 29.12.2026

Ziel dieser Runde: eine ehrliche Mess-Tabelle für HausBoard. Es wird nichts
optimiert und nichts geschätzt. Die Regel von Berkan Ceyhan gilt wörtlich:
niemals Zahlen erfinden; lieber „nicht messbar“ schreiben.

Gemessen wurde mit `scripts/perf-messung.mjs` (Playwright, echter Chromium,
headless) gegen die Live-Seite `https://hausnsu.de` (anonym, ohne Anmeldung)
und zusätzlich gegen eine eigene lokale Instanz (`PERF_LOKAL=1`: Admin
angemeldet, TV-Zustand, Fernbedienung über `/fernbedienung` gekoppelt), weil
die Live-Seite für `/` und `/fernbedienung/steuern` ohne Anmeldung nur das
Anmelde-Gate ausliefert. Alle Zahlen unten sind Rohwerte aus diesen Läufen
(3 Läufe je Ansicht, je frischer Browser-Kontext ohne Cache).

Messumgebung: Linux x86_64, 4 CPU-Kerne, 15,6 GiB RAM, Chromium
159.0.8154.6 (Playwright, headless); der Messrechner steht in der
Cloud-Umgebung, das Netz zu hausnsu.de ist nicht gedrosselt. Die Live-Werte
enthalten deshalb die echte Netzstrecke; die lokalen Werte zeigen den Anteil
der Anwendung ohne diese Strecke.

Aufruf:

```
npm run perf:messung                                  # Live: https://hausnsu.de
PERF_LOKAL=1 npm run perf:messung                     # eigene lokale Instanz (DB, Build, Server, Kopplung)
PERF_BASE=http://127.0.0.1:3000 npm run perf:messung  # laufende lokale Instanz
```

Weitere Schalter: `PERF_AUTH_STATE` / `PERF_TV_STATE` (Zustandsdateien für eine
laufende lokale Instanz), `PERF_LAEUFE` (Standard 3), `PERF_MD` (Markdown in
Datei), `PERF_JSON` (Standard `tmp/perf-messung.json`), `PERF_BUILD_LOG`
(bestehendes Build-Protokoll statt `npm run build`).

## Live: https://hausnsu.de

### Messung Live (Skriptausgabe)

| Feld | Wert |
|---|---|
| Datum | 29.12.2026, 09:08 (Europe/Berlin) |
| Ziel | https://hausnsu.de (Live) |
| Browser | Chromium 159.0.8154.6 (Playwright, headless) |
| Gerät | Linux 7.0.0-38-generic x64, 4 CPU-Kerne (AMD Ryzen 7 3800X 8-Core Processor), 15.6 GiB RAM |
| Läufe | 3 je Ansicht, je frischer Browser-Kontext (kein Cache), Viewport wie angegeben, deviceScaleFactor 1 |
| Messfenster | bis `load` + 2500 ms Wartezeit (für späte LCP-/CLS-Einträge) |
| Tastendruck-Ersatzwert (kein echter INP) | echter Tastendruck per CDP; Reaktion = Fokuswechsel, Scrollbewegung oder DOM-Änderung binnen 400 ms (Uhr-Ticks und Verbindungsstatus zählen nicht); gemessen bis zum ersten `requestAnimationFrame` danach |
| Zustände | Start: anonym; TV: anonym; Fernbedienung: anonym |

#### Ansichten (Median aus 3 Läufen)

| Ansicht | Viewport | Geladene Seite | LCP (ms) | CLS | Requests | Übertragen (Bytes) | DOMContentLoaded (ms) | load (ms) | ArrowDown-Reaktion | Tastendruck → nächster Frame (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| `/` | 390×844 | Anmelde-Gate (Personenwahl) | 1.076 | 0.00000 | 28 | 334.874 | 709 | 847 | a.brand: Scrollbewegung | 49.9 |
| `/tv` | 1920×1080 | TV-Haushalt (/tv) | 768 | 0.00618 | 67 | 383.570 | 728 | 855 | body: Fokuswechsel → a[data-tvh-uebersicht=true] | 6.1 |
| `/fernbedienung/steuern` | 390×844 | Anmelde-Gate (Personenwahl) | 1.008 | 0.00000 | 31 | 349.141 | 776 | 890 | button[data-person-id=nico]: Scrollbewegung | 29.7 |

#### Rohwerte (alle Läufe)

| Ansicht | Lauf | Geladene Seite | LCP (ms) | CLS | Requests | Bytes | DOMContentLoaded (ms) | load (ms) | Tastendruck | Reaktion | Tastendruck → Frame (ms) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | 1 | Anmelde-Gate (Personenwahl) | 1076.0 | 0.00000 | 28 | 334.874 | 708.8 | 812.6 | ArrowDown | Scrollbewegung | 42.3 |
| `/` | 2 | Anmelde-Gate (Personenwahl) | 1004.0 | 0.00000 | 28 | 334.874 | 672.9 | 847.3 | ArrowDown | Scrollbewegung | 49.9 |
| `/` | 3 | Anmelde-Gate (Personenwahl) | 1140.0 | 0.00000 | 28 | 334.874 | 833.6 | 902.3 | ArrowDown | Scrollbewegung | 53.5 |
| `/tv` | 1 | TV-Haushalt (/tv) | 1148.0 | 0.00620 | 65 | 382.366 | 827.0 | 905.4 | ArrowDown | Fokuswechsel → a[data-tvh-uebersicht=true] | 9.8 |
| `/tv` | 2 | TV-Haushalt (/tv) | 768.0 | 0.00618 | 67 | 383.570 | 727.5 | 854.6 | ArrowDown | Fokuswechsel → a[data-tvh-uebersicht=true] | 5.4 |
| `/tv` | 3 | TV-Haushalt (/tv) | 728.0 | 0.00618 | 68 | 384.172 | 694.4 | 812.6 | ArrowDown | Fokuswechsel → a[data-tvh-uebersicht=true] | 6.1 |
| `/fernbedienung/steuern` | 1 | Anmelde-Gate (Personenwahl) | 804.0 | 0.00000 | 31 | 349.141 | 775.5 | 890.0 | ArrowDown | Scrollbewegung | 29.7 |
| `/fernbedienung/steuern` | 2 | Anmelde-Gate (Personenwahl) | 1008.0 | 0.00000 | 31 | 349.141 | 684.6 | 785.0 | ArrowDown | Scrollbewegung | 25.2 |
| `/fernbedienung/steuern` | 3 | Anmelde-Gate (Personenwahl) | 1180.0 | 0.00000 | 31 | 349.141 | 864.5 | 943.6 | ArrowDown | Scrollbewegung | 30.5 |

#### Zusatzmessung (nicht gefordert, gleiche Methode, andere Taste)

| Ansicht | Taste | Element | Reaktion | Läufe (ms) | Median (ms) |
|---|---|---|---|---|---|
| `/fernbedienung/steuern` | ArrowRight | button[data-person-id=nico] | Scrollbewegung | 4.8 / 5.3 / 7.7 | 5.3 |

#### Top 5 Bundles laut Build-Routen-Tabelle (First Load JS)

Quelle: `npm run build`, Spalte „First Load JS“ der Routen-Tabelle (203 Routen).

| Rang | Route | Size (Build) | First Load JS (Build) |
|---|---|---|---|
| 1 | `/tv/familieparty` | 8.12 kB | 532 kB |
| 2 | `/dev/familieparty` | 1.55 kB | 506 kB |
| 3 | `/spiele/[game]/[code]` | 8.47 kB | 235 kB |
| 4 | `/bereich/spiele/einzelspiel/[game]` | 2.65 kB | 188 kB |
| 5 | `/familieparty/spiel/sofort/[code]` | 1.78 kB | 183 kB |

#### API-Routen (Zeitstempel je Request, mit performance.now() um Request + Body)

| Rang | Route | Aufgerufen von | Art | HTTP-Status | Läufe (ms) | Median (ms) | Body (Bytes) | Beobachtet in der Seite (Resource Timing, Median ms) |
|---|---|---|---|---|---|---|---|---|
| 1 | `/api/health` | `/` | Antwort | 200 | 313.9 / 313.9 / 298.1 | 313.9 | 68 | nicht beobachtet (direkt aufgerufen) |
| – | `/api/events` | `/` | SSE-Stream (Zeit bis 1. Datenpaket) | 200 | 369.1 / 303.6 / 302.5 | 303.6 | 43 | – |
| 2 | `/api/tv/buehne` | `/tv` | Antwort | 200 | 296.8 / 299.6 / 298.9 | 298.9 | 302 | 105.3 |

Die 2 langsamsten API-Routen mit normaler Antwort (Median): 1. `/api/health` 313.9 ms, 2. `/api/tv/buehne` 298.9 ms.

- Hinweis: Nur 2 API-Route(n) mit normaler Antwort wurden von den gemessenen Seiten aufgerufen; eine dritte langsame Route ist nicht messbar. SSE-Streams (/api/events) enden nie und stehen deshalb nur mit der Zeit bis zum ersten Datenpaket in der Tabelle.

## Lokal: eigene Instanz (`PERF_LOKAL=1`)

Die lokale Instanz läuft auf einem zufälligen Port (hier 36967) auf
127.0.0.1. `/` wird als Admin gemessen (HandyStart), `/fernbedienung/steuern`
mit gekoppeltem Fernbedienungs-Cookie (TvRemote); die TV-Seite bleibt während
der Messung offen, damit die Kopplung besteht. `/tv` wird wie live anonym
gemessen.

### Messung Lokal (Skriptausgabe)

| Feld | Wert |
|---|---|
| Datum | 29.12.2026, 09:07 (Europe/Berlin) |
| Ziel | http://127.0.0.1:36967 (lokal, eigene Instanz (PERF_LOKAL=1)) |
| Browser | Chromium 159.0.8154.6 (Playwright, headless) |
| Gerät | Linux 7.0.0-38-generic x64, 4 CPU-Kerne (AMD Ryzen 7 3800X 8-Core Processor), 15.6 GiB RAM |
| Läufe | 3 je Ansicht, je frischer Browser-Kontext (kein Cache), Viewport wie angegeben, deviceScaleFactor 1 |
| Messfenster | bis `load` + 2500 ms Wartezeit (für späte LCP-/CLS-Einträge) |
| Tastendruck-Ersatzwert (kein echter INP) | echter Tastendruck per CDP; Reaktion = Fokuswechsel, Scrollbewegung oder DOM-Änderung binnen 400 ms (Uhr-Ticks und Verbindungsstatus zählen nicht); gemessen bis zum ersten `requestAnimationFrame` danach |
| Zustände | Start: Admin angemeldet; TV: anonym; Fernbedienung: gekoppelt (Fernbedienungs-Cookie) |

#### Ansichten (Median aus 3 Läufen)

| Ansicht | Viewport | Geladene Seite | LCP (ms) | CLS | Requests | Übertragen (Bytes) | DOMContentLoaded (ms) | load (ms) | ArrowDown-Reaktion | Tastendruck → nächster Frame (ms) |
|---|---|---|---|---|---|---|---|---|---|---|
| `/` | 390×844 | Start (HandyStart, angemeldet) | 316 | 0.00087 | 38 | 369.132 | 245 | 337 | nicht messbar (keine Reaktion auf ArrowDown in 400 ms) | nicht messbar |
| `/tv` | 1920×1080 | TV-Haushalt (/tv) | 384 | 0.00618 | 68 | 382.541 | 303 | 393 | body: Fokuswechsel → a[data-tvh-uebersicht=true] | 7.1 |
| `/fernbedienung/steuern` | 390×844 | Fernbedienung (angemeldet/gekoppelt) | 292 | 0.00016 | 41 | 383.151 | 171 | 297 | nicht messbar (keine Reaktion auf ArrowDown in 400 ms) | nicht messbar |

#### Rohwerte (alle Läufe)

| Ansicht | Lauf | Geladene Seite | LCP (ms) | CLS | Requests | Bytes | DOMContentLoaded (ms) | load (ms) | Tastendruck | Reaktion | Tastendruck → Frame (ms) |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | 1 | Start (HandyStart, angemeldet) | 316.0 | 0.00087 | 38 | 369.132 | 269.3 | 355.8 | ArrowDown | nicht messbar (keine Reaktion auf ArrowDown in 400 ms) | nicht messbar |
| `/` | 2 | Start (HandyStart, angemeldet) | 276.0 | 0.00087 | 38 | 369.132 | 182.0 | 324.6 | ArrowDown | nicht messbar (keine Reaktion auf ArrowDown in 400 ms) | nicht messbar |
| `/` | 3 | Start (HandyStart, angemeldet) | 552.0 | 0.00006 | 38 | 369.132 | 244.8 | 336.8 | ArrowDown | nicht messbar (keine Reaktion auf ArrowDown in 400 ms) | nicht messbar |
| `/tv` | 1 | TV-Haushalt (/tv) | 384.0 | 0.00618 | 68 | 382.541 | 302.8 | 427.6 | ArrowDown | Fokuswechsel → a[data-tvh-uebersicht=true] | 6.7 |
| `/tv` | 2 | TV-Haushalt (/tv) | 364.0 | 0.00618 | 68 | 382.541 | 314.4 | 393.3 | ArrowDown | Fokuswechsel → a[data-tvh-uebersicht=true] | 7.8 |
| `/tv` | 3 | TV-Haushalt (/tv) | 624.0 | 0.00618 | 67 | 381.976 | 303.4 | 377.0 | ArrowDown | Fokuswechsel → a[data-tvh-uebersicht=true] | 7.1 |
| `/fernbedienung/steuern` | 1 | Fernbedienung (angemeldet/gekoppelt) | 552.0 | 0.00008 | 40 | 382.397 | 235.8 | 297.2 | ArrowDown | nicht messbar (keine Reaktion auf ArrowDown in 400 ms) | nicht messbar |
| `/fernbedienung/steuern` | 2 | Fernbedienung (angemeldet/gekoppelt) | 156.0 | 0.00016 | 41 | 383.151 | 86.8 | 230.0 | ArrowDown | nicht messbar (keine Reaktion auf ArrowDown in 400 ms) | nicht messbar |
| `/fernbedienung/steuern` | 3 | Fernbedienung (angemeldet/gekoppelt) | 292.0 | 0.00016 | 41 | 383.166 | 170.5 | 335.8 | ArrowDown | nicht messbar (keine Reaktion auf ArrowDown in 400 ms) | nicht messbar |

#### Zusatzmessung (nicht gefordert, gleiche Methode, andere Taste)

| Ansicht | Taste | Element | Reaktion | Läufe (ms) | Median (ms) |
|---|---|---|---|---|---|
| `/fernbedienung/steuern` | ArrowRight | section[data-tvrc-mirror=true] | DOM-Änderung → img @src | 21.3 / 34.0 / 14.6 | 21.3 |

#### Top 5 Bundles laut Build-Routen-Tabelle (First Load JS)

Quelle: `npm run build`, Spalte „First Load JS“ der Routen-Tabelle (203 Routen).

| Rang | Route | Size (Build) | First Load JS (Build) |
|---|---|---|---|
| 1 | `/tv/familieparty` | 8.12 kB | 532 kB |
| 2 | `/dev/familieparty` | 1.55 kB | 506 kB |
| 3 | `/spiele/[game]/[code]` | 8.47 kB | 235 kB |
| 4 | `/bereich/spiele/einzelspiel/[game]` | 2.65 kB | 188 kB |
| 5 | `/familieparty/spiel/sofort/[code]` | 1.78 kB | 183 kB |

#### API-Routen (Zeitstempel je Request, mit performance.now() um Request + Body)

| Rang | Route | Aufgerufen von | Art | HTTP-Status | Läufe (ms) | Median (ms) | Body (Bytes) | Beobachtet in der Seite (Resource Timing, Median ms) |
|---|---|---|---|---|---|---|---|---|
| 1 | `/api/tv/remote` | `/fernbedienung/steuern` | Antwort | 200 | 189.1 / 37.8 / 31.4 | 37.8 | 391 | 28.4 |
| – | `/api/events` | `/` | SSE-Stream (Zeit bis 1. Datenpaket) | 200 | 16.3 / 13.2 / 8.2 | 13.2 | 43 | – |
| 2 | `/api/health` | `/` | Antwort | 200 | 38.9 / 10.4 / 8.3 | 10.4 | 68 | nicht beobachtet (direkt aufgerufen) |
| 3 | `/api/tv/buehne` | `/tv` | Antwort | 200 | 10.3 / 7.7 / 7.5 | 7.7 | 265 | 12.6 |

Die drei langsamsten API-Routen mit normaler Antwort (Median): 1. `/api/tv/remote` 37.8 ms, 2. `/api/health` 10.4 ms, 3. `/api/tv/buehne` 7.7 ms.

## Was Ersatzwert ist

- **Tastendruck → nächster Frame** ist ein grober Ersatz für INP und **kein
  echter INP aus Nutzerdaten**. Gemessen wird ein echter Tastendruck
  (ArrowDown, per CDP) an der wichtigsten fokussierbaren Stelle der Ansicht
  (`/` → `[data-hstart-field]` bzw. auf dem Gate die erste Personen-Schaltfläche;
  `/tv` → `[data-tvh-overdue]`, ohne Hinweis ohne Fokus, damit ArrowDown
  „Übersicht öffnen“ in den Fokus holt; `/fernbedienung/steuern` → TV-Bild
  `[data-tvrc-mirror]`). „Reaktion“ heißt: Fokus wechselt, die Seite scrollt
  oder das DOM ändert sich binnen 400 ms (Uhr-Ticks und der Verbindungsstatus
  der Fernbedienung zählen nicht). Gemessen wird bis zum ersten
  `requestAnimationFrame` nach der Reaktion (`performance.now()` im Callback).
  Der Wert enthält also Tastatur-Ereignis, Handler, DOM-Änderung und einen
  Frame – nicht mehr und nicht weniger.
- **Zusatzmessung ArrowRight** (nur Fernbedienung): gleiche Methode, andere
  Taste, weil die Fernbedienung auf Pfeil links/rechts reagiert; der Wert ist
  ebenfalls ein Ersatzwert und war nicht gefordert.
- **API-Zeitstempel** sind einfache `performance.now()`-Messungen um `fetch` +
  Body. Live (~300 ms je Request) steckt darin überwiegend die Netzstrecke von
  diesem Rechner zum Server (jede der drei Wiederholungen liegt ähnlich hoch);
  in der Seite gemessen (Resource Timing) braucht `/api/tv/buehne` live
  105,3 ms, lokal 12,6 ms. Die Live-Zeitstempel sind deshalb **keine**
  Server-Rechenzeit.
- **CLS** ist die Summe der `layout-shift`-Einträge ohne `hadRecentInput` aus
  dem PerformanceObserver, **LCP** der letzte `largest-contentful-paint`-Eintrag
  aus dem PerformanceObserver (buffered), jeweils bis `load` + 2,5 s.
- **Bytes** sind die Summe von `transferSize` (Navigation + Ressourcen:
  Kopfzeilen + komprimierter Rumpf laut Resource Timing). Requests zählen
  Navigation + Ressourcen im selben Fenster.

## Nicht messbar – und warum

- **Echter INP / Feldwerte**: Es gibt keine Nutzerdaten und kein RUM im
  Projekt; im Browser ohne Nutzerinteraktion ist INP nicht messbar. Deshalb nur
  der Ersatzwert oben.
- **ArrowDown auf `/` (HandyStart) und `/fernbedienung/steuern` (gekoppelt)**:
  nicht messbar, weil ArrowDown an der wichtigsten fokussierbaren Stelle
  innerhalb von 400 ms keine Reaktion auslöst (kein Fokuswechsel, kein Scroll,
  keine DOM-Änderung). Die Fernbedienung reagiert auf Pfeil links/rechts
  (Zusatzmessung: 21,3 ms), die HandyStart-Ansicht hat keinen Pfeiltasten-Handler
  und ist fest positioniert (`position: fixed`), scrollt also nicht.
- **Live-Werte für die echten Ansichten `/` (HandyStart) und
  `/fernbedienung/steuern` (TvRemote)**: Auf der Live-Seite ohne Anmeldung
  liefern beide Pfade das Anmelde-Gate (Personenwahl). Die Live-Zeilen oben
  beschreiben daher das Gate, nicht die App-Ansichten; die echten Werte stehen
  in der lokalen Tabelle. Die ArrowDown-Werte auf dem Gate sind nur die native
  Scrollbewegung der Seite.
- **Dritte langsamste API-Route live**: nicht messbar. Ohne Anmeldung rufen die
  drei Ansichten nur `/api/events` (SSE-Stream), `/api/health` und
  `/api/tv/buehne` auf; weitere API-Routen (z. B. `/api/tv/remote`) gibt es nur
  mit Kopplung, also in der lokalen Messung.
- **Dauer von `/api/events`**: nicht messbar, der SSE-Stream endet nie. Gemessen
  ist nur die Zeit bis zum ersten Datenpaket (live 303,6 ms, lokal 13,2 ms);
  sie ist im Rang der API-Routen bewusst nicht enthalten.
- **Bundle-Größen als einzelne JS-Dateien**: Die Vorgabe war die Routen-Tabelle
  aus `npm run build`; die Werte sind die dort gedruckten Spalten „Size“ und
  „First Load JS“ (kB nach Next-Konvention, 1 kB = 1000 Bytes).

## Drei Stellen, die nach den Zahlen am ehesten Optimierung brauchen

1. **`/tv/familieparty` (und `/dev/familieparty`) – größtes JS-Bundle.**
   First Load JS 532 kB bzw. 506 kB gegenüber 104 kB gemeinsamem Basis-Bundle
   (`+ First Load JS shared by all`), also rund 428 kB bzw. 402 kB zusätzlich.
   Die Route lädt viel JS, obwohl die eigene Seitengröße nur 8,12 kB ist; der
   Komponentenbaum importiert nämlich statisch die 3D-Brett-Kette
   (`FamiliePartyTv` → `BrettLive` → `BrettScene`, `three`/`@react-three`, ohne
   `next/dynamic`). Das ist der größte einzelne JS-Brocken der Tabelle.
2. **Ansicht `/tv` (und die anderen Ansichten) – viele Requests, viel Gewicht.**
   `/tv` braucht 67 Requests und 383.570 Bytes je Aufruf (lokal 68 / 382.541),
   LCP live 768 ms gegenüber lokal 384 ms, also rund die Hälfte der LCP-Zeit
   liegt auf der Netzstrecke. `/` (HandyStart) und `/fernbedienung/steuern`
   liegen lokal bei 38 / 41 Requests und 369 / 383 kB. Jede Ansicht lädt das
   gemeinsame Bundle plus rund 270 kB Bilder/Ressourcen. Weniger Requests und
   kleinere Bilder würden direkt auf die LCP wirken. CLS ist mit höchstens
   0,0062 (`/tv`) unauffällig.
3. **API-Routen: `/api/tv/remote` und `/api/tv/buehne`.**
   Die drei langsamsten API-Routen mit normaler Antwort: lokal `/api/tv/remote`
   37,8 ms, `/api/health` 10,4 ms, `/api/tv/buehne` 7,7 ms; live `/api/health`
   313,9 ms und `/api/tv/buehne` 298,9 ms (darin überwiegend die Netzstrecke),
   die dritte live nicht messbar. `/api/tv/remote` ist lokal die langsamste
   Antwort-Route (Median 37,8 ms, ein Lauf 189,1 ms; in der Seite 28,4 ms) und
   wird von der Fernbedienung im Takt abgefragt. `/api/tv/buehne` braucht in
   der Seite live 105,3 ms, lokal 12,6 ms – der Unterschied zwischen live und
   lokal liegt nicht im Browser. Beides lohnt einen Blick, wenn die Seiten
   flotter reagieren sollen; `/api/health` ist lokal mit 10,4 ms unauffällig.

## Prüfungen

- `npx tsc --noEmit` → 0.
- `npm run build` → 0 (Compiled successfully in 93 s).
- `npm run check:tv` → **19 grün, 0 rot**, Dauer 12:03 min, `EXIT=0`
  (erster Lauf, kein Abbruch).
- `scripts/perf-messung.mjs` selbst: Live-Lauf 75 s, lokaler Lauf 85 s,
  beide `EXIT=0`.
- Kein Deploy.

## Nicht geändert

Nichts optimiert. Neu/geändert in dieser Runde: `scripts/perf-messung.mjs`
(neu), `package.json` (`perf:messung`), dieses Dokument. Kein Deploy.
