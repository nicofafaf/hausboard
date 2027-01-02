#!/usr/bin/env node
/**
 * Welle W7 – Paket P2: Sprache durchgehend DE/EN für Start, Einkauf,
 * Aufgaben und Einstellungen (ein Cookie, ein Wörterbuch, keine Tracker).
 * Aufruf: node scripts/w7-p2-check.mjs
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
const ohneKommentare = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const texte = ohneKommentare(read("lib/i18n/texte.ts"));
const sprache = ohneKommentare(read("lib/i18n/sprache.ts"));
const test = read("lib/i18n/sprache.test.ts");
const start = ohneKommentare(read("app/page.tsx"));
const handy = ohneKommentare(read("components/start/HandyStart.tsx"));
const desktop = ohneKommentare(read("components/start/DesktopStart.tsx"));
const einkauf = ohneKommentare(read("app/(shell)/einkauf/page.tsx"));
const board = ohneKommentare(read("components/shopping/ShoppingBoard.tsx"));
const taskcard = ohneKommentare(read("components/TaskCard.tsx"));
const setPage = ohneKommentare(read("app/(shell)/einstellungen/page.tsx"));
const kha = ohneKommentare(read("components/settings/KlangHaptikForm.tsx"));
const ton = ohneKommentare(read("components/audio/AudioSwitch.tsx"));
const push = ohneKommentare(read("components/settings/PushTriggerForm.tsx"));
const schalter = ohneKommentare(read("components/store/SpracheSchalter.tsx"));
const mehr = ohneKommentare(read("app/(shell)/mehr/page.tsx"));
const demo = ohneKommentare(read("app/demo/page.tsx"));
const konto = ohneKommentare(read("app/(shell)/konto/page.tsx"));
const marke = ohneKommentare(read("components/i18n/SpracheMarke.tsx"));
const sprachHook = ohneKommentare(read("components/i18n/useSprache.ts"));
const warteMarke = read("scripts/lib/sprachmarke.mjs");
const w8P1 = read("scripts/w8-p1-check.mjs");
const w13P2 = read("scripts/w13-p2-minigame-echt-check.mjs");
const sprachTest = read("lib/wellen-w29-p1.test.ts");

check(
  "Wörterbuch: zwei Sprachen, gleiche Schlüssel, Platzhalter, kurze Sätze",
  /  de: \{/.test(texte) &&
    /  en: \{/.test(texte) &&
    /konto\.titel/.test(texte) &&
    /Delete account/.test(texte) &&
    /"start\.spieleabend": "Spieleabend heute"/.test(texte) &&
    /"start\.spieleabend": "Game night today"/.test(texte) &&
    /"einkauf\.frage": "Was fehlt\?"/.test(texte) &&
    /"einkauf\.frage": "What is missing\?"/.test(texte) &&
    /"set\.titel": "Einstellungen"/.test(texte) &&
    /"set\.titel": "Settings"/.test(texte) &&
    /"task\.fertigMelden": "Fertig melden"/.test(texte) &&
    /"task\.fertigMelden": "Mark as done"/.test(texte),
);
check(
  "Sprache-Helfer: Cookie lesen, Platzhalter füllen, Vorgabe Deutsch",
  /export function leseSprache/.test(sprache) &&
    /wert === "en" \? "en" : "de"/.test(sprache) &&
    /export function mitWerten/.test(sprache) &&
    /export function spracheAusCookieString/.test(sprache) &&
    /export function spracheImBrowser/.test(sprache) &&
    /SPRACHE_COOKIE = "hausboard\.sprache"/.test(sprache),
);
check(
  "Sprache: data-sprache-Warten nach der Hydration in SpracheMarke, useSprache und allen Sprachpruefungen",
  /setzeSprachmarke/.test(marke) &&
    /setzeSprachmarke/.test(sprachHook) &&
    /warteAufSprachmarke/.test(warteMarke) &&
    /dataset\.sprache/.test(ohneKommentare(read("lib/i18n/sprachmarke.ts"))) &&
    /warteAufSprachmarke/.test(w8P1) &&
    /warteAufSprachmarke/.test(w13P2) &&
    /SpracheMarke/.test(sprachTest),
);
check(
  "Start: Seite liest Cookie und reicht Texte an Handy und Rechner",
  /cookies\(\)/.test(start) &&
    /leseSprache/.test(start) &&
    /SPRACHE_COOKIE/.test(start) &&
    /texte=\{startTexte\}/.test(start) &&
    /start\.heuteN/.test(start) &&
    /start\.muellZeile/.test(start) &&
    /HandyStart/.test(start) &&
    /DesktopStart/.test(start),
);
check(
  "Start: Handy und Rechner übersetzen Titel, Spieleabend, Serie, Figur",
  /texte\?: StartTexte/.test(handy) &&
    /texte\?\.titel \?\? "Heute"/.test(handy) &&
    /texte\?\.spieleabend \?\? "Spieleabend heute"/.test(handy) &&
    /texte\?\.serie1 \?\? "Serie: 1 Tag"/.test(handy) &&
    /`Serie: \$\{serie\} Tage`/.test(handy) &&
    /texte\?: StartTexte/.test(desktop) &&
    /texte\?\.spieleabend \?\? "Spieleabend heute"/.test(desktop) &&
    /texte\?\.titel \?\? "Heute"/.test(desktop),
);
check(
  "Einkauf: Seite liest Cookie und übergibt Board-Texte",
  /cookies\(\)/.test(einkauf) &&
    /leseSprache/.test(einkauf) &&
    /einkauf\.frage/.test(einkauf) &&
    /einkauf\.hinzufuegen/.test(einkauf) &&
    /boardTexte/.test(einkauf) &&
    /<ShoppingBoard items=\{items\} readOnly=\{!canWrite\} texte=\{boardTexte\} \/>/.test(einkauf),
);
check(
  "Einkauf: Board übersetzt Hinweis, Leer-Zustände, Erledigt, Aufräumen",
  /export interface BoardTexte/.test(board) &&
    /"Tippen hakt ab\. Wischen löscht\."/.test(board) &&
    /B\.hinweis/.test(board) &&
    /B\.allesErledigt/.test(board) &&
    /B\.aufraeumen/.test(board) &&
    /B\.rueckgaengig/.test(board) &&
    /mitWerten\(texte\.zaehler/.test(board) &&
    /className="shopnow"/.test(board) &&
    /shopnow__row/.test(board),
);
check(
  "Aufgaben: TaskCard liest Cookie und übersetzt Karte und Knöpfe",
  /export default async function TaskCard/.test(taskcard) &&
    /cookies\(\)/.test(taskcard) &&
    /leseSprache/.test(taskcard) &&
    /task\.erfolgTitel/.test(taskcard) &&
    /task\.fertigMelden/.test(taskcard) &&
    /task\.nehmen/.test(taskcard) &&
    /task\.tauschen/.test(taskcard) &&
    /task\.ueberfaellig/.test(taskcard) &&
    /<TradeForm taskId=\{task\.id\} people=\{tradePeople\} \/>/.test(taskcard),
);
check(
  "Einstellungen: Seite liest Cookie, übersetzt Abschnitte und hat Sprache-Karte",
  /cookies\(\)/.test(setPage) &&
    /leseSprache/.test(setPage) &&
    /set\.titel/.test(setPage) &&
    /set\.haushalt/.test(setPage) &&
    /set\.spieleabend/.test(setPage) &&
    /set\.klangHaptik/.test(setPage) &&
    /set\.kontoLoeschen/.test(setPage) &&
    /SpracheSchalter sprache=\{sprache\}/.test(setPage) &&
    /id="settings-sprache"/.test(setPage) &&
    /<KlangHaptikForm \/>/.test(setPage) &&
    /href="\/konto"/.test(setPage),
);
check(
  "Einstellungen: Klang/Haptik, Ton und Push-Auslöser übersetzt",
  /kha\.klang/.test(kha) &&
    /kha\.haptik/.test(kha) &&
    /kha\.stufeAus/.test(kha) &&
    /spracheImBrowser/.test(kha) &&
    /data-klang-schalter/.test(kha) &&
    /data-haptik-stufe=\{stufe\}/.test(kha) &&
    /role="switch"/.test(kha) &&
    /role="radio"/.test(kha) &&
    /ton\.titel/.test(ton) &&
    /ton\.hinweis/.test(ton) &&
    /push\.frage/.test(push) &&
    /push\.erinnerung18/.test(push) &&
    /push\.trigger\./.test(push),
);
check(
  "Umschalter wirkt: auf Demo, Konto, Mehr und in Einstellungen, Änderung der Hinweis",
  /SpracheSchalter/.test(demo) &&
    /SpracheSchalter/.test(konto) &&
    /SpracheSchalter/.test(mehr) &&
    /SpracheSchalter/.test(schalter) &&
    /data-sprache-option=\{code\}/.test(schalter) &&
    /router\.refresh\(\)/.test(schalter) &&
    /"sprache\.hinweis": "Gilt für die ganze App\."/.test(texte) &&
    /"sprache\.hinweis": "Applies to the whole app\."/.test(texte) &&
    /"Gilt für Demo, Konto und diese Hinweise\."/.test(texte) === false,
);
check(
  "Keine Server-Importe in Client-Dateien (next/headers nur serverseitig)",
  [board, kha, ton, schalter].every((file) => !/next\/headers/.test(file) && !/^import .*from "next\/headers"/m.test(file)) &&
    /"use client"/.test(board) &&
    /"use client"/.test(kha) &&
    /"use client"/.test(ton) &&
    !/"use client"/.test(handy) &&
    !/"use client"/.test(einkauf),
);
check(
  "Keine Tracker, keine fremden Dienste, keine Emojis in den Bereichen",
  ![start, handy, desktop, einkauf, board, taskcard, setPage, kha, ton, push, texte].some(
    (text) => /https?:\/\/(?!localhost)/.test(text) || /gtag|analytics|plausible|matomo|fonts\.google/i.test(text),
  ) && !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(texte + start + einkauf + taskcard + setPage),
);

const result = spawnSync("npx", ["vitest", "run", "lib/i18n/sprache.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check(
  "Vitest Sprache (Parität, Platzhalter, Cookie, kurze Texte)",
  result.status === 0 && /Platzhalter/.test(test) && /Cookie/.test(test),
  treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot",
);

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW7 P2: alle Prüfungen bestanden.");
