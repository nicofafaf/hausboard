/**
 * Dreiecks-Budget der Figur. Die Zahlen entsprechen den Geometrien der
 * 3D-Bühne (Kopfkugel 32×24, kleine Kugeln 12×8 usw.) und den Wechselteilen.
 * Die Prüfung hält 30.000 Dreiecke als harte Obergrenze ein.
 */
import { teileStuecke } from "./teile";
import { MAX_DREIECKE, type FigurTeile, type TeilStueck } from "./typen";

/** Grundkörper ohne Wechselteile (Kopf, Augen, Ohren, Nase, Brauen, Hals, Rumpf, Arme, Hände, Beine, Schuhe, Kragen). */
export const BASIS_DREIECKE = 3_872;

export const DREIECKE_PRO_TEIL = MAX_DREIECKE;

export function dreieckeFuerStueck(stueck: TeilStueck): number {
  const seg0 = stueck.seg?.[0] ?? 12;
  const seg1 = stueck.seg?.[1] ?? 8;
  switch (stueck.form) {
    case "kugel":
      return 2 * seg0 * Math.max(1, seg1 - 1);
    case "box":
      return 12;
    case "zylinder":
      return seg0 * 4;
    case "kegel":
      return seg0 * 2;
    case "torus":
      return seg0 * seg1 * 2;
    case "kapsel":
      return seg0 * (seg1 * 4 + 4);
    default:
      return 0;
  }
}

export function dreieckeFuerTeile(teile: Pick<FigurTeile, "frisur" | "bart" | "brille">): number {
  return teileStuecke(teile).reduce((summe, stueck) => summe + dreieckeFuerStueck(stueck), 0);
}

export function figurDreiecke(werte: { teile: FigurTeile }): number {
  return BASIS_DREIECKE + dreieckeFuerTeile(werte.teile);
}

export function innerhalbBudget(werte: { teile: FigurTeile }): boolean {
  return figurDreiecke(werte) <= MAX_DREIECKE;
}
