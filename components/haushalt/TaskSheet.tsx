"use client";

import { useActionState, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { completeTaskForPersonAction, type CompleteResult } from "@/lib/haushalt/actions";
import { openSinceLabel } from "@/lib/haushalt/fairness";

export interface SheetPerson {
  id: string;
  name: string;
  photo: string | null;
}

export interface SheetTask {
  id: string;
  title: string;
  areaId: string;
  areaName: string;
  points: number;
  daysSince: number | null;
  overdue: boolean;
}

/**
 * Aufgaben-Blatt: wer macht es, Foto wenn vorhanden, ein großer Knopf
 * „erledigt“. Die Punkte gehen an die gewählte Person.
 */
export default function TaskSheet({
  task,
  people,
  onClose,
}: {
  task: SheetTask;
  people: SheetPerson[];
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState<CompleteResult | null, FormData>(
    completeTaskForPersonAction,
    null,
  );
  const [personId, setPersonId] = useState(people[0]?.id ?? "");
  const [mounted, setMounted] = useState(false);
  const router = useRouter();

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  if (!mounted) return null;

  return createPortal(
    <div className="tasksheet" role="presentation" onClick={onClose}>
      <div
        className="tasksheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tasksheet-title"
        onClick={(event) => event.stopPropagation()}
      >
        <header className="tasksheet__head">
          <div>
            <p className="tasksheet__kicker">Aufgabe</p>
            <h2 id="tasksheet-title" className="tasksheet__title">
              {task.title}
            </h2>
          </div>
          <button type="button" className="tasksheet__close" onClick={onClose} aria-label="Schließen">
            ×
          </button>
        </header>

        <p className="tasksheet__meta">
          <Link href={`/haus/${task.areaId}`}>{task.areaName}</Link>
          <span>·</span>
          <span>
            {task.points} {task.points === 1 ? "Punkt" : "Punkte"}
          </span>
          <span>·</span>
          <span>{openSinceLabel(task.daysSince)}</span>
        </p>

        <fieldset className="tasksheet__people">
          <legend>Wer macht es?</legend>
          <div className="tasksheet__row">
            {people.map((person) => (
              <button
                key={person.id}
                type="button"
                className={`tasksheet__person${personId === person.id ? " is-on" : ""}`}
                aria-pressed={personId === person.id}
                onClick={() => setPersonId(person.id)}
              >
                {person.photo ? (
                  // Freiwilliges Foto der Person; ohne Foto steht die Initiale.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="tasksheet__photo" src={person.photo} alt="" />
                ) : (
                  <span className="tasksheet__initial" aria-hidden>
                    {person.name.slice(0, 1)}
                  </span>
                )}
                <span className="tasksheet__name">{person.name}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <form action={action} className="tasksheet__form">
          <input type="hidden" name="taskId" value={task.id} />
          <input type="hidden" name="personId" value={personId} />
          <button
            type="submit"
            className="tasksheet__done"
            disabled={pending || !personId || Boolean(state?.ok)}
          >
            {pending ? "Wird eingetragen …" : "erledigt"}
          </button>
        </form>

        {state ? (
          <p className={`tasksheet__msg${state.ok ? " is-ok" : " is-bad"}`} role="status">
            {state.message}
          </p>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
