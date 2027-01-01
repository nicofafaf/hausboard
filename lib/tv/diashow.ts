/**
 * W2-Dia-Show am TV: reine Bausteine und Server-Lader für /tv.
 * Sechs Folientypen in fester Reihenfolge, am Sonntag zusätzlich der
 * Sonntagsrückblick aus der gespeicherten Wochenstatistik.
 */
import {
  addDays,
  diffDays,
  formatLongDate,
  todayKey,
  weekdayIndex,
  weekdayShort,
  type DayKey,
} from "@/lib/date";
import { buildTaskViews, type TaskView } from "@/lib/haushalt/board";
import { ladeRueckblick, sichereWochenStatistik, ladeWochenStatistik } from "@/lib/haushalt/wochenStatistik";
import { residents } from "@/lib/haushalt/residents";
import { listJokersBetween, loadSnapshot } from "@/lib/repo";
import { loadTvOverview } from "@/lib/tv/overviewServer";
import type { TvOverviewData } from "@/lib/tv/overview";
import { startOfIsoWeek, endOfIsoWeek } from "@/lib/date";
import { buildWeekSummary } from "@/lib/haushalt/weekSummary";
import type { PersonRecord } from "@/lib/types";
import { figurAusPerson, type FigurWerte } from "@/lib/figur";
import { buildTagesansage, istSpielabendTag, type Tagesansage } from "@/lib/tv/tagesansage";
import { ladeSpieleabendTage, SPIELEABEND_STANDARD } from "@/lib/haushalt/spieleabend";
import { ladeZuhause } from "@/lib/tv/zuhause";
import { urlaubZeilen, type UrlaubZeile } from "@/lib/haushalt/urlaub";
import { ladeWochenplan, wochenplanHeute as planFuerHeute } from "@/lib/haushalt/wochenplan";
import { ladeTagesessen, type Tagesessen } from "@/lib/tv/tagesessen";
import { waehleFotos, type DiaFoto } from "@/lib/tv/diashowFotos";

export type DiaSlideId =
  | "wer-was"
  | "was-kommt"
  | "heute-im-haus"
  | "gemeinsam"
  | "rueckblick"
  | "ruhiges-bild"
  | "uhr";

export const DIA_SLIDE_MS = 12_000;
export const DIA_FADE_MS = 600;
export const DIA_PAUSE_MS = 600_000;

export interface DiaTaskRow {
  id: string;
  title: string;
  room: string;
  dueLabel: string;
  overdue: boolean;
}

export interface DiaColumn {
  id: string;
  name: string;
  tasks: DiaTaskRow[];
}

export interface DiaHomePerson {
  id: string;
  name: string;
  /** Welle W3: dieselbe Figur wie in der Werkstatt. */
  figur: FigurWerte;
}

export interface DiaTermin {
  dateLabel: string;
  title: string;
  extra: string;
  daysUntil: number;
}

export interface DiaShared {
  id: string;
  title: string;
  points: number;
  personName: string | null;
  personId: string | null;
  figur: FigurWerte;
}

export interface DiaRueckblick {
  weekKey: string;
  totalDone: number;
  totalPoints: number;
  totalTaler: number;
  topName: string | null;
  people: Array<{ personId: string; name: string; done: number; points: number; streak: number }>;
  nextWeek: string[];
}

export interface DiaData {
  dayKey: DayKey;
  dateLong: string;
  weekdayDate: string;
  isSunday: boolean;
  columns: DiaColumn[];
  todayTasks: DiaTaskRow[];
  home: DiaHomePerson[];
  foodLines: string[];
  openCount: number;
  overdueCount: number;
  termine: DiaTermin[];
  shared: DiaShared[];
  image: string;
  nextTermin: string | null;
  rueckblick: DiaRueckblick | null;
  /** W4 P2: kurze, große Ansage-Zeile für den Tag. */
  ansage: Tagesansage;
  /** W4 P5: heutiges Gericht aus dem Wochenpack als große Karte. */
  tagesessen: Tagesessen | null;
  /** W4 P1: alle Haushaltsfiguren für die Begrüßung am TV. */
  figuren: DiaHomePerson[];
  /** W5 P8: ruhige Zeile „im Urlaub" für abwesende Personen. */
  urlaub: UrlaubZeile[];
  /** W5 P11: Hauptaufgabe für heute aus dem Wochenplan. */
  wochenplanHeute: string | null;
  /** W6 P9: angehängte Fotos, höchstens eines je Person. */
  fotos: DiaFoto[];
}

const FIXED_COLUMNS = ["Nico", "Selina", "Lukas"];

function dueLabel(task: TaskView): string {
  if (task.overdue) return "überfällig";
  if (task.due) return "heute";
  return task.rhythmLabel;
}

function toRow(task: TaskView): DiaTaskRow {
  return {
    id: task.id,
    title: task.title,
    room: task.areaName,
    dueLabel: dueLabel(task),
    overdue: task.overdue,
  };
}

/** Kurzer Aufgabentitel für die Ansage: höchstens 34 Zeichen, ein Zeilenende. */
function shortTaskTitle(title: string): string {
  const clean = title.replace(/\s+/g, " ").trim();
  return clean.length <= 34 ? clean : `${clean.slice(0, 31).trimEnd()}…`;
}

function openTasks(tasks: TaskView[]): TaskView[] {
  return tasks.filter((task) => !task.completedInPeriod && task.status !== "pending" && !task.voluntary);
}

/** Spalten für „Wer hat was“: Nico, Selina, Lukas in fester Ordnung. */
function buildColumns(tasks: TaskView[], people: PersonRecord[], guestId: string | null): DiaColumn[] {
  const active = residents(people);
  let chosen: PersonRecord[] = FIXED_COLUMNS.map((name) => active.find((person) => person.name === name)).filter(
    (person): person is PersonRecord => Boolean(person),
  );
  if (guestId) {
    const guest = active.find((person) => person.id === guestId);
    chosen = guest ? [guest] : [];
  } else if (chosen.length === 0) {
    chosen = [...active]
      .sort((a, b) => (a.rotationOrder ?? 99) - (b.rotationOrder ?? 99) || a.name.localeCompare(b.name, "de"))
      .slice(0, 3);
  }
  return chosen.map((person) => {
    const own = openTasks(tasks).filter((task) => task.assigneeId === person.id);
    const sorted = [...own].sort(
      (a, b) =>
        Number(b.overdue) - Number(a.overdue) ||
        Number(b.due) - Number(a.due) ||
        a.title.localeCompare(b.title, "de"),
    );
    return {
      id: person.id,
      name: person.name,
      tasks: sorted.slice(0, 4).map(toRow),
    };
  });
}

function buildTermine(overview: TvOverviewData, dayKey: DayKey): DiaTermin[] {
  const seen = new Set<string>();
  const rows: DiaTermin[] = [];
  for (const pickup of [...overview.waste.nextPickups, ...overview.waste.upcoming]) {
    const key = `${pickup.kind}|${pickup.date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const daysUntil = diffDays(dayKey, pickup.date);
    if (daysUntil < 0 || daysUntil > 14) continue;
    rows.push({
      dateLabel: `${weekdayShort(pickup.date)} ${pickup.date.slice(8, 10)}.${pickup.date.slice(5, 7)}.`,
      title: pickup.label,
      extra: pickup.when || "Abholung",
      daysUntil,
    });
  }
  return rows.sort((a, b) => a.daysUntil - b.daysUntil).slice(0, 4);
}

function foodLinesFor(overview: TvOverviewData, dayKey: DayKey): string[] {
  const label = `${dayKey.slice(8, 10)}.${dayKey.slice(5, 7)}.`;
  const today = overview.food.meals.find((meal) => meal.dateLabel === label && !meal.hidden);
  if (!today) return [];
  const name = today.name.trim();
  if (!name) return [];
  // Bis zwei Zeilen: am Komma oder „ mit “ trennen.
  const split = name.split(/,| mit /i).map((part) => part.trim()).filter(Boolean);
  if (split.length <= 1) return [name];
  return [split[0], split.slice(1).join(" mit ")];
}

export interface LoadDiashowOptions {
  /** Gast: sieht nur eigenes und gemeinsames. */
  guestId?: string | null;
}

export async function loadTvDiashow(dayKey: DayKey = todayKey(), options: LoadDiashowOptions = {}): Promise<DiaData> {
  const guestId = options.guestId ?? null;
  // Übersicht und Snapshot parallel laden: die Übersicht holt ihren Snapshot
  // selbst; nacheinander verdoppelte das die Wartezeit beim Öffnen von /tv.
  const [overview, snapshot] = await Promise.all([
    loadTvOverview(dayKey),
    loadSnapshot(dayKey).catch(() => null),
  ]);
  const people = snapshot?.people ?? [];
  const pauses = snapshot?.pauses ?? [];
  let tasks: TaskView[] = [];
  if (snapshot) {
    try {
      tasks = buildTaskViews(snapshot);
    } catch {
      tasks = [];
    }
  }
  const visibleTasks = guestId
    ? tasks.filter(
        (task) =>
          task.scope === "SHARED" ||
          task.assigneeId === guestId ||
          task.ownerIds.includes(guestId),
      )
    : tasks;
  const open = openTasks(visibleTasks);
  const overdueCount = open.filter((task) => task.overdue).length;

  const columns = buildColumns(visibleTasks, people, guestId);
  // W4 P4: Wer ist zuhause – die bestehende Anwesenheit (frische Sitzungen).
  let home: DiaHomePerson[] = [];
  try {
    home = await ladeZuhause(dayKey, Date.now(), guestId);
  } catch {
    home = [];
  }
  // W4 P5: Tagesessen aus dem Wochenpack.
  const tagesessen = await ladeTagesessen(dayKey);
  // W5 P11: Hauptaufgabe für heute aus dem Wochenplan.
  let heutigeHauptaufgabe: string | null = null;
  try {
    heutigeHauptaufgabe = planFuerHeute(await ladeWochenplan(), dayKey);
  } catch {
    heutigeHauptaufgabe = null;
  }
  // W5 P3: Spieleabend am eingestellten Wochentag.
  const spieleabendTage = (await ladeSpieleabendTage()) ?? [...SPIELEABEND_STANDARD];
  // W5 P8: Abwesende (Urlaub, krank, unterwegs) als ruhige Zeile.
  const urlaub: UrlaubZeile[] = guestId
    ? urlaubZeilen(pauses, residents(people).filter((person) => person.id === guestId), dayKey)
    : urlaubZeilen(pauses, residents(people), dayKey);
  // W4 P1: Begrüßung am TV mit allen Haushaltsfiguren.
  const figuren: DiaHomePerson[] = (guestId ? people.filter((person) => person.id === guestId) : residents(people))
    .slice(0, 6)
    .map((person) => ({ id: person.id, name: person.name, figur: figurAusPerson(person) }));

  // W6 P9: Fotos der Bewohner (oder des Gastes), höchstens eines je Person.
  let fotos: DiaFoto[] = [];
  try {
    fotos = waehleFotos(guestId ? people.filter((person) => person.id === guestId) : residents(people));
  } catch {
    fotos = [];
  }

  const heuteRows = guestId
    ? open.filter((task) => task.assigneeId === guestId || task.ownerIds.includes(guestId))
    : open;
  const todaySorted = [...heuteRows].sort(
    (a, b) =>
      Number(b.overdue) - Number(a.overdue) ||
      Number(b.due) - Number(a.due) ||
      a.title.localeCompare(b.title, "de"),
  );

  const fallbackPersonId = residents(people)[0]?.id ?? null;
  const personNameById = new Map(residents(people).map((person) => [person.id, person.name]));
  const personById = new Map(people.map((person) => [person.id, person]));
  const figurFuer = (id: string | null): FigurWerte => figurAusPerson(id ? personById.get(id) ?? null : null);
  const shared: DiaShared[] = open
    .filter((task) => task.scope === "SHARED" || task.ownerIds.length > 1)
    .sort(
      (a, b) =>
        Number(b.overdue) - Number(a.overdue) ||
        Number(b.due) - Number(a.due) ||
        a.title.localeCompare(b.title, "de"),
    )
    .slice(0, 5)
    .map((task) => {
      const personId = task.assigneeId ?? task.ownerIds[0] ?? fallbackPersonId;
      return {
        id: task.id,
        title: task.title,
        points: task.points,
        personName: task.assigneeName ?? (personId ? (personNameById.get(personId) ?? null) : null),
        personId,
        figur: figurFuer(personId),
      };
    });

  const termine = buildTermine(overview, dayKey);
  const isSunday = weekdayIndex(dayKey) === 6;

  // W4 P2: wichtigste Sache des Tages – überfällige Aufgabe, Müll, Spielabend.
  const personIdByName = new Map(people.map((person) => [person.name, person.id]));
  const ueberfaellig = open
    .filter((task) => task.overdue)
    .map((task) => {
      const personId = task.assigneeId ?? task.ownerIds[0] ?? null;
      return {
        title: shortTaskTitle(task.title),
        personId,
        personName: personId ? (personNameById.get(personId) ?? task.assigneeName ?? null) : (task.assigneeName ?? null),
      };
    });
  const wastePickups = [...overview.waste.nextPickups, ...overview.waste.upcoming];
  const wasteToday = wastePickups.find((pickup) => pickup.date === dayKey);
  const wasteTomorrow = wastePickups.find((pickup) => diffDays(dayKey, pickup.date) === 1);
  const wastePick = wasteToday ?? wasteTomorrow ?? null;
  const wasteOwnerId = wastePick?.ownerName ? (personIdByName.get(wastePick.ownerName) ?? null) : null;
  const ansage = buildTagesansage({
    ueberfaellig,
    muell: wastePick
      ? {
          when: wasteToday ? "heute" : "morgen",
          kinds: wastePick.label,
          personId: wasteOwnerId,
          personName: wastePick.ownerName ?? null,
        }
      : null,
    spielabend: !guestId && istSpielabendTag(weekdayIndex(dayKey), spieleabendTage),
    figurFuer,
  });

  let rueckblick: DiaRueckblick | null = null;
  if (isSunday) {
    try {
      const stats = await sichereWochenStatistik(dayKey);
      rueckblick = {
        weekKey: stats.weekKey,
        totalDone: stats.totalDone,
        totalPoints: stats.totalPoints,
        totalTaler: stats.totalTaler,
        topName: stats.topName,
        people: stats.people.map((person) => ({
          personId: person.personId,
          name: person.name,
          done: person.done,
          points: person.points,
          streak: person.streak,
        })),
        nextWeek: stats.nextWeek,
      };
    } catch {
      rueckblick = null;
    }
  }

  return {
    dayKey,
    dateLong: formatLongDate(dayKey),
    weekdayDate: `${weekdayShort(dayKey)} ${dayKey.slice(8, 10)}.${dayKey.slice(5, 7)}.${dayKey.slice(0, 4)}`,
    isSunday,
    columns,
    todayTasks: todaySorted.slice(0, 6).map(toRow),
    home,
    foodLines: foodLinesFor(overview, dayKey),
    openCount: open.length,
    overdueCount,
    termine,
    shared,
    image: "/art/keyart/start/haus-detail.jpg",
    nextTermin: termine[0] ? `${termine[0].dateLabel} · ${termine[0].title}` : null,
    rueckblick,
    ansage,
    tagesessen,
    figuren,
    urlaub,
    wochenplanHeute: heutigeHauptaufgabe,
    fotos,
  };
}

/** Wird für Seiten gebraucht, die die gespeicherte Statistik nur lesen. */
export async function leseRueckblick(tag: DayKey) {
  return ladeRueckblick(tag);
}

export { ladeWochenStatistik, buildWeekSummary, listJokersBetween, startOfIsoWeek, endOfIsoWeek, addDays };
