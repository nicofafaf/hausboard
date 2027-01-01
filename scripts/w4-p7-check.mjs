#!/usr/bin/env node
/**
 * Welle W4 – Punkt 7: Fernbedienung.
 * Die Handy-Fernbedienung (components/tv/TvRemote.tsx, Seite
 * /fernbedienung/steuern) bekommt eine übersichtliche Steuerfläche mit den
 * wichtigsten TV-Aktionen (Pfeile, OK, Leiser/Lauter, Pause) und sichtbarem
 * Feedback. Zurück, Aufgaben und Start bleiben nur in der unteren Leiste –
 * keine Doppelungen. Prüft Aufbau, Rückmeldung, Maße und Designregeln.
 *
 * Aufruf: node scripts/w4-p7-check.mjs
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
const ohneKommentare = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/^\s*\{\/\*[\s\S]*?\*\/\}\s*$/gm, "");

const remote = ohneKommentare(read("components/tv/TvRemote.tsx"));
const css = ohneKommentare(read("components/tv/tv-remote-start.css"));
const page = ohneKommentare(read("app/fernbedienung/steuern/page.tsx"));
const padCss = (css.match(/\.tvrc__padbtn\s*\{[^}]*\}/) ?? [""])[0];

check("Steuerfläche in der Fernbedienung vorhanden", /data-tvrc-pad\b/.test(remote) && /aria-label="Steuerung TV"/.test(remote));
check("Pfeile und OK senden die bestehenden Fernbedienungs-Befehle",
  ["up", "left", "right", "down"].every((dir) => new RegExp(`data-tvrc-pad-btn="${dir}"[\\s\\S]{0,160}send\\(\\{ kind: "dpad", dir: "${dir}" \\}\\)`).test(remote)) &&
    /data-tvrc-pad-btn="ok"[\s\S]{0,160}send\(\{ kind: "ok" \}\)/.test(remote),
);
check("Ton und Pause sind Teil der Steuerfläche",
  /data-tvrc-pad-btn="leiser"[\s\S]{0,160}send\(\{ kind: "volume", delta: -1 \}\)/.test(remote) &&
    /data-tvrc-pad-btn="lauter"[\s\S]{0,160}send\(\{ kind: "volume", delta: 1 \}\)/.test(remote) &&
    /data-tvrc-pad-btn="pause"[\s\S]{0,160}send\(\{ kind: "pause" \}\)/.test(remote),
);
check("Sichtbares Feedback erscheint und bestätigt das Senden",
  /data-tvrc-feedback/.test(remote) &&
    /data-state=\{feedback\.state\}/.test(remote) &&
    /role="status"/.test(remote) &&
    /aria-live="polite"/.test(remote) &&
    /\$\{label\} gesendet/.test(remote) &&
    /\$\{label\} nicht angekommen/.test(remote) &&
    /"Gesperrt"/.test(remote),
);
check("Feedback nennt jede Aktion mit einem kurzen Wort (Hoch, Runter, Links, Rechts, OK, Pause, Lauter, Leiser)",
  ["Hoch", "Runter", "Links", "Rechts", "OK", "Pause", "Lauter", "Leiser"].every((wort) =>
    new RegExp(`"${wort}"`).test(remote),
  ),
);
check("Steuerfläche erscheint nur bei aktiver Steuerung und Verbindung",
  /\{canControl && !showLost \? \(\s*<section className="tvrc__pad"/.test(remote),
);

// Keine Doppelungen: Zurück, Aufgaben und Start je genau ein Knopf, nur unten.
const anzahl = (muster) => (remote.match(muster) ?? []).length;
check("Zurück gibt es nur einmal (untere Leiste)", anzahl(/data-tvrc-back\b/g) === 1 && anzahl(/onClick=\{goBack\}/g) === 1);
check("Start gibt es nur einmal (untere Leiste)", anzahl(/data-tvrc-start\b/g) === 1 && anzahl(/kind: "start"/g) === 1);
check("Aufgaben-Knopf gibt es nur einmal", anzahl(/data-tvrc-tasks-open\b/g) === 1);
const padBlock = (remote.match(/<section className="tvrc__pad"[\s\S]*?<\/section>/) ?? [""])[0];
check("Die Steuerfläche wiederholt keine Knöpfe der unteren Leiste",
  padBlock.length > 0 && !/data-tvrc-back|data-tvrc-start|data-tvrc-tasks-open|goBack|kind: "start"/.test(padBlock),
);
check("Jede Aktion der Steuerfläche gibt es nur einmal",
  ["up", "left", "ok", "right", "down", "leiser", "pause", "lauter"].every(
    (id) => anzahl(new RegExp(`data-tvrc-pad-btn="${id}"`, "g")) === 1,
  ),
);

// Bestehende Kennungen für ältere Prüfskripte bleiben erhalten.
check("Bestehende data-tvrc-Attribute bleiben erhalten",
  [
    "data-tvrc-mirror",
    "data-tvrc-quick",
    "data-tvrc-quick-btn",
    "data-tvrc-detail",
    "data-tvrc-open",
    "data-tvrc-open-offen",
    "data-tvrc-guest",
    "data-tvrc-tasks",
  ].every((attr) => remote.includes(attr)),
);
check("Seite /fernbedienung/steuern nutzt weiter TvRemote", /<TvRemote/.test(page) && /remoteAccess\(/.test(page));

// Maße und Designregeln (Handy: Schrift ≥ 16 px, Ziele ≥ 44 px).
check("Steuerknöpfe: mindestens 48 px hoch, 44 px breit, Schrift 16 px",
  /min-height:\s*48px/.test(padCss) && /min-width:\s*44px/.test(padCss) && /font-size:\s*16px/.test(padCss),
);
check("Steuerfläche: 24-px-Rand wie die übrige Fernbedienung, drei Spalten",
  /\.tvrc__pad\s*\{[^}]*padding:\s*10px 24px 8px/.test(css) &&
    /\.tvrc__padgrid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/.test(css) &&
    /\.tvrc__padrow\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/.test(css),
);
check("Fokus ist sichtbar und reduzierte Bewegung beachtet",
  /\.tvrc__padbtn:focus-visible\s*\{[^}]*outline:\s*3px solid #c9a227/.test(css) &&
    /@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.tvrc__padbtn\s*\{\s*transition:\s*none/.test(css),
);
const rohCss = read("components/tv/tv-remote-start.css");
const farben = [...(rohCss.match(/\.tvrc__pad[\s\S]*?\/\* ---------- Unten/) ?? [""])[0].matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) =>
  m[0].toLowerCase(),
);
const erlaubt = new Set(["#0b0d10", "#c9a227", "#f2efe9", "#9aa3ad", "#b89422"]);
check("Nur die Palette in den neuen Regeln (kein Neon, kein Blau, kein Gelb)",
  farben.length > 0 && farben.every((farbe) => erlaubt.has(farbe)),
);
check("Designregeln: kein :has(), kein color-mix(), kein subgrid, keine Emojis",
  !/:has\(/.test(css) &&
    !/color-mix\(/.test(css) &&
    !/subgrid/.test(css) &&
    !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(remote) &&
    !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(css),
);

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log("\nW4 P7: alle Prüfungen bestanden.");
