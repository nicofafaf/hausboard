/**
 * W4.9 Foto-Beweis: reine Regeln für das optionale Foto an einer erledigten
 * Aufgabe. Das Foto bleibt auf dem Gerät (IndexedDB bzw. localStorage) und
 * wird nie an einen Server geschickt. Hier stehen nur Prüfung, Schlüssel und
 * die Zielmaße der Verkleinerung – ohne Browser-APIs, damit alles testbar ist.
 */

export const FOTO_BEWEIS_DB = "hausboard-fotos";
export const FOTO_BEWEIS_STORE = "beweise";
export const FOTO_BEWEIS_PREFIX = "aufgabe:";
/** Längste Kante des gespeicherten Bildes in Pixeln. */
export const FOTO_BEWEIS_MAX_KANTE = 1024;
/** JPEG-Qualität beim Verkleinern (0 … 1). */
export const FOTO_BEWEIS_QUALITAET = 0.82;
/** Größte erlaubte Ausgangsdatei in Bytes. */
export const FOTO_BEWEIS_MAX_BYTES = 20 * 1024 * 1024;

/** Schlüssel eines Aufgabenfotos in der lokalen Ablage. */
export function fotoSchluessel(taskId: string): string {
  return `${FOTO_BEWEIS_PREFIX}${taskId.trim()}`;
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
  if (groesse > FOTO_BEWEIS_MAX_BYTES) return "Das Bild ist zu groß.";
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
  maxKante: number = FOTO_BEWEIS_MAX_KANTE,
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

/** Ruhiger Alternativtext für das Aufgabenfoto. */
export function fotoAlt(titel: string): string {
  const sauber = titel.trim();
  return sauber ? `Foto zur Aufgabe ${sauber}` : "Foto zur Aufgabe";
}
