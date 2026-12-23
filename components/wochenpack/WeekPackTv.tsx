"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { weekdayShort } from "@/lib/date";
import { weekDates } from "@/lib/wochenpack/recipes";
import { shortenDishName } from "@/lib/wochenpack/format";
import { lockWeekPackAction } from "@/lib/wochenpack/actions";
import {
  BOXES,
  REEL_STOP_INDEX,
  STAGE_BY_ID,
  type BoxId,
  type ReelEntry,
} from "@/lib/wochenpack/stages";
import type { WeekPackView } from "@/lib/wochenpack/store";
import { playStageTone, unlockStageTone } from "@/lib/wochenpack/tone";
import DishCard from "./DishCard";
import PackReel from "./PackReel";
import { BoxArt } from "./WeekPackExperience";
import TvFace from "@/components/tv/TvFace";
import TvClock from "@/components/tv/TvClock";
import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";

type Phase = "shelf" | "opening" | "reel" | "stop" | "card" | "fan";

const REEL_DURATIONS = [3200, 3400, 3600, 3800, 4000, 4200, 4500];

type DrawResponse = {
  pack: WeekPackView;
  revealedIndex: number;
  reel: ReelEntry[] | null;
};

export default function WeekPackTv({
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
  const [pack, setPack] = useState(initialPack);
  const packRef = useRef(initialPack);
  packRef.current = pack;
  const [phase, setPhase] = useState<Phase>(() => {
    if (initialPack.revealedCount >= initialPack.cards.length) return "fan";
    if (initialPack.revealedCount > 0) return "card";
    return "shelf";
  });
  const [selected, setSelected] = useState(() =>
    initialPack.revealedCount > 0
      ? Math.min(Math.max(0, initialPack.cards.length - 1), initialPack.revealedCount - 1)
      : 0,
  );
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const [reel, setReel] = useState<ReelEntry[] | null>(null);
  const [auto, setAuto] = useState(false);
  const autoRef = useRef(false);
  autoRef.current = auto;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const lastCount = useRef(initialPack.revealedCount);
  const openingRef = useRef(false);
  const stopTimer = useRef<number | null>(null);
  const card = pack.cards[selected];
  const week = pack.weekKey.split("-W")[1];

  useEffect(() => {
    return () => {
      if (stopTimer.current !== null) window.clearTimeout(stopTimer.current);
    };
  }, []);

  const startDraw = useCallback(async () => {
    if (busyRef.current) return;
    unlockStageTone();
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
      if (!data.reel) {
        setPhase("fan");
        return;
      }
      setReel(data.reel);
      setPhase("reel");
    } catch {
      setAuto(false);
      setError("Der Zug wurde nicht gespeichert.");
      setPhase(current.revealedCount > 0 ? "card" : "shelf");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  const openBox = useCallback(() => {
    if (openingRef.current || phase !== "shelf") return;
    openingRef.current = true;
    setPhase("opening");
    window.setTimeout(() => {
      openingRef.current = false;
      void startDraw();
    }, 420);
  }, [phase, startDraw]);

  const onReelDone = useCallback(() => {
    if (card) playStageTone(card.stage, soundEnabled);
    setPhase("stop");
    stopTimer.current = window.setTimeout(() => setPhase("card"), 320);
  }, [card, soundEnabled]);

  useEffect(() => {
    if (!auto || busy) return;
    if (phase !== "card") return;
    if (pack.revealedCount >= pack.cards.length) {
      const timer = window.setTimeout(() => {
        setAuto(false);
        setPhase("fan");
      }, 1100);
      return () => window.clearTimeout(timer);
    }
    const timer = window.setTimeout(() => {
      if (autoRef.current) void startDraw();
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [auto, busy, pack.revealedCount, phase, startDraw]);

  useEffect(() => {
    const next = initialPack.revealedCount;
    if (next === lastCount.current) return;
    lastCount.current = next;
    setPack(initialPack);
    if (phaseRef.current === "opening" || phaseRef.current === "reel" || phaseRef.current === "stop") {
      return;
    }
    if (next >= initialPack.cards.length) {
      setPhase("fan");
    } else if (next > 0) {
      setSelected(Math.min(Math.max(0, initialPack.cards.length - 1), next - 1));
      setPhase("card");
    }
  }, [initialPack]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      if (phase === "shelf") {
        event.preventDefault();
        openBox();
      } else if (phase === "card") {
        event.preventDefault();
        if (pack.revealedCount >= pack.cards.length) setPhase("fan");
        else void startDraw();
      } else if (phase === "fan") {
        setPhase("card");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openBox, pack.revealedCount, phase, startDraw]);

  const runAll = () => {
    if (pack.revealedCount >= pack.cards.length) return;
    setAuto(true);
    if (phase === "shelf") openBox();
  };

  const dates = weekDates(pack.startsOn);

  return (
    <main className={`ktv ktv--${phase} ktv-essen tvframe`}>
      <TvFace topic="essen" />
      <header className="ktv__top tvframe__head">
        <span className="ktv__brand"><Icon name="box" size={32} variant="filled" /> {box.label}</span>
        <span className="ktv__week">Woche {week}</span>
        <span className="ktv__count">
          {phase === "fan"
            ? `${pack.cards.length} / ${pack.cards.length}`
            : `${pack.revealedCount} / ${pack.cards.length}`}
        </span>
        <TvClock />
      </header>

      {error ? <p className="ktv__error">{error}</p> : null}

      {phase === "shelf" || phase === "opening" ? (
        <section className="ktv__shelf">
          <BoxArt
            lift={phase === "shelf" ? 0 : 1}
            open={phase !== "shelf"}
            week={week}
            onOpen={openBox}
            onLift={() => undefined}
            label={box.label}
            draws={pack.cards.length}
          />
          <div className="ktv__shelfmeta">
            <strong>{box.label}</strong>
            <span>
              {box.price === 0 ? "Gratis" : `${box.price} Taler`} · {pack.cards.length} Züge
            </span>
          </div>
          <p className="ktv__hint">{phase === "shelf" ? "OK zum Öffnen" : "Kiste offen"}</p>
          {phase === "shelf" ? (
            <PrimaerKnopf type="button" className="ktv__primary" onClick={openBox}>
              <Icon name="chest" size={28} variant="filled" /> Kiste öffnen
            </PrimaerKnopf>
          ) : null}
        </section>
      ) : null}

      {phase === "reel" || phase === "stop" ? (
        <section className="ktv__reelblock">
          <div className="ktv__reelhead">
            <p>Zug {selected + 1} von {pack.cards.length}</p>
            <h1>Was kommt auf den Tisch?</h1>
          </div>
          <div className={`ktv__reelscene${phase === "stop" ? " is-stopped" : ""}`}>
            {reel ? (
              <PackReel
                key={`tv-reel-${selected}`}
                entries={reel}
                stopIndex={REEL_STOP_INDEX}
                duration={REEL_DURATIONS[selected] ?? 4500}
                onDone={onReelDone}
                variant="tv"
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
          <div className="ktv__reelfoot">
            <span>{pack.revealedCount} von {pack.cards.length} gezeigt</span>
            {auto ? (
              <SekundaerKnopf type="button" className="ktv__quiet" onClick={() => setAuto(false)}>
                Stopp, den Rest später
              </SekundaerKnopf>
            ) : null}
          </div>
        </section>
      ) : null}

      {phase === "card" && card ? (
        <section className="ktv__cardblock">
          <div className="ktv__cardmain">
            <DishCard key={card.id} card={card} peopleCount={peopleCount} variant="tv" />
            <div className="ktv__cardinfo">
              <p className="ktv__eyebrow">{STAGE_BY_ID[card.stage].word}</p>
              <h1>{shortenDishName(card.recipe.name, 60, 18)}</h1>
              <p className="ktv__meta">
                {card.recipe.timeMinutes ? `${card.recipe.timeMinutes} Minuten` : "Zeit offen"}
                {" · "}
                {card.recipe.costCents === null
                  ? "Kosten offen"
                  : `${(card.recipe.costCents / 100).toFixed(2).replace(".", ",")} Euro`}
              </p>
              <p className="ktv__people">Für {peopleCount} am Tisch</p>
              <div className="ktv__days">
                {dates.map((date, index) => (
                  <span
                    key={date}
                    className={card.dayIndex === index ? "is-active" : undefined}
                  >
                    {weekdayShort(date)}
                  </span>
                ))}
              </div>
              <div className="ktv__actions">
                {pack.revealedCount >= pack.cards.length ? (
                  <PrimaerKnopf type="button" className="ktv__primary" onClick={() => setPhase("fan")}>
                    <Icon name="grid" size={28} /> Fächer
                  </PrimaerKnopf>
                ) : (
                  <PrimaerKnopf
                    type="button"
                    className="ktv__primary"
                    disabled={busy}
                    onClick={() => void startDraw()}
                  >
                    <Icon name="box" size={28} variant="filled" /> {busy ? "Zieht …" : "Nächster Zug"}
                  </PrimaerKnopf>
                )}
                {auto ? (
                  <SekundaerKnopf type="button" className="ktv__quiet" onClick={() => setAuto(false)}>
                    Stopp
                  </SekundaerKnopf>
                ) : pack.revealedCount < pack.cards.length ? (
                  <SekundaerKnopf type="button" className="ktv__quiet" onClick={runAll}>
                    Alle {pack.cards.length}
                  </SekundaerKnopf>
                ) : null}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {phase === "fan" ? (
        <section className="ktv__fanblock">
          <div className="ktv__fanhead">
            <h1>Deine {pack.cards.length}</h1>
          </div>
          <div className="ktv__fan">
            {[...pack.cards]
              .sort((left, right) => left.dayIndex - right.dayIndex)
              .map((entry) => {
                const stage = STAGE_BY_ID[entry.stage];
                return (
                  <button
                    key={entry.id}
                    type="button"
                    className="ktv__fancard"
                    style={{ "--stage": stage.color } as React.CSSProperties}
                    onClick={() => {
                      const position = pack.cards.findIndex((candidate) => candidate.id === entry.id);
                      setSelected(Math.max(0, position));
                      setPhase("card");
                    }}
                  >
                    <span>{weekdayShort(dates[entry.dayIndex])}</span>
                    <em>{stage.word}</em>
                    <strong>{shortenDishName(entry.recipe.name, 36, 12)}</strong>
                    <small>{entry.recipe.timeMinutes ? `${entry.recipe.timeMinutes} Min.` : "—"}</small>
                  </button>
                );
              })}
          </div>
          <div className="ktv__fanfoot">
            <span>{locked ? "Die Woche steht." : "Woche prüfen, dann festlegen."}</span>
            {locked ? (
              <span className="ktv__locked">Festgelegt</span>
            ) : (
              <form action={lockWeekPackAction}>
                <input type="hidden" name="weekKey" value={pack.weekKey} />
                <input type="hidden" name="boxId" value={boxId} />
                <PrimaerKnopf type="submit" className="ktv__primary">
                  <Icon name="check" size={28} /> Woche festlegen
                </PrimaerKnopf>
              </form>
            )}
          </div>
        </section>
      ) : null}
    </main>
  );
}
