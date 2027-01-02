/**
 * W25 P2: Abbruchkriterium fuer 12-Burner-Laeufe bei einer Fremdlastspitze.
 * Ein Lauf mit mindestens 12 eigenen Burnern wird verworfen, wenn die
 * Fremdlast (loadavg 1 min minus eigene Burner) in mindestens zwei
 * aufeinanderfolgenden 10-s-Proben oberhalb der Grenze liegt.
 */
export const STANDARD_VERWERFEN = { eigeneMin: 12, fremdGrenze: 14, minAufeinanderfolgende: 2 };

export function bewerteVerwerfen(punkte, optionen = {}) {
  const o = { ...STANDARD_VERWERFEN, ...optionen };
  const liste = Array.isArray(punkte) ? punkte : [];
  const aktiv = liste.some((p) => Number(p?.last?.eigen) >= o.eigeneMin);
  let folge = 0;
  let maxFolge = 0;
  let stelle = null;
  for (const p of liste) {
    const fremd = Number(p?.last?.fremd) || 0;
    if (fremd > o.fremdGrenze) {
      folge += 1;
      if (folge > maxFolge) maxFolge = folge;
      if (stelle === null && folge >= o.minAufeinanderfolgende) {
        stelle = { tMs: Number(p?.tMs) || 0, fremd };
      }
    } else {
      folge = 0;
    }
  }
  const verworfen = Boolean(aktiv && maxFolge >= o.minAufeinanderfolgende);
  return {
    aktiv,
    eigeneMin: o.eigeneMin,
    grenzeFremd: o.fremdGrenze,
    minAufeinanderfolgende: o.minAufeinanderfolgende,
    maxFolge,
    verworfen,
    stelle,
    grund: verworfen
      ? `Fremdlast ${stelle?.fremd} > ${o.fremdGrenze} in ${o.minAufeinanderfolgende} aufeinanderfolgenden Proben`
      : aktiv
        ? `keine Fremdlastspitze (> ${o.fremdGrenze} in ${o.minAufeinanderfolgende} Proben)`
        : "kein 12-Burner-Lauf",
  };
}
