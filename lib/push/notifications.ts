/**
 * Kurze Push-Texte. Kein Aufgaben-Titel, keine privaten Details – eine
 * Benachrichtigung steht auf dem Sperrbildschirm. Jeder Anlass hat genau
 * einen Satz und eine Zielseite.
 */
import type { PushKind } from "./prefs";

export interface PushDraft {
  kind: PushKind;
  title: string;
  body: string;
  tag: string;
  url: string;
}

export interface PushInputs {
  dayKey: string;
  /** Name der Person, die auf Bestätigung wartet (erste offene Meldung). */
  pendingFrom?: string | null;
  /** Müllarten, die morgen raus müssen. */
  wasteTomorrow?: string[];
  /** Offene Aufgaben dieser Person (heute + überfällig). */
  openTaskCount?: number;
  /** Gehört dieser Person das Wochenpack der kommenden Woche? */
  weekPackMine?: boolean;
  /** Montag: das Essens-Wochenpack ist da. */
  mealPackReady?: boolean;
  /** Montag: die Einkaufsliste aus dem Pack ist fertig. */
  shoppingReady?: boolean;
  /** Sonntag und die Woche hat schon Einträge. */
  reviewReady?: boolean;
  /** Heute: Geburtstag, Jahrestag oder Haus-Tag (ein Satz, alle zusammen). */
  daysToday?: string | null;
}

function wasteLine(labels: string[] | undefined): string | null {
  const unique = [...new Set((labels ?? []).map((label) => label.trim()).filter(Boolean))];
  if (unique.length === 0) return null;
  return `Morgen ${unique.join(" + ")}`;
}

export function buildPushDrafts(input: PushInputs, kinds: PushKind[]): PushDraft[] {
  const drafts: PushDraft[] = [];
  const day = input.dayKey;

  // Der Tag selbst kommt zuerst und hängt nur an „Erinnerungen an“,
  // nicht an den vier Abend-Anlässen.
  if (input.daysToday) {
    drafts.push({
      kind: "days",
      title: "HausBoard",
      body: input.daysToday,
      tag: `hb-days-${day}`,
      url: "/tage",
    });
  }

  if (kinds.includes("confirm") && input.pendingFrom) {
    drafts.push({
      kind: "confirm",
      title: "HausBoard",
      body: `${input.pendingFrom} wartet auf deine Bestätigung`,
      tag: `hb-confirm-${day}`,
      url: "/bestaetigen",
    });
  }

  const waste = wasteLine(input.wasteTomorrow);
  if (kinds.includes("waste") && waste) {
    drafts.push({
      kind: "waste",
      title: "HausBoard",
      body: waste,
      tag: `hb-waste-${day}`,
      url: "/muell",
    });
  }

  const open = Math.max(0, input.openTaskCount ?? 0);
  if (kinds.includes("tasks") && open > 0) {
    drafts.push({
      kind: "tasks",
      title: "HausBoard",
      body: open === 1 ? "1 Aufgabe offen" : `${open} Aufgaben offen`,
      tag: `hb-tasks-${day}`,
      url: "/meine",
    });
  }

  if (kinds.includes("weekpack") && input.weekPackMine) {
    drafts.push({
      kind: "weekpack",
      title: "HausBoard",
      body: "Dein Wochenpack ist da",
      tag: `hb-weekpack-${day}`,
      url: "/woche",
    });
  }

  if (kinds.includes("mealpack") && input.mealPackReady) {
    drafts.push({
      kind: "mealpack",
      title: "HausBoard",
      body: "Neues Wochenpack ist da",
      tag: `hb-mealpack-${day}`,
      url: "/woche/pack",
    });
  }

  if (kinds.includes("shopping") && input.shoppingReady) {
    drafts.push({
      kind: "shopping",
      title: "HausBoard",
      body: "Einkaufsliste fertig",
      tag: `hb-shopping-${day}`,
      url: "/einkauf",
    });
  }

  if (kinds.includes("review") && input.reviewReady) {
    drafts.push({
      kind: "review",
      title: "HausBoard",
      body: "Wochenrückblick ist da",
      tag: `hb-review-${day}`,
      url: "/rueckblick",
    });
  }

  return drafts;
}
