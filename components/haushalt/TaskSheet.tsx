"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { completeTaskForPersonAction, type CompleteResult } from "@/lib/haushalt/actions";
import { openSinceLabel } from "@/lib/haushalt/fairness";
import { SHEET_MS } from "@/lib/haushalt/feel";
import { armAudio, playTone } from "@/lib/sound/tones";
import { spieleHausTon } from "@/lib/audio/toene";
import { Fehler, PrimaerKnopf, Symbolknopf } from "@/components/ui/hb";
import { useFokusFalle } from "@/components/ui/hb/useFokusFalle";
import MomentOverlay from "@/components/moments/MomentOverlay";
import FotoBeweis from "@/components/haushalt/FotoBeweis";
import { taskMoment, type MomentData } from "@/lib/moments/moments";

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

function reduceMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * Aufgaben-Blatt: wer macht es, Foto wenn vorhanden, ein großer Knopf
 * „erledigt“. Es fährt von unten herein und wieder zurück (240 ms); der
 * Hintergrund wird dunkler, ohne Blur.
 */
export default function TaskSheet({
  task,
  people,
  sound = false,
  initialPersonId,
  onClose,
  onDone,
}: {
  task: SheetTask;
  people: SheetPerson[];
  sound?: boolean;
  /** Vorausgewählt: die Person, die gerade angemeldet ist. */
  initialPersonId?: string;
  onClose: () => void;
  onDone?: (result: CompleteResult) => void;
}) {
  const [state, action, pending] = useActionState<CompleteResult | null, FormData>(
    completeTaskForPersonAction,
    null,
  );
  const [personId, setPersonId] = useState(
    (initialPersonId && people.some((person) => person.id === initialPersonId)
      ? initialPersonId
      : people[0]?.id) ?? "",
  );
  const [mounted, setMounted] = useState(false);
  const [closing, setClosing] = useState(false);
  const [moment, setMoment] = useState<MomentData | null>(null);
  const handled = useRef(false);
  const formRef = useRef<HTMLFormElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  // W9 P3: Tabulator bleibt im Blatt.
  useFokusFalle(panelRef, mounted);

  useEffect(() => setMounted(true), []);

  // W8 P4: sichtbarer Startfokus im Blatt (Schließen-Knopf, sonst das Blatt selbst).
  useEffect(() => {
    if (!mounted) return;
    const panel = panelRef.current;
    if (!panel) return;
    const ziel =
      panel.querySelector<HTMLElement>(
        'button:not([disabled]), a[href], input:not([disabled]), select, textarea',
      ) ?? panel;
    ziel.focus({ preventScroll: true });
  }, [mounted]);

  useEffect(() => {
    armAudio();
    playTone("sheetOpen", sound);
  }, [sound]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // close ist stabil genug für diesen einen Zuhörer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!state?.ok || handled.current) return;
    handled.current = true;
    router.refresh();
    spieleHausTon((state.taler ?? 0) > 0 || (state.points ?? 0) > 0 ? "punkte" : "aufgabe");
    setMoment(
      taskMoment({
        title: task.title,
        points: state.points ?? task.points,
        taler: state.taler ?? 0,
        pending: (state.points ?? 0) <= 0 && state.message.startsWith("Fertig gemeldet"),
      }),
    );
  }, [state, task.title, task.points, router]);

  useEffect(() => {
    if (state && !state.ok) playTone("error", sound);
  }, [state, sound]);

  function finishMoment() {
    const result = state;
    setMoment(null);
    if (result) onDone?.(result);
  }

  function close() {
    if (closing || moment) return;
    playTone("sheetClose", sound);
    if (reduceMotion()) {
      onClose();
      return;
    }
    setClosing(true);
    window.setTimeout(onClose, SHEET_MS);
  }

  if (!mounted) return null;

  return createPortal(
    <div
      className={`tasksheet${closing ? " is-closing" : ""}`}
      role="presentation"
      onClick={close}
    >
      <div
        ref={panelRef}
        className="tasksheet__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tasksheet-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <header className="tasksheet__head">
          <div>
            <p className="tasksheet__kicker">Aufgabe</p>
            <h2 id="tasksheet-title" className="tasksheet__title">
              {task.title}
            </h2>
          </div>
          <Symbolknopf symbol="close" label="Schließen" onClick={close} />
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

        <form ref={formRef} action={action} className="tasksheet__form">
          <input type="hidden" name="taskId" value={task.id} />
          <input type="hidden" name="personId" value={personId} />
          <FotoBeweis taskId={task.id} titel={task.title} erlauben />
          <button
            type="submit"
            className="tasksheet__done"
            disabled={pending || !personId || Boolean(state?.ok)}
          >
            {pending ? "Wird eingetragen" : "erledigt"}
          </button>
        </form>

        {state && !state.ok ? (
          <Fehler
            title="Das hat nicht geklappt."
            text={state.message}
            action={
              <PrimaerKnopf type="button" onClick={() => formRef.current?.requestSubmit()}>
                Erneut
              </PrimaerKnopf>
            }
          />
        ) : null}
      </div>
      {moment ? (
        <MomentOverlay moment={moment} onClose={finishMoment} sound={sound} variant="auto" />
      ) : null}
    </div>,
    document.body,
  );
}
