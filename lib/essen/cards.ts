/** Zustandszeilen der drei Essen-Karten – eine kurze Zeile je Karte. */

export function wochenpackState(input: {
  active: boolean;
  locked: boolean;
  weekFull: boolean;
  revealedCount: number;
  boxLabel: string | null;
}): string {
  if (!input.active) return "Noch nichts gewählt · 7 Züge offen";
  const label = input.boxLabel ?? "Kiste";
  if (input.locked) return `Woche festgelegt · ${label}`;
  if (input.weekFull) return `Woche voll · ${label}`;
  return `${input.revealedCount} von 7 Tagen belegt · ${label}`;
}

export function budgetCardState(input: {
  spentLabel: string;
  savedLabel: string;
  hasBudget: boolean;
}): string {
  if (input.hasBudget) {
    return `${input.spentLabel} ausgegeben · ${input.savedLabel} gespart`;
  }
  return `${input.spentLabel} ausgegeben · Budget offen`;
}

export function rueckblickState(people: readonly { name: string; points: number }[]): string {
  let leader: { name: string; points: number } | null = null;
  for (const person of people) {
    const points = Math.max(0, Math.round(person.points));
    if (!leader || points > leader.points) leader = { name: person.name, points };
  }
  if (!leader || leader.points === 0) return "Noch keine Punkte · Wochenbonus offen";
  return `${leader.name} vorn · ${leader.points} Punkte`;
}
