#!/usr/bin/env node
/**
 * W6 P1: Fernbedienungs-Menü für Timer, Koch-Rad, Einkauf und Wochenziele.
 * Statische Prüfung (TV-Übersicht, Handy-Fernbedienung, Pfade, Fokus, Zurück)
 * plus Vitest der reinen Regeln lib/tv/remoteMenu.test.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const ROOT = process.cwd();
const failures = [];
let count = 0;

function check(name, ok, detail = "") {
  count += 1;
  if (!ok) failures.push(`${name}${detail ? ` – ${detail}` : ""}`);
  console.log(`${ok ? "OK  " : "FAIL"} ${name}${!ok && detail ? ` – ${detail}` : ""}`);
}

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

// 1. Reine Regeln
const menu = read("lib/tv/remoteMenu.ts");
const menuTest = read("lib/tv/remoteMenu.test.ts");
for (const id of ["timer", "kochrad", "einkauf", "ziele"]) {
  check(`remoteMenu kennt ${id}`, menu.includes(`\"${id}\"`));
}
check("Pfad Timer", menu.includes("\"/tv/timer\""));
check("Pfad Koch-Rad", menu.includes("\"/tv/essen/rad\""));
check("Pfad Einkauf", menu.includes("\"/tv/einkauf\""));
check("Pfad Wochenziele", menu.includes("\"/tv/ziele\""));
check("kurze Zustandstexte", ["Bereit", "Kein Gericht", "Alles erledigt", "Kein Ziel"].every((t) => menu.includes(t)));
check("Test zu den Regeln", menuTest.includes("remoteMenu"));

// 2. TV-Übersicht: Kacheln, Symbole, Fokus/Zurück bleiben
const uebersicht = read("components/tv/TvUebersichtStart.tsx");
for (const sym of ["timer", "kochrad", "einkauf", "ziele"]) {
  check(`Zeichen ${sym} in der Übersicht`, uebersicht.includes(`art === \"${sym}\"`));
}
check("neue Reihe tvt__row--neu", uebersicht.includes("tvt__row--neu"));
check("neue Kacheln markiert", uebersicht.includes("data-tvt-neu"));
check("Pfeiltasten mit Umlauf", uebersicht.includes("setzeAktiv(aktivRef.current + 1, true)") && uebersicht.includes("setzeAktiv(aktivRef.current - 1, true)"));
check("Fokusstart auf erster Karte", uebersicht.includes("refs.current[0]?.focus"));
check("Zurück über Escape/Backspace", uebersicht.includes("\"Escape\"") && uebersicht.includes("\"Backspace\"") && uebersicht.includes("router.push(\"/tv\")"));

const page = read("app/tv/uebersicht/page.tsx");
check("Seite nutzt baueRemoteMenu", page.includes("baueRemoteMenu"));
check("Seite lädt Koch-Rad", page.includes("ladeKochrad"));
check("Seite lädt Wochenziele", page.includes("ladeWochenzielUebersicht"));
check("Seite zählt offenen Einkauf", page.includes("shoppingItem.count"));
check("bisherige zwölf Karten bleiben", ["fernbedienung", "familieparty", "raeume", "ruhebildschirm", "muell", "offen", "sonntag", "erinnerung", "pack", "zug", "budget", "chronik"].every((s) => page.includes(`slug: \"${s}\"`)));
check("neue Karten mit Symbol", page.includes("symbol: ziel.id"));

const css = read("components/tv/tv-uebersicht-start.css");
check("CSS Kachelreihe", css.includes(".tvt__row--neu") && css.includes("min-height: 56px"));
check("CSS Fokusrand Messing", css.includes("border-color: var(--ka-brass)"));
check("CSS Schrift 28 px", css.includes("font-size: 28px"));
check("CSS ohne :has()/color-mix()/subgrid", !/:has\(|color-mix\(|subgrid/.test(css));

// 3. Handy-Fernbedienung
const remote = read("components/tv/TvRemote.tsx");
check("Fernbedienung: neue Ziele", remote.includes("NEU_ZIELE") && remote.includes("data-tvrc-neu"));
for (const id of ["timer", "kochrad", "einkauf", "ziele"]) {
  check(`Fernbedienung: Knopf ${id}`, remote.includes(`id: \"${id}\"`));
}
check("Fernbedienung: goto zum TV", remote.includes("kind: \"goto\""));
check("Fernbedienung: bisherige Schnellwahl bleibt", ["spiele", "activity", "haus", "essen", "einstellungen"].every((id) => remote.includes(`id: \"${id}\"`)));
check("Fernbedienung: Ziel 48 px", remote.includes("data-tvrc-neu-btn"));
const rcss = read("components/tv/tv-remote-start.css");
check("Fernbedienung: CSS 16 px / 48 px", rcss.includes("font-size: 16px") && rcss.includes("min-height: 48px"));
check("Fernbedienung: Fokusring", rcss.includes("outline: 3px solid #c9a227"));

// 4. Vitest
const vitest = spawnSync("npx", ["vitest", "run", "lib/tv/remoteMenu.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  timeout: 120000,
});
check("Vitest lib/tv/remoteMenu.test.ts", vitest.status === 0, (vitest.stdout ?? "").split("\n").slice(-4).join(" "));

console.log(`\n${count - failures.length}/${count} Prüfungen ok.`);
if (failures.length > 0) {
  console.error(`${failures.length} Fehler:`);
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
