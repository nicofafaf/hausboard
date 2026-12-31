import type { ReactNode } from "react";

/**
 * Geprägtes Messing-Schild aus der Spielwelt: dunkle Fase, Messingkante,
 * kleine Niete, Serifentitel. Für Knöpfe, Plaketten und Zustandszeilen.
 */
export default function JuiceSchild({
  children,
  aktiv = false,
  className,
}: {
  children: ReactNode;
  aktiv?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`juice-schild${aktiv ? " is-aktiv" : ""}${className ? ` ${className}` : ""}`}
      data-juice-schild
      data-aktiv={aktiv ? "true" : "false"}
    >
      {children}
    </span>
  );
}
