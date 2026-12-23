import type { ReactNode } from "react";
import { Icon } from "./Icon";

export type AufgabenStatus = "offen" | "erledigt" | "ueberfaellig";

const STATUS_LABEL: Record<AufgabenStatus, string> = {
  offen: "Offen",
  erledigt: "Erledigt",
  ueberfaellig: "Überfällig",
};

const STATUS_ICON = {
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
  collapsible = false,
  collapsed = false,
}: {
  title: string;
  meta?: string;
  status?: AufgabenStatus;
  points?: number;
  action?: ReactNode;
  id?: string;
  className?: string;
  /** Klappt die Zeile beim Erledigen ruhig in 240 ms zu. */
  collapsible?: boolean;
  collapsed?: boolean;
}) {
  const row = (
    <div
      id={id}
      className={["hb-taskrow", `hb-taskrow--${status}`, className].filter(Boolean).join(" ")}
      data-status={status}
    >
      <span className="hb-taskrow__mark" aria-hidden="true">
        <Icon name={STATUS_ICON[status]} size={18} variant={status === "erledigt" ? "filled" : "line"} />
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

  if (!collapsible) return row;
  return (
    <div
      className="hb-taskrow-wrap"
      data-collapsed={collapsed ? "true" : "false"}
      aria-hidden={collapsed ? "true" : undefined}
    >
      {row}
    </div>
  );
}
