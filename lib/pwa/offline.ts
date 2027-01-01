/**
 * W6 P2: PWA-Hülle. Reine Regeln für Cache-Namen, Offline-Pfade und die
 * ruhigen Texte von Update-Hinweis und Offline-Streifen.
 */

/** Name des Shell-Cache im Service Worker; bei Regeländerung erhöhen. */
export const PWA_SHELL_CACHE = "hausboard-shell-v4";

/** Kernseiten der Offline-Hülle (Start und Einkauf). W9 P2: Jede Shell-Seite
 *  außer den immer frischen Pfaden darf offline als letzter guter Stand erscheinen. */
export const OFFLINE_SHELL_PATHS: readonly string[] = ["/", "/einkauf"];

export const OFFLINE_TEXT = "Offline – letzter Stand.";
export const OFFLINE_RETRY = "Erneut versuchen";
export const UPDATE_TEXT = "Neue Fassung bereit.";
export const UPDATE_RELOAD = "Neu laden";
export const UPDATE_LATER = "Später";

/** Pfad ohne Abfrage und Schrägstrich am Ende. */
export function normalisierePfad(pathname: string): string {
  if (!pathname) return "/";
  const ohneQuery = pathname.split("?")[0] ?? "/";
  if (ohneQuery.length > 1 && ohneQuery.endsWith("/")) return ohneQuery.slice(0, -1);
  return ohneQuery || "/";
}

export function istOfflineHuelle(pathname: string): boolean {
  const pfad = normalisierePfad(pathname);
  return !pfad.startsWith("/dev") && !istImmerFrisch(pfad);
}

/** Seiten, die niemals aus einem Cache kommen dürfen (immer Netz). */
export function istImmerFrisch(pathname: string): boolean {
  const pfad = normalisierePfad(pathname);
  return (
    pfad === "/verbinden" ||
    pfad.startsWith("/api/") ||
    (pfad === "/activity" || pfad.startsWith("/activity/")) ||
    pfad.startsWith("/tv") ||
    pfad.startsWith("/spiele/") ||
    pfad === "/dev" ||
    pfad.startsWith("/dev/")
  );
}

/**
 * W10 P4: Umleitungs-Aliasse und ihr Zielpfad. Online wird der letzte gute
 * Stand unter dem Ziel gespeichert; offline liefert der Alias diesen Stand.
 * Muss zu ALIAS_ZIELE in public/sw.js passen.
 */
export const ALIAS_ZIELE: Readonly<Record<string, string>> = {
  "/heute": "/",
  "/rueckblick": "/verlauf",
  "/verwaltung": "/verwalten",
  "/zuruecksetzen": "/einstellungen",
};

/** Zielpfad eines Umleitungs-Aliassen oder null. */
export function aliasZiel(pathname: string): string | null {
  return ALIAS_ZIELE[normalisierePfad(pathname)] ?? null;
}
