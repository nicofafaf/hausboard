import type { ReactNode } from "react";
import { Symbol } from "./Symbol";

export type AufgabenStatus = "offen" | "erledigt" | "ueberfaellig";

const STATUS_LABEL: Record<AufgabenStatus, string> = {
  offen: "Offen",
  erledigt: "Erledigt",
  ueberfaellig: "Überfällig",
};

const STATUS_SYMBOL = {
  offen: "clock",
  erledigt: "check",
  ueberfaellig: "warn",
} as const;

/** Aufgabenzeile: Titel, Nebenzeile, Status und optional Punkte/Aktion. */
export function Aufgabenzeile({
  title,
  meta,
  status = "offen",
  points,
  action,
  id,
  className,
}: {
  title: string;
  meta?: string;
  status?: AufgabenStatus;
  points?: number;
  action?: ReactNode;
  id?: string;
  className?: string;
}) {
  return (
    <div
      id={id}
      className={["hb-taskrow", `hb-taskrow--${status}`, className].filter(Boolean).join(" ")}
      data-status={status}
    >
      <span className="hb-taskrow__mark" aria-hidden="true">
        <Symbol name={STATUS_SYMBOL[status]} size={18} />
      </span>
      <span className="hb-taskrow__body">
        <span className="hb-taskrow__title">{title}</span>
        {meta ? <span className="hb-taskrow__meta">{meta}</span> : null}
      </span>
      <span className="hb-taskrow__side">
        {typeof points === "number" ? (
          <span className="hb-taskrow__points">
            {points} {points === 1 ? "Punkt" : "Punkte"}
          </span>
        ) : null}
        <span className="hb-taskrow__status">{STATUS_LABEL[status]}</span>
        {action ? <span className="hb-taskrow__action">{action}</span> : null}
      </span>
    </div>
  );
}
