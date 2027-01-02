/**
 * W29 P1: Kleine, testbare Hilfe fuer die Sprachmarke am html-Element.
 * Client-Komponenten setzen data-sprache nach der Hydration; Pruefungen
 * warten darauf, bevor sie Texte messen.
 */
export type SprachmarkeZiel = { dataset?: Record<string, string | undefined> } | null | undefined;

export function setzeSprachmarke(sprache: string, ziel: SprachmarkeZiel): boolean {
  if (!ziel || !ziel.dataset) return false;
  ziel.dataset.sprache = sprache;
  return true;
}
