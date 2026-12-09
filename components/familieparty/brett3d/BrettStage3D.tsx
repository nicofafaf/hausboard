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
  brettLayout,
  planBrett,
  planForQualityStep,
  stageToWorld,
  type BrettBoardView,
} from "@/lib/familieparty/brett-layout";
import { stagePoint } from "@/lib/familieparty/board-stage";
import BrettScene, { type BrettFeedback, type BrettSceneStats } from "./BrettScene";
import { brettLoadReport } from "./brett-load";
import { playBrassSound } from "./brett-sound";
import styles from "./BrettStage3D.module.css";

/**
 * Die 3D-Ansicht des Bretts unter /familieparty/brett?ansicht=3d.
 * Das 2D-Brett bleibt Standard; diese Ansicht ändert daran nichts.
 */

const PLAYER_SEEDS = [
  { id: "p:1", name: "Ada" },
  { id: "p:2", name: "Bo" },
  { id: "p:3", name: "Cleo" },
];

/** Kalt- und Warmzeit der ersten Sitzung, einmal je Seitenaufruf. */
let coldLoadMs: number | null = null;
let warmLoadMs: number | null = null;

function readProfile(): BrettProfile {
  const navigatorWithHints = navigator as Navigator & {
    connection?: { saveData?: boolean };
    deviceMemory?: number;
  };
  return decideBrettProfile({
    width: window.innerWidth,
    saveData: navigatorWithHints.connection?.saveData,
    deviceMemory: navigatorWithHints.deviceMemory,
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
  const [profile, setProfile] = useState<BrettProfile>("tv");
  const [qualityStep, setQualityStep] = useState(0);
  const [sceneKey, setSceneKey] = useState(0);
  const [stats, setStats] = useState<BrettSceneStats | null>(null);
  const [loadMs, setLoadMs] = useState<{ cold: number | null; warm: number | null }>({
    cold: coldLoadMs,
    warm: warmLoadMs,
  });
  const [ready, setReady] = useState(false);
  const [feedback, setFeedback] = useState<BrettFeedback | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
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
  /** Feste Sparstufe aus `?stufe=0..3` – für Messungen, sonst null. */
  const forcedQuality = useRef<number | null>(null);

  useEffect(() => {
    setProfile(readProfile());
    setMounted(true);
    startedAt.current = performance.now();
    const params = new URLSearchParams(window.location.search);
    const raw = params.get("stufe");
    if (raw !== null) {
      const value = Number(raw);
      if (Number.isInteger(value) && value >= 0 && value <= 3) {
        forcedQuality.current = value;
        setQualityStep(value);
      }
    }
  }, []);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      if (soundTimer.current !== null) window.clearTimeout(soundTimer.current);
    };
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

  const focus = useMemo(() => {
    if (!focusId) return null;
    try {
      return stageToWorld(stagePoint(focusId));
    } catch {
      return null;
    }
  }, [focusId]);

  const announce = useCallback((text: string, nodeId: string | null, kind: BrettFeedback["kind"]) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    if (soundTimer.current !== null) window.clearTimeout(soundTimer.current);
    token.current += 1;
    setStatus(text);
    setFocusId(nodeId);
    setFeedback({ kind, token: token.current });
    timer.current = window.setTimeout(() => setFocusId(null), 1400);
  }, []);

  const activePlayer = state.players[state.turnIndex] ?? null;
  const activePosition = activePlayer?.position ?? null;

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
    const node = state.players.find((player) => player.position === "local-museum")
      ? "local-museum"
      : activePosition;
    announce("Schlüssel: das Feld leuchtet warm, der Schlüssel dreht sich einmal.", node, "schluessel");
  }, [activePosition, announce, state.players]);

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
    if (coldLoadMs === null) {
      coldLoadMs = value;
    } else {
      warmLoadMs = value;
    }
    setLoadMs({ cold: coldLoadMs, warm: warmLoadMs });
    setReady(true);
  }, []);

  const handleStats = useCallback(
    (next: BrettSceneStats) => {
      setStats(next);
      if (forcedQuality.current !== null) return;
      setQualityStep((step) => {
        const target = nextBrettQualityStep(step, {
          fps: next.fps,
          drawCalls: next.drawCalls,
          triangles: next.triangles,
          budget: plan.budget,
        });
        return target;
      });
    },
    [plan.budget],
  );

  const measurements = ready ? brettLoadReport() : [];

  useEffect(() => {
    if (!ready || typeof window === "undefined") return;
    const debug = {
      profile,
      plan,
      stats,
      loadMs,
      qualityStep,
      counter,
      assets: measurements.map((asset) => ({
        id: asset.requestedId,
        label: asset.label,
        fallback: asset.fallback,
        status: asset.measurement?.ok === false ? "abweichend" : "ok",
        targetHeight: asset.measurement?.targetHeight ?? asset.asset.height,
        measuredHeight: asset.measurement?.measuredHeight ?? asset.asset.height,
        targetWidth: asset.measurement?.targetWidth ?? asset.asset.width,
        measuredWidth: asset.measurement?.measuredWidth ?? asset.asset.width,
        deviation: asset.measurement?.worstDeviation ?? 0,
        triangles: asset.triangles,
        loadMs: Math.round(asset.loadMs),
      })),
    };
    (window as unknown as { __fpBrett?: unknown }).__fpBrett = debug;
  }, [ready, profile, plan, stats, loadMs, qualityStep, counter, measurements]);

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
    { label: "Shop", onClick: handleShop, hint: "Kurzer Schwenk zum Tresen" },
  ];

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <div>
          <p className={styles.kicker}>FamilieParty · 3D-Brett</p>
          <h1>Die Stadtkarte in drei Dimensionen</h1>
          <p className={styles.lead}>
            Diese Ansicht ist eine Umschaltung. Das 2D-Brett bleibt der Standard und läuft
            unverändert weiter.
          </p>
        </div>
        <div className={styles.headRight}>
          <span className={styles.badge}>
            {profile === "tv" ? "TV-Fassung" : "Handy-Fassung"} · Sparstufe {qualityStep}
          </span>
          <Link className={styles.link} href="/familieparty/brett">
            Zum 2D-Brett
          </Link>
        </div>
      </header>

      <div className={styles.layout}>
        <section className={styles.stage} aria-label="3D-Brett">
          <div className={styles.canvas}>
            <BrettScene
              key={sceneKey}
              profile={profile}
              layout={layout}
              planAssetIds={Object.keys(plan.counts) as never}
              focus={focus}
              reducedMotion={reducedMotion}
              feedback={feedback}
              shadows={quality.shadows}
              shadowMapSize={quality.shadowMapSize}
              onStats={handleStats}
              onReady={handleReady}
            />
          </div>

          <div className={styles.actions} role="group" aria-label="Ereignisse auslösen">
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
            <button
              type="button"
              className={styles.actionGhost}
              onClick={() => {
                setSceneKey((key) => key + 1);
                setReady(false);
                startedAt.current = performance.now();
              }}
            >
              Warm neu laden
            </button>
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
              <dt>Taler im Zähler</dt>
              <dd>{counter}</dd>
            </div>
            <div>
              <dt>Schlüssel</dt>
              <dd>{keys}</dd>
            </div>
            <div>
              <dt>Schleuse</dt>
              <dd>{feedback?.kind === "schleuse" ? "offen" : "geschlossen"}</dd>
            </div>
            <div>
              <dt>Shop</dt>
              <dd>{shopOpen ? "Kauf quittiert" : "geschlossen"}</dd>
            </div>
          </dl>
        </section>

        <aside className={styles.panel} aria-label="Brett als Text und Messwerte">
          <section>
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
                Geplant: {plan.triangles.toLocaleString("de-DE")} Dreiecke, {plan.drawCalls} Draw
                Calls
              </li>
              <li>
                Sparstufe {qualityStep}: {BRETT_QUALITY_LADDER[qualityStep]?.note ?? "volle Fassung"}
              </li>
            </ul>
          </section>

          <section>
            <h2>Modelle: Soll und Ist</h2>
            <table className={styles.table}>
              <caption className={styles.caption}>
                Höhe und Grundfläche in Metern, Abweichung gegen die Datei
              </caption>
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

          <section>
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
              <li>Taler im Zähler: {counter}</li>
              <li>Schleuse: {feedback?.kind === "schleuse" ? "Tore offen, Wasser steigt" : "geschlossen"}</li>
              <li>Shop: {shopOpen ? "Kauf quittiert" : "kein Kauf"}</li>
              {measurements
                .filter((asset) => asset.fallback !== "none")
                .map((asset) => (
                  <li key={`fallback-${asset.requestedId}`}>
                    {asset.label}: {asset.note ?? "nur als Silhouette gezeichnet"}
                  </li>
                ))}
            </ul>
          </section>
        </aside>
      </div>
    </main>
  );
}
