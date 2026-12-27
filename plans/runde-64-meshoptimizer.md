# Runde 64 – meshoptimizer (27. Dezember 2026)

- Auftrag: 7 Kandidaten prüfen, nur Passendes einbauen; Ergebnis in
  `docs/opensource-pruefung.md`.
- Eingebaut: nur meshoptimizer/gltfpack. 28 `*-lod.glb` + `ual1.glb` neu
  gepackt (`scripts/glb-meshopt.mjs`), `brett-load.ts` ohne Draco/Simplify,
  mit `MeshoptDecoder`. Volle GLBs unverändert.
- Messung: `screenshots/runde-64/` (`vorher-*`, `nachher-*`,
  `bericht-*.json`), Skript `scripts/runde-64-check.mjs`.
- Wichtig: gltfpack nur mit `-cc` (nicht `-cz`), three 0.170 kennt
  `KHR_meshopt_compression` nicht.
- Offen: Sichtprüfung am echten TV durch Nico; 390x844 crasht im
  Headless-Browser zeitweise; FPS nicht messbar (Software-WebGL).
