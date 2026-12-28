import type { FeldTyp, KopfgeldLength } from "./types";

/** Standardring: Akt 1 ruhig, Akt 2 erste Duelle und Banken, Akt 3 Zielsprint. */
export const STANDARD_RING: readonly FeldTyp[] = [
  "START",
  "TRESOR",
  "VERRAT",
  "TRESOR",
  "TRESOR",
  "GLUECK_PECH",
  "TRESOR",
  "TRESOR",
  "VERRAT",
  "TRESOR",
  "TRESOR",
  "TRESOR",
  "BANK",
  "ARENA",
  "TRESOR",
  "VERRAT",
  "BANK",
  "ARENA",
  "SYNDIKAT",
  "BANK",
  "VERRAT",
  "GLUECK_PECH",
  "ARENA",
  "BANK",
  "BANK",
  "ARENA",
  "SYNDIKAT",
  "ARENA",
  "VERRAT",
  "TRESOR",
  "SYNDIKAT",
  "GLUECK_PECH",
  "ARENA",
  "SYNDIKAT",
  "ARENA",
  "ZIEL",
];

/** Blitzring: 20 Felder, Akte 1–7, 8–13, 14–20. */
export const BLITZ_RING: readonly FeldTyp[] = [
  "START",
  "TRESOR",
  "VERRAT",
  "TRESOR",
  "GLUECK_PECH",
  "TRESOR",
  "VERRAT",
  "BANK",
  "ARENA",
  "SYNDIKAT",
  "BANK",
  "ARENA",
  "BANK",
  "SYNDIKAT",
  "ARENA",
  "BANK",
  "SYNDIKAT",
  "ARENA",
  "ARENA",
  "ZIEL",
];

export const FELD_LABEL: Record<FeldTyp, string> = {
  START: "Start",
  TRESOR: "Tresor",
  ARENA: "Arena",
  BANK: "Bank",
  VERRAT: "Verrat",
  SYNDIKAT: "Syndikat",
  GLUECK_PECH: "Glück und Pech",
  ZIEL: "Ziel",
};

export const FELD_KURZ: Record<FeldTyp, string> = {
  START: "Start",
  TRESOR: "Tresor",
  ARENA: "Arena",
  BANK: "Bank",
  VERRAT: "Verrat",
  SYNDIKAT: "Syndikat",
  GLUECK_PECH: "Glück/Pech",
  ZIEL: "Ziel",
};

export function ringFuer(length: KopfgeldLength): FeldTyp[] {
  return [...(length === "blitz" ? BLITZ_RING : STANDARD_RING)];
}

export function feldAn(raum: { felder: readonly FeldTyp[] }, feld: number): FeldTyp {
  const index = Math.max(1, Math.min(raum.felder.length, Math.floor(feld))) - 1;
  return raum.felder[index] ?? "START";
}

export function aktVonFeld(feld: number, length: KopfgeldLength): 1 | 2 | 3 {
  if (length === "blitz") {
    if (feld <= 7) return 1;
    if (feld <= 13) return 2;
    return 3;
  }
  if (feld <= 12) return 1;
  if (feld <= 26) return 2;
  return 3;
}

export function zaehleFelder(ring: readonly FeldTyp[]): Record<FeldTyp, number> {
  const out: Record<FeldTyp, number> = {
    START: 0,
    TRESOR: 0,
    ARENA: 0,
    BANK: 0,
    VERRAT: 0,
    SYNDIKAT: 0,
    GLUECK_PECH: 0,
    ZIEL: 0,
  };
  for (const typ of ring) out[typ] += 1;
  return out;
}

/** Rein geometrische Position auf dem Ring (0 = oben, im Uhrzeigersinn). */
export function ringWinkel(index: number, gesamt: number): number {
  return (index / Math.max(1, gesamt)) * Math.PI * 2 - Math.PI / 2;
}
