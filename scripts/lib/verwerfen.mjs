/**
 * W25 P2/W27 P1: Abbruchkriterium fuer 12-Burner-Laeufe bei einer Fremdlastspitze.
 * Ein Lauf mit mindestens 12 eigenen Burnern wird verworfen, wenn
 *  - die 1-min-Fremdlast (loadavg minus eigene Burner) in mindestens zwei
 *    aufeinanderfolgenden 10-s-Proben oberhalb 14 liegt, oder
 *  - die Momentan-Fremdlast (laufbereite fremde Prozesse) in mindestens drei
 *    aufeinanderfolgenden Proben oberhalb 20 liegt.
 */
export const STANDARD_VERWERFEN = {
  eigeneMin: 12,
  fremdGrenze: 14,
  minAufeinanderfolgende: 2,
  momentanFremdGrenze: 20,
  minMomentanAufeinanderfolgende: 3,
};

function folgeAus(liste, wertFn, grenze, minimum) {
  let folge = 0;
  let maxFolge = 0;
  let stelle = null;
  for (const p of liste) {
    const wert = Number(wertFn(p)) || 0;
    if (wert > grenze) {
      folge += 1;
      if (folge > maxFolge) maxFolge = folge;
      if (stelle === null && folge >= minimum) {
        stelle = { tMs: Number(p?.tMs) || 0, wert };
      }
    } else {
      folge = 0;
    }
  }
  return { maxFolge, stelle, ausgeloest: maxFolge >= minimum };
}

export function bewerteVerwerfen(punkte, optionen = {}) {
  const o = { ...STANDARD_VERWERFEN, ...optionen };
  const liste = Array.isArray(punkte) ? punkte : [];
  const aktiv = liste.some((p) => Number(p?.last?.eigen) >= o.eigeneMin);
  const fremd = folgeAus(liste, (p) => p?.last?.fremd, o.fremdGrenze, o.minAufeinanderfolgende);
  const momentan = folgeAus(
    liste,
    (p) => p?.momentan?.fremd,
    o.momentanFremdGrenze,
    o.minMomentanAufeinanderfolgende,
  );
  const durch = [];
  if (aktiv && fremd.ausgeloest) durch.push("fremd");
  if (aktiv && momentan.ausgeloest) durch.push("momentan");
  const verworfen = Boolean(aktiv && durch.length > 0);
  const stelle = fremd.stelle
    ? { tMs: fremd.stelle.tMs, fremd: fremd.stelle.wert }
    : null;
  const stelleMomentan = momentan.stelle
    ? { tMs: momentan.stelle.tMs, fremd: momentan.stelle.wert }
    : null;
  const gruende = [];
  if (durch.includes("fremd")) {
    gruende.push(
      `Fremdlast ${stelle?.fremd} > ${o.fremdGrenze} in ${o.minAufeinanderfolgende} aufeinanderfolgenden Proben`,
    );
  }
  if (durch.includes("momentan")) {
    gruende.push(
      `Momentan-Fremdlast ${stelleMomentan?.fremd} > ${o.momentanFremdGrenze} in ${o.minMomentanAufeinanderfolgende} aufeinanderfolgenden Proben`,
    );
  }
  return {
    aktiv,
    eigeneMin: o.eigeneMin,
    grenzeFremd: o.fremdGrenze,
    minAufeinanderfolgende: o.minAufeinanderfolgende,
    grenzeMomentanFremd: o.momentanFremdGrenze,
    minMomentanAufeinanderfolgende: o.minMomentanAufeinanderfolgende,
    maxFolge: fremd.maxFolge,
    maxFolgeMomentan: momentan.maxFolge,
    verworfen,
    durch,
    stelle,
    stelleMomentan,
    grund: verworfen
      ? gruende.join("; ")
      : aktiv
        ? `keine Fremdlastspitze (> ${o.fremdGrenze} in ${o.minAufeinanderfolgende} Proben, Momentan > ${o.momentanFremdGrenze} in ${o.minMomentanAufeinanderfolgende} Proben)`
        : "kein 12-Burner-Lauf",
  };
}

/** W27 P2: Neu verworfen gegenueber der vorherigen Probe? */
export function neuVerworfen(vorher, nachher) {
  return Boolean(nachher?.verworfen && !vorher?.verworfen);
}
