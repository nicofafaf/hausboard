#!/usr/bin/env node
/**
 * Welle W6 – Paket P2: PWA-Paket. Manifest-Icons, Splashscreens, Offline-Hülle
 * für Start und Einkauf, Update-Hinweis, Datenschutzseite ohne Web-Tracking.
 * Aufruf: node scripts/w6-p2-check.mjs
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
const read = (rel) => {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
};
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));
const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const manifest = ohneKommentare(read("app/manifest.ts"));
const layout = ohneKommentare(read("app/layout.tsx"));
const sw = ohneKommentare(read("public/sw.js"));
const lib = ohneKommentare(read("lib/pwa/offline.ts"));
const upd = ohneKommentare(read("components/shell/UpdateHinweis.tsx"));
const updCss = ohneKommentare(read("components/shell/update-hinweis.css"));
const strip = ohneKommentare(read("components/shell/OfflineStreifen.tsx"));
const gate = ohneKommentare(read("components/ui/OfflineGate.tsx"));
const dseite = ohneKommentare(read("app/datenschutz/page.tsx"));
const dseiteCss = ohneKommentare(read("app/datenschutz/datenschutz.css"));
const mehr = ohneKommentare(read("app/(shell)/mehr/page.tsx"));

check(
  "Manifest: Icons 192, 512 und maskable 512 in der Palette",
  /icon-192\.png/.test(manifest) && /icon-512\.png/.test(manifest) && /icon-maskable-512\.png/.test(manifest) && /purpose:\s*"maskable"/.test(manifest) && /theme_color:\s*"#0b0d10"/.test(manifest) && /background_color:\s*"#0b0d10"/.test(manifest),
);
check(
  "Icon-Dateien vorhanden und in den erwarteten Größen",
  ["public/icons/icon-192.png", "public/icons/icon-512.png", "public/icons/icon-maskable-512.png", "public/icons/apple-touch-icon.png"].every(exists),
);
check(
  "Splashscreens vorhanden und im Layout verlinkt",
  ["public/icons/splash-1170x2532.png", "public/icons/splash-1284x2778.png", "public/icons/splash-1290x2796.png"].every(exists) &&
    /startupImage/.test(layout) &&
    /splash-1170x2532\.png/.test(layout) &&
    /splash-1284x2778\.png/.test(layout) &&
    /splash-1290x2796\.png/.test(layout),
);
check(
  "Service Worker: Shell-Cache v4, Offline für alle Shell-Seiten (Kern: Start und Einkauf), immer frisch für APIs/Activity/TV",
  /hausboard-shell-v4/.test(sw) &&
    /SHELL_PATHS = \["\/", "\/einkauf"\]/.test(sw) &&
    /istImmerFrisch/.test(sw) &&
    /_next\/static/.test(sw) &&
    /request\.mode === "navigate"/.test(sw) &&
    /cache\.put\(/.test(sw) &&
    /cache\.match\(/.test(sw) &&
    /p\.startsWith\("\/api\/"\)/.test(sw) &&
    /p\.startsWith\("\/tv"\)/.test(sw) &&
    /OFFLINE_HTML/.test(sw) &&
    !/cache\.put\(\s*request\s*\)/.test(sw),
);
check(
  "Offline-Hülle: Streifen statt Fehlerfläche für Start und Einkauf, Update-Hinweis im Layout",
  /OFFLINE_SHELL_PATHS/.test(lib) && /istOfflineHuelle/.test(gate) && /OfflineStreifen/.test(gate) && /Offline – letzter Stand\./.test(lib) && /UpdateHinweis/.test(layout),
);
check(
  "Update-Hinweis: ruhiger Text, Neu laden und Später, nie auf dem TV, kein Auto-Reload",
  /Neue Fassung bereit\./.test(lib) &&
    /Neu laden/.test(lib) &&
    /Später/.test(lib) &&
    /data-update-hinweis/.test(upd) &&
    /data-update-neu/.test(upd) &&
    /data-update-spaeter/.test(upd) &&
    /aufTv/.test(upd) &&
    /window\.location\.reload\(\)/.test(upd) &&
    !/setInterval\([^)]*reload/.test(upd) &&
    !/setTimeout\([^)]*reload/.test(upd),
);
check(
  "Update-Hinweis: Ziele ≥ 44 px, Text ≥ 16 px, Fokusring, Palette, reduced motion",
  /\.upd__btn\s*\{[^}]*min-height:\s*(4[4-9]|[5-9]\d)px/.test(updCss) &&
    /font-size:\s*1[67]px/.test(updCss) &&
    /\.upd__btn:focus-visible/.test(updCss) &&
    /#0b0d10/.test(updCss) &&
    /#c9a227/.test(updCss) &&
    /prefers-reduced-motion: reduce/.test(updCss) &&
    !/#e8c34a/.test(updCss) &&
    !/:has\(/.test(updCss) &&
    !/color-mix\(/.test(updCss) &&
    !/subgrid/.test(updCss),
);
check(
  "Offline-Streifen: ruhiger Hinweis mit Erneut versuchen (≥ 44 px)",
  /data-offline-streifen/.test(strip) &&
    /data-offline-erneut/.test(strip) &&
    /window\.location\.reload\(\)/.test(strip) &&
    /\.offstreif__btn\s*\{[^}]*min-height:\s*(4[4-9]|[5-9]\d)px/.test(read("components/shell/offline-streifen.css")),
);
check(
  "Datenschutzseite: ohne Tracking, ohne fremde Skripte/Fonts/Bilder, verlinkt",
  /data-datenschutz/.test(dseite) &&
    /Keine Analyse- oder\s+Werbe-Cookies/.test(dseite) &&
    /keine Gesichtserkennung/.test(dseite) &&
    /Kontolöschung/.test(dseite) &&
    !/https?:\/\//.test(dseite + dseiteCss) &&
    !/<script|next\/script|gtag|analytics|plausible|matomo|facebook|googleapis|fonts\.google/i.test(dseite) &&
    /("\/datenschutz")/.test(mehr),
);
check(
  "Layout: keine fremden Schriften oder Skripte neu hinzugekommen",
  !/https?:\/\/(?!localhost)/.test(ohneKommentare(read("app/layout.tsx"))),
);
check(
  "Palette und Designregeln auf der Datenschutzseite",
  /#0b0d10/.test(dseiteCss) &&
    /#c9a227/.test(dseiteCss) &&
    /#f2efe9/.test(dseiteCss) &&
    /#9aa3ad/.test(dseiteCss) &&
    !/#e8c34a/.test(dseiteCss) &&
    !/:has\(/.test(dseiteCss) &&
    !/color-mix\(/.test(dseiteCss) &&
    !/subgrid/.test(dseiteCss) &&
    !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(dseite + upd + strip),
);

const result = spawnSync("npx", ["vitest", "run", "lib/pwa/offline.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest PWA-Hülle grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW6 P2: alle Prüfungen bestanden.");
