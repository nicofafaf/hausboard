"use client";

/**
 * W4 P10: Abschluss-Knopf in der Aufgabenkarte. Nach dem Abhaken zählt der
 * gemeinsame Moment die Punkte sichtbar hoch (MomentOverlay/Zahlenanzeige),
 * danach wird die Seite ruhig nachgeladen.
 */
import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { completeTaskForPersonAction, type CompleteResult } from "@/lib/haushalt/actions";
import MomentOverlay from "@/components/moments/MomentOverlay";
import { taskMoment, type MomentData } from "@/lib/moments/moments";
import { PrimaerKnopf } from "@/components/ui/hb";

export default function AbschlussKnopf({
  taskId,
  personId,
  title,
  points,
  label,
  sound = false,
}: {
  taskId: string;
  personId: string;
  title: string;
  points: number;
  label: string;
  sound?: boolean;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(completeTaskForPersonAction, null);
  const [moment, setMoment] = useState<MomentData | null>(null);
  const [behandelt, setBehandelt] = useState<CompleteResult | null>(null);

  useEffect(() => {
    if (!state?.ok || behandelt === state) return;
    setBehandelt(state);
    router.refresh();
    const gebucht = state.points ?? points;
    setMoment(
      taskMoment({
        title,
        points: gebucht,
        taler: state.taler ?? 0,
        pending: gebucht <= 0 && state.message.startsWith("Fertig gemeldet"),
      }),
    );
  }, [state, behandelt, router, title, points]);

  return (
    <>
      <form action={formAction} className="inline">
        <input type="hidden" name="taskId" value={taskId} />
        <input type="hidden" name="personId" value={personId} />
        <PrimaerKnopf type="submit" disabled={pending}>
          {pending ? "Speichert" : label}
        </PrimaerKnopf>
      </form>
      {state && !state.ok ? (
        <p className="task__error" role="alert">
          {state.message}
        </p>
      ) : null}
      {moment ? (
        <MomentOverlay moment={moment} open onClose={() => setMoment(null)} sound={sound} variant="auto" />
      ) : null}
    </>
  );
}
