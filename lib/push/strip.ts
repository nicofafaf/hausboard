/**
 * Derselbe Satz wie die Push-Nachricht, nur als ruhiger Streifen beim Öffnen.
 * Eine Zeile, eine Zielseite. Die Oberfläche blendet sie aus, sobald dieses
 * GerätPush bekommt – so steht nichts doppelt auf dem Bildschirm.
 */
import { buildPushDrafts } from "./notifications";

export interface ReminderStrip {
  text: string;
  href: string;
}

export function buildReminderStrip(input: {
  dayKey: string;
  pendingFrom?: string | null;
  wasteTomorrow?: string[];
  openTaskCount?: number;
  weekPackMine?: boolean;
}): ReminderStrip | null {
  // Die Zahl offener Aufgaben steht schon in der Kopfzeile; der Streifen
  // bringt nur, was dort nicht steht – sonst stünde alles doppelt.
  const draft = buildPushDrafts(input, ["confirm", "waste", "weekpack"])[0];
  return draft ? { text: draft.body, href: draft.url } : null;
}
