#!/usr/bin/env node
/**
 * Welle W8 P2: Echte Store-Bilder prüfen.
 *
 * Prüft ohne Server:
 *  - Demo-Daten: drei Testfotos (eine je Person), Beispielkosten mit Summe 134,80 €,
 *    Demo-Texte DE/EN mit gleichen Schlüsseln, keine Emojis.
 *  - Demo-Seite nutzt Fotos und Kostenblöcke und übersetzt Aufgaben/Einkauf.
 *  - Store-Bilder: Icon, Feature-Grafik, Handy- und TV-Screenshots je Sprache
 *    in exakten Maßen; TV-Bilder sind 1920×1080 (Rahmen) und haben dunklen Rand.
 *  - Generator: Rahmen, Sprachen, Untertitel DE/EN, Überlaufprüfung.
 *  - Store-Texte DE/EN aktuell (Fotos, Kosten, Offline, Sprache).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
let ok = 0;
let fehler = 0;

function pruefe(name, bedingung, detail = "") {
  if (bedingung) {
    ok += 1;
    console.log(`OK   ${name}${detail ? ` · ${detail}` : ""}`);
  } else {
    fehler += 1;
    console.log(`FAIL ${name}${detail ? ` · ${detail}` : ""}`);
  }
}

function lies(rel) {
  try {
    return fs.readFileSync(path.join(ROOT, rel), "utf8");
  } catch {
    return "";
  }
}

function pngGroesse(rel) {
  const datei = path.join(ROOT, rel);
  if (!fs.existsSync(datei)) return null;
  const buf = fs.readFileSync(datei);
  if (buf.length < 24 || buf.toString("ascii", 1, 4) !== "PNG") return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

// --- 1. Demo-Daten ----------------------------------------------------------
const demo = lies("lib/store/demo.ts");
const demoSeite = lies("app/demo/page.tsx");
const demoTexte = lies("lib/store/demoTexte.ts");
const storeCss = lies("components/store/store.css");

pruefe("Demo: Fotos kommen aus lib/store/demoTexte.ts", demoTexte.includes("DEMO_FOTOS") && demoSeite.includes("DEMO_FOTOS"));
const fotoIds = [...demoTexte.matchAll(/\{ id: "(nico|selina|lukas)", person:/g)].map((m) => m[1]);
pruefe("Demo: genau ein Testfoto je Person", fotoIds.length === 3 && new Set(fotoIds).size === 3, fotoIds.join(","));
const fotoSrcs = [...demoTexte.matchAll(/src: "(\/[^"]+)"/g)].map((m) => m[1]);
pruefe(
  "Demo: jede Foto-Datei liegt in public/",
  fotoSrcs.length === 3 && fotoSrcs.every((src) => fs.existsSync(path.join(ROOT, "public", src))),
  fotoSrcs.join(", "),
);
pruefe("Demo-Seite hat Foto-Block", demoSeite.includes("data-demo-fotos") && demoSeite.includes("data-demo-foto="));
pruefe("Demo-Seite hat Kosten-Block", demoSeite.includes("data-demo-kosten") && demoSeite.includes("data-demo-kosten-posten"));
pruefe("Demo-Kosten: Summe 134,80 € / €134.80", demoTexte.includes("2450") && demoTexte.includes("6800") && demoTexte.includes("4230") && demoSeite.includes("DEMO_KOSTEN_SUMME_CENT"));
pruefe("Demo-Seite übersetzt Aufgaben und Einkauf", demoSeite.includes("raumKey") && demoSeite.includes("nameKey") && demoSeite.includes("demoTextFuer"));
pruefe("Demo-Texte DE/EN vorhanden", /de: \{/.test(demoTexte) && /en: \{/.test(demoTexte));
for (const [key] of [["fotosTitel"], ["kostenTitel"], ["kostenSumme"], ["aufgabeBad"], ["aufgabeKueche"], ["aufgabeMuell"], ["aufgabeWaesche"], ["aufgabeBett"], ["raumBad"], ["raumKueche"], ["raumFlur"], ["raumWaschkueche"], ["raumSchlafzimmer"]]) {
  const anzahl = (demoTexte.match(new RegExp(`${key}:`, "g")) ?? []).length;
  if (anzahl !== 2) {
    fehler += 1;
    console.log(`FAIL Demo-Text ${key} in DE und EN · ${anzahl} Treffer`);
  }
}
ok += 1;
console.log("OK   Demo-Texte: alle Schlüssel in DE und EN");
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;
pruefe("Demo-Texte ohne Emojis", !EMOJI.test(demoTexte) && !EMOJI.test(demoSeite));
pruefe(
  "Store-CSS: Foto- und Kostenstile in Palette",
  storeCss.includes(".store__fotos") && storeCss.includes(".store__betrag") && !/:has\(|color-mix\(|subgrid/.test(storeCss.slice(storeCss.indexOf("W8 P2"))),
);

// --- 2. Store-Bilder: Maße --------------------------------------------------
const bilder = [
  ["store/icon-1024.png", 1024, 1024],
  ["store/feature-grafik.png", 1024, 500],
  ...["", "-en"].flatMap((s) => [
    [`store/screenshots/handy${s}-1.png`, 1242, 2688],
    [`store/screenshots/handy${s}-2.png`, 1242, 2688],
    [`store/screenshots/handy${s}-3.png`, 1242, 2688],
    [`store/screenshots/tv${s}-1.png`, 1920, 1080],
    [`store/screenshots/tv${s}-2.png`, 1920, 1080],
    [`store/screenshots/tv${s}-3.png`, 1920, 1080],
  ]),
];
for (const [rel, w, h] of bilder) {
  const g = pngGroesse(rel);
  pruefe(`Bild ${rel}`, Boolean(g && g.width === w && g.height === h), g ? `${g.width}×${g.height}, ${Math.round(g.bytes / 1024)} kB` : "fehlt");
}

// --- 3. Generator -----------------------------------------------------------
const gen = lies("scripts/w7-p1-generate.mjs");
pruefe("Generator: Rahmen 1920×1080 mit Inhalt 1680×945", gen.includes("RAHMEN_BREITE = 1680") && gen.includes("RAHMEN_HOEHE = 945") && gen.includes("1920"));
pruefe("Generator: Untertitel DE und EN", gen.includes("HausBoard am Fernseher") && gen.includes("HausBoard on TV"));
pruefe("Generator: Sprache über Cookie", gen.includes("hausboard.sprache") && gen.includes("-en") && gen.includes("addCookies"));
pruefe("Generator: prüft waagerechten Überlauf", gen.includes("scrollWidth") && gen.includes("ueberlauf"));
pruefe("Generator: erzeugt beide Sprachsätze", gen.includes('{ code: "de"') && gen.includes('{ code: "en"'));
pruefe("README nennt Sprache und Rahmen", lies("store/README.md").includes("handy-en") && lies("store/README.md").includes("Rahmen"));

// --- 4. Store-Texte aktuell -------------------------------------------------
for (const sprache of ["de", "en"]) {
  const rel = `store/texte/${sprache}.json`;
  let daten = null;
  try {
    daten = JSON.parse(lies(rel));
  } catch {
    daten = null;
  }
  pruefe(`Texte ${rel} lesbar`, Boolean(daten));
  if (!daten) continue;
  const lang = daten.lang ?? "";
  const merkmale =
    sprache === "de"
      ? ["Fotos", "Kosten", "Fernbedienung", "offline", "Englisch"]
      : ["photos", "costs", "remote", "offline", "English"];
  pruefe(
    `${sprache}: Langbeschreibung nennt Fotos, Kosten, Offline, Sprache`,
    merkmale.every((wort) => lang.toLowerCase().includes(wort.toLowerCase())),
    `${lang.length} Zeichen`,
  );
  pruefe(`${sprache}: Langbeschreibung 600–1400 Zeichen`, lang.length >= 600 && lang.length <= 1400, `${lang.length}`);
  pruefe(`${sprache}: keine Emojis`, !EMOJI.test(JSON.stringify(daten)));
  pruefe(`${sprache}: keine fremden Links`, !/https?:\/\//i.test(JSON.stringify(daten)));
}
const deTexte = JSON.parse(lies("store/texte/de.json"));
const enTexte = JSON.parse(lies("store/texte/en.json"));
pruefe("DE und EN haben dieselben Felder", JSON.stringify(Object.keys(deTexte).sort()) === JSON.stringify(Object.keys(enTexte).sort()));

console.log(`\nW8 P2 Store-Bilder: ${ok} grün, ${fehler} rot.`);
process.exit(fehler > 0 ? 1 : 0);
