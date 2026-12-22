"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { completeDeinTagTaskAction } from "@/lib/deintag/actions";
import type { DeinTagTask } from "@/lib/deintag/tag";

const VISIBLE_TASKS = 3;
const FEEDBACK_MS = 900;
const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

function CheckMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7" />
    </svg>
  );
}

function pointsText(points: number): string {
  return points > 0 ? `${points} ${points === 1 ? "Punkt" : "Punkte"}` : "0 Punkte";
}

/**
 * Aufgaben als kurze, fest hohe Zeilen. Die große Erledigt-Fläche bleibt in
 * der Daumenzone unten rechts; nach dem Abhaken kommt eine kurze Rückmeldung
 * mit Punkten, dann rückt die nächste Aufgabe nach.
 */
export default function TagTasks({
  today,
  doneToday,
  canWork,
}: {
  today: DeinTagTask[];
  doneToday: DeinTagTask[];
  canWork: boolean;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState(today);
  const [selectedId, setSelectedId] = useState<string | null>(today[0]?.id ?? null);
  const [held, setHeld] = useState<DeinTagTask | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const timer = useRef<number | null>(null);

  // Serverstand übernehmen; die gerade abgehakte Zeile bleibt bis zum Ende
  // der Rückmeldung an ihrem Platz, damit nichts springt.
  useEffect(() => {
    setTasks(today);
    setSelectedId((current) =>
      current && today.some((task) => task.id === current) ? current : (today[0]?.id ?? null),
    );
  }, [today]);

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
    },
    [],
  );

  const displayed = held ? [held, ...tasks.filter((task) => task.id !== held.id)] : tasks;
  const selected =
    displayed.find((task) => task.id === selectedId) ?? displayed[0] ?? null;
  const visible = expanded ? displayed : displayed.slice(0, VISIBLE_TASKS);
  const hiddenCount = Math.max(0, displayed.length - VISIBLE_TASKS);
  const doneCount = doneToday.length;

  const complete = async () => {
    if (!selected || !canWork || busy) return;
    const task = selected;
    setBusy(true);
    setError(null);
    try {
      const formData = new FormData();
      formData.set("taskId", task.id);
      await completeDeinTagTaskAction(formData);
      setHeld(task);
      setFeedback(`Erledigt · +${pointsText(task.points)}`);
      setTasks((current) => current.filter((entry) => entry.id !== task.id));
      await sleep(FEEDBACK_MS);
      setHeld(null);
      setFeedback(null);
      setBusy(false);
      router.refresh();
    } catch {
      setHeld(null);
      setFeedback(null);
      setBusy(false);
      setError("Hat nicht geklappt. Bitte noch einmal tippen.");
    }
  };

  return (
    <div className="tagtasks">
      <div className="tagtasks__feedback" role="status" aria-live="polite">
        {feedback ? (
          <span className="tagtasks__gain">{feedback}</span>
        ) : error ? (
          <span className="tagtasks__error">{error}</span>
        ) : (
          <span className="tagtasks__hint">
            {displayed.length > 0
              ? "Zeile wählen, dann unten rechts „Erledigt“."
              : doneCount > 0
                ? "Heute ist alles erledigt."
                : "Heute nichts offen."}
          </span>
        )}
      </div>

      <ul className="tagtasks__list">
        {visible.map((task) => {
          const active = task.id === selected?.id;
          const isHeld = held?.id === task.id;
          return (
            <li key={task.id} className="tagtasks__item">
              <button
                type="button"
                className={`tagrow${active ? " is-active" : ""}${isHeld ? " is-done" : ""}`}
                aria-pressed={active}
                disabled={!canWork || busy || isHeld}
                onClick={() => setSelectedId(task.id)}
              >
                <span className="tagrow__box" aria-hidden>
                  {isHeld ? <CheckMark /> : null}
                </span>
                <span className="tagrow__title">
                  {task.title}
                  {task.overdue ? <span className="tagrow__overdue">überfällig</span> : null}
                </span>
                <span className="tagrow__points">{pointsText(task.points)}</span>
              </button>
            </li>
          );
        })}
        {displayed.length === 0 ? (
          <li className="tagpage__quiet">
            {doneCount > 0 ? "Alles erledigt für heute." : "Heute nichts offen."}
          </li>
        ) : null}
      </ul>

      {hiddenCount > 0 ? (
        <div className="tagpage__more">
          <button
            type="button"
            className="tagpage__moresum"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
          >
            {expanded ? "Weniger zeigen" : `Alle ${displayed.length} Aufgaben zeigen`}
          </button>
          {expanded ? (
            <p className="tagpage__morehint">
              Tippe eine Zeile an, um sie unten rechts abzuhaken.
            </p>
          ) : null}
        </div>
      ) : null}

      {doneCount > 0 ? (
        <p className="tagpage__donecount">
          {doneCount === 1 ? "1 Aufgabe heute erledigt" : `${doneCount} Aufgaben heute erledigt`}
        </p>
      ) : null}

      <div className="tagdone">
        {selected && canWork ? (
          <button
            type="button"
            className="tagdone__btn"
            disabled={busy}
            onClick={() => void complete()}
          >
            <span className="tagdone__label">{busy ? "Wird erledigt…" : "Erledigt"}</span>
            <span className="tagdone__sub">
              {busy ? "einen Moment" : `+${pointsText(selected.points)}`}
            </span>
          </button>
        ) : (
          <div className="tagdone__rest" role="status">
            <span>Fertig für heute</span>
          </div>
        )}
      </div>
    </div>
  );
}
