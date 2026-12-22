/**
 * Startbild „Heute“: reine Logik für Held, vier Kacheln und drei Streifen.
 * Keine Datenbank, keine Uhr – alles kommt von außen, damit es prüfbar bleibt.
 */
import { GAMES, GAME_IDS } from "../games/types";
import { keyToUtc, type DayKey } from "../date";
import type { TaskView } from "../haushalt/board";
import { buildWahrheit } from "../haushalt/wahrheit";
import type { CompletionRecord, PersonRecord } from "../types";

export interface StartTask {
  id: string;
  title: string;
  areaName: string;
  overdue: boolean;
}

export interface StartWaste {
  /** „Gelber Sack & Papier“ oder null, wenn kein Termin ansteht. */
  label: string | null;
  /** 0 = heute, 1 = morgen, null = kein Termin. */
  daysUntil: number | null;
}

export interface StartMeal {
  name: string;
  /** 0 = Montag … 6 = Sonntag. */
  dayIndex: number;
}

export interface StartInput {
  dayKey: DayKey;
  tasks: StartTask[];
  tasksOpen: number;
  waste: StartWaste;
  pendingCount: number;
  shoppingOpen: number;
  mealOpen: number;
  meals: StartMeal[];
  running: { title: string; round: number } | null;
  gameCount: number;
  /** Ab 19:00 kommt die Abend-Kachel dazu, mit den offenen Punkten. */
  evening: { started: boolean; points: number };
}

export interface StartHero {
  title: string;
  hint: string;
  href: string;
}

export interface StartFigures {
  /** Offene Pflichtaufgaben im Haushalt. */
  openCount: number;
  /** Punkte der offenen Pflichtaufgaben. */
  openPoints: number;
  /** Diese Woche verdiente Punkte. */
  weekPoints: number;
}

/** Zahl und Punkte der Startseite aus derselben Wahrheit wie /haus und /woche. */
export function startFigures(input: {
  people: PersonRecord[];
  completions: CompletionRecord[];
  tasks: TaskView[];
  dayKey: DayKey;
}): StartFigures {
  const wahrheit = buildWahrheit(input);
  return {
    openCount: wahrheit.open.count,
    openPoints: wahrheit.open.points,
    weekPoints: wahrheit.people.reduce((sum, person) => sum + person.points, 0),
  };
}

/** „29 offen · 62 Punkte offen“ – die Zahl nennt auch die Punkte. */
export function startOpenLabel(figures: StartFigures): string {
  if (figures.openCount === 0) return "nichts offen";
  if (figures.openPoints <= 0) return `${figures.openCount} offen`;
  return `${figures.openCount} offen · ${figures.openPoints} ${
    figures.openPoints === 1 ? "Punkt" : "Punkte"
  } offen`;
}

export type StartTileId = "haushalt" | "essen" | "spiele" | "einkauf" | "abend";

export interface StartTile {
  id: StartTileId;
  label: string;
  value: number;
  unit: string;
  href: string;
  active: boolean;
}

export interface StripCard {
  id: string;
  title: string;
  meta: string;
  href: string;
}

export interface StartStrip {
  id: "heute" | "essen" | "spiele";
  title: string;
  cards: StripCard[];
}

const DAY_NAMES = [
  "Sonntag",
  "Montag",
  "Dienstag",
  "Mittwoch",
  "Donnerstag",
  "Freitag",
  "Samstag",
];

const DAY_SHORT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

/** „Samstag“ – ohne Komma, ohne Datum. */
export function weekdayName(dayKey: DayKey): string {
  return DAY_NAMES[keyToUtc(dayKey).getUTCDay()];
}

/** „Mo“ … „So“ für den Wochenplan; 0 ist Montag. */
export function dayShort(dayIndex: number): string {
  return DAY_SHORT[((dayIndex % 7) + 7) % 7];
}

function wasteWhen(daysUntil: number): string {
  return daysUntil <= 0 ? "heute" : daysUntil === 1 ? "morgen" : `in ${daysUntil} Tagen`;
}

/**
 * Der wichtigste offene Punkt in Klartext: Termin heute oder morgen zuerst,
 * dann überfällig, dann heute, dann Bestätigungen, dann Einkauf. So kommt
 * „Müll raus“ durch, wenn er wirklich dran ist – nicht der längste Text.
 */
export function startHero(input: StartInput): StartHero {
  if (input.waste.daysUntil !== null && input.waste.daysUntil <= 1) {
    return {
      title: "Müll raus",
      hint: input.waste.label
        ? `${input.waste.label} · ${wasteWhen(input.waste.daysUntil)}`
        : wasteWhen(input.waste.daysUntil),
      href: "/muell",
    };
  }

  const overdue = input.tasks.find((task) => task.overdue);
  if (overdue) {
    return {
      title: overdue.title,
      hint: `${overdue.areaName} · überfällig`,
      href: `/meine#aufgabe-${overdue.id}`,
    };
  }

  const today = input.tasks[0];
  if (today) {
    return {
      title: today.title,
      hint: `${today.areaName} · heute`,
      href: `/meine#aufgabe-${today.id}`,
    };
  }

  if (input.pendingCount > 0) {
    return {
      title: input.pendingCount === 1 ? "1 bestätigen" : `${input.pendingCount} bestätigen`,
      hint: "wartet auf dich",
      href: "/bestaetigen",
    };
  }

  if (input.shoppingOpen > 0) {
    return {
      title: "Einkauf",
      hint: `${input.shoppingOpen} ${input.shoppingOpen === 1 ? "Artikel" : "Artikel"} offen`,
      href: "/einkauf",
    };
  }

  return { title: "Nichts offen", hint: "Der Tag ist frei.", href: "/woche" };
}

/** Vier Kacheln; genau eine trägt Licht und Messingrand. */
export function startTiles(input: StartInput): StartTile[] {
  const hero = startHero(input);
  const active: StartTileId =
    hero.href.startsWith("/einkauf")
      ? "einkauf"
      : hero.href.startsWith("/muell") ||
          hero.href.startsWith("/meine") ||
          hero.href.startsWith("/bestaetigen")
        ? "haushalt"
        : input.mealOpen > 0
          ? "essen"
          : "spiele";

  const tiles: StartTile[] = [
    {
      id: "haushalt",
      label: "Haushalt",
      value: input.tasksOpen,
      unit: "offen",
      href: "/meine",
      active: active === "haushalt",
    },
    {
      id: "essen",
      label: "Essen",
      value: input.mealOpen,
      unit: "diese Woche",
      href: "/essen",
      active: active === "essen",
    },
    {
      id: "spiele",
      label: "Spiele",
      value: input.running ? 1 : input.gameCount,
      unit: input.running ? "läuft" : "bereit",
      href: "/bereich/spiele",
      active: active === "spiele",
    },
    {
      id: "einkauf",
      label: "Einkauf",
      value: input.shoppingOpen,
      unit: "offen",
      href: "/einkauf",
      active: active === "einkauf",
    },
  ];

  // Ab 19:00 eine Kachel mehr; vorher bleibt das Startbild bei vier.
  if (input.evening.started) {
    tiles.push({
      id: "abend",
      label: "Abend",
      value: input.evening.points,
      unit: "Punkte offen",
      href: "/abend",
      active: false,
    });
  }

  return tiles;
}

/** Drei Streifen: Heute, Essen, Spiele. Jeder hat mindestens eine Karte. */
export function startStrips(input: StartInput): StartStrip[] {
  const heute: StripCard[] = input.tasks.slice(0, 3).map((task) => ({
    id: `task-${task.id}`,
    title: task.title,
    meta: `${task.areaName}${task.overdue ? " · überfällig" : " · heute"}`,
    href: `/meine#aufgabe-${task.id}`,
  }));

  if (input.waste.daysUntil !== null) {
    heute.push({
      id: "waste",
      title: "Müll",
      meta: input.waste.label
        ? `${input.waste.label} · ${wasteWhen(input.waste.daysUntil)}`
        : wasteWhen(input.waste.daysUntil),
      href: "/muell",
    });
  }

  if (input.pendingCount > 0) {
    heute.push({
      id: "confirm",
      title: "Bestätigen",
      meta: input.pendingCount === 1 ? "1 offen" : `${input.pendingCount} offen`,
      href: "/bestaetigen",
    });
  }

  if (heute.length === 0) {
    heute.push({ id: "quiet", title: "Nichts offen", meta: "Alles erledigt", href: "/woche" });
  }

  const essen: StripCard[] = input.meals.slice(0, 4).map((meal, index) => ({
    id: `meal-${index}`,
    title: meal.name,
    meta: `${dayShort(meal.dayIndex)} · diese Woche`,
    href: "/essen",
  }));

  if (essen.length === 0) {
    essen.push({
      id: "meal-open",
      title: "Wochenpack",
      meta: `${input.mealOpen} ${input.mealOpen === 1 ? "Gericht" : "Gerichte"} offen`,
      href: "/essen",
    });
  }

  const spiele: StripCard[] = GAME_IDS.map((id) => ({
    id: `game-${id}`,
    title: GAMES[id].title,
    meta: GAMES[id].duration,
    href: `/spiele/${id}`,
  }));

  return [
    { id: "heute", title: "Heute", cards: heute },
    { id: "essen", title: "Essen", cards: essen },
    { id: "spiele", title: "Spiele", cards: spiele },
  ];
}
