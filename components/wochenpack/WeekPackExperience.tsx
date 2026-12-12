"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { weekdayShort } from "@/lib/date";
import { weekDates } from "@/lib/wochenpack/recipes";
import { planWeekPackDayAction, lockWeekPackAction } from "@/lib/wochenpack/actions";
import {
  BOXES,
  REEL_STOP_INDEX,
  STAGE_BY_ID,
  type BoxId,
  type ReelEntry,
} from "@/lib/wochenpack/stages";
import type { WeekPackCardView, WeekPackView } from "@/lib/wochenpack/store";
import { playStageTone, unlockStageTone } from "@/lib/wochenpack/tone";
import DishCard from "./DishCard";
import PackReel from "./PackReel";

type Phase = "shelf" | "opening" | "ready" | "reel" | "stop" | "card" | "fan";

const REEL_DURATIONS = [3200, 3400, 3600, 3800, 4000, 4200, 4500];
const STOP_HOLD = 420;

type DrawResponse = {
  pack: WeekPackView;
  revealedIndex: number;
  reel: ReelEntry[] | null;
  newStage?: boolean;
};

type SwapResponse = {
  pack: WeekPackView;
  newStage: boolean;
  cost: number;
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function timeLabel(minutes: number | null): string {
  return minutes === null ? "Zeit offen" : `${minutes} Min.`;
}

export function BoxArt({
  lift,
  open,
  week,
  onOpen,
  onLift,
  label = "Alltagskiste",
  draws = 7,
}: {
  lift: number;
  open: boolean;
  week: string;
  onOpen: () => void;
  onLift: (value: number) => void;
  label?: string;
  draws?: number;
}) {
  const drag = useRef<{ id: number; y: number; moved: boolean } | null>(null);

  const finish = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Der Browser darf die Geste trotzdem beenden.
    }
    if (open) return;
    if (lift >= 0.26) onOpen();
    else onLift(0);
  };

  return (
    <div
      className={`kbox${open ? " is-open" : ""}`}
      style={{ "--lift": lift } as React.CSSProperties}
      role="button"
      tabIndex={open ? -1 : 0}
      aria-label={open ? "Kiste ist offen" : `${label} öffnen`}
      onClick={() => {
        if (!open && !drag.current) onOpen();
      }}
      onKeyDown={(event) => {
        if (open) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      onPointerDown={(event) => {
        if (open) return;
        if (event.pointerType === "mouse" && event.button !== 0) return;
        drag.current = { id: event.pointerId, y: event.clientY, moved: false };
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // Kein Capture nötig.
        }
      }}
      onPointerMove={(event) => {
        const current = drag.current;
        if (!current || current.id !== event.pointerId || open) return;
        const distance = current.y - event.clientY;
        if (distance > 6) current.moved = true;
        onLift(clamp(distance / 190, 0, 1));
      }}
      onPointerUp={finish}
      onPointerCancel={(event) => {
        drag.current = null;
        onLift(0);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
      }}
    >
      <span className="kbox__shadow" aria-hidden />
      <div className="kbox__body" aria-hidden>
        <span className="kbox__inside" />
        <div className="kbox__stack">
          {Array.from({ length: draws }, (_, index) => (
            <i
              key={index}
              style={{ "--s": index - 3, "--abs": Math.abs(index - 3) } as React.CSSProperties}
            />
          ))}
        </div>
        <span className="kbox__rim" />
      </div>
      <div className="kbox__lid" aria-hidden>
        <div className="kbox__lid-paper">
          <span className="kbox__paper-edge" />
          <span className="kbox__brand">HausBoard</span>
          <strong className="kbox__label">{label}</strong>
          <span className="kbox__rule" />
          <span className="kbox__seal">
            <b>{draws}</b>
            <small>Züge</small>
          </span>
          <span className="kbox__week">Woche {week}</span>
        </div>
        <span className="kbox__lid-edge" />
      </div>
      <span className="kbox__shine" aria-hidden />
    </div>
  );
}

function DayBand({
  pack,
  card,
  pending,
  onPlan,
}: {
  pack: WeekPackView;
  card: WeekPackCardView;
  pending: boolean;
  onPlan: (dayIndex: number) => void;
}) {
  const dates = weekDates(pack.startsOn);
  return (
    <div className="dayband" role="group" aria-label="Gericht einplanen">
      {dates.map((date, index) => {
        const active = card.dayIndex === index;
        return (
          <button
            key={date}
            type="button"
            className={`dayband__day${active ? " is-active" : ""}`}
            aria-pressed={active}
            aria-label={`${weekdayShort(date)} einplanen`}
            disabled={pending}
            onClick={() => onPlan(index)}
          >
            <span>{weekdayShort(date)}</span>
            <i aria-hidden />
          </button>
        );
      })}
    </div>
  );
}

export default function WeekPackExperience({
  pack: initialPack,
  locked,
  peopleCount,
  boxId = "alltag",
  soundEnabled = false,
}: {
  pack: WeekPackView;
  locked: boolean;
  peopleCount: number;
  boxId?: BoxId;
  soundEnabled?: boolean;
}) {
  const box = BOXES.find((entry) => entry.id === boxId) ?? BOXES[0];
  const router = useRouter();
  const [pack, setPack] = useState(initialPack);
  const packRef = useRef(initialPack);
  packRef.current = pack;
  const [phase, setPhase] = useState<Phase>(() => {
    if (initialPack.revealedCount >= initialPack.cards.length) return "fan";
    if (initialPack.revealedCount > 0) return "card";
    return initialPack.openedAt ? "ready" : "shelf";
  });
  const [selected, setSelected] = useState(() =>
    initialPack.revealedCount > 0
      ? Math.min(Math.max(0, initialPack.cards.length - 1), initialPack.revealedCount - 1)
      : 0,
  );
  const [reel, setReel] = useState<ReelEntry[] | null>(null);
  const [lid, setLid] = useState(initialPack.openedAt ? 1 : 0);
  const [busy, setBusy] = useState(false);
  const [auto, setAuto] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = auto;
  const [fromFan, setFromFan] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [glow, setGlow] = useState(false);
  const [pending, startTransition] = useTransition();
  const busyRef = useRef(false);
  const openTimer = useRef<number | null>(null);
  const stopTimer = useRef<number | null>(null);
  const openingRef = useRef(false);
  const week = pack.weekKey.split("-W")[1];
  const card = pack.cards[selected];
  const swapLabel = pack.freeSwapUsed
    ? pack.paidSwapUsed
      ? "Kein Umtausch mehr"
      : "Umtausch 10 Taler"
    : "Umtausch frei";
  const canSwap = !locked && !pack.paidSwapUsed;

  useEffect(() => {
    if (!glow) return;
    const timer = window.setTimeout(() => setGlow(false), 1900);
    return () => window.clearTimeout(timer);
  }, [glow, card?.id]);

  useEffect(() => {
    return () => {
      if (openTimer.current !== null) window.clearTimeout(openTimer.current);
      if (stopTimer.current !== null) window.clearTimeout(stopTimer.current);
    };
  }, []);

  const startDraw = useCallback(async () => {
    if (busyRef.current) return;
    const current = packRef.current;
    if (current.revealedCount >= current.cards.length) {
      setPhase("fan");
      return;
    }
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/weekpack/draw", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ expectedIndex: current.revealedCount, boxId }),
      });
      if (!response.ok) throw new Error("draw failed");
      const data = (await response.json()) as DrawResponse;
      setPack(data.pack);
      setSelected(data.revealedIndex);
      setGlow(Boolean(data.newStage));
      setFromFan(false);
      if (!data.reel) {
        setPhase("fan");
        return;
      }
      setReel(data.reel);
      setPhase("reel");
    } catch {
      openingRef.current = false;
      setAuto(false);
      setError("Der Zug wurde nicht gespeichert. Bitte noch einmal.");
      setPhase(current.revealedCount > 0 ? "card" : "ready");
      setLid(1);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const openBox = useCallback(() => {
    if (openingRef.current) return;
    if (phase !== "shelf" && phase !== "ready") return;
    unlockStageTone();
    openingRef.current = true;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    setLid(1);
    setPhase("opening");
    openTimer.current = window.setTimeout(
      () => {
        openingRef.current = false;
        void startDraw();
      },
      phase === "ready" ? 60 : reduced ? 80 : 460,
    );
  }, [phase, startDraw]);

  const runAll = () => {
    if (pack.revealedCount >= pack.cards.length) return;
    setAuto(true);
    if (phase === "shelf" || phase === "ready") openBox();
  };

  const stopAuto = () => {
    setAuto(false);
    autoRef.current = false;
  };

  useEffect(() => {
    if (!auto || busy) return;
    if (phase !== "card") return;
    if (pack.revealedCount >= pack.cards.length) {
      const timer = window.setTimeout(() => {
        setAuto(false);
        setPhase("fan");
      }, 900);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      if (autoRef.current) void startDraw();
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [auto, busy, pack.revealedCount, phase, startDraw]);

  const onReelDone = useCallback(() => {
    if (card) playStageTone(card.stage, soundEnabled);
    setPhase("stop");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    stopTimer.current = window.setTimeout(() => setPhase("card"), reduced ? 0 : STOP_HOLD);
  }, [card, soundEnabled]);

  const swapCard = async () => {
    if (!card || busy || !canSwap) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/weekpack/swap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId: card.id, boxId }),
      });
      const data = (await response.json()) as SwapResponse & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "swap failed");
      setPack(data.pack);
      setGlow(data.newStage);
    } catch (swapError) {
      setError(
        swapError instanceof Error
          ? swapError.message
          : "Der Umtausch wurde nicht gespeichert.",
      );
    } finally {
      setBusy(false);
    }
  };

  const planDay = (dayIndex: number) => {
    if (!card || card.dayIndex === dayIndex) return;
    const oldDay = card.dayIndex;
    setPack((current) => ({
      ...current,
      cards: current.cards.map((entry) => {
        if (entry.id === card.id) return { ...entry, dayIndex };
        if (entry.dayIndex === dayIndex) return { ...entry, dayIndex: oldDay };
        return entry;
      }),
    }));
    const data = new FormData();
    data.set("cardId", card.id);
    data.set("dayIndex", String(dayIndex));
    startTransition(async () => {
      try {
        await planWeekPackDayAction(data);
        router.refresh();
      } catch {
        setError("Der Tag wurde nicht gespeichert.");
      }
    });
  };

  const fanCards = [...pack.cards].sort((left, right) => left.dayIndex - right.dayIndex);
  const dates = weekDates(pack.startsOn);
  const showCounter = phase !== "shelf";

  return (
    <section className={`kpack kpack--${phase}`} aria-label="Wochenpack">
      <header className="kpack__top">
        <Link className="kpack__back" href="/essen">
          <span aria-hidden>‹</span> Essen
        </Link>
        <span className="kpack__name">{box.label}</span>
        <span className="kpack__counter">
          {phase === "fan" || showCounter
            ? `${pack.revealedCount} / ${pack.cards.length}`
            : `0 / ${pack.cards.length}`}
        </span>
      </header>

      {phase !== "shelf" && phase !== "opening" ? (
        <p className="kpack__options">
          Zeit: {pack.timeBudget === null ? "egal" : `${pack.timeBudget} Min.`}
          {pack.leftovers.length > 0 ? ` · Reste: ${pack.leftovers.join(", ")}` : ""}
        </p>
      ) : null}

      {error ? (
        <p className="kpack__error" role="alert">
          {error}
        </p>
      ) : null}

      {phase === "shelf" || phase === "opening" || phase === "ready" ? (
        <div className="kpack__shelf">
          <BoxArt
            lift={lid}
            open={phase !== "shelf"}
            week={week}
            onOpen={openBox}
            onLift={setLid}
            label={box.label}
            draws={pack.cards.length}
          />
          <div className="kpack__boxmeta">
            <strong>{box.label}</strong>
            <span>
              {box.price === 0 ? "Gratis" : `${box.price} Taler`} · {pack.cards.length} Züge
            </span>
          </div>
          {phase === "shelf" ? (
            <button type="button" className="kpack__primary" onClick={openBox}>
              Deckel öffnen
            </button>
          ) : null}
          {phase === "ready" && !busy ? (
            <button type="button" className="kpack__primary" onClick={openBox}>
              Ersten Zug ziehen
            </button>
          ) : null}
          {pack.revealedCount < pack.cards.length && !auto ? (
            <button type="button" className="kpack__all" onClick={runAll}>
              Alle {pack.cards.length} auf einmal
            </button>
          ) : null}
        </div>
      ) : null}

      {phase === "reel" || phase === "stop" ? (
        <div className="kpack__reelblock">
          <div className="kpack__reelhead">
            <p className="kpack__eyebrow">Zug {selected + 1}</p>
            <h1 className="kpack__reeltitle">Was kommt auf den Tisch?</h1>
          </div>
          <div className={`reelscene${phase === "stop" ? " is-stopped" : ""}`}>
            {reel ? (
              <PackReel
                key={`reel-${selected}`}
                entries={reel}
                stopIndex={REEL_STOP_INDEX}
                duration={REEL_DURATIONS[selected] ?? 4500}
                onDone={onReelDone}
              />
            ) : null}
            {phase === "stop" && card ? (
              <span
                className="reelscene__flash"
                style={{ "--stage": STAGE_BY_ID[card.stage].color } as React.CSSProperties}
                aria-hidden
              >
                {Array.from({ length: STAGE_BY_ID[card.stage].order >= 4 ? 14 : 0 }, (_, index) => (
                  <i key={index} style={{ "--p": index } as React.CSSProperties} />
                ))}
              </span>
            ) : null}
          </div>
          <div className="kpack__reelfoot">
            <span className="kpack__reelcount">
              {pack.revealedCount} von {pack.cards.length} gezeigt
            </span>
            {auto ? (
              <button type="button" className="kpack__all" onClick={stopAuto}>
                Stopp, den Rest später
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {phase === "card" && card ? (
        <div className="kpack__cardblock">
          <p className="kpack__eyebrow">
            {fromFan ? "Deine Karte" : `Zug ${selected + 1} von ${pack.cards.length}`}
          </p>
          <DishCard key={card.id} card={card} peopleCount={peopleCount} glow={glow} />
          <DayBand pack={pack} card={card} pending={pending} onPlan={planDay} />
          <div className="kpack__actions">
            <button
              type="button"
              className="kpack__swap"
              onClick={() => void swapCard()}
              disabled={busy || !canSwap}
            >
              {swapLabel}
            </button>
            {fromFan ? (
              <button type="button" className="kpack__primary" onClick={() => setPhase("fan")}>
                ‹ Fächer
              </button>
            ) : pack.revealedCount >= pack.cards.length ? (
              <button type="button" className="kpack__primary" onClick={() => setPhase("fan")}>
                Fächer ansehen
              </button>
            ) : (
              <button
                type="button"
                className="kpack__primary"
                disabled={busy}
                onClick={() => void startDraw()}
              >
                {busy ? "Zieht …" : "Nächster Zug"}
              </button>
            )}
            {auto ? (
              <button type="button" className="kpack__all" onClick={stopAuto}>
                Stopp, den Rest später
              </button>
            ) : !fromFan && pack.revealedCount < pack.cards.length ? (
              <button type="button" className="kpack__all" onClick={runAll}>
                Alle {pack.cards.length} auf einmal
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {phase === "fan" ? (
        <div className="kpack__fanblock">
          <p className="kpack__eyebrow">Woche {week}</p>
          <h1 className="kpack__fantitle">Deine {pack.cards.length}</h1>
          <div className="fan" role="group" aria-label={`${pack.cards.length} Gerichte`}>
            {fanCards.map((entry, index) => {
              const stage = STAGE_BY_ID[entry.stage];
              return (
                <button
                  key={entry.id}
                  type="button"
                  className="fan__card"
                  style={
                    {
                      "--i": index,
                      "--angle": `${(index - 3) * 6.5}deg`,
                      "--y": `${Math.abs(index - 3) * 4}px`,
                      "--stage": stage.color,
                      zIndex: 20 - Math.abs(index - 3),
                    } as React.CSSProperties
                  }
                  onClick={() => {
                    const position = pack.cards.findIndex((candidate) => candidate.id === entry.id);
                    setSelected(Math.max(0, position));
                    setGlow(false);
                    setFromFan(true);
                    setPhase("card");
                  }}
                >
                  <span className="fan__day">
                    {weekdayShort(dates[entry.dayIndex])}
                  </span>
                  <span className="fan__stage">{stage.word}</span>
                  <strong className="fan__name">{entry.recipe.name}</strong>
                  <span className="fan__time">{timeLabel(entry.recipe.timeMinutes)}</span>
                </button>
              );
            })}
          </div>
          <div className="kpack__fanactions">
            {locked ? (
              <Link className="kpack__primary" href="/essen">
                Zur Woche
              </Link>
            ) : (
              <form action={lockWeekPackAction}>
                <input type="hidden" name="weekKey" value={pack.weekKey} />
                <input type="hidden" name="boxId" value={boxId} />
                <button type="submit" className="kpack__primary">
                  Woche festlegen
                </button>
              </form>
            )}
          </div>
        </div>
      ) : null}
    </section>
  );
}
