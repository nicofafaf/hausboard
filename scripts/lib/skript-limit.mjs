/**
 * W32 P2: Zeitlimits fuer Pruefskripte.
 * Der Gesamtlauf beendet ein einzelnes Skript nach seiner Gesamtzeit (Standard
 * 6 min statt 15 min); w9-p2 hat zusaetzlich ein eigenes kleineres Budget.
 */
export const SKRIPT_ZEITLIMIT_STANDARD_MS = 6 * 60 * 1000;
export const W9P2_BUDGET_STANDARD_MS = 4 * 60 * 1000;

export function zeitlimitMs(wert, standardMs = SKRIPT_ZEITLIMIT_STANDARD_MS) {
  const n = Number(wert);
  if (Number.isFinite(n) && n >= 1000) return Math.round(n);
  return standardMs;
}

export function zeitlimitText(ms) {
  const n = Number(ms) || 0;
  if (n > 0 && n % 60000 === 0) return `${n / 60000} min`;
  return `${Math.round(n / 1000)} s`;
}
