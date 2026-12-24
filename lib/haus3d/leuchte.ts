import type { Haus3dRoom } from "./model";

/**
 * Runde 52: Leuchte je Raum. Die Werte sind reine Zahlen und nur aus der
 * Palette: ruhiges Grundlicht, warmes Licht bei einer Aufgabe, helleres und
 * wärmeres Licht bei mehreren oder heute fälligen Aufgaben.
 */
export const HAUS_LEUCHTE = {
  grund: "#9aa3ad",
  warm: "#c9a227",
  hell: "#f2efe9",
  blendMs: 400,
  grundHelligkeit: 0.16,
  warmHelligkeit: 0.55,
  hellHelligkeit: 0.95,
} as const;

export interface RaumLeuchte {
  /** 0 = Grundlicht, 1 = warm, 2 = hell und warm. */
  stufe: 0 | 1 | 2;
  /** Messwert der Helligkeit (0,16 / 0,55 / 0,95). */
  helligkeit: number;
  farbe: string;
  offen: number;
  heute: boolean;
}

export function raumLeuchte(
  room: Pick<Haus3dRoom, "tasksVisible" | "openCount" | "openTasks" | "tone">,
): RaumLeuchte {
  const sichtbar = room.tasksVisible && room.openCount !== null;
  const offen = sichtbar ? Math.max(0, room.openCount ?? 0) : 0;
  if (offen === 0) {
    return {
      stufe: 0,
      helligkeit: HAUS_LEUCHTE.grundHelligkeit,
      farbe: HAUS_LEUCHTE.grund,
      offen: 0,
      heute: false,
    };
  }
  const heute = room.tone === "overdue" || room.openTasks.some((task) => task.overdue);
  if (heute || offen >= 2) {
    return {
      stufe: 2,
      helligkeit: HAUS_LEUCHTE.hellHelligkeit,
      farbe: HAUS_LEUCHTE.hell,
      offen,
      heute,
    };
  }
  return {
    stufe: 1,
    helligkeit: HAUS_LEUCHTE.warmHelligkeit,
    farbe: HAUS_LEUCHTE.warm,
    offen,
    heute: false,
  };
}
