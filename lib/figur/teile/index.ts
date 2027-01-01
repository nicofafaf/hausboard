/**
 * Katalog aller Wechselteile. Die einzige Wahrheit für gültige Kennungen,
 * Anzeige-Labels und 3D-Bausteine. Ungültige Kennungen fallen still auf die
 * Vorgabe zurück, damit alte oder fremde Figuren nie brechen.
 */
import { BAERTE, BART_IDS, KEIN_BART } from "./baerte";
import { BRILLEN, BRILLEN_IDS, KEINE_BRILLE } from "./brillen";
import { FRISUREN, FRISUR_IDS } from "./frisuren";
import { HAARFARBEN, KLEIDUNGSFARBEN, HOSENFARBEN, MUSTER, OBERTEILE, OBERTEIL_IDS, SCHUHFARBEN } from "./kleidung";
import type { TeilDef } from "../typen";

export { BAERTE, BART_IDS, KEIN_BART };
export { BRILLEN, BRILLEN_IDS, KEINE_BRILLE };
export { FRISUREN, FRISUR_IDS };
export { HAARFARBEN, KLEIDUNGSFARBEN, HOSENFARBEN, MUSTER, OBERTEILE, OBERTEIL_IDS, SCHUHFARBEN };

export const HAARFARB_IDS: readonly string[] = HAARFARBEN.map((entry) => entry.id);
export const KLEIDUNGSFARB_IDS: readonly string[] = KLEIDUNGSFARBEN.map((entry) => entry.id);
export const HOSENFARB_IDS: readonly string[] = HOSENFARBEN.map((entry) => entry.id);
export const SCHUHFARB_IDS: readonly string[] = SCHUHFARBEN.map((entry) => entry.id);
export const MUSTER_IDS: readonly string[] = MUSTER.map((entry) => entry.id);

export function frisurDef(id: string): TeilDef | undefined {
  return FRISUREN.find((entry) => entry.id === id);
}

export function bartDef(id: string): TeilDef | undefined {
  return BAERTE.find((entry) => entry.id === id);
}

export function brilleDef(id: string): TeilDef | undefined {
  return BRILLEN.find((entry) => entry.id === id);
}

export function oberteilDef(id: string) {
  return OBERTEILE.find((entry) => entry.id === id);
}

/** Teile, die zur einer Figur gehören – für die Dreiecks-Zählung. */
export function teileStuecke(teile: { frisur: string; bart: string; brille: string }) {
  return [
    ...(frisurDef(teile.frisur)?.stuecke ?? []),
    ...(bartDef(teile.bart)?.stuecke ?? []),
    ...(brilleDef(teile.brille)?.stuecke ?? []),
  ];
}
