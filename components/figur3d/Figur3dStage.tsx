"use client";

/**
 * Hülle um die 3D-Bühne: prüft WebGL und reduced motion. Ohne WebGL oder bei
 * einem Fehler bleibt die SVG-Figur stehen – derselbe Reglersatz, nie ein
 * leerer Kasten. Bei reduzierter Bewegung steht die Figur still (keine
 * Drehung, keine Pose-Animation).
 */
import { Component, useEffect, useState, type ReactNode } from "react";
import FigurSzene, { type SzeneFigur } from "./FigurSzene";

interface BoundaryProps {
  onFail: () => void;
  children: ReactNode;
}

class SzeneGrenze extends Component<BoundaryProps, { failed: boolean }> {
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

export interface Figur3dStageProps {
  figuren: SzeneFigur[];
  fallback: ReactNode;
  className?: string;
  label?: string;
  drehen?: boolean;
}

export default function Figur3dStage({
  figuren,
  fallback,
  className,
  label,
  drehen = true,
}: Figur3dStageProps) {
  const [zustand, setZustand] = useState({
    mounted: false,
    webgl: false,
    ruhig: false,
    failed: false,
  });

  useEffect(() => {
    const abfrage = window.matchMedia("(prefers-reduced-motion: reduce)");
    let webgl = false;
    try {
      const canvas = document.createElement("canvas");
      webgl = Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
    } catch {
      webgl = false;
    }
    const apply = () =>
      setZustand((vorher) => ({
        ...vorher,
        mounted: true,
        webgl,
        ruhig: abfrage.matches,
      }));
    apply();
    abfrage.addEventListener("change", apply);
    return () => abfrage.removeEventListener("change", apply);
  }, []);

  if (!zustand.mounted || !zustand.webgl || zustand.failed) {
    return (
      <div
        className={className}
        data-figur3d="svg"
        role={label ? "img" : undefined}
        aria-label={label}
      >
        {fallback}
      </div>
    );
  }

  return (
    <div
      className={className}
      data-figur3d="3d"
      data-figur-ruhig={zustand.ruhig ? "true" : "false"}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <SzeneGrenze onFail={() => setZustand((vorher) => ({ ...vorher, failed: true }))}>
        <FigurSzene figuren={figuren} ruhig={zustand.ruhig} drehen={drehen} />
      </SzeneGrenze>
    </div>
  );
}
