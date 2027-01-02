/**
 * W29 P1: Wartet nach der Hydration auf data-sprache am html-Element.
 * Vorher starten Client-Komponenten mit Deutsch; unter Last bleibt dieser
 * erste Bild lange stehen und darf nicht als Messwert gelten.
 */
export const SPRACHMARKE_TIMEOUT_MS = 30000;

export async function warteAufSprachmarke(page, sprache = "en", timeoutMs = SPRACHMARKE_TIMEOUT_MS) {
  const ende = Date.now() + Math.max(0, Number(timeoutMs) || 0);
  for (;;) {
    const gesetzt = await page
      .evaluate((s) => document.documentElement?.dataset?.sprache === s, sprache)
      .catch(() => false);
    if (gesetzt) return true;
    if (Date.now() >= ende) return false;
    await new Promise((r) => setTimeout(r, 50));
  }
}
