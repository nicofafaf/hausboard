/**
 * Die Abendnachricht: ein Satz, eine Zahl, ein Ziel. Reine Rechnung – die Uhr
 * und die offenen Aufgaben kommen von außen.
 */
import type { EveningRow } from "../haushalt/evening";
import type { PushDraft } from "./notifications";

/** 19:00 in Europe/Berlin, als Minuten seit Mitternacht. */
export const EVENING_MINUTE = 19 * 60;

export function isEveningTime(minuteOfDay: number): boolean {
  return minuteOfDay === EVENING_MINUTE;
}

/**
 * „Noch 5 offen. 2 müssen heute weg.“ Wer nichts offen hat, bekommt nichts.
 */
export function eveningPushText(openCount: number, mustCount: number): string | null {
  if (openCount <= 0) return null;
  if (mustCount <= 0) return `Noch ${openCount} offen. Keine muss heute weg.`;
  return `Noch ${openCount} offen. ${mustCount} ${
    mustCount === 1 ? "muss" : "müssen"
  } heute weg.`;
}

/** W5 P3: kurzer Zusatz an Spieleabend-Tagen. */
export const SPIELEABEND_HINWEIS = "Spieleabend heute.";

/** Fertige Nachricht für eine Person – oder null, wenn nichts offen ist. */
export function eveningDraft(
  rows: EveningRow[],
  dayKey: string,
  spieleabend = false,
): PushDraft | null {
  const mustCount = rows.filter((row) => row.mustToday).length;
  const text = eveningPushText(rows.length, mustCount);
  if (!text) {
    if (!spieleabend) return null;
    return {
      kind: "tasks",
      title: "HausBoard",
      body: SPIELEABEND_HINWEIS,
      tag: `hb-evening-${dayKey}`,
      url: "/",
    };
  }
  return {
    kind: "tasks",
    title: "HausBoard",
    body: spieleabend ? `${text} ${SPIELEABEND_HINWEIS}` : text,
    tag: `hb-evening-${dayKey}`,
    url: "/",
  };
}
