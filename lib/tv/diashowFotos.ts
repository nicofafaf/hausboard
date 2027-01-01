/**
 * W6 P9: Fotos in der TV-Diashow. Reine Regeln für die Auswahl.
 *
 * Quelle ist das freiwillige Personenfoto (`Person.photo`, Daten-URL, siehe
 * Migration 20261211190000_gast_modus). Höchstens ein Foto je Person, nur
 * kleine Bilder, keine Fremd-URLs. Die Anzeige blendet ruhig über; bei
 * reduzierter Bewegung ohne Überblendung.
 */

export interface DiaFoto {
  id: string;
  name: string;
  /** Daten-URL (data:image/...); nie eine Fremd-URL. */
  src: string;
}

export interface FotoPerson {
  id: string;
  name: string;
  photo?: string | null;
}

/** Größtes erlaubtes Foto: 400 000 Zeichen Daten-URL (ca. 300 KB Bild). */
export const FOTO_MAX_ZEICHEN = 400_000;
/** Höchstens so viele Fotos am TV (ruhige Reihe in „Heute im Haus"). */
export const FOTO_MAX_ANZAHL = 3;

/** Prüft eine Daten-URL: nur data:image/, nicht leer, nicht zu groß. */
export function istGueltigeFotoDatenUrl(wert: unknown): wert is string {
  if (typeof wert !== "string") return false;
  const text = wert.trim();
  if (text.length === 0 || text.length > FOTO_MAX_ZEICHEN) return false;
  return /^data:image\/(png|jpe?g|webp|gif|avif);base64,[A-Za-z0-9+/=\s]+$/i.test(text);
}

function saubererName(name: unknown, fallback: string): string {
  const text = typeof name === "string" ? name.replace(/\s+/g, " ").trim() : "";
  return text.length > 0 ? text.slice(0, 40) : fallback;
}

/**
 * Wählt höchstens ein Foto je Person (erste gültige Quelle gewinnt) und
 * höchstens `maxAnzahl` Fotos insgesamt. Personen ohne Foto fallen weg.
 */
export function waehleFotos(personen: readonly FotoPerson[], maxAnzahl: number = FOTO_MAX_ANZAHL): DiaFoto[] {
  const gesehen = new Set<string>();
  const out: DiaFoto[] = [];
  const grenze = Math.max(0, Math.trunc(maxAnzahl));
  for (const person of personen) {
    if (out.length >= grenze) break;
    if (!person || typeof person.id !== "string" || person.id.length === 0) continue;
    if (gesehen.has(person.id)) continue;
    if (!istGueltigeFotoDatenUrl(person.photo)) continue;
    gesehen.add(person.id);
    out.push({
      id: person.id,
      name: saubererName(person.name, "Foto"),
      src: person.photo.trim(),
    });
  }
  return out;
}

/** Ein Foto für eine einzelne Person; null ohne gültiges Foto. */
export function fotoFuerPerson(person: FotoPerson | null | undefined): DiaFoto | null {
  if (!person) return null;
  return waehleFotos([person], 1)[0] ?? null;
}
