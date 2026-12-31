"use client";

/**
 * Das Spielbrett am TV: prüft WebGL und reduced motion, lädt die 3D-Szene
 * nur bei Bedarf per dynamischem Import nach und zeigt ohne WebGL oder bei
 * einem Fehler denselben Brettaufbau als 2D-Rückfall (Holz aus CSS).
 * Die Kamera folgt dezent der Figur, die gerade am Zug ist.
 */
import { Component, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import dynamic from "next/dynamic";
import ActivityBrettBoard, { type ActivityBrettSpieler } from "./ActivityBrettBoard";
import { activityBrettLayout } from "@/lib/activity/brett";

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
  modus = "vorschau",
  laenge = 32,
  zielIndex = null,
  aktivId = null,
  zielFeld = null,
  fokusFeld = null,
  endspurt = false,
  mitte = null,
  intro = false,
}: {
  spieler: readonly ActivityBrettSpieler[];
  modus?: "vorschau" | "spiel";
  laenge?: number;
  zielIndex?: number | null;
  aktivId?: string | null;
  zielFeld?: number | null;
  fokusFeld?: number | null;
  endspurt?: boolean;
  mitte?: ReactNode;
  intro?: boolean;
}) {
  const [modus3d, setModus3d] = useState<"2d" | "3d">("2d");
  const [reduziert, setReduziert] = useState(false);
  const [fehler, setFehler] = useState(false);
  const [stats, setStats] = useState<{ drawCalls: number; triangles: number } | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const pruefen = () => {
      const ruhig = mq.matches;
      setReduziert(ruhig);
      setModus3d(webglVerfuegbar() && !ruhig ? "3d" : "2d");
    };
    pruefen();
    mq.addEventListener?.("change", pruefen);
    return () => mq.removeEventListener?.("change", pruefen);
  }, []);

  const fokus = useMemo(() => {
    if (fokusFeld === null) return null;
    const layout = activityBrettLayout(laenge);
    const ziel = Math.max(0, Math.min(layout.zielIndex, zielIndex ?? layout.zielIndex));
    const feld = layout.felder[Math.max(0, Math.min(ziel, fokusFeld))];
    if (!feld) return null;
    return {
      x: (feld.xPct - 50) / 50,
      y: (feld.yPct - 50) / 50,
      originX: feld.xPct,
      originY: feld.yPct,
    };
  }, [fokusFeld, laenge, zielIndex]);

  const ansicht = modus3d === "3d" && !fehler ? "3d" : "2d";
  // Sanfter Kamera-Zoom in der 3D-Ebene: 560 ms, nur transform, Ursprung
  // liegt auf dem aktuellen Feld. Bei reduced motion und im 2D-Rückfall
  // bleibt die Szene ruhig; dort hebt das Feld selbst kurz hervor.
  const zoomStyle =
    ansicht === "3d" && fokus && !reduziert
      ? ({
          transform: `translate(${(-fokus.x * 6).toFixed(2)}px, ${(-fokus.y * 4).toFixed(2)}px) scale(1.07)`,
          transformOrigin: `${fokus.originX.toFixed(2)}% ${fokus.originY.toFixed(2)}%`,
          transition: "transform 560ms cubic-bezier(0.22, 1, 0.36, 1)",
        } as CSSProperties)
      : undefined;

  return (
    <div
      className={`act-brett__buehne act-brett__buehne--${ansicht}`}
      data-act-brett-ansicht={ansicht}
      data-act-brett-reduziert={reduziert ? "true" : "false"}
      data-act-brett-fokus={fokusFeld === null ? "" : String(fokusFeld + 1)}
      data-act-brett-laenge={laenge}
      data-act-brett-zoom={ansicht === "3d" && fokus && !reduziert ? "an" : "aus"}
      data-act-brett-drawcalls={stats ? String(stats.drawCalls) : ""}
      data-act-brett-triangles={stats ? String(stats.triangles) : ""}
      data-act-brett-intro={intro && !reduziert ? "an" : "aus"}
      data-act-brett-intro-dauer="1050"
    >
      <div className="act-brett__hintergrund" aria-hidden="true">
        <div className="act-brett__einfahrt" data-act-brett-einfahrt={intro && !reduziert ? "an" : "aus"}>
          {ansicht === "3d" ? (
            <SceneFehlergrenze onFehler={() => setFehler(true)}>
              <div className="act-brett__szene" data-act-brett-szene style={zoomStyle}>
                <ActivityBrettScene onStats={setStats} modus={modus} />
              </div>
            </SceneFehlergrenze>
          ) : (
            <div className="act-brett__holz" data-act-brett-holz="2d" />
          )}
        </div>
      </div>
      <div className="act-brett__introlicht" data-act-brett-introlicht aria-hidden="true" />
      <ActivityBrettBoard
        spieler={spieler}
        modus={modus}
        laenge={laenge}
        zielIndex={zielIndex}
        aktivId={aktivId}
        zielFeld={zielFeld}
        fokusFeld={fokusFeld}
        endspurt={endspurt}
        mitte={mitte}
      />
    </div>
  );
}
