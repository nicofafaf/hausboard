import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { navFor } from "@/lib/shell/nav";
import WasteConfirm from "@/components/waste/WasteConfirm";
import WasteExceptionForm from "@/components/waste/WasteExceptionForm";
import WasteReminderCard from "@/components/waste/WasteReminderCard";
import { requirePerson } from "@/lib/auth";
import { canSeeTasks } from "@/lib/access";
import { residents } from "@/lib/haushalt/residents";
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
import { Icon, Erfolg, Fehler, Karte, Leer, PrimaerKnopf, SekundaerKnopf, Symbolknopf } from "@/components/ui/hb";
import "./muell.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Müllplan · HausBoard" };

function soonClass(pickup: WastePickup): string {
  return pickup.daysUntil <= 1 ? " is-soon" : "";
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

  const people = residents(snapshot.people)
    .filter((person) => person.rotationOrder !== null)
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
      icon="trash"
      context={
        <p className="stage__day">
          {view.nextDate ? `Nächster Termin: ${formatDate(view.nextDate)}` : "Müllplan"}
        </p>
      }
      nav={navFor(viewer.role)}
      activeHref="/muell"
      back={{ href: "/" }}
      action={<Link href="/muell#muell-einstellen">Termin eintragen</Link>}
      bg="/art/keyart/start/muell-handy-detail.jpg"
      bgPosition="64% center"
    >
      <section className="hero">
        <p className="eyebrow">Müllplan</p>
        <h1 className="hero__title"><Icon name="trash" size={28} /> Was muss wann raus?</h1>
        <p className="hero__meta">
          {view.configuredCount > 0
            ? `${address} · ${termCount} Termine vom ${WASTE_SOURCE_LABEL}`
            : "Noch keine Termine geladen."}
        </p>
      </section>

      {params.fehler ? <Fehler title="Das hat nicht geklappt." text={params.fehler.slice(0, 160)} /> : null}
      {params.ok ? (
        <Erfolg
          title={
            params.ok === "rausgestellt"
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
                          : "Gespeichert."
          }
        />
      ) : null}

      {view.configuredCount === 0 ? (
        syncMessage ? (
          <Fehler
            title="Der Abfuhrplan ist nicht erreichbar."
            text={syncMessage}
            action={
              <PrimaerKnopf href="/muell?neu=1">
                <Icon name="refresh" size={18} /> Erneut laden
              </PrimaerKnopf>
            }
          />
        ) : (
          <Leer
            title="Noch keine Mülltermine."
            text="Trag deinen Abfuhrplan ein. Danach zeigt HausBoard, was wann raus muss."
            symbol="trash"
            action={
              <PrimaerKnopf href="#muell-einstellen">
                <Icon name="calendar" size={18} /> Termine eintragen
              </PrimaerKnopf>
            }
          />
        )
      ) : syncMessage ? (
        <Erfolg title={syncMessage} />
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
          className={`hb-card waste-next waste-tone--${view.nextPickups[0].tone}${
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

      <Karte as="section">
        <div className="review__head">
          <h2 className="panel__title"><Icon name="trash" size={20} /> Müllarten</h2>
          <span className="review__label">nächster Termin</span>
        </div>
        <div className="waste-tiles">
          {view.entries
            .filter((entry) => entry.schedule)
            .slice(0, 3)
            .map((entry) => (
              <article
                key={entry.kind}
                className={`waste-tile waste-tone--${entry.tone}${
                  entry.next && entry.next.daysUntil <= 1 ? " is-soon" : ""
                }`}
              >
                <span className="waste-badge">{entry.short}</span>
                <h3 className="waste-tile__name">{entry.label}</h3>
                {entry.next ? (
                  <>
                    <p className="waste-tile__date">{formatDate(entry.next.date)}</p>
                    <p className="waste-tile__when">
                      {entry.next.daysUntil === 0
                        ? "heute"
                        : entry.next.daysUntil === 1
                          ? "morgen"
                          : `in ${entry.next.daysUntil} Tagen`}
                    </p>
                  </>
                ) : (
                  <p className="waste-tile__when">kein Termin</p>
                )}
              </article>
            ))}
        </div>
      </Karte>

      {view.configuredCount > 0 && days.length === 0 ? (
        <Karte as="section">
          <Leer
            title="Keine kommenden Mülltermine."
            text={
              canWrite
                ? "Für die nächsten Wochen ist nichts eingetragen. Prüfe den Abfuhrplan oder trag einen Termin nach."
                : "Für die nächsten Wochen ist nichts eingetragen. Ein Admin kann Termine nachtragen."
            }
            symbol="trash"
            action={
              canWrite ? (
                <PrimaerKnopf href="/muell#muell-einstellen">Termin nachtragen</PrimaerKnopf>
              ) : undefined
            }
          />
        </Karte>
      ) : null}

      {days.length > 0 ? (
        <Karte as="section">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="calendar" size={20} /> Nächste Termine</h2>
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
        </Karte>
      ) : null}

      {recent.length > 0 ? (
        <Karte as="section" className="waste-recent">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="clock" size={20} /> Noch nicht reingeholt</h2>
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
        </Karte>
      ) : null}

      {canWrite ? (
      <details className="hb-card waste-more" id="muell-einstellen">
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
                  <SekundaerKnopf type="submit" className="waste-remove">
                    <Icon name="close" size={18} /> Aufheben
                  </SekundaerKnopf>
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
        <Link className="hb-btn hb-btn--secondary waste-retry" href="/muell?neu=1">
          <Icon name="refresh" size={18} /> Neu laden
        </Link>
      </p>
    </DetailPage>
  );
}
