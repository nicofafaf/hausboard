"use client";

/**
 * Das Spielbrett am TV: prüft WebGL und reduced motion, lädt die 3D-Szene
 * nur bei Bedarf per dynamischem Import nach und zeigt ohne WebGL oder bei
 * einem Fehler denselben Brettaufbau als 2D-Rückfall (Holz aus CSS).
 */
import { Component, useEffect, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import ActivityBrettBoard, { type ActivityBrettSpieler } from "./ActivityBrettBoard";

const ActivityBrettScene = dynamic(() => import("./ActivityBrettScene"), {
  ssr: false,
});

function webglVerfuegbar(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext("webgl2") || canvas.getContext("webgl"))
    );
  } catch {
    return false;
  }
}

class SceneFehlergrenze extends Component<
  { children: ReactNode; onFehler: () => void },
  { fehler: boolean }
> {
  state = { fehler: false };

  static getDerivedStateFromError() {
    return { fehler: true };
  }

  componentDidCatch() {
    this.props.onFehler();
  }

  render() {
    return this.state.fehler ? null : this.props.children;
  }
}

export default function ActivityBrettLive({
  spieler,
}: {
  spieler: readonly ActivityBrettSpieler[];
}) {
  const [modus, setModus] = useState<"2d" | "3d">("2d");
  const [reduziert, setReduziert] = useState(false);
  const [fehler, setFehler] = useState(false);
  const [stats, setStats] = useState<{ drawCalls: number; triangles: number } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pruefen = () => {
      const ruhig = mq.matches;
      setReduziert(ruhig);
      setModus(webglVerfuegbar() && !ruhig ? "3d" : "2d");
    };
    pruefen();
    mq.addEventListener?.("change", pruefen);
    return () => mq.removeEventListener?.("change", pruefen);
  }, []);

  const ansicht = modus === "3d" && !fehler ? "3d" : "2d";

  return (
    <div
      className={`act-brett__buehne act-brett__buehne--${ansicht}`}
      data-act-brett-ansicht={ansicht}
      data-act-brett-reduziert={reduziert ? "true" : "false"}
      data-act-brett-drawcalls={stats ? String(stats.drawCalls) : ""}
      data-act-brett-triangles={stats ? String(stats.triangles) : ""}
    >
      <div className="act-brett__hintergrund" aria-hidden="true">
        {ansicht === "3d" ? (
          <SceneFehlergrenze onFehler={() => setFehler(true)}>
            <ActivityBrettScene onStats={setStats} />
          </SceneFehlergrenze>
        ) : (
          <div className="act-brett__holz" data-act-brett-holz="2d" />
        )}
      </div>
      <ActivityBrettBoard spieler={spieler} />
    </div>
  );
}
