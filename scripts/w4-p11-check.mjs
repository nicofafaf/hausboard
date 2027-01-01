#!/usr/bin/env node
/**
 * Welle W4 – Punkt 11: Siegerehrung 3D der FamilieParty.
 * Prüft statisch: Podest mit FigurBuehne und Pose „jubeln“ erhalten,
 * Konfetti in Messing mit reduced-motion-Aus, ruhige Fanfare, große
 * Rangliste (≥ 28 px, Ziele ≥ 56 px), Skippen per Tipp und Fernbedienung,
 * bestehende data-Attribute, Designregeln (kein Neon, kein Blau, kein
 * :has(), kein color-mix(), kein Subgrid, keine Emojis).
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
function read(rel) {
  const file = path.join(ROOT, rel);
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
}
const ohneKommentare = (text) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const tv = read("components/familieparty/FamiliePartyTv.tsx");
const tvCode = ohneKommentare(tv);
const fanfare = ohneKommentare(read("components/familieparty/siegFanfare.ts"));
const css = ohneKommentare(read("app/familieparty.css"));

check(
  "Podest nutzt FigurBuehne mit Pose jubeln",
  /<FigurBuehne/.test(tvCode) && /pose:\s*"jubeln"/.test(tvCode) && /figurAusPerson\(/.test(tvCode),
);
check(
  "Bestehende data-Attribute der Siegerehrung bleiben erhalten",
  /aria-label="Siegerehrung"/.test(tvCode) &&
    /data-fp-podium-figuren/.test(tvCode) &&
    /data-fp-figur=\{/.test(tvCode),
);
check(
  "Konfetti in Messing vorhanden und an die Feier gebunden",
  /data-fp-konfetti/.test(tvCode) &&
    /fp-konfetti__stueck/.test(tvCode) &&
    /\{feier \? \(\s*<div className="fp-konfetti"/.test(tvCode),
);
check(
  "Konfetti nutzt nur die Palette (Messing, warmes Licht, Sekundärgrau)",
  /\.fp-konfetti__stueck\s*\{[^}]*background:\s*#c9a227/.test(css) &&
    /\.fp-konfetti__stueck\.is-ton-1\s*\{[^}]*background:\s*#f2efe9/.test(css) &&
    /\.fp-konfetti__stueck\.is-ton-2\s*\{[^}]*background:\s*#9aa3ad/.test(css),
);
check(
  "Konfetti ist bei reduzierter Bewegung und im Still-Modus aus",
  /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.fp-konfetti\s*\{\s*display:\s*none !important/.test(css) &&
    /\.fp-tv--still \.fp-konfetti/.test(css),
);
check(
  "Ruhige Fanfare: vier weiche Töne, leise, über den Tontschalter",
  /SIEG_FANFARE_NOTEN/.test(fanfare) &&
    (fanfare.match(/at:\s*[0-9.]+,\s*ms:/g) ?? []).length === 4 &&
    /SIEG_FANFARE_GAIN = 0\.0[0-4]/.test(fanfare) &&
    /oscillator\.type = "triangle"/.test(fanfare) &&
    /hb:audio:an/.test(fanfare) &&
    /spieleSiegFanfare\(\)/.test(tvCode),
);
check(
  "Fanfare läuft nur in der Ergebnisphase mit Ton",
  /room\.phase !== "ergebnis" \|\| !siegFeier \|\| !prefs\.ton/.test(tvCode),
);
check(
  "Große Rangliste mit allen Plätzen, Figuren und klaren Zahlen",
  /data-fp-rangliste/.test(tvCode) &&
    /data-fp-rang=\{row\.place\}/.test(tvCode) &&
    /sort\(\(a, b\) => a\.place - b\.place/.test(tvCode) &&
    /<FigurSvg figur=\{figurOf\(row\.playerId\)\} pose="jubeln"/.test(tvCode),
);
check(
  "Ranglistenschrift ≥ 28 px, Zeilen ≥ 56 px",
  /\.fp-sieg__rangliste \.fp-result__name\s*\{[^}]*font-size:\s*40px/.test(css) &&
    /\.fp-sieg__rangliste \.fp-result__stats\s*\{[^}]*font-size:\s*28px/.test(css) &&
    /\.fp-sieg__rangliste \.fp-result__place\s*\{[^}]*font-size:\s*36px/.test(css) &&
    /\.fp-sieg__rangliste li\s*\{[^}]*min-height:\s*56px/.test(css) &&
    !/\.fp-sieg__[^{]*\{[^}]*font-size:\s*(1[0-9]|2[0-7])px/.test(css),
);
check(
  "Skippen per Tipp (pointerdown) vorhanden",
  /data-fp-sieg-modus=\{feier \? "feier" : "rangliste"\}/.test(tvCode) &&
    /onPointerDown=\{\(\) => \{\s*if \(feier\) onSkip\(\);/.test(tvCode),
);
check(
  "Skippen per Fernbedienung (Enter/OK/Escape/Back) vorhanden",
  /onSiegKey/.test(tvCode) &&
    /taste === "Enter"/.test(tvCode) &&
    /taste === "OK"/.test(tvCode) &&
    /taste === "Escape"/.test(tvCode) &&
    /taste === "Backspace"/.test(tvCode) &&
    /window\.addEventListener\("keydown", onSiegKey, true\)/.test(tvCode),
);
check(
  "Endbonus-Overlay endet mit dem Überspringen",
  /room\.phase === "ergebnis" && siegFeier \? <EndBonusStage/.test(tvCode),
);
check(
  "Ruhiger, kurzer Hinweis statt Erklärtext",
  /data-fp-skip-hinweis/.test(tvCode) && /Tippen zum Überspringen/.test(tvCode),
);
const neuerCss = css.slice(css.indexOf("W4.11"));
check(
  "Designregeln: kein :has(), kein color-mix(), kein Subgrid",
  !/:has\(/.test(neuerCss) && !/color-mix\(/.test(neuerCss) && !/subgrid/.test(neuerCss),
);
check(
  "Keine Emojis, keine Neon- oder Blaufarben in den neuen Regeln",
  !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(tv) &&
    !/#[0-9a-f]{0,2}(00f|0ff|f0f|0f0|00ff|0000ff)/i.test(neuerCss) &&
    !/neon|cyan|magenta|lime/i.test(neuerCss),
);

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("\nW4 P11: alle Prüfungen bestanden.");
