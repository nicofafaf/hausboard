"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import PackReel from "@/components/wochenpack/PackReel";
import {
  CHEST_BY_ID,
  CHEST_ORDER,
  OPEN_MS,
  STOP_HOLD_MS,
  chestPrice,
  highlightChancePercent,
  isRareStage,
  priceLabel,
  reelDurationFor,
  type ChestId,
} from "@/lib/kisten/staffel";
import {
  playChestSound,
  playReelPulse,
  unlockKistenTone,
} from "@/lib/kisten/klang";
import type { KistenDrawView, KistenOverview } from "@/lib/kisten/store";
import { REEL_STOP_INDEX, STAGE_BY_ID, type ReelEntry } from "@/lib/wochenpack/stages";
import ChestArt from "./ChestArt";
import { KistenProbability, KistenResult, SoundButton } from "./KistenTeile";

type Phase = "choose" | "opening" | "reel" | "stop" | "result";

const POLL_MS = 3000;

function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export default function KistenStaffelTv({
  initial,
  soundEnabled = false,
}: {
  initial: KistenOverview;
  soundEnabled?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>(() => (initial.latest ? "result" : "choose"));
  const [overview, setOverview] = useState(initial);
  const [selected, setSelected] = useState<ChestId>("alltag");
  const [draw, setDraw] = useState<KistenDrawView | null>(initial.latest);
  const [reel, setReel] = useState<ReelEntry[] | null>(null);
  const [soundOn, setSoundOn] = useState(soundEnabled);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const soundRef = useRef(soundOn);
  soundRef.current = soundOn;
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const busyRef = useRef(false);
  const skipRef = useRef(false);
  const activeDrawRef = useRef<KistenDrawView | null>(initial.latest);
  const activeChestRef = useRef<ChestId>(initial.latest?.chestId ?? "alltag");
  const latestIdRef = useRef<string | null>(initial.latest?.id ?? null);
  const skipResolvers = useRef<Set<() => void>>(new Set());
  const timers = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of timers.current) window.clearTimeout(timer);
      skipResolvers.current.forEach((resolve) => resolve());
      skipResolvers.current.clear();
    };
  }, []);

  const waitSkippable = useCallback((ms: number) => {
    return new Promise<void>((resolve) => {
      if (skipRef.current || ms <= 0) {
        resolve();
        return;
      }
      const finish = () => {
        window.clearTimeout(timer);
        skipResolvers.current.delete(finish);
        resolve();
      };
      const timer = window.setTimeout(finish, ms);
      skipResolvers.current.add(finish);
    });
  }, []);

  const finishStop = useCallback((target: KistenDrawView, chestId: ChestId) => {
    playChestSound(chestId, "stop", soundRef.current);
    setDraw(target);
    setReel(null);
    if (reducedMotion()) {
      setPhase("result");
      return;
    }
    setPhase("stop");
    const timer = window.setTimeout(() => setPhase("result"), STOP_HOLD_MS);
    timers.current.push(timer);
  }, []);

  const skip = useCallback(() => {
    const current = phaseRef.current;
    if (current !== "opening" && current !== "reel" && current !== "stop") return;
    skipRef.current = true;
    skipResolvers.current.forEach((resolve) => resolve());
    if (current === "reel" || current === "stop") {
      for (const timer of timers.current) window.clearTimeout(timer);
      timers.current = [];
      const target = activeDrawRef.current;
      if (target) finishStop(target, activeChestRef.current);
    }
  }, [finishStop]);

  const playDraw = useCallback(
    async (target: KistenDrawView, entries: ReelEntry[] | null) => {
      activeDrawRef.current = target;
      activeChestRef.current = target.chestId;
      setDraw(target);
      setSelected(target.chestId);
      skipRef.current = false;
      setReel(null);
      setPhase("opening");
      playChestSound(target.chestId, "open", soundRef.current);
      await waitSkippable(OPEN_MS);
      if (reducedMotion() || skipRef.current || !entries || entries.length === 0) {
        finishStop(target, target.chestId);
        return;
      }
      setReel(entries);
      setPhase("reel");
      playReelPulse(target.stage, soundRef.current);
    },
    [finishStop, waitSkippable],
  );

  const startDraw = useCallback(
    async (requested?: ChestId) => {
      if (busyRef.current) return;
      const chestId = requested ?? selected;
      unlockKistenTone();
      busyRef.current = true;
      setBusy(true);
      setError(null);
      activeDrawRef.current = null;
      activeChestRef.current = chestId;
      skipRef.current = false;
      setReel(null);
      setPhase("opening");
      playChestSound(chestId, "open", soundRef.current);
      try {
        const responsePromise = fetch("/api/kisten", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chestId }),
        });
        const opening = waitSkippable(OPEN_MS);
        const response = await responsePromise;
        const data = (await response.json()) as {
          draw?: KistenDrawView;
          balance?: number;
          freeAlltagUsed?: boolean;
          reel?: ReelEntry[] | null;
          error?: string;
        };
        if (!response.ok || !data.draw) {
          throw new Error(data.error ?? "Der Zug wurde nicht gespeichert.");
        }
        await opening;
        const nextDraw = data.draw;
        activeDrawRef.current = nextDraw;
        latestIdRef.current = nextDraw.id;
        setDraw(nextDraw);
        setSelected(nextDraw.chestId);
        setOverview((current) => ({
          ...current,
          balance: typeof data.balance === "number" ? data.balance : current.balance,
          freeAlltagUsed: Boolean(data.freeAlltagUsed),
          latest: nextDraw,
          history: [nextDraw, ...current.history.filter((entry) => entry.id !== nextDraw.id)].slice(0, 20),
        }));
        if (reducedMotion() || skipRef.current || !data.reel || data.reel.length === 0) {
          finishStop(nextDraw, chestId);
          return;
        }
        setReel(data.reel);
        setPhase("reel");
        playReelPulse(nextDraw.stage, soundRef.current);
      } catch (drawError) {
        setError(
          drawError instanceof Error
            ? drawError.message
            : "Der Zug wurde nicht gespeichert. Bitte noch einmal.",
        );
        setPhase("choose");
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [finishStop, selected, waitSkippable],
  );

  const onReelDone = useCallback(() => {
    if (phaseRef.current !== "reel") return;
    const target = activeDrawRef.current;
    if (!target) return;
    finishStop(target, activeChestRef.current);
  }, [finishStop]);

  // Handy zieht, TV zeigt den neuen Zug mit derselben Animation.
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible" || busyRef.current) return;
      try {
        const response = await fetch("/api/kisten", { cache: "no-store" });
        if (!response.ok) return;
        const data = (await response.json()) as KistenOverview & { reel?: ReelEntry[] | null };
        if (!alive) return;
        setOverview((current) => ({
          ...current,
          balance: data.balance,
          freeAlltagUsed: data.freeAlltagUsed,
          latest: data.latest,
          history: data.history,
        }));
        if (data.latest && data.latest.id !== latestIdRef.current) {
          latestIdRef.current = data.latest.id;
          if (phaseRef.current === "choose" || phaseRef.current === "result") {
            busyRef.current = true;
            setBusy(true);
            try {
              await playDraw(data.latest, data.reel ?? null);
            } finally {
              busyRef.current = false;
              setBusy(false);
            }
          }
        }
      } catch {
        // Kein Netz: nächster Versuch in 3 s.
      }
    };
    const id = window.setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [playDraw]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        setSelected((current) => {
          const index = CHEST_ORDER.indexOf(current);
          const step = event.key === "ArrowLeft" ? -1 : 1;
          return CHEST_ORDER[(index + step + CHEST_ORDER.length) % CHEST_ORDER.length];
        });
        return;
      }
      if (event.key !== "Enter" && event.key !== " ") return;
      const phaseNow = phaseRef.current;
      const target = event.target as HTMLElement | null;
      const onButton = target?.tagName === "BUTTON" || target?.tagName === "A";
      if (phaseNow === "opening" || phaseNow === "reel" || phaseNow === "stop") {
        event.preventDefault();
        skip();
      } else if (phaseNow === "result") {
        event.preventDefault();
        setPhase("choose");
      } else if (phaseNow === "choose" && !onButton) {
        event.preventDefault();
        void startDraw();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [skip, startDraw]);

  const selectedChest = CHEST_BY_ID[selected];
  const price = chestPrice(selected, overview.freeAlltagUsed);
  const canAfford = price === 0 || overview.balance >= price;
  const animating = phase === "opening" || phase === "reel" || phase === "stop";

  return (
    <main
      className={`kkv kkv--${phase}`}
      data-phase={phase}
      data-chest={animating || phase === "result" ? activeChestRef.current : selected}
      data-rare={draw && isRareStage(draw.stage) ? "true" : "false"}
      aria-label="Kistenstaffel am TV"
    >
      <header className="kkv__top">
        <span className="kkv__brand">Kistenstaffel</span>
        <span className="kkv__taler">{overview.balance} Taler</span>
        <SoundButton on={soundOn} onToggle={() => setSoundOn((value) => !value)} variant="tv" />
      </header>

      {error ? (
        <p className="kkv__error" role="alert">
          {error}
        </p>
      ) : null}

      {phase === "choose" ? (
        <>
          <nav className="kkv__chests" aria-label="Kiste wählen">
            {CHEST_ORDER.map((id) => {
              const chest = CHEST_BY_ID[id];
              return (
                <button
                  key={id}
                  type="button"
                  className={`kkv__chest${selected === id ? " is-active" : ""}`}
                  data-material={chest.material}
                  aria-pressed={selected === id}
                  onClick={() => setSelected(id)}
                >
                  <span className="kkv__chestno">Stufe {chest.order}</span>
                  <strong>{chest.label}</strong>
                  <span className="kkv__chestprice">
                    {id === "alltag"
                      ? overview.freeAlltagUsed
                        ? "15 Taler"
                        : "Gratis"
                      : `${chest.price} Taler`}
                  </span>
                </button>
              );
            })}
          </nav>
          <section className="kkv__picked" data-material={selectedChest.material}>
            <div className="kkv__artwrap">
              <span className="kkv__beamline" aria-hidden />
              <ChestArt chestId={selected} open={false} />
            </div>
            <div className="kkv__intro">
              <p className="kkv__kicker">
                Stufe {selectedChest.order} von 5 · {selectedChest.materialWord}
              </p>
              <h1 className="kkv__name">{selectedChest.label}</h1>
              <p className="kkv__character">{selectedChest.character}</p>
              <p className="kkv__price">
                <strong>{priceLabel(selected, overview.freeAlltagUsed)}</strong>
                <span>
                  Highlight: {selectedChest.highlightWord} ·{" "}
                  {highlightChancePercent(selected).toString().replace(".", ",")} %
                </span>
              </p>
              <KistenProbability chestId={selected} variant="tv" />
              <button
                type="button"
                className="kkv__draw"
                disabled={busy || !canAfford}
                onClick={() => void startDraw()}
              >
                {!canAfford
                  ? `Zu wenig Taler · ${price} nötig`
                  : price === 0
                    ? "Ziehen · Gratis"
                    : `Ziehen · ${price} Taler`}
              </button>
            </div>
          </section>
          <p className="kkv__hint">Pfeiltasten wählen · OK zieht</p>
        </>
      ) : null}

      {animating ? (
        <section className="kkv__stage" onClick={skip}>
          <p className="kkv__stagekicker">
            {phase === "opening"
              ? "Die Kiste öffnet sich"
              : draw
                ? `${CHEST_BY_ID[activeChestRef.current].label} · ${STAGE_BY_ID[draw.stage].word}`
                : "Die Kiste öffnet sich"}
          </p>
          <div className={`kkv__scene${phase === "stop" ? " is-stopped" : ""}`} data-material={CHEST_BY_ID[activeChestRef.current].material}>
            <span className="kkv__scenecone" aria-hidden />
            <ChestArt chestId={activeChestRef.current} open={phase !== "opening"} />
            {phase === "reel" && reel ? (
              <div className="kkv__reelwrap">
                <PackReel
                  key={activeDrawRef.current?.id ?? "reel"}
                  entries={reel}
                  stopIndex={REEL_STOP_INDEX}
                  duration={reelDurationFor(activeDrawRef.current?.stage ?? "alltag")}
                  onDone={onReelDone}
                  variant="tv"
                />
              </div>
            ) : null}
            {phase === "stop" ? <span className="kkv__flash" aria-hidden /> : null}
          </div>
          <button type="button" className="kkv__skip" onClick={(event) => { event.stopPropagation(); skip(); }}>
            OK zum Überspringen
          </button>
        </section>
      ) : null}

      {phase === "result" && draw ? (
        <KistenResult key={draw.id} draw={draw} variant="tv">
          <button
            type="button"
            className="kk-btn kk-btn--primary kk-btn--tv"
            disabled={busy || (chestPrice(draw.chestId, overview.freeAlltagUsed) > 0 && overview.balance < chestPrice(draw.chestId, overview.freeAlltagUsed))}
            onClick={() => void startDraw(draw.chestId)}
          >
            {(() => {
              const again = chestPrice(draw.chestId, overview.freeAlltagUsed);
              if (overview.balance < again) return "Zu wenig Taler";
              return again === 0 ? "Nochmal · Gratis" : `Nochmal · ${again} Taler`;
            })()}
          </button>
          <button
            type="button"
            className="kk-btn kk-btn--quiet kk-btn--tv"
            onClick={() => {
              setError(null);
              setPhase("choose");
            }}
          >
            Kiste wählen
          </button>
        </KistenResult>
      ) : null}
    </main>
  );
}
