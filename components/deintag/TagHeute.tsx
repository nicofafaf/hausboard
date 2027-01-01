"use client";

/**
 * Tagesaufgaben auf der neuen Handy-Seite /tag: bis zu drei offene eigene
 * Aufgaben als kurze Zeilen mit Goldfokus, darunter die große Messing-Fläche
 * „Erledigt“ (Daumenzone). Ein Tipp auf eine Zeile wählt sie, „Erledigt“ ruft
 * dieselbe Server-Aktion wie bisher, zeigt die Rückmeldung mit Punkten und
 * Talern und frischt die Seite auf. Mehr als drei Aufgaben bleiben als Zahl
 * sichtbar, damit die Seite ohne Scrollen auskommt.
 */
import MomentOverlay from "@/components/moments/MomentOverlay";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { completeDeinTagTaskAction } from "@/lib/deintag/actions";
import type { DeinTagTask } from "@/lib/deintag/tag";
import { taskMoment, type MomentData } from "@/lib/moments/moments";
import { armAudio } from "@/lib/sound/tones";
import { talerForPoints } from "@/lib/taler/rules";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import "./tag-heute.css";

const VISIBLE_TASKS = 3;

export default function TagHeute({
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
  const sprache = useSprache();
  const s = sFuer(sprache);
  const pointsText = (points: number): string =>
    points > 0 ? (points === 1 ? s("{n} Punkt", { n: points }) : s("{n} Punkte", { n: points })) : s("0 Punkte");
  const [tasks, setTasks] = useState(today);
  const [selectedId, setSelectedId] = useState<string | null>(today[0]?.id ?? null);
  const [held, setHeld] = useState<DeinTagTask | null>(null);
  const [moment, setMoment] = useState<MomentData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
  const selected = displayed.find((task) => task.id === selectedId) ?? displayed[0] ?? null;
  const visible = displayed.slice(0, VISIBLE_TASKS);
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
      setError(s("Die Aufgabe wurde nicht gespeichert. Versuche es erneut."));
    }
  };

  const finishMoment = () => {
    setMoment(null);
    setHeld(null);
    setBusy(false);
    router.refresh();
  };

  return (
    <div className="htag" data-htag>
      {error ? (
        <p className="htag__error" role="alert">
          {error}
        </p>
      ) : null}

      {visible.length > 0 ? (
        <ul className="htag__list" aria-label={s("Heute fällig")}>
          {visible.map((task) => {
            const active = task.id === selected?.id;
            const isHeld = held?.id === task.id;
            return (
              <li key={task.id} className="htag__item">
                <button
                  type="button"
                  className={`htag__task${active ? " is-active" : ""}${isHeld ? " is-done" : ""}`}
                  data-htag-task={task.id}
                  aria-pressed={active}
                  disabled={!canWork || busy || isHeld}
                  onClick={() => setSelectedId(task.id)}
                >
                  <span className="htag__title">{task.title}</span>
                  <span className="htag__points">
                    {isHeld ? s("erledigt") : pointsText(task.points)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="htag__empty" role="status">
          {doneCount > 0 ? s("Alles erledigt für heute.") : s("Heute ist nichts offen.")}
        </p>
      )}

      {hiddenCount > 0 ? (
        <p className="htag__note">
          {hiddenCount === 1
            ? s("Noch 1 weitere Aufgabe in der Woche.")
            : s("Noch {n} weitere Aufgaben in der Woche.", { n: hiddenCount })}
        </p>
      ) : null}

      {doneCount > 0 ? (
        <p className="htag__note">
          {doneCount === 1 ? s("1 Aufgabe heute erledigt.") : s("{n} Aufgaben heute erledigt.", { n: doneCount })}
        </p>
      ) : null}

      {selected && canWork && displayed.length > 0 ? (
        <button
          type="button"
          className="htag__done"
          data-htag-done
          disabled={busy}
          onClick={() => void complete()}
        >
          <span>{busy ? s("Wird erledigt") : s("Erledigt")}</span>
          <span className="htag__donesub">
            {busy ? s("einen Moment") : `+${pointsText(selected.points)}`}
          </span>
        </button>
      ) : (
        <div className="htag__rest" role="status">
          {s("Fertig für heute")}
        </div>
      )}

      {moment ? (
        <MomentOverlay moment={moment} onClose={finishMoment} sound={sound} variant="auto" />
      ) : null}
    </div>
  );
}
