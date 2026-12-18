"use client";

import { useCallback, useEffect, useMemo } from "react";
import BrettScene, { type BrettSceneStats } from "@/components/familieparty/brett3d/BrettScene";
import { brettVorwaermen } from "@/components/familieparty/brett3d/brett-load";
import { figurenVorwaermen } from "@/components/familieparty/brett3d/figuren-load";
import type { BrettProfile } from "@/lib/familieparty/brett-budget";
import { brettBoardView } from "@/lib/familieparty/brett-live";
import { brettLayout, planBrett } from "@/lib/familieparty/brett-layout";

const SPIELER = [
  { id: "p:ada", name: "Ada" },
  { id: "p:bo", name: "Bo" },
  { id: "p:cy", name: "Cy" },
  { id: "p:di", name: "Di" },
];

const POSITIONEN: Record<string, number> = { "p:ada": 3, "p:bo": 7, "p:cy": 12, "p:di": 17 };

export default function BrettBuehne({ profile }: { profile: BrettProfile }) {
  // Wie in BrettLive: Kern-Assets und Figuren früh und parallel anstoßen,
  // statt sie nacheinander über die Suspense-Grenzen zu laden.
  useEffect(() => {
    brettVorwaermen(profile);
    figurenVorwaermen(profile);
  }, [profile]);
  const plan = useMemo(() => planBrett(profile), [profile]);
  const layout = useMemo(
    () =>
      brettLayout(
        brettBoardView({
          players: SPIELER,
          positions: POSITIONEN,
          bewegend: null,
          position: null,
          die: 4,
          aktivId: "p:ada",
        }),
        plan,
      ),
    [plan],
  );
  const focus = useMemo(() => {
    const aktiv = layout.figures.find((figur) => figur.active) ?? null;
    return aktiv ? { x: aktiv.x, z: aktiv.z } : null;
  }, [layout]);

  const onStats = useCallback((stats: BrettSceneStats) => {
    const node = document.getElementById("brett-messung");
    if (!node) return;
    node.dataset.fps = String(stats.fps);
    node.dataset.drawCalls = String(stats.drawCalls);
    node.dataset.triangles = String(stats.triangles);
    node.dataset.geometries = String(stats.geometries);
    node.dataset.textures = String(stats.textures);
  }, []);

  const onReady = useCallback(() => {
    const node = document.getElementById("brett-messung");
    if (node) node.dataset.ready = "1";
  }, []);

  return (
    <div
      id="brett-messung"
      className="fp-live"
      data-profile={profile}
      data-fallback="3d"
      data-ready="0"
      style={{
        position: "fixed",
        inset: 0,
        width: "100vw",
        height: "100vh",
        minHeight: "100vh",
        border: "none",
        borderRadius: 0,
      }}
    >
      <div className="fp-live__stage">
        <BrettScene
          profile={profile}
          layout={layout}
          focus={focus}
          reducedMotion
          feedback={null}
          shadows={false}
          shadowMapSize={0}
          cameraMode="uebersicht"
          renderScale={0.5}
          moving={false}
          ambient={false}
          qualityStep={0}
          continuous
          onStats={onStats}
          onReady={onReady}
        />
      </div>
    </div>
  );
}
