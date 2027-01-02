#!/usr/bin/env node
/**
 * W17 P5: Abgleichlauf für die Messkarte.
 *
 * Prüft docs/pwa-geraetemessungen.json gegen docs/pwa-geraeteprotokoll.md:
 *  - JSON-Struktur, erlaubte Ergebnisse (B/NB/NZ), Datums- und Gerätefelder
 *  - Abweichungsregeln (NB braucht Text, B/NZ leer; Abgleich ja/nein)
 *  - jede Zeile G1–G10 je Gerät (iPhone/Android) in JSON und Protokoll
 *  - Zahl und Inhalt müssen übereinstimmen (Datum, Gerät, Version, Ergebnis)
 *  - Ausgabe listet die offenen Werte G1–G10 klar auf.
 *
 * Es wird nichts eingetragen und keine Datei verändert. Exit 0, wenn JSON und
 * Protokoll konsistent sind; Exit 1 bei Struktur- oder Abweichungsfehlern.
 *
 * Aufruf: npm run messkarte:pruefen
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const JSON_DATEI = path.join(ROOT, "docs", "pwa-geraetemessungen.json");
const PROTOKOLL_DATEI = path.join(ROOT, "docs", "pwa-geraeteprotokoll.md");
const ZEILEN = ["G1", "G2", "G3", "G4", "G5", "G6", "G7", "G8", "G9", "G10"];
const GERAETE = ["iPhone", "Android"];
const ERLAUBT = ["B", "NB", "NZ"];
const DATUM_RE = /^\d{4}-\d{2}-\d{2}$/;

const fehler = [];
const hinweise = [];

function liesJson() {
  if (!fs.existsSync(JSON_DATEI)) {
    fehler.push("docs/pwa-geraetemessungen.json fehlt.");
    return null;
  }
  try {
    return JSON.parse(fs.readFileSync(JSON_DATEI, "utf8").replace(/^\uFEFF/, ""));
  } catch (error) {
    fehler.push(`docs/pwa-geraetemessungen.json ist kein gültiges JSON: ${String(error?.message ?? error)}`);
    return null;
  }
}

function liesProtokoll() {
  if (!fs.existsSync(PROTOKOLL_DATEI)) {
    fehler.push("docs/pwa-geraeteprotokoll.md fehlt.");
    return "";
  }
  return fs.readFileSync(PROTOKOLL_DATEI, "utf8");
}

function geraeteArt(text) {
  const s = String(text ?? "");
  if (/iphone|ipad|\bios\b/i.test(s)) return "iPhone";
  if (/android|pixel|galaxy|samsung|oneplus|xiaomi/i.test(s)) return "Android";
  return "";
}

function normalisiereEintrag(eintrag, quelle) {
  if (!eintrag || typeof eintrag !== "object" || Array.isArray(eintrag)) {
    fehler.push(`${quelle}: Eintrag ist kein Objekt.`);
    return null;
  }
  const datum = String(eintrag.datum ?? "").trim();
  const geraet = String(eintrag.geraet ?? "").trim();
  const version = String(eintrag.version ?? "").trim();
  const ergebnis = String(eintrag.ergebnis ?? "").trim().toUpperCase();
  const abweichung = String(eintrag.abweichung ?? "").trim();
  const problems = [];
  if (!DATUM_RE.test(datum)) problems.push(`datum „${datum}“ ist nicht JJJJ-MM-TT`);
  const art = geraeteArt(geraet);
  if (!art) problems.push(`geraet „${geraet}“ enthält weder iPhone/iPad/iOS noch Android`);
  if (!version) problems.push("version fehlt");
  if (!ERLAUBT.includes(ergebnis)) problems.push(`ergebnis „${ergebnis}“ ist nicht B, NB oder NZ`);
  if (ergebnis === "NB" && !abweichung) problems.push("ergebnis NB braucht einen Abweichungstext");
  if ((ergebnis === "B" || ergebnis === "NZ") && abweichung) {
    problems.push(`ergebnis ${ergebnis} muss eine leere abweichung haben`);
  }
  for (const p of problems) fehler.push(`${quelle}: ${p}.`);
  return { datum, geraet, art, version, ergebnis, abweichung };
}

function jsonEintraege(messungen) {
  const liste = [];
  if (!messungen || typeof messungen !== "object" || Array.isArray(messungen)) return liste;
  for (const [zeile, roh] of Object.entries(messungen)) {
    if (!ZEILEN.includes(zeile)) {
      fehler.push(`messungen.${zeile}: unbekannter Schlüssel (erlaubt: G1–G10).`);
      continue;
    }
    const eintraege = Array.isArray(roh) ? roh : roh ? [roh] : [];
    if (eintraege.length === 0) {
      fehler.push(`messungen.${zeile}: leerer Eintrag; nicht geprüfte Zeilen ganz weglassen.`);
      continue;
    }
    eintraege.forEach((rohEintrag, i) => {
      const e = normalisiereEintrag(rohEintrag, `messungen.${zeile}[${i}]`);
      if (e) liste.push({ zeile, ...e });
    });
  }
  return liste;
}

/** Liest die Ergebnistabellen je Gerät aus dem Protokoll. */
function protokollZeilen(text) {
  const ergebnis = { iPhone: {}, Android: {} };
  const zeilen = text.split(/\r?\n/);
  let aktuell = "";
  for (const zeile of zeilen) {
    const heading = /^##\s+Ergebnis je Zeile\s+[–-]\s+(iPhone|Android)\b/i.exec(zeile.trim());
    if (heading) {
      aktuell = heading[1] === "Android" ? "Android" : "iPhone";
      continue;
    }
    if (/^##\s+/.test(zeile.trim()) && !heading) {
      aktuell = "";
      continue;
    }
    if (!aktuell) continue;
    const zellen = zeile.split("|").map((c) => c.trim());
    if (zellen.length < 8) continue;
    const g = /^(G\d{1,2})$/.exec(zellen[1]);
    if (!g || !ZEILEN.includes(g[1])) continue;
    const [, zeileId, , datum, geraet, version, ergebnisWert, abweichung] = zellen;
    const offen = (v) => !v || /^—\s*\(offen\)$/i.test(v);
    const ergebnisText = String(ergebnisWert ?? "").trim().toUpperCase();
    ergebnis[aktuell][zeileId] = {
      datum: offen(datum) ? "" : datum,
      geraet: offen(geraet) ? "" : geraet,
      version: offen(version) ? "" : version,
      ergebnis: ERLAUBT.includes(ergebnisText) ? ergebnisText : "",
      abweichung: offen(abweichung) ? "" : abweichung,
    };
  }
  return ergebnis;
}

function abgleichPruefen(datei, eintraege) {
  const abgleich = datei && typeof datei.abgleich === "object" && datei.abgleich ? datei.abgleich : {};
  const abweichend = String(abgleich.abweichend ?? "").trim().toLowerCase();
  const zeile = String(abgleich.zeile ?? "").trim().toUpperCase();
  const skriptDatum = String(abgleich.skriptDatum ?? "").trim();
  if (!abweichend && !zeile && !skriptDatum) return { abweichend: "", zeile: "", skriptDatum: "" };
  if (!["ja", "nein"].includes(abweichend)) {
    fehler.push(`abgleich.abweichend muss „ja“ oder „nein“ sein (jetzt „${abgleich.abweichend ?? ""}“).`);
  }
  if (!DATUM_RE.test(skriptDatum)) {
    fehler.push(`abgleich.skriptDatum fehlt oder ist nicht JJJJ-MM-TT (jetzt „${skriptDatum}“).`);
  }
  if (abweichend === "ja" && !ZEILEN.includes(zeile)) {
    fehler.push(`abgleich.zeile muss bei „ja“ eine Zeile G1–G10 sein (jetzt „${zeile}“).`);
  }
  if (abweichend === "nein" && zeile) {
    fehler.push("abgleich.zeile muss bei „nein“ leer sein.");
  }
  const abweichungen = eintraege.filter((e) => e.ergebnis === "NB" || e.abweichung);
  if (abweichend === "ja" && abweichungen.length === 0) {
    fehler.push("abgleich.abweichend ist „ja“, aber kein Eintrag in messungen meldet NB oder eine Abweichung.");
  }
  if (abweichend === "ja" && zeile && abweichungen.length > 0 && !abweichungen.some((e) => e.zeile === zeile)) {
    fehler.push(`abgleich.zeile nennt ${zeile}, aber die Abweichung steht in ${[...new Set(abweichungen.map((e) => e.zeile))].join(", ")}.`);
  }
  if (abweichend === "nein" && abweichungen.length > 0) {
    fehler.push(
      `abgleich.abweichend ist „nein“, aber Einträge melden Abweichung: ${abweichungen.map((e) => `${e.zeile} (${e.geraet || "?"})`).join(", ")}.`,
    );
  }
  return { abweichend, zeile, skriptDatum };
}

const datei = liesJson();
const protokollText = liesProtokoll();
const protokoll = protokollZeilen(protokollText);
const messungen = datei && typeof datei.messungen === "object" && datei.messungen ? datei.messungen : {};
if (datei && (!datei.messungen || typeof datei.messungen !== "object" || Array.isArray(datei.messungen))) {
  fehler.push("docs/pwa-geraetemessungen.json: messungen muss ein Objekt sein.");
}
const eintraege = jsonEintraege(messungen);
const abgleich = abgleichPruefen(datei, eintraege);

// Protokolltabellen müssen jede Zeile G1–G10 je Gerät enthalten.
for (const art of GERAETE) {
  const vorhanden = Object.keys(protokoll[art] ?? {});
  const fehlend = ZEILEN.filter((z) => !vorhanden.includes(z));
  if (fehlend.length > 0) {
    fehler.push(`Protokolltabelle ${art}: Zeilen fehlen: ${fehlend.join(", ")}.`);
  }
}

// JSON und Protokoll Zeile für Zeile vergleichen.
const offen = { iPhone: [], Android: [] };
for (const art of GERAETE) {
  for (const zeileId of ZEILEN) {
    const p = protokoll[art]?.[zeileId] ?? { datum: "", geraet: "", version: "", ergebnis: "", abweichung: "" };
    const j = eintraege.filter((e) => e.zeile === zeileId && e.art === art);
    const pGefuellt = Boolean(p.ergebnis || p.datum || p.geraet || p.version || p.abweichung);
    if (!pGefuellt && j.length === 0) {
      offen[art].push(zeileId);
      continue;
    }
    if (pGefuellt && j.length === 0) {
      fehler.push(`${art} ${zeileId}: im Protokoll eingetragen (${p.ergebnis || "ohne Ergebnis"}), aber nicht in docs/pwa-geraetemessungen.json.`);
      continue;
    }
    if (!pGefuellt && j.length > 0) {
      fehler.push(`${art} ${zeileId}: in docs/pwa-geraetemessungen.json eingetragen, aber im Protokoll noch „— (offen)“.`);
      continue;
    }
    const passt = j.some(
      (e) =>
        e.datum === p.datum &&
        e.version === p.version &&
        e.ergebnis === p.ergebnis &&
        (p.geraet === "" || e.geraet === p.geraet || e.geraet.includes(p.geraet) || p.geraet.includes(e.geraet)) &&
        e.abweichung === p.abweichung,
    );
    if (!passt) {
      fehler.push(
        `${art} ${zeileId}: JSON und Protokoll weichen ab (Protokoll: ${p.datum}/${p.geraet}/${p.version}/${p.ergebnis}/${p.abweichung || "—"}; JSON: ${j
          .map((e) => `${e.datum}/${e.geraet}/${e.version}/${e.ergebnis}/${e.abweichung || "—"}`)
          .join(" | ")}).`,
      );
    }
  }
}

// Kopf- und Ergebniswerte im Protokoll auf offene Pflichtfelder hinweisen.
for (const art of GERAETE) {
  for (const zeileId of ZEILEN) {
    const p = protokoll[art]?.[zeileId];
    if (!p || !p.ergebnis) continue;
    if (!DATUM_RE.test(p.datum) || !p.version || geraeteArt(p.geraet) !== art) {
      fehler.push(`${art} ${zeileId}: Protokollzeile ist unvollständig (Datum, Gerät mit „${art}“ und Version müssen gefüllt sein).`);
    }
  }
}

const gesamtEingetragen = eintraege.length;
const offenGesamt = GERAETE.reduce((summe, art) => summe + offen[art].length, 0);

console.log("Messkarte-Abgleich");
console.log("  JSON:       docs/pwa-geraetemessungen.json");
console.log("  Protokoll:  docs/pwa-geraeteprotokoll.md");
console.log("");
console.log(`Eingetragen: ${gesamtEingetragen} Eintrag/Einträge in der JSON, ${GERAETE.reduce((s, a) => s + ZEILEN.filter((z) => Object.values(protokoll[a] ?? {}).length && protokoll[a][z]?.ergebnis).length, 0)} gefüllte Zeile(n) im Protokoll.`);
console.log("");
console.log("Offene Werte G1–G10 (am echten Gerät messen, nichts schätzen):");
for (const art of GERAETE) {
  const liste = offen[art];
  const text = liste.length === 0 ? "keine offenen Werte" : liste.join(", ");
  console.log(`  ${art.padEnd(7)}: ${text}  (${liste.length} von ${ZEILEN.length} offen)`);
}
console.log("");
if (gesamtEingetragen === 0 && offenGesamt === ZEILEN.length * GERAETE.length) {
  console.log("Hinweis: Noch keine Geräte-Messung eingetragen. Die Messkarte bleibt vollständig offen; das ist gültig, solange nichts als „am Gerät getestet“ gilt.");
}
if (fehler.length > 0) {
  console.error(`Fehler (${fehler.length}):`);
  for (const f of fehler) console.error(`  - ${f}`);
  process.exit(1);
}
for (const h of hinweise) console.log(`Hinweis: ${h}`);
console.log("Ergebnis: JSON und Protokoll sind konsistent.");
if (abgleich.abweichend) {
  console.log(`Abgleich: abweichend=${abgleich.abweichend}, zeile=${abgleich.zeile || "—"}, skriptDatum=${abgleich.skriptDatum}`);
} else {
  console.log("Abgleich: noch nicht eingetragen (abweichend/zeile/skriptDatum leer).");
}
