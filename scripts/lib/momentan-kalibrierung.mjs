/**
 * W29 P2: Wertet eine laengere Lastreihe aus und vergleicht drei Kriterien:
 *  - 1-min-Fremdlast > 14 in 2 aufeinanderfolgenden Proben,
 *  - Momentan-Fremdlast > 20 in 3 Proben mit Harness-Abzug,
 *  - Momentan-Fremdlast > 20 in 3 Proben ohne Harness-Abzug.
 */
function runde(wert) {
  return Number((Number.isFinite(wert) ? wert : 0).toFixed(2));
}

function mittel(liste) {
  return liste.length ? runde(liste.reduce((a, b) => a + b, 0) / liste.length) : 0;
}

function folgeAus(liste, feld, grenze, minimum) {
  let folge = 0;
  let maxFolge = 0;
  let stelle = null;
  for (let i = 0; i < liste.length; i += 1) {
    const wert = Number(liste[i]?.[feld]) || 0;
    if (wert > grenze) {
      folge += 1;
      if (folge > maxFolge) maxFolge = folge;
      if (stelle === null && folge >= minimum) {
        stelle = { index: i, tMs: Number(liste[i]?.tMs) || 0, wert };
      }
    } else {
      folge = 0;
    }
  }
  return { ausgeloest: maxFolge >= minimum, maxFolge, stelle };
}

export function analysiereKalibrierung(proben) {
  const liste = Array.isArray(proben) ? proben : [];
  const lastFremd = liste.map((p) => Number(p?.lastFremd) || 0);
  const momentanMit = liste.map((p) => Number(p?.momentanMit) || 0);
  const momentanOhne = liste.map((p) => Number(p?.momentanOhne) || 0);
  const harness = liste.map((p) => Number(p?.harness) || 0);
  return {
    proben: liste.length,
    lastFremdMax: lastFremd.length ? Math.max(...lastFremd) : 0,
    lastFremdMittel: mittel(lastFremd),
    momentanMitMax: momentanMit.length ? Math.max(...momentanMit) : 0,
    momentanMitMittel: mittel(momentanMit),
    momentanOhneMax: momentanOhne.length ? Math.max(...momentanOhne) : 0,
    momentanOhneMittel: mittel(momentanOhne),
    harnessMax: harness.length ? Math.max(...harness) : 0,
    harnessMittel: mittel(harness),
    kriterien: {
      fremd14_2: folgeAus(liste, "lastFremd", 14, 2),
      momentan20_3MitAbzug: folgeAus(liste, "momentanMit", 20, 3),
      momentan20_3OhneAbzug: folgeAus(liste, "momentanOhne", 20, 3),
    },
  };
}
