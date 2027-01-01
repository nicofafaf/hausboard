#!/usr/bin/env node
/**
 * Welle W5 – Paket P9: Einkauf live. Liste am Handy, TV zeigt sie groß,
 * Abhaken erscheint ohne Neuladen auf allen Geräten (SSE + kurzer Takt).
 * Aufruf: node scripts/w5-p9-check.mjs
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
const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const lib = ohneKommentare(read("lib/tv/einkauf.ts"));
const comp = ohneKommentare(read("components/tv/TvEinkauf.tsx"));
const css = ohneKommentare(read("components/tv/tv-einkauf.css"));
const page = ohneKommentare(read("app/tv/einkauf/page.tsx"));
const api = ohneKommentare(read("app/api/tv/einkauf/route.ts"));
const board = ohneKommentare(read("components/shopping/ShoppingBoard.tsx"));
const actions = ohneKommentare(read("lib/haushalt/shoppingActions.ts"));

check("TV-Ansicht: offene zuerst, dringende oben, erledigte mit Haken", /export function buildTvEinkauf/.test(lib) && /Number\(b\.dringend\) - Number\(a\.dringend\)/.test(lib) && /maxErledigt/.test(lib) && /weitere = Math\.max\(0/.test(lib));
check("Stempel erkennt Änderungen an Name, Menge, Haken", /export function einkaufStempel/.test(lib) && /\$\{entry\.id\}:\$\{entry\.name\}:\$\{entry\.menge \?\? ""\}:\$\{entry\.erledigt \? 1 : 0\}/.test(lib));
check("TV-Seite geschützt und mit Daten vorbelegt", /getTvPageViewer\(\)/.test(page) && /canSeeTv\(viewer\)/.test(page) && /listShoppingItems\(\)/.test(page) && /<TvEinkauf initial=\{initial\}/.test(page));
check("API liefert den Stand ohne Cache und nur für den TV", /getTvPageViewer\(\)/.test(api) && /"Cache-Control": "no-store"/.test(api) && /buildTvEinkauf\(items\)/.test(api));
check("TV aktualisiert live per SSE und kurzem Takt (1,5 s), pausiert im Hintergrund", /new EventSource\("\/api\/events"\)/.test(comp) && /payload\.type === "change"/.test(comp) && /POLL_MS = 1500/.test(comp) && /document\.visibilityState !== "visible"/.test(comp) && /fetch\("\/api\/tv\/einkauf", \{ cache: "no-store" \}\)/.test(comp));
check("Handy-Liste ist live: SSE auf /api/events und Änderung wird veröffentlicht", /new EventSource\("\/api\/events"\)/.test(board) && /payload\.type === "change"\) router\.refresh\(\)/.test(board) && /publishChange\(\)/.test(actions) && /toggleShoppingItemAction[\s\S]{0,400}setShoppingItemDone/.test(actions));
check("TV-Zeilen groß und fokussierbar (≥ 28 px, ≥ 56 px Ziele)", /\.tveinkauf__zeile\s*\{[^}]*min-height:\s*56px/.test(css) && /\.tveinkauf__zeile\s*\{[^}]*font-size:\s*30px/.test(css) && /\.tveinkauf__titel\s*\{[^}]*font-size:\s*44px/.test(css) && /\.tveinkauf__zurueck\s*\{[^}]*min-height:\s*56px/.test(css) && /min-width:\s*180px/.test(css));
check("Kein Scrollen am TV, Fokusring sichtbar", /\.tveinkauf\s*\{[^}]*overflow:\s*hidden/.test(css) && /\.tveinkauf__zeile:focus-visible\s*\{[^}]*outline:\s*3px solid #c9a227/.test(css) && /ersteZeile\.current \?\? zurueckRef\.current/.test(comp));
check("Fernbedienung: Pfeile bewegen Fokus, Escape/Zurück führt zurück", /key === "ArrowDown" \|\| key === "ArrowUp"/.test(comp) && /key === "Escape"/.test(comp) && /router\.push\("\/tv\/haus"\)/.test(comp) && /data-tv-einkauf-zurueck/.test(comp));
check("Testattribute für die Sichtprüfung", /data-tv-einkauf\b/.test(comp) && /data-tv-einkauf-zeile=/.test(comp) && /data-tv-einkauf-erledigt=/.test(comp) && /data-tv-einkauf-stand/.test(comp));
check("Palette und Designregeln", /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && /#9aa3ad/.test(css) && !/#e8c34a/.test(css) && !/:has\(/.test(css + comp) && !/color-mix\(/.test(css + comp) && !/subgrid/.test(css + comp) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(comp + page));
check("Reduced motion beachtet (Übergänge nur ohne Reduzierung)", /@media \(prefers-reduced-motion: no-preference\)/.test(css));

const result = spawnSync("npx", ["vitest", "run", "lib/tv/einkauf.test.ts"], { cwd: ROOT, encoding: "utf8", env: { ...process.env, CI: "1" } });
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Einkauf am TV grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW5 P9: alle Prüfungen bestanden.");
