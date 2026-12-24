"use client";

import { Aufgabenzeile, Fehler, Icon, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import MomentOverlay from "@/components/moments/MomentOverlay";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { completeDeinTagTaskAction } from "@/lib/deintag/actions";
import type { DeinTagTask } from "@/lib/deintag/tag";
import { taskMoment, type MomentData } from "@/lib/moments/moments";
import { armAudio } from "@/lib/sound/tones";
import { talerForPoints } from "@/lib/taler/rules";

const VISIBLE_TASKS = 3;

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
  sound = false,
}: {
  today: DeinTagTask[];
  doneToday: DeinTagTask[];
  canWork: boolean;
  sound?: boolean;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState(today);
  const [selectedId, setSelectedId] = useState<string | null>(today[0]?.id ?? null);
  const [held, setHeld] = useState<DeinTagTask | null>(null);
  const [moment, setMoment] = useState<MomentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // Serverstand übernehmen; die gerade abgehakte Zeile bleibt bis zum Ende
  // der Rückmeldung an ihrem Platz, damit nichts springt.
  useEffect(() => {
    setTasks(today);
    setSelectedId((current) =>
      current && today.some((task) => task.id === current) ? current : (today[0]?.id ?? null),
    );
  }, [today]);

  useEffect(() => {
    armAudio();
  }, []);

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
      if (!result.ok) throw new Error(result.message);
      const points = result.points ?? task.points;
      const taler = result.taler ?? talerForPoints(points);
      setHeld(task);
      setTasks((current) => current.filter((entry) => entry.id !== task.id));
      setMoment(
        taskMoment({
          title: task.title,
          points,
          taler,
          pending: points <= 0 && result.message.startsWith("Fertig gemeldet"),
        }),
      );
    } catch {
      setHeld(null);
      setBusy(false);
      setError("Die Aufgabe wurde nicht gespeichert. Prüfe die Verbindung und versuche es erneut.");
    }
  };

  const finishMoment = () => {
    setMoment(null);
    setHeld(null);
    setBusy(false);
    router.refresh();
  };

  return (
    <div className="tagtasks">
      <div className="tagtasks__feedback" aria-live="polite">
        {error ? (
          <Fehler
            title="Hat nicht geklappt."
            text={error}
            action={
              <PrimaerKnopf type="button" onClick={() => void complete()}>
                Erneut versuchen
              </PrimaerKnopf>
            }
          />
        ) : (
          <span className="tagtasks__hint">
            {displayed.length > 0
              ? "Zeile wählen, dann „Erledigt“ tippen."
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
              Tippe eine Zeile an, dann „Erledigt“.
            </p>
          ) : null}
        </div>
      ) : null}

      {doneCount > 0 ? (
        <p className="tagpage__donecount">
          {doneCount === 1 ? "1 Aufgabe heute erledigt" : `${doneCount} Aufgaben heute erledigt`}
        </p>
      ) : null}

      {moment ? (
        <MomentOverlay moment={moment} onClose={finishMoment} sound={sound} variant="auto" />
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
            <span className="tagdone__label">{busy ? "Wird erledigt" : "Erledigt"}</span>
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
