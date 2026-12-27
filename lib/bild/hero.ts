/**
 * Große Keyart-Bilder als WebP in mehreren Breiten. Die JPG-Datei bleibt als
 * Rückfall (`src`); moderne Browser wählen über `srcSet` und `sizes` die
 * passende WebP-Größe. Feste Breite und Höhe verhindern Springen beim Laden.
 */
export interface HeroBild {
  /** Rückfall-Bild (JPG, unverändert). */
  src: string;
  /** WebP-Varianten mit Breitenangabe, falls vorhanden. */
  srcSet?: string;
  /** Größe des Bildes im Layout. */
  sizes?: string;
  /** Natürliche Breite des Rückfall-Bildes. */
  width: number;
  /** Natürliche Höhe des Rückfall-Bildes. */
  height: number;
}

const HERO_IMAGES: Record<string, HeroBild> = {
  "/art/keyart/start/heute.jpg": {
    src: "/art/keyart/start/heute.jpg",
    srcSet: "/art/keyart/start/heute-640.webp 640w, /art/keyart/start/heute-1280.webp 1280w",
    sizes: "100vw",
    width: 1392,
    height: 752,
  },
  "/art/keyart/start/tag-detail.jpg": {
    src: "/art/keyart/start/tag-detail.jpg",
    srcSet:
      "/art/keyart/start/tag-detail-480.webp 480w, /art/keyart/start/tag-detail-960.webp 960w, /art/keyart/start/tag-detail-1440.webp 1440w",
    sizes: "100vw",
    width: 1920,
    height: 1080,
  },
  "/art/keyart/start/essen.jpg": {
    src: "/art/keyart/start/essen.jpg",
    srcSet: "/art/keyart/start/essen-480.webp 480w, /art/keyart/start/essen-960.webp 960w",
    sizes: "100vw",
    width: 1392,
    height: 752,
  },
};

export function heroBild(src: string): HeroBild {
  return HERO_IMAGES[src] ?? { src, width: 1920, height: 1080 };
}

export const HERO_BILDER = HERO_IMAGES;
