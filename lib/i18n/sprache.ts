/**
 * W6 P12: Sprache DE/EN für die Store-Seiten. Die Wahl liegt in einem
 * eigenen Cookie der App (kein Tracking). Vorgabe: Deutsch.
 */
import { TEXTE, type Sprache } from "./texte";

export const SPRACHE_COOKIE = "hausboard.sprache";
export const SPRACHE_COOKIE_MAX_AGE = 31_536_000;

export function leseSprache(wert: string | undefined | null): Sprache {
  return wert === "en" ? "en" : "de";
}

export function t(sprache: Sprache, key: string): string {
  const tabelle = TEXTE[sprache] ?? TEXTE.de;
  return tabelle[key] ?? TEXTE.de[key] ?? key;
}

export function texteFuer(sprache: Sprache): (key: string) => string {
  return (key: string) => t(sprache, key);
}
