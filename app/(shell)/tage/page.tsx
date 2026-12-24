import DetailPage from "@/components/shell/DetailPage";
import { requireHouseholdPage } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { AREA_NAV } from "@/lib/shell/nav";
import { listSpecialDays } from "@/lib/repo";
import { saveSpecialDayAction, deleteSpecialDayAction } from "@/lib/tage/actions";
import {
  MONTHS,
  ageLabel,
  headline,
  kindLabel,
  nextOccurrence,
  upcomingSpecialDays,
  withVisibleGift,
} from "@/lib/tage/days";
import "./tage.css";
import { Icon, Erfolg, Fehler, Karte, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";

export const dynamic = "force-dynamic";

export const metadata = { title: "Tage · HausBoard" };

/** Nächste fünf Tage. Kein Archiv, keine endlose Liste. */
export default async function DaysPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; fehler?: string }>;
}) {
  const viewer = await requireHouseholdPage();
  const params = await searchParams;
  const dayKey = todayKey();
  const records = (await listSpecialDays()).map((record) =>
    withVisibleGift(record, viewer),
  );
  const upcoming = upcomingSpecialDays(records, dayKey, 5);
  const month = Number(dayKey.slice(5, 7));

  return (
    <DetailPage
      title="Tage"
      icon="calendar"
      context={
        <p className="stage__day">
          {upcoming.length === 0
            ? "nichts eingetragen"
            : upcoming.length === 1
              ? "1 Tag"
              : `${upcoming.length} Tage`}
        </p>
      }
      nav={AREA_NAV}
      activeHref="/tage"
      back={{ href: "/", label: "Heute" }}
    >
      <section className="hero">
        <p className="eyebrow">Tage</p>
        <h1 className="hero__title"><Icon name="calendar" size={28} /> Was bald kommt</h1>
        <p className="hero__meta">
          Geburtstage, Jahrestage und Haus-Tage. Was vorbei ist, fällt weg.
        </p>
      </section>

      {params.ok ? <Erfolg title="Gespeichert." /> : null}
      {params.fehler ? <Fehler title="Datum oder Titel fehlt. Prüfe beide Angaben." /> : null}

      {upcoming.length === 0 ? (
        <Leer title="Noch kein Tag eingetragen." text="Trage unten einen Haus-Tag ein." symbol="calendar" />
      ) : (
        <ol className="tage-list">
          {upcoming.map((entry) => {
            const record = entry.record;
            const age = ageLabel(
              record,
              Number(nextOccurrence(record, dayKey).slice(0, 4)),
            );
            const canRemove =
              record.personId === null &&
              (viewer.role === "ADMIN" || record.createdByPersonId === viewer.personId);
            return (
              <li
                key={record.id}
                className={entry.days === 0 ? "tage-row tage-row--today" : "tage-row"}
              >
                <span className="tage-row__date" aria-hidden>
                  <span className="tage-row__day">{record.day}</span>
                  <span className="tage-row__month">
                    {MONTHS[record.month - 1]?.slice(0, 3)}
                  </span>
                </span>
                <span className="tage-row__main">
                  <span className="tage-row__title">{headline(record)}</span>
                  <span className="tage-row__meta">
                    {kindLabel(record.kind)}
                    {age ? ` · ${age}` : ""}
                    {record.year ? ` · Jahrgang ${record.year}` : ""}
                  </span>
                  {record.gift ? (
                    <span className="tage-row__gift">Geschenkidee: {record.gift}</span>
                  ) : null}
                </span>
                <span className="tage-row__when">{entry.when}</span>
                {canRemove ? (
                  <form action={deleteSpecialDayAction} className="tage-row__remove">
                    <input type="hidden" name="id" value={record.id} />
                    <SekundaerKnopf type="submit">
                      <Icon name="trash" size={18} /> Entfernen
                    </SekundaerKnopf>
                  </form>
                ) : null}
              </li>
            );
          })}
        </ol>
      )}

      <details className="tage-add">
        <summary>Haus-Tag eintragen</summary>
        <form action={saveSpecialDayAction} className="tage-add__form">
          <label className="shop__field">
            <span>Titel</span>
            <input
              className="shop__input"
              type="text"
              name="title"
              maxLength={80}
              required
              placeholder="Einzug, erstes Jahr HausBoard …"
            />
          </label>
          <div className="tage-add__date">
            <label className="shop__field">
              <span>Tag</span>
              <input
                className="shop__input"
                type="number"
                name="day"
                min={1}
                max={31}
                required
              />
            </label>
            <label className="shop__field">
              <span>Monat</span>
              <select className="shop__input" name="month" defaultValue={month}>
                {MONTHS.map((label, index) => (
                  <option key={label} value={index + 1}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="shop__field">
              <span>Jahr (optional)</span>
              <input
                className="shop__input"
                type="number"
                name="year"
                min={1900}
                max={2100}
                placeholder="—"
              />
            </label>
          </div>
          <PrimaerKnopf type="submit">
            Tag speichern
          </PrimaerKnopf>
        </form>
      </details>
    </DetailPage>
  );
}
