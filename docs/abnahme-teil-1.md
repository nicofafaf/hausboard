# Abnahme Teil 1 – Runden 38 bis 47 (Runde 48, ehrlich gemessen)

**Stand:** Branch `freebuff/stand-2026-12-22`, Basis `f7c5838`. Gemessen am 2026-12-24T09:10:53.583Z gegen einen frischen lokalen Produktions-Build (`npm run build` → `npm start` auf `127.0.0.1:3012`, kein Dev-Server). Werkzeug: Playwright/Chromium, Sitzungsstände `tmp/r32-family-state.json` und `tmp/r32-tv-state.json`, Test-Datenbank auf Port 5433.

**Schwellen:** Handy 390×844 und Laptop 1280×720: Text ≥ 16 px, Ziele ≥ 44 px; TV 1920×1080 auf `/tv*`: Text ≥ 28 px, Ziele ≥ 56 px, kein senkrechtes Scrollen. Kontrast ≥ 4,5:1 überall. „Cut“ = Text in einem sichtbaren Kasten mit `overflow: hidden/clip`, dessen Inhalt größer als der Kasten ist. Altfarben = berechnete Farben außerhalb `#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`. Alle 21 Seiten wurden in allen drei Größen gemessen = **63 Messungen**.

## Kennzahlen

| Messgröße | Ergebnis |
| --- | --- |
| Seiten / Größen / Messungen | 21 / 3 / 63 |
| Seiten mit mindestens einem Verstoß | 26 von 63 Messungen |
| HTTP nicht 200 | 3 (nur `/dev/artbibel`: 404 in allen drei Größen) |
| Waagerechter Überlauf | 2 Messungen (`/dev/marke`: Handy 489 > 390, Laptop 1451 > 1280) |
| Senkrechtes Scrollen auf TV-Seiten | 0 |
| Abgeschnittener Text | 3 Messungen (nur `/tv`, `/tv/buehne`, `/tv/haus` in der 390-px-Ansicht) |
| Kleinste Schrift unter Schwelle | 10 (kleinste Schrift insgesamt 14 px) |
| Zu kleine Ziele | 4 (`/einstellungen`: „Abmelden“ 38 px hoch; `/familieparty`: Kästchen 22×22 px – je Laptop und 1920) |
| Kontrastverstöße | 6 Messungen, max. 2 pro Seite (`/dev/marke` 2,23:1; `/dev/artbibel` 1,08:1) |
| Altfarben | 14 Messungen, max. 4 verschiedene Farben (`/haus/3d`, `/einstellungen`, `/familieparty`, `/tv/buehne`, `/dev/styleguide`, `/dev/artbibel`) |
| Emojis im gerenderten Text | 0 |
| Konsolenfehler | 3 (nur `/dev/artbibel`: 404; TV-Seiten mit TV-Sitzung: 0) |
| Fälle bestanden | 4 von 5 |

## Tabelle je Seite (HTTP · Überlauf · Schrift · Ziele · Kontrast · Altfarben · Emoji · Cut · Konsole)

| Seite | Handy 390×844 | Laptop 1280×720 | TV 1920×1080 |
| --- | --- | --- | --- |
| `/` | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/haus` | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/haus/3d` | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 1 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 1 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/woche` | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/tag` | 200 · X ok / Y 248px · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok / Y 33px · 14px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 14px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/packs` | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/packs/sammlung` | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 14px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 14px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/essen` | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/essen/kisten` | 200 · X ok / Y 879px · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok / Y 1203px · 14px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok / Y 891px · 14px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/einstellungen` | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 4 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 4 · Kontrast 0 · Alt 4 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 4 · Kontrast 0 · Alt 4 · Emoji 0 · Cut 0 · Konsole 0 |
| `/mehr` | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/familieparty` | 200 · X ok / Y 85px · 16px · Ziele< 0 · Kontrast 0 · Alt 1 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok / Y 1297px · 16px · Ziele< 3 · Kontrast 0 · Alt 2 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok / Y 1206px · 16px · Ziele< 3 · Kontrast 0 · Alt 2 · Emoji 0 · Cut 0 · Konsole 0 |
| `/familieparty/brett` | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 16px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/tv` | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 39 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/tv/buehne` | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 30 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/tv/haus` | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 12 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/tv/familieparty` | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/tv/spiele` | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok · 28px · Ziele< 0 · Kontrast 0 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/dev/styleguide` | 200 · X ok / Y 126px · 16px · Ziele< 0 · Kontrast 0 · Alt 1 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok / Y 106px · 14px · Ziele< 0 · Kontrast 0 · Alt 1 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok / Y 106px · 14px · Ziele< 0 · Kontrast 0 · Alt 1 · Emoji 0 · Cut 0 · Konsole 0 |
| `/dev/marke` | 200 · X-Überlauf 99px / Y 4000px · 16px · Ziele< 0 · Kontrast 1 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X-Überlauf 171px / Y 1496px · 16px · Ziele< 0 · Kontrast 1 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 | 200 · X ok / Y 1136px · 16px · Ziele< 0 · Kontrast 1 · Alt 0 · Emoji 0 · Cut 0 · Konsole 0 |
| `/dev/artbibel` | 404 · X ok · 16px · Ziele< 0 · Kontrast 2 · Alt 1 · Emoji 0 · Cut 0 · Konsole 1 | 404 · X ok · 14px · Ziele< 0 · Kontrast 2 · Alt 1 · Emoji 0 · Cut 0 · Konsole 1 | 404 · X ok · 14px · Ziele< 0 · Kontrast 2 · Alt 1 · Emoji 0 · Cut 0 · Konsole 1 |

## Fünf echte Durchläufe (Antippen statt fetch)

| Fall | Ergebnis | Messwert |
| --- | --- | --- |
| a Aufgabe am Handy abhaken | bestanden | `/tag`: Zeile angetippt, „Erledigt“ getippt; Moment mit „+Punkte“ und „Taler“ erschienen (Punkte sichtbar, Taler sichtbar); Ton im Log: aufgabe (2 Noten) |
| b Kiste öffnen, Ergebnis abwarten | bestanden | `/essen/kisten/staffel`: Alltagskiste, Ziehen → `.kk-result` erschienen („Alltagskiste · AlltagFrikadellen mit Caesar-Salat, Römersalat, Parmesa…“). Ton im Log: kein Ton (Kisten-Tonschalter stand auf aus) |
| c FamilieParty am Brett starten, Spielerwechsel | nicht bestanden | `/familieparty/brett` → „Übungsrunde starten“ → Raum 786818; „Runde starten“ getippt, Lobby bleibt bei „Plätze 1 von 4“; TV `/tv/familieparty` zeigt „Keine Partie“; kein `spielerwechsel` im TV-Log (0 Töne) |
| d TV-Bühne öffnen, per Tastatur durchschalten | bestanden | `/tv/buehne` (Haus 3D): Pfeil rechts 4× wechselt die Etage (1. OG · Erstes Obergeschoss → DG · Dachgeschoss → UG · Untergeschoss → EG · Erdgeschoss), Pfeil runter wechselt den Raum, Enter öffnet die Auswahl; 6 verschiedene Zustände gemessen; Töne im TV-Log: keine |
| e Ton aus, Aufgabe abhaken | bestanden | `/einstellungen`: Schalter „Töne“ aus (`aria-checked=false`, `hb:audio:an=aus`); danach `/tag` abgehakt: Moment sichtbar, aber 0 Töne im Log (erwartet 0) |

## Klang-Prüfung

- **13 Töne einzeln ausgelöst:** alle 13 bestanden – je Ton ein Aufruf über `window.__hausAudio.spiele`, Ereignis genau 1× im Spur-Log: aufgabe (2 Noten, 230 ms), punkte (3 Noten, 270 ms), kiste (4 Noten, 350 ms), fehler (2 Noten, 320 ms), spielerwechsel (2 Noten, 220 ms), rundeStart (3 Noten, 340 ms), rundeEnde (3 Noten, 390 ms), aufdecken (3 Noten, 260 ms), intro (3 Noten, 390 ms), richtig (2 Noten, 220 ms), falsch (2 Noten, 290 ms), ticken (1 Noten, 60 ms), sieg (4 Noten, 400 ms).
- **120-ms-Sperre:** erster `ticken` true, zweiter sofort false und nur 1 Log-Eintrag; nach 150 ms wieder true, danach 2 Einträge.
- **Schalter hält nach Reload:** aus → `aria-checked=false`, `localStorage hb:audio:an=aus`, `istAn=false`; an → `aria-checked=true`, `hb:audio:an=an`, `istAn=true` (beide Reloads gemessen).
- **prefers-reduced-motion:** `matchMedia` true, Schalter an, Ton spielbar (2 Log-Einträge) – nicht blockiert.
- **Ehrliche Lücke:** Im echten Kisten-Durchlauf (Fall b) kam kein `kiste`-Ton im Log an, weil der kisteneigene Ton-Schalter im Testkonto auf „aus“ stand. Die Auslösung über `lib/audio` ist belegt, der Weg über die Kisten-Oberfläche mit eingeschaltetem Ton nicht.

## Offene Liste

| Punkt | Messung / Stand | Status |
| --- | --- | --- |
| /wochenzug | HTTP 404 | offen |
| Wochenpokal | keine Datenquelle im Repo | offen |
| Wochenpack-CSV | Datei fehlt im Repo | offen |
| Selina bei /woche und /sonntag | wird auf / umgeleitet | offen |
| Kistenstaffel-Ziehung | 409 in der Test-DB (Fall b unten) | offen |
| Push-Abo am iPhone | nicht geprüft (kein Gerät) | offen |
| /dev/styleguide und /dev/marke ohne Login | ohne Login erreichbar (Quell-/Auftragsstand) | offen |
| /tv/haus | bleibt 2D | offen |
| Echtes Sony-TV und iPhone | nie geprüft | offen |
| Ladezeit-Ziel 5 s | nicht erreicht (nicht neu gemessen) | offen |
| /dev/artbibel | HTTP 404 auf diesem Build | offen |
| /dev/marke | waagerechter Überlauf bei 390 px (489 > 390) und 1280 px (1451 > 1280) | offen |
| Kistenton am Handy | Beim echten Öffnen kein Ton im Log (Ton-Schalter der Kiste stand auf aus) | offen |

## Was fertig und belegt ist

- 21 Seiten sind gegen den Produktions-Build vermessen; 0 Emojis, 0 senkrechtes Scrollen auf TV-Seiten, 0 Kontrast-/Überlaufprobleme außerhalb von `/dev/artbibel` und `/dev/marke`.
- Die Töne sind zentral in `lib/audio/toene.ts`; alle 13 lösen je einmal aus, die 120-ms-Sperre greift, der Schalter hält nach Reload und Reduced Motion blockiert Ton nicht.
- Fälle a, b, d und e sind mit Antippen / Tastatur gemessen bestanden.
- Pflichtchecks auf diesem Build: `tsc` 0, `build` 0, `runde-43` bis `runde-47` je Exit 0.

## Was offen ist

- Fall c: FamilieParty-Runde braucht mehr als einen Spieler; allein bleibt die Lobby bei „Plätze 1 von 4“, der TV zeigt „Keine Partie“, kein Spielerwechsel-Ton messbar.
- `/dev/artbibel` liefert 404; `/dev/marke` läuft bei 390 und 1280 waagerecht über und hat einen Kontrastverstoß (2,23:1) im Druck-Hinweis.
- 14-px-Texte auf `/tag`, `/packs/sammlung`, `/essen/kisten`, `/dev/styleguide` (Laptop und 1920) und `/dev/artbibel`.
- Restliche Altfarben in `/haus/3d`, `/einstellungen`, `/familieparty`, `/tv/buehne`, `/dev/styleguide` (u. a. `rgb(18,22,28)`, `rgb(63,110,168)`, Weiß, Alpha-Töne).
- Zu kleine Ziele: „Abmelden“ 38 px hoch auf `/einstellungen`, Kästchen 22 px auf `/familieparty`.
- `/tv`, `/tv/buehne`, `/tv/haus` werden in der 390-px-Ansicht abgeschnitten (39, 30 und 12 Stellen) – TV-Seiten sind für 1920 px gebaut.
- Kisten-Ton im echten Ablauf (siehe Klang-Hinweis).

## Nur am Rechner geprüft / am echten Gerät offen

- Alles wurde im Headless-Chromium auf demselben Rechner gemessen; kein echtes Sony-TV, kein iPhone, kein echtes Handy, kein Lautsprecher-Klangtest.
- `prefers-reduced-motion` wurde über Browser-Emulation geprüft, nicht an einem Gerät beobachtet.
- Ladezeit auf echter Hardware und im WLAN wurde nicht gemessen; das Ziel 5 s ist weiter offen.
- Push-Abo am iPhone nicht geprüft.

## Screenshots (`screenshots/runde-48/`, 14 Stück)

`handy-.png`, `handy-tag.png`, `handy-familieparty-brett.png`, `laptop-haus.png`, `laptop-woche.png`, `laptop-einstellungen.png`, `tv-tv-buehne.png`, `tv-tv-haus.png`, `tv-tv-familieparty.png`, `fall-a-aufgabe-390.png`, `fall-b-kiste-390.png`, `fall-c-familieparty-tv.png`, `fall-d-tv-buehne-tastatur.png`, `fall-e-ton-aus-390.png`

**Rohdaten:** `screenshots/runde-48/messung.json` (alle 63 Seitenmessungen, Fälle, Klang, offene Punkte).
