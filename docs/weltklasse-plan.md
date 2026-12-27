# HausBoard Weltklasse-Plan

Stand: 27. Dezember 2026 · Branch `freebuff/stand-2026-12-22` (Basis `9c2d52e`)
Status: Analyse und Plan. Kein Produktcode geändert, kein Deploy.

Leitsatz: **Ein Haus, ein Licht, vier Bereiche.** Alles, was Nico am Esstisch,
im Wohnzimmer und am Handy sieht, kommt aus derselben Welt (dunkler Raum,
warmes Licht, Messing) und benutzt dieselben vier Bausteine: Bereichsleiste,
Kartenreihe, eine große Handlung, ruhige Fußzeile.

---

## 1. Ist-Stand mit Zahlen

### 1.1 Routen und Seiten

| Gruppe | `page.tsx` | Beispiele |
| --- | ---: | --- |
| TV (`app/tv/**`) | 25 | `/tv`, `/tv/buehne`, `/tv/lobby`, `/tv/koppeln`, `/tv/activity`, `/tv/familieparty`, `/tv/spiele`, `/tv/essen`, `/tv/kisten`, `/tv/zug`, `/tv/chronik`, `/tv/budget`, `/tv/muell`, `/tv/sonntag`, `/tv/rueckblick`, `/tv/erinnerung`, `/tv/erinnerung/abend`, `/tv/pack`, `/tv/uebersicht`, `/tv/haus`, `/tv/essen/[box]`, `/tv/essen/duell`, `/tv/essen/sammlung`, `/tv/sonntag/ritual`, `/tv/zug/ziehen` |
| Handy/Desktop in `app/(shell)` | 38 | `/`, `/tag`, `/heute`, `/meine`, `/tage`, `/woche`, `/woche/zug`, `/woche/pack`, `/einkauf`, `/muell`, `/haus`, `/haus/[area]`, `/haus/3d`, `/kalender`, `/chronik`, `/verlauf`, `/mein-verlauf`, `/figur`, `/personen`, `/verwaltung`, `/verwalten`, `/einstellungen`, `/mehr`, `/gast-info`, `/bestaetigen`, `/papierkorb`, `/rueckblick`, `/sonntag`, `/abend`, `/willkommen`, `/zuruecksetzen`, `/bereich/*` (8), `/dev/*` (8) |
| Essen (`app/essen/**`) | 9 | `/essen`, `/essen/kisten`, `/essen/kisten/[box]`, `/essen/kisten/staffel`, `/essen/sammlung`, `/essen/budget`, `/essen/rueckblick`, `/essen/duell`, `/essen/einkauf` |
| Spiele (`app/spiele/**`) | 10 | `/spiele`, `/spiele/solo`, `/spiele/beitreten`, `/spiele/[game]`, `/spiele/[game]/[code]`, `/spiele/[game]/[code]/tv`, `/spiele/welt`, `/spiele/welt/[code]`, `/spiele/welt/beitreten`, `/spiele/familieparty/[code]/zuschauer` |
| FamilieParty (`app/familieparty/**`) | 6 | `/familieparty`, `/familieparty/brett`, `/familieparty/spiel`, `/familieparty/spiel/tv`, `/familieparty/spiel/sofort`, `/familieparty/spiel/sofort/[code]` |
| Dev (`app/dev/**`) | 7 | `/dev/familieparty`, `/dev/marke`, `/dev/teller*`, `/dev/wochenpack`, `/dev/schleuse-horkheim/pad` |
| Rest (Top-Level) | 24 | `/activity`, `/activity/[code]`, `/familieparty/*` (siehe eigener `app/familieparty`-Baum), `/fernbedienung`, `/fernbedienung/steuern`, `/koppeln`, `/verbinden`, `/packs*`, `/weltkarte`, `/wo-liegt-was`, `/willkommen`, `/verlauf`, `/mein-verlauf`, `/pflegen`, `/bereich/pflegen`, `/tag`, `/sonntag`, `/essen`-Teilbäume |
| **Summe** | **119** | plus 9 `layout.tsx`, 26 dynamische Detailrouten |

Weitere Kennzahlen (direkt aus dem Baum gezählt):

- **334 Dateien** in `components/`, **124 CSS-Dateien** mit **79.406 Zeilen**.
  Die drei dicksten: `app/(shell)/shell.css` (8.905), `app/familieparty.css` (7.977), `app/globals.css` (7.629).
- **15 TV-Bühnen-Zustände** (`TV_STAGES` in `lib/tv/buehne.ts`), davon 5 Startkarten (`START_CARDS`).
- **27 Dateien** benutzen `DetailPage` (Handy- und Desktop-Reste mit `showBack`, `AreaSwipe`).
- **42 Dateien** benutzen die `TvKeyart`-Hülle, **5** die neuen `HandyPage`/`HandyKarten`-Bausteine.
- **67 GLB**, **0 Video- oder Audiodateien**, **151 Bilder** (60 MB in `public/`), **60+ Keyart-JPGs** unter `public/art/keyart/start/`.
- **201 Testdateien** in `lib/`.
- `AUDIO_CREDITS.md` nennt 5 Altnamen; tatsächlich aktiv sind **13 Web-Audio-Signale** (`lib/audio/toene.ts`).

### 1.2 Doppelte Datenquellen (das größte Problem)

Müll existiert **zweimal parallel**, mit unterschiedlichen Regeln und Zuständen:

| | Alt: `WasteSchedule` | Neu: `WasteAppointment` + `WasteCycle` |
| --- | --- | --- |
| Modell | Rhythmus + Stichtag + Notiz + optionale API-Termine | Einzeltermine + Rhythmus je Art |
| Logik | `lib/haushalt/waste.ts` (Ausnahmen, Verschiebungen, Bestätigungen, Monatsansicht) | `lib/muell/karte.ts` + `lib/muell/store.ts` |
| Gelesen von | `/muell`, `/woche`, `/kalender`, `/tv/erinnerung`, `/tv/erinnerung/abend`, `/tv/uebersicht`, Push-Versand, Backup | `/tag`, `/haus`, `/tv/muell`, `/sonntag`, `/verwalten` (Tab Müll) |
| Zusatzdaten | `WasteConfirmation`, `WasteException` | keine |

Folge: Ein Mülltermin, den der Admin im Verwaltungs-Tab „Müll“ pflegt, erscheint auf `/tag`, `/haus`, `/tv/muell`, `/sonntag` – aber **nicht** auf `/muell`, `/woche`, `/kalender` oder in der TV-Erinnerung. Umgekehrt bleiben alte Rhythmus-Einträge in `/muell` sichtbar, obwohl die Müllkarte sie nicht kennt. Das ist kein Detail, das fällt am Esstisch sofort auf („warum steht der Termin am Handy, aber nicht am TV?“).

Weitere Dubletten und Reste:

- **Zwei Müll-Bezeichnungslisten**: `WASTE_TYPES` (6 Arten inkl. Schadstoff/Sonstiges) vs. `MUELL_ARTEN` (4 Arten).
- **Zwei Start-Erlebnisse**: `app/page.tsx` (Handy-Start mit vier Kacheln und `StartHouse`) und `app/tv/page.tsx` (TV-Start mit `START_CARDS`). `/heute`, `/meine`, `/tage` sind alte Detailseiten, die nicht mehr in der Leiste stehen.
- **Drei Spiele-Einstiege**: `/bereich/spiele`, `/spiele`, `/familieparty` plus die Lobby (`/tv/lobby`, `/verbinden`). Die neue Lobby (letzte 3 Commits) liegt neben den alten Spiele-Räumen (`/spiele/[game]/[code]`).
- **Zwei Verbowl-Namen**: `lib/sound/tones.ts` (Alt-Aliase) und `lib/audio/toene.ts` (13 aktuelle Signale).
- **Layout-Zugang**: `/tv/lobby` zeigt ohne TV-Recht „Du hast keinen Zugang. Frag eine berechtigte Person.“ mit einem einzigen Knopf „Heute“ (siehe Nicos Screenshot). Das ist eine Sackgasse, keine Erklärung.

### 1.3 Visuelle Muster (es sind mindestens 6 Welten)

1. **DetailPage-/AppFrame-Welt** (38 Shell-Seiten, 27 mit `DetailPage`): Topbar, Zurück-Knopf, Hauptknopf über der Leiste, `AreaSwipe`.
2. **Handy-Kartenwelt** (`HandyStart`, `HandyPage`, `HandyKarten`, `handy-welle5.css` 2.145 Zeilen): neuer Start + Tag/Essen/Haus.
3. **TvKeyart-Hülle** (42 Dateien) über der alten `tv-hb.css` / `tv-wave-i.css` / `tv-welle-f.css`-Schicht, mit `TvFace`-Wasserzeichen, fester Farbtastenleiste und `!important`-Overrides.
4. **Essen-Welt** (`EssenShell`, `essen-welle-e.css`, `essen-budget-fix.css`, `packs.css`, `kisten.css`, `duell.css`).
5. **Spiele-Welt** (`familieparty.css` mit Türkis/Navy/Neon-Resten, `welt.css` mit Violett, Brett-3D, Activity, Lobby).
6. **Dev-/Styleguide-Welt** (7 Seiten) und Prozedural-3D (`Haus3D`, `brett3d`).

Dazu kommen **über 40 alte Blau-/Türkis-/Neon-rgb-Werte**, 477 Verläufe, 7 `backdrop-filter`, 66 `position: fixed`, 243 `!important` (Zahlen aus `plans/design-sanierung.md`, Stand Runde 31; die Dateien sind seither nur gewachsen).

### 1.4 Wo es sich nicht wie eine Top-App anfühlt

- **Kein roter Faden zwischen TV und Handy.** Der TV hat 5 Startkarten, die Handy-Leiste 5 andere Ziele (Heute, Essen, Haus, TV, Spiele), das Band „Mehr“ 6 weitere. Der Nutzer muss zwei Landkarten lernen.
- **Handy-Start und TV-Start erzählen verschiedene Geschichten.** Am TV: große Karten mit Keyart. Am Handy: Kacheln 2×2 + Aufgabenzeile. Kein gemeinsames Bereichsmodell.
- **Sackgassen und tote Enden.** `/tv/lobby` ohne Zugang, alte Routen ohne Zurück-Weg, TV-Seiten mit langen Listen auf Handy-Layout.
- **Uneinheitliche Typo- und Fokus-Regeln.** Design-Bibel fordert TV ≥ 28 px und Ziele ≥ 56 px; gemessene Seiten liegen teils bei 44–48 px Zielhöhe (`/tv/familieparty`, `/tv/essen`, `/tv/kisten` laut `messwerte.md`). Die Bibel sagt „immer sichtbar“, die Umsetzung ist seitenabhängig.
- **Kein Ton- und Bewegungsbild.** 0 Audiodateien, 13 leise Web-Audio-Signale, Übergänge wirken je Bereich anders (Keyart-Crossfade, `stvIn`, `CountUp`, `stage`-Animationen).
- **KI-Keyarts im öffentlichen Repo gegen die eigene Design-Bibel.** `docs/asset-herkunft.md` dokumentiert KI-Keyarts mit Nicos Freigabe (25./26.12.), `docs/design-bibel.md` §11 sagt: „Generierte Bilder … nie im öffentlichen Repo … nicht als Keyart“. Das muss entschieden werden (siehe Baustein 0).
- **Mischung aus 2D-SVG, prozeduralem 3D, GLB-Figuren und Keyart-JPGs.** Kein gemeinsamer Lichtraum, deshalb wirkt es „zusammengebaut“ statt aus einem Guss.

**Die drei wichtigsten Erkenntnisse**

1. **Die Daten sind doppelt, nicht nur die Optik.** Müll (und Teile der Spiele) laufen über zwei Quellen. Design-Sanierung ohne Datenvereinheitlichung ändert am Esstisch nichts.
2. **Es gibt zu viele Einstiege, nicht zu wenige Seiten.** 119 Routen, 6 visuelle Welten, aber kein gemeinsames Bereichsmodell. Aufräumen heißt konsolidieren und weiterleiten, nicht neu bauen.
3. **Die Bausteine für Weltklasse existieren schon halb.** Tokens, 60 UI-Symbole, Keyarts, 3D-Figuren, Web-Audio, Fokus-System, Lobby. Es fehlt die **eine Hülle**, die alles zusammenhält.

---

## 2. Recherche: Wie machen es AAA-Spiele und Top-Apps?

Nur belegte Quellen, keine erfundenen Regeln.

### 2.1 Navigation, Fokus und Bereiche

| Quelle | Kernerkenntnis | Übernahme für HausBoard |
| --- | --- | --- |
| [Steam Client Update: Big Picture](https://store.steampowered.com/oldnews/189167) | Controller-Navigation, klare Fokuszustände, sichtbare Infos beim Fokussieren, ruhige Navigationsspalte | Fokus zeigt Inhalt sofort (Keyart + eine Zeile), ohne Klick |
| [Steam Deck Case Study (Adam Mark Stevens)](https://adammarkstevens.com/projects/steam-deck) | Trennung zwischen häufigen Hauptbereichen und tieferen Funktionen | 4–5 Hauptbereiche, Rest in einer zweiten Ebene |
| [Android TV: Design for TV](https://developer.android.com/design/ui/tv/guides/foundations/design-for-tv) | 10-Fuß-Situation: weniger Elemente, größere Darstellung | TV zeigt eine Sache groß, nie Listen mit 20 Zeilen |
| [Android TV: Focus system](https://developer.android.com/design/ui/tv/guides/styles/focus-system) | Genau ein fokussierbares Ziel, Zustand über Skalierung/Rand/Fläche | Messing-Rahmen + 2 % Skalierung + Fettdruck (wie Design-Bibel §6) |
| [Android TV: Layouts](https://developer.android.com/design/ui/tv/guides/styles/layouts) | Reihen und Grids müssen Platz für vergrößerten Fokus lassen | Kartenabstand 24 px, Fokus wächst nach innen |
| [Apple: Designing for tvOS](https://developer.apple.com/design/human-interface-guidelines/designing-for-tvos) | Sanfte Fokus-Hervorhebung, große Bildsprache, ruhige Bewegung | Fokusübergang 120–240 ms, `ease-out` |
| [Apple: Focus and selection](https://developer.apple.com/design/human-interface-guidelines/focus-and-selection) | Fokus bewegen ≠ auswählen; Fokus allein öffnet nichts | Am TV: Fokus wandert, OK öffnet, Zurück schließt |
| [Unreal Common UI](https://dev.epicgames.com/documentation/unreal-engine/common-ui-plugin-for-advanced-user-interfaces-in-unreal-engine) | Modale/Untermenüs als eigene Fokus-Ebenen, Tastenhinweise je Gerät | Dialoge fangen Fokus; Fußzeile zeigt TV-Tasten bzw. Handy-Tipps |
| [Godot: Keyboard/Controller Navigation](https://docs.godotengine.org/en/stable/tutorials/ui/gui_navigation.html) | Explizite Fokus-Nachbarn für Vier-Wege-Navigation | Fokuswege in `lib/tv/keys.ts` zentral, nicht pro Seite |
| [WCAG 2.2 Fokus sichtbar](https://www.w3.org/WAI/WCAG22/Understanding/focus-appearance-minimum) | Fokusindikator mit Fläche und 3:1 Kontraständerung | Messingrahmen 3 px auf `#0b0d10` = 8,0:1 (Design-Bibel §9) |
| [W3C `prefers-reduced-motion`](https://www.w3.org/WAI/WCAG22/Techniques/css/C39) | Systemeinstellung reduziert Bewegung | Bereits Tokens vorhanden; pro Baustein prüfen |

### 2.2 Übergänge, Hero und Ruhe

| Quelle | Kernerkenntnis | Übernahme |
| --- | --- | --- |
| [Netflix TV: Video-Vorschauen](https://about.netflix.com/news/new-netflix-tv-experience-includes-video-previews-that-speed-your-next-selection) | Kurze Vorschau beschleunigt Auswahl und vermittelt Stimmung | Hero-Schleife 6–8 s, stumm, nur bei Fokus, nicht als Pflicht |
| [HBO Max TV-Redesign](https://www.streamingmediablog.com/2021/03/hbomax-user-experience-updates.html) | Dauerhaft sichtbare Seiten-Navigation, großer Hero, Reihen | TV: Bereichsleiste immer sichtbar, Hero besetzt max. 60 % |
| [Disney+ Redesign](https://www.disneyplus.com/explore/articles/disney-plus-app-redesign-new-features?categoryid=2849266) | Video-Hero + Themenreihen | Ein Hero pro Fläche, keine zweite Bewegung daneben |

Hinweis: Für Netflix/Disney+/HBO Max gibt es keine öffentliche Spezifikation mit harten Zeiten. Die Zahlen in diesem Plan stammen aus der eigenen Design-Bibel (120–400 ms) und bleiben Projektregel.

### 2.3 Assets: Quellen und Lizenzen

| Bedarf | Quelle | Lizenz | Nutzung |
| --- | --- | --- | --- |
| 3D-Modelle Haus/Möbel | [Poly Haven Models](https://polyhaven.com/models) ([Lizenz](https://polyhaven.com/license)) | CC0 | Eigene GLB für Haus 3D, Küche, Terrasse |
| 3D stilisiert | [Kenney Assets](https://kenney.nl/assets) ([FAQ](https://kenney.nl/support)) | CC0 | Einzelne Requisiten, Icons in 3D |
| 3D mit Filter | [Poly Pizza CC0](https://poly.pizza/explore?lic=1), [Sketchfab herunterladbar](https://sketchfab.com/3d-models?features=downloadable) | CC0/CC-BY je Modell | Nur CC0/CC-BY, Attribution eintragen |
| PBR-Materialien | [ambientCG](https://ambientcg.com/) ([Lizenz](https://docs.ambientcg.com/license/)) | CC0 | Holz, Messing, Putz als Kacheln |
| HDRI warmes Licht | [Poly Haven HDRIs](https://polyhaven.com/hdris) | CC0 | Bereits `artist_workshop_2k.hdr` im Repo |
| UI-Sounds | [Kenney UI Audio](https://kenney.nl/assets/ui-audio), [Freesound](https://freesound.org/search/) | CC0 (Freesound je Sound prüfen) | Optional; Standard bleibt Web Audio |
| Hero-Video | [Mixkit](https://mixkit.co/license/), [Coverr](https://coverr.co/license), [Pexels](https://www.pexels.com/license/) | Eigene Lizenzen, kommerziell erlaubt, keine NC | Nur als Fallback; besser eigene Blender-Schleifen |
| Tools | [Blender](https://www.blender.org/about/license/), [meshoptimizer/gltfpack](https://github.com/zeux/meshoptimizer), [glTF-Transform](https://github.com/donmccurdy/glTF-Transform), [Mesh2Motion](https://mesh2motion.org/), [Material Maker](https://github.com/RodZill4/material-maker) | GPL (Tool) / MIT / CC0-Extras | gltfpack ist bereits eingebaut (`plans/runde-64-meshoptimizer.md`) |
| KI-Keyart | eigener Dienst, Dokumentation in `docs/asset-herkunft.md` | keine Standardlizenz; Nutzungsrechte nach Anbieterbedingungen ([OpenAI Terms](https://openai.com/policies/row-terms-of-use)) | Nur mit Freigabe, SHA-256, Prompt und Datensatz; nie als Kartenmotiv für FamilieParty |

**Nicht nehmen:** Quaternius (eigene QAL, nicht CC0), CC-BY-NC/ND/SA, Pixabay als „CC0“ deklarieren, unbekannte JPGs (9 Alt-JPGs in `public/kulissen` und `public/assets/familieparty` haben laut `docs/asset-plan.md` keinen Beleg).

---

## 3. Bereichsmodell: ein Haus, vier Bereiche, ein Ort für Essen

Vorschlag für die Bereichsleiste – identisch am TV oben, am Handy unten, am Desktop links:

| Bereich | Was drin ist | TV-Hauptfläche (eine Sache groß) |
| --- | --- | --- |
| **Heute** | Tages-Diashow: Aufgaben, nächster Mülltermin, offene Bestätigungen, Begrüßung, Sonntags-Banner | Tages-Diashow mit 3–5 Folien, 7 s pro Folie, manuell weiter |
| **Alltag** | Putzplan/Woche, Müll, Einkauf, Tage/Kalender, Verlauf, Sonntagsritual | „Was heute ansteht“ + nächster Mülltermin |
| **Küche** (bisher Essen) | Wochenplan, Kisten, Budget, Duell, Sammlung | Gericht der Woche / offene Kiste |
| **Spiele** | Activity, FamilieParty, Spielewelt, Wo liegt was, Solo, Lobby, Beitreten | Lobby-Einstieg mit Code und laufender Partie |
| **Haus** | Personen/Figuren, Taler, Chronik, Haus 3D, Einrichten (Admin) | Haus 3D mit leuchtenden Räumen + Namen |

**Prüfung der vorgeschlagenen Bereiche von Nico:**

- „Heute“ als Tages-Diashow: **ja**, eigener Bereich, weil das der erste Blick am TV ist.
- „Alltag/Haushalt“ (Putzplan, Müll, Woche, Einkauf): **ja**, aber Einkauf und Müll dürfen nicht als eigene TV-Hauptflächen konkurrieren – sie sind Karten in Alltag. Der eigene TV-Einstieg `/tv/muell` bleibt als Detailseite bestehen.
- „Spiele“ (Activity, FamilieParty, Minispiele, Lobby): **ja**. Die bisher getrennten Einstiege `/bereich/spiele`, `/spiele`, `/familieparty`, `/tv/lobby`, `/tv/spiele`, `/tv/familieparty` werden zu einem Bereich mit einer Kartenreihe (Lobby, FamilieParty, Activity, Spielewelt, Solo).
- „Haus/Familie“ (Charaktere, Chronik, Taler): **ja**, ergänzt um „Haus 3D“ und „Einrichten“.
- **Was fehlt in Nicos Liste:** „Essen/Küche“. Das ist aktuell der zweitgrößte Bereich (9 Seiten Handy, 8 TV-Seiten, Kisten, Budget, Duell, Sammlung) und steht schon in der Leiste. Ihn unter Alltag zu verstecken würde die halbe App unsichtbar machen. Deshalb: eigener Bereich **Küche**.
- **Was kein eigener Bereich mehr ist:** „TV“ (bisher Hauptziel in der Handy-Leiste). TV ist ein Gerät, keine Aufgabe. Stattdessen: dauerhafte Aktion „TV steuern“ in der Handy-Leiste als kleiner Punkt/Knopf, und die Fernbedienung bleibt ein Tipp weit weg.
- **Was zusammengelegt wird:** alte Startseiten `/heute`, `/meine`, `/tage` werden Weiterleitungen auf `/tag`, `/alltag` bzw. `/kalender`; `/woche` und `/woche/zug` werden Karten in Alltag; `/packs`, `/packs/tv`, `/weltkarte`, `/wo-liegt-was` werden Karten in Spiele; „Mehr“-Band bleibt für seltene Dinge (Einstellungen, Verwalten, Papierkorb).

**Die gemeinsame Welt**

- **Eine 3D-Bühne für alle:** `HausScene` (heute prozedural) wird zur geteilten Welt: ein dunkles Wohnzimmer mit warmem Licht von links oben, Holztisch, Messingecken. TV, Handy-Header und Desktop nutzen dieselbe Szene, nur mit anderer Kamera (TV: weit, Handy: Nah auf Tischkante, Desktop: Seitenansicht).
- **Drei Ebenen, nie gemischt:** (1) 3D-Welt als Hintergrund (langsam, weich, stumm), (2) Keyart/Illustration als Karte (scharf, 16:9/3:4), (3) UI-Layer (flach, `#0b0d10`-Familie, Messing nur als Akzent).
- **Eine Lichtfarbe:** `#f2efe9` mit Warmton, ein HDRI (bereits CC0 `artist_workshop_2k.hdr` im Repo). Kein zweites Farbschema pro Bereich.
- **Ein Übergang:** Bereichswechsel = 380 ms Crossfade der Welt + 240 ms Kartenwechsel. Detailseite = 240 ms Einblenden von unten (8 px). Dialog = 240 ms. Kein Springen, kein Pulsieren.

---

## 4. Design- und Asset-Bedarfsliste

### 4.1 Feste Regeln (aus Nicos Vorgaben + Design-Bibel, verbindlich)

- Farben: Grund `#0b0d10`, Karte `#12161c`, Kante `#1e252e`, Messing `#c9a227`, warmes Licht `#f2efe9`, Sekundär `#9aa3ad`. Funktion nur bei Bedarf: Erfolg `#7bbf9a`, Warnung `#d98c5f`.
- Verboten: Neon, Blau, Glas/Blur, Verläufe außer Lichtschein, Emojis, fremde Markenfarben.
- Typo: Inter Tight (Titel/Zahlen), Inter (Text). TV ≥ 28 px, Kartenname 32–40 px, Bereichstitel 48–64 px. Handy ≥ 16 px, Ziel ≥ 44 px; TV Ziel ≥ 56 px.
- Kontrast ≥ 4,5:1 für Text, Fokus und Zustände. Farbe trägt nie allein Information.
- Kein Scrollen am TV (1920×1080 und 1280×720). Handy kein Quer-Scrollen.
- `prefers-reduced-motion: reduce`: alle Bewegung aus, Inhalte wechseln ohne Weg.
- Ton: deutsch, Du-Form, kurz, ruhig, keine Witze, keine Debug-Daten. Keine Emojis in Texten.
- Ton-Ausgabe: Web Audio, max. 400 ms, Gain ≤ 0,055, nur nach Geste, abschaltbar.

### 4.2 Bausteine (UI/UX)

| Baustein | Wofür | Herstellung | Ablage |
| --- | --- | --- | --- |
| `AreaBar` (TV oben, Handy unten, Desktop links) | Ein Bereichsmodell überall | Eigenbau aus `lib/shell/areas.ts` | `components/shell/` |
| `AreaCard` (3:4) | Karten in Bereichen | Eigenbau auf `hb/Karte` | `components/ui/hb/` |
| `HeroLoop` | Stummer 6–8 s Hero über dem Bereich | Eigene Blender-Schleife (WebM/MP4, 1280×720, < 900 KB) oder statisches Keyart mit langsamem Push | `public/hero/` |
| `FocusRingTv` | Ein Fokus für alle TV-Seiten | Eigenbau, ein Rahmen, 3 px Messing | `components/tv/` |
| `TvFoot` | Fußzeile im Grid (nie `fixed`) | Eigenbau, ersetzt `TvColorKeys`-Overlay | `app/tv/tv-frame.css` |
| `DayShow` | Tages-Diashow (Heute) | Eigenbau, Folien aus vorhandenen Daten | `components/start/` |
| `StateDe` (Leer/Laden/Fehler/Erfolg) | Einheitliche Zustände | Eigenbau aus `hb/Zustaende` | `components/ui/hb/` |
| `SoundButton` | Ton-Schalter sichtbar | Eigenbau | `components/ui/` |

### 4.3 Grafiken, Bilder, Hero-Videos

| Asset | Wofür | Herstellung | Lizenz | Ablage |
| --- | --- | --- | --- | --- |
| 5 Bereichs-Keyarts 16:9 | Startfläche je Bereich (TV/Desktop) | Eigene Blender-Szene mit Poly-Haven-CC0-HDRI (bevorzugt, ein Guss) oder KI-Keyart mit dokumentierter Freigabe | CC0/Projekt oder KI mit Nachweis | `public/art/keyart/start/<bereich>.jpg` |
| 20 Kartenmotive 3:4 | Karten in Heute/Alltag/Küche/Spiele/Haus | Eigene SVG im Tokens-Stil (kein Text) oder Blender-Render | Projekt (CC0) | `art/<bereich>/<name>-v1.svg` |
| 1 Tages-Diashow-Hero | Heute am TV | Blender-Schleife aus dem Haus-Innenraum (Kamera langsam vorwärts, 8 s Loop) | Projekt | `public/hero/heute-loop.webm` |
| Hero-Schleifen je Bereich (4) | Spiele, Küche, Haus, Alltag | Wie oben, je 6–8 s, stumm, 1280×720 | Projekt | `public/hero/<bereich>-loop.webm` |
| 60 UI-Symbole | Navigation, Zustände | Vorhanden in `components/ui/hb/Icon.tsx` | Projekt | bleibt |
| 30 FamilieParty-Karten + Rücken | Spielkarten | Vorhanden (eigene SVG) | Projekt | `public/assets/familieparty/` |
| 56 Ortsfotos | Wo liegt was | Wikimedia Commons, Quelle in `data/wo-liegt-was/places.json` | CC BY-SA (Attribution vorhanden) | bleibt |
| 9 Alt-JPGs ohne Beleg | Kulissen/Kartenrücken | Ersetzen durch eigene Renders oder belegen | offen | `public/kulissen/`, `public/assets/familieparty/` |
| OG-Bild / App-Icon | Teilen/Start | Vorhanden | Projekt | `public/og/`, `public/icons/` |

### 4.4 3D (GLB)

| Asset | Wofür | Herstellung | Lizenz | Ablage |
| --- | --- | --- | --- | --- |
| Haus-Innenraum (Wohnzimmer, Küche, Flur) | Gemeinsame 3D-Welt, TV-Hintergrund | Blender, modulare Wände + Möbel; Poly-Haven-Modelle oder Eigenbau, mit gltfpack optimiert | CC0/Projekt | `public/3d/haus/` (heute leer) |
| Requisiten: Tisch, Karte, Tonne, Kiste, Teller | Karten-Szenen, Diashow | Poly-Haven-CC0 / Kenney-CC0, kleiner als 150 KB je Teil | CC0 | `public/3d/haus/` |
| Charaktere | Figureneditor, TV, Brett | Vorhanden: `base_male/female`, 8 Haar-/Bartteile, `ual1.glb` | vorhandener Bestand | `public/3d/char/`, `public/3d/anim/` |
| FamilieParty-3D | Brett, Minispiele | Vorhanden, 28 Modelle + LOD, mit meshoptimizer gepackt | Projekt | `public/assets/familieparty3d/` |
| Licht: HDRI | Warmes Licht | Vorhanden `artist_workshop_2k.hdr` | CC0 | `public/art/keyart/hdri/` |
| Textur-Muster (Holz, Messing, Putz) | Karten, Hintergründe, CSS | ambientCG CC0 oder prozedural (vorhanden `brett-texturen.ts`) | CC0 | `public/art/keyart/tex/` |

Regel: Jedes neue GLB braucht Eintrag in `docs/ASSETS.md` (Quelle, Lizenz, Erzeugung, Dreiecke, Dateigröße). Budget am TV: Welt ≤ 3 MB GLB gesamt, ≤ 60 Draw Calls, 1280×720 ≥ 50 fps Median.

### 4.5 Sounds und Motion

| Asset | Wofür | Herstellung | Lizenz | Ablage |
| --- | --- | --- | --- | --- |
| 13 Signale (`aufgabe`, `punkte`, `kiste`, `siegel`, `spielerwechsel`, `rundeStart`, `rundeEnde`, `aufdecken`, `intro`, `richtig`, `falsch`, `ticken`, `sieg`) | Rückmeldung am Handy/TV | Vorhanden Web Audio | Projekt (CC0) | `lib/audio/toene.ts`, Credits ergänzen |
| 3 neue Signale: `bereich` (Bereichswechsel am TV), `folie` (Diashow), `fokus` (Fokus am TV) | Navigation hörbar machen | Eigene Web-Audio-Komposition (Sinus/Dreieck, ≤ 300 ms) | Projekt | `lib/audio/toene.ts` |
| Optional: 5 UI-Klicks | Falls Web Audio zu dünn | Kenney UI Audio | CC0 | `public/audio/` + `AUDIO_CREDITS.md` |
| Motion-Tokens | Einheitliche Übergänge | Vorhanden in `app/design/tokens.css` | Projekt | bleibt |
| Reduzierte Bewegung | Pflicht | `@media (prefers-reduced-motion: reduce)` zentral | – | `app/design/` |

### 4.6 Offene Entscheidung (Block 0)

KI-Keyart ist im Repo (Freigabe 25./26.12.) und in der Design-Bibel verboten. Empfehlung: **Design-Bibel §11 anpassen** zu „KI-Keyart nur mit dokumentierter Freigabe, SHA-256, Prompt und Quelle in `docs/asset-herkunft.md`; nie für Spielkarten, nie für Symbole; Screenshots prüfen“. Alternativ alle 60+ KI-Bilder durch Blender-Renders aus der eigenen Szene ersetzen – dann ist die Welt wirklich ein Guss, kostet aber mehr Runden. Ohne Entscheidung bleibt der Widerspruch.

---

## 5. Umsetzungsplan in Bausteinen

Reihenfolge: erst Konsistenz, die man sofort sieht (1–3), dann eine Hülle (4–6), dann Inhalte/Assets (7–9), dann Aufräumen und Abnahme (10–12). Jeder Baustein ist ein Chat-Turn, einzeln lieferbar, keine Baustein berührt einen anderen Bereich außer dem genannten.

**Gemeinsame Abnahme je Baustein:** `npx tsc --noEmit` 0, `npm test` grün, `npm run build` 0, Screenshots bei 1920×1080, 1280×720 und 390×844 angesehen, keine Altfarben neu eingeführt, keine Änderung an `rsnetz.info`.

### Baustein 0 – Entscheidung und Leitplanken (nur Doku)

- **Ziel:** KI-Keyart-Regel in der Design-Bibel klären; `AUDIO_CREDITS.md` auf 13 Signale bringen; `docs/weltklasse-plan.md` als Basis.
- **Sichtbares Ergebnis:** keine UI-Änderung. Design-Bibel und Credits sind widerspruchsfrei.
- **Dateien:** `docs/design-bibel.md` §11, `AUDIO_CREDITS.md`, `docs/weltklasse-plan.md`.
- **Playwright:** keins nötig (Doku). Prüfung: `npm run assets:check`.
- **Risiken:** Ohne Nicos Ja bleibt die KI-Frage offen; dann Block 0 nur als Dokumentation ablegen.

### Baustein 1 – Eine Müllquelle

- **Ziel:** `WasteAppointment`/`WasteCycle` (Müllkarte) wird die einzige Quelle. `WasteSchedule`/`WasteException`/`WasteConfirmation` werden per einmaliger Migration übernommen oder als „Altbestand“ stillgelegt. `/muell`, `/woche`, `/kalender`, `/tv/erinnerung` lesen die Müllkarte.
- **Sichtbares Ergebnis:** Ein im Verwaltungs-Tab gepflegter Termin erscheint überall – `/tag`, `/haus`, `/muell`, `/woche`, `/kalender`, `/tv/muell`, `/tv/erinnerung`.
- **Dateien:** `lib/muell/store.ts`, `lib/muell/karte.ts`, `lib/haushalt/waste.ts` (Brücke oder Auslauf), `app/(shell)/muell/page.tsx`, `app/(shell)/woche/page.tsx`, `app/(shell)/kalender/page.tsx`, `app/tv/erinnerung/*`, `prisma/` (Migration), Tests in `lib/muell/*`.
- **Playwright:**
  1. Wenn ich als Admin im Verwaltungs-Tab „Müll“ den Termin „Papier, 29.12.“ anlege, und die Seiten neu lade, dann sieht der Fernseher bei `/tv/muell` „Dienstag 29.12. · Papier“ und das Handy auf `/muell` denselben Termin.
  2. Wenn ich einen Rhythmus „Restmüll, jede Woche ab 23.12.“ speichere, und ich öffne `/woche` am Handy und `/tv/erinnerung` am TV, dann sieht der andere dieselben zwei Folgetermine (30.12., 06.01.).
  3. Wenn kein Termin gepflegt ist, und ich `/muell` und `/tv/muell` öffne, dann sieht der TV „Keine Termine gepflegt“ und das Handy „Keine Termine gepflegt“ – kein altes Rhythmus-Formular mit erfundenen Daten.
- **Risiken:** Datenmigration (Altbestand `WasteSchedule` mit `source=API` und Ausnahmen) – zuerst Bestand zählen, Backup, dann migrieren; Rückfallplan: alte Tabellen bleiben unangetastet, nur Lesepfad umgestellt. Lobby/Activity/FamilieParty unberührt.

### Baustein 2 – Ein Bereichsmodell in Daten und Leiste

- **Ziel:** `lib/shell/areas.ts` als einzige Wahrheit: `heute`, `alltag`, `kueche`, `spiele`, `haus` mit Label, Symbol, Keyart, Startroute (Handy/TV/Desktop). `lib/shell/nav.ts` und `lib/tv/startCards.ts` leiten daraus ab. Alte Pfade bleiben als Weiterleitungen erreichbar.
- **Sichtbares Ergebnis:** TV-Leiste oben, Handy-Leiste unten und Desktop-Leiste links zeigen dieselben fünf Bereiche in derselben Reihenfolge. „TV“ wandert in die Handy-Leiste als Aktion „TV steuern“, wo es hingehört.
- **Dateien:** `lib/shell/areas.ts` (neu), `lib/shell/nav.ts`, `lib/tv/startCards.ts`, `components/shell/BottomNav.tsx`, `components/shell/DesktopRail.tsx`, `components/tv/TvColorKeys.tsx`, `app/tv/buehne`-Dock, Tests `lib/shell/*`.
- **Playwright:**
  1. Wenn ich am TV „Alltag“ fokussiere und OK drücke, und ich dann am Handy unten auf „Alltag“ tippe, dann sieht der andere am Handy denselben Bereich und dieselbe Reihenfolge (Heute, Alltag, Küche, Spiele, Haus).
  2. Wenn ich am Handy „TV steuern“ antippe, und der TV läuft, dann sieht der andere am TV die Fernbedienung/den aktuellen Bereich und am Handy den Spiegel.
  3. Wenn ich `/heute` oder `/packs` aufrufe, und die Weiterleitung greift, dann sieht der andere die neue Zielseite mit aktivem Bereich, nicht eine verwaiste Seite ohne Leiste.
- **Risiken:** Fünf Bereiche statt vier: Leiste am Handy bei 320 px prüfen (Ziele ≥ 44 px). Alle Rollen (`ADMIN`, `FAMILY`, `FRIEND`, `GUEST`, `TV`) brauchen eine gültige Leiste. Lobby/Activity bleiben erreichbar unter Spiele.

### Baustein 3 – „Heute“ als ruhige Tages-Diashow

- **Ziel:** `/tv/buehne` (und die Startfläche von Heute) wird eine Diashow mit 3–5 Folien: Begrüßung/Uhr, „Heute dran“ (max. 3 Aufgaben), Müll/Hinweis, Sonntags-/Feiertags-Banner. Automatisch alle 7 s weiter, manuell mit Pfeil/Wischen, kein Scrollen, Pause bei Fokus. Handy `/tag` zeigt dieselben Folien als Karten.
- **Sichtbares Ergebnis:** Am TV steht eine Sache groß, wechselt ruhig, mit Messing-Fortschrittslinie; am Handy gibt es dieselben Karten in derselben Reihenfolge.
- **Dateien:** `components/start/DayShow.tsx` (neu), `components/tv/TvBuehneStart.tsx`, `app/tv/buehne/page.tsx`, `app/page.tsx`, `app/tag/page.tsx`, `components/start/HandyPage.tsx`, Tests `lib/deintag/*`.
- **Playwright:**
  1. Wenn ich am TV auf der Heute-Diashow 7 s warte, und keine Taste drücke, dann sieht der andere die nächste Folie mit neuem Titel und die Fortschrittslinie startet neu.
  2. Wenn ich am TV die Pfeiltaste rechts drücke, und die Diashow läuft, dann sieht der andere am TV die nächste Folie und am Handy im Spiegel dieselbe Folie.
  3. Wenn `prefers-reduced-motion: reduce` aktiv ist, und die Diashow startet, dann sieht der andere Folienwechsel ohne Bewegung und ohne automatisches Weiterrollen (nur manuell).
- **Risiken:** Diashow darf Live-Daten nicht veralten (Refresh bei Fokus/Bereichswechsel). Kein Auto-Weiter während einer Aktion (z. B. Bestätigung). 1280×720 prüfen (Text ≥ 28 px, keine Überläufe).

### Baustein 4 – Eine Hülle für alle TV-Seiten

- **Ziel:** `app/tv/tv-frame.css` ersetzt `tv-hb.css`, `tv-wave-i.css`, `tv-welle-f.css`: Grid mit Kopf, Inhalt, Fußzeile; `TvFace`-Wasserzeichen weg; `TvColorKeys` als Grid-Zeile statt `fixed`; ein Fokusring; Zielgrößen ≥ 56 px; Text ≥ 28 px. `TvKeyart` wird einzige TV-Hülle.
- **Sichtbares Ergebnis:** `/tv/koppeln`, `/tv/muell`, `/tv/sonntag`, `/tv/essen` sehen gleich aus: gleiche Ränder, gleiche Fußzeile, kein überlappendes Wasserzeichen, kein Inhalt unter der Farbtasten-Zeile.
- **Dateien:** `app/tv/tv-frame.css` (neu), `components/tv/TvFace.tsx` (Wasserzeichen entfernen), `components/tv/TvColorKeys.tsx`, `app/tv/layout.tsx`, `components/tv/TvKeyart.tsx`, betroffene `components/tv/tv-*-start.css`.
- **Playwright:**
  1. Wenn ich `/tv/koppeln` ohne Kopplungscode öffne (Zustand „Nur im TV-Modus“), und ich bei 1280×720 nach unten scrolle, dann sieht der andere den vollständigen Text über der Fußzeile, ohne Überlappung und ohne Scrollen.
  2. Wenn ich am TV mit den Pfeiltasten durch `/tv/uebersicht` gehe, und ich bis ans Ende fokussiere, dann sieht der andere den Messing-Fokusrahmen vollständig im sicheren Rand und nie unter der Fußzeile.
  3. Wenn ich `/tv/essen` bei 1280×720 öffne, und ich alle Tasten messe, dann sieht der andere jede Taste ≥ 56 px hoch und jeden Text ≥ 28 px.
- **Risiken:** Das ist der größte Eingriff (42 Dateien nutzen `TvKeyart`). In zwei Schritten liefern: 4a Rahmen + Koppeln/Müll/Sonntag, 4b restliche TV-Seiten. Kein `!important` in neuer CSS. Jede Seite einzeln bei 1280×720 und 1920×1080 prüfen.

### Baustein 5 – Eine Handy-Hülle und Abschied von `DetailPage`

- **Ziel:** `HandyPage`/`HandyKarten` werden die Standardhülle für Inhalte; `DetailPage` bleibt nur noch als Auslauf für Verwaltungsseiten und wird in Wellen ersetzt. Alte CSS-Dateien (`handy-welle5.css`-Overrides, `shell.css`-Altteil) werden pro Seite in `handy-page.css` aufgelöst.
- **Sichtbares Ergebnis:** `/tag`, `/haus`, `/muell`, `/einkauf`, `/woche` haben denselben Kopf, dieselbe Kartenreihe, denselben Hauptknopf und dieselbe Leiste; kein doppelter „Zurück“-Knopf.
- **Dateien:** `components/start/HandyPage.tsx`, `app/(shell)/muell/page.tsx`, `app/(shell)/einkauf/page.tsx`, `app/(shell)/woche/page.tsx`, `app/(shell)/haus/page.tsx`, `app/(shell)/tag/page.tsx`, `components/shell/DetailPage.tsx` (nur noch Restnutzung), CSS je Seite.
- **Playwright:**
  1. Wenn ich am Handy auf `/muell` den obersten Termin sehe, und dann auf `/einkauf` wische, dann sieht der andere denselben Kopfaufbau, dieselbe Leiste und denselben Hauptknopf.
  2. Wenn ich als Admin auf `/verwalten` eine Aufgabe anlege, und danach auf `/tag` zurückgehe, dann sieht der andere die neue Aufgabe ohne Layout-Sprung und mit ≥ 44 px Zielen.
  3. Wenn ich bei 320 px Breite `/einkauf` öffne, und die Liste 20 Artikel hat, dann sieht der andere kein horizontales Scrollen und keine abgeschnittenen Texte.
- **Risiken:** `DetailPage` wird von 27 Dateien benutzt – welleweise umstellen, nie alle auf einmal. Kein Eingriff in Logik/Aktionen, nur Hülle und CSS.

### Baustein 6 – Spiele unter einem Dach

- **Ziel:** Ein Spiele-Hub (`/bereich/spiele` wird `/spiele`-Start) mit einer Kartenreihe: Lobby, FamilieParty, Activity, Spielewelt, Wo liegt was, Solo. `/spiele/*`, `/familieparty`, `/tv/lobby`, `/tv/spiele` werden als Detailseiten dieser Karten verlinkt; alte Einstiege leiten weiter. Kein Eingriff in Spiellogik, 912 Begriffe, Lobby-Codes, FamilieParty-3D.
- **Sichtbares Ergebnis:** Vom TV aus führt „Spiele“ zuerst in die Lobby/Partie, dann in die Auswahl; am Handy gibt es eine Spiele-Kartenreihe statt drei Einstiege.
- **Dateien:** `app/(shell)/bereich/spiele/page.tsx`, `components/spiele/*` (Hub), `app/tv/spiele/page.tsx`, `app/(shell)/familieparty`-Links, `lib/lobby/*` (nur Lesezugriff).
- **Playwright:**
  1. Wenn ich am Handy „Spiele“ wähle und „Lobby“ antippe, und ich einen Code eingebe, dann sieht der andere am TV meinen Namen in der Lobby und am Handy „Du bist dabei“.
  2. Wenn eine Activity-Runde mit 912 Begriffen läuft, und ich am Handy einen Begriff sehe, dann sieht der andere am TV den Buzzer/Stand, aber nie die Lösung am Handy.
  3. Wenn ich `/familieparty/spiel/tv` öffne, und ich zurück zum Spiele-Hub gehe, dann sieht der andere den Hub mit aktivem Bereich Spiele und die Partie weiter im Hintergrund.
- **Risiken:** Lobby/Partie-Zustand darf durch Navigation nicht verloren gehen; alte Links (`/spiele/beitreten`, `/verbinden`) müssen weiter funktionieren. Keine Änderung an `lib/activity/*`, `data/activity.json`, `familieparty3d`.

### Baustein 7 – „Haus“ mit Charakteren, Chronik, Talern

- **Ziel:** Haus-Bereich zeigt oben die gemeinsame 3D-Welt (Räume leuchten bei offenen Aufgaben) und darunter Karten für Figuren, Taler, Chronik, Haus 3D, Einrichten. Verwaltung bleibt am Handy, am TV nur lesend.
- **Sichtbares Ergebnis:** Vom Wohnzimmer aus sieht man das Haus mit Licht in den Räumen und die Namen; am Handy gibt es dieselben Karten mit Aktion.
- **Dateien:** `app/(shell)/haus/page.tsx`, `app/tv/haus/page.tsx`, `components/haus3d/*`, `app/(shell)/figur/page.tsx` (nur Verlinkung), `lib/taler/*` (nur lesen).
- **Playwright:**
  1. Wenn ich am TV „Haus“ öffne, und ein Raum hat eine offene Aufgabe, dann sieht der andere am TV den Raum hell und den Raumnamen als Text in der Liste.
  2. Wenn ich am Handy eine Aufgabe in der Küche erledige, und ich zum TV schaue, dann sieht der andere das Licht in der Küche innerhalb von 2 s aus.
  3. Wenn ich am TV „Haus“ mit `prefers-reduced-motion` öffne, und die 3D-Welt lädt, dann sieht der andere ein stehendes Bild ohne Kamerafahrt.
- **Risiken:** Performance am TV (WebGL + Keyart). Budget: ≥ 50 fps Median bei 1280×720 und 1920×1080, gemessen mit eigenem Skript. Fallback ohne WebGL = SVG-Grundriss.

### Baustein 8 – Gemeinsame 3D-Welt und Hero-Schleifen

- **Ziel:** `HausScene` wird zur geteilten Welt für TV, Handy-Kopf und Desktop-Hintergrund; eine Blender-Szene (Poly-Haven-CC0-HDRI + eigene Wände/Möbel) rendert 5 kurze Hero-Schleifen (6–8 s, stumm, 1280×720, < 900 KB WebM) plus 5 Bereichs-Keyarts. Alles gltfpack-optimiert.
- **Sichtbares Ergebnis:** Beim Bereichswechsel blendet die Welt ruhig über; Karten liegen auf derselben Lichtsituation wie das 3D-Haus. Kein Stockfoto, keine Mischung aus JPG und SVG mehr.
- **Dateien:** `artifacts/blender/` (Szene), `public/hero/*.webm`, `public/art/keyart/start/*.jpg`, `public/3d/haus/*.glb`, `docs/ASSETS.md`, `docs/asset-herkunft.md`, `components/ui/HeroLoop.tsx`.
- **Playwright:**
  1. Wenn ich am TV von „Heute“ zu „Küche“ wechsle, und die Schleife läuft, dann sieht der andere den Crossfade in ≤ 400 ms ohne Ruckler und ohne schwarzes Bild.
  2. Wenn `prefers-reduced-motion` aktiv ist, und ich den Bereich wechsle, dann sieht der andere das statische Keyart ohne Video.
  3. Wenn ich am Handy die Startseite öffne, und das Netz ist langsam (gedrosselt), dann sieht der andere zuerst das Keyart und nie eine leere Fläche.
- **Risiken:** Dateigröße und Ladezeit; Video nur laden, wenn sichtbar und nicht reduced-motion. Blender-Renders brauchen einen eigenen Turn; Lizenznachweise je Modell (CC0) in `docs/ASSETS.md`.

### Baustein 9 – Ton und Rückmeldung

- **Ziel:** Drei neue Web-Audio-Signale (`bereich`, `folie`, `fokus`), ein sichtbarer Ton-Schalter, `AUDIO_CREDITS.md` vollständig. Ton nur nach Geste, nie automatisch.
- **Sichtbares Ergebnis:** Am TV hört man beim Bereichswechsel einen leisen Messing-Ton; am Handy bleibt es standardmäßig still. Jeder Ton hat ein sichtbares Zeichen.
- **Dateien:** `lib/audio/toene.ts`, `components/audio/*`, `AUDIO_CREDITS.md`, `app/(shell)/einstellungen/page.tsx`.
- **Playwright:**
  1. Wenn ich am TV mit der Fernbedienung den Bereich wechsle, und Ton ist an, dann sieht der andere die Bereichsleiste wechseln und die Anzeige „Ton an“ bleibt; bei Ton aus bleibt es still.
  2. Wenn ich am Handy eine Aufgabe erledige, und ich habe Ton aktiviert, dann sieht der andere den Haken gesetzt und der leise Ton spielt nur einmal.
- **Risiken:** Autoplay-Sperre des TV-Browsers (erste Geste nötig); Ton abschaltbar halten; keine Audiodateien nötig.

### Baustein 10 – Aufräumen: alte Routen, CSS, Dev

- **Ziel:** Tote Routen werden Weiterleitungen (`/heute` → `/tag`, `/meine` → `/tag`, `/packs*` → Spiele, `/bereich/*` → neue Bereiche). Nicht mehr benutzte CSS-Dateien werden gelöscht, nachdem keine Route sie mehr importiert. `dev/*` bleibt nur lokal/Admin geschützt.
- **Sichtbares Ergebnis:** Keine Sackgassen mehr; `/tv/lobby` ohne Recht zeigt eine ruhige Erklärung mit zwei Wegen („Code eingeben“ / „Spiele öffnen“), nicht nur „Heute“.
- **Dateien:** `next.config.ts` (Weiterleitungen) oder kleine `page.tsx`-Weiterleitungen, `app/globals.css`, `app/(shell)/shell.css`, `app/familieparty.css`, Route-Liste in `lib/routeTags.ts`, `app/tv/lobby/page.tsx`.
- **Playwright:**
  1. Wenn ich `/heute` öffne, und die Weiterleitung greift, dann sieht der andere `/tag` mit aktivem Bereich Heute.
  2. Wenn ich als Gast `/tv/lobby` öffne, und ich habe kein TV-Recht, dann sieht der andere den Text „Dieser Fernseher ist noch nicht mit dem Haus verbunden“ und zwei klare Wege statt einer Sackgasse.
  3. Wenn ich `/bereich/spiele` öffne, und die Weiterleitung greift, dann sieht der andere den Spiele-Hub.
- **Risiken:** Externe Lesezeichen/Karten-URLs dürfen nicht 404 liefern (Weiterleitungen statt Löschen). Vor dem Löschen einer CSS-Datei mit `grep` prüfen, dass kein Import mehr existiert.

### Baustein 11 – Abnahme Weltklasse

- **Ziel:** Messskript über alle Bereichs-Startflächen (TV, Handy, Desktop) und Kernseiten: kleinste Schrift, kleinste Ziele, Scrollen, Überlappung, Kontrast, Fokus sichtbar, `prefers-reduced-motion`, fps am TV, Konsolenfehler = 0, Ladezeit.
- **Sichtbares Ergebnis:** Ein Messbericht und Screenshots (1920×1080, 1280×720, 390×844, 1440×900) für Heute, Alltag, Küche, Spiele, Haus, TV-Start, Fernbedienung.
- **Dateien:** `scripts/` (Messskript), `docs/` (Bericht), `screenshots/` (Bilder).
- **Playwright:** je Bereich ein Szenario wie oben; zusätzlich: Wenn ich am TV die App 60 s ohne Eingabe lasse, dann sieht der andere den Ruhebildschirm mit Uhr und kein Einbrennen.
- **Risiken:** Zeit; erst nach Baustein 1–10 sinnvoll.

---

## 6. Was zuerst freigegeben werden soll

1. **Baustein 0** – Entscheidung zur KI-Keyart und Doku-Bereinigung (kostet keinen Produktcode).
2. **Baustein 1** – eine Müllquelle (sichtbarer Nutzen sofort, behebt den größten Datenfehler).
3. **Baustein 2** – ein Bereichsmodell in Leiste, TV-Dock und Startkarten (Grundlage für alles Weitere).

Danach in der Reihenfolge 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10 → 11.

## 7. Nicht in diesem Plan

- Kein Eingriff in `rsnetz.info`.
- Keine Änderung an Activity (`data/activity.json`, 912 Begriffe), Lobby-Codes, FamilieParty-3D.
- Kein Deploy, keine Secrets/PINs in Dateien oder Antworten.
- Keine NC-Lizenzen, keine fremden Markenfarben, keine Emojis.
