/**
 * W5.10 Bon/Kühlschrank-Foto: reine Regeln für zwei lokale Fotos – den
 * Kassenzettel und den Blick in den Kühlschrank. Alles bleibt auf dem Gerät
 * (IndexedDB, sonst localStorage). Keine Gesichtserkennung, kein Upload.
 * Hier stehen nur Prüfung, Schlüssel und Zielmaße, ohne Browser-APIs.
 */

export const BON_FOTO_DB = "hausboard-fotos";
export const BON_FOTO_STORE = "beweise";
export const BON_FOTO_PREFIX = "bon:";
/** Längste Kante des gespeicherten Bildes in Pixeln. */
export const BON_FOTO_MAX_KANTE = 1280;
/** JPEG-Qualität beim Verkleinern (0 … 1). */
export const BON_FOTO_QUALITAET = 0.82;
/** Größte erlaubte Ausgangsdatei in Bytes. */
export const BON_FOTO_MAX_BYTES = 20 * 1024 * 1024;

export type BonArt = "kassenzettel" | "kuehlschrank";

export interface BonArtDef {
  id: BonArt;
  label: string;
  /** Ruhiger Alternativtext für die Vorschau. */
  alt: string;
}

export const BON_ARTEN: readonly BonArtDef[] = [
  { id: "kassenzettel", label: "Kassenzettel", alt: "Foto vom Kassenzettel" },
  { id: "kuehlschrank", label: "Kühlschrank", alt: "Foto vom Kühlschrank" },
] as const;

export function bonArtDef(art: BonArt): BonArtDef {
  return BON_ARTEN.find((entry) => entry.id === art) ?? BON_ARTEN[0];
}

/** Schlüssel eines Fotos in der lokalen Ablage. */
export function bonFotoSchluessel(art: BonArt): string {
  return `${BON_FOTO_PREFIX}${art}`;
}

/** Nur Bildtypen, die Handy und Fernseher sicher anzeigen können. */
export function istBildDatei(type: string | null | undefined): boolean {
  if (!type) return false;
  const basis = type.split(";")[0].trim().toLowerCase();
  return basis.startsWith("image/");
}

/** Fehlermeldung oder null, wenn die Datei als Foto taugt. */
export function pruefeBilddatei(datei: { type?: string | null; size?: number | null }): string | null {
  if (!istBildDatei(datei.type)) return "Das ist kein Bild.";
  const groesse = typeof datei.size === "number" ? datei.size : 0;
  if (groesse <= 0) return "Die Datei ist leer.";
  if (groesse > BON_FOTO_MAX_BYTES) return "Das Bild ist zu groß.";
  return null;
}

export interface BildMasse {
  breite: number;
  hoehe: number;
}

/** Zielmaße: längste Kante höchstens maxKante, Seitenverhältnis bleibt. */
export function zielMasse(
  breite: number,
  hoehe: number,
  maxKante: number = BON_FOTO_MAX_KANTE,
): BildMasse {
  const b = Math.max(1, Math.round(breite));
  const h = Math.max(1, Math.round(hoehe));
  const kante = Math.max(1, Math.round(maxKante));
  const groesste = Math.max(b, h);
  if (groesste <= kante) return { breite: b, hoehe: h };
  const faktor = kante / groesste;
  return {
    breite: Math.max(1, Math.round(b * faktor)),
    hoehe: Math.max(1, Math.round(h * faktor)),
  };
}

export function bonAlt(art: BonArt): string {
  return bonArtDef(art).alt;
}
