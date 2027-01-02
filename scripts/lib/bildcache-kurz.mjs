import fs from "node:fs";
import path from "node:path";
/**
 * W32 P5: Kurze Bildcache-Rotprobe.
 * Nur zwei betroffene Bildpunkte werden im echten Browser aufgenommen:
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
  if (kopien !== 0) gruende.push(`${kopien} Kopien trotz vertauschtem Schluessel`);
  if (ergebnis?.fehler) gruende.push(String(ergebnis.fehler).slice(0, 180));
  return {
    ok: gruende.length === 0,
    gruende,
    dauerS: Number.isFinite(dauerS) ? dauerS : null,
    unter20s: Number.isFinite(dauerS) && dauerS < BILDCACHE_KURZ_MAX_S,
    trefferfehler,
    kopien,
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
  fs.writeFileSync(
    tmp,
    JSON.stringify(
      {
        hinweis:
          "W33 P5: dauerhaftes Protokoll der kurzen Bildcache-Rotprobe im Standard-Wellenlauf; Trefferquote = Kopien / Aufnahmen je Bildpunkt, dazu Trefferfehler, Laufzeit, Last und eigene Burner vorher/nachher.",
        laeufe,
      },
      null,
      2,
    ),
  );
  fs.renameSync(tmp, datei);
  return { datei, laeufe: laeufe.length };
}
