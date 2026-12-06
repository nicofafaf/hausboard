/**
 * Serverseitige Uhr. Im Normalbetrieb die echte Zeit; für Prüfungen und
 * Demo-Screenshots lässt sich der Zeitpunkt über HB_NOW fest einstellen.
 * Der Browser rechnet nie mit – alle Erinnerungen entstehen auf dem Server.
 */
export function now(): Date {
  const raw = process.env.HB_NOW;
  if (raw) {
    const parsed = new Date(raw);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}
