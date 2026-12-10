"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import type { PublicFamiliePartyState } from "@/lib/games/engine";
import { planBrett, planForQualityStep, brettLayout } from "@/lib/familieparty/brett-layout";
import { brettBoardView } from "@/lib/familieparty/brett-live";
import { brettQualityStep } from "@/lib/familieparty/brett-budget";
import { feldZoom } from "@/lib/familieparty/stage-feedback";
import { useZugLauf } from "../useZugLauf";
import BrettScene, { type BrettFeedback, type BrettSceneStats } from "./BrettScene";

/**
 * Das echte 3D-Brett am TV.
 *
 * Eine Quelle: der Serverstand. Figuren stehen auf ihren Feldern, laufen
 * während der Zug-Sequenz Feld für Feld, der Talerstand ist der Serverstand.
 * Es gibt keine Demo-Daten und keine Knöpfe in der Szene.
 *
 * Die Kamera folgt der aktiven Figur. Während des Feldreizes zoomt sie leicht
 * heran; danach kehrt sie zurück. Bei ruhigem Brett atmen Figur und Kamera.
 */
export default function BrettLive({
  fp,
  players,
  code,
  bewegung = true,
}: {
  fp: PublicFamiliePartyState;
  players: readonly { id: string; name: string }[];
  code: string;
  bewegung?: boolean;
}) {
  const lauf = useZugLauf(fp, code);
  const plan = useMemo(() => planForQualityStep(planBrett("tv"), 3), []);
  const quality = useMemo(() => brettQualityStep("tv", 0), []);
  const stageRef = useRef<HTMLDivElement>(null);
  const [renderScale, setRenderScale] = useState(0.35);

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

  const onStats = useCallback((stats: BrettSceneStats) => {
    const node = stageRef.current;
    if (!node) return;
    node.dataset.fps = String(stats.fps);
    node.dataset.drawCalls = String(stats.drawCalls);
    node.dataset.triangles = String(stats.triangles);
    // Stufenlose Auflösung: kleine Schritte, damit kein Umschalten sichtbar wird.
    setRenderScale((current) => {
      const next =
        stats.fps < 45
          ? Math.max(0.3, current - 0.05)
          : stats.fps > 55
            ? Math.min(0.5, current + 0.05)
            : current;
      return Math.abs(next - current) < 0.001 ? current : next;
    });
  }, []);

  const onReady = useCallback(() => {
    if (stageRef.current) stageRef.current.dataset.ready = "1";
  }, []);

  return (
    <div
      ref={stageRef}
      className={`fp-live${phase === "feld" ? " is-feld" : ""}${bewegung ? "" : " is-still"}`}
      data-phase={phase}
      data-zoom={zoom}
      data-scale={renderScale.toFixed(2)}
    >
      <div
        className="fp-live__stage"
        role="img"
        aria-label={`Stadtkarte in 3D. ${players
          .map((player) => `${player.name} auf Feld ${(fp.positions[player.id] ?? 0) + 1}`)
          .join(", ")}.`}
      >
        <BrettScene
          profile="tv"
          layout={layout}
          focus={focus}
          reducedMotion={!bewegung}
          feedback={feedback}
          shadows={false}
          shadowMapSize={quality.shadowMapSize}
          cameraMode={focus ? "folge" : "uebersicht"}
          zoom={zoom}
          renderScale={Math.min(1.5, renderScale)}
          moving={bewegt}
          ambient={bewegung}
          onStats={onStats}
          onReady={onReady}
        />
      </div>
    </div>
  );
}
