/**
 * Die Bühne für „Heute": was jetzt dran ist, Müll, Einkauf, Haushalt, Spiele.
 * Reine Funktionen auf echten Daten – die Karten erfinden nichts.
 */
import { GAMES, type GameId } from "../games/types";
import { formatDate, keyToUtc, TIME_ZONE, type DayKey } from "../date";
import { focusRank, type TaskView } from "../haushalt/board";
import type { StageCard, StageImage } from "./stage";

const IMAGE: Record<"task" | "waste" | "shopping" | "house" | "games", StageImage> = {
  task: {
    src: "/kulissen/wohnzimmer-abend.jpg",
    alt: "Wohnzimmer am Abend, warmes Licht auf Sofa und Couchtisch",
  },
  waste: {
    src: "/kulissen/tonnen-nacht.jpg",
    alt: "Mülltonnen an der Straße im Licht einer Laterne",
  },
  shopping: {
    src: "/kulissen/kueche-abend.jpg",
    alt: "Küche am Abend, gedeckter Tisch unter einer warmen Lampe",
  },
  house: {
    src: "/kulissen/wohnzimmer-abend.jpg",
    alt: "Wohnzimmer am Abend, warmes Licht auf Sofa und Couchtisch",
  },
  games: {
    src: "/assets/familieparty/keyart-mainmenu.jpg",
    alt: "Abendliche Stadtansicht mit Weinbergen, Fluss und Figuren auf dem Weg – Keyart zu FamilieParty",
  },
};

export interface TodayWaste {
  /** Gibt es überhaupt einen hinterlegten Rhythmus? */
  configured: boolean;
  next: { labels: string[]; date: DayKey; daysUntil: number } | null;
}

export interface TodayStageInput {
  dayKey: DayKey;
  at: Date;
  tasks: TaskView[];
  people: { name: string; paused: boolean }[];
  rotationName: string | null;
  waste: TodayWaste;
  shopping: { name: string; quantity: string | null }[];
  running: { code: string; game: GameId; title: string; round: number } | null;
  gameCount: number;
  /** Für die fünfte Karte, wenn der Müll selbst die Hauptsache ist. */
  week: { rangeLabel: string; openCount: number };
}

/** „Donnerstag, 10. Dezember · Abend" – der Kontext über das Haus. */
export function formatDayContext(dayKey: DayKey, at: Date): string {
  const day = new Intl.DateTimeFormat("de-DE", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(keyToUtc(dayKey));
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(at);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0") % 24;
  const phase =
    hour < 5 ? "Nacht" : hour < 11 ? "Morgen" : hour < 14 ? "Mittag" : hour < 18 ? "Nachmittag" : hour < 22 ? "Abend" : "Nacht";
  return `${day} · ${phase}`;
}

function openTasks(tasks: TaskView[]): TaskView[] {
  return tasks
    .filter((task) => task.due && !task.completedInPeriod)
    .sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      const rank = focusRank(a) - focusRank(b);
      if (rank !== 0) return rank;
      if (a.points !== b.points) return b.points - a.points;
      return a.title.localeCompare(b.title, "de");
    });
}

function taskCard(task: TaskView): StageCard {
  return {
    id: `task-${task.id}`,
    title: task.title,
    shortTitle: "Aufgabe",
    tagline: `${task.areaName} · ${task.rhythmLabel}`,
    meta: task.points > 0 ? `${task.points} Punkte` : "keine Punkte",
    image: IMAGE.task,
    href: `/heute#aufgabe-${task.id}`,
    cta: "Aufgabe öffnen",
    status: task.overdue ? "Überfällig" : "Heute offen",
    shortStatus: task.overdue ? "Fällig" : "Offen",
  };
}

function wasteCard(waste: TodayWaste): StageCard {
  if (!waste.configured) {
    return {
      id: "waste",
      title: "Müll einrichten",
      shortTitle: "Müll",
      tagline: "Noch kein Rhythmus hinterlegt.",
      meta: "einmal eintragen, dann ist Ruhe",
      image: IMAGE.waste,
      href: "/muell#muell-einstellen",
      cta: "Termin eintragen",
      status: null,
    };
  }
  if (!waste.next) {
    return {
      id: "waste",
      title: "Müll",
      shortTitle: "Müll",
      tagline: "Kein kommender Termin eingetragen.",
      meta: "Plan öffnen",
      image: IMAGE.waste,
      href: "/muell",
      cta: "Müllplan",
      status: null,
    };
  }
  const days = waste.next.daysUntil;
  const when = days <= 0 ? "heute" : days === 1 ? "morgen" : `in ${days} Tagen`;
  return {
    id: "waste",
    title: waste.next.labels.join(" & "),
    shortTitle: "Müll",
    tagline: `Nächster Termin ${formatDate(waste.next.date)}`,
    meta: when,
    image: IMAGE.waste,
    href: "/muell",
    cta: "Müllplan",
    status: days <= 0 ? "Heute" : days === 1 ? "Morgen" : null,
    shortStatus: days <= 0 ? "Heute" : days === 1 ? "Morgen" : undefined,
  };
}

/** Fünf Karten: die Hauptsache zuerst, danach Müll, Einkauf, Haushalt, Spiele. */
export function todayStage(input: TodayStageInput): StageCard[] {
  const open = openTasks(input.tasks);
  const waste = wasteCard(input.waste);
  const wasteSoon = input.waste.next !== null && input.waste.next.daysUntil <= 1;
  const overdue = open.find((task) => task.overdue) ?? null;

  const main: StageCard = overdue
    ? taskCard(overdue)
    : wasteSoon
      ? { ...waste, cta: "Müll bestätigen" }
      : open[0]
        ? taskCard(open[0])
        : {
            id: "quiet",
            title: "Heute ist nichts offen",
            shortTitle: "Heute",
            tagline: "Alle Aufgaben sind erledigt. Der nächste Termin steht im Müllplan.",
            meta: "0 offen",
            image: IMAGE.task,
            href: "/woche",
            cta: "Woche ansehen",
            status: null,
          };

  const shoppingOpen = input.shopping;
  const shoppingCard: StageCard = {
    id: "shopping",
    title: "Einkauf",
    shortTitle: "Einkauf",
    tagline:
      shoppingOpen.length === 0
        ? "Die Liste ist leer."
        : shoppingOpen
            .slice(0, 3)
            .map((item) => (item.quantity ? `${item.name} (${item.quantity})` : item.name))
            .join(", "),
    meta:
      shoppingOpen.length === 0
        ? "nichts offen"
        : shoppingOpen.length === 1
          ? "1 offen"
          : `${shoppingOpen.length} offen`,
    image: IMAGE.shopping,
    href: "/einkauf",
    cta: shoppingOpen.length > 0 ? "Liste öffnen" : "Etwas ergänzen",
    status: null,
  };

  const peopleNames = input.people.map((person) => person.name);
  const houseCard: StageCard = {
    id: "house",
    title: "Haushalt",
    shortTitle: "Haus",
    tagline: peopleNames.length > 0 ? peopleNames.join(", ") : "Niemand aktiv.",
    meta: input.rotationName ? `Rotation: ${input.rotationName}` : `${input.people.length} Personen`,
    image: IMAGE.house,
    href: "/haus",
    cta: "Haus öffnen",
    status: null,
  };

  const gamesCard: StageCard = input.running
    ? {
        id: "games",
        title: input.running.title,
        shortTitle: "Spiele",
        tagline: "Partie läuft.",
        meta: `Runde ${input.running.round}`,
        image: IMAGE.games,
        href: `/spiele/${input.running.game}/${input.running.code}`,
        cta: "Weiter spielen",
        status: `Läuft · Runde ${input.running.round}`,
        shortStatus: "Läuft",
      }
    : {
        id: "games",
        title: "Spieleabend",
        shortTitle: "Spiele",
        tagline: "Am TV spielen, das Handy ist der Controller.",
        meta: `${input.gameCount} Spiele`,
        image: IMAGE.games,
        href: "/bereich/spiele",
        cta: "Spiele öffnen",
        status: null,
      };

  const weekCard: StageCard = {
    id: "week",
    title: "Woche",
    shortTitle: "Woche",
    tagline: input.week.rangeLabel,
    meta: input.week.openCount === 1 ? "1 offen" : `${input.week.openCount} offen`,
    image: IMAGE.house,
    href: "/woche",
    cta: "Woche öffnen",
    status: null,
  };

  // Fünf Karten bleiben fünf: ist der Müll die Hauptsache, rückt die Woche nach.
  const side = main.id === "waste" ? [shoppingCard, houseCard, gamesCard, weekCard] : [waste, shoppingCard, houseCard, gamesCard];
  return [main, ...side];
}

export function runningGameForToday(
  rooms: { code: string; game: GameId; round: number }[],
): TodayStageInput["running"] {
  const room = rooms[0];
  if (!room) return null;
  return {
    code: room.code,
    game: room.game,
    title: GAMES[room.game].title,
    round: Math.max(1, room.round),
  };
}
