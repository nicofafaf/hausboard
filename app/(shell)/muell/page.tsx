import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import { AREA_NAV } from "@/lib/shell/nav";
import WasteConfirm from "@/components/waste/WasteConfirm";
import WasteExceptionForm from "@/components/waste/WasteExceptionForm";
import WasteForm from "@/components/waste/WasteForm";
import WasteMonth from "@/components/waste/WasteMonth";
import WasteReminderCard from "@/components/waste/WasteReminderCard";
import { requireFamily } from "@/lib/auth";
import {
  addDays,
  diffDays,
  formatDate,
  formatLongDate,
  monthKeyOf,
  todayKey,
} from "@/lib/date";
import {
  listWasteConfirmations,
  listWasteExceptions,
  listWasteSchedules,
  loadSnapshot,
} from "@/lib/repo";
import {
  buildWasteMonth,
  buildWasteView,
  isWasteKind,
  pickupWhen,
  rhythmLabel,
  staleWastePickups,
  wastePickupsBetween,
  wasteType,
  type WasteEntry,
} from "@/lib/haushalt/waste";
import { wasteReminderItems } from "@/lib/haushalt/wasteReminder";
import { deleteWasteExceptionAction, deleteWasteScheduleAction } from "@/lib/haushalt/wasteActions";

export const dynamic = "force-dynamic";

export const metadata = { title: "Müllplan · HausBoard" };

function WasteCard({ entry, dayKey }: { entry: WasteEntry; dayKey: string }) {
  return (
    <article className={`panel waste-card waste-tone--${entry.tone}`}>
      <div className="waste-card__head">
        <span className="waste-badge">{entry.short}</span>
        <h2 className="panel__title">{entry.label}</h2>
      </div>
      {entry.schedule ? (
        <>
          <p className="waste-card__rhythm">
            {entry.schedule.source === "API"
              ? `Echte Termine · ${(entry.schedule.terms ?? []).filter((term) => term.active).length} eingelesen`
              : `${rhythmLabel(entry.schedule.rhythm)} · ab ${formatDate(entry.schedule.startOn)}`}
          </p>
          {entry.next ? (
            <p className="waste-card__next">
              {entry.next.date === dayKey
                ? "Heute rausstellen"
                : `Nächster Termin: ${formatLongDate(entry.next.date)}`}
              <span>{entry.next.date === dayKey ? "" : ` · ${pickupWhen(entry.next.date, dayKey)}`}</span>
            </p>
          ) : (
            <p className="waste-card__next">Kein kommender Termin.</p>
          )}
          {entry.schedule.note ? <p className="panel__hint">{entry.schedule.note}</p> : null}
          <div className="waste-card__actions">
            <Link className="btn btn--quiet" href={`/muell?bearbeiten=${entry.kind}#muell-einstellen`}>
              Ändern
            </Link>
            <form action={deleteWasteScheduleAction}>
              <input type="hidden" name="kind" value={entry.kind} />
              <button type="submit" className="waste-remove">
                Entfernen
              </button>
            </form>
          </div>
        </>
      ) : (
        <>
          <p className="panel__meta">Noch kein Rhythmus eingetragen.</p>
          <Link className="waste-card__link" href={`/muell?bearbeiten=${entry.kind}#muell-einstellen`}>
            Termin eintragen
          </Link>
        </>
      )}
    </article>
  );
}

export default async function WastePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; fehler?: string; bearbeiten?: string }>;
}) {
  const viewer = await requireFamily();
  const params = await searchParams;
  const dayKey = todayKey();
  const [schedules, exceptions, snapshot] = await Promise.all([
    listWasteSchedules(),
    listWasteExceptions(),
    loadSnapshot(dayKey),
  ]);
  // Zusagen und Verlauf brauchen ein paar Wochen Rückblick.
  const confirmations = await listWasteConfirmations(addDays(dayKey, -120), addDays(dayKey, 8));
  const view = buildWasteView(schedules, dayKey, confirmations, exceptions);

  const people = snapshot.people
    .filter((person) => person.active && person.rotationOrder !== null)
    .sort((a, b) => (a.rotationOrder ?? 0) - (b.rotationOrder ?? 0))
    .map((person) => ({ id: person.id, name: person.name }));

  const upcomingAll = wastePickupsBetween(
    schedules,
    dayKey,
    addDays(dayKey, 120),
    dayKey,
    confirmations,
    exceptions,
  );
  const nextThree = [...new Set(upcomingAll.map((pickup) => pickup.date))]
    .slice(0, 3)
    .map((date) => ({
      date,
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

  const myClaim =
    upcomingAll.find((pickup) => pickup.confirmation?.claimedByPersonId === viewer.personId) ??
    null;
  const history = confirmations
    .filter((entry) => entry.date <= dayKey && (entry.putOutAt || entry.broughtInAt))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const movedFrom =
    view.nextPickups.find((pickup) => pickup.movedFrom !== null)?.movedFrom ?? null;
  const months = [monthKeyOf(dayKey), monthKeyOf(addDays(dayKey, 31))].map((key) =>
    buildWasteMonth(key, schedules, dayKey, confirmations, exceptions),
  );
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
  const recent = staleWastePickups(confirmations, dayKey);
  const visibleExceptions = exceptions.filter(
    (exception) => exception.date >= addDays(dayKey, -7),
  );
  const hiddenExceptions = exceptions.length - visibleExceptions.length;
  const initialKind = isWasteKind(params.bearbeiten) ? params.bearbeiten : undefined;
  const selected = initialKind
    ? schedules.find((schedule) => schedule.kind === initialKind) ?? null
    : null;

  return (
    <DetailPage
      title="Müll"
      context={
        <p className="stage__day">
          {view.nextDate ? `Nächster Termin: ${formatDate(view.nextDate)}` : "Kein Termin"}
        </p>
      }
      nav={AREA_NAV}
      activeHref="/bereich/muell"
      back={{ href: "/bereich/muell", label: "Müll" }}
    >
      <section className="hero">
        <p className="eyebrow">Müllplan</p>
        <h1 className="hero__title">Was muss wann raus?</h1>
        <p className="hero__meta">
          {view.configuredCount === 0
            ? "Einmal den Abholrhythmus eintragen – danach zeigt HausBoard den nächsten Termin."
            : `${view.configuredCount} von ${view.entries.length} Müllarten eingetragen`}
        </p>
      </section>

      {params.fehler ? (
        <p className="notice" role="status">
          {params.fehler.slice(0, 160)}
        </p>
      ) : null}
      {params.ok ? (
        <p className="notice" role="status">
          {params.ok === "geloescht"
            ? "Müllart entfernt."
            : params.ok === "rausgestellt"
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
                          : "Mülltermin gespeichert."}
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
        <section className={`panel waste-next waste-tone--${view.nextPickups[0].tone}`}>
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
                />
              ))}
            </div>
          </div>
          <p className="waste-next__hint">
            Abends an die Straße stellen, wenn die Tonne morgens geleert wird.
          </p>
        </section>
      ) : (
        <p className="notice">
          Noch kein kommender Mülltermin. Trage unten den ersten bekannten Abholtag ein.
        </p>
      )}

      {nextThree.length > 0 ? (
        <section className="panel waste-three">
          <div className="review__head">
            <h2 className="panel__title">Die nächsten drei</h2>
            <span className="review__label">ab heute</span>
          </div>
          <ol className="waste-three__list">
            {nextThree.map((group) => {
              const claim = group.pickups
                .map((pickup) => pickup.confirmation?.claimedByName)
                .find(Boolean);
              return (
                <li key={group.date} className="waste-three__item">
                  <p className="waste-three__when">{pickupWhen(group.date, dayKey)}</p>
                  <p className="waste-three__date">{formatLongDate(group.date)}</p>
                  <p className="waste-three__kinds">
                    {group.pickups.map((pickup) => pickup.label).join(" + ")}
                  </p>
                  <p className="waste-three__claim">
                    {claim ? `${claim} stellt raus.` : "Noch niemand eingetragen."}
                  </p>
                  <div className="waste-three__actions">
                    {group.pickups.map((pickup) => (
                      <WasteConfirm
                        key={`${pickup.kind}-${pickup.date}`}
                        pickup={pickup}
                        showKind
                      />
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ) : null}

      <section className="panel waste-mine">
        <div className="review__head">
          <h2 className="panel__title">Deine Zusage</h2>
          <span className="review__label">{viewer.name}</span>
        </div>
        {myClaim ? (
          <p className="waste-mine__line">
            Du stellst am <strong>{formatLongDate(myClaim.date)}</strong> die{" "}
            <strong>{myClaim.label}</strong> raus.
          </p>
        ) : (
          <p className="panel__meta">
            Noch keine Zusage. Oben bei „Morgen“ auf einen Namen tippen – oder es bleibt offen,
            das ist auch in Ordnung.
          </p>
        )}
      </section>

      {history.length > 0 ? (
        <section className="panel waste-history">
          <div className="review__head">
            <h2 className="panel__title">Verlauf</h2>
            <span className="review__label">letzte Termine</span>
          </div>
          <ul className="waste-history__list">
            {history.map((entry) => (
              <li key={`${entry.kind}-${entry.date}`}>
                <span className="waste-badge">{wasteType(entry.kind)?.short ?? entry.kind}</span>
                <span className="waste-history__date">{formatDate(entry.date)}</span>
                <span className="waste-history__who">
                  {entry.putOutByName ? `rausgestellt: ${entry.putOutByName}` : "ohne Eintrag"}
                  {entry.broughtInByName ? ` · reingeholt: ${entry.broughtInByName}` : ""}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="panel waste-exceptions">
        <div className="review__head">
          <h2 className="panel__title">Ausnahmen</h2>
          <span className="review__label">
            {exceptions.length === 0 ? "keine" : `${exceptions.length} gespeichert`}
          </span>
        </div>
        <p className="panel__meta">
          Verschobene oder ausgefallene Abholungen gelten nur für diesen einen Tag. Der Rhythmus
          bleibt, wie er eingetragen ist.
        </p>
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
        {hiddenExceptions > 0 ? (
          <p className="panel__hint">
            {hiddenExceptions === 1
              ? "Eine ältere Ausnahme liegt weiter zurück und wird hier nicht mehr angezeigt."
              : `${hiddenExceptions} ältere Ausnahmen liegen weiter zurück und werden hier nicht mehr angezeigt.`}
          </p>
        ) : null}
        {schedules.length > 0 ? (
          <WasteExceptionForm schedules={schedules} />
        ) : (
          <p className="panel__hint">
            Erst einen Rhythmus eintragen, dann lassen sich einzelne Termine verschieben.
          </p>
        )}
      </section>

      {view.upcoming.length > 0 ? (
        <section className="panel">
          <div className="review__head">
            <h2 className="panel__title">Nächste Termine</h2>
            <span className="review__label">{view.upcoming.length} Termine</span>
          </div>
          <ul className="waste-timeline">
            {view.upcoming.map((pickup) => (
              <li key={`${pickup.kind}-${pickup.date}`} className={`waste-tone--${pickup.tone}`}>
                <time dateTime={pickup.date}>
                  {pickup.date.slice(8, 10)}.{pickup.date.slice(5, 7)}.
                </time>
                <span className="waste-badge">{pickup.short ?? pickup.label}</span>
                <span className="waste-timeline__label">{pickup.label}</span>
                <span className="waste-timeline__when">
                  {pickup.movedFrom
                    ? `verschoben vom ${formatDate(pickup.movedFrom)}`
                    : pickupWhen(pickup.date, dayKey)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="panel">
        <div className="review__head">
          <h2 className="panel__title">Im Kalender</h2>
          <span className="review__label">dieser und nächster Monat</span>
        </div>
        <p className="panel__meta">
          Alle Abholungen auf einen Blick – praktisch, wenn Urlaub oder Feiertage dazwischenkommen.
        </p>
        <div className="waste-months">
          {months.map((month) => (
            <WasteMonth key={month.monthKey} month={month} />
          ))}
        </div>
      </section>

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
                  <WasteConfirm pickup={pickup} />
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className="waste-grid" aria-label="Müllarten">
        {view.entries.map((entry) => (
          <WasteCard key={entry.kind} entry={entry} dayKey={dayKey} />
        ))}
      </section>

      <section className="panel" id="muell-einstellen">
        <h2 className="panel__title">
          {selected
            ? `${wasteType(selected.kind)?.label ?? "Termin"} ändern`
            : "Termin eintragen"}
        </h2>
        <p className="panel__meta">
          Wähle Müllart, Rhythmus und den nächsten bekannten Abholtag. Wenn sich der Rhythmus
          dauerhaft ändert, trage den neuen Abholtag ein. Einzelne Verschiebungen oder
          Ausfälle trägst du oben unter „Ausnahmen“ ein.
        </p>
        <WasteForm
          key={`${initialKind ?? "new"}-${selected?.startOn ?? ""}-${selected?.rhythm ?? ""}`}
          schedules={schedules}
          initialKind={initialKind}
        />
        <p className="panel__hint">
          Mülltermine sind Haushaltswissen, keine Aufgabe: keine Punkte, keine Rotation und
          keine Benachrichtigung nach 21 Uhr.
        </p>
      </section>
    </DetailPage>
  );
}
