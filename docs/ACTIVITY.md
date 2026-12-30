# Activity: Zeichnen, Pantomime, Beschreiben

Stand: 26. Dezember 2026 · Diese Datei beschreibt nur, was im Code steht.

Activity ist ein eigener Modus im Spiele-Bereich, neben FamilieParty, Solo und
der Spielewelt. Der Fernseher ist Bühne und Anzeigetafel, die Handys sind
Karteikarte, Stoppuhr und Punktezettel. Gezeichnet und geraten wird auf Papier.

## Wo der Code liegt

| Stelle | Inhalt |
| --- | --- |
| `data/activity.json` | 1115 Begriffe auf Deutsch (zeichnen 184 leicht / 188 schwer, pantomime 187 / 186, beschreiben 184 / 186), keine Marken, keine Abstrakta |
| `lib/activity/pool.ts` | Kategorien, Labels, Hinweise, `activityDeck` (mischt, dedupliziert über Kategorien, gibt jeden Begriff nur einmal je Partie) |
| `lib/activity/engine.ts` | Regeln: Teams, Züge, Timer, Punkte, Runden, Sieg; `publicActivity` gibt den Begriff nie an den TV weiter |
| `lib/activity/runtime.ts` | Räume im Speicher, Timer, Abos (SSE), jüngster Raum für den TV, Sichtbarkeit des Ergebnisses (10 Min.) |
| `lib/activity/server.ts`, `lib/activityActions.ts` | Serverzugriff, Eröffnen und Beitreten |
| `app/api/activity/[code]/{state,events,action}`, `app/api/activity/latest` | API |
| `app/activity`, `app/activity/[code]` | Handy: Eröffnen, Beitreten, Team, Begriff, Richtig/Weiter, Zwischenstand |
| `app/tv/activity`, `components/activity/ActivityTv.tsx` | TV: Lobby, Zug, Zwischenstand, Siegerbild |
| `components/activity/ActivityHand.tsx`, `useActivityRoom.ts`, `tv-activity.css`, `app/activity/activity.css` | Oberfläche und gemeinsamer Raumhaken |
| `app/tv/spiele`, `app/(shell)/bereich/spiele` | Einträge im Spiele-Bereich (Activity steht am Handy als zweite Karte zwischen FamilieParty und Solo, mit dem Kartenmotiv `public/art/karten/activity-v2.jpg`) |
| `scripts/activity-check.mjs` | Playwright-Prüfung und Screenshots nach `screenshots/activity/` |

## Regeln

- 2 bis 4 Teams, Standard sind **Team Messing** und **Team Licht**. Namen sind
  frei wählbar, dazu kommen auf Wunsch Team Feder und Team Tinte.
- 1 bis 3 Runden (Standard 2). Eine Runde sind Züge je Team, ein Zug sind 60
  Sekunden für so viele Begriffe wie das Team schafft.
- Ein Zug gehört einem Team. Die darstellende Person öffnet den Begriff am
  eigenen Handy, zeichnet, spielt oder beschreibt auf Papier. Das eigene Team
  ruft. **Richtig** gibt einen Punkt und den nächsten Begriff, **Weiter** gibt
  nur den nächsten Begriff.
- Läuft die Zeit ab, endet der Zug. Es folgt 12 Sekunden Zwischenstand am TV
  und am Handy; die Spielleitung kann mit **Weiter** überspringen. Der letzte
  Zug geht direkt ins Ergebnis.
- Es gewinnt das Team mit mehr Punkten. Bei Gleichstand teilen sich beide
  Teams den Sieg. Das Siegerbild erscheint am TV.

## Begriff bleibt geheim

Der Begriff liegt nur im Server-Raum und im `publicActivity`-Ergebnis für die
darstellende Person. Der TV-Abruf (`publicActivity(room, "tv")`) und fremde
Handys bekommen ihn nie; sie sehen Timer, Kategorie, aktives Team, Runde und
Punkte. Wer den Begriff bekommt, steht über die Sitzung fest, nicht über eine
mitgeschickte Spieler-ID.

## Barrierefreiheit und Gestaltung

- TV: `TvKeyart`-Hülle mit `tv-keyart.css`, Text ab 28 px, Ziele ab 56 px,
  Kontrast ab 4,5:1, kein Scrollen, keine Tastaturhinweise, kein `:has()`.
- Handy: Text ab 16 px, Ziele ab 44 px, kein Querscrollen.
- Farben nur `#0b0d10`, Messing `#c9a227`, warmes Licht `#f2efe9`, Grau
  `#9aa3ad`. Kein Neon, kein Blau, keine Emojis.
- `prefers-reduced-motion` schaltet Übergänge ab.

## Partie starten

1. Am TV `/tv/activity` öffnen (oder am TV `/tv/spiele` → Activity). Der TV
   übernimmt den jüngsten Raum selbst.
2. Am Handy `/activity` öffnen, „Neue Runde eröffnen“ drücken und die
   Familien-Codes eingeben; oder mit dem angezeigten Code beitreten.
3. Jede Person wählt ihr Team. Die Spielleitung stellt Runden und Teamnamen ein
   und drückt „Partie starten“.
4. Im Zug zeigt das Handy der darstellenden Person den Begriff. Alle anderen
   sehen nur, wer dran ist.

## AAA-Feinschliff (Dezember 2026)

- **Klassik-Vorauswahl:** Ab vier Personen in der Lobby wählt der Server
  automatisch Klassik vor; bei zwei bis drei bleibt Würfel-Solo. Eine
  ausdrückliche Wahl am TV (`modusGewaehlt`) überschreibt die Vorauswahl und
  bleibt auch bei weiteren Beitritten gültig. Der Modus-Schalter bleibt sichtbar.
- **Kamera:** In der 3D-Ebene zoomt die Szene beim Zug sanft auf das aktuelle
  Feld (560 ms, nur `transform`, Ursprung auf dem Feld). Bei
  `prefers-reduced-motion` gibt es keinen Zoom. Im 2D-Rückfall hebt stattdessen
  eine kurze Opacity-/Scale-Animation das Feld hervor; reduziert bleibt es ruhig
  markiert.
- **Kontrollansicht Solo:** In Würfel-Solo blendet „Kontrollansicht“ am TV eine
  ruhige Tafel ein: Stand jeder Figur (Feld, Punkte) und der nächste Schritt,
  ohne Canvas, ohne Animation und ohne Ton (auch Timer-Ticks und Würfelsignal
  schweigen). „Zurück“ führt zum Brett.
- **Kategorie-Kartenrücken:** Sechs eigene SVG-Rücken (3:4, `viewBox 0 0 660 880`)
  für Alltag, Wortspiel, Sport & Körper, Technik & IT, Filme & Serien, Reise &
  Essen in `components/activity/ActivityKartenruecken.tsx`. TV und Handy zeigen
  dasselbe Thema (`publicActivity.thema`), nie den Begriff. Begriffe aus dem
  alten Pool bekommen deterministisch eines der sechs Themen.
- **Messung:** `scripts/activity-fps-check.mjs` misst die Bildrate mit einem
  `requestAnimationFrame`-Sampler (Median der Frame-Abstände) in 3D und 2D bei
  1920×1080 und 1280×720 auf dem Brett und während des Zooms.
- **Gänsehaut-Intro:** Beim Öffnen des Spielbretts fährt die Kamera 1050 ms ein
  (`scale 1.14 → 1`, Opacity 0,35 → 1), während das Messinglicht einmal aufzieht
  (nur `transform` und `opacity`). Im Vorschau-Brett, nach der Kontrollansicht
  und bei `prefers-reduced-motion` bleibt das Brett sofort ruhig.
- **Podium:** Am Partieende steht Platz 1 mittig erhöht, Platz 2 links, Platz 3
  rechts (ab Platz 4 eine ruhige Zeile) mit warmem Licht von oben, Namen,
  Punkten und Reihenfolge. Eine kurze Tonfolge (sechs Töne, ca. 0,9 s) begleitet
  den Moment. Bei `prefers-reduced-motion` steht nur das Licht ruhig da, ohne
  Bewegung.
- **Handy-Kartenrücken:** Der verdeckte Kartenrücken nutzt den Platz neben der
  Karte (ca. 108 px bei 360×740, ca. 117 px bei 390×844, mind. 96 px sichtbar)
  und die Karte passt auf beiden Größen ohne Scrollen.
- **Sony-Silk-Abnahme:** Kein `:has()`, kein `color-mix()`, kein Subgrid; alle
  Übergänge und Keyframes nutzen nur `transform` und `opacity` (Figuren bewegen
  sich ohne `left/top`-Transition, der Timer läuft über `scaleX`). Zahlen
  liefert `scripts/activity-final-check.mjs`.

## Prüfen

- `npx vitest run lib/activity` (Pool und Regeln)
- `npx tsc --noEmit`
- `scripts/activity-keyarts-check.mjs`, `scripts/activity-aaa-rest-check.mjs`
  und `scripts/activity-fps-check.mjs` (Playwright, Server auf Port 3027 mit
  `HAUSBOARD_TEST_WURF=6` für die fps-Messung; AAA zusätzlich mit
  `HAUSBOARD_TEST_START_FELD="Nico=4,Selina=29,Lukas=29"`).
- `scripts/activity-final-check.mjs` deckt TV-Hauptmenü, Lobby mit 4 Handys,
  Klassik bis zum Sieg, Solo mit Kontrollansicht, 2D-Rückfall, reduced motion,
  Intro, Podium, Handy-Kartenrücken (360×740 und 390×844) und den
  Sony-Silk-Scan ab (Server auf Port 3027 mit `HAUSBOARD_TEST_WURF=6` und
  `HAUSBOARD_TEST_START_FELD="Nico=5,Selina=29,Lukas=29,Mia=29"`).
- Gegen einen laufenden Dev-Server mit Datenbank:
  `BASE=http://127.0.0.1:3017 TV_STATE=/tmp/activity-tv-state.json ACTIVITY_PINS='{"nico":"22012","selina":"22811"}' node scripts/activity-check.mjs`
  (ca. 4–5 Minuten, schreibt `screenshots/activity/` und `messung.json`).

## Offen

- Räume liegen im Speicher des Servers wie bei der Spielewelt; ein Neustart
  beendet laufende Partien.
- Begriffe lassen sich bisher nicht am Handy ergänzen; der Pool kommt aus
  `data/activity.json`.
