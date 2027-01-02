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

/**
 * W33 P2: Eigene Budgets je Teil des w9-p2-Checks. Jeder Teil laeuft in einem
 * eigenen Prozess und bekommt sein Budget aus HAUSBOARD_W9P2_BUDGET_MS; fehlt
 * die Umgebung, gilt der Standard des jeweiligen Teils.
 */
export const W9P2_TEIL_BUDGETS_MS = {
  update: 120000,
  offline: 180000,
  reconnect: 60000,
};
export const W9P2_TEILE = ["update", "offline", "reconnect"];
export const W9P2_TEIL_LABEL = {
  update: "Update-Banner",
  offline: "Offline",
  reconnect: "Reconnect",
};
export function w9p2TeilBudgetMs(teil, wert) {
  const standard = W9P2_TEIL_BUDGETS_MS[teil] ?? W9P2_BUDGET_STANDARD_MS;
  return zeitlimitMs(wert, standard);
}
