"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createBoardState,
  rollBoardTurn,
  totalBoardKeys,
  type BoardState,
} from "@/lib/familieparty/board-engine";
import { boardNodeLabel } from "@/lib/familieparty/board-graph";
import { stageLabel } from "@/lib/familieparty/board-stage";
import {
  BRETT_QUALITY_LADDER,
  brettQualityStep,
  decideBrettProfile,
  nextBrettQualityStep,
  type BrettProfile,
} from "@/lib/familieparty/brett-budget";
import {
  brettCameraPose,
  brettFieldWorld,
  brettLayout,
  planBrett,
  planForQualityStep,
  type BrettBoardView,
} from "@/lib/familieparty/brett-layout";
import BrettScene, { type BrettFeedback, type BrettSceneStats } from "./BrettScene";
import { brettLoadReport } from "./brett-load";
import { playBrassSound } from "./brett-sound";
import styles from "./BrettStage3D.module.css";

/** Das 3D-Brett unter /familieparty/brett?ansicht=3d. */

const PLAYER_SEEDS = [
  { id: "p:1", name: "Ada" },
  { id: "p:2", name: "Bo" },
  { id: "p:3", name: "Cleo" },
];

let coldLoadMs: number | null = null;
let warmLoadMs: number | null = null;

function readProfile(): BrettProfile {
  const hints = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  return decideBrettProfile({
    width: window.innerWidth,
    saveData: hints.connection?.saveData,
    deviceMemory: hints.deviceMemory,
  });
}

function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(query.matches);
    const listener = (event: MediaQueryListEvent) => setReduced(event.matches);
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  }, []);
  return reduced;
}

export default function BrettStage3D() {
  const [mounted, setMounted] = useState(false);
  const [debug, setDebug] = useState(false);
  const [profile, setProfile] = useState<BrettProfile>("tv");
  const [qualityStep, setQualityStep] = useState(0);
  const [stats, setStats] = useState<BrettSceneStats | null>(null);
  const [loadMs, setLoadMs] = useState<{ cold: number | null; warm: number | null }>({
    cold: coldLoadMs,
    warm: warmLoadMs,
  });
  const [ready, setReady] = useState(false);
  const [feedback, setFeedback] = useState<BrettFeedback | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [cameraMode, setCameraMode] = useState<"abschnitt" | "uebersicht">("abschnitt");
  const [status, setStatus] = useState("Das Brett steht. Würfeln startet den Zug.");
  const [counter, setCounter] = useState(10);
  const [shopOpen, setShopOpen] = useState(false);
  const [state, setState] = useState<BoardState>(() =>
    createBoardState(PLAYER_SEEDS, { totalRounds: 10 }),
  );

  const reducedMotion = useReducedMotion();
  const startedAt = useRef(0);
  const token = useRef(0);
  const timer = useRef<number | null>(null);
  const soundTimer = useRef<number | null>(null);
  const forcedQuality = useRef<number | null>(null);

  useEffect(() => {
    setProfile(readProfile());
    setMounted(true);
    startedAt.current = performance.now();
    const params = new URLSearchParams(window.location.search);
    setDebug(params.get("debug") === "1");
    const raw = params.get("stufe");
    if (raw !== null) {
      const value = Number(raw);
      if (Number.isInteger(value) && value >= 0 && value <= 3) {
        forcedQuality.current = value;
        setQualityStep(value);
      }
    }
  }, []);

  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (soundTimer.current !== null) window.clearTimeout(soundTimer.current);
  }, []);

  const plan = useMemo(() => {
    const base = planBrett(profile);
    return qualityStep === 0 ? base : planForQualityStep(base, qualityStep);
  }, [profile, qualityStep]);

  const view: BrettBoardView = useMemo(
    () => ({
      players: state.players.map((player) => ({
        id: player.id,
        name: player.name,
        position: player.position,
      })),
      goal: state.goal,
      activeId: state.players[state.turnIndex]?.id ?? null,
      die: state.lastRoll?.die ?? null,
    }),
    [state],
  );

  const layout = useMemo(() => brettLayout(view, plan), [view, plan]);
  const quality = brettQualityStep(profile, qualityStep);
  // Innenauflösung: am Fernseher 0,7 bis 0,75 der Fenstergröße, am Handy bis 1,5.
  const renderScale = useMemo(() => {
    if (profile === "phone") return Math.min(window.devicePixelRatio || 1, 1.5);
    return qualityStep >= 3 ? 0.7 : 0.75;
  }, [profile, qualityStep]);

  const focus = useMemo(() => {
    const target =
      focusId ??
      (cameraMode === "abschnitt" ? (state.players[state.turnIndex]?.position ?? null) : null);
    if (!target) return null;
    return brettFieldWorld(target);
  }, [focusId, cameraMode, state.players, state.turnIndex]);

  const activePlayer = state.players[state.turnIndex] ?? null;
  const activePosition = activePlayer?.position ?? null;

  const announce = useCallback(
    (text: string, nodeId: string | null, kind: BrettFeedback["kind"]) => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      if (soundTimer.current !== null) window.clearTimeout(soundTimer.current);
      token.current += 1;
      setStatus(text);
      setFocusId(nodeId);
      setFeedback({ kind, token: token.current });
      timer.current = window.setTimeout(() => setFocusId(null), 1500);
    },
    [],
  );

  const handleRoll = useCallback(() => {
    if (!activePlayer || state.finished) return;
    try {
      const next = rollBoardTurn(state, activePlayer.id);
      setState(next);
      const die = next.lastRoll?.die ?? 0;
      const landing = next.lastLanding;
      announce(
        `${activePlayer.name} würfelt ${die}.` +
          (landing ? ` Feld ${stageLabel(landing.nodeId)}.` : ""),
        landing?.nodeId ?? activePlayer.position,
        "wurf",
      );
      soundTimer.current = window.setTimeout(() => playBrassSound(), 690);
    } catch (cause) {
      setStatus(cause instanceof Error ? cause.message : "Der Zug ging gerade nicht.");
    }
  }, [activePlayer, announce, state]);

  const handleTaler = useCallback(() => {
    setCounter((value) => value + 3);
    announce("Taler: drei springen in den Zähler.", activePosition, "taler");
    soundTimer.current = window.setTimeout(() => playBrassSound(), 420);
  }, [activePosition, announce]);

  const handleKey = useCallback(() => {
    const node = activePosition ?? "local-museum";
    announce("Schlüssel: das Feld leuchtet warm, der Schlüssel dreht sich einmal.", node, "schluessel");
  }, [activePosition, announce]);

  const handleLock = useCallback(() => {
    announce("Schleuse: die Tore öffnen, das Wasser steigt, das Licht geht an.", "local-schleuse-horkheim", "schleuse");
    soundTimer.current = window.setTimeout(() => playBrassSound(), 520);
  }, [announce]);

  const handleShop = useCallback(() => {
    setShopOpen(true);
    announce("Shop: Kauf quittiert, zwei Taler abgebucht.", "local-weindorf", "shop");
  }, [announce]);

  const handleReady = useCallback(() => {
    const value = performance.now() - startedAt.current;
    if (coldLoadMs === null) coldLoadMs = value;
    else warmLoadMs = value;
    setLoadMs({ cold: coldLoadMs, warm: warmLoadMs });
    setReady(true);
  }, []);

  const statsRef = useRef<BrettSceneStats | null>(null);

  const handleStats = useCallback(
    (next: BrettSceneStats) => {
      statsRef.current = next;
      // Ohne Debug-Karten muss die Messung keinen Neuaufbau auslösen.
      if (debug) setStats(next);
      if (forcedQuality.current !== null) return;
      setQualityStep((step) =>
        nextBrettQualityStep(step, {
          fps: next.fps,
          drawCalls: next.drawCalls,
          triangles: next.triangles,
          budget: plan.budget,
        }),
      );
    },
    [plan.budget, debug],
  );

  const measurements = useMemo(() => (ready ? brettLoadReport() : []), [ready]);

  useEffect(() => {
    if (!ready || typeof window === "undefined") return;
    (window as unknown as { __fpBrett?: unknown }).__fpBrett = {
      profile,
      debug,
      plan,
      stats: statsRef.current ?? stats,
      loadMs,
      qualityStep,
      counter,
      cameraMode,
      assets: measurements.map((asset) => ({
        id: asset.requestedId,
        label: asset.label,
        fallback: asset.fallback,
        targetHeight: asset.measurement?.targetHeight ?? asset.asset.height,
        measuredHeight: asset.measurement?.measuredHeight ?? asset.asset.height,
        deviation: asset.measurement?.worstDeviation ?? 0,
        triangles: asset.triangles,
        loadMs: Math.round(asset.loadMs),
      })),
    };
  }, [ready, debug, profile, plan, stats, loadMs, qualityStep, counter, cameraMode, measurements]);

  if (!mounted) {
    return (
      <main className={styles.page}>
        <p className={styles.status}>Das 3D-Brett wird vorbereitet.</p>
      </main>
    );
  }

  const keys = totalBoardKeys(activePlayer?.keys);
  const actions: Array<{ label: string; onClick: () => void; hint: string }> = [
    { label: "Würfeln", onClick: handleRoll, hint: "Würfel heben, drehen, Zahl steht" },
    { label: "Taler", onClick: handleTaler, hint: "Taler springt in den Zähler" },
    { label: "Schlüssel", onClick: handleKey, hint: "Feld leuchtet, Schlüssel dreht sich" },
    { label: "Schleuse", onClick: handleLock, hint: "Tore auf, Wasser steigt, Licht" },
    { label: "Shop", onClick: handleShop, hint: "Kauf am Tresen" },
  ];

  const boardRatio = brettCameraPose(null, 1.54, "uebersicht");

  return (
    <main className={styles.page}>
      <div className={styles.stage}>
        <div className={styles.canvas}>
          <BrettScene
            profile={profile}
            layout={layout}
            focus={focus}
            reducedMotion={reducedMotion}
            feedback={feedback}
            shadows={quality.shadows}
            shadowMapSize={quality.shadowMapSize}
            cameraMode={cameraMode}
            renderScale={renderScale}
            onStats={handleStats}
            onReady={handleReady}
          />
        </div>
        <div className={styles.stageHead}>
          <span className={styles.badge}>FamilieParty</span>
          <span className={styles.turn}>
            {activePlayer ? `${activePlayer.name} ist am Zug` : "Auswertung"} · Runde{" "}
            {Math.min(state.round, state.totalRounds)} / {state.totalRounds}
          </span>
          <button
            type="button"
            className={styles.small}
            onClick={() => setCameraMode((mode) => (mode === "abschnitt" ? "uebersicht" : "abschnitt"))}
          >
            {cameraMode === "abschnitt" ? "Gesamtbrett" : "Ans Feld"}
          </button>
        </div>
      </div>

      <section className={styles.hud} aria-label="Spielstand">
        <ul className={styles.players}>
          {state.players.map((player) => (
            <li key={player.id} className={player.id === activePlayer?.id ? styles.active : ""}>
              <strong>{player.name}</strong>
              <span>{player.coins} Taler</span>
              <span>{totalBoardKeys(player.keys)} Schlüssel</span>
            </li>
          ))}
        </ul>

        <div className={styles.controls} role="group" aria-label="Ereignisse auslösen">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              className={styles.action}
              onClick={action.onClick}
              title={action.hint}
            >
              {action.label}
            </button>
          ))}
        </div>

        <p className={styles.status} aria-live="polite" role="status">
          {status}
        </p>

        <dl className={styles.readouts}>
          <div>
            <dt>Würfel</dt>
            <dd>{state.lastRoll?.die ?? "–"}</dd>
          </div>
          <div>
            <dt>Taler</dt>
            <dd>{counter}</dd>
          </div>
          <div>
            <dt>Schlüssel</dt>
            <dd>{keys}</dd>
          </div>
          <div>
            <dt>Schleuse</dt>
            <dd>{feedback?.kind === "schleuse" ? "offen" : "zu"}</dd>
          </div>
        </dl>

        <Link className={styles.link} href="/familieparty/brett">
          Zum 2D-Brett
        </Link>
      </section>

      {debug ? (
        <aside className={styles.debug} aria-label="Messwerte">
          <section className={styles.card}>
            <h2>Bildrate und Budget</h2>
            <ul className={styles.facts}>
              <li>Bildrate: {stats ? `${stats.fps} fps` : "wird gemessen"}</li>
              <li>Draw Calls: {stats?.drawCalls ?? "–"}</li>
              <li>Dreiecke: {stats?.triangles?.toLocaleString("de-DE") ?? "–"}</li>
              <li>
                Budget: {plan.budget.maxDrawCalls} Draw Calls,{" "}
                {plan.budget.maxTriangles.toLocaleString("de-DE")} Dreiecke
              </li>
              <li>
                Ladezeit: kalt {loadMs.cold ? `${Math.round(loadMs.cold)} ms` : "–"} · warm{" "}
                {loadMs.warm ? `${Math.round(loadMs.warm)} ms` : "–"}
              </li>
              <li>
                Sparstufe {qualityStep}: {BRETT_QUALITY_LADDER[qualityStep]?.note ?? "volle Fassung"}
              </li>
              <li>Innenauflösung: {renderScale.toFixed(2)}× (Bild wird hochgezogen)</li>
              <li>Zeichnen: nur bei Bewegung, Eingabe oder Kamerafahrt</li>
              <li>
                Kamera: {cameraMode} · Ziel {boardRatio.target.map((value) => value.toFixed(2)).join(" / ")}
              </li>
            </ul>
          </section>

          <section className={styles.card}>
            <h2>Modelle: Soll und Ist</h2>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">Modell</th>
                  <th scope="col">Soll-H</th>
                  <th scope="col">Ist-H</th>
                  <th scope="col">Abw.</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {measurements.length === 0 ? (
                  <tr>
                    <td colSpan={5}>Modelle werden geladen.</td>
                  </tr>
                ) : (
                  measurements.map((asset) => (
                    <tr key={asset.requestedId}>
                      <td>{asset.label}</td>
                      <td>{asset.measurement?.targetHeight.toFixed(4) ?? "–"}</td>
                      <td>
                        {asset.measurement
                          ? (asset.measurement.measuredHeight * asset.measurement.factor).toFixed(4)
                          : "–"}
                      </td>
                      <td>
                        {asset.measurement
                          ? `${(asset.measurement.worstDeviation * 100).toFixed(1)} %`
                          : "–"}
                      </td>
                      <td>
                        {asset.fallback === "none"
                          ? "3D"
                          : asset.fallback === "ersatzmodell"
                            ? "Ersatzmodell"
                            : "Silhouette"}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          <section className={styles.card}>
            <h2>Brett als Text</h2>
            <ul className={styles.facts}>
              {state.players.map((player) => (
                <li key={player.id}>
                  {player.name}: {stageLabel(player.position)}, {player.coins} Taler,{" "}
                  {totalBoardKeys(player.keys)} Schlüssel
                </li>
              ))}
              <li>Zielmarke: {boardNodeLabel(state.goal)}</li>
              <li>Würfel: {state.lastRoll?.die ?? "noch nicht gewürfelt"}</li>
              <li>Schleuse: {feedback?.kind === "schleuse" ? "Tore offen" : "geschlossen"}</li>
              <li>Shop: {shopOpen ? "Kauf quittiert" : "kein Kauf"}</li>
            </ul>
          </section>
        </aside>
      ) : null}
    </main>
  );
}
