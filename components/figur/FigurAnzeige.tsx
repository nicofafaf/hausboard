"use client";

/**
 * Eine Figur anzeigen – überall mit demselben Reglersatz. Standard ist die
 * 3D-Bühne mit SVG-Rückfall; an kleinen Stellen oder für leichte Ansichten
 * reicht die SVG-Figur. Die Eingabe darf JSON, Figurwerte oder ein alter Seed
 * sein; parseFigur macht daraus immer gültige Werte.
 */
import dynamic from "next/dynamic";
import { parseFigur, type FigurWerte, type PoseId } from "@/lib/figur";
import FigurSvg from "./FigurSvg";

const Stage = dynamic(() => import("@/components/figur3d/Figur3dStage"), {
  ssr: false,
  loading: () => <span className="figur3d-ladeplatz" aria-hidden="true" />,
});

export interface FigurAnzeigeProps {
  figur: FigurWerte | string | null | undefined;
  pose?: PoseId;
  teamfarbe?: string | null;
  className?: string;
  label?: string;
  /** "auto" = 3D mit SVG-Rückfall, "svg" = immer die leichte 2D-Figur. */
  modus?: "auto" | "svg";
  drehen?: boolean;
}

export default function FigurAnzeige({
  figur,
  pose = "stehen",
  teamfarbe = null,
  className,
  label,
  modus = "auto",
  drehen = true,
}: FigurAnzeigeProps) {
  const sauber = parseFigur(typeof figur === "string" ? figur : (figur ?? null));
  const klassen = ["figur-anzeige", className].filter(Boolean).join(" ");

  if (modus === "svg") {
    return (
      <span className={klassen} data-figur-anzeige="svg">
        <FigurSvg figur={sauber} pose={pose} teamfarbe={teamfarbe} label={label} />
      </span>
    );
  }

  return (
    <Stage
      className={klassen}
      figuren={[{ id: "figur", figur: sauber, pose, teamfarbe }]}
      drehen={drehen}
      label={label}
      fallback={<FigurSvg figur={sauber} pose={pose} teamfarbe={teamfarbe} />}
    />
  );
}
