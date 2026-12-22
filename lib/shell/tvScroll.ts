/**
 * Reine Regeln für die Fernbedienung am TV: Geräteerkennung, Scrollschritt,
 * Grenzen und Fokusführung. Die Komponente `TvScroll` setzt sie im Browser um.
 * Kein DOM hier, damit jede Regel einzeln prüfbar bleibt.
 */

/** Ab dieser Breite gilt ein großer Bildschirm im Haus als TV (wie im CSS). */
export const TV_BREAKPOINT = 1000;

/** Ein Pfeildruck scrollt 60 % der sichtbaren Höhe, Blättertasten volle Höhe. */
export const ARROW_STEP_RATIO = 0.6;

export type TvScrollDirection = "down" | "up";

/** Browser-Kennzeichen typischer Fernseher (Sony BRAVIA, Tizen, webOS …). */
const TV_USER_AGENT =
  /SmartTV|Smart-TV|GoogleTV|Google TV|Android TV|BRAVIA|Tizen|Web0S|webOS|HbbTV|NetCast|Roku|AppleTV|AFT[A-Z0-9]/i;

export function isTvUserAgent(userAgent: string): boolean {
  return TV_USER_AGENT.test(userAgent);
}

/**
 * Läuft der Browser auf einem Fernseher? Entweder am Gerätekennzeichen
 * erkennbar oder ein großer Bildschirm ohne feinen Zeiger (nur Fernbedienung).
 * Ein Desktop mit Maus und Tastatur bleibt außen vor, ein Handy auch.
 */
export function isTvBrowser(input: {
  userAgent: string;
  width: number;
  finePointer: boolean;
}): boolean {
  if (isTvUserAgent(input.userAgent)) return true;
  return input.width >= TV_BREAKPOINT && !input.finePointer;
}

/** Pfeil runter/hoch und Bild runter/hoch scrollen; alles andere nicht. */
export function tvScrollIntent(key: string): TvScrollDirection | null {
  if (key === "ArrowDown" || key === "PageDown") return "down";
  if (key === "ArrowUp" || key === "PageUp") return "up";
  return null;
}

/** Weg eines Tastendrucks in Pixeln: Pfeil 60 % der Höhe, Blättertaste voll. */
export function tvScrollStep(key: string, viewportHeight: number): number {
  if (!Number.isFinite(viewportHeight) || viewportHeight <= 0) return 0;
  if (key === "PageDown" || key === "PageUp") return Math.round(viewportHeight);
  if (key === "ArrowDown" || key === "ArrowUp") return Math.round(viewportHeight * ARROW_STEP_RATIO);
  return 0;
}

/**
 * Ziel der Scrollposition, an den Enden begrenzt. `moved` ist false, wenn
 * die Seite schon am Rand steht – dann wandert der Fokus weiter.
 */
export function tvScrollTarget(
  scrollTop: number,
  step: number,
  maxScroll: number,
  direction: TvScrollDirection,
): { top: number; moved: boolean } {
  const max = Number.isFinite(maxScroll) ? Math.max(0, maxScroll) : 0;
  const start = Number.isFinite(scrollTop) ? Math.min(Math.max(0, scrollTop), max) : 0;
  const distance = Number.isFinite(step) && step > 0 ? step : 0;
  const raw = direction === "down" ? start + distance : start - distance;
  const top = Math.min(max, Math.max(0, raw));
  const moved = Math.abs(top - start) >= 1;
  return moved ? { top, moved: true } : { top: start, moved: false };
}

/**
 * Nächstes sichtbares Bedienziel am Rand: weiter in DOM-Reihenfolge, ohne
 * Umlauf. Ohne Fokus beginnt es unten beim ersten und oben beim letzten Ziel.
 */
export function pickFocusIndex(
  count: number,
  currentIndex: number,
  direction: TvScrollDirection,
): number {
  if (!Number.isFinite(count) || count <= 0) return -1;
  if (currentIndex < 0) return direction === "down" ? 0 : count - 1;
  if (direction === "down") return currentIndex + 1 < count ? currentIndex + 1 : -1;
  return currentIndex - 1 >= 0 ? currentIndex - 1 : -1;
}

/**
 * Bleibt ein Element nach dem Scrollen im sichtbaren Bereich? `delta` ist
 * der Scrollweg (positiv = Inhalt wandert nach oben).
 */
export function staysInView(input: {
  top: number;
  bottom: number;
  viewTop: number;
  viewBottom: number;
  delta: number;
}): boolean {
  const top = input.top - input.delta;
  const bottom = input.bottom - input.delta;
  return bottom > input.viewTop + 1 && top < input.viewBottom - 1;
}
