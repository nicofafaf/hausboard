"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { klangStarten, rissStarten, spieleKlang, type RissKlang } from "@/components/familieparty/klang-spiel";
import { PACK_TIERS, type PackTier } from "@/lib/packs/tiers";
import {
  TEAR_SNAP_AT,
  tearDistance,
  tearNotchesOpen,
  tearProgress,
  tearRelease,
  tearTravel,
} from "@/lib/packs/tear";
import type { PackLibraryView, OpenedPack } from "@/lib/packs/store";
import { openPackAction, startPackSessionAction } from "@/lib/packs/actions";

type Phase = "zu" | "riss" | "offen" | "karten";

/** Feste Taktung der Aufdeck-Sequenz. */
export const REVEAL_STEP_MS = 1200;
/** Karte 7 bleibt länger stehen: der stärkere Moment. */
export const REVEAL_LAST_HOLD_MS = 1800;

const TIER_WORD: Record<PackTier, string> = {
  bronze: "Bronze",
  silber: "Silber",
  gold: "Gold",
  prisma: "Prisma",
};

const TIER_INDEX: Record<PackTier, number> = { bronze: 0, silber: 1, gold: 2, prisma: 3 };

/** Ton ist an, außer jemand hat ihn im Gerät ausgeschaltet. */
function tonErlaubt(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const roh = window.localStorage.getItem("fp:feedback:pad");
    if (!roh) return true;
    return (JSON.parse(roh) as { ton?: unknown }).ton !== false;
  } catch {
    return true;
  }
}

const STAGE_WORD: Record<string, string> = {
  alltag: "Alltag",
  beliebt: "Beliebt",
  besonders: "Besonders",
  festessen: "Festessen",
  gold: "Goldstück",
};

/** Zackenlinie quer über das Pack: y ist der Riss-Stand von 0 bis 1. */
function tearPath(progress: number): string {
  const base = Math.max(1.5, Math.min(96, progress * 100));
  const points: string[] = [`M 0 ${base.toFixed(2)}`];
  for (let index = 1; index <= 20; index += 1) {
    const x = index * 5;
    const offset = index % 2 === 0 ? 1.6 : -1.6;
    points.push(`L ${x} ${(base + offset).toFixed(2)}`);
  }
  return points.join(" ");
}

export default function PackLibrary({ library }: { library: PackLibraryView }) {
  const router = useRouter();
  const items = library.items;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("zu");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<OpenedPack | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [sessionCode, setSessionCode] = useState<string | null>(null);
  const [dustKey, setDustKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ id: number; x: number; y: number; started: number; lastNotch: number } | null>(null);
  const packRef = useRef<HTMLDivElement | null>(null);
  const rissRef = useRef<RissKlang | null>(null);
  const snappedRef = useRef(false);
  const opened = useRef(false);
  const lastSent = useRef(0);
  const item = items[index] ?? items[0];

  const travel = useMemo(() => tearTravel(360), []);
  const notches = tearNotchesOpen(progress);

  const sendSession = useCallback(
    (next: { phase: Phase; progress: number; cards?: OpenedPack["cards"] }) => {
      if (!sessionCode) return;
      void fetch(`/api/packs/session/${sessionCode}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          phase: next.phase === "zu" ? "zu" : next.phase === "riss" ? "riss" : "offen",
          progress: next.progress,
          notches: tearNotchesOpen(next.progress),
          cards: next.cards,
        }),
      }).catch(() => undefined);
    },
    [sessionCode],
  );

  // TV-Sitzung anlegen, sobald ein Pack gewählt ist.
  useEffect(() => {
    if (!item) return;
    let alive = true;
    setSessionCode(null);
    startPackSessionAction({ tier: item.tier, serial: item.serial })
      .then((session) => {
        if (alive && session) setSessionCode(session.code);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [item?.tier, item?.serial]);

  const beginOpen = useCallback(() => {
    if (!item || opened.current || busy) return;
    opened.current = true;
    setBusy(true);
    spieleKlang("schleuse", 3);
    navigator.vibrate?.(60);
    sendSession({ phase: "offen", progress: 1 });
    openPackAction(item.tier)
      .then((pack) => {
        setResult(pack);
        setPhase("offen");
        setRevealed(0);
        // Der TV zeigt dieselben sieben Karten.
        sendSession({ phase: "offen", progress: 1, cards: pack.cards });
        router.refresh();
      })
      .catch(() => {
        opened.current = false;
        setPhase("zu");
        setProgress(0);
      })
      .finally(() => setBusy(false));
  }, [busy, item, router, sendSession]);

  // Ab 100 Prozent: Folie öffnet, Karten kommen.
  useEffect(() => {
    if (progress >= 1 && phase === "riss") {
      setPhase("offen");
      beginOpen();
    }
  }, [beginOpen, phase, progress]);

  // Kerben: Staub und ein leiser Tick je Bruchstelle.
  const notchRef = useRef(0);
  useEffect(() => {
    if (notches > notchRef.current) {
      notchRef.current = notches;
      setDustKey((value) => value + 1);
      if (tonErlaubt()) spieleKlang("schritt", notches);
    } else if (notches < notchRef.current) {
      notchRef.current = notches;
    }
  }, [notches]);

  // Schnapp ab 55 Prozent: eigener kurzer Ton und 10 ms Vibration.
  useEffect(() => {
    if (progress >= TEAR_SNAP_AT && !snappedRef.current) {
      snappedRef.current = true;
      rissRef.current?.schnapp();
      navigator.vibrate?.(10);
    }
    if (progress <= 0.01) snappedRef.current = false;
  }, [progress]);

  // Aufdeck-Sequenz: feste Taktung, Karte 7 mit eigenem Moment.
  useEffect(() => {
    if (phase !== "karten" || !result) return;
    const card = result.cards[revealed];
    if (!card) return;
    const last = revealed === result.cards.length - 1;
    if (tonErlaubt()) {
      if (last) spieleKlang("schleuse", 3);
      else spieleKlang("taler", TIER_INDEX[card.tier] + (card.isNew ? 1 : 0));
    }
    // Der TV sieht dieselben Karten, eine nach der anderen.
    sendSession({ phase: "offen", progress: 1, cards: result.cards.slice(0, revealed + 1) });
    const timer = window.setTimeout(
      () => setRevealed((value) => value + 1),
      last ? REVEAL_LAST_HOLD_MS : REVEAL_STEP_MS,
    );
    return () => window.clearTimeout(timer);
  }, [phase, result, revealed, sendSession]);

  // Rissgeräusch läuft mit dem Finger, wenn Ton an ist.
  useEffect(
    () => () => {
      rissRef.current?.stoppen();
      rissRef.current = null;
    },
    [],
  );

  // Riss-Stand an den TV schicken, gedrosselt.
  useEffect(() => {
    if (phase !== "riss" && phase !== "offen") return;
    const now = Date.now();
    if (now - lastSent.current < 45 && phase === "riss") return;
    lastSent.current = now;
    sendSession({ phase, progress });
  }, [phase, progress, sendSession]);

  const setGrab = (value: number) => {
    const next = Math.max(0, Math.min(1, value));
    setProgress(next);
    if (next > 0) setPhase((current) => (current === "offen" || current === "karten" ? current : "riss"));
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (phase === "offen" || phase === "karten" || busy) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    if (tonErlaubt()) {
      klangStarten(false);
      rissRef.current?.stoppen();
      rissRef.current = rissStarten();
    }
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, started: progress * travel, lastNotch: 0 };
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ohne Capture folgt der Riss trotzdem.
    }
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    const down = event.clientY - current.y;
    const right = event.clientX - current.x;
    const next = tearProgress(current.started + tearDistance(down, right), travel);
    rissRef.current?.setzen(next);
    setGrab(next);
  };

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const current = drag.current;
    if (!current || current.id !== event.pointerId) return;
    drag.current = null;
    rissRef.current?.stoppen();
    rissRef.current = null;
    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Der Browser beendet die Geste selbst.
    }
    if (tearRelease(progress) === "offen") {
      setPhase("offen");
      beginOpen();
      return;
    }
    setPhase("zu");
    setProgress(0);
    sendSession({ phase: "zu", progress: 0 });
  };

  // Barrierefreier Knopf: dieselbe Animation in fester Zeit.
  const runOpenButton = () => {
    if (!item || opened.current || busy) return;
    if (tonErlaubt()) {
      klangStarten(false);
      rissRef.current?.stoppen();
      rissRef.current = rissStarten();
    }
    setPhase("riss");
    const duration = 1400;
    const start = performance.now();
    const tick = (now: number) => {
      const value = Math.min(1, (now - start) / duration);
      rissRef.current?.setzen(value);
      setProgress(value);
      if (value < 1) requestAnimationFrame(tick);
      else {
        rissRef.current?.stoppen();
        rissRef.current = null;
      }
    };
    requestAnimationFrame(tick);
  };

  // Pfeiltasten am TV und am Rechner.
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setIndex((value) => Math.min(items.length - 1, value + 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setIndex((value) => Math.max(0, value - 1));
    }
  };

  const chooseTier = (next: number) => {
    if (next === index) return;
    setIndex(next);
    reset();
  };

  const reset = () => {
    opened.current = false;
    notchRef.current = 0;
    setResult(null);
    setRevealed(0);
    setProgress(0);
    setPhase("zu");
  };

  if (!item) {
    return <p className="packs__empty">Noch keine Gerichte im Katalog.</p>;
  }

  const nextCard = result?.cards[revealed] ?? null;
  const done = result ? revealed >= result.cards.length : false;
  // Die Lasche ist 30 % hoch; ihre Unterkante bleibt an der Risslinie.
  const flapShift = Math.max(0, progress * 100 - 30) * (100 / 30);

  return (
    <div className={`packs${phase === "karten" ? " has-result" : ""}`} onKeyDown={onKeyDown}>
      <header className="packs__head">
        <div>
          <p className="packs__eyebrow">Rezept-Kisten</p>
          <h2 className="packs__title">Vier Packs, sieben Karten</h2>
        </div>
        <Link className="btn btn--quiet" href="/packs/sammlung">
          Sammlung
        </Link>
      </header>

      <div className="packs__row" role="list" aria-label="Pack-Reihe">
        {items.map((entry, entryIndex) => {
          const active = entryIndex === index;
          return (
            <button
              key={entry.tier}
              type="button"
              role="listitem"
              className={`packcard packcard--${entry.tier}${active ? " is-active" : ""}`}
              data-pattern={entry.pattern}
              aria-pressed={active}
              aria-label={`${entry.name} Pack, ${entry.progressText}`}
              onClick={() => chooseTier(entryIndex)}
            >
              <span className="packcard__mark" aria-hidden>
                {entry.mark}
              </span>
              <strong className="packcard__name">{entry.name}</strong>
              <span className="packcard__finish">{entry.finishWord}</span>
              <span className="packcard__bar" aria-hidden>
                <i style={{ width: `${(entry.owned / entry.size) * 100}%` }} />
              </span>
              <span className="packcard__progress">{entry.progressText}</span>
              <span className="packcard__serial">{entry.serial}</span>
            </button>
          );
        })}
      </div>

      <div className="packs__stage">
        <div
          ref={packRef}
          className={`pack pack--${item.tier}`}
          data-pattern={item.pattern}
          data-phase={phase}
          style={{ "--p": progress } as React.CSSProperties}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <div className="pack__foil" aria-hidden />
          <div className="pack__body">
            <span className="pack__brand">HausBoard Küche</span>
            <strong className="pack__label">{item.name} Pack</strong>
            <span className="pack__line">{item.line}</span>
            <span className="pack__meta">
              {item.serial} · {item.dateLabel}
            </span>
            <span className="pack__count">{item.progressText}</span>
          </div>

          <svg className="pack__tear" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            <path d={`${tearPath(progress)} L 100 0 L 0 0 Z`} className="pack__tear-inside" />
            <path d={tearPath(progress)} className="pack__tear-edge" />
          </svg>

          <div className="pack__flap" style={{ transform: `translateY(${flapShift}%) rotateX(${progress * 16}deg)` }}>
            <span className="pack__emboss" aria-hidden>
              {item.mark}
            </span>
            <span className="pack__grip" aria-hidden>
              <i />
            </span>
          </div>

          <div className="pack__notches" aria-hidden>
            {Array.from({ length: 7 }, (_, notch) => (
              <span key={notch} className={notch < notches ? "is-open" : ""} />
            ))}
          </div>

          <div className="pack__dust" key={dustKey} aria-hidden>
            {Array.from({ length: 10 }, (_, particle) => (
              <i key={particle} style={{ "--i": particle } as React.CSSProperties} />
            ))}
          </div>

          {phase === "offen" ? (
            <div className="pack__opening" aria-hidden>
              {Array.from({ length: 7 }, (_, slot) => (
                <span key={slot} style={{ "--slot": slot } as React.CSSProperties} />
              ))}
            </div>
          ) : null}
        </div>

        <div className="packs__side">
          <p className="packs__hint" aria-live="polite">
            {phase === "zu"
              ? "Am Griff nach unten oder rechts ziehen."
              : phase === "riss"
                ? `Riss ${Math.round(progress * 100)} Prozent · ${notches} von 7 Kerben`
                : phase === "offen"
                  ? "Das Pack ist offen."
                  : "Sieben Karten liegen bereit."}
          </p>
          {result && phase === "offen" ? (
            <button type="button" className="btn packs__rip" onClick={() => setPhase("karten")}>
              Sieben Karten ansehen
            </button>
          ) : (
            <button
              type="button"
              className="btn packs__rip"
              onClick={runOpenButton}
              disabled={phase !== "zu" || busy}
              aria-label={`Pack ${item.name} aufreißen`}
            >
              Aufreißen
            </button>
          )}
          <p className="packs__tv">
            TV-Code <strong>{sessionCode ?? "····"}</strong> · am TV{" "}
            <Link href={sessionCode ? `/packs/tv?code=${sessionCode}` : "/packs/tv"}>/packs/tv</Link>
          </p>
          <p className="packs__small">
            Kein Taler, kein Kauf. Zutaten landen in der Einkaufsliste.
          </p>
        </div>
      </div>

      {result && phase === "karten" ? (
        <section className={`reveal${done ? " is-done" : ""}`} aria-label="Gezogene Karten">
          <div className="reveal__head">
            <h3 className="reveal__title">
              {done ? "Alle sieben Karten" : `Karte ${revealed + 1} von 7`}
            </h3>
            <span className="reveal__meta">
              {result.newCount} neu · {result.duplicates} Duplikat
            </span>
          </div>

          {!done && nextCard ? (
            <div className="reveal__one">
              <button
                type="button"
                className={`drawcard drawcard--${nextCard.tier}${revealed === result.cards.length - 1 ? " is-final" : ""} is-current`}
                data-pattern={item.pattern}
                aria-label={`${nextCard.name}, ${TIER_WORD[nextCard.tier]}, ${STAGE_WORD[nextCard.stage] ?? nextCard.stage}, ${nextCard.isNew ? "neu" : "Duplikat"}, aufdecken`}
                onClick={() => setRevealed((value) => value + 1)}
              >
                <span className="drawcard__tier">{TIER_WORD[nextCard.tier]}</span>
                <strong className="drawcard__name">{nextCard.name}</strong>
                <span className="drawcard__stage">{STAGE_WORD[nextCard.stage] ?? nextCard.stage}</span>
                <span className={`drawcard__flag${nextCard.isNew ? " is-new" : ""}`}>
                  {nextCard.isNew ? "Neu" : "Duplikat"}
                </span>
                {nextCard.timeMinutes !== null ? (
                  <span className="drawcard__time">{nextCard.timeMinutes} Min.</span>
                ) : null}
              </button>
              <button
                type="button"
                className="btn reveal__next"
                onClick={() => setRevealed((value) => value + 1)}
              >
                Nächste Karte
              </button>
              <p className="reveal__marks" aria-hidden>
                {result.cards.map((card, markIndex) => (
                  <i key={`${card.recipeId}-${markIndex}`} className={markIndex < revealed ? "is-open" : ""} />
                ))}
              </p>
            </div>
          ) : (
            <>
              <ul className="reveal__grid">
                {result.cards.map((card, cardIndex) => (
                  <li key={`${card.recipeId}-${cardIndex}`} className={`minicard minicard--${card.tier}`}>
                    <span>{TIER_WORD[card.tier]}</span>
                    <strong>{card.name}</strong>
                    <span>{card.isNew ? "Neu" : "Duplikat"}</span>
                  </li>
                ))}
              </ul>
              <div className="reveal__summary">
                <p>
                  {result.newCount} neue Karten · {result.addedIngredients} Zutaten in der Einkaufsliste
                  {result.duplicates > 0
                    ? ` · ${result.duplicates} Duplikat${result.duplicates === 1 ? "" : "e"}: ${result.duplicateNames.slice(0, 3).join(", ")}`
                    : ""}
                </p>
                <div className="reveal__actions">
                  <button type="button" className="btn" onClick={reset}>
                    Noch ein Pack
                  </button>
                  <Link className="btn btn--quiet" href="/packs/sammlung">
                    Zur Sammlung
                  </Link>
                  <Link className="btn btn--quiet" href="/einkauf">
                    Einkaufsliste
                  </Link>
                </div>
              </div>
            </>
          )}
        </section>
      ) : null}

      <div className="packs__tiers" aria-hidden>
        {PACK_TIERS.map((tier) => (
          <span key={tier.id} data-tier={tier.id}>
            {tier.mark} {tier.name} · {tier.patternWord} · {tier.finishWord}
          </span>
        ))}
      </div>
    </div>
  );
}
