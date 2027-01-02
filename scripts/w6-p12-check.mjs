#!/usr/bin/env node
/**
 * Welle W6 – Paket P12: Store-Basics. Demo-Raum ohne Login und ohne DB,
 * Sprache DE/EN umschaltbar, Kontolöschung, Datenschutzerklärung verlinkt,
 * Beta-Hinweis, keine Tracker.
 * Aufruf: node scripts/w6-p12-check.mjs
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
const ohneKommentare = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

const demo = ohneKommentare(read("app/demo/page.tsx"));
const kontoPage = ohneKommentare(read("app/(shell)/konto/page.tsx"));
const aktion = ohneKommentare(read("lib/store/kontoActions.ts"));
const kontoLib = ohneKommentare(read("lib/store/konto.ts"));
const sprache = ohneKommentare(read("lib/i18n/sprache.ts"));
const texte = ohneKommentare(read("lib/i18n/texte.ts"));
const schalter = ohneKommentare(read("components/store/SpracheSchalter.tsx"));
const beta = ohneKommentare(read("components/store/BetaHinweis.tsx"));
const css = ohneKommentare(read("components/store/store.css"));
const mehr = ohneKommentare(read("app/(shell)/mehr/page.tsx"));
const buehne = ohneKommentare(read("components/buehne/Buehne.tsx"));
const einstellungen = ohneKommentare(read("app/(shell)/einstellungen/page.tsx"));
const datenschutz = ohneKommentare(read("app/datenschutz/page.tsx"));
const demoDaten = ohneKommentare(read("lib/store/demo.ts"));
const marke = ohneKommentare(read("components/i18n/SpracheMarke.tsx"));
const sprachHook = ohneKommentare(read("components/i18n/useSprache.ts"));
const warteMarke = read("scripts/lib/sprachmarke.mjs");
const w8P1 = read("scripts/w8-p1-check.mjs");

check("Demo-Raum existiert, öffentlich und ohne Datenbank", exists("app/demo/page.tsx") && /data-demo/.test(demo) && /demo\.titel/.test(demo) && !/prisma|@\/lib\/db|requireHousehold|requireFamily/.test(demo));
check("Demo: statische Beispieldaten, klar als Demo gekennzeichnet", /DEMO_AUFGABEN/.test(demoDaten) && /DEMO_EINKAUF/.test(demoDaten) && /DEMO_PERSONEN/.test(demoDaten) && /Demo/.test(demo) && /demo\.hinweis/.test(demo) && /data-demo-aufgaben/.test(demo) && /data-demo-einkauf/.test(demo) && /data-demo-ziel/.test(demo));
check("Demo: Anmelde-Link und Datenschutz-Link", /href="\/"/.test(demo) && /demo\.anmelden/.test(demo) && /href="\/datenschutz"/.test(demo));

check("Sprache: eigenes Cookie, Vorgabe Deutsch, zwei Sprachen", /SPRACHE_COOKIE = "hausboard\.sprache"/.test(sprache) && /wert === "en" \? "en" : "de"/.test(sprache) && /  de: \{/.test(texte) && /  en: \{/.test(texte) && /konto\.titel/.test(texte) && /Delete account/.test(texte));
check("Sprache: Schalter mit DE/EN, Cookie und ruhigem Refresh", /data-sprache-schalter/.test(schalter) && /data-sprache-option=\{code\}/.test(schalter) && /document\.cookie/.test(schalter) && /SPRACHE_COOKIE/.test(schalter) && /router\.refresh\(\)/.test(schalter) && /aria-pressed/.test(schalter));
check("Sprache: data-sprache-Warten nach der Hydration in SpracheMarke, useSprache und w8-p1", /dataset\.sprache/.test(ohneKommentare(read("lib/i18n/sprachmarke.ts"))) && /setzeSprachmarke/.test(marke) && /setzeSprachmarke/.test(sprachHook) && /warteAufSprachmarke/.test(w8P1) && /data-sprache/.test(warteMarke));
check("Sprache: auf Demo, Konto und Mehr benutzt", /SpracheSchalter/.test(demo) && /SpracheSchalter/.test(kontoPage) && /SpracheSchalter/.test(demo) && /leseSprache/.test(read("app/(shell)/konto/page.tsx")) && /leseSprache/.test(read("app/(shell)/mehr/page.tsx")));

check("Kontolöschung: Bestätigungswort LÖSCHEN, letzter Admin geschützt", /LOESCH_WORT = "LÖSCHEN"/.test(kontoLib) && /bestaetigungPasst/.test(aktion) && /darfKontoLoeschen\(person\.role, andereAdmins\)/.test(aktion) && /role: "ADMIN"/.test(aktion) && /id: \{ not: personId \}/.test(aktion));
check("Kontolöschung: entfernt Sitzungen, Push, Pausen, Passkeys, Code und Foto", /prisma\.session\.deleteMany\(\{ where: \{ personId \} \}\)/.test(aktion) && /prisma\.pushSubscription\.deleteMany/.test(aktion) && /prisma\.pushPref\.deleteMany/.test(aktion) && /prisma\.personPause\.deleteMany/.test(aktion) && /prisma\.passkey\.deleteMany/.test(aktion) && /name: daten\.name/.test(aktion) && /codeHash: daten\.codeHash/.test(aktion) && /photo: daten\.photo/.test(aktion) && /active: daten\.active/.test(aktion) && /destroySession\(\)/.test(aktion) && /redirect\("\/\?abgemeldet=1"\)/.test(aktion));
check("Kontolöschung: Seite nur für Haushalt, Formular mit Bestätigung", /requireHouseholdPage/.test(kontoPage) && /KontoLoeschenForm/.test(kontoPage) && /data-konto-form/.test(read("components/store/KontoLoeschenForm.tsx")) && /name="bestaetigung"/.test(read("components/store/KontoLoeschenForm.tsx")));
check("Kontolöschung: von Einstellungen aus erreichbar", /href="\/konto"/.test(einstellungen));

check("Datenschutzerklärung vorhanden und verlinkt", exists("app/datenschutz/page.tsx") && /data-datenschutz/.test(datenschutz) && /href="\/datenschutz"/.test(kontoPage) && /\/datenschutz/.test(mehr));

check("Beta-Hinweis ruhig, auf Demo, Konto und Mehr", /data-beta-hinweis/.test(beta) && /beta\.text/.test(beta) && /Beta – Funktionen können sich ändern\./.test(texte) && /BetaHinweis/.test(demo) && /BetaHinweis/.test(kontoPage) && /BetaHinweis/.test(mehr) && /fuss=/.test(mehr) && /fuss\?: ReactNode/.test(buehne));

check("Keine externen Tracker oder fremden Skripte auf den Store-Seiten", ![demo, kontoPage, schalter, beta, aktion, "components/store/KontoLoeschenForm.tsx"].some((t) => /https?:\/\/(?!localhost)/.test(t) || /gtag|analytics|plausible|matomo|facebook|googleapis|fonts\.google/i.test(t)));
check("Keine Emojis, Palette und Designregeln", !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(demo + kontoPage + texte + schalter) && /#0b0d10/.test(css) && /#c9a227/.test(css) && /#f2efe9/.test(css) && /#9aa3ad/.test(css) && !/#e8c34a/.test(css) && !/:has\(/.test(css) && !/color-mix\(/.test(css) && !/subgrid/.test(css) && /prefers-reduced-motion: reduce/.test(css));
check("Ziele ≥ 44 px, Schrift ≥ 16 px", /\.store__btn\s*\{[^}]*min-height:\s*44px/.test(css) && /\.store__seg-btn\s*\{[^}]*min-height:\s*44px/.test(css) && /\.store__input\s*\{[^}]*min-height:\s*44px/.test(css) && /font-size:\s*16px/.test(css) && !/font-size:\s*1[0-5]px/.test(css));

const result = spawnSync("npx", ["vitest", "run", "lib/i18n/sprache.test.ts", "lib/store/konto.test.ts"], {
  cwd: ROOT,
  encoding: "utf8",
  env: { ...process.env, CI: "1" },
});
const ausgabe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(/\u001b\[[0-9;]*m/g, "");
const treffer = ausgabe.match(/Tests\s+(\d+) passed/);
check("Vitest Sprache und Konto grün", result.status === 0, treffer ? `${treffer[1]} Tests bestanden` : "Vitest rot");

console.log(lines.join("\n"));
if (failures.length > 0) {
  console.error(`\n${failures.length} FEHLER:`);
  for (const failure of failures) console.error(`  - ${failure}`);
  if (result.status !== 0) console.error(ausgabe.split("\n").slice(-20).join("\n"));
  process.exit(1);
}
console.log("\nW6 P12: alle Prüfungen bestanden.");
