"use client";

/**
 * Hülle um die 3D-Szene: entscheidet leise, ob 3D überhaupt sinnvoll ist.
 * Ohne WebGL, bei reduzierter Bewegung oder wenn ein Modell scheitert, bleibt
 * es beim übergebenen SVG – nie ein weißer Kasten, nie eine Fehlermeldung.
 */
import dynamic from "next/dynamic";
import { Component, useEffect, useState, type ReactNode } from "react";
import { shouldUse3d } from "@/lib/avatar3d";
import type { AvatarSceneProps } from "./AvatarScene";

const Scene = dynamic(() => import("./AvatarScene"), {
  ssr: false,
  loading: () => <div className="avatar3d-placeholder" aria-hidden="true" />,
});

interface BoundaryProps {
  onFail: () => void;
  children: ReactNode;
}

class SceneBoundary extends Component<BoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    this.props.onFail();
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

export interface Avatar3dStageProps extends Omit<AvatarSceneProps, "onFps"> {
  /** Was ohne 3D zu sehen ist – das vorhandene SVG. */
  fallback: ReactNode;
  className?: string;
  /** Nur für Screenreader: die Szene selbst ist dekorativ. */
  label?: string;
}

export default function Avatar3dStage({
  figures,
  layout,
  fallback,
  className,
  label,
  debugColors,
}: Avatar3dStageProps) {
  const [state, setState] = useState({
    mounted: false,
    webgl: false,
    reducedMotion: false,
    failed: false,
  });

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
      setState((previous) => ({ ...previous, mounted: true, webgl, reducedMotion: query.matches }));
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);

  if (!shouldUse3d(state)) {
    return (
      <div className={className} aria-label={label} role={label ? "img" : undefined}>
        {fallback}
      </div>
    );
  }

  return (
    <div className={className} role={label ? "img" : undefined} aria-label={label}>
      <SceneBoundary onFail={() => setState((previous) => ({ ...previous, failed: true }))}>
        <Scene figures={figures} layout={layout} debugColors={debugColors} />
      </SceneBoundary>
    </div>
  );
}
