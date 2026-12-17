/**
 * FamilieParty – Zuordnung der 20 Spielfelder zu Sockel-Typ und Symbol.
 *
 * Acht Sockel-Typen tragen die Felder je nach Effekt. Das Symbol jedes Feldes
 * kommt aus den 30 Kartenmotiven unter public/assets/icons/karten: Feld i
 * (Laufreihenfolge 0..19) zeigt Kartenmotiv karte-(i+1). Die Motive 21..30
 * bleiben den Minispielkarten vorbehalten.
 */

export const SOCKEL_IDS = [
  "sockel-01",
  "sockel-02",
  "sockel-03",
  "sockel-04",
  "sockel-05",
  "sockel-06",
  "sockel-07",
  "sockel-08",
] as const;

export type SockelId = (typeof SOCKEL_IDS)[number];

/** Sockel-Typ je Feldeffekt. Start, Taler, Schlüssel, Duell, Nacht, Ereignis, Handel (Shop/Zoll), Weg (Gabelung/Finale). */
export const SOCKEL_EFFEKT: Readonly<Record<string, SockelId>> = {
  start: "sockel-01",
  taler: "sockel-02",
  schluessel: "sockel-03",
  duell: "sockel-04",
  nacht: "sockel-05",
  ereignis: "sockel-06",
  shop: "sockel-07",
  zoll: "sockel-07",
  gabelung: "sockel-08",
  finale: "sockel-08",
};

export function feldSockelId(effect: string): SockelId {
  return SOCKEL_EFFEKT[effect] ?? "sockel-06";
}

/** Anzahl Felder je Sockel-Typ; ergibt zusammen 20. */
export function sockelVerteilung(effects: readonly string[]): Record<SockelId, number> {
  const counts = Object.fromEntries(SOCKEL_IDS.map((id) => [id, 0])) as Record<SockelId, number>;
  for (const effect of effects) counts[feldSockelId(effect)] += 1;
  return counts;
}

/** Kartenmotiv (1..30) eines Feldes in Laufreihenfolge 0..19. */
export function feldSymbolNummer(index: number): number {
  const safe = Math.max(0, Math.min(19, Math.trunc(index)));
  return safe + 1;
}

/** Pfad des Feld-Symbols als SVG aus dem Kartenmotiv-Satz. */
export function feldSymbolPfad(index: number): string {
  const nummer = String(feldSymbolNummer(index)).padStart(2, "0");
  return `/assets/icons/karten/karte-${nummer}.svg`;
}
