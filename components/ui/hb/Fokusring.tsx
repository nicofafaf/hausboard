import type { ReactNode } from "react";

/** Fokusring: sichtbarer Messing-Ring für Tastatur und Fernbedienung. */
export function Fokusring({
  children,
  label = "Mit Tab fokussieren",
  className,
}: {
  children?: ReactNode;
  label?: string;
  className?: string;
}) {
  return (
    <div
      className={["hb-focusring", className].filter(Boolean).join(" ")}
      tabIndex={0}
      aria-label={label}
    >
      {children ?? <span>Mit Tab fokussieren</span>}
    </div>
  );
}
