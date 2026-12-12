"use client";

import { useState } from "react";
import TaskSheet, { type SheetPerson, type SheetTask } from "./TaskSheet";
import { openSinceLabel } from "@/lib/haushalt/fairness";

export interface HouseTaskRow extends SheetTask {
  rank: number;
}

/** Eine Zeile: Aufgabe, Punkte, Raum, seit wann offen. */
function Row({
  row,
  onOpen,
  canWork,
}: {
  row: HouseTaskRow;
  onOpen: (row: HouseTaskRow) => void;
  canWork: boolean;
}) {
  const content = (
    <>
      <span className="hausrow__title">{row.title}</span>
      <span className="hausrow__meta">
        {row.points > 0 ? (
          <span className="hausrow__points">
            {row.points} {row.points === 1 ? "Punkt" : "Punkte"}
          </span>
        ) : null}
        <span>{row.areaName}</span>
        <span>{openSinceLabel(row.daysSince)}</span>
      </span>
    </>
  );
  return (
    <li className={`hausrow${row.overdue ? " is-overdue" : ""}`}>
      {canWork ? (
        <button type="button" className="hausrow__main" onClick={() => onOpen(row)}>
          {content}
        </button>
      ) : (
        <div className="hausrow__main">{content}</div>
      )}
    </li>
  );
}

/**
 * Die offenen Aufgaben als Zeilen; ein Tipp öffnet das Aufgaben-Blatt.
 * Aufgaben ohne Punkte stehen gesammelt unter „Ohne Punkte“.
 */
export default function HouseTaskList({
  rows,
  zeroRows,
  people,
  canWork,
}: {
  rows: HouseTaskRow[];
  zeroRows: HouseTaskRow[];
  people: SheetPerson[];
  canWork: boolean;
}) {
  const [open, setOpen] = useState<HouseTaskRow | null>(null);

  return (
    <>
      {rows.length > 0 ? (
        <ul className="haus__rows">
          {rows.map((row) => (
            <Row key={row.id} row={row} onOpen={setOpen} canWork={canWork} />
          ))}
        </ul>
      ) : (
        <p className="haus__empty">Nichts offen. Der Tag ist frei.</p>
      )}

      {zeroRows.length > 0 ? (
        <section className="haus__zero" aria-label="Ohne Punkte">
          <h2 className="haus__zerotitle">Ohne Punkte</h2>
          <ul className="haus__rows">
            {zeroRows.map((row) => (
              <Row key={row.id} row={row} onOpen={setOpen} canWork={canWork} />
            ))}
          </ul>
        </section>
      ) : null}

      {open ? <TaskSheet task={open} people={people} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
