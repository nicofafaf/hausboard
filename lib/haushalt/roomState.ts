export type RoomStateKey = "today" | "open" | "quiet" | "private";

export interface RoomState {
  key: RoomStateKey;
  label: string;
}

/**
 * Der eine Zustand einer Raumkachel: heute fällig, offen, alles ruhig oder
 * privat. Private Räume ohne Einsicht bleiben als „Privat“ ehrlich.
 */
export function roomState(input: {
  tasksVisible: boolean;
  openCount: number;
  dueToday?: boolean;
}): RoomState {
  if (!input.tasksVisible) return { key: "private", label: "Privat" };
  if (input.openCount <= 0) return { key: "quiet", label: "Alles ruhig" };
  if (input.dueToday) return { key: "today", label: "Heute fällig" };
  return { key: "open", label: `${input.openCount} offen` };
}
