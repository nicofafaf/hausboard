"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";

import { useTvPageReport } from "@/components/tv/useTvPageReport";
import { SONNTAG_STEPS, type SonntagAusblick } from "@/lib/deintag/sonntag";
import { weekdayShort } from "@/lib/muell/karte";
import type { TalerWeekView } from "@/lib/taler/store";
import { formatEuro } from "@/lib/taler/woche";
import { TV_EMPTY } from "@/lib/tv/welleF";
import MomentOverlay from "@/components/moments/MomentOverlay";
import { sundayMoment } from "@/lib/moments/moments";
import TvKeyart from "./TvKeyart";
import "./sonntag-tv.css";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";

const BG = "/art/keyart/start/sonntag-ritual-detail.jpg";

function weekNumber(weekKey: string): string {
  return weekKey.split("-W")[1] ?? weekKey;
}

function shortDate(dayKey: string): string {
  return `${dayKey.slice(8, 10)}.${dayKey.slice(5, 7)}.`;
}

/** Eigene Messingzeichen je Schritt; reine Linien, keine Fremdquelle. */
function Zeichen({ art }: { art: (typeof SONNTAG_STEPS)[number]["id"] }) {
  return (
    <svg
      className="stv-card__symbol"
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {art === "abschluss" ? (
        <>
          <circle cx="24" cy="24" r="17" />
          <path d="M16 24.5l5.5 5.5L32 18" />
        </>
      ) : null}
      {art === "rueckblick" ? (
        <>
          <path d="M9 24a15 15 0 1 0 4.4-10.6" />
          <path d="M9 9v6h6" />
          <path d="M24 16v9l6 4" />
        </>
      ) : null}
      {art === "budget" ? (
        <>
          <circle cx="24" cy="24" r="17" />
          <path d="M30 17a9 9 0 1 0 0 14" />
          <path d="M14 21h12M14 27h12" />
        </>
      ) : null}
      {art === "ausblick" ? (
        <>
          <path d="M7 35h34" />
          <path d="M15 35a9 9 0 0 1 18 0" />
          <path d="M24 12v5M11 19l3.5 3.5M37 19l-3.5 3.5" />
        </>
      ) : null}
    </svg>
  );
}

/**
 * Sonntagsritual am TV im Keyart-Muster: vollflächiges Keyart, Kopf wie der
 * Start, Datum, Serifentitel, Messingstrich, Status und ruhiges Feld. Unten die
 * vier Schritte als Karten mit Goldfokus; darüber der Inhalt des aktuellen
 * Schritts. Wischen, Pfeiltasten, Zurück/Weiter und Enter auf den Karten
 * wechseln den Schritt; „Abschluss“ auf dem letzten Schritt öffnet den
 * Moment. Esc/Backspace führt über TvBackMemory zurück. Kein Scrollen, keine
 * Tastaturhinweise, kein Leuchtschein. Farben nur #0b0d10, #c9a227, #f2efe9,
 * #9aa3ad.
 */
export default function SonntagTv({
  taler,
  ausblick,
  startStep = 0,
}: {
  taler: TalerWeekView;
  ausblick: SonntagAusblick;
  /** Einstiegsschritt aus der Adresse (Karten auf /tv/sonntag); sonst 0. */
  startStep?: number;
}) {
  const s = sFuer(useSprache());
  const [step, setStep] = useState(() =>
    Math.max(0, Math.min(SONNTAG_STEPS.length - 1, startStep)),
  );
  const [abschluss, setAbschluss] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const stepRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const previous = taler.previous;
  const current = taler.current;
  const closeNotice =
    taler.creditedNow.total > 0
      ? s("{n} Taler gerade gutgeschrieben. Jede Woche zählt nur einmal.", { n: taler.creditedNow.total })
      : s("Wochenbonus ist gebucht. Jede Woche zählt nur einmal.");

  const titleByStep = [
    s("Woche abschließen · KW {kw} · {a}–{b}", { kw: weekNumber(previous.weekKey), a: shortDate(previous.from), b: shortDate(previous.to) }),
    s("Wochenrückblick · KW {kw} · {a}–{b}", { kw: weekNumber(previous.weekKey), a: shortDate(previous.from), b: shortDate(previous.to) }),
    s("Essensbudget · neue Woche ab Montag"),
    s("Ausblick · KW {kw} · {a}–{b}", { kw: ausblick.weekNumber, a: shortDate(ausblick.from), b: shortDate(ausblick.to) }),
  ];
  const hintByStep = [
    s("{n} Taler gutgeschrieben", { n: previous.totalCreditedTaler }),
    s("{p} Punkte · {e} ausgegeben · {s} gespart", { p: previous.totalPoints, e: formatEuro(previous.totalSpentCents), s: formatEuro(previous.savedCents) }),
    current.hasBudget
      ? s("{e} pro Woche gesetzt", { e: formatEuro(current.budgetCents) })
      : s("Noch kein Budget gesetzt"),
    s("Geräte-Rotation und Müll der neuen Woche"),
  ];

  const { screenOn } = useTvPageReport("tvsonntag", titleByStep[step], hintByStep[step]);

  const go = useCallback((next: number, focusCard: boolean) => {
    const ziel = Math.max(0, Math.min(SONNTAG_STEPS.length - 1, next));
    setStep(ziel);
    if (focusCard) {
      window.requestAnimationFrame(() => {
        stepRefs.current[ziel]?.focus({ preventScroll: true });
      });
    }
  }, []);

  // Fokus zuerst auf der Karte des Einstiegsschritts.
  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      stepRefs.current[step]?.focus({ preventScroll: true });
    });
    return () => window.cancelAnimationFrame(id);
    // Nur beim Einstieg; spätere Wechsel steuern den Fokus selbst.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Wischen: links/rechts wechselt den Schritt wie bisher.
  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      swipe.current = { x: event.clientX, y: event.clientY };
    };
    const onUp = (event: PointerEvent) => {
      const start = swipe.current;
      swipe.current = null;
      if (!start) return;
      const dx = event.clientX - start.x;
      const dy = event.clientY - start.y;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
      setStep((value) => {
        const ziel = Math.max(0, Math.min(SONNTAG_STEPS.length - 1, value + (dx < 0 ? 1 : -1)));
        window.requestAnimationFrame(() => stepRefs.current[ziel]?.focus({ preventScroll: true }));
        return ziel;
      });
    };
    const onCancel = () => {
      swipe.current = null;
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
    };
  }, []);

  function beiTaste(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(step + 1, true);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(step - 1, true);
    }
  }

  const status = titleByStep[step];
  const feld =
    step === 0
      ? s("{n} Taler gutgeschrieben", { n: previous.totalCreditedTaler })
      : step === 1
        ? `${previous.totalPoints} ${s(previous.totalPoints === 1 ? "Punkt" : "Punkte")}`
        : step === 2
          ? current.hasBudget
            ? s("{e} pro Woche", { e: formatEuro(current.budgetCents) })
            : s("Kein Budget gesetzt")
          : `KW ${ausblick.weekNumber}`;
  const barWidth = Math.max(0, Math.min(100, previous.goalPercent));
  const panelTitle = [
    s("Woche abgeschlossen"),
    s("Punkte, Ausgaben, Gespartes"),
    s("Essensbudget"),
    s("Die neue Woche"),
  ][step];

  return (
    <TvKeyart
      page="sonntag"
      titel={s("Sonntagsritual")}
      status={status}
      feld={feld}
      bg={BG}
      aktiv={SONNTAG_STEPS[step].id}
      ariaLabel={s("Sonntagsritual am TV")}
      onKeyDown={beiTaste}
      footer={
        <nav className="stv-steps" aria-label={s("Schritte im Sonntagsritual")}>
          <ul className="stv-steps__row" role="list">
            {SONNTAG_STEPS.map((entry, index) => {
              const istAktiv = index === step;
              return (
                <li key={entry.id} className="stv-steps__item">
                  <button
                    type="button"
                    ref={(el) => {
                      stepRefs.current[index] = el;
                    }}
                    className={istAktiv ? "tvka-card stv-card is-active" : "tvka-card stv-card"}
                    data-tvka-card={entry.id}
                    data-active={istAktiv ? "true" : "false"}
                    aria-current={istAktiv ? "step" : undefined}
                    onFocus={() => {
                      if (index !== step) setStep(index);
                    }}
                    onClick={() => go(index, true)}
                  >
                    <Zeichen art={entry.id} />
                    <span className="stv-card__label">{s(entry.label)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>
      }
    >
      <div className="stv" data-step={step} data-stv-step={SONNTAG_STEPS[step].id}>
        <article className="stv-panel" aria-labelledby="stv-panel-title">
          <header className="stv-panel__head">
            <h2 className="stv-panel__title" id="stv-panel-title">
              {panelTitle}
            </h2>
            <span className="stv-panel__counter">
              {s("Schritt {n} von {m} · {label}", { n: step + 1, m: SONNTAG_STEPS.length, label: s(SONNTAG_STEPS[step].label) })}
            </span>
            <div className="stv-actions">
              <button
                type="button"
                className="tvka-btn stv-btn"
                data-stv-btn="zurueck"
                onClick={() => go(step - 1, false)}
                disabled={step === 0}
              >
                {s("Zurück")}
              </button>
              <button
                type="button"
                className="tvka-btn tvka-btn--primary stv-btn"
                data-stv-btn="weiter"
                onClick={() => {
                  if (step === SONNTAG_STEPS.length - 1) setAbschluss(true);
                  else go(step + 1, false);
                }}
              >
                {step === SONNTAG_STEPS.length - 1 ? s("Abschluss") : s("Weiter")}
              </button>
            </div>
          </header>

          <div className="stv-panel__body">
            {step === 0 ? (
              <>
                <p className="stv-bignum">
                  <span className="stv-bignum__value">{previous.totalCreditedTaler}</span>
                  <span className="stv-bignum__unit">{s("Taler gutgeschrieben")}</span>
                </p>
                <p className="stv-line">
                  {previous.bonusTaler > 0
                    ? s("Dazu {n} Taler gemeinsamer Bonus.", { n: previous.bonusTaler })
                    : s("Kein gemeinsamer Bonus – nicht alle drei hatten ihren Anteil.")}
                </p>
                {previous.people.length === 0 ? (
                  <p className="stv-note">{s("Noch keine Personen eingetragen. Lege sie am Handy unter Verwalten an.")}</p>
                ) : (
                  <ul className="stv-people" role="list">
                    {previous.people.map((person) => (
                      <li key={person.personId} className="stv-person">
                        <span className="stv-person__name">{person.name}</span>
                        <span className="stv-person__meta">
                          {s("{p} {unit} · {t} Taler", { p: person.points, unit: s(person.points === 1 ? "Punkt" : "Punkte"), t: person.creditedTaler })}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="stv-note">{closeNotice}</p>
              </>
            ) : null}

            {step === 1 ? (
              <>
                <div className="stv-tiles">
                  <div className="stv-tile">
                    <span className="stv-tile__label">{s("Punkte")}</span>
                    <span className="stv-tile__value">{previous.totalPoints}</span>
                  </div>
                  <div className="stv-tile">
                    <span className="stv-tile__label">{s("Ausgaben")}</span>
                    <span className="stv-tile__value">{formatEuro(previous.totalSpentCents)}</span>
                  </div>
                  <div className="stv-tile">
                    <span className="stv-tile__label">{s("Gespart")}</span>
                    <span className="stv-tile__value stv-tile__value--brass">
                      {formatEuro(previous.savedCents)}
                    </span>
                  </div>
                </div>
                <div
                  className="stv-progress"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(barWidth)}
                  aria-label={s("Gespart: {s} von {g}", { s: formatEuro(previous.savedCents), g: formatEuro(previous.goalCents) })}
                >
                  <span className="stv-progress__fill" style={{ width: `${barWidth}%` }} />
                </div>
                <p className="stv-line">
                  {s("Gespart: {s} von mindestens {g}.", { s: formatEuro(previous.savedCents), g: formatEuro(previous.goalCents) })}
                  {previous.hasEntries ? "" : s(" Noch keine Ausgabe eingetragen. Trage sie am Handy ein.")}
                </p>
              </>
            ) : null}

            {step === 2 ? (
              <>
                <p className="stv-bignum">
                  <span className="stv-bignum__value">{formatEuro(current.budgetCents)}</span>
                  <span className="stv-bignum__unit">{s("pro Woche")}</span>
                </p>
                <p className="stv-line">
                  {current.hasBudget
                    ? "Für die neue Woche gesetzt. Gespart ist, was am Ende übrig bleibt."
                    : TV_EMPTY.sonntagBudget}
                </p>
                <p className="stv-note">{s("Setze das Budget am Handy im Sonntagsritual.")}</p>
              </>
            ) : null}

            {step === 3 ? (
              <div className="stv-outlook">
                <div className="stv-block">
                  <h3 className="stv-block__title">{s("Geräte-Rotation")}</h3>
                  <ul className="stv-outlook__list" role="list">
                    {ausblick.rotation.entries.map((entry) => (
                      <li key={entry.dutyId} className="stv-outlook__row">
                        <span className="stv-outlook__name">{entry.dutyName}</span>
                        <span className="stv-outlook__meta">{entry.personName}</span>
                      </li>
                    ))}
                    <li className="stv-outlook__row">
                      <span className="stv-outlook__name">{s("Frei")}</span>
                      <span className="stv-outlook__meta">{ausblick.rotation.free.personName}</span>
                    </li>
                  </ul>
                </div>
                <div className="stv-block">
                  <h3 className="stv-block__title">{s("Müll")}</h3>
                  {ausblick.waste.length > 0 ? (
                    <ul className="stv-outlook__list" role="list">
                      {ausblick.waste.slice(0, 4).map((termin) => (
                        <li key={termin.date} className="stv-waste">
                          <span className="stv-waste__day">
                            {weekdayShort(termin.date)} {shortDate(termin.date)}
                          </span>
                          <span className="stv-waste__kinds">
                            {termin.kinds.map((kind) => (
                              <span key={kind.kind} className="stv-waste__badge">
                                {kind.label}
                              </span>
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="stv-note">{s(TV_EMPTY.sonntagMuell)}</p>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </article>
      </div>

      {abschluss ? (
        <MomentOverlay
          moment={sundayMoment({
            weekKey: previous.weekKey,
            totalCreditedTaler: previous.totalCreditedTaler,
            budgetCents: current.budgetCents || previous.budgetCents,
            bonusTaler: previous.bonusTaler,
          })}
          onClose={() => setAbschluss(false)}
          variant="tv"
        />
      ) : null}

      {!screenOn ? (
        <div className="stv-off" role="status">
          <p className="stv-off__text">{s("Bildschirm aus")}</p>
        </div>
      ) : null}
    </TvKeyart>
  );
}
