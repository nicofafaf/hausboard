# Runde 10 – Haus 3D mit Räumen und Geräten

## Was gebaut ist
- Eigene Unterseite `/haus/3d`, verlinkt von `/haus` (Karte „Haus 3D“).
  Vier Ebenen (UG, EG, 1. OG, DG), insgesamt 16 Räume und 9 Geräte als
  prozedurale 3D-Platzhalter (Orthographic-Canvas, Lambert-Material,
  Umgebungslicht + atemndes Richtungslicht mit 6-s-Periode, keine Schatten).
  Kein Neon, keine Emojis, keine Fremdassets.
- Zustände aus der Datenbank: Wochenrotation für Spülmaschine und
  Waschmaschine (diese/nächste Woche), TV an/aus, offene Aufgaben und
  Wochenpunkte je Raum; TV-Ansicht mit leerer Zuschauer-ID (private Räume
  ohne Zahlen).
- TV-Bühne `haus3d` („Haus 3D“) im Fernseher-Button des Handys; Bedienung
  mit ◀ ▶ (Ebene), ▲ ▼ (Auswahl), OK (Auswahl öffnen), Zurück (schließen).
- TV-Präsenz über `Session.lastUsedAt` der TV-Rolle, Heartbeat alle 20 s,
  online bei Kontakt < 60 s. Kein Schema-Umbau.
- Doku: `docs/HAUS3D.md` mit Tabelle aller 25 Platzhalter (Kennung, Raum,
  Typ, Quellpfad) und Ersetzungsweg; Hinweis in `docs/ASSETS.md`.

## Messwerte (Playwright, Chromium mit SwiftShader-Software-Rendering)
Rohwerte: `screenshots/runde-3d/messwerte.json`, Screenshots daneben.
- Handy 390×844: Tipp auf „Haus 3D“ bis Seite 187 ms, bis Canvas 593 ms;
  Ebenen-Tipp 4,9 ms, Raum-Tipp 2,2 ms, Geräte-Tipp 1,6 ms; Bildrate
  45,3 fps im letzten Lauf, in früheren Läufen 53–60 fps; kleinster Text
  16 px, kleinste Taste 54×44 px; kein Dokument-Scrollen; alle vier Ebenen
  erreichbar (UG 4 Räume/2 Geräte, EG 6/5, 1. OG 3/1, DG 3/1).
- TV 1920×1080: Laden 865 ms, Canvas 1280 ms; Text min. 28 px, Tasten min.
  84×48 px; kein Scrollen, kein abgeschnittener Text. TV 1280×720: Text
  28 px, Taste 84×44 px, kein Scrollen.
- TV-Bildrate im Software-Renderer: 12,1 fps im letzten Lauf (frühere
  Läufe 15–28 fps). Ursache gemessen: mit ausgeblendetem Canvas 60 fps;
  der Canvas allein kostet unter SwiftShader den Großteil. Mit echtem GPU-
  Rendering nicht messbar in dieser Umgebung – **auf einem echten TV/GPU
  ungeprüft**.
- Fernbedienung: Kachel „Haus 3D“ vorhanden; Senden 196 ms; Status
  „Am Fernseher: Haus 3D.“; vorher TV aus, nach TV-Ping „TV läuft“ und
  „Fernseher · läuft“; danach „TV läuft“ am Handy. Keine Konsolenfehler.

## Design (selbst angesehen)
Gut: warmes Messing für aktive Ebene/Auswahl und den ausgewählten Raum,
dunkle Platte mit niedrigen Wandschnitten, Geräte (Spülmaschine mit
Programmfenster, Herd mit Kochfeldern, Kühlschrank, TV mit hellem Bild,
Waschmaschine, Bad, Terrasse mit Tisch) sind klar erkennbar; die
TV-Liste ist ruhig und sehr gut lesbar, Detailkarte trennt Raum/Gerät
deutlich; Handy-Layout zeigt Modell, Ebenenreiter mit offenen Zahlen und
die Gerätekarte ohne Scrollen.
Nicht ideal: Im TV-Detail „Gästezimmer“ taucht der Aufgabentitel
„Gästezimmer“ doppelt auf (echter Dateninhalt). Die 3D-Fläche am TV ist
wegen der reduzierten Auflösung (dpr 0.8) leicht weich; unter SwiftShader
bleibt die TV-Bildrate niedrig.

## Prüfungen
- `npx tsc --noEmit`: 0 Fehler.
- `npm run build`: erfolgreich.
- `npm test`: siehe Abschlussbericht; neue Tests in
  `lib/haus3d/model.test.ts` (10) und `lib/tv/presence.test.ts` (3),
  `lib/tv/buehne.test.ts` auf 7 Stages.
- Zeitlimit-Wackler in `lib/wochenpack` mit erhöhtem Limit einzeln bestätigt.

## Offen
- Bildrate am echten Handy (Mittelklasse) und am echten TV mit GPU messen.
- Echte Fotos/GLBs unter den Quellpfaden aus `docs/HAUS3D.md` ablegen.
- 2D-Fallback ohne WebGL ist eingebaut, aber nicht im Browser erzwungen
  getestet.
