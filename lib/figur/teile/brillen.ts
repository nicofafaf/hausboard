/**
 * Vier Brillen als eigene Wechselteile (plus „keine" als leere Wahl).
 * Eigene Geometrie, keine fremden Brillen-Modelle. Koordinaten wie Frisuren:
 * Kopfmitte = 0, Augen bei y ≈ 0,08, z ≈ 0,45.
 */
import type { TeilDef } from "../typen";

export const KEINE_BRILLE = "keine";

export const BRILLEN: readonly TeilDef[] = [
  {
    id: "rund",
    label: "Rund",
    stuecke: [
      {
        form: "torus",
        pos: [-0.19, 0.08, 0.47],
        mass: [0.115, 0.018, 1],
        seg: [16, 8],
        stoff: "metall",
      },
      {
        form: "torus",
        pos: [0.19, 0.08, 0.47],
        mass: [0.115, 0.018, 1],
        seg: [16, 8],
        stoff: "metall",
      },
      { form: "box", pos: [0, 0.1, 0.49], mass: [0.07, 0.02, 0.02], stoff: "metall" },
      { form: "box", pos: [-0.31, 0.1, 0.24], mass: [0.02, 0.02, 0.48], stoff: "metall" },
      { form: "box", pos: [0.31, 0.1, 0.24], mass: [0.02, 0.02, 0.48], stoff: "metall" },
    ],
  },
  {
    id: "eckig",
    label: "Eckig",
    stuecke: [
      { form: "box", pos: [-0.19, 0.08, 0.46], mass: [0.23, 0.16, 0.02], stoff: "metall" },
      { form: "box", pos: [0.19, 0.08, 0.46], mass: [0.23, 0.16, 0.02], stoff: "metall" },
      { form: "box", pos: [-0.19, 0.08, 0.47], mass: [0.18, 0.11, 0.02], stoff: "glas" },
      { form: "box", pos: [0.19, 0.08, 0.47], mass: [0.18, 0.11, 0.02], stoff: "glas" },
      { form: "box", pos: [0, 0.1, 0.49], mass: [0.08, 0.02, 0.02], stoff: "metall" },
      { form: "box", pos: [-0.31, 0.1, 0.24], mass: [0.02, 0.02, 0.48], stoff: "metall" },
      { form: "box", pos: [0.31, 0.1, 0.24], mass: [0.02, 0.02, 0.48], stoff: "metall" },
    ],
  },
  {
    id: "sonnenbrille",
    label: "Sonnenbrille",
    stuecke: [
      { form: "box", pos: [-0.19, 0.08, 0.46], mass: [0.25, 0.15, 0.04], stoff: "dunkel" },
      { form: "box", pos: [0.19, 0.08, 0.46], mass: [0.25, 0.15, 0.04], stoff: "dunkel" },
      { form: "box", pos: [0, 0.1, 0.49], mass: [0.07, 0.03, 0.03], stoff: "dunkel" },
      { form: "box", pos: [-0.31, 0.1, 0.24], mass: [0.02, 0.03, 0.48], stoff: "dunkel" },
      { form: "box", pos: [0.31, 0.1, 0.24], mass: [0.02, 0.03, 0.48], stoff: "dunkel" },
    ],
  },
  {
    id: "halbrand",
    label: "Halbrand",
    stuecke: [
      { form: "box", pos: [-0.19, 0.14, 0.47], mass: [0.24, 0.035, 0.03], stoff: "metall" },
      { form: "box", pos: [0.19, 0.14, 0.47], mass: [0.24, 0.035, 0.03], stoff: "metall" },
      { form: "box", pos: [-0.19, 0.04, 0.47], mass: [0.21, 0.02, 0.02], stoff: "metall" },
      { form: "box", pos: [0.19, 0.04, 0.47], mass: [0.21, 0.02, 0.02], stoff: "metall" },
      { form: "box", pos: [0, 0.13, 0.49], mass: [0.08, 0.02, 0.02], stoff: "metall" },
      { form: "box", pos: [-0.31, 0.13, 0.24], mass: [0.02, 0.02, 0.46], stoff: "metall" },
      { form: "box", pos: [0.31, 0.13, 0.24], mass: [0.02, 0.02, 0.46], stoff: "metall" },
    ],
  },
];

export const BRILLEN_IDS: readonly string[] = BRILLEN.map((entry) => entry.id);
