/**
 * Foto-Vorschlag, vollständig auf dem Gerät.
 *
 * Hier gibt es keine Netzwerkfunktion, kein Speichern und kein Hochladen: die
 * Funktion bekommt bereits gelesene Bildpunkte (Canvas/ImageData) und liefert
 * nur Reglerwerte und Teile-Kennungen. Version 1 schätzt Hautton, Haarfarbe,
 * Frisuransatz (Glatze/kurz/lang), Brille und Bart aus einfachen Farbflächen.
 */
import { naechsteHaarfarbe } from "./farben";
import { parseFigur } from "./codec";
import type { FigurTeile, FigurWerte, KopfReglerId } from "./typen";
import { normalisiereWert } from "./codec";

export interface FotoDaten {
  breite: number;
  hoehe: number;
  pixel: Uint8ClampedArray | readonly number[];
}

export interface FotoVorschlag {
  kopf: Partial<Record<KopfReglerId, number>>;
  teile: Partial<FigurTeile>;
}

interface Flaeche {
  r: number;
  g: number;
  b: number;
  hell: number;
  anzahl: number;
}

function pruefeDaten(daten: FotoDaten): boolean {
  return (
    Number.isFinite(daten.breite) &&
    Number.isFinite(daten.hoehe) &&
    daten.breite > 0 &&
    daten.hoehe > 0 &&
    daten.pixel.length >= daten.breite * daten.hoehe * 4
  );
}

function mittel(daten: FotoDaten, x0: number, x1: number, y0: number, y1: number): Flaeche {
  const xs = Math.max(0, Math.floor(x0 * daten.breite));
  const xe = Math.min(daten.breite, Math.max(xs + 1, Math.ceil(x1 * daten.breite)));
  const ys = Math.max(0, Math.floor(y0 * daten.hoehe));
  const ye = Math.min(daten.hoehe, Math.max(ys + 1, Math.ceil(y1 * daten.hoehe)));
  let r = 0;
  let g = 0;
  let b = 0;
  let hell = 0;
  let anzahl = 0;
  for (let y = ys; y < ye; y += 1) {
    for (let x = xs; x < xe; x += 1) {
      const i = (y * daten.breite + x) * 4;
      const alpha = daten.pixel[i + 3] ?? 255;
      if (alpha < 16) continue;
      const rr = daten.pixel[i] ?? 0;
      const gg = daten.pixel[i + 1] ?? 0;
      const bb = daten.pixel[i + 2] ?? 0;
      r += rr;
      g += gg;
      b += bb;
      hell += 0.299 * rr + 0.587 * gg + 0.114 * bb;
      anzahl += 1;
    }
  }
  if (anzahl === 0) return { r: 0, g: 0, b: 0, hell: 0, anzahl: 0 };
  return { r: r / anzahl, g: g / anzahl, b: b / anzahl, hell: hell / anzahl, anzahl };
}

/** Anteil dunkler Punkte in einer Fläche (für Brille und Bart). */
function dunkelAnteil(daten: FotoDaten, x0: number, x1: number, y0: number, y1: number, grenze: number): number {
  const xs = Math.max(0, Math.floor(x0 * daten.breite));
  const xe = Math.min(daten.breite, Math.max(xs + 1, Math.ceil(x1 * daten.breite)));
  const ys = Math.max(0, Math.floor(y0 * daten.hoehe));
  const ye = Math.min(daten.hoehe, Math.max(ys + 1, Math.ceil(y1 * daten.hoehe)));
  let dunkel = 0;
  let anzahl = 0;
  for (let y = ys; y < ye; y += 1) {
    for (let x = xs; x < xe; x += 1) {
      const i = (y * daten.breite + x) * 4;
      if ((daten.pixel[i + 3] ?? 255) < 16) continue;
      const hell = 0.299 * (daten.pixel[i] ?? 0) + 0.587 * (daten.pixel[i + 1] ?? 0) + 0.114 * (daten.pixel[i + 2] ?? 0);
      if (hell < grenze) dunkel += 1;
      anzahl += 1;
    }
  }
  return anzahl === 0 ? 0 : dunkel / anzahl;
}

function farbabstand(a: Flaeche, b: Flaeche): number {
  return Math.sqrt((a.r - b.r) ** 2 + (a.g - b.g) ** 2 + (a.b - b.b) ** 2);
}

/** Schätzt aus Bildpunkten einen Vorschlag. Ungültige Daten ergeben einen leeren Vorschlag. */
export function analysiereFoto(daten: FotoDaten): FotoVorschlag {
  if (!pruefeDaten(daten)) return { kopf: {}, teile: {} };

  const stirn = mittel(daten, 0.3, 0.7, 0.28, 0.36);
  const haut = mittel(daten, 0.35, 0.65, 0.45, 0.58);
  const wangen = mittel(daten, 0.25, 0.75, 0.56, 0.68);
  const haar = mittel(daten, 0.25, 0.75, 0.02, 0.17);
  const unten = mittel(daten, 0.32, 0.68, 0.72, 0.9);
  const seite = mittel(daten, 0.04, 0.22, 0.45, 0.8);

  const gesicht = haut.anzahl > 0 ? haut : stirn;
  const hautHelligkeit = gesicht.anzahl > 0 ? gesicht.hell : 190;
  const hautton = normalisiereWert(-1 + 2 * Math.min(1, Math.max(0, (225 - hautHelligkeit) / 150)));

  const teile: FotoVorschlag["teile"] = {};

  if (haar.anzahl > 0) {
    teile.haarfarbe = naechsteHaarfarbe(haar.r, haar.g, haar.b);
    const abstand = farbabstand(haar, gesicht);
    if (abstand < 42) {
      teile.frisur = "glatze";
    } else {
      const seiteDunkel = dunkelAnteil(daten, 0.04, 0.22, 0.45, 0.82, 95);
      teile.frisur = seiteDunkel > 0.5 && seite.hell < 95 ? "lang" : "kurz";
    }
  }

  const augenDunkel = dunkelAnteil(daten, 0.12, 0.88, 0.36, 0.5, 70);
  if (augenDunkel > 0.5) teile.brille = "sonnenbrille";
  else if (augenDunkel > 0.24) teile.brille = "eckig";
  else if (augenDunkel > 0.11) teile.brille = "rund";
  else teile.brille = "keine";

  const bartDunkel = dunkelAnteil(daten, 0.3, 0.7, 0.72, 0.9, Math.max(40, wangen.hell * 0.62));
  if (unten.hell < wangen.hell - 32 && bartDunkel > 0.55) teile.bart = "vollbart";
  else if (unten.hell < wangen.hell - 28 && bartDunkel > 0.3) teile.bart = "dreitagebart";
  else teile.bart = "keine";

  return { kopf: { hautton }, teile };
}

/** Übernimmt einen Vorschlag sofort in die Figur (nur Reglerwerte, kein Bild). */
export function wendeFotoVorschlagAn(figur: FigurWerte, vorschlag: FotoVorschlag): FigurWerte {
  const kopf = { ...figur.kopf };
  for (const regler of ["kopfbreite", "kinn", "nase", "augenform", "augenabstand", "mund", "brauen", "hautton", "wangen"] as const) {
    const wert = vorschlag.kopf?.[regler];
    if (typeof wert === "number") kopf[regler] = normalisiereWert(wert, figur.kopf[regler]);
  }
  return parseFigur({
    kopf,
    koerper: { ...figur.koerper },
    teile: { ...figur.teile, ...vorschlag.teile },
  });
}
