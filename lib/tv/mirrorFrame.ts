/**
 * Der Spiegel am Handy zeigt die echte TV-Seite in einem iframe (?spiegel=1).
 * Dort läuft die Oberfläche, aber der Spiegel darf nicht als zweiter Fernseher
 * gelten: keine Präsenz, keine Meldungen, keine Navigation, kein Ruhebildschirm.
 */
export function isTvMirrorFrame(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return new URLSearchParams(window.location.search).get("spiegel") === "1";
  } catch {
    return false;
  }
}
