import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { navFor } from "@/lib/shell/nav";
import WasteConfirm from "@/components/waste/WasteConfirm";
import WasteExceptionForm from "@/components/waste/WasteExceptionForm";
import WasteReminderCard from "@/components/waste/WasteReminderCard";
import { requirePerson } from "@/lib/auth";
import { canSeeTasks } from "@/lib/access";
import {
  addDays,
  diffDays,
  formatDate,
  formatLongDate,
  todayKey,
  weekdayShort,
} from "@/lib/date";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import {
  buildWasteView,
  pickupWhen,
  staleWastePickups,
  wastePickupsBetween,
  wasteType,
  type WasteEntry,
  type WastePickup,
} from "@/lib/haushalt/waste";
import { wasteReminderItems } from "@/lib/haushalt/wasteReminder";
import { deleteWasteExceptionAction } from "@/lib/haushalt/wasteActions";
import {
  ensureWasteTerms,
  readWasteFetchedOn,
  wasteSourceAddress,
  wasteSyncMessage,
} from "@/lib/haushalt/wasteSync";
import { WASTE_SOURCE_LABEL } from "@/lib/haushalt/wasteSource";

export const dynamic = "force-dynamic";

export const metadata = { title: "Müllplan · HausBoard" };

function soonClass(pickup: WastePickup): string {
  return pickup.daysUntil <= 1 ? " is-soon" : "";
}

/** Eine Müllart: nächster Termin mit Wochentag, danach die folgenden. */
function WasteRow({ entry }: { entry: WasteEntry }) {
  const following = entry.upcoming.slice(1, 4);
  return (
    <li className={`waste-plan__row waste-tone--${entry.tone}`}>
      <div className="waste-plan__head">
        <span className="waste-badge">{entry.short}</span>
        <h3 className="waste-plan__label">{entry.label}</h3>
      </div>
      {entry.next ? (
        <>
          <p className={`waste-plan__next${soonClass(entry.next)}`}>
            {formatLongDate(entry.next.date)}
            <span className="waste-plan__when">
              {entry.next.daysUntil === 0
                ? "heute"
                : entry.next.daysUntil === 1
                  ? "morgen"
                  : `in ${entry.next.daysUntil} Tagen`}
            </span>
          </p>
          {following.length > 0 ? (
            <p className="waste-plan__more">
              danach:{" "}
              {following
                .map((pickup) => `${weekdayShort(pickup.date)} ${formatDate(pickup.date)}`)
                .join(" · ")}
            </p>
          ) : null}
        </>
      ) : (
        <p className="panel__meta">Kein Termin in den nächsten Wochen.</p>
      )}
    </li>
  );
}

export default async function WastePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; fehler?: string; neu?: string }>;
}) {
  const viewer = await requirePerson();
  const params = await searchParams;
  const dayKey = todayKey();
  const sync = await ensureWasteTerms({ force: params.neu === "1", today: dayKey });
  const [schedules, exceptions, snapshot] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
    loadSnapshot(dayKey),
  ]);
  const [fetchedOn, confirmations] = await Promise.all([
    readWasteFetchedOn(),
    listWasteConfirmations(addDays(dayKey, -120), addDays(dayKey, 8)),
  ]);
  const view = buildWasteView(schedules, dayKey, confirmations, exceptions);
  const canWrite = canSeeTasks(viewer);

  const people = snapshot.people
    .filter((person) => person.active && person.rotationOrder !== null)
    .sort((a, b) => (a.rotationOrder ?? 0) - (b.rotationOrder ?? 0))
    .map((person) => ({ id: person.id, name: person.name }));

  const upcomingAll = wastePickupsBetween(
    schedules,
    dayKey,
    addDays(dayKey, 56),
    dayKey,
    confirmations,
    exceptions,
  );
  const days = [...new Set(upcomingAll.map((pickup) => pickup.date))]
    .slice(0, 10)
    .map((date) => ({
      date,
      daysUntil: diffDays(dayKey, date),
      pickups: upcomingAll.filter((pickup) => pickup.date === date),
    }));

  const reminderItems = wasteReminderItems(
    wastePickupsBetween(
      schedules,
      addDays(dayKey, 1),
      addDays(dayKey, 7),
      dayKey,
      confirmations,
      exceptions,
    ),
    dayKey,
    snapshot.people,
    snapshot.pauses,
  );

  const recent = staleWastePickups(confirmations, dayKey);
  const visibleExceptions = exceptions.filter(
    (exception) => exception.date >= addDays(dayKey, -14),
  );
  const address = sync.address ?? wasteSourceAddress();
  const termCount = schedules.reduce(
    (sum, schedule) =>
      sum + (schedule.source === "API" ? (schedule.terms ?? []).filter((t) => t.active).length : 0),
    0,
  );
  const movedFrom = view.nextPickups.find((pickup) => pickup.movedFrom !== null)?.movedFrom ?? null;
  const allPutOut =
    view.nextPickups.length > 0 && view.nextPickups.every((pickup) => pickup.confirmation?.putOutAt);
  const allBroughtIn =
    view.nextPickups.length > 0 &&
    view.nextPickups.every((pickup) => pickup.confirmation?.broughtInAt);
  const nextHeading = allBroughtIn
    ? (view.nextPickups[0]?.daysUntil ?? 1) <= 0
      ? "Heute erledigt"
      : "Erledigt"
    : allPutOut
      ? (view.nextPickups[0]?.daysUntil ?? 1) <= 0
        ? "Heute rausgestellt"
        : "Für morgen rausgestellt"
      : view.nextDate
        ? pickupWhen(view.nextDate, dayKey)
        : "Nächster Termin";
  const syncMessage = wasteSyncMessage(sync);

  return (
    <DetailPage
      title="Müll"
      context={
        <p className="stage__day">
          {view.nextDate ? `Nächster Termin: ${formatDate(view.nextDate)}` : "Müllplan"}
        </p>
      }
      nav={navFor(viewer.role)}
      activeHref="/muell"
      back={{ href: "/" }}
      action={<Link href="/muell#muell-einstellen">Termin eintragen</Link>}
    >
      <section className="hero">
        <p className="eyebrow">Müllplan</p>
        <h1 className="hero__title">Was muss wann raus?</h1>
        <p className="hero__meta">
          {view.configuredCount > 0
            ? `${address} · ${termCount} Termine vom ${WASTE_SOURCE_LABEL}`
            : "Noch keine Termine geladen."}
        </p>
      </section>

      {params.fehler ? (
        <p className="notice" role="status">
          {params.fehler.slice(0, 160)}
        </p>
      ) : null}
      {params.ok ? (
        <p className="notice" role="status">
          {params.ok === "rausgestellt"
            ? "Rausgestellt bestätigt."
            : params.ok === "reingeholt"
              ? "Wieder reingeholt bestätigt."
              : params.ok === "ausnahme"
                ? "Ausnahme gespeichert."
                : params.ok === "ausnahme-weg"
                  ? "Ausnahme aufgehoben."
                  : params.ok === "zurueck-reingeholt"
                    ? "„Wieder reingeholt“ zurückgenommen."
                    : params.ok === "zurueck-rausgestellt"
                      ? "„Rausgestellt“ zurückgenommen."
                      : params.ok === "zurueck-nichts"
                        ? "Es war keine Bestätigung mehr da."
                        : "Gespeichert."}
        </p>
      ) : null}

      {view.configuredCount === 0 ? (
        <p className="notice" role="status">
          {syncMessage ??
            "Der Abfuhrplan ist noch nicht geladen. Die Seite holt ihn beim nächsten Aufruf."}
          <Link className="waste-retry" href="/muell?neu=1">
            Nochmal versuchen
          </Link>
        </p>
      ) : syncMessage ? (
        <p className="notice" role="status">
          {syncMessage}
        </p>
      ) : null}

      {reminderItems.length > 0 ? (
        <WasteReminderCard
          items={reminderItems}
          people={people}
          mode="phone"
          viewerId={viewer.personId}
          viewerName={viewer.name}
        />
      ) : null}

      {view.nextPickups.length > 0 && view.nextDate ? (
        <section
          className={`panel waste-next waste-tone--${view.nextPickups[0].tone}${
            view.nextPickups[0].daysUntil <= 1 ? " is-soon" : ""
          }`}
        >
          <div>
            <p className="eyebrow">Nächster Termin</p>
            <div className="waste-next__title">
              {view.nextPickups.map((pickup) => (
                <span key={pickup.kind} className="waste-badge">
                  {pickup.label}
                </span>
              ))}
              <h2>{nextHeading}</h2>
            </div>
            <p className="waste-next__date">
              {formatLongDate(view.nextDate)}
              {movedFrom ? ` · verschoben vom ${formatDate(movedFrom)}` : ""}
            </p>
            <div className="waste-next__confirms">
              {view.nextPickups.map((pickup) => (
                <WasteConfirm
                  key={pickup.kind}
                  pickup={pickup}
                  showKind={view.nextPickups.length > 1}
                  readOnly={!canWrite}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <section className="panel">
        <div className="review__head">
          <h2 className="panel__title">Müllarten</h2>
          <span className="review__label">nächster Termin</span>
        </div>
        <ul className="waste-plan">
          {view.entries
            .filter((entry) => entry.schedule)
            .map((entry) => (
              <WasteRow key={entry.kind} entry={entry} />
            ))}
        </ul>
      </section>

      {days.length > 0 ? (
        <section className="panel">
          <div className="review__head">
            <h2 className="panel__title">Nächste Termine</h2>
            <span className="review__label">die nächsten Wochen</span>
          </div>
          <ol className="waste-days">
            {days.map((day) => (
              <li key={day.date} className={day.daysUntil <= 1 ? "waste-day is-soon" : "waste-day"}>
                <div className="waste-day__when">
                  <span className="waste-day__weekday">{weekdayShort(day.date)}</span>
                  <span className="waste-day__date">{formatDate(day.date)}</span>
                  {day.daysUntil <= 1 ? (
                    <span className="waste-day__soon">
                      {day.daysUntil === 0 ? "heute" : "morgen"}
                    </span>
                  ) : null}
                </div>
                <p className="waste-day__kinds">
                  {day.pickups.map((pickup) => pickup.label).join(" + ")}
                </p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {recent.length > 0 ? (
        <section className="panel waste-recent">
          <div className="review__head">
            <h2 className="panel__title">Noch nicht reingeholt</h2>
            <span className="review__label">letzte 7 Tage</span>
          </div>
          <ul className="waste-recent__list">
            {recent.map((pickup) => {
              const daysOut = Math.abs(diffDays(dayKey, pickup.date));
              return (
                <li key={`${pickup.kind}-${pickup.date}`} className={`waste-tone--${pickup.tone}`}>
                  <span className="waste-badge">{pickup.label}</span>
                  <span className="waste-recent__date">
                    {formatDate(pickup.date)}
                    {daysOut > 1 ? ` · seit ${daysOut} Tagen draußen` : ""}
                  </span>
                  <WasteConfirm pickup={pickup} readOnly={!canWrite} />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      {canWrite ? (
      <details className="waste-more" id="muell-einstellen">
        <summary>Termin verschoben oder ausgefallen?</summary>
        {visibleExceptions.length > 0 ? (
          <ul className="waste-exception__list">
            {visibleExceptions.map((exception) => (
              <li key={`${exception.kind}-${exception.date}`}>
                <span className="waste-badge">
                  {wasteType(exception.kind)?.short ?? exception.kind}
                </span>
                <span className="waste-exception__dates">
                  {formatDate(exception.date)}
                  {exception.movedTo ? ` → ${formatDate(exception.movedTo)}` : " · fällt aus"}
                </span>
                <form action={deleteWasteExceptionAction}>
                  <input type="hidden" name="kind" value={exception.kind} />
                  <input type="hidden" name="date" value={exception.date} />
                  <button type="submit" className="waste-remove">
                    Aufheben
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : null}
        <WasteExceptionForm schedules={schedules} />
      </details>
      ) : null}

      <p className="waste-source">
        {fetchedOn ? `Geladen am ${formatDate(fetchedOn)} · ` : null}
        {WASTE_SOURCE_LABEL}
        <Link className="waste-retry" href="/muell?neu=1">
          Neu laden
        </Link>
      </p>
    </DetailPage>
  );
}
