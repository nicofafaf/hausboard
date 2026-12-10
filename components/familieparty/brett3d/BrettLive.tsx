"use client";

import { useMemo } from "react";
import type { PublicFamiliePartyState } from "@/lib/games/engine";
import { planBrett, brettLayout } from "@/lib/familieparty/brett-layout";
import { brettBoardView } from "@/lib/familieparty/brett-live";
import { brettQualityStep } from "@/lib/familieparty/brett-budget";
import { useZugLauf } from "../useZugLauf";
import BrettScene from "./BrettScene";

/**
 * Das echte 3D-Brett am TV.
 *
 * Eine Quelle: der Serverstand. Figuren stehen auf ihren Feldern, laufen
 * während der Zug-Sequenz Feld für Feld, der Talerstand ist der Serverstand.
 * Es gibt keine Demo-Daten und keine Knöpfe in der Szene.
 *
 * Die Szene bekommt ein neues Bild nur bei einem neuen Zug-Stand; die Zeit
 * zwischen zwei Feldern ist reine Darstellung und läuft ohne React-Umlauf.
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
  const plan = useMemo(() => planBrett("tv"), []);
  const quality = useMemo(() => brettQualityStep("tv", 0), []);

  const bewegend = lauf.laeuft ? (lauf.seq?.playerId ?? null) : null;
  const jetzt = lauf.frame?.position ?? null;
  const die = lauf.frame?.die ?? fp.lastRoll?.die ?? null;
  const aktivId = fp.lastMove?.playerId ?? null;

  // Nur Werte im Vergleich: ein neues Frame-Objekt mit gleichem Feld darf
  // kein neues Brett und kein neues 3D-Bild auslösen.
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
    [players, fp.positions, bewegend, jetzt, die, aktivId],
  );

  const layout = useMemo(() => brettLayout(view, plan), [view, plan]);

  const phase = lauf.laeuft ? (lauf.frame?.phase ?? "ruhe") : "ruhe";
  // Die 3D-Szene zeichnet, solange die Figur läuft – und im Feldreiz nach
  // der Landung, damit die Wirkung sichtbar bleibt.
  const bewegt = bewegung && lauf.laeuft && (phase === "lauf" || phase === "feld");

  return (
    <div
      className={`fp-live${phase === "feld" ? " is-feld" : ""}${bewegung ? "" : " is-still"}`}
      data-phase={phase}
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
          focus={null}
          reducedMotion={!bewegung}
          feedback={null}
          shadows={quality.shadows}
          shadowMapSize={quality.shadowMapSize}
          cameraMode="uebersicht"
          renderScale={0.75}
          moving={bewegt}
        />
      </div>
    </div>
  );
}
