# Haus 3D: Platzhalter und wie man sie ersetzt

Der Bereich „Haus 3D“ (`/haus/3d`, erreichbar über die Karte auf `/haus`)
und die TV-Bühne `haus3d` zeigen das Haus als prozedurales Modell. Alle
Räume, Möbel und Geräte werden im Code aus Quadern und Zylindern gebaut
(`components/haus3d/HausScene.tsx`). Es gibt keine Fremdmodelle und keine
Bilddateien; `public/3d/haus/` ist bewusst noch leer.

## Kennungen

Jeder Platzhalter hat eine feste Kennung (`room.<areaId>` bzw. `dev.<id>`)
und einen vorgesehenen Quellpfad. Die Tabelle ist die einzige Quelle:
`placeholderAssets()` in `lib/haus3d/model.ts` erzeugt sie, ein Test prüft
Kennungen und Pfade.

| Kennung | Raum | Typ | Quellpfad |
|---|---|---|---|
| `room.hobbyraum` | UG · Hobby | Raum (nebenraum) | `public/3d/haus/raeume/hobbyraum.glb` |
| `room.waschkueche` | UG · Wäsche | Raum (nebenraum) | `public/3d/haus/raeume/waschkueche.glb` |
| `room.bad_ug` | UG · Bad UG | Raum (bad) | `public/3d/haus/raeume/bad_ug.glb` |
| `room.gaeste_wc_ug` | UG · WC UG | Raum (bad) | `public/3d/haus/raeume/gaeste_wc_ug.glb` |
| `room.wohnzimmer` | EG · Wohnen | Raum (wohnen) | `public/3d/haus/raeume/wohnzimmer.glb` |
| `room.kueche` | EG · Küche | Raum (kueche) | `public/3d/haus/raeume/kueche.glb` |
| `room.flur` | EG · Flur | Raum (flur) | `public/3d/haus/raeume/flur.glb` |
| `room.treppenhaus` | EG · Treppe | Raum (flur) | `public/3d/haus/raeume/treppenhaus.glb` |
| `room.gaeste_wc_eg` | EG · WC EG | Raum (bad) | `public/3d/haus/raeume/gaeste_wc_eg.glb` |
| `room.garten` | EG · Garten | Raum (aussen) | `public/3d/haus/raeume/garten.glb` |
| `room.schlafzimmer_sn` | 1. OG · Schlafen | Raum (schlafen) | `public/3d/haus/raeume/schlafzimmer_sn.glb` |
| `room.bad_sn` | 1. OG · Bad S&N | Raum (bad) | `public/3d/haus/raeume/bad_sn.glb` |
| `room.gaestezimmer` | 1. OG · Gäste | Raum (schlafen) | `public/3d/haus/raeume/gaestezimmer.glb` |
| `room.zimmer_lukas` | DG · Lukas | Raum (schlafen) | `public/3d/haus/raeume/zimmer_lukas.glb` |
| `room.ankleideraum_lukas` | DG · Ankleide | Raum (nebenraum) | `public/3d/haus/raeume/ankleideraum_lukas.glb` |
| `room.bad_lukas` | DG · Bad Lukas | Raum (bad) | `public/3d/haus/raeume/bad_lukas.glb` |
| `dev.spuelmaschine` | EG · kueche | Gerät (spuelmaschine) | `public/3d/haus/geraete/spuelmaschine.glb` |
| `dev.herd` | EG · kueche | Gerät (herd) | `public/3d/haus/geraete/herd.glb` |
| `dev.kuehlschrank` | EG · kueche | Gerät (kuehlschrank) | `public/3d/haus/geraete/kuehlschrank.glb` |
| `dev.tv` | EG · wohnzimmer | Gerät (tv) | `public/3d/haus/geraete/tv.glb` |
| `dev.terrasse` | EG · garten | Gerät (terrasse) | `public/3d/haus/geraete/terrasse.glb` |
| `dev.waschmaschine` | UG · waschkueche | Gerät (waschmaschine) | `public/3d/haus/geraete/waschmaschine.glb` |
| `dev.bad_ug` | UG · bad_ug | Gerät (bad) | `public/3d/haus/geraete/bad_ug.glb` |
| `dev.bad_sn` | 1. OG · bad_sn | Gerät (bad) | `public/3d/haus/geraete/bad_sn.glb` |
| `dev.bad_lukas` | DG · bad_lukas | Gerät (bad) | `public/3d/haus/geraete/bad_lukas.glb` |

## So wird ein Platzhalter ersetzt

1. **Datei ablegen:** das echte Foto (`.webp`/`.jpg`) oder GLB unter dem
   Quellpfad der Tabelle in `public/3d/haus/…` speichern. Die Kennung
   bleibt unverändert; sie verbindet Modell, Zustand und Doku.
2. **Raum:** in `HausScene.tsx` den prozeduralen Raumkörper (Boden, niedrige
   Wände, Möbel) für diese `areaId` durch das GLB oder eine Bildfläche
   ersetzen. Zustand (offene Aufgaben, Wochenpunkte, Überfällig-Markierung)
   kommt weiter aus `lib/haus3d/model.ts`; die gelbe Sockelkante für
   überfällige Aufgaben bleibt am Raum.
3. **Gerät:** in `HausScene.tsx` das Gerät mit `id` aus `HAUS3D_DEVICES`
   durch das GLB ersetzen. Die Zustandsanimation (Spülmaschine/Waschmaschine:
   Drehung des Programmkranzes, TV: Bild an/aus, übrige: Lichtpunkt) bleibt
   als kleine Zusatzbewegung am Modell oder entfällt, wenn das GLB den
   Zustand selbst zeigt. Die Textzeile kommt unverändert aus
   `deviceStatusLine()`.
4. **Prüfen:** `npx vitest run lib/haus3d/model.test.ts` und die Bildrate am
   Handy/TV mit `tmp/haus3d-mess.mjs` erneut messen. Ein GLB mit vielen
   Dreiecken kann die 60-fps-Grenze am Handy reißen.

## Zustände (aus der Datenbank)

- **Wochenrotation** Spülmaschine/Waschmaschine: `assigneeForWeek` aus
  `lib/haushalt/rotation.ts`; „diese Woche“ und „nächste Woche“.
- **Offene Aufgaben/Punkte je Raum:** `buildHouseView` (offene Aufgaben,
  offene Punkte) und bestätigte Erledigungen der laufenden ISO-Woche nach
  `CompletionRecord.points` (Wochenpunkte). Die TV-Ansicht läuft mit
  `viewerId: ""`: private Räume und private Aufgaben in gemeinsamen Räumen
  zeigen am TV keine Zahlen.
- **TV-Status:** letzter Kontakt der TV-Sitzung (`Session.lastUsedAt`, Rolle
  TV). `/tv` und `/tv/buehne` senden alle 20 s `POST /api/tv/praesenz`;
  „läuft“ gilt bei Kontakt in den letzten 60 s (`lib/tv/presence.ts`).

## Bedienung

- **Handy** (`/haus/3d`): Ebene antippen oder über das Modell wischen,
  Raum/Gerät antippen; die Karte darunter zeigt die Einzelheiten.
- **TV** (`haus3d` in der Bühne): ◀ ▶ Ebene, ▲ ▼ Auswahl, OK öffnet die
  Auswahl, Zurück schließt sie. Kein Scrollen; Text ab 28 px, Ziele ab 44 px.
- **Fernbedienung:** im Panel „Fernseher steuern“ am Handy unter „Bildschirm“
  die Kachel „Haus 3D“.
