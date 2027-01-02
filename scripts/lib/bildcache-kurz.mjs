import fs from "node:fs";
import path from "node:path";
/**
 * W32 P5 / W34 P5: Kurze Bildcache-Rotprobe.
 * Zwei betroffene Bildpunkte werden im echten Browser aufgenommen. Jeder
 * Punkt erzeugt zuerst eine echte Kopie (Trefferquote > 0), danach wird mit
 * absichtlich vertauschtem Schluessel ein Trefferfehler nachgewiesen:
 *  - /test-dialoge?test_dialog=fehler (Handy DE, geteilter Blickpunkt
 *    fehlerzustande-handy-de aus w7-p5/w8-p4)
 *  - / (Handy EN, Startseite handy-en-start aus w8-p1)
 * Jeder Punkt wird erst normal in den Bildcache gespeichert und danach mit
 * absichtlich vertauschtem Schluessel (HAUSBOARD_BILD_CACHE_FEHLER=1) geprueft.
 * Der rote Beleg muss in unter 20 s reproduzierbar sein.
 */
export const BILDCACHE_KURZ_MAX_S = 20;

export const BILDCACHE_KURZ_FAELLE = [
  {
    id: "fehlerzustande-handy-de",
    route: "/test-dialoge?test_dialog=fehler",
    viewport: { width: 390, height: 844 },
    sprache: "de",
    blickpunkt: "fehlerzustande-handy-de",
    bereit: '[data-test-dialoge][data-test-dialog="fehler"]',
    warteMs: 250,
  },
  {
    id: "handy-en-start",
    route: "/",
    viewport: { width: 390, height: 844 },
    sprache: "en",
    blickpunkt: "handy-en-start",
    bereit: null,
    warteMs: 400,
  },
];

export function urteilBildcacheKurz(ergebnis) {
  const gruende = [];
  const dauerS = Number(ergebnis?.dauerS);
  const trefferfehler = Number(ergebnis?.trefferfehler) || 0;
  const kopien = Number(ergebnis?.kopien) || 0;
  const trefferquote = Number.isFinite(Number(ergebnis?.trefferquote))
    ? Number(ergebnis.trefferquote)
    : (Number(ergebnis?.shots) > 0 ? Number((kopien / Number(ergebnis.shots)).toFixed(3)) : 0);
  const faelle = Array.isArray(ergebnis?.faelle) ? ergebnis.faelle : [];
  if (!(dauerS < BILDCACHE_KURZ_MAX_S)) gruende.push(`Dauer ${Number.isFinite(dauerS) ? dauerS.toFixed(2) : "?"} s nicht unter ${BILDCACHE_KURZ_MAX_S} s`);
  if (faelle.length !== BILDCACHE_KURZ_FAELLE.length) gruende.push(`nur ${faelle.length}/${BILDCACHE_KURZ_FAELLE.length} Bildpunkte gelaufen`);
  const fallId = (f) => (typeof f === "string" ? f : (f?.id ?? f?.fall));
  for (const fall of BILDCACHE_KURZ_FAELLE) {
    const gelaufen = faelle.find((f) => fallId(f) === fall.id);
    if (!gelaufen) gruende.push(`Bildpunkt fehlt: ${fall.id}`);
    else if (typeof gelaufen === "object" && !(Number(gelaufen.shots) >= 3)) gruende.push(`Bildpunkt ${fall.id}: ${gelaufen.shots ?? 0} statt mindestens 3 Aufnahmen`);
  }
  if (trefferfehler < BILDCACHE_KURZ_FAELLE.length) gruende.push(`nur ${trefferfehler} Trefferfehler statt mindestens ${BILDCACHE_KURZ_FAELLE.length}`);
  if (kopien < 1) gruende.push(`keine echte Kopie (${kopien} Kopien, Trefferquote ${trefferquote})`);
  if (!(trefferquote > 0)) gruende.push(`Trefferquote ${trefferquote} nicht groesser als 0`);
  if (ergebnis?.fehler) gruende.push(String(ergebnis.fehler).slice(0, 180));
  return {
    ok: gruende.length === 0,
    gruende,
    dauerS: Number.isFinite(dauerS) ? dauerS : null,
    unter20s: Number.isFinite(dauerS) && dauerS < BILDCACHE_KURZ_MAX_S,
    trefferfehler,
    kopien,
    trefferquote,
    faelle: faelle.map(fallId).filter(Boolean),
  };
}

/**
 * W33 P5: Dauerhaftes Protokoll der kurzen Bildcache-Rotprobe. Je Lauf werden
 * Laufzeit, Last, eigene Burner vorher/nachher und je Bildpunkt Trefferquote,
 * Kopien und Trefferfehler gespeichert.
 */
export function bildcacheProtokollEintrag(ergebnis) {
  const m = ergebnis?.metrik ?? {};
  const punkte = (Array.isArray(ergebnis?.faelle) ? ergebnis.faelle : []).map((f) => ({
    id: f.fall ?? f.id ?? "?",
    route: f.route ?? "",
    blickpunkt: f.blickpunkt ?? "",
    shots: Number(f.shots) || 0,
    kopien: Number(f.kopien) || 0,
    trefferfehler: Number(f.trefferfehler) || 0,
    trefferquote: Number(f.trefferquote) || 0,
  }));
  const screenshots = Number(m.screenshots) || 0;
  const kopien = Number(m.kopien) || 0;
  return {
    zeit: ergebnis?.zeit ?? new Date().toISOString(),
    ok: Boolean(ergebnis?.ok),
    dauerS: Number.isFinite(Number(ergebnis?.dauerS)) ? Number(ergebnis.dauerS) : null,
    unter20s: Boolean(ergebnis?.unter20s),
    last: ergebnis?.last ?? null,
    metrik: {
      screenshots,
      kopien,
      trefferfehler: Number(m.trefferfehler) || 0,
      kontexte: Number(m.kontexte) || 0,
    },
    trefferquote: screenshots > 0 ? Number((kopien / screenshots).toFixed(3)) : 0,
    punkte,
  };
}

/** W34 P5: Auswertung ueber die letzten Laeufe (Standard: 10). */
export function bildcacheProtokollAuswertung(daten, maxLaeufe = 10) {
  const alle = Array.isArray(daten?.laeufe) ? daten.laeufe : [];
  const letzte = alle.slice(-Math.max(1, Number(maxLaeufe) || 10));
  const quoten = letzte.map((e) => Number(e?.trefferquote)).filter(Number.isFinite);
  const kopienSumme = letzte.reduce((s, e) => s + (Number(e?.metrik?.kopien) || 0), 0);
  const trefferfehlerSumme = letzte.reduce((s, e) => s + (Number(e?.metrik?.trefferfehler) || 0), 0);
  const summeQuote = quoten.reduce((s, q) => s + q, 0);
  return {
    anzahl: letzte.length,
    davonOk: letzte.filter((e) => e?.ok).length,
    letzteTrefferquote: quoten.length > 0 ? quoten[quoten.length - 1] : null,
    mittlereTrefferquote: quoten.length > 0 ? Number((summeQuote / quoten.length).toFixed(3)) : null,
    besteTrefferquote: quoten.length > 0 ? Math.max(...quoten) : null,
    kopienSumme,
    trefferfehlerSumme,
  };
}

export function schreibeBildcacheProtokoll(datei, lauf, maxLaeufe = 50) {
  let laeufe = [];
  try {
    const alt = JSON.parse(fs.readFileSync(datei, "utf8"));
    if (Array.isArray(alt?.laeufe)) laeufe = alt.laeufe;
  } catch {
    laeufe = [];
  }
  laeufe.push(lauf);
  if (laeufe.length > maxLaeufe) laeufe = laeufe.slice(-maxLaeufe);
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  const tmp = `${datei}.tmp-${process.pid}`;
  const auswertung = bildcacheProtokollAuswertung({ laeufe }, 10);
  fs.writeFileSync(
    tmp,
    JSON.stringify(
      {
        hinweis:
          "W34 P5: dauerhaftes Protokoll der kurzen Bildcache-Rotprobe im Standard-Wellenlauf; Trefferquote = Kopien / Aufnahmen je Bildpunkt, dazu Auswertung der letzten 10 Laeufe, Trefferfehler, Laufzeit, Last und eigene Burner vorher/nachher.",
        auswertung,
        laeufe,
      },
      null,
      2,
    ),
  );
  fs.renameSync(tmp, datei);
  return { datei, laeufe: laeufe.length, auswertung };
}
