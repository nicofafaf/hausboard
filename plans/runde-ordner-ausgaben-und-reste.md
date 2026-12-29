# Runde: Ordner, die nur als Ausgabeordner genannt sind

Basis: `freebuff/stand-2026-12-22` bei `501d798`. Kein Deploy.

## Auftrag

Die 380 Dateien (246 MB) aus Ordnern, die in der letzten Runde nur als
Ordner referenziert waren, sauber durchgehen: Ist ein Ordner nur
Ausgabeordner eines Skripts (alte Bilder verzichtbar) oder werden einzelne
Dateien namentlich gebraucht (dann bleiben genau diese)? Je Datei ein
eigener Commit. `screenshots/design-i/vorher/` und `design-i/nachher/` nur
als Paar behandeln.

## Prüfung

Wortlaut-Suche über alle Textdateien des Repos (Code, `scripts/`, `tmp/`,
`plans/`, `docs/`, `data/`, HTML/CSS/JSON, Tests; `package-lock.json`,
`screenshots/` und `docs/screenshots/` sind keine Textquellen) nach:
Dateiname, eingegrenzter Dateiname (Kollision mit längeren Namen erkennen),
Ordnername und Schreibstelle (`OUT`, `path.join`, `screenshot(`).

Ergebnis: 44 Ordner mit 380 Dateien ohne jeden Namenstreffer, dazu ein
Ordnerpaar (`design-i`). Beim Durchgehen fielen in denselben Ordnern
weitere 201 Dateien an, die entweder direkt vom eigenen Skript dorthin
geschrieben werden (`path.join(OUT, "handy-fernbedienung.png")`) oder
deren Name nur als Teilstring eines anderen Dateinamens vorkommt
(`1280x720-heute.png` in `21-tv-heute-1280x720.png`). Beides sind
Ausgaben bzw. Kollisionen, keine Doku-Belege; sie gehen mit dem Ordner.
Kein Ordner wird in einem Plan oder einer Doku als Screenshot-Beleg
genannt; es gibt keine Sammelreferenz wie „je Karte …“ auf diese Ordner.

### Gelöscht: 45 Ordner, 581 Dateien, 322.699.515 Bytes (307,75 MiB), je Datei ein Commit

| Ordner | Dateien | Bytes | Beleg im Repo (Schreibstelle) |
| --- | ---: | ---: | --- |
| `screenshots/tv-budget-keyart/` | 9 | 7.290.386 | `scripts/tv-budget-start-check.mjs`: `OUT = path.join(…, "screenshots", "tv-budget-keyart")` |
| `screenshots/tv-buehne-keyart/` | 13 | 11.416.530 | `scripts/tv-buehne-start-check.mjs`: `OUT = … "tv-buehne-keyart"` |
| `screenshots/tv-chronik-keyart/` | 9 | 8.533.063 | `scripts/tv-chronik-start-check.mjs`: `OUT = … "tv-chronik-keyart"` |
| `screenshots/tv-erinnerung-keyart/` | 9 | 8.517.342 | `scripts/tv-erinnerung-start-check.mjs`: `OUT = … "tv-erinnerung-keyart"` |
| `screenshots/tv-essen-keyart/` | 11 | 11.012.139 | `scripts/tv-essen-start-check.mjs`: `OUT = … "tv-essen-keyart"` |
| `screenshots/tv-familieparty-keyart/` | 9 | 7.829.757 | `scripts/tv-familieparty-start-check.mjs`: `OUT = … "tv-familieparty-keyart"` |
| `screenshots/tv-haus-keyart/` | 11 | 10.874.716 | `scripts/tv-haus-start-check.mjs`: `OUT = … "tv-haus-keyart"` |
| `screenshots/tv-kisten-keyart/` | 15 | 11.586.515 | `scripts/tv-kisten-start-check.mjs`: `OUT = … "tv-kisten-keyart"` |
| `screenshots/tv-muell-keyart/` | 9 | 10.638.851 | `scripts/tv-muell-start-check.mjs`: `OUT = … "tv-muell-keyart"` |
| `screenshots/tv-pack-keyart/` | 15 | 12.807.914 | `scripts/tv-pack-start-check.mjs`: `OUT = … "tv-pack-keyart"` |
| `screenshots/tv-rueckblick-keyart/` | 7 | 5.427.469 | `scripts/tv-rueckblick-start-check.mjs`: `OUT = … "tv-rueckblick-keyart"` |
| `screenshots/tv-sonntag-keyart/` | 9 | 9.618.736 | `scripts/tv-sonntag-start-check.mjs`: `OUT = … "tv-sonntag-keyart"` |
| `screenshots/tv-spiele-keyart/` | 7 | 6.524.572 | `scripts/tv-spiele-start-check.mjs`: `OUT = … "tv-spiele-keyart"` |
| `screenshots/tv-start-keyart/` | 11 | 11.233.364 | `scripts/tv-start-keyart-check.mjs`: `OUT = … "tv-start-keyart"` |
| `screenshots/tv-uebersicht-keyart/` | 27 | 23.017.620 | `scripts/tv-uebersicht-start-check.mjs`: `OUT = … "tv-uebersicht-keyart"` (in `check:tv`) |
| `screenshots/tv-zug-keyart/` | 7 | 6.799.288 | `scripts/tv-zug-start-check.mjs`: `OUT = … "tv-zug-keyart"` |
| `screenshots/tv-haushalt-check/` | 15 | 2.987.608 | `scripts/tv-haushalt-check.mjs`: `OUT = … "tv-haushalt-check"` |
| `screenshots/tv-start-final/` | 7 | 5.829.513 | `scripts/tv-start-final-check.mjs`: `OUT = … "tv-start-final"` |
| `screenshots/handy-fehlwege/` | 7 | 1.355.469 | `scripts/handy-fehlwege-check.mjs`: `OUT = path.join("screenshots", "handy-fehlwege")` (in `check:tv`) |
| `screenshots/runde-62/` | 10 | 4.779.650 | `scripts/runde-62-check.mjs`: `OUT = path.join(ROOT, "screenshots", "runde-62")` (in `check:tv`) |
| `screenshots/verbinden/` | 18 | 6.282.402 | `scripts/verbinden-check.mjs`: `OUT ?? path.join("screenshots", "verbinden")` |
| `screenshots/runde-ruhe/` | 9 | 824.751 | `scripts/runde-ruhe-check.mjs`: `OUT = path.join("screenshots", "runde-ruhe")` (in `check:tv`) |
| `screenshots/design-i/vorher/` | 32 | 7.633.448 | Paar zu `design-i/nachher/`; Vorher-Hälfte von `scripts/tv-welle-i-check.mjs`, nirgends genannt |
| `screenshots/design-i/nachher/` | 32 | 8.955.547 | `scripts/tv-welle-i-check.mjs`: `OUT ?? R20_DIR ?? 'screenshots/design-i/nachher'` |
| `screenshots/runde-ab/` | 10 | 2.877.917 | `tmp/ab-tv.mjs`: `OUT = 'screenshots/runde-ab'` |
| `screenshots/runde-ac/` | 10 | 7.377.417 | `tmp/ac-verwalten.mjs`: `OUT = 'screenshots/runde-ac'` |
| `screenshots/runde-af/` | 7 | 6.483.665 | `tmp/af-zahlen.mjs`: `OUT = 'screenshots/runde-af'` |
| `screenshots/runde-ag/` | 4 | 4.844.894 | `tmp/ag-tv.mjs`: `OUT = 'screenshots/runde-ag'` |
| `screenshots/runde-al/` | 12 | 1.553.861 | `tmp/al-close.mjs`: `OUT = "screenshots/runde-al"` |
| `screenshots/runde-am/` | 15 | 2.766.560 | `tmp/am-live*.mjs`, `tmp/am-seven.mjs`: `OUT = "screenshots/runde-am"` |
| `screenshots/runde-an/` | 13 | 1.831.168 | `tmp/an-filter.mjs`, `tmp/an-live.mjs`: `OUT = "screenshots/runde-an"` |
| `screenshots/runde-ap-live/` | 6 | 1.390.650 | `tmp/ap-live.mjs`: `OUT = "screenshots/runde-ap-live"` |
| `screenshots/runde-as/` | 24 | 41.442.344 | `tmp/as-audit.mjs`, `tmp/as-audit2.mjs`: `OUT = "screenshots/runde-as"` |
| `screenshots/runde-bn/` | 11 | 594.151 | `tmp/bn-mess.mjs`: `OUT = "screenshots/runde-bn"` |
| `screenshots/runde-handy-start/` | 7 | 1.557.659 | `tmp/handy-start-check.mjs`: `OUT = "screenshots/runde-handy-start"` |
| `screenshots/runde-i2/` | 36 | 12.862.138 | `tmp/i-run2.mjs`: `OUT = 'screenshots/runde-i2'` |
| `screenshots/runde-i3/` | 39 | 14.130.441 | `tmp/i-run3.mjs`: `OUT = 'screenshots/runde-i3'` |
| `screenshots/runde-m/` | 13 | 3.787.635 | `tmp/m-finale.mjs`, `tmp/m-finale-3008.mjs`: `OUT = 'screenshots/runde-m'` |
| `screenshots/runde-n/` | 18 | 7.009.322 | `tmp/n-games.mjs`: `OUT = 'screenshots/runde-n'` |
| `screenshots/runde-t/` | 11 | 3.030.260 | `tmp/t-shots.mjs`: `OUT = 'screenshots/runde-t'` |
| `screenshots/runde-u/` | 10 | 1.975.368 | `tmp/u-pages.mjs`, `tmp/u-shots.mjs`: `OUT = 'screenshots/runde-u'` |
| `screenshots/runde-w/` | 6 | 1.534.288 | `tmp/w-shots.mjs`: `OUT = 'screenshots/runde-w'` |
| `screenshots/runde-ap/` | 6 | 1.368.458 | nirgends genannt; Treffer nur als Teilstring von `runde-ap-vorher`/`runde-ap-live` |
| `screenshots/runde-c/` | 6 | 924.888 | nirgends genannt; Treffer nur als Teilstring von `runde-ca` |
| `screenshots/runde-d/` | 9 | 1.579.781 | nirgends genannt; Treffer nur als Teilstring von `runde-deintag`; `tmp/tv.mjs` schreibt nach `runde-f` |
| **Summe** | **581** | **322.699.515** | 45 Ordner, 581 Commits |

### Vorher/Nachher-Paar `design-i`

`design-i/vorher/` (32 Dateien) und `design-i/nachher/` (32 Dateien) haben
dieselben 30 Bildnamen plus Beidateien. Kein Plan, keine Doku und kein
Skript nennt die Ordner; die Namens-Treffer der Bilder sind Kollisionen mit
längeren Namen in anderen Ordnern (z. B. `buehne-1920x1080.png` in
`screenshots/runde-55/tv-buehne-1920x1080.png`,
`haus-1280x720.png` in `runde-32-08-tv-haus-1280x720.png`). Beide Hälften
wurden im selben Lauf gelöscht; keine Hälfte bleibt allein.

## Bewusst geblieben

- **`screenshots/runde-31/`** und andere Ordner, die in Plänen als
  Screenshot-Serie genannt sind (z. B. `plans/design-sanierung.md`:
  „Screenshot-Serie in `screenshots/runde-31/abschluss/`“), bleiben.
- **Ordner mit namentlich genannten Dateien** (z. B. `screenshots/lobby/`,
  `lobby-gaeste/`, `lobby-teams/` mit `scripts/lobby-check.mjs` und
  `messung.json`, `screenshots/runde-39/`, `runde-32/`, `activity/`): dort
  stehen die Namen in Skripten/Plänen → bleiben.
- **`screenshots/runde-59/` bis `runde-61/`, `runde-60b/`, `runde-63/`**,
  `runde-ruhe2/`, `fernbedienung-ruhig/`, `fernbedienung-aufgaben/`,
  `keyart-karten/`, `runde-31/`, `runde-32/`, `runde-39/`, `runde-55/`,
  `tv-offen/`, `tv-ueberfaellig/`, `tv-alle-seiten/`, `tv-erreichbarkeit/`:
  von `check:tv`-Skripten beschrieben bzw. in Plänen genannt → bleiben.
- **`docs/screenshots/`** (155 Dateien direkt + Unterordner): Ordner wird
  gebraucht, 51 Dateien > 200 KB einzeln oder über Sammelreferenz genannt
  → bleiben (Stand der letzten Runde).

## Prüfungen

- `npx tsc --noEmit` → 0.
- `npm run build` → 0 (Compiled successfully in 88 s).
- `npm run check:tv` → **19 grün, 0 rot**, Dauer 11:51 min, `EXIT=0`
  (erster Lauf, kein Abbruch).
- Kein Deploy.

## Summe

- Diese Runde: **581 Dateien, 322.699.515 Bytes = 307,75 MiB** gelöscht,
  581 Commits (je Datei einer) plus Doku-Commit.
- Dateien > 200 KB im Repo: 1868 → **1441** (887.831.515 Bytes, 846,7 MiB).
- Getrackte Dateien gesamt: 5826 → **5245**; `screenshots/` 2895 → **2314**.

## Offen

- `check:tv` legt seine Ausgaben in `screenshots/` jedes Mal neu an; nach
  dem Lauf liegen die frisch erzeugten Bilder als ungetrackte Dateien in
  den Ausgabeordnern (`screenshots/runde-62/`, `runde-ruhe/`,
  `handy-fehlwege/`, `tv-uebersicht-keyart/`); sie sind nicht Teil der
  Commits.
- Weitere alte Screenshot-Ordner, die von `check:tv`/Plänen genannt sind,
  bleiben wie sie sind.
