# Welle G – gemeinsame Abnahme Handy und TV (Runde 18)

Stand: 23.12.2026, Branch `freebuff/stand-2026-12-22` auf `69dbadd` (Welle F), kein Deploy.
Gemessen mit Chromium/Playwright gegen `http://127.0.0.1:3012` (Production-Build,
Test-DB `hausboard` auf Port 5531). Kein echtes Handy und kein echtes TV-Gerät; Touch
wurde per CDP-Touchevents simuliert. Rohwerte: `tmp/r18-phone390.json`,
`tmp/r18-tv1280.json`, `tmp/r18-tv1920.json`, `tmp/r18-palette.json`,
`tmp/r18-scenarios.json`, `tmp/r18-scenarios.log`, `tmp/r18-verify.json`.

## Was in Welle G geändert wurde (nur echte Mängel)

| Stelle | Befund vorher | Änderung | Nachher gemessen |
|---|---|---|---|
| `/tv/familieparty` (TV-Shell) | Marke 24,3/25,6 px, Button 145/153×44 px; Shell blendete `.tvgate` nicht aus | `.tvgate` in Shell-Ausblendung, Mindestziel- und Fokuslisten; „FamilieParty öffnen“ als 327×56-Ziel | min. Text 28 px, Ziel 327×56 px, Kontrast 16,95, kein Scrollen |
| `/tv/familieparty` Farbtasten | `/tv/familieparty` fehlte im Farbtasten-Mapping | `lib/tv/welleF.ts`: Rot Bühne, Grün Titel, Gelb Hinweis, Blau Start; Test in `welleF.test.ts` ergänzt | 6 Tests grün, TV-Farbtasten sichtbar |
| Einstellungen (Handy) | Checkboxen 44×22 px (Ziel unter 44 px) | `.settings-check input` auf 44×44 px | kleinstes Ziel 69×44 px, `tinyTargets` 0 |
| Datums-/Zeitfelder (Handy) | Kein Fokusring am Feld | Fokusring am Elternfeld (`:focus-within`) in `budget.css` und `einstellungen.css` | Fokusring fehlt 0× auf allen 18 Handy-Screens |

Zusätzlich wurden die Welle-F-Werte auf allen TV-Seiten bestätigt: min. Text 28 px,
kleinstes Ziel 56 px hoch (wo Ziele vorhanden), kein Dokument-Scrollen, Leerzustände
in Klartext.

## Messwerte je Screen

Spalten: **min. Text** = kleinste sichtbare Schrift in px; **Ziel** = kleinstes
sichtbares Bedienziel (Breite×Höhe in px); **Scroll** = `scrollHeight/innerHeight`
senkrecht und `scrollWidth/innerWidth` waagerecht des Dokuments (zusätzliche innere
Scroller siehe unten); **Tab** = Tab-Schritte bis zur Hauptaktion (erster sinnvoller
Fokus, in Klammern die Aktion); **Kontrast** = WCAG-Verhältnis der wichtigsten
Überschrift gegen ihren Hintergrund; **Leerzustand** = Klartext-Leerzustand mit
nächstem Schritt (`ja`), Kandidatentext ohne erkannten nächsten Schritt (`Kandidat`)
oder keiner (`nein`). Auf 390 px ist die TV-Spalte leer, auf TV sind Ziele nur auf
Seiten mit Bedienzielen vorhanden.

| Größe | Screen | min. Text px | Ziel px | Scroll sh/ih · sw/iw | Tab bis Hauptaktion | Kontrast | Leerzustand |
|---|---|---|---|---|---|---|---|
| 390 | / | 16 | 80×44 | 844/844 · 390/390 | 2 (Dein Tag) | 8,04 | nein |
| 390 | /tag | 16 | 48×48 | 844/844 · 390/390 | 2 (Gäste-WC EG & UG komplett, 3 Punkte) | 16,95 | Kandidat: „Keine Termine gepflegt.“ (nächster Schritt im Text nicht erkannt) |
| 390 | /haus | 16 | 124×48 | 844/844 · 390/390 | 1 (Dein Tag) | 10,92 | nein |
| 390 | /haus/3d | 16 | 54×44 | 844/844 · 390/390 | 2 (UG, 6 offen) | 16,95 | nein |
| 390 | /woche | 16 | 69×44 | 844/844 · 390/390 | 2 (Zug öffnen) | 16,95 | ja: „Noch kein Zug für diese Woche. Öffne den Zug, um die Aufgaben fair zu ziehen.“ |
| 390 | /woche/zug | 16 | 69×44 | 844/844 · 390/390 | 2 (Wochenzug starten) | 16,95 | nein |
| 390 | /essen | 16 | 99×44 | 844/844 · 390/390 | 2 (Kiste öffnen) | 16,95 | Kandidat: „Noch nichts gewählt · 7 Züge offen“ |
| 390 | /essen/budget | 18 | 94×56 | 2180/844 · 390/390 | 6 (Ausgabe eintragen) | 16,95 | ja: „Noch kein Wochenbudget. Trage es unten ein, dann rechnet die Karte.“ |
| 390 | /essen/rueckblick | 18 | 106×56 | 1561/844 · 390/390 | 1 (‹ Budget) | 16,95 | ja: „Noch kein Wochenbudget. Trage es unten ein, dann rechnet die Karte.“ |
| 390 | /essen/kisten/staffel | 18 | 94×56 | 1540/844 · 390/390 | 2 (Ton aus) | 16,95 | Kandidat: „Offen: Bewohnerdaten unvollständig (1 von 3) …“ |
| 390 | /packs | 16 | 69×44 | 844/844 · 390/390 | 7 (Pack Bronze aufreißen) | 16,95 | nein |
| 390 | /mehr | 16 | 69×44 | 844/844 · 390/390 | 2 (Konto und Einstellungen) | 16,95 | nein |
| 390 | /chronik | 18 | 102×56 | 844/844 · 390/390 | 2 (Große Ansicht am TV) | 16,95 | Kandidat: „Noch kein mythisches Gericht gezogen. Die Mythic-Kiste öffnet sich mit einem Myt…“ |
| 390 | /fernbedienung | 16 | 76×48 | 844/844 · 390/390 | 8 (Koppeln) | 16,95 | ja: „Öffne den Code am Fernseher.“ (3 Schritte) |
| 390 | /verwalten | 16 | 69×44 | 844/844 · 390/390 | 7 (Person) | 16,95 | nein |
| 390 | /einstellungen | 16 | 69×44 | 844/844 · 390/390 | 2 (Einrichten) | 15,81 | Kandidat: „Noch nichts eingetragen“ |
| 390 | /verlauf | 16 | 69×44 | 844/844 · 390/390 | 1 (Woche) | 16,95 | nein |
| 390 | /familieparty/brett | 16 | 60×44 | 844/844 · 390/390 | 2 (Hauptaktion Brett) | 16,95 | nein |
| TV 1280 | /tv | 28 | 115×56 | 720/720 · 1280/1280 | 1 (Pause) | 16,95 | nein |
| TV 1280 | /tv/buehne | 28 | – | 720/720 · 1280/1280 | – | 16,95 | Kandidat: „Nichts offen“ |
| TV 1280 | /tv/zug | 28 | – | 720/720 · 1280/1280 | – | 16,95 | ja: „Noch kein Zug. Starte ihn am Handy in der Fernbedienung unter ‚Zug‘.“ |
| TV 1280 | /tv/kisten | 28 | 172×56 | 720/720 · 1280/1280 | 9 (Ziehen) | 16,95 | nein |
| TV 1280 | /tv/chronik | 28 | 275×56 | 720/720 · 1280/1280 | 1 (Zurück) | 16,95 | Kandidat: „Noch kein mythischer Zug“ |
| TV 1280 | /tv/budget | 28 | 142×56 | 720/720 · 1280/1280 | 1 (Zurück) | 16,95 | ja: „Noch kein Budget gesetzt. Setze es am Handy unter Essen → Budget.“ |
| TV 1280 | /tv/muell | 28 | 146×56 | 720/720 · 1280/1280 | 1 (Zurück) | 16,95 | Kandidat: „Keine Termine gepflegt“ |
| TV 1280 | /tv/sonntag | 28 | 160×56 | 720/720 · 1280/1280 | 1 (Weiter) | 16,95 | nein |
| TV 1280 | /tv/haus | 28 | – | 720/720 · 1280/1280 | – | 8,95 | nein |
| TV 1280 | /tv/essen | 28 | 220×56 | 720/720 · 1280/1280 | 4 (Gratis Alltagskiste) | 16,95 | ja: „Noch kein Gericht aufgedeckt. Öffne am Handy unter Essen ein Wochenpack.“ |
| TV 1280 | /tv/erinnerung → /tv?ambient=1 | 28 | 165×56 | 720/720 · 1280/1280 | – | 8,04 | nein |
| TV 1280 | /tv/rueckblick | 28 | 56×56 | 720/720 · 1280/1280 | 1 (Bild 1) | 16,95 | nein |
| TV 1280 | /tv/pack → /tv/essen | 28 | 220×56 | 720/720 · 1280/1280 | 1 (Kistenstaffel) | 16,95 | ja: „Noch kein Gericht aufgedeckt. Öffne am Handy unter Essen ein Wochenpack.“ |
| TV 1280 | /tv/uebersicht → /tv/buehne | 28 | – | 720/720 · 1280/1280 | – | 16,95 | Kandidat: „Nichts offen“ |
| TV 1280 | /tv/familieparty | 28 | 327×56 | 720/720 · 1280/1280 | 1 (FamilieParty öffnen) | 16,95 | Kandidat: „Keine Partie“ (Hinweis: „Öffnet FamilieParty auf dem Handy.“) |
| TV 1920 | /tv | 28 | 115×56 | 1080/1080 · 1920/1920 | 1 (Pause) | 16,95 | nein |
| TV 1920 | /tv/buehne | 28 | – | 1080/1080 · 1920/1920 | – | 16,95 | Kandidat: „Nichts offen“ |
| TV 1920 | /tv/zug | 28 | – | 1080/1080 · 1920/1920 | – | 16,95 | ja: „Noch kein Zug. Starte ihn am Handy in der Fernbedienung unter ‚Zug‘.“ |
| TV 1920 | /tv/kisten | 28 | 172×56 | 1080/1080 · 1920/1920 | 9 (Ziehen) | 16,95 | Kandidat: „Offen: Bewohnerdaten unvollständig (1 von 3) …“ |
| TV 1920 | /tv/chronik | 28 | 275×56 | 1080/1080 · 1920/1920 | 1 (Zurück) | 16,95 | Kandidat: „Noch kein mythischer Zug“ |
| TV 1920 | /tv/budget | 28 | 142×56 | 1080/1080 · 1920/1920 | 1 (Zurück) | 16,95 | ja: „Noch kein Budget gesetzt. Setze es am Handy unter Essen → Budget.“ |
| TV 1920 | /tv/muell | 28 | 146×56 | 1080/1080 · 1920/1920 | 1 (Zurück) | 16,95 | Kandidat: „Keine Termine gepflegt“ |
| TV 1920 | /tv/sonntag | 28 | 160×56 | 1080/1080 · 1920/1920 | 1 (Weiter) | 16,95 | nein |
| TV 1920 | /tv/haus | 28 | – | 1080/1080 · 1920/1920 | – | 8,95 | nein |
| TV 1920 | /tv/essen | 28 | 220×56 | 1080/1080 · 1920/1920 | 4 (Gratis Alltagskiste) | 16,95 | ja: „Noch kein Gericht aufgedeckt. Öffne am Handy unter Essen ein Wochenpack.“ |
| TV 1920 | /tv/erinnerung → /tv?ambient=1 | 28 | 165×56 | 1080/1080 · 1920/1920 | – | 8,04 | nein |
| TV 1920 | /tv/rueckblick | 28 | 56×56 | 1080/1080 · 1920/1920 | 1 (Bild 1) | 16,95 | nein |
| TV 1920 | /tv/pack → /tv/essen | 28 | 220×56 | 1080/1080 · 1920/1920 | 1 (Kistenstaffel) | 16,95 | ja: „Noch kein Gericht aufgedeckt. Öffne am Handy unter Essen ein Wochenpack.“ |
| TV 1920 | /tv/uebersicht → /tv/buehne | 28 | – | 1080/1080 · 1920/1920 | – | 16,95 | Kandidat: „Nichts offen“ |
| TV 1920 | /tv/familieparty | 28 | 327×56 | 1080/1080 · 1920/1920 | 1 (FamilieParty öffnen) | 16,95 | Kandidat: „Keine Partie“ (Hinweis: „Öffnet FamilieParty auf dem Handy.“) |

Zusätzliche Messungen:
- Inventar-Route `/wochenzug`: HTTP **404** („This page could not be found.“), Screenshot
  `wochenzug-404-390x844.png`; der Wochenzug liegt unter `/woche/zug` (gemessen).
- `/tv/buehne` leitet bei laufendem Wochenzug auf `/tv/zug` um (TV-Übernahme);
  `/tv/erinnerung` → `/tv?ambient=1`, `/tv/pack` → `/tv/essen`,
  `/tv/uebersicht` → `/tv/buehne`. Die Umleitungen wurden auf den Zielrouten gemessen.
- Handy 1280×1920 (zusätzlich, nicht gefordert): keine `tinyTargets`, keine Scroll- oder
  Fokusring-Verstöße; min. Text 20–28 px.
- `tinyTargets` auf allen 18 Handy-Screens und allen 15 TV-Seiten: **0**. `lowContrast`:
  0 echte Treffer; die 10 Treffer in `/tag`, `/essen/budget`, `/essen/kisten/staffel`,
  `/einstellungen`, `/verlauf`, `/tv/kisten` sind Messartefakte der transparenten
  Gold-Gradient-Buttons (dunkle Schrift `rgb(11,13,16)` auf Gold, als Hintergrund wurde
  fälschlich die dunkle Fläche gelesen).
- Kontrast der wichtigsten Schrift liegt zwischen **8,04** (`Start`, `/tv/erinnerung`)
  und **16,95**; `/tv/haus` 8,95, `/haus` 10,92, `/einstellungen` 15,81.

### Scrollen und innere Scroller

Dokument-Scrollen tritt am Handy nur auf den drei langen Seiten `/essen/budget`
(2180/844), `/essen/rueckblick` (1561/844) und `/essen/kisten/staffel` (1540/844) auf.
Zusätzlich messen einige Seiten innere Scroller statt Dokument-Scroll:
- `/haus`: `rooms__strip` waagerecht 932 px Inhalt bei 366 px Breite.
- `/haus/3d`: `h3d__striprow` waagerecht 932/366.
- `/woche`: `detail__main` senkrecht 4941/673 und waagerecht 366/366.
- `/einstellungen`: `detail__main` senkrecht 17030/673 (viele deaktivierte Felder).

Auf allen TV-Seiten bei 1280×720 und 1920×1080: **kein** Dokument- oder inneres
Scrollen (`sh = ih`, `sw = iw`, `innerScroll = []`).

### Handy ohne Maus

- **Ziele:** alle sichtbaren Ziele ≥ 44 px hoch; kleinstes gemessenes Ziel 80×44
  (Start), 48×48 (`/tag`), 54×44 (`/haus/3d`), 69×44 (`/woche`, `/woche/zug`, `/packs`,
  `/mehr`, `/verwalten`, `/einstellungen`, `/verlauf`), 60×44 (`/familieparty/brett`).
- **Tastatur:** Tab erreicht auf jedem der 18 Screens alle Fokussierbaren
  (`visited = tabbable`); fehlender Fokusring **0** auf allen Screens. Auf
  `/einstellungen` wurden 187/200 besucht (Rest in deaktivierten Fieldsets), auf
  `/essen/budget` 17/17, `/woche` 48/48, `/verlauf` 17/17, `/fernbedienung` 8/8.
- **Wischen:** CDP-Touch-Wischen (Start→Move→End) auf allen 18 Handy-Screens: `ok`,
  Scrollposition folgt der Geste bis `max`; auf Seiten ohne Scrollinhalt bleibt sie 0.
- **Fokusringe:** sichtbar am eigenen Element oder am Elternfeld (`:focus-within`),
  u. a. für Datums- und Zeitfelder.

## Fünf Bedienwege (Nico → Selina → TV)

Alle Szenarien wurden mit getrennten Playwright-Kontexten (Nico-PIN, Selina-PIN, TV-
Kopplungsstatus) gegen den laufenden Build durchgespielt. Screenshots:
`szenario-tv-fernbedienung-1280x720.png`, `szenario-tv-zug-1280x720.png`,
`szenario-tv-buehne-nach-zug-1280x720.png`.

1. **Aufgabe abhaken.**
   „Wenn ich als Nico unter `/tag` die Aufgabe ‚Große Wohnzimmerreinigung · 3 Punkte‘
   abhake, und der TV auf `/tv` läuft, dann sieht Selina unter `/haus/wohnzimmer` den
   Eintrag ‚Wohnzimmer komplett … erledigt · zuletzt Nico · 23.12.2026‘ und der TV
   zeigt nach dem Neuladen 22 statt 19 Punkte diese Woche.“
   Gemessen: Nico 19 → 22 Punkte (38 → 44 Taler), Button-Rückmeldung „Erledigt +3 Punkte“;
   TV 19 → 22 Punkte; Selina unter `/haus/wohnzimmer`: „Wohnzimmer komplett“ mit
   „erledigt“ und „zuletzt Nico · 23.12.2026“ (der Aufgabenname der Raumseite lautet
   dort „Wohnzimmer komplett“, nicht „Große Wohnzimmerreinigung“). (Durch weitere
   Testläufe stieg der Wochenstand danach auf 25 Punkte; das ist nicht Teil dieses
   Szenarios.)

2. **Wochenzug starten.**
   „Wenn ich als Nico unter `/woche/zug` ‚Wochenzug starten‘ antippe und im Dialog
   ‚Ja, jetzt ziehen‘ bestätige, und der TV auf `/tv/zug` steht, dann sieht Selina auf
   dem Startbildschirm, auf den `/woche` für sie umleitet, den Hinweis ‚TV LÄUFT ·
   Wochenzug · Zug am TV ansehen oder starten‘, und der TV zeigt statt ‚Wartet auf den
   Zug‘ die Ziehung mit ‚Nico 27 Punkte · gleich verteilt‘.“
   Gemessen: Nico-Ergebnis „Gezogen von Nico · Lauf 1 · 23.12., 02:34“, „Nico 27 Punkte“,
   Karten wie „Garten / Stellplatz / Vorgarten“, „Große Küchenreinigung“, „Flur &
   Treppenhaus“; TV vorher „Wartet auf den Zug“, nachher „Zieht eine Karte …“ mit den
   Karten; Selina `/woche` → `/` mit Banner „TV LÄUFT Wochenzug“.

3. **Sonntagsritual abschließen.**
   „Wenn ich als Nico unter `/sonntag` in Schritt 1 für KW 51 ‚Woche abschließen‘
   antippe, und der TV auf `/tv/sonntag` steht, dann sieht Selina am eigenen Handy
   `/sonntag` nicht (Weiterleitung auf `/`), und der TV zeigt ‚WOCHE ABSCHLIESSEN ·
   KW 51 · Woche abgeschlossen · 0 Taler gutgeschrieben‘.“
   Gemessen: Nico wechselt von Schritt 1 auf Schritt 2 („Woche abgeschlossen – nichts
   doppelt gebucht.“), weil KW 51 bereits gebucht war; TV zeigt identisch „Woche
   abgeschlossen“, „0 Taler gutgeschrieben“, „Nico 0 Punkte · 0 Taler“; Selina wird von
   `/sonntag` auf `/` umgeleitet. Einschränkung: Selina hat auf diesem Screen keinen
   Zugriff (siehe offene Stellen).

4. **Budgetausgabe eintragen.**
   „Wenn ich als Nico unter `/essen/budget` 7,77 € mit dem Zweck ‚Welle G Test‘
   eintrage, und der TV auf `/tv/budget` steht, dann sieht Selina unter
   `/essen/budget` den neuen Stand 20,27 € samt Eintrag ‚Welle G Test · 7,77 €‘ und der
   TV zeigt nach dem Neuladen ebenfalls 20,27 € statt 12,50 €.“
   Gemessen: Nico 12,50 → 20,27 €, Eintrag sichtbar; Selina 20,27 € und Eintrag sichtbar;
   TV 12,50 → 20,27 €. Der Testeintrag wurde danach wieder entfernt (`removed: true`).

5. **TV per Handy-Fernbedienung schalten.**
   „Wenn ich als Nico unter `/fernbedienung` den sechsstelligen Code vom TV eingebe,
   koppele und ‚Haushalt‘ antippe, und der TV auf `/tv/buehne` steht, dann sieht Selina
   unter `/haushalt` (umgeleitet auf `/haus`) die Hausübersicht mit 22 Punkten und
   offenen Räumen, und der TV wechselt von der Bühne ‚Heute‘ auf ‚Haushalt‘ mit
   ‚Der Abend startet um 19:00. Nico 22 von 81‘.“
   Gemessen: Code gefunden, `paired: true`, Fernbedienung zeigt „Verbunden“,
   „TV-BILD Haushalt“, „Gerade steuert: Nico“; TV `data-stage` `heute` → `haushalt`;
   Selina `/haushalt` → `/haus` mit 22 Punkten diese Woche und Raumkacheln.
   Hinweis: Dieses Szenario wurde vor dem Wochenzug-Start gemessen; während der
   laufenden Ziehung leitet `/tv/buehne` auf `/tv/zug` um.

## Farbe und Palette

Der Scan (`tmp/r18-palette.mjs`, 23 Routen) fand außerhalb der vier Kernfarben
(`#0b0d10`, `#c9a227`, `#f2efe9`, `#9aa3ad`) folgende tatsächlich verwendeten Farben:
- Flächen `rgb(18,22,28)` (#12161c): 21 Fundstellen, u. a. Start, `/tag`, `/haus`,
  `/haus/3d`, `/woche`, `/essen/*`; `rgb(16,20,26)` (#10141a): 2 Fundstellen
  (`/haus/3d`, `/woche`).
- Rahmen `rgb(38,44,52)` (#262c34): 4 Fundstellen (`/woche`, `/verlauf`, `/tv`,
  `/tv/rueckblick`); `rgb(30,37,46)` (#1e252e): 2 Fundstellen (`/fernbedienung`,
  `/einstellungen`).
- Text `rgb(244,228,175)` (#f4e4af): 2 Fundstellen (`/haus`, `/haus/3d`);
  Gold-Verlauf `rgb(217,179,66)` (#d9b342) am `/tag`-Button.
Diese Abweichungen wurden in Welle G nicht umgebaut (wäre ein Theme-Umbau über viele
Komponenten); sie stehen offen.

## Offene Stellen

1. **Serverfassung `/tv/haus` fehlt auf `origin`:** Der im Auftrag genannte Merge
   `2349ef2` ist weder lokal noch per `git ls-remote` auf `origin` vorhanden (dort nur
   `69dbadd`). Gemessen wurde daher unsere Route mit `TvHausStage` (Etagenkacheln,
   min. Text 28 px, Kontrast 8,95, keine Ziele, kein Scrollen), **nicht** die
   Server-Fassung mit `TvHaus`, offenen Aufgaben, Müll und Wichtig. Die Welle-F-Schicht
   konnte nicht in die nicht verfügbare Serverdatei eingearbeitet werden; `app/tv/layout.tsx`
   und `components/tv/TvScreen.tsx` blieben unverändert.
2. **Palette:** dunkle Flächen (#12161c/#10141a), Rahmen (#262c34/#1e252e), Text
   (#f4e4af) und Gold-Verlauf (#d9b342) liegen neben den vier Kernfarben (siehe oben).
3. **Route `/wochenzug`:** existiert nicht (404); der Wochenzug ist unter `/woche/zug`
   erreichbar. Ein Link auf `/wochenzug` wurde in diesem Lauf nicht gefunden; die Route
   wurde als 404 dokumentiert.
4. **Rollen von Selina:** `/woche` und `/sonntag` leiten Selina auf `/` um; dadurch sah
   sie in Szenario 2 nur den TV-Banner auf `/`, in Szenario 3 nur die Startseite.
5. **Kistenstaffel-Ziehung:** Beim Versuch, die Alltagskiste am TV zu ziehen, antwortete
   die API mit HTTP 409 und „Kein passendes Gericht in dieser Kiste“ (Test-DB); das
   Szenario wurde deshalb durch die Fernbedienung ersetzt. Nicht behoben (Datenlage/
   Ursache nicht Teil von Welle G).
6. **Umleitungen:** `/tv/erinnerung` → `/tv?ambient=1`, `/tv/pack` → `/tv/essen`,
   `/tv/uebersicht` → `/tv/buehne`, `/tv/buehne` → `/tv/zug` bei laufendem Zug.
7. **Messumgebung:** kein echtes Handy/TV; Touch per CDP, TV per Desktop-Kontext mit
   gekoppeltem Zustand. `lowContrast`-Treffer auf Gold-Buttons sind Messartefakte
   (transparenter Hintergrund), keine echten Kontrastfehler.

## Checks

- `npx tsc --noEmit`: Exit 0.
- `npm run build`: Exit 0 (Production-Build mit Test-`DATABASE_URL`).
- `npm test`: Exit 0, **247 Testdateien, 1718 Tests bestanden** (davon 6 in
  `lib/tv/welleF.test.ts`).
- Emoji-Scan über Textdateien in `app/`, `components/`, `lib/` (988 Dateien):
  **0 Treffer** (der Binärscan von `app/icon.png` ist kein Textfund).
- Screenshots: `screenshots/design-g/` (89 Dateien, u. a. je Screen/Größe, Szenarien,
  404-Screenshot); Sichtprüfung von `tv-familieparty-1280x720.png`,
  `einstellungen-390x844.png`, `essen-budget-390x844.png`, `tv-haus-1280x720.png`.
