#!/usr/bin/env node
/**
 * Welle W3 – Paket M4: Figur überall gleich (Startseite, Activity mit
 * Teamfarbe, FamilieParty, TV-Diashow) und TV-Präsentation /tv/figur.
 * Abnahme (messbar): alle fünf Stellen lesen FigurWerte aus W3-JSON bzw.
 * figurAusPerson/figurAusSeed, kein Alt-Avatar mehr an diesen Stellen,
 * figurJson zieht beim Spielbeitritt mit, /tv/figur rendert FigurBuehne mit
 * Schrift ≥ 28 px und Posen-Zielen ≥ 44 px.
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
const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const page = read("app/page.tsx");
const handy = ohneKommentare(read("components/start/HandyStart.tsx"));
const desktop = ohneKommentare(read("components/start/DesktopStart.tsx"));
const handyCss = ohneKommentare(read("components/start/handy-start.css"));
const desktopCss = ohneKommentare(read("components/start/desktop-start.css"));
const activity = ohneKommentare(read("components/activity/ActivityTv.tsx"));
const family = ohneKommentare(read("components/familieparty/FamiliePartyTv.tsx"));
const spielPage = read("app/spiele/[game]/[code]/page.tsx");
const gameActions = read("lib/gameActions.ts");
const diashow = ohneKommentare(read("lib/tv/diashow.ts"));
const tvDiashow = ohneKommentare(read("components/tv/TvDiashow.tsx"));
const tvPage = read("app/tv/figur/page.tsx");
const tvComp = ohneKommentare(read("components/tv/TvFigurBuehne.tsx"));
const css = ohneKommentare(read("app/figur-w3.css"));
const tvCss = css;

check("Startseite liest die eigene Figur aus W3-JSON (figurAusPerson) und reicht sie an Handy und Rechner", /figurAusPerson\(/.test(page) && /figur=\{eigeneFigur\}/.test(page) && (page.match(/figur=\{eigeneFigur\}/g) ?? []).length >= 2);
check("Handy-Startseite zeigt dieselbe Figur mit Link zur Werkstatt", /FigurSvg figur=\{figur\}/.test(handy) && /href="\/figur"/.test(handy) && /data-hstart-figur/.test(handy));
check("Rechner-Startseite zeigt dieselbe Figur mit Link zur Werkstatt", /FigurSvg figur=\{figur\}/.test(desktop) && /href="\/figur"/.test(desktop) && /data-dstart-figur/.test(desktop));
check("Startfigur berührt das Handy-Layout nicht (absolute, Touchziel ≥ 44 px, Schrift 16 px)", /\.hstart__figur\s*\{[^}]*position:\s*absolute/.test(handyCss) && /\.hstart__figur\s*\{[^}]*min-height:\s*44px/.test(handyCss) && /\.hstart__figur-name\s*\{[^}]*font-size:\s*16px/.test(handyCss));

check("Activity zeigt die Figur mit Teamfarbe", /FigurSvg/.test(activity) && /figurAusSeed\(activityFigurSeed\(/.test(activity) && /teamfarbe=\{[\s\S]{0,160}ACTIVITY_TEAM_COLOR\[currentTeam\.color\]/.test(activity) && !/AvatarPortrait/.test(activity));
check("FamilieParty-Podest nutzt die W3-Bühne mit Pose jubeln", /<FigurBuehne/.test(family) && /figurAusPerson\(/.test(family) && /pose:\s*"jubeln"/.test(family) && !/Avatar3dStage|AvatarPortrait/.test(family));
check("Figur zieht beim Spielbeitritt mit (figurJson in NewPlayer)", /figurJson:\s*person\?\.figurJson\s*\?\?\s*null/.test(spielPage) && /figurJson:\s*person\?\.figurJson\s*\?\?\s*null/.test(gameActions));

check("TV-Diashow: Datenmodell trägt FigurWerte", /figur:\s*FigurWerte/.test(diashow) && (diashow.match(/figur:\s*FigurWerte/g) ?? []).length >= 2 && /figurAusPerson\(person\)/.test(diashow) && /figur:\s*figurFuer\(personId\)/.test(diashow));
check("TV-Diashow zeigt dieselbe Figur statt Alt-Avatar", (tvDiashow.match(/<FigurSvg figur=\{/g) ?? []).length >= 2 && /figur=\{person\.figur\}/.test(tvDiashow) && /figur=\{task\.figur\}/.test(tvDiashow) && !/AvatarPortrait/.test(tvDiashow));

check("TV-Präsentation /tv/figur vorhanden und geschützt", /TvFigurBuehne/.test(tvPage) && /canSeeTv\(viewer\)/.test(tvPage) && /figurAusPerson\(person\)/.test(tvPage));
check("TV-Bühne nutzt FigurBuehne mit warmer Szene und 5 Posen", /<FigurBuehne/.test(tvComp) && /POSEN\.map\(/.test(tvComp) && /drehen/.test(tvComp) && /data-tv-figur-pose/.test(tvComp));
check("TV-Schrift ≥ 28 px (Titel 40, Posen 28, Namen 28)", /\.tvf__pose\s*\{[^}]*font-size:\s*28px/.test(tvCss) && /\.tvf__namen\s*\{[^}]*font-size:\s*28px/.test(tvCss) && /\.tvf__titel\s*\{[^}]*font-size:\s*40px/.test(tvCss) && !/\.tvf[^{]*\{[^}]*font-size:\s*(1[0-9]|2[0-7])px/.test(tvCss));
check("TV-Posen sind große Ziele (≥ 44 px)", /\.tvf__pose\s*\{[^}]*min-height:\s*56px/.test(tvCss) && /\.tvf__pose\s*\{[^}]*min-width:\s*56px/.test(tvCss));
check("Designregeln auch in den neuen TV-Regeln", !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(tvComp));

const result = spawnSync("npx", ["vitest", "run", "lib/figur/figur.test.ts", "lib/figur/posen.test.ts", "lib/figur/m3.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ohneFarben = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ohneFarben.match(/Tests\s+(\d+) passed/);
check("Vitest M1–M3 grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ohneFarben.split("\n").slice(-25).join("\n"));
  process.exit(1);
}
console.log("\nW3 M4: alle Prüfungen bestanden.");
