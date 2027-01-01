/**
 * W6 P12 / W7 P2: Sprache DE/EN für die ganze App. Die Wahl liegt in einem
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

/** Ersetzt Platzhalter wie `{n}` in einem Text. Fehlende Werte bleiben leer. */
export function mitWerten(vorlage: string, werte: Record<string, string | number>): string {
  return vorlage.replace(/\{([a-zA-Z0-9_]+)\}/g, (_treffer, name: string) => {
    const wert = werte[name];
    return wert === undefined || wert === null ? "" : String(wert);
  });
}

/** Liest die Sprache aus einem Cookie-Header-String (auch `document.cookie`). */
export function spracheAusCookieString(cookie: string | undefined | null): Sprache {
  const match = /(?:^|;\s*)hausboard\.sprache=([^;]+)/.exec(cookie ?? "");
  if (!match) return "de";
  try {
    return leseSprache(decodeURIComponent(match[1]));
  } catch {
    return leseSprache(match[1]);
  }
}

/** Sprache im Browser aus `document.cookie`; ohne Dokument Deutsch. */
export function spracheImBrowser(): Sprache {
  if (typeof document === "undefined") return "de";
  try {
    return spracheAusCookieString(document.cookie);
  } catch {
    return "de";
  }
}
