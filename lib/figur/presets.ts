/**
 * Zwölf Grundgesichter als Presets. Jedes Preset ist eine vollständige Figur
 * aus Reglerwerten; ein Tipp übernimmt sie sofort.
 */
import { parseFigur, standardFigur } from "./codec";
import type { FigurTeile, FigurWerte } from "./typen";

export interface Grundgesicht {
  id: string;
  name: string;
  werte: FigurWerte;
}

type TeileTeil = Partial<FigurTeile>;

function preset(
  id: string,
  name: string,
  kopf: Partial<FigurWerte["kopf"]>,
  koerper: Partial<FigurWerte["koerper"]>,
  teile: TeileTeil,
): Grundgesicht {
  const basis = standardFigur();
  return {
    id,
    name,
    werte: parseFigur({
      v: 1,
      kopf: { ...basis.kopf, ...kopf },
      koerper: { ...basis.koerper, ...koerper },
      teile: { ...basis.teile, ...teile },
    }),
  };
}

export const GRUNDGESICHTER: readonly Grundgesicht[] = [
  preset(
    "ausgeglichen",
    "Ausgeglichen",
    {},
    {},
    { frisur: "kurz", haarfarbe: "braun", oberteil: "hemd", oberfarbe: "messing" },
  ),
  preset(
    "freundlich",
    "Freundlich",
    { kopfbreite: -0.1, kinn: -0.25, nase: -0.2, augenform: -0.35, mund: 0.3, brauen: 0.1, hautton: -0.4, wangen: 0.3 },
    { groesse: 0, koerperbau: -0.2 },
    { frisur: "bob", haarfarbe: "blond", brille: "rund", oberteil: "kleid", oberfarbe: "salbei" },
  ),
  preset(
    "ruhig",
    "Ruhig",
    { kinn: 0.1, nase: -0.1, augenform: 0.2, augenabstand: -0.1, mund: -0.15, brauen: -0.1, hautton: -0.2, wangen: -0.1 },
    { groesse: -0.1, koerperbau: -0.1 },
    { frisur: "kurz", haarfarbe: "braun", brille: "halbrand", oberteil: "pullover", oberfarbe: "nacht" },
  ),
  preset(
    "wach",
    "Wach",
    { kopfbreite: 0.1, kinn: 0.2, nase: 0.1, augenform: -0.5, augenabstand: 0.25, mund: 0.15, brauen: 0.5, wangen: 0.1 },
    { groesse: 0.15, koerperbau: 0 },
    { frisur: "wuschel", haarfarbe: "schwarz", oberteil: "jacke", oberfarbe: "rost" },
  ),
  preset(
    "herzlich",
    "Herzlich",
    { kopfbreite: 0.25, kinn: -0.2, nase: 0.15, augenform: -0.3, augenabstand: 0.1, mund: 0.45, brauen: 0.25, hautton: 0.1, wangen: 0.5 },
    { groesse: 0, koerperbau: 0.35 },
    { frisur: "lockig", haarfarbe: "rot", bart: "vollbart", oberteil: "hemd", oberfarbe: "holz" },
  ),
  preset(
    "kantig",
    "Kantig",
    { kopfbreite: 0.45, kinn: 0.55, nase: 0.35, augenform: 0.35, augenabstand: -0.15, mund: -0.3, brauen: -0.4, hautton: 0.3, wangen: -0.35 },
    { groesse: 0.3, koerperbau: 0.45 },
    { frisur: "kurz", haarfarbe: "grau", brille: "eckig", bart: "dreitagebart", oberteil: "mantel", oberfarbe: "nacht" },
  ),
  preset(
    "weich",
    "Weich",
    { kopfbreite: -0.3, kinn: -0.45, nase: -0.35, augenform: -0.5, augenabstand: 0.2, mund: 0.2, brauen: 0.3, hautton: -0.6, wangen: 0.45 },
    { groesse: -0.2, koerperbau: -0.35 },
    { frisur: "lang", haarfarbe: "blond", brille: "rund", oberteil: "kleid", oberfarbe: "licht" },
  ),
  preset(
    "lebhaft",
    "Lebhaft",
    { kopfbreite: 0.05, kinn: 0.05, nase: 0.25, augenform: -0.4, augenabstand: 0.3, mund: 0.5, brauen: 0.55, hautton: -0.1, wangen: 0.25 },
    { groesse: 0, koerperbau: 0.1 },
    { frisur: "zopf", haarfarbe: "braun", oberteil: "polo", oberfarbe: "salbei", muster: "streifen" },
  ),
  preset(
    "reif",
    "Reif",
    { kopfbreite: 0.2, kinn: 0.35, nase: 0.2, augenform: 0.25, augenabstand: -0.05, mund: -0.1, brauen: -0.25, hautton: 0.2, wangen: 0.05 },
    { groesse: 0.1, koerperbau: 0.2 },
    { frisur: "seitenscheitel", haarfarbe: "weiss", brille: "halbrand", bart: "schnauzer", oberteil: "pullover", oberfarbe: "holz" },
  ),
  preset(
    "jung",
    "Jung",
    { kopfbreite: -0.15, kinn: -0.3, nase: -0.15, augenform: -0.6, augenabstand: 0.15, mund: 0.25, brauen: 0.15, hautton: -0.35, wangen: 0.2 },
    { groesse: -0.25, koerperbau: -0.25 },
    { frisur: "wuschel", haarfarbe: "blond", oberteil: "hemd", oberfarbe: "rost", muster: "punkte" },
  ),
  preset(
    "gelassen",
    "Gelassen",
    { kopfbreite: -0.05, augenform: 0.1, brauen: -0.15 },
    { groesse: 0.05, koerperbau: 0 },
    { frisur: "dutt", haarfarbe: "schwarz", bart: "kinnbart", oberteil: "mantel", oberfarbe: "salbei" },
  ),
  preset(
    "entschlossen",
    "Entschlossen",
    { kopfbreite: 0.3, kinn: 0.45, nase: 0.3, augenform: 0.4, augenabstand: -0.2, mund: -0.05, brauen: -0.3, hautton: 0.4, wangen: -0.2 },
    { groesse: 0.25, koerperbau: 0.3 },
    { frisur: "kurz", haarfarbe: "schwarz", brille: "eckig", bart: "goatee", oberteil: "jacke", oberfarbe: "rost", muster: "karo" },
  ),
];

export const GRUNDGESICHT_IDS: readonly string[] = GRUNDGESICHTER.map((entry) => entry.id);
