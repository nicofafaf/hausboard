"use client";

/**
 * Mehrere Figuren auf einer Bühne – für FamilieParty-Podest, TV-Bühne und
 * Activity. Dieselben Reglerwerte, dieselbe 3D-Bühne; ohne WebGL stehen die
 * SVG-Figuren in einer Reihe.
 */
import dynamic from "next/dynamic";
import { parseFigur, type FigurWerte, type PoseId } from "@/lib/figur";
import FigurSvg from "./FigurSvg";

const Stage = dynamic(() => import("@/components/figur3d/Figur3dStage"), {
  ssr: false,
  loading: () => <span className="figur3d-ladeplatz" aria-hidden="true" />,
});

export interface BuehnenFigur {
  id: string;
  figur: FigurWerte | string | null | undefined;
  pose?: PoseId;
  teamfarbe?: string | null;
  place?: number;
  name?: string;
}

export interface FigurBuehneProps {
  figuren: BuehnenFigur[];
  className?: string;
  label?: string;
  drehen?: boolean;
  modus?: "auto" | "svg";
  /** Figurennamen als Liste unter der Bühne zeigen. */
  namen?: boolean;
}

export default function FigurBuehne({
  figuren,
  className,
  label,
  drehen = true,
  modus = "auto",
  namen = false,
}: FigurBuehneProps) {
  const sauber = figuren.map((eintrag, index) => ({
    ...eintrag,
    figur: parseFigur(typeof eintrag.figur === "string" ? eintrag.figur : (eintrag.figur ?? null)),
    place: eintrag.place ?? index,
  }));
  const klassen = ["figur-buehne", className].filter(Boolean).join(" ");

  const svgReihe = (
    <ul className="figur-buehne__fallback" aria-hidden={label ? true : undefined}>
      {sauber.map((eintrag) => (
        <li key={eintrag.id} className="figur-buehne__eintrag">
          <FigurSvg
            figur={eintrag.figur}
            pose={eintrag.pose ?? "stehen"}
            teamfarbe={eintrag.teamfarbe ?? null}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <div className={klassen} data-figur-buehne="true">
      {modus === "svg" ? (
        <div data-figur-anzeige="svg" className="figur-buehne__svg">{svgReihe}</div>
      ) : (
        <Stage
          className="figur-buehne__stage"
          figuren={sauber}
          drehen={drehen}
          label={label}
          fallback={svgReihe}
        />
      )}
      {namen ? (
        <p className="figur-buehne__namen">
          {sauber.map((eintrag) => eintrag.name).filter(Boolean).join(" · ")}
        </p>
      ) : null}
    </div>
  );
}
