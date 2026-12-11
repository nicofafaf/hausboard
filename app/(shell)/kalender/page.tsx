import DetailPage from "@/components/shell/DetailPage";
import CalendarAddress from "@/components/settings/CalendarAddress";
import { requirePerson } from "@/lib/auth";
import { canSeeTasks } from "@/lib/access";
import { getSetting } from "@/lib/repo";
import { navFor } from "@/lib/shell/nav";
import { CALENDAR_TOKEN_KEY } from "@/lib/kalender/config";
import { PARTY_EVENTS_KEY, parsePartyEvents } from "@/lib/kalender/partyEvents";
import {
  addPartyEventAction,
  createCalendarTokenAction,
  removePartyEventAction,
  revokeCalendarTokenAction,
} from "@/lib/kalender/actions";
import "./kalender.css";

export const dynamic = "force-dynamic";

export const metadata = { title: "Kalender · HausBoard" };

/** Ein Abo, ein geheimer Token. Mehr steht hier nicht. */
export default async function CalendarPage() {
  const viewer = await requirePerson();
  const [token, partyRaw] = await Promise.all([
    getSetting(CALENDAR_TOKEN_KEY),
    getSetting(PARTY_EVENTS_KEY),
  ]);
  const parties = parsePartyEvents(partyRaw);
  const isAdmin = viewer.role === "ADMIN";
  const household = canSeeTasks(viewer);

  return (
    <DetailPage
      title="Kalender"
      context={<p className="stage__day">{household ? "Abo" : "Tage"}</p>}
      nav={navFor(viewer.role)}
      activeHref="/kalender"
      back={
        household
          ? { href: "/einstellungen", label: "Einstellungen" }
          : { href: "/", label: "Start" }
      }
    >
      <section className="hero">
        <p className="eyebrow">Kalender</p>
        <h1 className="hero__title">Im Kalender</h1>
      </section>

      {household ? (
      <section className="panel">
        <h2 className="panel__title">Adresse</h2>
        {token ? (
          <>
            <CalendarAddress token={token} />
            <div className="calendar__actions">
              <form action={createCalendarTokenAction}>
                <button type="submit" className="btn btn--quiet">
                  Neuer Link
                </button>
              </form>
              <form action={revokeCalendarTokenAction}>
                <button type="submit" className="btn btn--quiet">
                  Widerrufen
                </button>
              </form>
            </div>
          </>
        ) : (
          <div className="calendar__actions">
            <form action={createCalendarTokenAction}>
              <button type="submit" className="btn">
                Adresse erzeugen
              </button>
            </form>
          </div>
        )}
      </section>
      ) : null}

      {isAdmin ? (
        <section className="panel">
          <h2 className="panel__title">Familienparty</h2>
          <form action={addPartyEventAction} className="calendar__partyform">
            <label className="shop__field">
              <span>Titel</span>
              <input type="text" name="title" maxLength={80} required className="shop__input" />
            </label>
            <label className="shop__field">
              <span>Datum</span>
              <input type="date" name="date" required className="shop__input" />
            </label>
            <button type="submit" className="btn btn--quiet">
              Eintragen
            </button>
          </form>

          {parties.length > 0 ? (
            <ul className="calendar__party">
              {parties.map((event) => (
                <li key={event.id} className="calendar__partyrow">
                  <span>{event.title}</span>
                  <span>{event.date}</span>
                  <form action={removePartyEventAction}>
                    <input type="hidden" name="id" value={event.id} />
                    <button type="submit" className="btn btn--quiet">
                      Entfernen
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}

      {!household && parties.length === 0 ? <p className="empty">Keine Einträge.</p> : null}

      {viewer.role !== "ADMIN" && parties.length > 0 ? (
        <section className="panel">
          <h2 className="panel__title">Familienparty</h2>
          <ul className="calendar__party">
            {parties.map((event) => (
              <li key={event.id} className="calendar__partyrow">
                <span>{event.title}</span>
                <span>{event.date}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </DetailPage>
  );
}
