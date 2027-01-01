/**
 * Sechs Bartformen als eigene Wechselteile (plus „kein Bart").
 * Eigene Geometrie; Mund liegt bei y ≈ -0,28, Kinn bei y ≈ -0,5.
 */
import type { TeilDef } from "../typen";

export const KEIN_BART = "keine";

export const BAERTE: readonly TeilDef[] = [
  {
    id: "schnauzer",
    label: "Schnauzer",
    stuecke: [
      { form: "box", pos: [0, -0.18, 0.48], mass: [0.3, 0.07, 0.08], stoff: "haar" },
    ],
  },
  {
    id: "kinnbart",
    label: "Kinnbart",
    stuecke: [
      { form: "kegel", pos: [0, -0.48, 0.36], rot: [0.25, 0, 0], mass: [0.16, 0.22, 1], seg: [12, 1], stoff: "haar" },
    ],
  },
  {
    id: "vollbart",
    label: "Vollbart",
    stuecke: [
      { form: "kugel", pos: [0, -0.34, 0.24], mass: [0.42, 0.3, 0.34], seg: [16, 10], stoff: "haar" },
      { form: "box", pos: [0, -0.19, 0.48], mass: [0.34, 0.08, 0.08], stoff: "haar" },
      { form: "box", pos: [-0.36, -0.12, 0.14], mass: [0.12, 0.4, 0.34], stoff: "haar" },
      { form: "box", pos: [0.36, -0.12, 0.14], mass: [0.12, 0.4, 0.34], stoff: "haar" },
    ],
  },
  {
    id: "goatee",
    label: "Ziegenbart",
    stuecke: [
      { form: "box", pos: [0, -0.2, 0.48], mass: [0.22, 0.055, 0.07], stoff: "haar" },
      { form: "kegel", pos: [0, -0.5, 0.4], rot: [0.15, 0, 0], mass: [0.11, 0.2, 1], seg: [10, 1], stoff: "haar" },
    ],
  },
  {
    id: "backenbart",
    label: "Backenbart",
    stuecke: [
      { form: "box", pos: [-0.4, -0.14, 0.14], mass: [0.1, 0.42, 0.3], stoff: "haar" },
      { form: "box", pos: [0.4, -0.14, 0.14], mass: [0.1, 0.42, 0.3], stoff: "haar" },
    ],
  },
  {
    id: "dreitagebart",
    label: "Dreitagebart",
    stuecke: [
      { form: "kugel", pos: [0, -0.33, 0.25], mass: [0.4, 0.25, 0.32], seg: [14, 10], stoff: "haar" },
      { form: "box", pos: [0, -0.2, 0.47], mass: [0.3, 0.05, 0.05], stoff: "haar" },
    ],
  },
];

export const BART_IDS: readonly string[] = BAERTE.map((entry) => entry.id);
