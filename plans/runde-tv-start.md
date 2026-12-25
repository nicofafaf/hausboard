# Runde TV-Start: /tv als ruhiges Hauptmenü

## Vorher (Stand 55fdaec, Screenshots screenshots/runde-63/tv-*.png)

- Oben die Reiterleiste „Heute, Essen, Haus, TV, Spiele“ mit gelbem Unterstrich.
- Eine Reihe alter Karten (Haus bei Nacht, Teller, Haus, TV, Spiele), Hintergrund
  mit 22 % Deckkraft. Aktive Karte nur 1,08-fach vergrößert, alle Karten fast
  gleich hell, dazu ein 4 px dicker Messingrahmen mit Leuchtschein.
- Bei 1920 × 1080 endet die Reihe bei etwa x = 1440: ein Viertel der Breite
  bleibt leer, oben und unten viel toter Raum. Alles wirkt wie eine Folie.
- Unten Tastaturhinweise „← → wählen“ und „Enter öffnen“; „Enter“ passt nicht
  zur Fernbedienung.

## Jetzt

- `components/buehne/TvStart.tsx` und `components/buehne/tv-start.css`:
  eine Reihe mit fünf Karten, die aktive Karte wächst auf 1,45-fache Breite,
  ist hell und trägt eine 3-px-Messingkante und einen Messing-Titel (36–48 px).
  Die übrigen Karten bleiben dunkel (Bild `brightness(0.52)`) und grau.
- Keine Reiterleiste, keine Tastenkürzel. Unten ein Satz:
  „Pfeiltasten wählen · OK öffnet“.
- Alte Keyart nur als dunkler Hintergrund (Deckkraft 0,16, entsättigt).
- Fokus liegt beim Laden auf Karte 1. Pfeiltasten (links/rechts/oben/unten)
  wechseln mit Umlauf, OK/Enter öffnet.
- Der globale Fokusring aus `app/design-system.css` (mit Leuchtschein) wird
  für `.tvs__card` abgeschaltet; der Fokus ist die große helle Karte selbst.
- `app/tv/page.tsx` nutzt nur noch `TvStart`; `/tv/buehne` bleibt unverändert.

## Messung

`BASE=http://127.0.0.1:3019 TV_STATE=tmp/tvstart-state.json node scripts/runde-tv-start-check.mjs`

Ergebnis in `screenshots/tv-start/messung.json`, Screenshots daneben.
