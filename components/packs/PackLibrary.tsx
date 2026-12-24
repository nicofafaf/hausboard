"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  bandGlanz,
  bandSnap,
  bandTick,
  klangStarten,
  rissStarten,
  spieleKlang,
  type RissKlang,
} from "@/components/familieparty/klang-spiel";
import { Icon, Karte, Leer, PrimaerKnopf, SekundaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
import PackFoil from "./PackFoil";
import DishCard from "./DishCard";
import DishSheet from "./DishSheet";
import RevealBand from "./RevealBand";
import { PACK_TIERS, PACK_TIER_BY_ID, type PackTier } from "@/lib/packs/tiers";
import { CARD_STATE_LABEL, cardPoints, cardStateOf, packTotal } from "@/lib/packs/value";
import {
  TEAR_SNAP_AT,
  tearDistance,
  tearNotchesOpen,
  tearProgress,
  tearRelease,
  tearTravel,
} from "@/lib/packs/tear";
import type { PackLibraryView, OpenedPack } from "@/lib/packs/store";
import type { PackCardView } from "@/lib/packs/cards";
import { openPackAction, startPackSessionAction } from "@/lib/packs/actions";
import {
  BAND_FINAL_HOLD_MS,
  BAND_HOLD_MS,
  BAND_STEP_MS,
} from "@/lib/packs/band";

type Phase = "zu" | "riss" | "offen" | "karten";

/** Feste Taktung: 3,2 s Band + 0,4 s Halten, die letzte Karte 1,2 s. */
export const REVEAL_STEP_MS = BAND_STEP_MS;
export const REVEAL_LAST_HOLD_MS = BAND_FINAL_HOLD_MS;

const TIER_INDEX: Record<PackTier, number> = {
  bronze: 0,
  silber: 1,
  gold: 2,
  prisma: 3,
};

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

export default function PackLibrary({ library }: { library: PackLibraryView }) {
  const router = useRouter();
  const items = library.items;
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("zu");
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<OpenedPack | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const [sheetCard, setSheetCard] = useState<PackCardView | null>(null);
  const [sessionCode, setSessionCode] = useState<string | null>(null);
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

  // Füllkarten fürs Band: alle Serien, alle Seltenheiten gemischt.
  const fillers = useMemo<PackCardView[]>(
    () =>
      library.items.flatMap((entry) =>
        entry.cards.map((card) => ({
          recipeId: card.recipeId,
          name: card.name,
          stage: card.stage,
          tier: entry.tier,
          isNew: false,
          duplicate: true,
          timeMinutes: card.timeMinutes,
          category: card.category,
          categoryId: card.categoryId,
          accent: card.accent,
          garnishIndex: card.garnishIndex,
          hash: card.hash,
          ingredients: [],
          portions: 4,
          serial: card.serial,
        })),
      ),
    [library.items],
  );

  const sendSession = useCallback(
    (next: { phase: Phase; progress: number; cards?: PackCardView[] }) => {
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
    // Noch keine Karten: der TV sieht zuerst das offene Pack.
    sendSession({ phase: "offen", progress: 1 });
    openPackAction(item.tier)
      .then((pack) => {
        setResult(pack);
        setPhase("offen");
        setRevealed(0);
        setRunKey(0);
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

  const handleTick = useCallback((card: PackCardView) => {
    if (tonErlaubt()) bandTick(TIER_INDEX[card.tier]);
  }, []);

  const handleSnap = useCallback(
    (card: PackCardView) => {
      if (tonErlaubt()) bandSnap(TIER_INDEX[card.tier]);
      navigator.vibrate?.(24);
      if (result) {
        sendSession({
          phase: "offen",
          progress: 1,
          cards: result.cards.slice(0, revealed + 1),
        });
      }
    },
    [result, revealed, sendSession],
  );

  const handleDone = useCallback(() => {
    if (!result) return;
    const last = revealed >= result.cards.length - 1;
    if (last && tonErlaubt()) bandGlanz(3);
    setRevealed((value) => value + 1);
    setRunKey((value) => value + 1);
  }, [result, revealed]);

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

  // Pfeiltasten am TV und am Rechner; während des Aufdeckens nicht.
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (phase === "karten") return;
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
    setRunKey(0);
    setSheetCard(null);
    setProgress(0);
    setPhase("zu");
    sendSession({ phase: "zu", progress: 0, cards: [] });
  };

  if (!item) {
    return <Leer title="Noch keine Gerichte im Katalog." text="Importiere Rezepte, dann erscheinen die Packs." symbol="box" />;
  }

  const done = result ? revealed >= result.cards.length : false;
  const stepIndex = phase === "karten" ? (done ? 2 : 1) : 0;
  const resultTotal = result
    ? packTotal(result.cards.map((card) => ({ tier: card.tier, state: cardStateOf(card) })))
    : { points: 0, taler: 0 };

  return (
    <div className={`packs${phase === "karten" ? " has-result" : ""}`} onKeyDown={onKeyDown}>
      <ol className="packs__steps" aria-label="Ablauf: Öffnen, Aufdecken, Ergebnis">
        {["Öffnen", "Aufdecken", "Ergebnis"].map((label, step) => (
          <li key={label} className={step === stepIndex ? "is-active" : step < stepIndex ? "is-done" : ""} aria-current={step === stepIndex ? "step" : undefined}>
            <span>{step + 1}</span> {label}
          </li>
        ))}
      </ol>
      <header className="packs__head">
        <div>
          <p className="packs__eyebrow"><Icon name="box" size={16} /> Rezept-Kisten</p>
          <h2 className="packs__title">Vier Packs, sieben Karten</h2>
        </div>
        <SekundaerKnopf href="/packs/sammlung">
          <Icon name="book" size={18} /> Sammlung
        </SekundaerKnopf>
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
          <PackFoil
            tier={item.tier}
            serial={item.serial}
            dateLabel={item.dateLabel}
            owned={item.owned}
            phase={phase}
            progress={progress}
          />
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
            <PrimaerKnopf type="button" className="packs__rip" onClick={() => setPhase("karten")}>
              <Icon name="grid" size={18} /> Sieben Karten ansehen
            </PrimaerKnopf>
          ) : (
            <PrimaerKnopf
              type="button"
              className="packs__rip"
              onClick={runOpenButton}
              disabled={phase !== "zu" || busy}
              aria-label={`Pack ${item.name} aufreißen`}
            >
              <Icon name="box" size={18} /> Aufreißen
            </PrimaerKnopf>
          )}
          <p className="packs__tv">
            <Icon name="tv" size={16} /> TV-Code <strong>{sessionCode ?? "····"}</strong> · am TV{" "}
            <SekundaerKnopf href={sessionCode ? `/packs/tv?code=${sessionCode}` : "/packs/tv"}>
              /packs/tv
            </SekundaerKnopf>
          </p>
          <p className="packs__small">
            Kein Taler, kein Kauf. Zutaten landen in der Einkaufsliste.
          </p>
        </div>
      </div>

      {result && phase === "karten" ? (
        <Karte as="section" className={`reveal${done ? " is-done" : ""}`} aria-label="Gezogene Karten">
          <div className="reveal__head">
            <h3 className="reveal__title">
              {done ? "Alle sieben Karten" : `Karte ${revealed + 1} von 7`}
            </h3>
            <span className="reveal__meta">
              {result.newCount} neu · {result.duplicates} Duplikat
            </span>
          </div>

          {!done && result.cards[revealed] ? (
            <>
              <RevealBand
                key={`${result.serial}-${revealed}`}
                target={result.cards[revealed]}
                fillers={fillers}
                variant="phone"
                runKey={`${result.serial}-${revealed}`}
                holdMs={revealed === result.cards.length - 1 ? BAND_FINAL_HOLD_MS : BAND_HOLD_MS}
                onTick={handleTick}
                onSnap={handleSnap}
                onDone={handleDone}
              />
              <p className="reveal__marks" aria-hidden>
                {result.cards.map((card, markIndex) => (
                  <i
                    key={`${card.recipeId}-${markIndex}`}
                    className={markIndex <= revealed ? "is-open" : ""}
                  />
                ))}
              </p>
            </>
          ) : (
            <>
              <ul className="packresult">
                {result.cards.map((card, cardIndex) => {
                  const cardState = cardStateOf(card);
                  const points = cardPoints(card.tier, cardState);
                  const tier = PACK_TIER_BY_ID[card.tier];
                  return (
                    <li key={`${card.recipeId}-${cardIndex}`}>
                      <button
                        type="button"
                        className={`packresult__row packresult__row--${card.tier} is-${cardState}`}
                        data-state={cardState}
                        data-tier={card.tier}
                        onClick={() => setSheetCard(card)}
                        aria-label={`${card.name}, Stufe ${tier.name}, ${CARD_STATE_LABEL[cardState]}, ${points} Punkte ansehen`}
                      >
                        <span className="packresult__tier">
                          <Icon name={tier.id === "bronze" ? "box" : tier.id === "silber" ? "star" : tier.id === "gold" ? "trophy" : "key"} size={18} />
                          {tier.name}
                        </span>
                        <strong className="packresult__name">{card.name}</strong>
                        <span className="packresult__state">
                          <Icon name={cardState === "gesperrt" ? "lock" : cardState === "doppelt" ? "copy" : "plus"} size={14} />
                          {CARD_STATE_LABEL[cardState]}
                        </span>
                        <span className="packresult__value">{points} P</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <div className="packresult__total">
                <Zahlenanzeige value={resultTotal.points} label="Gesamtpunktzahl" unit="Punkte" />
                <Zahlenanzeige value={resultTotal.taler} label="Taler-Wert" unit="Taler" />
                <p>1 Punkt = 2 Taler. Der Wert wird nur angezeigt; Taler, Züge und Belohnungen bleiben wie bisher.</p>
              </div>
              <p className="reveal__hint">Tippe eine Karte für Zutaten und Aktionen.</p>
              <div className="reveal__summary">
                <p>
                  {result.newCount} neue Karten · {result.addedIngredients} Zutaten in der Einkaufsliste
                  {result.duplicates > 0
                    ? ` · ${result.duplicates} Duplikat${result.duplicates === 1 ? "" : "e"}: ${result.duplicateNames.slice(0, 3).join(", ")}`
                    : ""}
                </p>
                <div className="reveal__actions">
                  <PrimaerKnopf type="button" onClick={reset}>
                    <Icon name="refresh" size={18} /> Noch ein Pack
                  </PrimaerKnopf>
                  <SekundaerKnopf href="/packs/sammlung">
                    <Icon name="book" size={18} /> Zur Sammlung
                  </SekundaerKnopf>
                  <SekundaerKnopf href="/einkauf">
                    <Icon name="list" size={18} /> Einkaufsliste
                  </SekundaerKnopf>
                </div>
              </div>
            </>
          )}
        </Karte>
      ) : null}

      <div className="packs__tiers" aria-hidden>
        {PACK_TIERS.map((tier) => (
          <span key={tier.id} data-tier={tier.id}>
            {tier.mark} {tier.name} · {tier.patternWord} · {tier.finishWord}
          </span>
        ))}
      </div>

      {sheetCard ? <DishSheet card={sheetCard} onClose={() => setSheetCard(null)} /> : null}
    </div>
  );
}
