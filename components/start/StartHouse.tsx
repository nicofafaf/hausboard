"use client";

/**
 * Runde 35: Das Haus als erster Moment auf dem Start.
 * Dieselbe 3D-Szene wie am TV und unter /haus/3d, aber nur eine Ebene, ohne
 * Beschriftung, mit weinig DPR und ohne Antialiasing. Die Familie steht als
 * kleine Figuren am Haus; ohne WebGL erscheint ein stilles Haus aus SVG.
 */
import Link from "next/link";
import type { CSSProperties } from "react";
import Haus3dStage from "@/components/haus3d/Haus3dStage";
import type { Haus3dFloor } from "@/lib/haus3d/model";

export interface StartFigure {
  id: string;
  name: string;
  points: number;
  lead: boolean;
}

function HouseFallback() {
  return (
    <div className="start__fallback" aria-hidden="true">
      <svg viewBox="0 0 280 210" className="start__fallbackart" focusable="false">
        <path d="M32 104 140 26l108 78" fill="none" stroke="rgba(242,239,233,0.22)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M58 98h164v92H58z" fill="rgba(242,239,233,0.06)" stroke="rgba(242,239,233,0.22)" strokeWidth="2" />
        <rect x="78" y="124" width="38" height="32" rx="3" fill="rgba(201,162,39,0.22)" stroke="rgba(201,162,39,0.55)" strokeWidth="2" />
        <rect x="128" y="124" width="38" height="32" rx="3" fill="rgba(201,162,39,0.14)" stroke="rgba(201,162,39,0.4)" strokeWidth="2" />
        <rect x="178" y="124" width="24" height="66" rx="2" fill="rgba(242,239,233,0.12)" stroke="rgba(242,239,233,0.24)" strokeWidth="2" />
        <path d="M190 72v18" stroke="rgba(201,162,39,0.5)" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function FigureIcon({ lead }: { lead: boolean }) {
  return (
    <svg
      className="startfig__art"
      viewBox="0 0 36 54"
      aria-hidden="true"
      focusable="false"
      data-lead={lead ? "true" : undefined}
    >
      <circle cx="18" cy="12" r="7" fill="currentColor" />
      <path
        d="M6 51c0-11 5-18 12-18s12 7 12 18c0 1.4-1.1 2-2.4 2H8.4C7.1 53 6 52.4 6 51Z"
        fill="currentColor"
      />
    </svg>
  );
}

export default function StartHouse({
  floor,
  figures,
}: {
  floor: Haus3dFloor;
  figures: StartFigure[];
}) {
  return (
    <Link
      className="start__house"
      href="/haus/3d"
      aria-label="Haus in 3D öffnen"
      data-start-house
    >
      <Haus3dStage
        floor={floor}
        labels="none"
        dpr={[1, 1.15]}
        antialias={false}
        className="start__stage"
        fallback={<HouseFallback />}
      />
      <span className="start__scrim" aria-hidden="true" />
      <span className="start__badge" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" focusable="false">
          <path d="m9 5 7 7-7 7" />
        </svg>
      </span>
      {figures.length > 0 ? (
        <span className="start__figures" aria-label="Familie am Haus">
          {figures.map((figure, index) => (
            <span
              key={figure.id}
              className={figure.lead ? "startfig is-lead" : "startfig"}
              style={{ "--fig-index": index } as CSSProperties}
              data-start-figure
            >
              <FigureIcon lead={figure.lead} />
              <span className="startfig__name">{figure.name}</span>
              <span className="startfig__pts">{figure.points} P.</span>
            </span>
          ))}
        </span>
      ) : null}
    </Link>
  );
}
