"use client";

import { useState } from "react";
import TaskSheet, { type SheetPerson, type SheetTask } from "./TaskSheet";
import { openSinceLabel } from "@/lib/haushalt/fairness";

export interface HouseTaskRow extends SheetTask {
  rank: number;
}

/** Die offenen Aufgaben als Zeilen; ein Tipp öffnet das Aufgaben-Blatt. */
export default function HouseTaskList({
  rows,
  people,
  canWork,
}: {
  rows: HouseTaskRow[];
  people: SheetPerson[];
  canWork: boolean;
}) {
  const [open, setOpen] = useState<HouseTaskRow | null>(null);

  if (rows.length === 0) {
    return <p className="haus__empty">Nichts offen. Der Tag ist frei.</p>;
  }

  return (
    <>
      <ul className="haus__rows">
        {rows.map((row) => {
          const content = (
            <>
              <span className="hausrow__title">{row.title}</span>
              <span className="hausrow__meta">
                <span className="hausrow__points">{row.points} Punkte</span>
                <span>{row.areaName}</span>
                <span>{openSinceLabel(row.daysSince)}</span>
              </span>
            </>
          );
          return (
            <li key={row.id} className={`hausrow${row.overdue ? " is-overdue" : ""}`}>
              {canWork ? (
                <button type="button" className="hausrow__main" onClick={() => setOpen(row)}>
                  {content}
                </button>
              ) : (
                <div className="hausrow__main">{content}</div>
              )}
            </li>
          );
        })}
      </ul>

      {open ? <TaskSheet task={open} people={people} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
