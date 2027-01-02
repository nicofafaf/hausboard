/**
 * W19 P5: Schwellen und Prüfregeln für screenshots/wellen/startzeiten.json.
 *
 * Geprüft wird, ob das Startgewicht mittelMsNormiert zu den Rohmessungen passt:
 * normiertMs muss letzterMs / last entsprechen (Rundung ±2 ms), und
 * mittelMsNormiert muss im Verhältnis 0,5 bis 2,0 zu mittelMs / last liegen
 * (gleitender Mittelwert über mehrere Läufe mit wechselnder Last).
 */
export const STARTZEITEN_SCHWELLEN = {
  lastMin: 0.1,
  lastMax: 100,
  normiertAbweichungMaxMs: 2,
  mittelVerhaeltnisMin: 0.5,
  mittelVerhaeltnisMax: 2.0,
  laeufeMin: 1,
  eintraegeMin: 1,
  pflichtfelder: [
    "mittelMs",
    "mittelMsNormiert",
    "letzterMs",
    "normiertMs",
    "last",
    "lastVorher",
    "lastNachher",
    "laeufe",
    "lastEigen",
    "lastFremd",
    "lastArt",
  ],
};

export function pruefeStartzeiten(daten, schwellen = STARTZEITEN_SCHWELLEN) {
  const fehler = [];
  const eintraege = daten?.eintraege;
  if (!eintraege || typeof eintraege !== "object") {
    return { ok: false, fehler: ["eintraege fehlt oder ist kein Objekt"], statistik: { anzahl: 0 } };
  }
  const namen = Object.keys(eintraege);
  if (namen.length < schwellen.eintraegeMin) fehler.push(`Zu wenige Einträge: ${namen.length} (min ${schwellen.eintraegeMin})`);
  let maxNormAbweichung = 0;
  let minVerhaeltnis = Infinity;
  let maxVerhaeltnis = 0;
  for (const name of namen) {
    const v = eintraege[name];
    if (!v || typeof v !== "object") {
      fehler.push(`${name}: Eintrag kein Objekt`);
      continue;
    }
    for (const feld of schwellen.pflichtfelder) {
      if (feld === "lastArt") {
        if (!["eigen", "fremd", "gemischt", "lastarm"].includes(String(v[feld]))) fehler.push(`${name}: Pflichtfeld lastArt fehlt oder ist ungueltig`);
      } else if (!Number.isFinite(Number(v[feld])) || v[feld] === null || v[feld] === "") {
        fehler.push(`${name}: Pflichtfeld ${feld} fehlt oder ist keine Zahl`);
      }
    }
    const mittelMs = Number(v.mittelMs);
    const mittelNorm = Number(v.mittelMsNormiert);
    const letzterMs = Number(v.letzterMs);
    const normiertMs = Number(v.normiertMs);
    const last = Number(v.last);
    if (!(mittelMs > 0) || !(mittelNorm > 0) || !(letzterMs > 0) || !(normiertMs > 0)) {
      fehler.push(`${name}: Laufzeiten müssen positiv sein`);
      continue;
    }
    if (!(last >= schwellen.lastMin && last <= schwellen.lastMax)) {
      fehler.push(`${name}: last ${last} außerhalb ${schwellen.lastMin}–${schwellen.lastMax}`);
      continue;
    }
    const erwartetNorm = letzterMs / last;
    const normAbw = Math.abs(normiertMs - erwartetNorm);
    maxNormAbweichung = Math.max(maxNormAbweichung, normAbw);
    if (normAbw > schwellen.normiertAbweichungMaxMs) {
      fehler.push(`${name}: normiertMs ${normiertMs} ≠ letzterMs/last ${erwartetNorm.toFixed(1)} (Abweichung ${normAbw.toFixed(1)} ms)`);
    }
    const erwartetMittel = mittelMs / last;
    const verhaeltnis = mittelNorm / erwartetMittel;
    minVerhaeltnis = Math.min(minVerhaeltnis, verhaeltnis);
    maxVerhaeltnis = Math.max(maxVerhaeltnis, verhaeltnis);
    if (verhaeltnis < schwellen.mittelVerhaeltnisMin || verhaeltnis > schwellen.mittelVerhaeltnisMax) {
      fehler.push(
        `${name}: mittelMsNormiert ${mittelNorm} / (mittelMs/last ${erwartetMittel.toFixed(1)}) = ${verhaeltnis.toFixed(2)} außerhalb ${schwellen.mittelVerhaeltnisMin}–${schwellen.mittelVerhaeltnisMax}`,
      );
    }
    if (Number(v.laeufe) < schwellen.laeufeMin) fehler.push(`${name}: laeufe ${v.laeufe} < ${schwellen.laeufeMin}`);
  }
  return {
    ok: fehler.length === 0,
    fehler,
    statistik: {
      anzahl: namen.length,
      maxNormAbweichungMs: Number(maxNormAbweichung.toFixed(2)),
      minVerhaeltnis: Number.isFinite(minVerhaeltnis) ? Number(minVerhaeltnis.toFixed(3)) : null,
      maxVerhaeltnis: Number(maxVerhaeltnis.toFixed(3)),
      schwellen,
    },
  };
}
