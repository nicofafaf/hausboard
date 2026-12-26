"use client";

/**
 * TV-Seite Kiste (/tv/essen/[box]): eigenes Keyart der Essensseite als
 * Vollbild, Kopf wie der Start (Wortzeichen, Uhr), links Datum, großer
 * Serifentitel, Messingstrich, ein Satz Status und ein ruhiges Feld mit
 * 1-px-Messingkante. Unten die Bühne mit Karten im Goldfokus:
 * - Regal: die Kiste (BoxArt) und die Karte „Kiste öffnen“.
 * - Reel: die laufende Ziehung (PackReel) mit Anzahl gezeigt.
 * - Karte: Gericht mit Stufe, Zeit, Kosten, „Für N am Tisch“, Zeichen,
 *   Wochentagen und den Aktionen „Nächster Zug“/„Fächer“ und „Alle N“/„Stopp“.
 * - Fächer: alle Gerichte der Woche als Karten und „Woche festlegen“.
 * Pfeiltasten wechseln zwischen den Karten, Enter/Leertaste löst aus,
 * Esc/Backspace führt über TvBackMemory zurück. Kein Scrollen, keine
 * Tastaturhinweise, kein Leuchtschein. Farben nur #0b0d10, #c9a227, #f2efe9,
 * #9aa3ad.
 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { weekdayShort } from "@/lib/date";
import { weekDates } from "@/lib/wochenpack/recipes";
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
import PackReel from "./PackReel";
import { BoxArt } from "./WeekPackExperience";
import TvKeyart from "@/components/tv/TvKeyart";
import "./tv-box-keyart.css";

type Phase = "shelf" | "opening" | "reel" | "stop" | "card" | "fan";

const REEL_DURATIONS = [3200, 3400, 3600, 3800, 4000, 4200, 4500];

type DrawResponse = {
  pack: WeekPackView;
  revealedIndex: number;
  reel: ReelEntry[] | null;
};

function timeLabel(minutes: number | null): string {
  return minutes === null ? "Zeit offen" : `${minutes} Min.`;
}

function costLabel(cents: number | null): string {
  return cents === null ? "Kosten offen" : `${(cents / 100).toFixed(2).replace(".", ",")} €`;
}

function tagsOf(tags: string): string[] {
  return tags
    .split(/\s+/)
    .filter((tag) => tag.length > 0)
    .slice(0, 4);
}

const INTERAKTIV = "button, a[href], input, select, textarea, [role='button']";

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
  const openButtonRef = useRef<HTMLButtonElement | null>(null);
  const actionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const fanRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [aktivAktion, setAktivAktion] = useState(0);
  const [aktivFan, setAktivFan] = useState(0);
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
      setAktivAktion(0);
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
  }, [boxId]);

  const openBox = useCallback(() => {
    if (openingRef.current || phase !== "shelf") return;
    openingRef.current = true;
    setError(null);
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

  // Enter/Leertaste ohne fokussiertes Bedienelement: gleiche Zuglogik wie
  // bisher, aber nicht doppelt, wenn ein Knopf oder die Kiste selbst den
  // Fokus hat (die lösen nativ aus).
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const target = event.target as HTMLElement | null;
      if (target?.closest?.(INTERAKTIV)) return;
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

  // Fokus auf die aktive Karte der jeweiligen Bühne.
  useEffect(() => {
    if (phase === "shelf") {
      openButtonRef.current?.focus({ preventScroll: true });
    } else if (phase === "card") {
      actionRefs.current[aktivAktion]?.focus({ preventScroll: true });
    } else if (phase === "fan") {
      const index = Math.min(aktivFan, Math.max(0, pack.cards.length - 1));
      fanRefs.current[index]?.focus({ preventScroll: true });
    }
    // Nur beim Phasenwechsel; die Auswahl innerhalb der Phase führt der
    // Fokus selbst über onFocus nach.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const runAll = () => {
    if (pack.revealedCount >= pack.cards.length) return;
    setAuto(true);
    if (phase === "shelf") openBox();
  };

  const fanCards = [...pack.cards].sort((left, right) => left.dayIndex - right.dayIndex);
  const dates = weekDates(pack.startsOn);

  /** Aktionen der Kartenphase: Hauptaktion zuerst, optional Stopp/Alle. */
  const aktionen: Array<{
    key: string;
    label: string;
    primary: boolean;
    disabled?: boolean;
    onClick: () => void;
  }> = [];
  if (phase === "card" && card) {
    if (pack.revealedCount >= pack.cards.length) {
      aktionen.push({
        key: "haupt",
        label: "Fächer",
        primary: true,
        onClick: () => setPhase("fan"),
      });
    } else {
      aktionen.push({
        key: "haupt",
        label: busy ? "Zieht" : "Nächster Zug",
        primary: true,
        disabled: busy,
        onClick: () => void startDraw(),
      });
    }
    if (auto) {
      aktionen.push({
        key: "neben",
        label: "Stopp, den Rest später",
        primary: false,
        onClick: () => setAuto(false),
      });
    } else if (pack.revealedCount < pack.cards.length) {
      aktionen.push({
        key: "neben",
        label: `Alle ${pack.cards.length}`,
        primary: false,
        onClick: runAll,
      });
    }
  }

  function beiTaste(event: ReactKeyboardEvent<HTMLElement>) {
    if (phase === "fan" && fanCards.length > 0) {
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        event.preventDefault();
        const next = (aktivFan + 1) % fanCards.length;
        setAktivFan(next);
        fanRefs.current[next]?.focus({ preventScroll: true });
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        const next = (aktivFan - 1 + fanCards.length) % fanCards.length;
        setAktivFan(next);
        fanRefs.current[next]?.focus({ preventScroll: true });
      }
    } else if (phase === "card" && aktionen.length > 1) {
      if (event.key === "ArrowRight" || event.key === "ArrowDown" || event.key === "ArrowLeft" || event.key === "ArrowUp") {
        event.preventDefault();
        const dir = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1;
        const next = (aktivAktion + dir + aktionen.length) % aktionen.length;
        setAktivAktion(next);
        actionRefs.current[next]?.focus({ preventScroll: true });
      }
    }
  }

  const status =
    phase === "reel" || phase === "stop"
      ? `Zug ${selected + 1} von ${pack.cards.length}: Was kommt auf den Tisch?`
      : phase === "card" && card
        ? `Zug ${selected + 1} von ${pack.cards.length} · ${STAGE_BY_ID[card.stage].word}.`
        : phase === "fan"
          ? `Woche ${week} · alle ${pack.cards.length} Gerichte aufgedeckt.`
          : `Woche ${week} · ${pack.revealedCount} von ${pack.cards.length} Gerichten aufgedeckt.`;
  const feld = `${phase === "fan" ? pack.cards.length : pack.revealedCount} von ${pack.cards.length} aufgedeckt`;
  const aktiv = phase === "fan" ? (fanCards[aktivFan]?.id ?? "") : phase === "card" ? "karte" : phase === "shelf" ? "kiste" : phase;

  const footer =
    phase === "fan" ? (
      <>
        <span>{locked ? "Die Woche steht." : "Woche prüfen, dann festlegen."}</span>
        {locked ? (
          <span className="tvbox__locked">Festgelegt</span>
        ) : (
          <form action={lockWeekPackAction} className="tvbox__lockform">
            <input type="hidden" name="weekKey" value={pack.weekKey} />
            <input type="hidden" name="boxId" value={boxId} />
            <button type="submit" className="tvka-btn tvka-btn--primary">
              Woche festlegen
            </button>
          </form>
        )}
      </>
    ) : undefined;

  return (
    <TvKeyart
      page="box"
      titel={box.label}
      status={status}
      feld={feld}
      bg="/art/keyart/start/essen-box-detail.jpg"
      aktiv={aktiv}
      ariaLabel="Kiste am TV"
      stageLabel="Kiste"
      onKeyDown={beiTaste}
      footer={footer}
    >
      <div className="tvbox">
        {error ? (
          <p className="tvbox__error" role="alert">
            {error}
          </p>
        ) : null}

        {phase === "shelf" || phase === "opening" ? (
          <section className="tvbox__shelf" aria-label={`${box.label} öffnen`}>
            <div className="tvbox__box">
              <BoxArt
                lift={phase === "shelf" ? 0 : 1}
                open={phase !== "shelf"}
                week={week}
                onOpen={openBox}
                onLift={() => undefined}
                label={box.label}
                draws={pack.cards.length}
              />
            </div>
            <div className="tvbox__shelfseite">
              <p className="tvbox__shelfmeta">
                <strong>{box.label}</strong>
                <span>
                  {box.price === 0 ? "Gratis" : `${box.price} Taler`} · {pack.cards.length} Züge
                </span>
              </p>
              {phase === "shelf" ? (
                <button
                  ref={openButtonRef}
                  type="button"
                  className="tvka-card tvbox__open is-active"
                  data-tvka-card="kiste"
                  data-active="true"
                  onClick={openBox}
                >
                  <span className="tvbox__open-title">Kiste öffnen</span>
                  <span className="tvbox__open-note">
                    {pack.revealedCount} von {pack.cards.length} aufgedeckt
                  </span>
                </button>
              ) : (
                <p className="tvbox__wait" role="status">
                  Kiste offen · Zug {pack.revealedCount + 1} wird gezogen.
                </p>
              )}
            </div>
          </section>
        ) : null}

        {phase === "reel" || phase === "stop" ? (
          <section className="tvbox__reelblock" aria-label="Ziehung">
            <div className="tvbox__reelstage">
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
                <span className="tvbox__flash" aria-hidden />
              ) : null}
            </div>
            <div className="tvbox__reelfoot">
              <span>
                Zug {selected + 1} von {pack.cards.length} · {pack.revealedCount} von{" "}
                {pack.cards.length} gezeigt
              </span>
              {auto ? (
                <button type="button" className="tvka-btn tvka-btn--brass" onClick={() => setAuto(false)}>
                  Stopp, den Rest später
                </button>
              ) : null}
            </div>
          </section>
        ) : null}

        {phase === "card" && card ? (
          <section className="tvbox__karte" aria-label={`Gericht ${selected + 1} von ${pack.cards.length}`}>
            <div className="tvbox__gericht">
              <p className="tvbox__stufe">
                <span className="tvbox__stufenstrich" aria-hidden />
                <b>{STAGE_BY_ID[card.stage].word}</b>
                <span className="tvbox__zug">
                  Zug {selected + 1} von {pack.cards.length}
                </span>
              </p>
              <h2 className="tvbox__name">{card.recipe.name}</h2>
              <p className="tvbox__meta">
                <span>{timeLabel(card.recipe.timeMinutes)}</span>
                <span>{costLabel(card.recipe.costCents)}</span>
                <span>Für {peopleCount} am Tisch</span>
              </p>
              <div className="tvbox__tags">
                {tagsOf(card.recipe.tags).map((tag) => (
                  <span key={tag}>{tag}</span>
                ))}
              </div>
              <p className="tvbox__fit">{card.fitNote ?? "passt für alle"}</p>
              <div className="tvbox__days" role="group" aria-label="Wochentage">
                {dates.map((date, index) => (
                  <span key={date} className={card.dayIndex === index ? "is-active" : undefined}>
                    {weekdayShort(date)}
                  </span>
                ))}
              </div>
            </div>
            <div className="tvbox__aktionen">
              {aktionen.map((aktion, index) => {
                const istAktiv = index === aktivAktion;
                return (
                  <button
                    key={aktion.key}
                    ref={(element) => {
                      actionRefs.current[index] = element;
                    }}
                    type="button"
                    className={`tvka-card tvbox__aktion${istAktiv ? " is-active" : ""}${
                      aktion.primary ? " tvbox__aktion--haupt" : ""
                    }`}
                    data-tvka-card={`aktion-${aktion.key}`}
                    data-active={istAktiv ? "true" : "false"}
                    disabled={aktion.disabled}
                    onFocus={() => setAktivAktion(index)}
                    onClick={aktion.onClick}
                  >
                    {aktion.label}
                  </button>
                );
              })}
            </div>
          </section>
        ) : null}

        {phase === "fan" ? (
          <section className="tvbox__fanblock" aria-label="Alle Gerichte der Woche">
            <ul className="tvbox__fan" role="list">
              {fanCards.map((entry, index) => {
                const stage = STAGE_BY_ID[entry.stage];
                const istAktiv = index === aktivFan;
                return (
                  <li key={entry.id} className="tvbox__fanitem">
                    <button
                      ref={(element) => {
                        fanRefs.current[index] = element;
                      }}
                      type="button"
                      className={`tvka-card tvbox__fancard${istAktiv ? " is-active" : ""}`}
                      data-tvka-card={entry.id}
                      data-active={istAktiv ? "true" : "false"}
                      onFocus={() => setAktivFan(index)}
                      onClick={() => {
                        const position = pack.cards.findIndex((candidate) => candidate.id === entry.id);
                        setSelected(Math.max(0, position));
                        setAktivAktion(0);
                        setPhase("card");
                      }}
                    >
                      <span className="tvbox__fan-top">
                        <span className="tvbox__fan-day">{weekdayShort(dates[entry.dayIndex])}</span>
                        <span className="tvbox__fan-time">{timeLabel(entry.recipe.timeMinutes)}</span>
                      </span>
                      <span className="tvbox__fan-stage">{stage.word}</span>
                      <strong className="tvbox__fan-name">{entry.recipe.name}</strong>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </TvKeyart>
  );
}
