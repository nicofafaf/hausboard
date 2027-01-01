/**
 * Kleidung als eigene Wechselteile: sechs Oberteile, Muster und Farben.
 * Die Form wird in der 3D-Bühne aus dem Oberteil-Kennzeichen gebaut, die
 * Farben kommen aus der HausBoard-Palette.
 */
import {
  HAARFARBEN,
  HOSENFARBEN,
  KLEIDUNGSFARBEN,
  MUSTER,
  SCHUHFARBEN,
  type Farbwahl,
} from "../farben";

export interface OberteilDef {
  id: string;
  label: string;
  /** Länge des Oberteils in Figureinheiten vom Hals bis zum Saum. */
  saum: "huefte" | "knien" | "waden";
  /** Zusätzliche Form: Kragen, Reißverschluss oder Mantel. */
  art: "hemd" | "pullover" | "jacke" | "polo" | "kleid" | "mantel";
}

export const OBERTEILE: readonly OberteilDef[] = [
  { id: "hemd", label: "Hemd", saum: "huefte", art: "hemd" },
  { id: "pullover", label: "Pullover", saum: "huefte", art: "pullover" },
  { id: "jacke", label: "Jacke", saum: "huefte", art: "jacke" },
  { id: "polo", label: "Polo", saum: "huefte", art: "polo" },
  { id: "kleid", label: "Kleid", saum: "knien", art: "kleid" },
  { id: "mantel", label: "Mantel", saum: "waden", art: "mantel" },
];

export const OBERTEIL_IDS: readonly string[] = OBERTEILE.map((entry) => entry.id);

export {
  HAARFARBEN,
  HOSENFARBEN,
  KLEIDUNGSFARBEN,
  MUSTER,
  SCHUHFARBEN,
  type Farbwahl,
};
