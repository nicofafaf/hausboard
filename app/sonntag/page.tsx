import { Erfolg, Fehler, Fortschritt, Icon, Karte, Leer, PrimaerKnopf, SekundaerKnopf, Zahlenanzeige } from "@/components/ui/hb";
import type { Metadata } from "next";
import Link from "next/link";
import { isAdmin } from "@/lib/access";
import { requireHouseholdPage } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import SonntagAbschlussForm from "@/components/deintag/SonntagAbschlussForm";
import SonntagBudgetForm from "@/components/deintag/SonntagBudgetForm";
import {
  SONNTAG_STEPS,
  buildSonntagAusblick,
  parseSonntagStep,
  sonntagRitualDay,
  type SonntagAusblick,
} from "@/lib/deintag/sonntag";
import { MUELL_ARTEN, shortDate, weekdayShort } from "@/lib/muell/karte";
import { loadMuellAdminData } from "@/lib/muell/store";
import { loadTalerWeek, type TalerWeekView } from "@/lib/taler/store";
import { formatEuro } from "@/lib/taler/woche";
import { payoutMoment, sundayMoment } from "@/lib/moments/moments";
import { effectiveSound } from "@/lib/sound/tones";
import SonntagOverlay from "@/components/moments/SonntagOverlay";
import "./sonntag.css";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Sonntagsritual · HausBoard" };

function weekNumber(weekKey: string): string {
  return weekKey.split("-W")[1] ?? weekKey;
}

function StepNav({
  nextHref,
  nextLabel,
  prevHref,
  prevLabel,
}: {
  nextHref?: string;
  nextLabel?: string;
  prevHref?: string;
  prevLabel?: string;
}) {
  return (
    <nav className="snt__nav" aria-label="Schritte">
      {prevHref && prevLabel ? (
        <SekundaerKnopf href={prevHref}>
          <Icon name="chevron-left" size={18} /> {prevLabel}
        </SekundaerKnopf>
      ) : (
        <SekundaerKnopf href="/">
          <Icon name="home" size={18} /> Start
        </SekundaerKnopf>
      )}
      {nextHref && nextLabel ? (
        <PrimaerKnopf href={nextHref}>
          {nextLabel} <Icon name="chevron-right" size={18} />
        </PrimaerKnopf>
      ) : null}
    </nav>
  );
}

/**
 * Sonntagsritual am Handy: vier Schritte, einer pro Bildschirm.
 * (a) Woche abschließen und Taler gutschreiben, (b) Wochenrückblick,
 * (c) Essensbudget für die neue Woche, (d) Ausblick auf Rotation und Müll.
 * Jederzeit aufrufbar, nicht nur am Sonntag.
 */
export default async function SonntagPage({
  searchParams,
}: {
  searchParams: Promise<{
    schritt?: string;
    gebucht?: string;
    budget?: string;
    fehler?: string;
  }>;
}) {
  const params = await searchParams;
  const viewer = await requireHouseholdPage();
  const dayKey = todayKey();
  const step = parseSonntagStep(params.schritt);
  // Am Sonntag wird die laufende Woche abgeschlossen, sonst die Vorwoche.
  const ritualDay = sonntagRitualDay(dayKey);
  const [taler, muellData] = await Promise.all([
    loadTalerWeek(ritualDay),
    loadMuellAdminData(dayKey),
  ]);
  const ausblick = buildSonntagAusblick({
    dayKey,
    appointments: muellData.appointments,
    cycles: muellData.cycles,
  });
  const canEdit = isAdmin(viewer);

  const previous = taler.previous;
  const closeNotice =
    params.gebucht === undefined
      ? null
      : params.gebucht === "0"
        ? "Woche abgeschlossen – nichts doppelt gebucht."
        : `${params.gebucht} Taler gutgeschrieben – jede Woche zählt nur einmal.`;
  const budgetNotice = params.budget === "1" ? "Budget für die neue Woche gespeichert." : null;
  const error = params.fehler ? params.fehler.slice(0, 160) : null;
  const sound = effectiveSound(viewer.soundOn, viewer.role);
  const payout =
    params.gebucht !== undefined
      ? payoutMoment({
          weekKey: previous.weekKey,
          totalCreditedTaler: previous.totalCreditedTaler,
          totalPoints: previous.totalPoints,
          bonusTaler: previous.bonusTaler,
          bonusSentence: previous.bonusSentence,
          creditedNow: Number(params.gebucht) || 0,
        })
      : null;
  const sunday =
    step === 3 && params.budget === "1"
      ? sundayMoment({
          weekKey: previous.weekKey,
          totalCreditedTaler: previous.totalCreditedTaler,
          budgetCents: taler.current.budgetCents || previous.budgetCents,
          bonusTaler: previous.bonusTaler,
        })
      : null;

  return (
    <main className="snt" data-step={step}>
      <header className="snt__head">
        <Link className="snt__back hb-iconbtn" href="/" aria-label="Zur Startseite">
          <Icon name="chevron-left" size={22} />
        </Link>
        <div className="snt__headtext">
          <p className="snt__kicker">Sonntagsritual</p>
          <h1 className="snt__title"><Icon name="sun" size={24} /> Schritt {step + 1} von {SONNTAG_STEPS.length}</h1>
        </div>
      </header>

      <ol className="snt__steps" aria-label="Fortschritt">
        {SONNTAG_STEPS.map((entry, index) => (
          <li
            key={entry.id}
            className={
              index < step ? "snt__step is-done" : index === step ? "snt__step is-active" : "snt__step"
            }
            aria-current={index === step ? "step" : undefined}
          >
            <span className="snt__stepbar" aria-hidden />
            <span className="snt__steplabel">{entry.label}</span>
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <StepAbschluss taler={taler} notice={closeNotice} />
      ) : null}
      {step === 1 ? (
        <StepRueckblick taler={taler} notice={closeNotice} />
      ) : null}
      {step === 2 ? (
        <StepBudget taler={taler} notice={budgetNotice} error={error} />
      ) : null}
      {step === 3 ? (
        <StepAusblick
          ausblick={ausblick}
          canEdit={canEdit}
          notice={budgetNotice}
        />
      ) : null}

      <footer className="snt__foot">
        <p className="snt__points">Gesamt {taler.balance} Taler</p>
        <p className="snt__rule">1 Punkt = 2 Taler · Taler nur aus Haushalt</p>
      </footer>
      {payout ? (
        <SonntagOverlay moment={payout} sound={sound} closeHref="/sonntag?schritt=1" />
      ) : null}
      {sunday ? (
        <SonntagOverlay moment={sunday} sound={sound} closeHref="/tag" />
      ) : null}
    </main>
  );
}

function StepAbschluss({
  taler,
  notice,
}: {
  taler: TalerWeekView;
  notice: string | null;
}) {
  const previous = taler.previous;
  return (
    <Karte as="section" className="snt__fade" aria-labelledby="snt-a-title">
      <p className="snt__week">
        KW {weekNumber(previous.weekKey)} · {shortDate(previous.from)}–{shortDate(previous.to)}
      </p>
      <h2 className="snt__heading" id="snt-a-title"><Icon name="coin" size={24} /> Woche abschließen</h2>
      <div className="snt__bignum">
        <Zahlenanzeige value={previous.totalCreditedTaler} size="section" className="snt__number" />
        <span className="snt__unit">Taler gutgeschrieben</span>
      </div>
      <p className="snt__meta">
        {previous.bonusTaler > 0
          ? `Dazu ${previous.bonusTaler} Taler gemeinsamer Bonus.`
          : "Kein gemeinsamer Bonus – nicht alle drei hatten ihren Anteil."}
      </p>
      <ul className="snt__people">
        {previous.people.map((person) => (
          <li key={person.personId} className="snt__person">
            <span className="snt__personname">{person.name}</span>
            <span className="snt__personmeta">
              {person.points} {person.points === 1 ? "Punkt" : "Punkte"} · {person.creditedTaler} Taler
            </span>
          </li>
        ))}
      </ul>
      {notice ? (
        <Erfolg title={notice} />
      ) : (
        <p className="snt__meta">Jede Woche und Person wird genau einmal gebucht.</p>
      )}
      <SonntagAbschlussForm />
      <StepNav nextHref="/sonntag?schritt=1" nextLabel="Zum Rückblick" />
    </Karte>
  );
}

function StepRueckblick({
  taler,
  notice,
}: {
  taler: TalerWeekView;
  notice: string | null;
}) {
  const review = taler.previous;
  const barWidth = Math.max(0, Math.min(100, review.goalPercent));
  return (
    <Karte as="section" className="snt__fade" aria-labelledby="snt-b-title">
      <p className="snt__week">
        Rückblick · KW {weekNumber(review.weekKey)} · {shortDate(review.from)}–{shortDate(review.to)}
      </p>
      <h2 className="snt__heading" id="snt-b-title"><Icon name="book" size={24} /> Wochenrückblick</h2>
      {notice ? (
        <p className="snt__notice" role="status">
          {notice}
        </p>
      ) : null}

      <div className="snt__tiles">
        <div className="snt__tile">
          <span className="snt__tilelabel">Punkte</span>
          <span className="snt__tilevalue">
            <Zahlenanzeige value={review.totalPoints} size="section" className="snt__tileval" />
          </span>
        </div>
        <div className="snt__tile">
          <span className="snt__tilelabel">Ausgaben</span>
          <span className="snt__tilevalue snt__tilevalue--money">
            {formatEuro(review.totalSpentCents)}
          </span>
        </div>
        <div className="snt__tile">
          <span className="snt__tilelabel">Gespart</span>
          <span className="snt__tilevalue snt__tilevalue--money">
            {formatEuro(review.savedCents)}
          </span>
        </div>
      </div>

      <Fortschritt
        value={barWidth}
        label={`Gespart: ${formatEuro(review.savedCents)} von ${formatEuro(review.goalCents)}`}
        tone={review.hasEntries ? "brass" : "muted"}
      />
      <p className="snt__meta">
        {review.hasEntries
          ? `Gespart: ${formatEuro(review.savedCents)} von mindestens ${formatEuro(review.goalCents)}.`
          : "Noch keine Ausgabe eingetragen. Trage die erste am Handy ein."}
        {review.hasBudget
          ? ` Wochenbudget ${formatEuro(review.budgetCents)}.`
          : " Kein Wochenbudget gesetzt."}
      </p>

      <ul className="snt__people">
        {review.people.map((person) => (
          <li key={person.personId} className="snt__person">
            <span className="snt__personname">{person.name}</span>
            <span className="snt__personmeta">
              {person.points} {person.points === 1 ? "Punkt" : "Punkte"} ·{" "}
              {formatEuro(person.spentCents)} ausgegeben
            </span>
          </li>
        ))}
      </ul>

      <StepNav
        prevHref="/sonntag?schritt=0"
        prevLabel="Abschluss"
        nextHref="/sonntag?schritt=2"
        nextLabel="Zum Budget"
      />
    </Karte>
  );
}

function StepBudget({
  taler,
  notice,
  error,
}: {
  taler: TalerWeekView;
  notice: string | null;
  error: string | null;
}) {
  const current = taler.current;
  return (
    <Karte as="section" className="snt__fade" aria-labelledby="snt-c-title">
      <p className="snt__week">Neue Woche · ab Montag</p>
      <h2 className="snt__heading" id="snt-c-title"><Icon name="budget" size={24} /> Essensbudget für die neue Woche</h2>
      <p className="snt__meta">
        {current.hasBudget
          ? `Aktuell gesetzt: ${formatEuro(current.budgetCents)} pro Woche.`
          : "Noch kein Wochenbudget gesetzt. Trage es unten ein, dann rechnet die Karte."}
      </p>
      {notice ? <Erfolg title={notice} /> : null}
      {error ? <Fehler title={error} /> : null}
      <SonntagBudgetForm
        defaultValue={
          current.hasBudget ? String(current.budgetCents / 100).replace(".", ",") : ""
        }
      />
      <StepNav
        prevHref="/sonntag?schritt=1"
        prevLabel="Rückblick"
        nextHref="/sonntag?schritt=3"
        nextLabel="Weiter"
      />
    </Karte>
  );
}

function StepAusblick({
  ausblick,
  canEdit,
  notice,
}: {
  ausblick: SonntagAusblick;
  canEdit: boolean;
  notice: string | null;
}) {
  return (
    <Karte as="section" className="snt__fade" aria-labelledby="snt-d-title">
      <p className="snt__week">
        Ausblick · KW {ausblick.weekNumber} · {shortDate(ausblick.from)}–{shortDate(ausblick.to)}
      </p>
      <h2 className="snt__heading" id="snt-d-title"><Icon name="calendar" size={24} /> Die neue Woche</h2>
      {notice ? (
        <p className="snt__notice" role="status">
          {notice}
        </p>
      ) : null}

      <h3 className="snt__subtitle">Geräte-Rotation</h3>
      <ul className="snt__people">
        {ausblick.rotation.entries.map((entry) => (
          <li key={entry.dutyId} className="snt__person">
            <span className="snt__personname">{entry.dutyName}</span>
            <span className="snt__personmeta">{entry.personName}</span>
          </li>
        ))}
        <li className="snt__person">
          <span className="snt__personname">Frei</span>
          <span className="snt__personmeta">{ausblick.rotation.free.personName}</span>
        </li>
      </ul>

      <h3 className="snt__subtitle">Müll</h3>
      {ausblick.waste.length > 0 ? (
        <ul className="snt__waste">
          {ausblick.waste.map((termin) => (
            <li key={termin.date} className="snt__wasterow">
              <span className="snt__wasteday">
                {weekdayShort(termin.date)} {termin.dateShort}
              </span>
              <span className="snt__wastekinds">
                {termin.kinds.map((kind) => (
                  <span
                    key={kind.kind}
                    className={`snt__wastebadge waste-tone--${kind.tone}`}
                  >
                    {MUELL_ARTEN.find((art) => art.kind === kind.kind)?.label ?? kind.label}
                  </span>
                ))}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <div className="snt__empty">
          <Leer
            title="Keine Termine für die neue Woche gepflegt."
            text={canEdit ? "Trag die Abfuhrtermine nach, dann erscheinen sie hier." : "Ein Admin kann die Termine nachtragen."}
            symbol="trash"
            action={canEdit ? <SekundaerKnopf href="/verwalten?tab=muell">Termine nachtragen</SekundaerKnopf> : undefined}
          />
        </div>
      )}

      <StepNav
        prevHref="/sonntag?schritt=2"
        prevLabel="Budget"
        nextHref="/tag"
        nextLabel="Fertig"
      />
    </Karte>
  );
}
