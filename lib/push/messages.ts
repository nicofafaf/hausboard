/**
 * Push-Texte und das Zeitfenster. Bewusst ohne Aufgaben-Titel und ohne
 * private Details: Eine Benachrichtigung landet auf dem Sperrbildschirm.
 */
import type { ReminderKind } from "../haushalt/reminders";

export const PUSH_START_MINUTE = 18 * 60;
/** Ab 21:00 keine Push-Nachrichten mehr – auch nicht am Wochenstart. */
export const PUSH_END_MINUTE = 21 * 60;

export function isPushWindow(minuteOfDay: number): boolean {
  return minuteOfDay >= PUSH_START_MINUTE && minuteOfDay < PUSH_END_MINUTE;
}

export interface PushMessage {
  title: string;
  body: string;
  tag: string;
  url: string;
}

export interface PushMessageInput {
  kind: ReminderKind;
  dayKey: string;
  /** Nur beim Tagesabschluss: Anzahl der offenen Dinge dieser Person. */
  openCount?: number;
  /** Nur beim Wochenstart: Name der kommenden Rotationsperson. */
  assigneeName?: string | null;
  /** Müllarten, die morgen raus müssen; werden an dieselbe Nachricht gehängt. */
  wasteTomorrow?: string[];
}

function wasteLine(labels: string[] | undefined): string | null {
  const unique = [...new Set((labels ?? []).map((label) => label.trim()).filter(Boolean))];
  if (unique.length === 0) return null;
  return `Morgen: ${unique.join(" + ")} rausstellen.`;
}

export function buildPushMessage(input: PushMessageInput): PushMessage {
  const waste = wasteLine(input.wasteTomorrow);

  if (input.kind === "wochenstart") {
    const base = input.assigneeName
      ? `Nächste Woche ist ${input.assigneeName} dran.`
      : "Die neue Woche steht an.";
    return {
      title: "HausBoard · Wochenstart",
      body: waste ? `${base} ${waste}` : base,
      tag: `hb-week-${input.dayKey}`,
      url: "/woche",
    };
  }

  const count = Math.max(0, input.openCount ?? 0);
  if (count === 0 && waste) {
    return {
      title: "HausBoard · Müll",
      body: waste,
      tag: `hb-day-${input.dayKey}`,
      url: "/muell",
    };
  }

  const taskLine =
    count === 0
      ? "Alles erledigt für heute."
      : count === 1
        ? "Ein Ding wartet noch auf dich."
        : `${count} Dinge warten noch auf dich.`;
  return {
    title: "HausBoard · Tagesabschluss",
    body: waste ? `${taskLine} ${waste}` : taskLine,
    tag: `hb-day-${input.dayKey}`,
    url: "/",
  };
}
