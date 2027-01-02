/**
 * W30 P2: Matrix-Auswertung fuer Harness 4/8/12 und Fremdlast 12/16/20/24.
 * Je Phase drei Proben im 10-s-Takt; geprueft wird 20/3 mit und ohne
 * Harness-Abzug. Die Schwelle ist bewusst streng groesser 20.
 */
function runde(w) {
  return Number((Number.isFinite(w) ? w : 0).toFixed(2));
}

export function werteMatrixAus(proben) {
  const phasen = new Map();
  for (const p of Array.isArray(proben) ? proben : []) {
    const key = `${p.harnessSoll}/${p.fremdSoll}`;
    if (!phasen.has(key)) phasen.set(key, { key, harnessSoll: p.harnessSoll, fremdSoll: p.fremdSoll, proben: [] });
    phasen.get(key).proben.push(p);
  }
  const phasenListe = [...phasen.values()].map((ph) => {
    const mit = ph.proben.map((p) => Number(p.momentanMit) || 0);
    const ohne = ph.proben.map((p) => Number(p.momentanOhne) || 0);
    const schwelle = 20;
    const mindest = 3;
    const folge = (arr) => {
      let f = 0;
      let max = 0;
      for (const w of arr) {
        if (w > schwelle) {
          f += 1;
          if (f > max) max = f;
        } else f = 0;
      }
      return max;
    };
    const maxMitFolge = folge(mit);
    const maxOhneFolge = folge(ohne);
    return {
      key: ph.key,
      harnessSoll: ph.harnessSoll,
      fremdSoll: ph.fremdSoll,
      proben: ph.proben.length,
      mitMax: mit.length ? Math.max(...mit) : 0,
      mitMittel: mit.length ? runde(mit.reduce((a, b) => a + b, 0) / mit.length) : 0,
      ohneMax: ohne.length ? Math.max(...ohne) : 0,
      ohneMittel: ohne.length ? runde(ohne.reduce((a, b) => a + b, 0) / ohne.length) : 0,
      ausgeloestMit: maxMitFolge >= mindest,
      ausgeloestOhne: maxOhneFolge >= mindest,
      maxFolgeMit: maxMitFolge,
      maxFolgeOhne: maxOhneFolge,
    };
  });
  const mitRuhe = phasenListe.filter((p) => !p.ausgeloestMit).map((p) => p.fremdSoll);
  const mitLast = phasenListe.filter((p) => p.ausgeloestMit).map((p) => p.fremdSoll);
  const ohneRuhe = phasenListe.filter((p) => !p.ausgeloestOhne).map((p) => p.fremdSoll);
  const ohneLast = phasenListe.filter((p) => p.ausgeloestOhne).map((p) => p.fremdSoll);
  return {
    phasen: phasenListe,
    zusammenfassung: {
      mitAbzug: {
        hoechsteFremdOhneAusloesung: mitRuhe.length ? Math.max(...mitRuhe) : null,
        kleinsteFremdMitAusloesung: mitLast.length ? Math.min(...mitLast) : null,
        ausloesungen: phasenListe.filter((p) => p.ausgeloestMit).length,
      },
      ohneAbzug: {
        hoechsteFremdOhneAusloesung: ohneRuhe.length ? Math.max(...ohneRuhe) : null,
        kleinsteFremdMitAusloesung: ohneLast.length ? Math.min(...ohneLast) : null,
        ausloesungen: phasenListe.filter((p) => p.ausgeloestOhne).length,
      },
      schwelle: 20,
      mindestfolge: 3,
      probeMs: 10000,
      mindestdauerS: 30,
    },
  };
}
