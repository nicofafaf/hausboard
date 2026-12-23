import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand/BrandMark";
import { Symbol, type SymbolName } from "./Symbol";

function StateFrame({
  kind,
  role,
  icon,
  title,
  text,
  action,
}: {
  kind: "loading" | "empty" | "error" | "success";
  role: "status" | "alert";
  icon: ReactNode;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <div role={role} aria-live={role === "status" ? "polite" : undefined} className={`hb-state hb-state--${kind}`}>
      <span className="hb-state__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="hb-state__body">
        <span className="hb-state__title">{title}</span>
        {text ? <span className="hb-state__text">{text}</span> : null}
        {action ? <span className="hb-state__action">{action}</span> : null}
      </span>
    </div>
  );
}

/** Laden: ruhiges Markenzeichen mit Statuszeile und festem Skelett, nie ein leerer Bildschirm. */
export function Laden({ label = "Lädt …" }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="hb-state hb-state--loading">
      <span className="hb-loader" aria-hidden="true">
        <BrandMark size={32} variant="brass" />
      </span>
      <span className="hb-state__body">
        <span className="hb-state__title">{label}</span>
        <span className="hb-state__skeleton" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      </span>
    </div>
  );
}

/** Leer: sagt ruhig, was fehlt, und bietet einen Weg an. */
export function Leer({
  title = "Nichts da.",
  text,
  action,
  symbol = "list",
}: {
  title?: string;
  text?: string;
  action?: ReactNode;
  symbol?: SymbolName;
}) {
  return (
    <StateFrame
      kind="empty"
      role="status"
      icon={<Symbol name={symbol} size={22} />}
      title={title}
      text={text}
      action={action}
    />
  );
}

/** Fehler: klare Ursache und ein Rückweg, kein technischer Text. */
export function Fehler({
  title = "Das hat nicht geklappt.",
  text,
  action,
  symbol = "warn",
}: {
  title?: string;
  text?: string;
  action?: ReactNode;
  symbol?: SymbolName;
}) {
  return (
    <StateFrame
      kind="error"
      role="alert"
      icon={<Symbol name={symbol} size={22} />}
      title={title}
      text={text}
      action={action}
    />
  );
}

/** Erfolg: kurze Bestätigung mit Haken; Farbe nie allein. */
export function Erfolg({
  title = "Gespeichert.",
  text,
  action,
  symbol = "check",
}: {
  title?: string;
  text?: string;
  action?: ReactNode;
  symbol?: SymbolName;
}) {
  return (
    <StateFrame
      kind="success"
      role="status"
      icon={<Symbol name={symbol} size={22} />}
      title={title}
      text={text}
      action={action}
    />
  );
}
