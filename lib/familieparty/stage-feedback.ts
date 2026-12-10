/**
 * Kleine, testbare Regeln für die TV-Bühne (Paket 9b).
 *
 * Keine Zeitgeber und kein DOM: Richtung einer Zahl, Kamerazoom je Zugphase
 * und die Höchstzahl gleichzeitiger Bühnenanimationen.
 */

export type ZahlRichtung = "up" | "down" | "none";

/** Rollt die Zahl nach oben oder unten? Gleiche Zahl bleibt still. */
export function zahlRichtung(vorher: number, nachher: number): ZahlRichtung {
  if (nachher > vorher) return "up";
  if (nachher < vorher) return "down";
  return "none";
}

/** Am Zielfeld leicht heran, danach wieder zurück. */
export function feldZoom(phase: string | null | undefined): number {
  if (phase === "feld") return 1.12;
  if (phase === "zahlung") return 1.04;
  return 1;
}

/**
 * Obergrenze für gleichzeitige CSS-Animationen im HUD und an der Bühne.
 * Würfel, Figur, Münze, Karte und Duell laufen nie alle gleichzeitig.
 */
export const STAGE_ANIMATION_CAP = 8;
