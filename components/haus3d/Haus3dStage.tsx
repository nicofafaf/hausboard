"use client";

/**
 * Hülle um das 3D-Haus: lädt die Szene nur im Browser, prüft WebGL und zeigt
 * sonst die stille 2D-Rückfallebene (dieselben Räume mit denselben Zahlen).
 * Reduzierte Bewegung lässt das Modell stehen, statt es zu verstecken.
 */
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import type { Haus3dFloor } from "@/lib/haus3d/model";
import type { HausTagesLicht } from "@/lib/haus3d/licht";
import type { HausSceneProps } from "./HausScene";

const Scene = dynamic(() => import("./HausScene"), {
  ssr: false,
  loading: () => <div className="h3d-canvas__loading" aria-hidden="true" />,
});

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

export interface Haus3dStageProps {
  floor: Haus3dFloor;
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** 2D-Ersatz ohne WebGL oder bei Fehler. */
  fallback: ReactNode;
  className?: string;
  label?: string;
  /** Auflösungsfaktor der Szene (TV etwas niedriger, damit es flüssig bleibt). */
  dpr?: number | [number, number];
  antialias?: boolean;
  /** Beschriftung: alle Räume am Handy, nur die Auswahl am TV. */
  labels?: "all" | "selected" | "none";
  /** Welle W4: Tageslicht-Stimmung (nur am TV-Haus gesetzt). */
  tageslicht?: HausTagesLicht | null;
}

export default function Haus3dStage({
  floor,
  selectedId,
  onSelect,
  fallback,
  className,
  label,
  dpr,
  antialias,
  labels = "all",
  tageslicht = null,
}: Haus3dStageProps) {
  const [state, setState] = useState({ mounted: false, webgl: false, reduced: false, failed: false, ready: false });
  const markReady = useCallback(() => {
    setState((previous) => (previous.ready ? previous : { ...previous, ready: true }));
  }, []);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    let webgl = false;
    try {
      const canvas = document.createElement("canvas");
      webgl = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
    } catch {
      webgl = false;
    }
    const apply = () =>
      setState((previous) => ({ ...previous, mounted: true, webgl, reduced: query.matches }));
    apply();
    const listener = (event: MediaQueryListEvent) =>
      setState((previous) => ({ ...previous, reduced: event.matches }));
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  }, []);

  if (!state.mounted || !state.webgl || state.failed) {
    return (
      <div className={className} role={label ? "img" : undefined} aria-label={label} data-3d-ready="false">
        {fallback}
      </div>
    );
  }

  // LOD: kleine Flächen zeichnen mit wenig Segmenten und DPR 1, TV mit DPR 1.
  const lowDetail = typeof window !== "undefined" && window.innerWidth < 720;
  const props: HausSceneProps = {
    floor,
    selectedId: selectedId ?? null,
    onSelect,
    animate: !state.reduced,
    labels,
    lod: lowDetail ? "low" : "high",
    onReady: markReady,
    tageslicht,
    ...(dpr ? { dpr } : lowDetail ? { dpr: [1, 1.1] } : {}),
    ...(antialias !== undefined ? { antialias } : {}),
  };

  return (
    <div
      className={className}
      role={label ? "img" : undefined}
      aria-label={label}
      data-3d-ready={state.ready ? "true" : "false"}
    >
      <SceneBoundary>{<Scene {...props} />}</SceneBoundary>
    </div>
  );
}
