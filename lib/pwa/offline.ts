/**
 * W6 P2: PWA-Hülle. Reine Regeln für Cache-Namen, Offline-Pfade und die
 * ruhigen Texte von Update-Hinweis und Offline-Streifen.
 */

/** Name des Shell-Cache im Service Worker; bei Regeländerung erhöhen. */
export const PWA_SHELL_CACHE = "hausboard-shell-v3";

/** Nur diese Seiten dürfen offline aus dem letzten guten Stand kommen. */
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
  return OFFLINE_SHELL_PATHS.includes(normalisierePfad(pathname));
}

/** Seiten, die niemals aus einem Cache kommen dürfen (immer Netz). */
export function istImmerFrisch(pathname: string): boolean {
  const pfad = normalisierePfad(pathname);
  return (
    pfad === "/verbinden" ||
    pfad.startsWith("/api/") ||
    pfad.startsWith("/activity") ||
    pfad.startsWith("/tv") ||
    pfad.startsWith("/spiele/")
  );
}
