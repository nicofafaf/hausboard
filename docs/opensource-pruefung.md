# Open-Source-Prüfung Runde 64 (27. Dezember 2026)

Anlass: PDF von Berkan Ceyhan („Claude Code Game Studios“) mit zehn freien
Open-Source-Spielen plus der Agenten-Vorlage
`Donchitos/Claude-Code-Game-Studios` (MIT). Frage: Können wir damit „alles
vom HausBoard“ optimieren?

## Leitplanke

- **Donchitos/Claude-Code-Game-Studios** (MIT): nicht installiert, nicht ins
  Repo kopiert. 49 Agenten und viele Markdown-Papiere helfen einer bestehenden
  Next.js-App nicht; der Autor schreibt selbst, dass der minimale Modus die
  besten Spiele liefert.
- **Godot-only** (Terrain3D, Voxel Tools, Wicked Engine) fallen weg, weil
  FamilieParty im Browser läuft (Next.js + three.js).

## Ergebnis je Kandidat

| # | Repo | Lizenz | Browser-Nutzbarkeit | Größe | Urteil |
| --- | --- | --- | --- | --- | --- |
| 1 | **meshoptimizer** (zeux) | MIT | Ja: `gltfpack` erzeugt `EXT_meshopt_compression` + `KHR_mesh_quantization`; `MeshoptDecoder` ist in three.js enthalten, kein WASM-Download | gltfpack v1.3 (Linux-Binary, ca. 1 MB) | **eingebaut** |
| 2 | **Mesh2Motion** | MIT (App), Assets CC0 | Ja, aber eigenes Skelett (Mixamo-Ersatz) | Web-App | **weggefallen** |
| 3 | **Material Maker** | MIT | Godot-Desktop-Editor, Export als PNG/EXR-PBR-Maps; Web-Fassung eingeschränkt | Desktop-App | **weggefallen** |
| 4 | **FastNoiseLite** | MIT | Ja (JS-Port `fastnoise-lite` 1.1.1, MIT, ohne Abhängigkeiten) | wenige KB | **weggefallen** |
| 5 | **Effekseer** | MIT | Web-Runtime (EffekseerForWeb, WASM) kann WebGL; Effekte brauchen den Desktop-Editor (`.efkefc`) | Editor + Runtime | **weggefallen** |
| 6 | **Recast Navigation** | Zlib (JS-Port `@recast-navigation/core`, MIT) | Ja (WASM-Navmesh) | Runtime ca. 100 KB | **weggefallen** |
| 7 | **Jolt Physics** | MIT (JoltPhysics.js) | Ja (WASM) | Runtime ca. 300 KB | **weggefallen** |

### 1. meshoptimizer – eingebaut

Was gemacht:

- `scripts/glb-meshopt.mjs` packt alle 28 `*-lod.glb` neu mit nativem gltfpack:
  `-cc` (Bitstrom), `-sp` (Vereinfachen über Attributkanten), `-si 0.06` für
  Modelle über 5.000 Dreiecke, `-si 0.5` über 1.000, kleinere bleiben,
  `-tw -tq 8 -tl 160` (WebP, längste Kante 160 px), `-vp 12 -vn 7 -vt 10 -vc 8`.
- `public/3d/anim/ual1.glb` neu gepackt mit `-cc -tw -kn` (alle 43 Clips
  erhalten).
- `-cz` wurde bewusst nicht genommen: das ergibt `KHR_meshopt_compression`,
  das three.js 0.170 nicht lesen kann.
- `components/familieparty/brett3d/brett-load.ts`: `DRACOLoader` und
  `SimplifyModifier` (bisher Laufzeit-Vereinfachung) entfernt, `MeshoptDecoder`
  gesetzt.
- `scripts/asset-check.mjs`: Box-Prüfung weltraumfest gemacht (Node-Transforms
  wegen Quantisierung), WebP nur noch geprüft, wenn Bilder da sind,
  `EXT_meshopt_compression` akzeptiert. `npm run assets:check`: alle
  Prüfungen bestanden. 12 Tests in `brett-assets.test.ts` und
  `brett-fallback.test.ts` grün.
- Volle `*.glb` (Quellen, ca. 26 MB) unverändert; `public/vendor/draco/` bleibt
  liegen, wird aber nicht mehr geladen.

Messwerte (Dateigrößen mit `git`, Browser-Werte mit `scripts/runde-64-check.mjs`,
Chromium/Software-WebGL, Produktions-Build als Standalone-Server):

| Messung | vorher | nachher | Änderung |
| --- | --- | --- | --- |
| 28 LOD-Dateien gesamt | 1.174.396 B | 510.356 B | −57 % |
| `taler-lod.glb` | 200.712 B | 53.708 B | −73 % |
| `finale-schleuse-horkheim-lod.glb` | 132.872 B | 63.756 B | −52 % |
| `ual1.glb` (Figuren, 43 Clips) | 1.939.172 B | 687.900 B | −65 % |
| Dreiecke `taler-lod` (dekodiert) | 69.400 | 4.224 | −94 % |
| Dreiecke `finale-lod` (dekodiert) | 25.274 | 4.234 | −83 % |
| Draco-Decoder im Browser | 58.763 B `.js` + 285.747 B `.wasm` | kein Download | −344.510 B |
| Szene A (TV-Brett mit Finale + Taler), Transfer gesamt | 332.233 B | 78.221 B | −76 % |
| Szene B (Siegerehrung, 3 Figuren), Transfer gesamt | 525.800 B | 401.720 B | −24 % |
| Szene B, `ual1.glb` Ladezeit (Resource-Timing) | 43–85 ms | 20–75 ms | stark streuend |

Ladezeit gesamt („bereit in … ms“) schwankte in der Cloud-VM stark (vorher
1.135–2.144 ms, nachher 1.808–2.016 ms) und ist hier kein belastbarer
Vergleich; die Bytes, Dreiecke und der entfallende Decoder-Download sind es.
FPS ließ sich mit Software-WebGL nicht sinnvoll messen (0–50 fps, Messwerte
streuen zufällig).

Sichtprüfung: `screenshots/runde-64/nachher-brett-1280x720-canvas.png`
gegen `vorher-brett-1280x720-canvas.png` – Brett, Taler, Finale, Brücke und
Kacheln sehen gleich aus; `nachher-siegerehrung-1280x720.png` zeigt drei
animierte Figuren auf dem Podest. Die Leinwand ist bedarfsgesteuert und bei
~0,35 Render-Skalierung nur 296 × 168 px groß, daher ist das Canvas-Bild nur
eine grobe Kontrolle. Die Feinprüfung am echten TV steht bei Nico.

Nicht geprüft: reale Handy-/TV-Hardware, echtes Netz (die VM testet lokal),
die anderen 25 LOD-Dateien einzeln im Browser (nur Dateigröße und
Strukturprüfung).

### 2. Mesh2Motion – weggefallen

Die vorhandenen Figuren sind Synty Universal Base Characters
(`root, pelvis, spine_01, …`, 65 Gelenke), kein Mixamo- und kein
Mesh2Motion-Skelett. Mesh2Motion liefert Animationen nur für seine eigenen
Rigs. Außerdem hat `ual1.glb` schon 43 Clips, darunter `Walk_Loop`,
`Jog_Fwd_Loop`, `Sprint_Loop`, `Jump_Start/Loop/Land`, `Dance_Loop`,
`Idle_Loop` – Gehen, Rennen, Springen und Jubeln sind abgedeckt.

### 3. Material Maker – weggefallen

Das Brett nutzt bewusst matte Lambert-Flächen (`matteSurface`), flache
Farben und keine glänzenden oder glasigen Oberflächen (Design-Bibel). PBR-Maps
würden ohne Wechsel des Materialmodells nicht sichtbar, kosten Füllrate und
widersprechen der Vorgabe „kein Neon, kein billiger Glanz“.

### 4. FastNoiseLite – weggefallen

Die prozeduralen Canvas-Texturen in `brett-texturen.ts` sind toter Code (nirgends
importiert); das Brett nutzt flache Vertexfarben. Keyart und Karten sind
eigene Bilder. Für Rauschen gibt es aktuell keinen sichtbaren Einsatzort.

### 5. Effekseer – weggefallen

Web-Export ist grundsätzlich möglich (EffekseerForWeb, WASM), braucht aber den
Desktop-Editor für `.efkefc` und eine zweite Render-Runtime neben three.js.
Die vorhandenen Effekte (Staub, Ringe, Figuren-Dienst) sind schon
prozedural in three.js gebaut.

### 6. Recast Navigation – weggefallen

Der Weg der Spielfigur ist ein fester Spline/Graph (`board-graph.ts`,
`brett-kurs.ts`), Feld für Feld serverautoritativ. Es gibt kein freies
Bewegen und keine Navmesh-Aufgabe.

### 7. Jolt Physics – weggefallen

FamilieParty hat keine Starrkörper-Simulation. Würfel und Figuren laufen
deterministisch in der Server-Logik, die 3D-Darstellung ist reine Anzeige.

## Reproduktion

```
npm run assets:check
GLTFPACK=/pfad/zu/gltfpack node scripts/glb-meshopt.mjs      # paketiert neu
node scripts/glb-meshopt.mjs --probe                          # vergleicht nur
# TV-Brett + Siegerehrung messen (Server auf Port 3016, Produktions-Build):
BASE=http://127.0.0.1:3016 LABEL=nachher node scripts/runde-64-check.mjs
```

Playwright braucht die Systembibliotheken; in der Cloud lagen sie unter
`/tmp/syslibs` (`LD_LIBRARY_PATH` setzen). `DEV_BROWSER=1` holt den Raumcode
über den Browser statt per `fetch`. `390x844` stürzt im Headless-Browser
gelegentlich ab; die anderen Größen laufen stabil.
