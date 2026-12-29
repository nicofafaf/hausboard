# Runde: Draco-Hinweis, alte Doku-Screenshots, kleine Reste

Basis: `freebuff/stand-2026-12-22` bei `53091b2`. Kein Deploy.

## Block 1: README-Hinweis zu Draco (`33b1542`)

`public/assets/familieparty3d/README.md` Zeile 87 hieß „Draco und
`public/vendor/draco/` werden vom Brett nicht mehr geladen.“ Der Ordner ist
seit der letzten Runde entfernt. Neuer Satz:

> Draco wird nicht mehr genutzt: Das Brett dekodiert seit Runde 64 mit
> Meshopt (`MeshoptDecoder`), und ein Draco-Ordner unter `public/vendor/`
> ist dafür nicht nötig.

Nur Doku geändert, keine Assets.

## Block 2: `docs/screenshots/` direkt (147 Dateien gelöscht)

### Prüfung

- Wortlaut-Suche über alle Textdateien des Repos (Code, Skripte, `plans/`,
  `docs/`, `data/`, HTML/CSS/JSON, Tests) nach jedem Dateinamen und nach
  jedem Pfad-/Ordnernamen. `screenshots/` und `docs/screenshots/` selbst
  sind keine Textquellen.
- **Ordner als Ganzes wird gebraucht** → bleibt:
  - `scripts/brett-lesetest.mjs`: `const OUT = "docs/screenshots"`,
    schreibt `familieparty-gabelung-<key>-1280.png` und
    `familieparty-lesetest.json` dorthin.
  - `scripts/schleuse-screens.mjs`: schreibt
    `schleuse-horkheim-{tv,ueberlauf,result}-{1280x720,1920x1080}.png`.
  - `scripts/schleuse-praxis.mjs`: schreibt
    `schleuse-horkheim-proberunde-1280x720.png`.
  - `docs/FAMILIEPARTY_STAND.md` nennt `docs/screenshots/` 17-mal.
- **Einzeln genannt** (bleiben): `familieparty-12-01-lobby.png` bis
  `familieparty-12-10-pad-390.png` (Zeilen 49–58, 9 davon > 200 KB),
  `ecc-uebung-katalog-anfrage-1280.png`, `ecc-uebung-katalog-tv-1280.png`,
  die sieben `schleuse-horkheim-*.png` (Zeile 970 und Skripte) und
  `familieparty-gabelung-{neckarsteg,wartberg}-1280.png` (Skript).
- **Sammelreferenzen** (bleiben): `docs/FAMILIEPARTY_STAND.md` beschreibt
  die `karte-01-…` bis `karte-30-…`-Serie („In `docs/screenshots/`, je
  Karte am TV …“) samt `-tv-1280.png`, `-pad-390.png`, `-pad-320.png` und
  `…-uebung.png`; alle 30 `karte-NN-…`-Dateien > 200 KB bleiben.
- **Ergebnis:** 198 Dateien > 200 KB direkt in `docs/screenshots/`; 51
  einzeln oder über Sammelreferenz gebraucht, **147 nirgends genannt**.

### Gelöscht (je Datei ein Commit, 126.956.900 Bytes = 121,08 MiB)

| Gruppe | Dateien | Bytes |
| --- | ---: | ---: |
| `detail-…` | 37 | 45.154.753 |
| `familieparty-…` (ohne `-12-…` und `-gabelung`) | 59 | 36.796.778 |
| `p19-…` | 27 | 22.098.005 |
| `stage-…` | 5 | 7.027.593 |
| `verwaltung-…` | 5 | 3.660.727 |
| `einkauf-…` | 4 | 3.285.236 |
| `muell-…` | 3 | 3.000.944 |
| `woche-…` | 3 | 2.883.439 |
| `today-…` | 2 | 1.741.213 |
| `p18-…` | 2 | 1.308.212 |
| **Summe** | **147** | **126.956.900** |

Alle übrigen Dateien in `docs/screenshots/` (auch < 200 KB) bleiben; der
Ordner bleibt.

## Block 3: kleine Reste

### 3a: Reste in den 28 Ordnern aus der letzten Runde (184 Dateien gelöscht)

In den 28 Ordnern (`screenshots/fp-show/`, `tv-layout/`, `runde-kisten/`,
`runde-kaputte-stellen/`, `design-n/`, `runde-mythic/`, `runde-11/`,
`haus-app/`, `runde-wochenzug/`, `design-p/`, `baustein-2/`, `design-h/`,
`runde-rotation/`, `runde-taler/`, `runde-tv-koppeln/`, `essen/`,
`runde-ap-vorher/`, `runde-ao/`, `runde-ah/`, `fp-handy/`, `kiste/`,
`anmeldung/`, `start-desktop/`, `tv-kopplung/`, `runde-e/`, `runde-12/`
sowie `docs/screenshots/heilbronn/` und `docs/screenshots/wochenpack/`)
lagen noch 184 Dateien. Kein Ordner wird irgendwo genannt. 18 Dateien
hatten einen Namenstreffer, der sich als Kollision mit einem anderen Pfad
erwies (z. B. `messung.json` → `screenshots/runde-48/messung.json`,
`messwerte.json` → `screenshots/baustein-1/messwerte.json`, `handy.png` →
`start-handy.png`, `01-tv-koppeln-1920.png` → `tmp/e2e-tv-koppeln.mjs`
schreibt nach `…/screenshots/runde-tv-neu`, `tv-1280x720.png` →
`screenshots/runde-63/`), alle übrigen 166 waren auch einzeln nirgends
genannt. **184 Dateien, 22.537.120 Bytes (21,49 MiB)** gelöscht, je Datei
ein Commit; die 28 Ordner sind damit leer und weg.

### 3b: ungenannte Dateien in genannten Ordnern (behalten)

Die 196 Dateien aus der letzten Runde waren alle in den 28 gelöschten
Ordnern und sind mit Block 3a weg. Übrig bleiben 380 Dateien (245,9 MiB),
deren Name nirgends vorkommt, deren Ordner aber in Skripten, Plänen oder
`tmp/` genannt wird, z. B. `screenshots/tv-*-keyart/` (von den
`scripts/tv-*-start-check.mjs` geschrieben), `screenshots/design-i/nachher/`
(`scripts/tv-welle-i-check.mjs`), `screenshots/handy-fehlwege/`
(`scripts/handy-fehlwege-check.mjs`), `screenshots/verbinden/`
(`scripts/verbinden-check.mjs`), `screenshots/runde-62/`, `runde-as/`,
`runde-n/`, `runde-i2/`, `runde-i3/` (`tmp/`-Skripte). **Nicht gelöscht**:
Ordner ist referenziert, also nicht eindeutig.

## Prüfungen (nach jedem Block)

| Block | `npx tsc --noEmit` | `npm run build` | `npm run check:tv` |
| --- | --- | --- | --- |
| 1 README | 0 | 0 (Compiled 108 s) | 19 grün, 0 rot, 13:45 min, `EXIT=0` |
| 2 docs/screenshots | 0 | 0 (Compiled 105 s) | 19 grün, 0 rot, 12:54 min, `EXIT=0` |
| 3 Reste | 0 | 0 (Compiled 98 s) | 1. Lauf 18 grün, 1 rot (13:13 min): `tv-erreichbarkeit-check`, Abschnitt Handy-Fernbedienung, `page.goto /tv` durch zweite Navigation unterbrochen – Zeitfehler, kein Bezug zu gelöschten Dateien; Einzellauf `tv-erreichbarkeit-check` grün (1:31 min); 2. voller Lauf **19 grün, 0 rot**, 12:15 min, `EXIT=0` |

## Summe dieser Runde

- Gelöscht: **147 + 184 = 331 Dateien, 149.494.020 Bytes = 142,57 MiB**
  (Block 1 ändert nur Doku).
- Commits: `33b1542` (README), 147 Datei-Commits (Block 2), 184
  Datei-Commits (Block 3), dazu dieser Doku-Commit.

## Offen

- `docs/screenshots/`: 51 Dateien > 200 KB bleiben (51 = 198 − 147), weil
  einzeln oder über Sammelreferenz gebraucht.
- 380 Dateien in genannten Ordnern (3b) bleiben, weil der Ordner von
  Skripten/Plänen referenziert wird; nur ein Teil der Dateien wird direkt
  gebraucht (z. B. die Keyart-Screenshots der `tv-*-keyart`-Ordner entstehen
  bei jedem Check-Lauf neu, alte Dateien darin sind Beiwerk).
- Die kleinen Dateien in den 28 Ordnern sind leer; `design-i/vorher/` bleibt
  (19 Dateien > 200 KB, Vorher-Hälfte zu `design-i/nachher/`).
