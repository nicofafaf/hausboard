/**
 * W34 P1: Offline-Teil von w9-p2 robust gegen Fremdlast.
 * Die Offline-Routen laufen in zwei Gruppen; nach jeder Gruppe werden
 * Zwischenergebnisse gesichert. Bei hoher Fremdlast waechst das Offline-Budget
 * (Basis * 1,5 ab 4, Basis * 2 ab 8 Fremdlast, hoechstens 5 min).
 */
export const W9P2_OFFLINE_BUDGET_MAX_MS = 5 * 60 * 1000;

export function teileOfflineRouten(routen) {
  const liste = Array.isArray(routen) ? [...routen] : [];
  const mitte = Math.ceil(liste.length / 2);
  return [
    { id: "A", routen: liste.slice(0, mitte) },
    { id: "B", routen: liste.slice(mitte) },
  ];
}

export function w9p2FremdLast(gesamtLast, eigeneBurner) {
  const gesamt = Number(gesamtLast);
  const eigene = Math.max(0, Number(eigeneBurner) || 0);
  if (!Number.isFinite(gesamt)) return 0;
  return Math.max(0, Number((gesamt - eigene).toFixed(2)));
}

export function w9p2OfflineBudgetMs(basisMs, fremdLast) {
  const basis = Math.max(1000, Number(basisMs) || 180000);
  const fremd = Math.max(0, Number(fremdLast) || 0);
  const faktor = fremd >= 8 ? 2 : fremd >= 4 ? 1.5 : 1;
  return Math.min(W9P2_OFFLINE_BUDGET_MAX_MS, Math.max(basis, Math.round(basis * faktor)));
}
