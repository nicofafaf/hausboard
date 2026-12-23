"use client";

import { Aufgabenzeile, Erfolg, Fehler, Icon, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { completeDeinTagTaskAction } from "@/lib/deintag/actions";
import type { DeinTagTask } from "@/lib/deintag/tag";
import { talerForPoints } from "@/lib/taler/rules";

const VISIBLE_TASKS = 3;
const FEEDBACK_MS = 900;
const sleep = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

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
  const [feedback, setFeedback] = useState<{ points: number; taler: number } | null>(null);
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
      const result = await completeDeinTagTaskAction(formData);
      setHeld(task);
      const points = result.points ?? task.points;
      setFeedback({ points, taler: result.taler ?? talerForPoints(points) });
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
      setError("Die Aufgabe wurde nicht gespeichert. Prüfe die Verbindung.");
    }
  };

  return (
    <div className="tagtasks">
      <div className="tagtasks__feedback" aria-live="polite">
        {feedback ? (
          <Erfolg
            title="Erledigt."
            text={`+${pointsText(feedback.points)} · +${feedback.taler} Taler gutgeschrieben.`}
            symbol="trophy"
          />
        ) : error ? (
          <Fehler
            title="Hat nicht geklappt."
            text={error}
            action={
              <PrimaerKnopf type="button" onClick={() => void complete()}>
                Nochmal
              </PrimaerKnopf>
            }
          />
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
                <Aufgabenzeile
                  title={task.title}
                  meta={task.overdue ? "überfällig" : pointsText(task.points)}
                  status={isHeld ? "erledigt" : task.overdue ? "ueberfaellig" : "offen"}
                  points={task.points}
                  action={isHeld ? <Icon name="check" size={18} variant="filled" /> : active ? <Icon name="chevron-right" size={18} /> : undefined}
                />
              </button>
            </li>
          );
        })}
        {displayed.length === 0 ? (
          <li className="tagtasks__empty">
            <Leer
              title={doneCount > 0 ? "Alles erledigt für heute." : "Heute ist nichts offen."}
              text={
                doneCount > 0
                  ? "Für heute ist alles geschafft. Morgen kommen neue Aufgaben."
                  : "Für heute sind keine Aufgaben fällig. In der Woche siehst du, was als Nächstes kommt."
              }
              symbol="sun"
              action={<SekundaerKnopf href="/woche">Woche ansehen</SekundaerKnopf>}
            />
          </li>
        ) : null}
      </ul>

      {hiddenCount > 0 ? (
        <div className="tagpage__more">
          <SekundaerKnopf
            type="button"
            className="tagpage__moresum"
            aria-expanded={expanded}
            onClick={() => setExpanded((open) => !open)}
          >
            <Icon name={expanded ? "chevron-left" : "chevron-right"} size={18} />
            {expanded ? "Weniger zeigen" : `Alle ${displayed.length} Aufgaben zeigen`}
          </SekundaerKnopf>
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
          <PrimaerKnopf
            type="button"
            className="tagdone__btn"
            disabled={busy}
            onClick={() => void complete()}
          >
            <Icon name="check" size={22} />
            <span className="tagdone__label">{busy ? "Wird erledigt…" : "Erledigt"}</span>
            <span className="tagdone__sub">
              {busy ? "einen Moment" : `+${pointsText(selected.points)}`}
            </span>
          </PrimaerKnopf>
        ) : (
          <div className="tagdone__rest" role="status">
            <span>Fertig für heute</span>
          </div>
        )}
      </div>
    </div>
  );
}
