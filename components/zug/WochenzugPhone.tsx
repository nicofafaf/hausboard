"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { ZugView } from "@/lib/zug/view";
import "./zug-phone.css";

function formatCreated(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Intl.DateTimeFormat("de-DE", {
      timeZone: "Europe/Berlin",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}

/**
 * Der Wochenzug am Handy: zeigt die gespeicherte Verteilung und startet sie
 * für Bewohner mit klarer Bestätigung. Ein Neustart geht nur einmal pro Woche
 * und lässt das alte Ergebnis in der Datenbank stehen.
 */
export default function WochenzugPhone({
  initial,
  canStart,
}: {
  initial: ZugView;
  canStart: boolean;
}) {
  const router = useRouter();
  const [view, setView] = useState(initial);
  const [confirming, setConfirming] = useState<"start" | "restart" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasDraw = view.drawId !== null;

  const run = async () => {
    if (busy || !confirming) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/tv/zug", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: true }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as
        | { view?: ZugView; error?: string }
        | null;
      if (!res.ok || !data?.view) {
        setError(data?.error ?? "Das hat nicht geklappt. Versuche es erneut.");
        return;
      }
      setView(data.view);
      setConfirming(null);
      router.refresh();
    } catch {
      setError("Keine Verbindung. Versuche es gleich erneut.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="zugp" aria-label="Wochenzug">
      <header className="zugp__head">
        <p className="zugp__kicker">HausBoard</p>
        <h1 className="zugp__title">Wochenzug</h1>
        <p className="zugp__week">
          KW {view.weekNumber} · {view.weekRange}
        </p>
      </header>

      <p className="zugp__status" role="status" aria-live="polite">
        {hasDraw
          ? `Gezogen${view.createdByName ? ` von ${view.createdByName}` : ""} · Lauf ${view.run}${
              view.run > 1 ? " (Neustart)" : ""
            }${view.createdAt ? ` · ${formatCreated(view.createdAt)}` : ""}`
          : "Noch nicht gezogen."}
      </p>

      {hasDraw ? (
        <>
          <p className="zugp__spread">
            {view.people.map((person) => `${person.name} ${person.points}`).join(" · ")} Punkte
            {view.spread > 0 ? ` · Abstand ${view.spread}` : " · gleich verteilt"}
          </p>
          <section className="zugp__people" aria-label="Verteilung">
            {view.people.map((person) => (
              <article key={person.personId} className="zugp__person" data-person={person.personId}>
                <header className="zugp__personhead">
                  <h2 className="zugp__name">{person.name}</h2>
                  <span className="zugp__points">
                    {person.points} {person.points === 1 ? "Punkt" : "Punkte"}
                  </span>
                </header>
                <ul className="zugp__tasks">
                  {person.tasks.map((task) => (
                    <li
                      key={task.taskId}
                      className={task.scope === "PRIVATE" ? "zugp__task is-private" : "zugp__task"}
                    >
                      <span className="zugp__tasktitle">{task.title}</span>
                      <span className="zugp__taskmeta">
                        {task.points} Pkt.{task.scope === "PRIVATE" ? " · privat" : ""}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className={person.hasDuty ? "zugp__duty" : "zugp__duty is-free"}>
                  {person.hasDuty ? "Gerät" : "Diese Woche"}: {person.duty}
                </p>
              </article>
            ))}
          </section>
        </>
      ) : (
        <p className="zugp__intro">
          Der Zug verteilt die Wochenaufgaben fair auf {view.people.map((person) => person.name).join(", ")}.
          Jeder bekommt in etwa gleich viele Punkte, schwere Aufgaben wechseln, und private Aufgaben
          bleiben bei ihrem Bereich. Der TV zeigt die Ziehung mit Karten und Lichtsäulen.
        </p>
      )}

      {error ? (
        <p className="zugp__warn" role="alert">
          {error}
        </p>
      ) : null}

      {canStart ? (
        <section className="zugp__control" aria-label="Zug starten">
          {confirming ? (
            <div className="zugp__confirm" role="alertdialog" aria-labelledby="zugp-confirm-title">
              <h2 className="zugp__confirmtitle" id="zugp-confirm-title">
                {confirming === "restart" ? "Neu ziehen?" : "Jetzt ziehen?"}
              </h2>
              <p className="zugp__confirmtext">
                {confirming === "restart"
                  ? "Das bisherige Ergebnis gilt danach nicht mehr. Es bleibt gespeichert, wird aber nicht still überschrieben. Neu ziehen geht nur einmal pro Woche."
                  : `Die Wochenaufgaben werden fair auf ${view.people
                      .map((person) => person.name)
                      .join(", ")} verteilt. Das Ergebnis wird gespeichert und am TV gezogen.`}
              </p>
              <div className="zugp__confirmrow">
                <button
                  type="button"
                  className="zugp__btn zugp__btn--primary"
                  disabled={busy}
                  onClick={() => void run()}
                >
                  {busy ? "Zieht …" : confirming === "restart" ? "Ja, neu ziehen" : "Ja, jetzt ziehen"}
                </button>
                <button
                  type="button"
                  className="zugp__btn"
                  disabled={busy}
                  onClick={() => setConfirming(null)}
                >
                  Abbrechen
                </button>
              </div>
            </div>
          ) : !hasDraw ? (
            <button
              type="button"
              className="zugp__btn zugp__btn--primary"
              onClick={() => setConfirming("start")}
            >
              Wochenzug starten
            </button>
          ) : view.canRestart ? (
            <button
              type="button"
              className="zugp__btn"
              onClick={() => setConfirming("restart")}
            >
              Einmal neu ziehen
            </button>
          ) : (
            <p className="zugp__done">
              Diese Woche wurde schon einmal neu gezogen. Das Ergebnis bleibt jetzt stehen.
            </p>
          )}
        </section>
      ) : null}
    </main>
  );
}
