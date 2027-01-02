#!/usr/bin/env node
/**
 * W19 P5: Prüft screenshots/wellen/startzeiten.json gegen feste Schwellen.
 * Aufruf: npm run startzeiten:pruefen
 */
import fs from "node:fs";
import path from "node:path";
import { STARTZEITEN_SCHWELLEN, pruefeStartzeiten } from "./lib/startzeiten-regeln.mjs";

const datei = path.join(process.cwd(), "screenshots", "wellen", "startzeiten.json");
let daten;
try {
  daten = JSON.parse(fs.readFileSync(datei, "utf8"));
} catch (error) {
  console.error(`startzeiten.json nicht lesbar: ${String(error?.message ?? error)}`);
  process.exit(1);
}
const ergebnis = pruefeStartzeiten(daten);
const s = ergebnis.statistik;
console.log(`Startzeiten: ${s.anzahl} Einträge, max. Abweichung normiertMs ${s.maxNormAbweichungMs} ms (max ${STARTZEITEN_SCHWELLEN.normiertAbweichungMaxMs}), Verhältnis mittelMsNormiert zu mittelMs/last ${s.minVerhaeltnis}–${s.maxVerhaeltnis} (erlaubt ${STARTZEITEN_SCHWELLEN.mittelVerhaeltnisMin}–${STARTZEITEN_SCHWELLEN.mittelVerhaeltnisMax}), last ${STARTZEITEN_SCHWELLEN.lastMin}–${STARTZEITEN_SCHWELLEN.lastMax}, laeufe min ${STARTZEITEN_SCHWELLEN.laeufeMin}.`);
for (const f of ergebnis.fehler.slice(0, 12)) console.error(`FEHLER: ${f}`);
if (ergebnis.fehler.length > 12) console.error(`… ${ergebnis.fehler.length - 12} weitere Fehler`);
console.log(ergebnis.ok ? "Startzeiten: grün." : `Startzeiten: rot (${ergebnis.fehler.length} Fehler).`);
process.exit(ergebnis.ok ? 0 : 1);
