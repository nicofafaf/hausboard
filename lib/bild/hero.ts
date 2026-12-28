/**
 * Große Keyart-Bilder als AVIF in mehreren Breiten. Die JPG- oder PNG-Datei
 * bleibt als Rückfall (`src`); moderne Browser wählen über `srcSet` und
 * `sizes` die passende AVIF-Größe. Feste Breite und Höhe verhindern Springen
 * beim Laden. Die Dateien erzeugt scripts/bild-avif.mjs.
 */
import { HERO_DATEN } from "./hero-daten";

export interface HeroBild {
  /** Rückfall-Bild (JPG/PNG, unverändert). */
  src: string;
  /** AVIF-Varianten mit Breitenangabe, falls vorhanden. */
  srcSet?: string;
  /** Größe des Bildes im Layout. */
  sizes?: string;
  /** Natürliche Breite des Rückfall-Bildes. */
  width: number;
  /** Natürliche Höhe des Rückfall-Bildes. */
  height: number;
}

const HERO_IMAGES: Record<string, HeroBild> = HERO_DATEN;

export function heroBild(src: string): HeroBild {
  return HERO_IMAGES[src] ?? { src, width: 1920, height: 1080 };
}

export const HERO_BILDER = HERO_IMAGES;
