/**
 * Zehn Frisuren als eigene Wechselteile. Jede Frisur ist eine eigene Datei
 * dieses Moduls: nur eigene Geometrie-Bausteine (Kugeln, Boxen, Kapseln),
 * keine fremden Modelle, keine gemischten Lizenzen.
 *
 * Koordinaten: Kopfmitte = 0, Kopfform = Kugel mit Radius 0,5, Gesicht nach +z.
 */
import type { TeilDef } from "../typen";

const KURZ_KAPPE = {
  form: "kugel" as const,
  pos: [0, 0.2, -0.04] as const,
  mass: [0.53, 0.36, 0.53] as const,
  seg: [18, 12] as const,
  stoff: "haar" as const,
};

export const FRISUREN: readonly TeilDef[] = [
  {
    id: "glatze",
    label: "Glatze",
    stuecke: [],
  },
  {
    id: "kurz",
    label: "Kurz",
    stuecke: [KURZ_KAPPE],
  },
  {
    id: "seitenscheitel",
    label: "Seitenscheitel",
    stuecke: [
      KURZ_KAPPE,
      {
        form: "kugel",
        pos: [0.16, 0.38, 0.16],
        rot: [0.25, 0.3, -0.35],
        mass: [0.32, 0.13, 0.26],
        seg: [14, 10],
        stoff: "haar",
      },
      {
        form: "box",
        pos: [-0.3, 0.1, 0.12],
        mass: [0.12, 0.32, 0.3],
        stoff: "haar",
      },
    ],
  },
  {
    id: "bob",
    label: "Bob",
    stuecke: [
      KURZ_KAPPE,
      {
        form: "box",
        pos: [-0.44, -0.08, 0.0],
        mass: [0.16, 0.52, 0.62],
        stoff: "haar",
      },
      {
        form: "box",
        pos: [0.44, -0.08, 0.0],
        mass: [0.16, 0.52, 0.62],
        stoff: "haar",
      },
      {
        form: "box",
        pos: [0, -0.06, -0.4],
        mass: [0.72, 0.52, 0.18],
        stoff: "haar",
      },
    ],
  },
  {
    id: "lang",
    label: "Lang",
    stuecke: [
      KURZ_KAPPE,
      {
        form: "box",
        pos: [0, -0.52, -0.34],
        mass: [0.82, 1.0, 0.24],
        stoff: "haar",
      },
      {
        form: "box",
        pos: [-0.44, -0.3, 0.12],
        mass: [0.20, 0.86, 0.42],
        stoff: "haar",
      },
      {
        form: "box",
        pos: [0.44, -0.3, 0.12],
        mass: [0.20, 0.86, 0.42],
        stoff: "haar",
      },
    ],
  },
  {
    id: "dutt",
    label: "Dutt",
    stuecke: [
      KURZ_KAPPE,
      {
        form: "kugel",
        pos: [0, 0.44, -0.4],
        mass: [0.22, 0.22, 0.22],
        seg: [14, 10],
        stoff: "haar",
      },
    ],
  },
  {
    id: "zopf",
    label: "Zopf",
    stuecke: [
      KURZ_KAPPE,
      {
        form: "kugel",
        pos: [0, 0.0, -0.5],
        mass: [0.16, 0.16, 0.16],
        seg: [12, 8],
        stoff: "haar",
      },
      {
        form: "kugel",
        pos: [0, -0.28, -0.52],
        mass: [0.15, 0.15, 0.15],
        seg: [12, 8],
        stoff: "haar",
      },
      {
        form: "kugel",
        pos: [0, -0.55, -0.5],
        mass: [0.13, 0.13, 0.13],
        seg: [12, 8],
        stoff: "haar",
      },
      {
        form: "kugel",
        pos: [0, -0.78, -0.46],
        mass: [0.11, 0.11, 0.11],
        seg: [12, 8],
        stoff: "haar",
      },
    ],
  },
  {
    id: "lockig",
    label: "Lockig",
    stuecke: [
      KURZ_KAPPE,
      {
        form: "kugel",
        pos: [-0.3, 0.34, 0.16],
        mass: [0.22, 0.2, 0.22],
        seg: [12, 8],
        stoff: "haar",
      },
      {
        form: "kugel",
        pos: [0.0, 0.42, 0.2],
        mass: [0.24, 0.2, 0.22],
        seg: [12, 8],
        stoff: "haar",
      },
      {
        form: "kugel",
        pos: [0.3, 0.34, 0.16],
        mass: [0.22, 0.2, 0.22],
        seg: [12, 8],
        stoff: "haar",
      },
      {
        form: "kugel",
        pos: [-0.46, 0.05, 0.04],
        mass: [0.18, 0.22, 0.24],
        seg: [12, 8],
        stoff: "haar",
      },
      {
        form: "kugel",
        pos: [0.46, 0.05, 0.04],
        mass: [0.18, 0.22, 0.24],
        seg: [12, 8],
        stoff: "haar",
      },
      {
        form: "kugel",
        pos: [0, 0.1, -0.48],
        mass: [0.4, 0.3, 0.2],
        seg: [12, 8],
        stoff: "haar",
      },
    ],
  },
  {
    id: "wuschel",
    label: "Wuschel",
    stuecke: [
      KURZ_KAPPE,
      {
        form: "kugel",
        pos: [-0.22, 0.46, 0.08],
        rot: [0, 0, 0.3],
        mass: [0.24, 0.17, 0.24],
        seg: [12, 8],
        stoff: "haar",
      },
      {
        form: "kugel",
        pos: [0.2, 0.48, -0.04],
        rot: [0, 0, -0.3],
        mass: [0.26, 0.18, 0.26],
        seg: [12, 8],
        stoff: "haar",
      },
      {
        form: "kugel",
        pos: [0.02, 0.36, -0.34],
        mass: [0.34, 0.24, 0.24],
        seg: [12, 8],
        stoff: "haar",
      },
    ],
  },
  {
    id: "schulter",
    label: "Schulterlang",
    stuecke: [
      KURZ_KAPPE,
      {
        form: "kapsel",
        pos: [0, -0.3, -0.36],
        mass: [0.34, 0.7, 0.2],
        seg: [14, 10],
        stoff: "haar",
      },
      {
        form: "box",
        pos: [-0.42, -0.12, 0.08],
        rot: [0, 0, 0.08],
        mass: [0.18, 0.62, 0.46],
        stoff: "haar",
      },
      {
        form: "box",
        pos: [0.42, -0.12, 0.08],
        rot: [0, 0, -0.08],
        mass: [0.18, 0.62, 0.46],
        stoff: "haar",
      },
    ],
  },
];

export const FRISUR_IDS: readonly string[] = FRISUREN.map((entry) => entry.id);
