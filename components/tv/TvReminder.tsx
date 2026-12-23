"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import type { DailyCloseView, WeekStartView } from "@/lib/haushalt/reminders";
import { TV_EMPTY } from "@/lib/tv/welleF";
import { Icon, Karte, Leer } from "@/components/ui/hb";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";

interface Props {
  kind: "wochenstart" | "tagesabschluss";
  time: string;
  dateLabel: string;
  weekly: WeekStartView | null;
  daily: DailyCloseView | null;
  /** Müllkarte als fertig gerenderter Server-Teil (enthält die Formulare). */
  waste?: ReactNode;
}

/** Ruhiger TV-Bildschirm, kein Overlay. Nach kurzer Zeit zurück zum Haus. */
const RETURN_MS = 45 * 1000;

export default function TvReminder({ kind, time, dateLabel, weekly, daily, waste }: Props) {
  const router = useRouter();

  useEffect(() => {
    const back = () => router.replace("/tv?ambient=1&erledigt=1");
    const timer = window.setTimeout(back, RETURN_MS);
    // Berührungen in der Müllkarte sind Bedienung, kein „zurück“.
    const insideWaste = (event: Event) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest?.(".waste-remind")) return true;
      return Boolean(document.activeElement?.closest?.(".waste-remind"));
    };
    const onActivity = (event: Event) => {
      if (event.type === "keydown" && insideWaste(event)) return;
      if (event.type === "pointerdown" && insideWaste(event)) return;
      back();
    };
    window.addEventListener("keydown", onActivity);
    window.addEventListener("pointerdown", onActivity);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onActivity);
      window.removeEventListener("pointerdown", onActivity);
    };
  }, [router]);

  return (
    <main className={`tvw tvw--${kind} tvframe`}>
      <TvFace topic="heute" />
      <header className="tvw__head tvframe__head">
        <p className="tvw__eyebrow">
          <Icon name={kind === "wochenstart" ? "week" : "moon"} size={28} variant="filled" />
          {kind === "wochenstart" ? "Wochenstart" : "Tagesabschluss"}
        </p>
        <p className="tvw__meta">{dateLabel} · {time}</p>
        <TvClock />
      </header>

      {waste}

      {!waste && !weekly && !daily ? (
        <Leer title={TV_EMPTY.erinnerungLeer} symbol="bell" />
      ) : null}

      {kind === "wochenstart" && weekly ? <WeekStart view={weekly} /> : null}
      {kind === "tagesabschluss" && daily ? <DailyClose view={daily} /> : null}

      <footer className="tvw__foot">Zurück zum Haus in Kürze · jede Berührung beendet die Ansicht</footer>
    </main>
  );
}

function WeekStart({ view }: { view: WeekStartView }) {
  return (
    <div className="tvw__body tvw__body--week">
      <Karte as="section" className="tvw__hero">
        <p className="tvw__label">Neue Woche · {view.nextWeekLabel}</p>
        <h1 className="tvw__title">
          {view.assigneeName ? (
            <>
              {view.assigneeName} <span className="tvw__title-quiet">ist dran.</span>
            </>
          ) : (
            "Diese Woche ist niemand dran."
          )}
        </h1>
        {view.assigneePaused ? (
          <p className="tvw__hint">Als pausiert markiert – die Rotation überspringt diese Person.</p>
        ) : null}
        <p className="tvw__sub">Wochenaufgaben der Rotation, ruhig verteilt. Keine Punkte, kein Vorwurf.</p>
      </Karte>

      <Karte as="section" className="tvw__panel tvw__panel--tasks">
        <h2 className="tvw__panel-title">Wochenaufgaben</h2>
        <ul className="tvw__tasks">
          {view.tasks.map((task) => (
            <li key={task.id} className="tvw__task">
              <span>{task.title}</span>
              <span className="tvw__task-meta">
                {task.areaName}
                {task.points > 0 ? ` · ${task.points} Punkte` : ""}
              </span>
            </li>
          ))}
          {view.tasks.length === 0 ? (
            <li className="tvw__quiet">
              Keine Wochenaufgaben hinterlegt. Lege sie am Handy unter Verwalten an.
            </li>
          ) : null}
        </ul>
      </Karte>

      <Karte as="section" className="tvw__panel tvw__panel--leftover">
        <h2 className="tvw__panel-title">Offen geblieben</h2>
        {view.rotationOpenCount === 0 && view.leftover.length === 0 ? (
          <p className="tvw__quiet">Nichts offen – die Woche ist sauber abgeschlossen.</p>
        ) : (
          <>
            {view.rotationOpenCount > 0 ? (
              <p className="tvw__quiet">
                {view.rotationOpenCount} Wochenaufgaben aus dieser Woche noch offen – kein Drama.
              </p>
            ) : null}
            {view.leftover.length > 0 ? (
              <ul className="tvw__tasks">
                {view.leftover.slice(0, 3).map((task) => (
                  <li key={task.id} className="tvw__task">
                    <span>{task.title}</span>
                    <span className="tvw__task-meta">{task.areaName}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {view.leftover.length > 3 ? (
              <p className="tvw__quiet">und {view.leftover.length - 3} weitere</p>
            ) : null}
          </>
        )}
      </Karte>

      <Karte as="section" className="tvw__panel tvw__panel--upcoming">
        <h2 className="tvw__panel-title">Nächste Woche außerdem</h2>
        {view.upcoming.length === 0 ? (
          <p className="tvw__quiet">
            Keine Monats-, Halbjahres- oder Jahresaufgabe fällig. Trage neue Aufgaben am Handy ein.
          </p>
        ) : (
          <>
            <ul className="tvw__tasks">
              {view.upcoming.slice(0, 3).map((task) => (
                <li key={task.id} className="tvw__task">
                  <span>{task.title}</span>
                  <span className="tvw__task-meta">
                    {task.rhythmLabel} · {task.dueLabel}
                  </span>
                </li>
              ))}
            </ul>
            {view.upcoming.length > 3 ? (
              <p className="tvw__quiet">und {view.upcoming.length - 3} weitere</p>
            ) : null}
          </>
        )}
      </Karte>
    </div>
  );
}

function DailyClose({ view }: { view: DailyCloseView }) {
  return (
    <div className="tvw__body tvw__body--daily">
      <Karte as="section" className="tvw__hero">
        <p className="tvw__label">Feierabend</p>
        <h1 className="tvw__title">
          Was heute noch <span className="tvw__title-quiet">dran ist.</span>
        </h1>
        <p className="tvw__sub">Nur der heutige Tag. Keine Punkte, keine Abzüge.</p>
      </Karte>

      {view.total === 0 ? (
        <p className="tvw__done">Heute ist alles erledigt. Danke.</p>
      ) : (
        <Karte as="section" className="tvw__panel tvw__panel--wide">
          <ul className="tvw__groups">
            {view.groups.map((group) => (
              <li key={group.personId ?? "gemeinsam"} className="tvw__group">
                <h2 className="tvw__group-name">{group.name}</h2>
                <ul className="tvw__tasks">
                  {group.tasks.map((task) => (
                    <li key={task.id} className="tvw__task">
                      <span>{task.title}</span>
                      <span className="tvw__task-meta">{task.areaName}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </Karte>
      )}
    </div>
  );
}
