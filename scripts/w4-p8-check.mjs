#!/usr/bin/env node
/**
 * Welle W4 – Paket P8: Gäste-Modus. Gäste sehen nur ihre eigenen Sachen und
 * keine Leitungs-Knöpfe, haben eine eigene Figur (W3) und kommen über den
 * bestehenden Verbinden-Weg herein.
 * Aufruf: node scripts/w4-p8-check.mjs
 */
import fs from "node:fs";
import path from "node:path";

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
const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const page = ohneKommentare(read("app/page.tsx"));
const guest = ohneKommentare(read("components/guest/GuestHome.tsx"));
const remote = ohneKommentare(read("components/tv/TvRemote.tsx"));
const access = ohneKommentare(read("lib/access.ts"));
const verbinden = ohneKommentare(read("app/verbinden/page.tsx"));
const css = ohneKommentare(read("app/(shell)/shell.css"));

check("Gäste bekommen ihre eigene Figur über figurAusPerson", /gastFigur = figurAusPerson\(/.test(page) && /figur=\{gastFigur\}/.test(page) && /figur=\{figurAusPerson\(null\)\}/.test(page));
check("Startseite des Gastes zeigt die Figur (W3)", /data-guest-figur/.test(guest) && /<FigurSvg figur=\{figur\} pose="stehen" \/>/.test(guest) && /guest-home__figur/.test(guest));
check("Gast sieht nur eigene Wege: genau drei Links, keine Leitung", (guest.match(/<Link /g) ?? []).length === 3 && /Haus und Aufgaben/.test(guest) && /Einkauf lesen/.test(guest) && /Spiele/.test(guest) && !/Verwalten|Admin|Leitung|Einstellungen/.test(guest.replace(/\/\*\*[\s\S]*?\*\//g, "")));
check("Gast-Navigation enthält keine Verwaltung", /const GUEST_MORE: NavItem\[\] = FRIEND_MORE\.filter/.test(read("lib/shell/nav.ts")) && !/href: "\/verwalten"/.test(read("lib/shell/nav.ts").split("const GUEST_MORE")[1]?.split("export const AREA_NAV")[0] ?? ""));
check("Fernbedienung zeigt Leitungs-Knöpfe nur dem Admin", /initial\.isAdmin \? \(/.test(remote) && /data-tvrc-guest/.test(remote) && /initial\.isAdmin && guest\.fehler/.test(remote));
check("Server bleibt autoritativ: Gast-Schreibrechte nur über lib/access", /export function isHousehold/.test(access) && /export function canManagePeople\(viewer: Viewer \| null\): boolean \{\s*return isAdmin\(viewer\);/.test(access.replace(/\n/g, " ")));
check("Zugang über den bestehenden Verbinden-Weg", /qrGast=\{params\.gast === "1"\}/.test(verbinden) && /VerbindenPhone/.test(verbinden) && /href: "\/verbinden"/.test(read("lib/shell/nav.ts")));
check("Gast bekommt die ruhige Begrüßung einmal pro Gerät und Tag", /<Begruessung[\s\S]{0,160}geraet="handy"/.test(guest));
check("Figur der Gäste bleibt ruhig (Maße, Palette, keine verbotenen CSS-Funktionen)", /\.guest-home__figur\s*\{[^}]*width:\s*120px/.test(css) && !/:has\(/.test(guest) && !/color-mix\(/.test(guest) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(guest));

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("\nW4 P8: alle Prüfungen bestanden.");
