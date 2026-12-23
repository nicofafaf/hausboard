"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, Karte, SekundaerKnopf } from "@/components/ui/hb";
import type { DailyCloseView, WeekStartView } from "@/lib/haushalt/reminders";

interface Props {
  weekly: WeekStartView | null;
  daily: DailyCloseView | null;
}

export default function ReminderCards({ weekly, daily }: Props) {
  if (!weekly && !daily) return null;
  return (
    <div className="reminders">
      {weekly ? <WeeklyCard view={weekly} /> : null}
      {daily ? <DailyCard view={daily} /> : null}
    </div>
  );
}

function useDismissed(storageKey: string): [boolean, () => void] {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(storageKey) === "1");
    } catch {
      // Ohne Speicher bleibt die Karte einfach sichtbar.
    }
  }, [storageKey]);

  const dismiss = () => {
    setDismissed(true);
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // ignorieren
    }
  };

  return [dismissed, dismiss];
}

function useSwipe(onDismiss: () => void) {
  const startX = useRef<number | null>(null);
  return {
    onPointerDown: (event: React.PointerEvent) => {
      startX.current = event.clientX;
    },
    onPointerUp: (event: React.PointerEvent) => {
      if (startX.current === null) return;
      const delta = event.clientX - startX.current;
      startX.current = null;
      if (Math.abs(delta) > 64) onDismiss();
    },
    onPointerCancel: () => {
      startX.current = null;
    },
  };
}

function WeeklyCard({ view }: { view: WeekStartView }) {
  const [dismissed, dismiss] = useDismissed(`hb-reminder-week-${view.nextWeekKey}`);
  const swipe = useSwipe(dismiss);
  if (dismissed) return null;

  return (
    <Karte as="section" className="reminder reminder--week" aria-label="Wochenstart" {...swipe}>
      <p className="reminder__eyebrow">Wochenstart · {view.nextWeekLabel}</p>
      <h2 className="reminder__title">
        {view.assigneeName ? `${view.assigneeName} ist nächste Woche dran.` : "Nächste Woche ist niemand dran."}
      </h2>
      <p className="reminder__lead">
        Die neue Rotation und was noch offen ist – zum Wegwischen, keine Aufgabe für jetzt.
      </p>

      <ul className="reminder__tasks">
        {view.tasks.slice(0, 6).map((task) => (
          <li key={task.id}>
            <span>{task.title}</span>
            <span className="reminder__meta">{task.areaName}</span>
          </li>
        ))}
      </ul>
      {view.tasks.length > 6 ? (
        <p className="reminder__quiet">und {view.tasks.length - 6} weitere</p>
      ) : null}

      <h3 className="reminder__subhead">Offen geblieben</h3>
      {view.rotationOpenCount > 0 ? (
        <p className="reminder__quiet">
          {view.rotationOpenCount} Wochenaufgaben aus dieser Woche noch offen – kein Drama.
        </p>
      ) : null}
      {view.leftover.length > 0 ? (
        <ul className="reminder__tasks">
          {view.leftover.slice(0, 6).map((task) => (
            <li key={task.id}>
              <span>{task.title}</span>
              <span className="reminder__meta">{task.areaName}</span>
            </li>
          ))}
        </ul>
      ) : view.rotationOpenCount === 0 ? (
        <p className="reminder__quiet">Nichts offen.</p>
      ) : null}

      <h3 className="reminder__subhead">Nächste Woche außerdem</h3>
      {view.upcoming.length === 0 ? (
        <p className="reminder__quiet">Keine Monats-, Halbjahres- oder Jahresaufgabe fällig.</p>
      ) : (
        <ul className="reminder__tasks">
          {view.upcoming.slice(0, 6).map((task) => (
            <li key={task.id}>
              <span>{task.title}</span>
              <span className="reminder__meta">
                {task.rhythmLabel} · {task.dueLabel}
              </span>
            </li>
          ))}
        </ul>
      )}
      {view.upcoming.length > 6 ? (
        <p className="reminder__quiet">und {view.upcoming.length - 6} weitere</p>
      ) : null}

      <div className="reminder__foot">
        <SekundaerKnopf type="button" onClick={dismiss}>
          <Icon name="close" size={18} /> Wegwischen
        </SekundaerKnopf>
        <span className="reminder__hint">Oder zur Seite wischen · keine Punkte, kein Vorwurf.</span>
      </div>
    </Karte>
  );
}

function DailyCard({ view }: { view: DailyCloseView }) {
  const [dismissed, dismiss] = useDismissed(`hb-reminder-day-${view.dayKey}`);
  const swipe = useSwipe(dismiss);
  if (dismissed) return null;

  return (
    <Karte as="section" className="reminder reminder--day" aria-label="Tagesabschluss" {...swipe}>
      <p className="reminder__eyebrow">Tagesabschluss · {view.total === 0 ? "alles erledigt" : `${view.total} offen`}</p>
      <h2 className="reminder__title">Was heute noch dran ist.</h2>
      <p className="reminder__lead">Nur der heutige Tag, freundlich gemeint. Keine Punkte, keine Abzüge.</p>

      {view.total === 0 ? (
        <p className="reminder__quiet">Heute ist alles erledigt. Danke.</p>
      ) : (
        view.groups.map((group) => (
          <div key={group.personId ?? "gemeinsam"} className="reminder__group">
            <h3 className="reminder__subhead">{group.name}</h3>
            <ul className="reminder__tasks">
              {group.tasks.map((task) => (
                <li key={task.id}>
                  <span>{task.title}</span>
                  <span className="reminder__meta">{task.areaName}</span>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}

      <div className="reminder__foot">
        <SekundaerKnopf type="button" onClick={dismiss}>
          <Icon name="close" size={18} /> Wegwischen
        </SekundaerKnopf>
        <span className="reminder__hint">Oder zur Seite wischen.</span>
      </div>
    </Karte>
  );
}
