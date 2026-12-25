"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useTvPageReport } from "@/components/tv/useTvPageReport";
import { SONNTAG_STEPS, type SonntagAusblick } from "@/lib/deintag/sonntag";
import { weekdayShort } from "@/lib/muell/karte";
import type { TalerWeekView } from "@/lib/taler/store";
import { formatEuro } from "@/lib/taler/woche";
import { TV_EMPTY } from "@/lib/tv/welleF";
import TvFace from "@/components/tv/TvFace";
import { Fortschritt, Icon, Karte, PrimaerKnopf, SekundaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
import TvClock from "@/components/tv/TvClock";
import { BrandLockup } from "@/components/brand";
import MomentOverlay from "@/components/moments/MomentOverlay";
import { sundayMoment } from "@/lib/moments/moments";
import "./sonntag-tv.css";

function weekNumber(weekKey: string): string {
  return weekKey.split("-W")[1] ?? weekKey;
}

function shortDate(dayKey: string): string {
  return `${dayKey.slice(8, 10)}.${dayKey.slice(5, 7)}.`;
}

/**
 * Sonntagsritual am TV: vier Bereiche, einer pro Bildschirm, getrennt per
 * Wischen (oder Pfeiltasten / Zurück-Weiter). Weiches Einblenden, Messing-
 * Fortschritt, kein Scrollen, kein Neon.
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
  const [step, setStep] = useState(() =>
    Math.max(0, Math.min(SONNTAG_STEPS.length - 1, startStep)),
  );
  const [abschluss, setAbschluss] = useState(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const previous = taler.previous;
  const current = taler.current;
  const closeNotice =
    taler.creditedNow.total > 0
      ? `${taler.creditedNow.total} Taler gerade gutgeschrieben. Jede Woche zählt nur einmal.`
      : "Wochenbonus ist gebucht. Jede Woche zählt nur einmal.";

  const titleByStep = [
    `Woche abschließen · KW ${weekNumber(previous.weekKey)}`,
    `Wochenrückblick · KW ${weekNumber(previous.weekKey)}`,
    "Essensbudget für die neue Woche",
    `Ausblick · KW ${ausblick.weekNumber}`,
  ];
  const hintByStep = [
    `${previous.totalCreditedTaler} Taler gutgeschrieben`,
    `${previous.totalPoints} Punkte · ${formatEuro(previous.totalSpentCents)} ausgegeben · ${formatEuro(previous.savedCents)} gespart`,
    current.hasBudget
      ? `${formatEuro(current.budgetCents)} pro Woche gesetzt`
      : "Noch kein Budget gesetzt",
    "Geräte-Rotation und Müll der neuen Woche",
  ];

  const { screenOn } = useTvPageReport("tvsonntag", titleByStep[step], hintByStep[step]);

  const go = useCallback((next: number) => {
    setStep(Math.max(0, Math.min(SONNTAG_STEPS.length - 1, next)));
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") setStep((value) => Math.min(SONNTAG_STEPS.length - 1, value + 1));
      else if (event.key === "ArrowLeft") setStep((value) => Math.max(0, value - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onPointerDown = (event: React.PointerEvent) => {
    swipe.current = { x: event.clientX, y: event.clientY };
  };
  const onPointerUp = (event: React.PointerEvent) => {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
    setStep((value) =>
      Math.max(0, Math.min(SONNTAG_STEPS.length - 1, value + (dx < 0 ? 1 : -1))),
    );
  };

  const barWidth = Math.max(0, Math.min(100, previous.goalPercent));

  return (
    <main
      className="stv tvframe"
      aria-label="Sonntagsritual am TV"
      data-step={step}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        swipe.current = null;
      }}
    >
      <TvFace topic="sonntag" />
      <header className="stv__top tvframe__head">
        <span className="stv__brand"><BrandLockup markSize={30} /></span>
        <span className="stv__label">Sonntagsritual</span>
        <ol className="stv__dots" aria-label="Fortschritt">
          {SONNTAG_STEPS.map((entry, index) => (
            <li
              key={entry.id}
              className={
                index < step ? "stv__dot is-done" : index === step ? "stv__dot is-active" : "stv__dot"
              }
            >
              <span className="stv__dotbar" aria-hidden />
              <span className="stv__dotlabel">{entry.label}</span>
            </li>
          ))}
        </ol>
        <TvClock />
      </header>

      <div className="stv__scene" key={step}>
        {step === 0 ? (
          <Karte as="section" className="stv__panel" aria-labelledby="stv-a-title">
            <p className="stv__kicker">
              Woche abschließen · KW {weekNumber(previous.weekKey)} · {shortDate(previous.from)}–
              {shortDate(previous.to)}
            </p>
            <h1 className="stv__title" id="stv-a-title">
              Woche abgeschlossen
            </h1>
            <div className="stv__bignum">
              <Zahlenanzeige value={previous.totalCreditedTaler} size="tv" className="stv__number" />
              <span className="stv__unit">Taler gutgeschrieben</span>
            </div>
            <p className="stv__line">
              {previous.bonusTaler > 0
                ? `Dazu ${previous.bonusTaler} Taler gemeinsamer Bonus.`
                : "Kein gemeinsamer Bonus – nicht alle drei hatten ihren Anteil."}
            </p>
            {previous.people.length === 0 ? (
              <p className="stv__note">Noch keine Personen eingetragen. Lege sie am Handy unter Verwalten an.</p>
            ) : null}
            <ul className="stv__people">
              {previous.people.map((person) => (
                <li key={person.personId} className="stv__person">
                  <span className="stv__personname">{person.name}</span>
                  <span className="stv__personmeta">
                    {person.points} {person.points === 1 ? "Punkt" : "Punkte"} ·{" "}
                    {person.creditedTaler} Taler
                  </span>
                </li>
              ))}
            </ul>
            <p className="stv__note">{closeNotice}</p>
          </Karte>
        ) : null}

        {step === 1 ? (
          <Karte as="section" className="stv__panel" aria-labelledby="stv-b-title">
            <p className="stv__kicker">
              Wochenrückblick · KW {weekNumber(previous.weekKey)} · {shortDate(previous.from)}–
              {shortDate(previous.to)}
            </p>
            <h1 className="stv__title" id="stv-b-title">
              Punkte, Ausgaben, Gespartes
            </h1>
            <div className="stv__tiles">
              <div className="stv__tile">
                <span className="stv__tilelabel">Punkte</span>
                <div className="stv__tilevalue">
                  <Zahlenanzeige value={previous.totalPoints} size="section" className="stv__tileval" />
                </div>
              </div>
              <div className="stv__tile">
                <span className="stv__tilelabel">Ausgaben</span>
                <span className="stv__tilevalue">{formatEuro(previous.totalSpentCents)}</span>
              </div>
              <div className="stv__tile">
                <span className="stv__tilelabel">Gespart</span>
                <span className="stv__tilevalue stv__tilevalue--brass">
                  {formatEuro(previous.savedCents)}
                </span>
              </div>
            </div>
            <Fortschritt
              value={barWidth}
              max={100}
              label={`Gespart: ${formatEuro(previous.savedCents)} von ${formatEuro(previous.goalCents)}`}
              showValue={false}
              tone={barWidth >= 100 ? "success" : "brass"}
              className="stv__progress"
            />
            <p className="stv__line">
              Gespart: {formatEuro(previous.savedCents)} von mindestens {formatEuro(previous.goalCents)}.
              {previous.hasEntries
                ? ""
                : " Noch keine Ausgabe eingetragen. Trage sie am Handy ein."}
            </p>
          </Karte>
        ) : null}

        {step === 2 ? (
          <Karte as="section" className="stv__panel" aria-labelledby="stv-c-title">
            <p className="stv__kicker">Essensbudget · neue Woche ab Montag</p>
            <h1 className="stv__title" id="stv-c-title">
              Essensbudget
            </h1>
            <p className="stv__bignum">
              <span className="stv__number">{formatEuro(current.budgetCents)}</span>
              <span className="stv__unit">pro Woche</span>
            </p>
            <p className="stv__line">
              {current.hasBudget
                ? "Für die neue Woche gesetzt. Gespart ist, was am Ende übrig bleibt."
                : TV_EMPTY.sonntagBudget}
            </p>
            <p className="stv__note">Setze das Budget am Handy im Sonntagsritual.</p>
          </Karte>
        ) : null}

        {step === 3 ? (
          <Karte as="section" className="stv__panel" aria-labelledby="stv-d-title">
            <p className="stv__kicker">
              Ausblick · KW {ausblick.weekNumber} · {shortDate(ausblick.from)}–{shortDate(ausblick.to)}
            </p>
            <h1 className="stv__title" id="stv-d-title">
              Die neue Woche
            </h1>
            <div className="stv__outlook">
              <div className="stv__block">
                <h2 className="stv__blocktitle">Geräte-Rotation</h2>
                <ul className="stv__people">
                  {ausblick.rotation.entries.map((entry) => (
                    <li key={entry.dutyId} className="stv__person">
                      <span className="stv__personname">{entry.dutyName}</span>
                      <span className="stv__personmeta">{entry.personName}</span>
                    </li>
                  ))}
                  <li className="stv__person">
                    <span className="stv__personname">Frei</span>
                    <span className="stv__personmeta">{ausblick.rotation.free.personName}</span>
                  </li>
                </ul>
              </div>
              <div className="stv__block">
                <h2 className="stv__blocktitle">Müll</h2>
                {ausblick.waste.length > 0 ? (
                  <ul className="stv__waste">
                    {ausblick.waste.slice(0, 4).map((termin) => (
                      <li key={termin.date} className="stv__wasterow">
                        <span className="stv__wasteday">
                          {weekdayShort(termin.date)} {shortDate(termin.date)}
                        </span>
                        <span className="stv__wastekinds">
                          {termin.kinds.map((kind) => (
                            <span
                              key={kind.kind}
                              className={`stv__wastebadge waste-tone--${kind.tone}`}
                            >
                              {kind.label}
                            </span>
                          ))}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="stv__note">{TV_EMPTY.sonntagMuell}</p>
                )}
              </div>
            </div>
          </Karte>
        ) : null}
      </div>

      <nav className="stv__nav" aria-label="Schritte im Sonntagsritual">
        <SekundaerKnopf
          className="stv__btn"
          onClick={() => go(step - 1)}
          disabled={step === 0}
        >
          <Icon name="chevron-left" size={28} /> Zurück
        </SekundaerKnopf>
        <span className="stv__counter">
          Schritt {step + 1} von {SONNTAG_STEPS.length} · {SONNTAG_STEPS[step].label}
        </span>
        <PrimaerKnopf
          className="stv__btn stv__btn--main"
          onClick={() => {
            if (step === SONNTAG_STEPS.length - 1) setAbschluss(true);
            else go(step + 1);
          }}
        >
          {step === SONNTAG_STEPS.length - 1 ? (
            <>
              Abschluss <Icon name="check" size={28} />
            </>
          ) : (
            <>
              Weiter <Icon name="chevron-right" size={28} />
            </>
          )}
        </PrimaerKnopf>
      </nav>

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
        <div className="stv__off" role="status">
          <p className="stv__offtext">Bildschirm aus</p>
        </div>
      ) : null}
    </main>
  );
}
