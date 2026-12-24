"use client";

/**
 * Runde 35: Das Haus als erster Moment auf dem Start.
 * Runde 37: Das 3D-Haus lädt erst nach dem ersten Bild und nach dem Load-
 * Ereignis. Figuren, Punkte, Fallback und die zwei Textzeilen stehen vorher.
 */
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import type { Haus3dFloor } from "@/lib/haus3d/model";

const LazyHouse3d = dynamic(() => import("@/components/haus3d/Haus3dStage"), {
  ssr: false,
  loading: () => <HouseFallback />,
});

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

function joinRoomNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  if (names.length === 2) return `${names[0]} und ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} und ${names[names.length - 1]}`;
}

export default function StartHouse({
  floor,
  figures,
  taskRooms = [],
}: {
  floor: Haus3dFloor;
  figures: StartFigure[];
  /** Runde 52: Räume mit offenen Aufgaben, für die ruhige Zeile nach 2 s. */
  taskRooms?: string[];
}) {
  const [showScene, setShowScene] = useState(false);
  const [showTaskline, setShowTaskline] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout?: number }) => number;
    };
    const start = () => {
      if (cancelled) return;
      if (typeof idleWindow.requestIdleCallback === "function") {
        idleWindow.requestIdleCallback(
          () => {
            if (!cancelled) setShowScene(true);
          },
          { timeout: 900 },
        );
      } else {
        timer = window.setTimeout(() => {
          if (!cancelled) setShowScene(true);
        }, 400);
      }
    };
    if (document.readyState === "complete") {
      start();
    } else {
      window.addEventListener("load", start, { once: true });
    }
    return () => {
      cancelled = true;
      window.removeEventListener("load", start);
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setShowTaskline(true), 2000);
    return () => window.clearTimeout(timer);
  }, []);

  const pointsText = figures
    .map((figure) => `${figure.name} ${figure.points} Punkte`)
    .join(", ");
  let taskLine = "Heute ist alles ruhig.";
  if (taskRooms.length === 1) {
    taskLine = `${taskRooms[0]} hat heute etwas.`;
  } else if (taskRooms.length === 2) {
    taskLine = `${joinRoomNames(taskRooms)} haben heute etwas.`;
  } else if (taskRooms.length > 2) {
    const weitere = taskRooms.length - 2;
    taskLine = `${joinRoomNames(taskRooms.slice(0, 2))} haben heute etwas, dazu ${
      weitere === 1 ? "ein weiterer Raum" : `${weitere} weitere Räume`
    }.`;
  }

  return (
    <>
      <Link
        className="start__house"
        href="/haus/3d"
        aria-label="Haus in 3D öffnen"
        data-start-house
      >
        {showScene ? (
          <LazyHouse3d
            floor={floor}
            labels="none"
            dpr={[1, 1.15]}
            antialias={false}
            className="start__stage"
            fallback={<HouseFallback />}
          />
        ) : (
          <div className="start__stage" data-3d-ready="false">
            <HouseFallback />
          </div>
        )}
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
      <p
        className={showTaskline ? "start__taskline is-visible" : "start__taskline"}
        role="status"
        data-start-taskline={showTaskline ? "true" : "false"}
      >
        {taskLine}
      </p>
      {figures.length > 0 ? (
        <p className="start__livetext" role="status" aria-live="polite">
          Punkte: {pointsText}.
        </p>
      ) : null}
    </>
  );
}
