"use client";

import Link from "next/link";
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
  vibrateStop,
} from "@/lib/kisten/klang";
import type { KistenDrawView, KistenOverview } from "@/lib/kisten/store";
import { REEL_STOP_INDEX, STAGE_BY_ID, type ReelEntry } from "@/lib/wochenpack/stages";
import ChestArt from "./ChestArt";
import { KistenProbability, KistenResult, SoundButton } from "./KistenTeile";

type Phase = "choose" | "opening" | "reel" | "stop" | "result";

function reducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function shortTime(name: string): string {
  return name.length > 28 ? `${name.slice(0, 27).trimEnd()}…` : name;
}

export default function KistenStaffelPhone({
  initial,
  soundEnabled = true,
}: {
  initial: KistenOverview;
  soundEnabled?: boolean;
}) {
  const [phase, setPhase] = useState<Phase>(() => (initial.latest ? "result" : "choose"));
  const [overview, setOverview] = useState(initial);
  const [selected, setSelected] = useState<ChestId>(initial.latest?.chestId ?? "alltag");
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
  const activeDrawRef = useRef<KistenDrawView | null>(null);
  const activeChestRef = useRef<ChestId>(initial.latest?.chestId ?? "alltag");
  const skipResolvers = useRef<Set<() => void>>(new Set());
  const timers = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      for (const timer of timers.current) window.clearTimeout(timer);
      skipResolvers.current.forEach((resolve) => resolve());
      skipResolvers.current.clear();
    };
  }, []);

  // Jede Phase ist eine Sache im Bild: oben beginnen.
  useEffect(() => {
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  }, [phase]);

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
    vibrateStop(true);
    const reduced = reducedMotion();
    setDraw(target);
    setReel(null);
    if (reduced) {
      setPhase("result");
      return;
    }
    setPhase("stop");
    const timer = window.setTimeout(() => setPhase("result"), STOP_HOLD_MS);
    timers.current.push(timer);
  }, []);

  const skip = useCallback(() => {
    if (phaseRef.current !== "opening" && phaseRef.current !== "reel" && phaseRef.current !== "stop") {
      return;
    }
    skipRef.current = true;
    skipResolvers.current.forEach((resolve) => resolve());
    if (phaseRef.current === "reel" || phaseRef.current === "stop") {
      for (const timer of timers.current) window.clearTimeout(timer);
      timers.current = [];
      const target = activeDrawRef.current;
      if (target) finishStop(target, activeChestRef.current);
    }
  }, [finishStop]);

  const startDraw = useCallback(
    async (requested?: ChestId) => {
      if (busyRef.current) return;
      const chestId = requested ?? selected;
      unlockKistenTone();
      const reduced = reducedMotion();
      busyRef.current = true;
      skipRef.current = false;
      activeDrawRef.current = null;
      activeChestRef.current = chestId;
      setBusy(true);
      setError(null);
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
        setDraw(nextDraw);
        setSelected(nextDraw.chestId);
        setOverview((current) => ({
          ...current,
          balance: typeof data.balance === "number" ? data.balance : current.balance,
          freeAlltagUsed: Boolean(data.freeAlltagUsed),
          latest: nextDraw,
          history: [nextDraw, ...current.history.filter((entry) => entry.id !== nextDraw.id)].slice(0, 20),
        }));
        if (reduced || skipRef.current || !data.reel || data.reel.length === 0) {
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

  const showHistoryDraw = (entry: KistenDrawView) => {
    setDraw(entry);
    setSelected(entry.chestId);
    setPhase("result");
  };

  const selectedChest = CHEST_BY_ID[selected];
  const price = chestPrice(selected, overview.freeAlltagUsed);
  const canAfford = price === 0 || overview.balance >= price;
  const highlightPercent = highlightChancePercent(selected);
  const animating = phase === "opening" || phase === "reel" || phase === "stop";
  const activeStage = draw?.stage ?? null;

  return (
    <section
      className={`kkp kkp--${phase}`}
      data-phase={phase}
      data-chest={animating || phase === "result" ? activeChestRef.current : selected}
      data-rare={draw && isRareStage(draw.stage) ? "true" : "false"}
      aria-label="Kistenstaffel"
    >
      <p className="kkp__brand">Kistenstaffel</p>
      <header className="kkp__top">
        <Link className="kkp__back" href="/essen/kisten">
          <span aria-hidden>‹</span> Kisten
        </Link>
        <div className="kkp__taler" aria-label={`${overview.balance} Taler im Haushalt`}>
          <strong>{overview.balance}</strong>
          <span>Taler</span>
        </div>
        <SoundButton on={soundOn} onToggle={() => setSoundOn((value) => !value)} variant="phone" />
      </header>

      {error ? (
        <p className="kkp__error" role="alert">
          {error}
        </p>
      ) : null}

      {phase === "choose" ? (
        <>
          <nav className="kkp__chests" aria-label="Kiste wählen">
            {CHEST_ORDER.map((id) => {
              const chest = CHEST_BY_ID[id];
              return (
                <button
                  key={id}
                  type="button"
                  className={`kkp__chip${selected === id ? " is-active" : ""}`}
                  aria-pressed={selected === id}
                  onClick={() => setSelected(id)}
                >
                  <span className="kkp__chipno">{chest.order}</span>
                  {chest.label.replace("kiste", "")}
                </button>
              );
            })}
          </nav>

          <div className="kkp__picked" data-material={selectedChest.material}>
            <div className="kkp__artwrap">
              <span className="kkp__beamline" aria-hidden />
              <ChestArt chestId={selected} open={false} />
            </div>
            <div className="kkp__intro">
              <p className="kkp__kicker">
                Stufe {selectedChest.order} von 5 · {selectedChest.materialWord}
              </p>
              <h1 className="kkp__name">{selectedChest.label}</h1>
              <p className="kkp__character">{selectedChest.character}</p>
              <p className="kkp__price">
                <strong>{priceLabel(selected, overview.freeAlltagUsed)}</strong>
                <span>
                  Highlight: {selectedChest.highlightWord} ·{" "}
                  {highlightPercent.toString().replace(".", ",")} %
                </span>
              </p>
            </div>
          </div>

          <section className="kkp__chances" aria-labelledby="kkp-chances-title">
            <h2 id="kkp-chances-title" className="kkp__h2">
              Offene Chancen
            </h2>
            <KistenProbability chestId={selected} variant="phone" />
          </section>

          <button
            type="button"
            className="kkp__draw"
            disabled={busy || !canAfford}
            onClick={() => void startDraw()}
          >
            {!canAfford
              ? `Zu wenig Taler · ${price} nötig`
              : price === 0
                ? "Ziehen · Gratis"
                : `Ziehen · ${price} Taler`}
          </button>

          {overview.history.length > 0 ? (
            <section className="kkp__history" aria-labelledby="kkp-history-title">
              <h2 id="kkp-history-title" className="kkp__h2">
                Letzte Züge
              </h2>
              <ul className="kkp__historylist">
                {overview.history.slice(0, 5).map((entry) => (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="kkp__historyitem"
                      onClick={() => showHistoryDraw(entry)}
                    >
                      <span className="kkp__historyname">{shortTime(entry.recipe.name)}</span>
                      <span className="kkp__historymeta">
                        {CHEST_BY_ID[entry.chestId].label} · {STAGE_BY_ID[entry.stage].word}
                        {entry.pricePaid === 0 ? " · Gratis" : ` · ${entry.pricePaid} Taler`}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ) : (
            <p className="kkp__footnote">
              Taler kommen nur aus erledigten Aufgaben. 1 Haushaltspunkt = 2 Taler.
            </p>
          )}
        </>
      ) : null}

      {animating ? (
        <div className="kkp__stage" onClick={skip}>
          <p className="kkp__stagekicker">
            {phase === "opening"
              ? "Die Kiste öffnet sich"
              : activeStage
                ? `${CHEST_BY_ID[activeChestRef.current].label} · ${STAGE_BY_ID[activeStage].word}`
                : "Die Kiste öffnet sich"}
          </p>
          <div className={`kkp__scene${phase === "stop" ? " is-stopped" : ""}`} data-material={CHEST_BY_ID[activeChestRef.current].material}>
            <span className="kkp__scenecone" aria-hidden />
            <ChestArt chestId={activeChestRef.current} open={phase !== "opening"} />
            {phase === "reel" && reel ? (
              <div className="kkp__reelwrap">
                <PackReel
                  key={activeDrawRef.current?.id ?? "reel"}
                  entries={reel}
                  stopIndex={REEL_STOP_INDEX}
                  duration={reelDurationFor(activeDrawRef.current?.stage ?? "alltag")}
                  onDone={onReelDone}
                  variant="phone"
                />
              </div>
            ) : null}
            {phase === "stop" && draw ? (
              <span className="kkp__flash" aria-hidden />
            ) : null}
          </div>
          <p className="kkp__stagehint">
            {phase === "stop" ? "Stopp" : "Das Band läuft …"}
          </p>
          <button type="button" className="kkp__skip" onClick={(event) => { event.stopPropagation(); skip(); }}>
            Tippen zum Überspringen
          </button>
        </div>
      ) : null}

      {phase === "result" && draw ? (
        <div className="kkp__resultwrap">
          <KistenResult key={draw.id} draw={draw} variant="phone">
            <button
              type="button"
              className="kk-btn kk-btn--primary kk-btn--phone"
              disabled={busy || (chestPrice(draw.chestId, overview.freeAlltagUsed) > 0 && overview.balance < chestPrice(draw.chestId, overview.freeAlltagUsed))}
              onClick={() => void startDraw(draw.chestId)}
            >
              {(() => {
                const again = chestPrice(draw.chestId, overview.freeAlltagUsed);
                if (overview.balance < again) return `Zu wenig Taler für nochmal`;
                return again === 0
                  ? `Nochmal · Gratis`
                  : `Nochmal ${CHEST_BY_ID[draw.chestId].label.replace("kiste", "")} · ${again} Taler`;
              })()}
            </button>
            <button
              type="button"
              className="kk-btn kk-btn--quiet kk-btn--phone"
              onClick={() => {
                setError(null);
                setPhase("choose");
              }}
            >
              Andere Kiste wählen
            </button>
          </KistenResult>
        </div>
      ) : null}
    </section>
  );
}
