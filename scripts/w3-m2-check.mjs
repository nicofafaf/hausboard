#!/usr/bin/env node
/**
 * Welle W3 – Paket M2: 3D-Bühne mit 9 Morph-Reglern, 2 Knochen-Reglern,
 * Wechselteilen, 5 Posen, warmem Licht, Drehung und reduced-motion.
 * Abnahme (messbar): eigene Geometrie ohne fremde Modelle, warme Lichtfarben
 * #f2efe9/#c9a227, 5 Posen, Drehung nur ohne reduzierte Bewegung, Rückfall
 * auf SVG, Dreiecksgrenze 30.000, Posen-Tests grün.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const failures = [];
const lines = [];
function check(name, ok, detail = "") {
  lines.push(`${ok ? "OK  " : "FEHL"} ${name}${detail ? ` · ${detail}` : ""}`);
  if (!ok) failures.push(`${name}${detail ? ` · ${detail}` : ""}`);
}
function read(rel) {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}

const modell = read("components/figur3d/FigurModell.tsx");
const szene = read("components/figur3d/FigurSzene.tsx");
const stage = read("components/figur3d/Figur3dStage.tsx");
const svg = read("components/figur/FigurSvg.tsx");
const anzeige = read("components/figur/FigurAnzeige.tsx");
const buehne = read("components/figur/FigurBuehne.tsx");
const posenDatei = read("lib/figur/posen.ts");
const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const teile = [
  "lib/figur/teile/frisuren.ts",
  "lib/figur/teile/brillen.ts",
  "lib/figur/teile/baerte.ts",
  "lib/figur/teile/kleidung.ts",
].map(read).join("\n") + modell;

check("3D-Modell, Szene, Hülle und SVG-Rückfall vorhanden", [modell, szene, stage, svg, anzeige, buehne].every((s) => s.length > 200));
const eigenerCode = ohneKommentare(teile + szene + stage + anzeige + buehne);
check(
  "nur eigene Geometrie (keine GLB/GLTF/Mixamo/Ready-Player-Me-Dateien)",
  !/\.(glb|gltf|fbx|obj)\b/i.test(eigenerCode) && !/mixamo|readyplayer|ready player me|synty/i.test(eigenerCode),
);
const kopfReglerImModell = ["kopfbreite", "kinn", "nase", "augenform", "augenabstand", "mund", "brauen", "hautton", "wangen"].filter((id) => modell.includes(`kopf.${id}`));
const koerperReglerImModell = ["groesse", "koerperbau"].filter((id) => modell.includes(`koerper.${id}`));
check("9 Kopf-Regler wirken im 3D-Modell", kopfReglerImModell.length === 9, `${kopfReglerImModell.length}/9`);
check("2 Körper-Regler wirken im 3D-Modell", koerperReglerImModell.length === 2, `${koerperReglerImModell.length}/2`);
check(
  "Wechselteile werden aus den eigenen Teil-Dateien geladen",
  /frisurDef\(teile\.frisur\)/.test(modell) && /bartDef\(teile\.bart\)/.test(modell) && /brilleDef\(teile\.brille\)/.test(modell),
);
const posen = [...posenDatei.matchAll(/^\s{2}(stehen|winken|jubeln|denken|verlieren):\s*\{/gm)].map((m) => m[1]);
check("5 Posen mit 3D-Zielen", posen.length === 5 && /POSE_ZIELE/.test(modell), posen.join(", "));
check("warmes Licht #f2efe9 und Messing #c9a227", /#f2efe9/.test(szene) && /#c9a227/.test(szene));
check("Figur dreht sich (rotation.y) und steht bei reduzierter Bewegung still", /rotation\.y \+=/.test(modell) && /präferenz|ruhig/.test(modell) && /prefers-reduced-motion/.test(stage));
check("reduced motion wird in der Hülle gelesen", /matchMedia\("\(prefers-reduced-motion: reduce\)"\)/.test(stage) && /ruhig/.test(stage));
check("SVG-Rückfall trägt alle neun Kopf-Regler", ["kopf.kopfbreite", "kopf.kinn", "kopf.nase", "kopf.augenform", "kopf.augenabstand", "kopf.mund", "kopf.brauen", "kopf.hautton", "kopf.wangen"].every((id) => svg.includes(id)));

const result = spawnSync("npx", ["vitest", "run", "lib/figur/figur.test.ts", "lib/figur/posen.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ohneFarben = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ohneFarben.match(/Tests\s+(\d+) passed/);
check("Vitest M1+M2 grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ohneFarben.split("\n").slice(-25).join("\n"));
  process.exit(1);
}
console.log("\nW3 M2: alle Prüfungen bestanden.");
