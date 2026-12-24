"use client";

import { useCallback, useEffect, useState } from "react";
import { Fehler, Icon, Laden, PrimaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
import type { PackSessionState } from "@/lib/packs/session";
import type { PackCardView } from "@/lib/packs/cards";
import { bandGlanz, bandSnap, bandTick } from "@/components/familieparty/klang-spiel";
import { BAND_FINAL_HOLD_MS, BAND_HOLD_MS } from "@/lib/packs/band";
import { PACK_TIER_BY_ID } from "@/lib/packs/tiers";
import { CARD_STATE_LABEL, cardPoints, cardStateOf, packTotal } from "@/lib/packs/value";
import PackFoil from "./PackFoil";
import RevealBand from "./RevealBand";

const TIER_INDEX = { bronze: 0, silber: 1, gold: 2, prisma: 3 } as const;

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

/**
 * Der TV zeigt dasselbe Band, groß, mit derselben Taktung. Die Karten
 * kommen live vom Handy; die Füllkarten stammen aus der Pack-Bibliothek,
 * damit alle Seltenheiten im Band liegen.
 */
export default function PackTv({
  code,
  fillers,
}: {
  code: string;
  fillers: PackCardView[];
}) {
  const [state, setState] = useState<PackSessionState | null>(null);
  const [gone, setGone] = useState(false);
  const [fan, setFan] = useState(false);

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setInterval> | null = null;
    let alive = true;

    const apply = (payload: PackSessionState) => {
      if (!alive) return;
      setState(payload);
      setGone(false);
    };

    try {
      source = new EventSource(`/api/packs/session/${code}?stream=1`);
      source.onmessage = (event) => {
        try {
          const payload = JSON.parse(event.data) as PackSessionState & { type?: string };
          if (payload.type === "ping") return;
          apply(payload);
        } catch {
          // Ein kaputter Rahmen darf den nächsten nicht blockieren.
        }
      };
      source.onerror = () => {
        source?.close();
        source = null;
      };
    } catch {
      source = null;
    }

    timer = setInterval(() => {
      if (source) return;
      fetch(`/api/packs/session/${code}`, { cache: "no-store" })
        .then((response) => (response.ok ? response.json() : null))
        .then((payload) => {
          if (!payload) {
            if (alive) setGone(true);
            return;
          }
          apply(payload as PackSessionState);
        })
        .catch(() => undefined);
    }, 600);

    return () => {
      alive = false;
      source?.close();
      if (timer) clearInterval(timer);
    };
  }, [code]);

  const cards = state?.cards ?? [];
  const current = cards[cards.length - 1] ?? null;
  const last = cards.length >= 7;

  useEffect(() => {
    if (cards.length < 7) setFan(false);
  }, [cards.length]);

  const handleTick = useCallback((card: PackCardView) => {
    if (tonErlaubt()) bandTick(TIER_INDEX[card.tier]);
  }, []);

  const handleSnap = useCallback((card: PackCardView) => {
    if (tonErlaubt()) bandSnap(TIER_INDEX[card.tier]);
  }, []);

  const handleDone = useCallback(() => {
    if (cards.length >= 7) {
      if (tonErlaubt()) bandGlanz(3);
      setFan(true);
    }
  }, [cards.length]);

  if (!state) {
    return (
      <main className="packtv">
        {gone ? (
          <Fehler
            title="Dieser TV-Code ist nicht mehr offen."
            text="Starte am Handy ein neues Pack und öffne den neuen Code."
            action={<PrimaerKnopf href="/bereich/spiele">Zur Übersicht</PrimaerKnopf>}
          />
        ) : (
          <Laden label="Wartet auf das Handy" />
        )}
      </main>
    );
  }

  const resultTotal = packTotal(cards.map((card) => ({ tier: card.tier, state: cardStateOf(card) })));

  if (current) {
    if (fan) {
      return (
        <main className="packtv" data-tier={current.tier} data-phase="karten">
          <header className="packtv__head">
            <p className="packtv__kicker"><Icon name="box" size={26} variant="filled" /> Rezept-Kisten</p>
            <h1 className="packtv__title">Ergebnis · 7 Karten</h1>
          </header>
          <ol className="packtv__steps" aria-label="Ablauf: Öffnen, Aufdecken, Ergebnis">
            {["Öffnen", "Aufdecken", "Ergebnis"].map((label, step) => (
              <li key={label} className={step === 2 ? "is-active" : "is-done"}><span>{step + 1}</span> {label}</li>
            ))}
          </ol>
          <ul className="packtv__result">
            {cards.map((card, index) => {
              const state = cardStateOf(card);
              const points = cardPoints(card.tier, state);
              const tier = PACK_TIER_BY_ID[card.tier];
              const icon = tier.id === "bronze" ? "box" : tier.id === "silber" ? "star" : tier.id === "gold" ? "trophy" : "key";
              return (
                <li key={`${card.recipeId}-${index}`} className={`packtv__row packtv__row--${card.tier} is-${state}`} data-state={state}>
                  <span className="packtv__rowtier"><Icon name={icon} size={28} /> {tier.name}</span>
                  <strong className="packtv__rowname">{card.name}</strong>
                  <span className="packtv__rowstate">{CARD_STATE_LABEL[state]}</span>
                  <span className="packtv__rowvalue">{points} Punkte</span>
                </li>
              );
            })}
          </ul>
          <footer className="packtv__total">
            <Zahlenanzeige value={resultTotal.points} label="Gesamtpunktzahl" unit="Punkte" size="tv" />
            <Zahlenanzeige value={resultTotal.taler} label="Taler-Wert" unit="Taler" size="tv" />
            <p>1 Punkt = 2 Taler</p>
          </footer>
        </main>
      );
    }

    return (
      <main className="packtv" data-tier={current.tier} data-phase="karten">
        <header className="packtv__head">
          <p className="packtv__kicker"><Icon name="box" size={26} variant="filled" /> Rezept-Kisten</p>
          <h1 className="packtv__title">Karte {cards.length} von 7</h1>
        </header>
        <ol className="packtv__steps" aria-label="Ablauf: Öffnen, Aufdecken, Ergebnis">
          {["Öffnen", "Aufdecken", "Ergebnis"].map((label, step) => (
            <li key={label} className={step === 1 ? "is-active" : step < 1 ? "is-done" : ""}><span>{step + 1}</span> {label}</li>
          ))}
        </ol>
        <RevealBand
          key={`${state.code}-${cards.length}`}
          target={current}
          fillers={fillers.length > 0 ? fillers : cards}
          variant="tv"
          runKey={`${state.code}-${cards.length}`}
          holdMs={last ? BAND_FINAL_HOLD_MS : BAND_HOLD_MS}
          onTick={handleTick}
          onSnap={handleSnap}
          onDone={handleDone}
        />
        <p className="packtv__marks" aria-hidden>
          {Array.from({ length: 7 }, (_, mark) => (
            <i key={mark} className={mark < cards.length ? "is-open" : ""} />
          ))}
        </p>
      </main>
    );
  }

  const progress = state.progress ?? 0;
  const percent = Math.round(progress * 100);
  const notches = state.notches ?? 0;

  return (
    <main className="packtv" data-tier={state.tier} data-phase={state.phase}>
      <header className="packtv__head">
        <p className="packtv__kicker"><Icon name="box" size={26} variant="filled" /> Rezept-Kisten</p>
        <h1 className="packtv__title">
          {state.phase === "offen" ? "Das Pack ist offen" : "Ziehen am Handy"}
        </h1>
      </header>
      <ol className="packtv__steps" aria-label="Ablauf: Öffnen, Aufdecken, Ergebnis">
        {["Öffnen", "Aufdecken", "Ergebnis"].map((label, step) => (
          <li key={label} className={step === 0 ? "is-active" : ""}><span>{step + 1}</span> {label}</li>
        ))}
      </ol>

      <section className="packtv__stage" aria-label="Pack am TV">
        <div className="packtv__foil">
          <PackFoil
            variant="tv"
            tier={state.tier}
            serial={state.serial}
            dateLabel={new Date().toLocaleDateString("de-DE")}
            owned={0}
            phase={state.phase}
            progress={progress}
          />
        </div>
        <p className="packtv__percent" aria-live="polite">
          {percent} Prozent · {notches} von 7 Kerben
        </p>
      </section>
    </main>
  );
}
