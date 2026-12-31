import {
  FIGUR_NACH_ID,
  figurLabel,
  type FigurId,
  type FigurZustand,
} from "@/lib/game/figuren";
import type { CSSProperties } from "react";
import "./juice.css";

/**
 * Die sechs Salon-Figuren als fertige Sammelfiguren-Kunst (WebP, 3:4).
 *
 * Jede Figur ist ein Bild (`definition.bild`) auf dunklem Grund. Die fünf
 * Zustände IDLE, AKTIV_BEREIT, AKTION, SIEG_FREUDE und TREFFER_PECH liegen
 * als CSS-Transformation, Schein und Funken auf dem Bild (siehe `juice.css`).
 * Bei `prefers-reduced-motion: reduce` gibt es nur das Farb- und Fokussignal:
 * Schein, Helligkeit und Sättigung, keine Bewegung und keine Funken.
 * Kein WebGL nötig, kein :has(), kein color-mix(), kein Subgrid.
 */
export default function Figur({
  figur,
  zustand = "IDLE",
  groesse,
  className,
}: {
  figur: FigurId;
  zustand?: FigurZustand;
  /** Feste Breite in px; ohne Angabe füllt die Figur ihren Platz per CSS. */
  groesse?: number;
  className?: string;
}) {
  const definition = FIGUR_NACH_ID[figur];
  const style = {
    ...(groesse ? { width: groesse, height: Math.round((groesse * 4) / 3) } : {}),
    "--jfig-atem": `${definition.atemMs}ms`,
    "--jfig-verzug": `${definition.versatzMs}ms`,
  } as CSSProperties;

  return (
    <span
      className={className ? `jfig jfig--${figur} ${className}` : `jfig jfig--${figur}`}
      data-figur={figur}
      data-figur-zustand={zustand}
      role="img"
      aria-label={figurLabel(figur, zustand)}
      style={style}
    >
      <span className="jfig__schein" aria-hidden="true" />
      <img
        className="jfig__bild"
        src={definition.bild}
        alt=""
        width={880}
        height={1184}
        draggable={false}
        decoding="async"
      />
      <span className="jfig__funken" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
    </span>
  );
}
