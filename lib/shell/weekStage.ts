/**
 * Die Wochen-Bühne: der größte offene Punkt in der Mitte, die anderen offenen
 * Punkte daneben – je mit Person. Reine Daten, keine neue Reihenfolge der
 * Rotation; die Woche selbst bleibt unter /woche.
 */
import type { TaskView } from "../haushalt/board";
import type { StageCard } from "./stage";

const IMAGE = {
  src: "/kulissen/wohnzimmer-abend.jpg",
  alt: "Wohnzimmer am Abend mit warmem Licht",
};

export interface WeekStagePerson {
  id: string;
  name: string;
  avatarSeed: string | null;
}

export interface WeekStageInput {
  openTasks: TaskView[];
  people: WeekStagePerson[];
  week: { rangeLabel: string; openCount: number; doneCount: number };
}

function personFor(task: TaskView, people: WeekStagePerson[]): { name: string; seed: string | null } {
  const person = task.assigneeId ? people.find((entry) => entry.id === task.assigneeId) : null;
  return {
    name: task.assigneeName ?? person?.name ?? "Gemeinsam",
    seed: person?.avatarSeed ?? null,
  };
}

function metaFor(task: TaskView): string {
  const points = task.points > 0 ? `${task.points} Punkte` : task.rhythmLabel;
  return task.overdue ? `${points} · überfällig` : points;
}

/** Größter offener Punkt zuerst: überfällig, dann Punkte, dann Name. */
export function weekStageCards(input: WeekStageInput): StageCard[] {
  const sorted = [...input.openTasks].sort(
    (left, right) =>
      Number(right.overdue) - Number(left.overdue) ||
      right.points - left.points ||
      left.title.localeCompare(right.title),
  );
  const cards: StageCard[] = [];
  const main = sorted[0];

  if (main) {
    cards.push({
      id: `week-${main.id}`,
      title: main.title,
      shortTitle: main.title,
      tagline: `${personFor(main, input.people).name} · ${main.areaName}`,
      meta: metaFor(main),
      image: IMAGE,
      href: `/woche#aufgabe-${main.id}`,
      cta: "Erledigt",
      status: main.overdue ? "Überfällig" : "Offen",
      shortStatus: main.overdue ? "Fällig" : "Offen",
      person: personFor(main, input.people),
    });

    for (const task of sorted.slice(1, 4)) {
      cards.push({
        id: `week-${task.id}`,
        title: task.title,
        shortTitle: task.title,
        tagline: `${personFor(task, input.people).name} · ${task.areaName}`,
        meta: metaFor(task),
        image: IMAGE,
        href: `/woche#aufgabe-${task.id}`,
        cta: "Woche öffnen",
        status: task.overdue ? "Überfällig" : null,
        shortStatus: task.overdue ? "Fällig" : undefined,
        person: personFor(task, input.people),
      });
    }
  } else {
    cards.push({
      id: "week-quiet",
      title: "Diese Woche ist nichts offen",
      shortTitle: "Nichts offen",
      tagline: "Alle Aufgaben sind erledigt.",
      meta: input.week.rangeLabel,
      image: IMAGE,
      href: "/woche",
      cta: "Woche öffnen",
      status: null,
    });
  }

  cards.push({
    id: "week-plan",
    title: "Woche",
    shortTitle: "Woche",
    tagline: `${input.week.openCount} offen · ${input.week.doneCount} erledigt`,
    meta: input.week.rangeLabel,
    image: IMAGE,
    href: "/woche",
    cta: "Woche öffnen",
    status: null,
  });

  if (!main) {
    cards.push({
      id: "week-today",
      title: "Heute",
      shortTitle: "Heute",
      tagline: "Was jetzt dran ist.",
      meta: "Bühne öffnen",
      image: IMAGE,
      href: "/",
      cta: "Heute öffnen",
      status: null,
    });
  }

  return cards;
}
