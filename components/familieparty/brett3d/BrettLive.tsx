"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PublicFamiliePartyState } from "@/lib/games/engine";
import {
  planBrett,
  planForQualityStep,
  brettLayout,
  type BrettLayout,
} from "@/lib/familieparty/brett-layout";
import { brettBoardView } from "@/lib/familieparty/brett-live";
import {
  BRETT_BUDGETS,
  brettDarstellung,
  brettQualityStep,
  decideBrettProfile,
  nextBrettQualityStep,
  type BrettProfile,
} from "@/lib/familieparty/brett-budget";
import { feldZoom } from "@/lib/familieparty/stage-feedback";
import { useZugLauf } from "../useZugLauf";
import BrettScene, {
  BrettFehlergrenze,
  type BrettFeedback,
  type BrettSceneStats,
} from "./BrettScene";

/**
 * Das echte 3D-Brett am TV.
 *
 * Eine Quelle: der Serverstand. Figuren stehen auf ihren Feldern, laufen
 * während der Zug-Sequenz Feld für Feld, der Ruhmstand ist der Serverstand.
 * Es gibt keine Demo-Daten und keine Knöpfe in der Szene.
 *
 * Die Kamera folgt der aktiven Figur. Während des Feldreizes zoomt sie leicht
 * heran; danach kehrt sie zurück. Bei ruhigem Brett atmen Figur und Kamera.
 *
 * Ohne WebGL oder bei einem Fehler in der Szene bleibt eine 2D-Silhouette:
 * dieselben Felder und Figuren, nur ohne Tiefe. Das Spiel läuft weiter.
 */
export default function BrettLive({
  fp,
  players,
  code,
  bewegung = true,
  testModus = false,
}: {
  fp: PublicFamiliePartyState;
  players: readonly { id: string; name: string }[];
  code: string;
  bewegung?: boolean;
  /** W13 P3: Schalter ?brett=2d/3d gilt nur im Prüfserver (HAUSBOARD_TEST_DIALOGE=1). */
  testModus?: boolean;
}) {
  const lauf = useZugLauf(fp, code);
  const [profile, setProfile] = useState<BrettProfile>("tv");
  const [qualityStep, setQualityStep] = useState(0);
  const [webgl, setWebgl] = useState<boolean | null>(null);
  const [fehler, setFehler] = useState(false);
  // W12/W13: ?brett=2d (oder ?ansicht=2d) erzwingt die sichtbare 2D-Ansicht,
  // ?brett=3d erzwingt 3D – nur im Testmodus (Server setzt HAUSBOARD_TEST_DIALOGE=1
  // und reicht das als Prop durch). Im Betrieb ist der Parameter wirkungslos.
  const [erzwinge, setErzwinge] = useState<"2d" | "3d" | null>(null);
  const [bereit, setBereit] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const framesRef = useRef(0);
  const [renderScale, setRenderScale] = useState(0.35);

  // Geräteklasse einmal pro Sitzung. 700 px und schmaler ist das Handy-Profil.
  useEffect(() => {
    const nav = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    setProfile(
      decideBrettProfile({
        width: window.innerWidth,
        saveData: nav.connection?.saveData,
        deviceMemory: nav.deviceMemory,
      }),
    );
  }, []);

  useEffect(() => {
    if (!testModus) {
      setErzwinge(null);
      return;
    }
    try {
      const params = new URLSearchParams(window.location.search);
      const wert = params.get("brett") ?? params.get("ansicht");
      if (wert === "2d") setErzwinge("2d");
      else if (wert === "3d") setErzwinge("3d");
    } catch {
      // Ohne URL bleibt die normale Wahl.
    }
  }, [testModus]);

  // WebGL einmal prüfen. Ohne Kontext bleibt die 2D-Silhouette.
  useEffect(() => {
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2") ?? canvas.getContext("webgl");
      setWebgl(Boolean(gl));
    } catch {
      setWebgl(false);
    }
  }, []);

  useEffect(() => {
    setQualityStep(0);
  }, [profile]);

  const plan = useMemo(
    () => planForQualityStep(planBrett(profile), qualityStep),
    [profile, qualityStep],
  );
  const quality = useMemo(() => brettQualityStep(profile, qualityStep), [profile, qualityStep]);

  const bewegend = lauf.laeuft ? (lauf.seq?.playerId ?? null) : null;
  const jetzt = lauf.frame?.position ?? null;
  const die = lauf.frame?.die ?? fp.lastRoll?.die ?? null;
  const aktivId = fp.turnId ?? fp.lastMove?.playerId ?? null;

  // Nur Werte im Vergleich: ein neues Frame-Objekt mit gleichem Feld darf
  // kein neues Brett und kein neues 3D-Bild auslösen. Der Schlüssel hält
  // die Bühne ruhig, wenn nur das HUD neue Objekte vom Server bekommt.
  const viewKey = useMemo(
    () =>
      JSON.stringify({
        players: players.map((player) => [player.id, player.name]),
        positions: fp.positions,
        bewegend,
        jetzt,
        die,
        aktivId,
      }),
    [players, fp.positions, bewegend, jetzt, die, aktivId],
  );
  const view = useMemo(
    () =>
      brettBoardView({
        players,
        positions: fp.positions,
        bewegend,
        position: jetzt,
        die,
        aktivId,
      }),
    // Der Schlüssel enthält genau die Werte, die brettBoardView liest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [viewKey],
  );

  const layout = useMemo(() => brettLayout(view, plan), [view, plan]);
  const aktiv = layout.figures.find((figure) => figure.active) ?? null;
  const focus = useMemo(() => (aktiv ? { x: aktiv.x, z: aktiv.z } : null), [aktiv]);

  const phase = lauf.laeuft ? (lauf.frame?.phase ?? "ruhe") : "ruhe";
  const bewegt = bewegung && lauf.laeuft && (phase === "lauf" || phase === "feld");
  const zoom = feldZoom(phase);

  const feedback = useMemo<BrettFeedback | null>(() => {
    if (!lauf.laeuft || phase === "ruhe") return null;
    const kind =
      phase === "wurf"
        ? "wurf"
        : phase === "zahlung"
          ? "taler"
          : fp.lastField?.keyDelta
            ? "schluessel"
            : null;
    if (!kind) return null;
    let token = 1;
    for (const character of `${lauf.seq?.key ?? ""}:${phase}`) {
      token = (token * 31 + character.charCodeAt(0)) % 1_000_000;
    }
    return { kind, token };
  }, [lauf.laeuft, lauf.seq?.key, phase, fp.lastField?.keyDelta]);

  const onStats = useCallback(
    (stats: BrettSceneStats) => {
      const node = stageRef.current;
      if (!node) return;
      node.dataset.fps = String(stats.fps);
      node.dataset.drawCalls = String(stats.drawCalls);
      node.dataset.triangles = String(stats.triangles);
      // Live-Regel: Budgetbruch oder unter 30 fps spart eine Stufe.
      setQualityStep((current) =>
        nextBrettQualityStep(current, {
          fps: stats.fps,
          drawCalls: stats.drawCalls,
          triangles: stats.triangles,
          budget: BRETT_BUDGETS[profile],
        }),
      );
      // Stufenlose Auflösung: kleine Schritte, damit kein Umschalten sichtbar wird.
      setRenderScale((current) => {
        const next =
          stats.fps < 45
            ? Math.max(0.25, current - 0.05)
            : stats.fps > 55
              ? Math.min(0.5, current + 0.05)
              : current;
        return Math.abs(next - current) < 0.001 ? current : next;
      });
    },
    [profile],
  );

  const onFrame = useCallback(() => {
    framesRef.current += 1;
    if (stageRef.current) stageRef.current.dataset.frames = String(framesRef.current);
  }, []);

  const onReady = useCallback(() => {
    setBereit(true);
    if (stageRef.current) stageRef.current.dataset.ready = "1";
  }, []);

  const darstellung =
    fehler || erzwinge === "2d" ? "2d" : erzwinge === "3d" ? "3d" : brettDarstellung(webgl);

  // W12: Watchdog. Meldet die 3D-Szene nicht innerhalb von 4 s Bereitschaft
  // (z. B. kein nutzbarer WebGL-Kontext im Headless-Betrieb), erscheint die
  // 2D-Ansicht mit denselben Feldern und Figuren.
  useEffect(() => {
    if (darstellung !== "3d" || bereit) return;
    const timer = window.setTimeout(() => {
      if (stageRef.current?.dataset.ready !== "1") setFehler(true);
    }, 4000);
    return () => window.clearTimeout(timer);
  }, [darstellung, bereit]);

  if (darstellung !== "3d") {
    return (
      <div
        ref={stageRef}
        className={`fp-live fp-live--2d${bewegung ? "" : " is-still"}`}
        data-phase={phase}
        data-profile={profile}
        data-quality={qualityStep}
        data-triangles={plan.triangles}
        data-draw-calls={plan.drawCalls}
        data-fallback="2d"
        data-brett="sichtbar"
      >
        <Brett2D layout={layout} />
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      className={`fp-live${phase === "feld" ? " is-feld" : ""}${bewegung ? "" : " is-still"}`}
      data-phase={phase}
      data-zoom={zoom}
      data-scale={renderScale.toFixed(2)}
      data-profile={profile}
      data-quality={qualityStep}
      data-triangles={plan.triangles}
      data-draw-calls={plan.drawCalls}
      data-frames="0"
      data-fallback="3d"
      data-brett={bereit ? "sichtbar" : "laedt"}
    >
      <div
        className="fp-live__stage"
        role="img"
        aria-label={`Stadtkarte in 3D. ${players
          .map((player) => `${player.name} auf Feld ${(fp.positions[player.id] ?? 0) + 1}`)
          .join(", ")}.`}
      >
        <BrettFehlergrenze onFehler={() => setFehler(true)}>
          <BrettScene
            profile={profile}
            layout={layout}
            focus={focus}
            reducedMotion={!bewegung}
            feedback={feedback}
            shadows={quality.shadows}
            shadowMapSize={quality.shadowMapSize}
            cameraMode="uebersicht"
            zoom={zoom}
            renderScale={Math.min(1.5, renderScale)}
            moving={bewegt}
            ambient={false}
            qualityStep={qualityStep}
            onStats={onStats}
            onFrame={onFrame}
            onReady={onReady}
          />
        </BrettFehlergrenze>
      </div>
    </div>
  );
}

/**
 * 2D-Silhouette ohne WebGL: dieselben Felder, Wege und Figuren als SVG.
 * Sie ist nur das Bild; gewürfelt und entschieden wird weiter am TV.
 */
function Brett2D({ layout }: { layout: BrettLayout }) {
  const bounds = useMemo(() => {
    const xs = [...layout.fields.map((field) => field.x), ...layout.figures.map((figure) => figure.x)];
    const zs = [...layout.fields.map((field) => field.z), ...layout.figures.map((figure) => figure.z)];
    if (xs.length === 0 || zs.length === 0) return { x: -1, z: -1, width: 2, height: 2 };
    const pad = 0.12;
    const minX = Math.min(...xs) - pad;
    const minZ = Math.min(...zs) - pad;
    return {
      x: minX,
      z: minZ,
      width: Math.max(0.2, Math.max(...xs) + pad - minX),
      height: Math.max(0.2, Math.max(...zs) + pad - minZ),
    };
  }, [layout]);

  return (
    <div
      className="fp-live__fallback"
      role="img"
      aria-label={`Stadtkarte in 2D. ${layout.figures
        .map((figure) => `${figure.name} auf Feld ${(layout.fields.find((field) => field.id === figure.nodeId)?.index ?? 0) + 1}`)
        .join(", ")}.`}
    >
      <svg viewBox={`${bounds.x} ${bounds.z} ${bounds.width} ${bounds.height}`} preserveAspectRatio="xMidYMid meet">
        <rect
          x={bounds.x}
          y={bounds.z}
          width={bounds.width}
          height={bounds.height}
          fill="#0b0d10"
        />
        {layout.path.map((segment, index) => (
          <line
            key={`weg-${index}`}
            x1={segment.from.x}
            y1={segment.from.z}
            x2={segment.to.x}
            y2={segment.to.z}
            stroke={segment.shortcut ? "#c9a227" : "#c9a227"}
            strokeWidth={0.012}
            strokeLinecap="round"
            strokeDasharray={segment.shortcut ? "0.03 0.02" : undefined}
          />
        ))}
        {layout.fields.map((field) => (
          <g key={field.id}>
            <circle
              cx={field.x}
              cy={field.z}
              r={0.034}
              fill="#0b0d10"
              stroke="#c9a227"
              strokeWidth={0.006}
            />
            <text
              x={field.x}
              y={field.z + 0.012}
              textAnchor="middle"
              fill="#f2efe9"
              fontSize={0.03}
              fontWeight={700}
            >
              {field.index + 1}
            </text>
          </g>
        ))}
        {layout.figures.map((figure) => (
          <g key={figure.id} className={figure.active ? "is-active" : undefined}>
            <circle cx={figure.x} cy={figure.z - 0.018} r={0.014} fill="#f2efe9" />
            <path
              d={`M ${figure.x - 0.018} ${figure.z + 0.03} Q ${figure.x} ${figure.z - 0.01} ${figure.x + 0.018} ${figure.z + 0.03} Z`}
              fill="#0b0d10"
              stroke={figure.active ? "#c9a227" : "#f2efe9"}
              strokeWidth={0.006}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}
