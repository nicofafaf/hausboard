import AreaPage from "@/components/shell/AreaPage";
import { completeTaskAction } from "@/lib/haushalt/actions";
import { requireFamily } from "@/lib/auth";
import { addDays, formatDate, todayKey } from "@/lib/date";
import { buildHouseView } from "@/lib/haushalt/house";
import { buildScoreBoard } from "@/lib/haushalt/scores";
import { buildWasteView } from "@/lib/haushalt/waste";
import { houseWeekTasks, summarizeHouseTasks } from "@/lib/shell/house";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadScoreEntries,
  loadSnapshot,
} from "@/lib/repo";

export const dynamic = "force-dynamic";

export const metadata = { title: "Haushalt · HausBoard" };

/** Haushalt im Hüllen-Aufbau: dieselben Daten wie `/haus`, nur als Konsole. */
export default async function HouseholdAreaPage() {
  const viewer = await requireFamily();
  const dayKey = todayKey();
  const viewerId = viewer.personId;

  const snapshot = await loadSnapshot(dayKey);
  const house = buildHouseView(snapshot, viewerId);
  const tasks = houseWeekTasks(snapshot, viewerId);
  const summary = summarizeHouseTasks(tasks, dayKey);

  const people = snapshot.people.filter((person) => person.active);
  const scores = buildScoreBoard(people, await loadScoreEntries(), dayKey);
  const mine = scores.rows.find((row) => row.personId === viewerId) ?? null;

  const waste = buildWasteView(
    await listWasteSchedules(),
    dayKey,
    await listWasteConfirmations(addDays(dayKey, -7), addDays(dayKey, 1)),
    await listWasteExceptions(),
  );
  const wasteToday = waste.next
    ? {
        value: String(waste.next.daysUntil),
        unit: waste.next.daysUntil === 1 ? "Tag" : "Tage",
        hint: `${waste.nextPickups.map((pickup) => pickup.label).join(" & ")} am ${formatDate(waste.next.date)}`,
      }
    : { value: "–", unit: "keine Termine", hint: "Noch keine Abfuhr geplant" };

  const open = tasks
    .filter((task) => !task.done && (task.due || task.overdue))
    .sort((left, right) => Number(right.overdue) - Number(left.overdue));
  const next = open[0] ?? null;
  const openIds = new Set(open.map((task) => task.id));
  const ordered = [...tasks].sort((left, right) => {
    const leftOpen = openIds.has(left.id) ? 0 : 1;
    const rightOpen = openIds.has(right.id) ? 0 : 1;
    return leftOpen - rightOpen || left.title.localeCompare(right.title);
  });

  return (
    <AreaPage
      content={{
        title: "Haushalt",
        sentence: "Diese Woche im Haus: wer welche Aufgabe hat, was heute fällig ist und wie der Punkte-Stand steht.",
        cards: [
          {
            id: "woche",
            title: "Woche",
            value: String(summary.open),
            unit: "offen",
            hint: `${summary.openPoints} Punkte offen · KW ${scores.weekKey.split("-W")[1] ?? ""}`,
            href: "/woche",
          },
          {
            id: "raeume",
            title: "Räume",
            value: String(house.roomCount),
            unit: "Räume",
            hint: `${house.floors.length} Stockwerke · ${house.taskCount} Aufgaben`,
            href: "/haus",
          },
          {
            id: "punkte",
            title: "Punkte & Belohnungen",
            value: String(mine?.week ?? 0),
            unit: "Punkte",
            hint: `diese Woche · gesamt ${mine?.total ?? 0}`,
            href: "/verlauf",
          },
          {
            id: "personen",
            title: "Personen",
            value: String(people.length),
            unit: "aktiv",
            hint: summary.people.length > 0
              ? summary.people.map((entry) => `${entry.name} ${entry.open}`).join(" · ")
              : "niemand mit offenen Aufgaben",
            href: "/einstellungen",
          },
          {
            id: "muell",
            title: "Müll",
            ...wasteToday,
            href: "/muell",
          },
        ],
        action: next
          ? {
              label: `Erledigt: ${next.title}`,
              hint: `${next.areaName}${next.assigneeName ? ` · ${next.assigneeName}` : ""}`,
              taskId: next.id,
            }
          : {
              label: "Aufgabenliste öffnen",
              hint: "Heute ist nichts mehr offen",
              href: "/heute",
            },
      }}
      stage={
        <div className="haushalt">
          <div className="haushalt__score">
            <p className="haushalt__score-num">{mine?.week ?? 0}</p>
            <p className="haushalt__score-label">
              Punkte diese Woche
              <span>
                gesamt {mine?.total ?? 0} · {summary.openPoints} Punkte offen
              </span>
            </p>
          </div>

          <p className="haushalt__meta">
            {summary.total} Aufgaben · {summary.open} offen · {summary.dueToday} heute fällig ·{" "}
            {house.roomCount} Räume
          </p>

          <ul className="haushalt__tasks" aria-label="Aufgaben dieser Woche">
            {ordered.map((task) => (
              <li
                key={task.id}
                className={[
                  "haushalt__task",
                  task.done ? "is-done" : "",
                  task.overdue ? "is-overdue" : "",
                  openIds.has(task.id) ? "is-open" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <span className="haushalt__task-title">{task.title}</span>
                <span className="haushalt__task-meta">
                  {task.areaName}
                  {task.assigneeName ? ` · ${task.assigneeName}` : " · gemeinsam"}
                  {task.done
                    ? " · erledigt"
                    : task.dueOn
                      ? ` · fällig ${formatDate(task.dueOn)}`
                      : " · offen"}
                  {task.points > 0 ? ` · ${task.points} P.` : ""}
                </span>
              </li>
            ))}
          </ul>
        </div>
      }
      action={
        next ? (
          <form action={completeTaskAction} className="areapage__form">
            <input type="hidden" name="taskId" value={next.id} />
            <input type="hidden" name="personId" value={viewerId} />
            <button type="submit" className="areapage__action">
              Erledigt: {next.title}
              <small>
                {next.areaName}
                {next.assigneeName ? ` · ${next.assigneeName}` : ""} · ein Klick
              </small>
            </button>
          </form>
        ) : undefined
      }
    />
  );
}
