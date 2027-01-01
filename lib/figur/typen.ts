/**
 * Welle W3 – Figuren-Werkstatt: das Datenmodell.
 *
 * Eine Figur besteht nur aus Reglerwerten und Auswahl-Kennungen. Version 1 hat
 * neun Kopf-Regler (Morphs) und zwei Körper-Regler (Knochen), dazu Wechselteile
 * aus eigenen Dateien. Alles ist reine Rechnung ohne three.js, damit Server,
 * Editor, Prüfungen und 3D-Bühne dieselben Werte lesen.
 */

export const FIGUR_VERSION = 1;

export const REGLER_STEP = 0.05;
export const REGLER_MIN = -1;
export const REGLER_MAX = 1;

export interface ReglerDef<T extends string> {
  id: T;
  label: string;
  /** Beschriftung der linken Seite des Reglers. */
  links: string;
  /** Beschriftung der rechten Seite des Reglers. */
  rechts: string;
}

/** Neun Morph-Regler für den Kopf. Reihenfolge gilt im Editor und im Code. */
export const KOPF_REGELN = [
  { id: "kopfbreite", label: "Kopfbreite", links: "schmal", rechts: "breit" },
  { id: "kinn", label: "Kinn", links: "weich", rechts: "kantig" },
  { id: "nase", label: "Nase", links: "klein", rechts: "groß" },
  { id: "augenform", label: "Augenform", links: "rund", rechts: "schmal" },
  { id: "augenabstand", label: "Augenabstand", links: "eng", rechts: "weit" },
  { id: "mund", label: "Mund", links: "schmal", rechts: "breit" },
  { id: "brauen", label: "Brauen", links: "tief", rechts: "hoch" },
  { id: "hautton", label: "Hautton", links: "hell", rechts: "dunkel" },
  { id: "wangen", label: "Wangen", links: "schlank", rechts: "voll" },
] as const;

export type KopfReglerId = (typeof KOPF_REGELN)[number]["id"];

/** Zwei Knochen-Regler für den Körper. */
export const KOERPER_REGELN = [
  { id: "groesse", label: "Größe", links: "klein", rechts: "groß" },
  { id: "koerperbau", label: "Körperbau", links: "schmal", rechts: "kräftig" },
] as const;

export type KoerperReglerId = (typeof KOERPER_REGELN)[number]["id"];

export type FigurKopf = Record<KopfReglerId, number>;
export type FigurKoerper = Record<KoerperReglerId, number>;

/** Wechselteile: nur Kennungen, nie Bilder. */
export interface FigurTeile {
  frisur: string;
  haarfarbe: string;
  bart: string;
  brille: string;
  oberteil: string;
  oberfarbe: string;
  hose: string;
  muster: string;
  schuhe: string;
}

export interface FigurWerte {
  kopf: FigurKopf;
  koerper: FigurKoerper;
  teile: FigurTeile;
}

/** Ein 3D-Baustein eines Wechselteils, in Kopf-Koordinaten (Kopfmitte = 0). */
export type TeilForm = "kugel" | "box" | "zylinder" | "kegel" | "torus" | "kapsel";
export type TeilStoff = "haar" | "dunkel" | "glas" | "metall" | "kleidung" | "haut";

export interface TeilStueck {
  form: TeilForm;
  pos: readonly [number, number, number];
  rot?: readonly [number, number, number];
  /** Maße: Kugel = Radien, Box = Breite/Höhe/Tiefe, Zylinder/Kegel = Radius/Höhe, Torus = Radius/Röhre, Kapsel = Radius/Länge. */
  mass: readonly [number, number, number];
  seg?: readonly [number, number];
  stoff?: TeilStoff;
}

export interface TeilDef {
  id: string;
  label: string;
  stuecke: readonly TeilStueck[];
}

/** Maximal erlaubte Dreiecke für eine vollständige Figur. */
export const MAX_DREIECKE = 30_000;
