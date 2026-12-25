/**
 * Die fünf Räume auf dem Schirm (/tv/haus und /haus am Handy): Reihenfolge,
 * Anzeigename, Raumkennung und eigenes Keyart. Eigene Daten, keine Fremdbilder.
 */
export const HAUS_RAEUME = [
  { slug: "kueche", areaId: "kueche", titel: "Küche", art: "/art/keyart/start/haus/kueche.jpg" },
  { slug: "wohnzimmer", areaId: "wohnzimmer", titel: "Wohnzimmer", art: "/art/keyart/start/haus/wohnzimmer.jpg" },
  { slug: "bad", areaId: "bad_ug", titel: "Bad", art: "/art/keyart/start/haus/bad.jpg" },
  { slug: "flur", areaId: "flur", titel: "Flur", art: "/art/keyart/start/haus/flur.jpg" },
  { slug: "terrasse", areaId: "garten", titel: "Terrasse", art: "/art/keyart/start/haus/terrasse.jpg" },
] as const;

export type HausRaum = (typeof HAUS_RAEUME)[number];
