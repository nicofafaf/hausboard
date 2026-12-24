import { Icon, Karte, Leer, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import "./meine.css";
import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import TaskCard from "@/components/TaskCard";
import { AREA_NAV } from "@/lib/shell/nav";
import { requireHouseholdPage } from "@/lib/auth";
import { todayKey } from "@/lib/date";
import { buildMyTasks } from "@/lib/haushalt/meine";
import { isPausedOn } from "@/lib/haushalt/rotation";
import { residents } from "@/lib/haushalt/residents";
import {
  answerHandoverAction,
  endAbsenceAction,
  setAbsenceAction,
} from "@/lib/haushalt/actions";
import {
  countJokers,
  listOpenHandovers,
  listPendingConfirmations,
  loadSnapshot,
  settlePendingCompletions,
} from "@/lib/repo";

export const dynamic = "force-dynamic";

export const metadata = { title: "Meine Aufgaben · HausBoard" };

const ABSENCE_LABEL: Record<string, string> = {
  SICK: "krank",
  VACATION: "Urlaub",
  AWAY: "unterwegs",
};

export default async function MyTasksPage() {
  const viewer = await requireHouseholdPage();
  const dayKey = todayKey();
  await settlePendingCompletions();
  const snapshot = await loadSnapshot(dayKey);
  const view = buildMyTasks(snapshot, viewer.personId, dayKey);
  const [jokers, handovers, pending] = await Promise.all([
    countJokers(viewer.personId),
    listOpenHandovers(viewer.personId),
    listPendingConfirmations(viewer.personId),
  ]);
  const activePeople = residents(snapshot.people);
  const people = activePeople
    .filter((person) => person.id !== viewer.personId)
    .map((person) => ({ id: person.id, name: person.name }));
  const paused = isPausedOn(viewer.personId, snapshot.pauses, dayKey);
  const pause = snapshot.pauses.find(
    (entry) =>
      entry.personId === viewer.personId &&
      entry.startsOn <= dayKey &&
      (entry.endsOn === null || entry.endsOn >= dayKey),
  );

  const sections = [
    { key: "overdue", title: "Überfällig", tasks: view.overdue },
    { key: "today", title: "Heute", tasks: view.today },
    { key: "week", title: "Diese Woche", tasks: view.week },
    { key: "waiting", title: "Wartet auf Bestätigung", tasks: view.waiting },
  ].filter((section) => section.tasks.length > 0);

  return (
    <DetailPage
      title="Meine Aufgaben"
      context={<p className="stage__day">{view.openCount} offen</p>}
      nav={AREA_NAV}
      activeHref="/meine"
      back={{ href: "/" }}
      action={<Link href="/heute">Heute</Link>}
    >
      <section className="hero">
        <p className="eyebrow">Meine Aufgaben</p>
        <h1 className="hero__title"><Icon name="user" size={28} /> {view.openCount === 0 ? "Alles ruhig" : `${view.openCount} offen`}</h1>
        <p className="hero__meta">
          {view.doneToday > 0 ? `${view.doneToday} heute erledigt` : "Heute noch nichts erledigt"}
          {jokers > 0 ? ` · ${jokers === 1 ? "1 Joker" : `${jokers} Joker`}` : ""}
        </p>
        {pending.length > 0 ? (
          <Link className="review__label" href="/bestaetigen"><Icon name="check" size={14} variant="small" /> {pending.length === 1 ? "1 bestätigen" : `${pending.length} bestätigen`}</Link>
        ) : null}
      </section>

      {handovers.length > 0 ? (
        <Karte as="section">
          <div className="review__head">
            <h2 className="panel__title"><Icon name="bell" size={20} /> Anfragen an dich</h2>
            <span className="review__label">{handovers.length}</span>
          </div>
          <ul className="confirm-list">
            {handovers.map((handover) => (
              <li key={handover.id} className="confirm-row">
                <p className="confirm-row__meta">Jemand fragt, ob du eine Aufgabe übernimmst.</p>
                <div className="confirm-row__actions">
                  <form action={answerHandoverAction} className="inline">
                    <input type="hidden" name="handoverId" value={handover.id} />
                    <input type="hidden" name="answer" value="accept" />
                    <PrimaerKnopf type="submit">
                      Übernehmen
                    </PrimaerKnopf>
                  </form>
                  <form action={answerHandoverAction} className="inline">
                    <input type="hidden" name="handoverId" value={handover.id} />
                    <input type="hidden" name="answer" value="decline" />
                    <SekundaerKnopf type="submit">
                      Nein
                    </SekundaerKnopf>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        </Karte>
      ) : null}

      {sections.map((section) => (
        <Karte as="section" key={section.key}>
          <div className="review__head">
            <h2 className="panel__title"><Icon name={section.key === "overdue" ? "warn" : section.key === "waiting" ? "clock" : "check"} size={20} /> {section.title}</h2>
            <span className="review__label">{section.tasks.length}</span>
          </div>
          <div className="cards">
            {section.tasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                people={activePeople}
                viewerId={viewer.personId}
                showArea
                compact
                jokers={jokers}
                tradePeople={people}
              />
            ))}
          </div>
        </Karte>
      ))}

      {view.openCount === 0 && sections.length === 0 ? (
        <Leer
          title="Nichts offen."
          text="Für dich ist gerade nichts zu tun. In der Woche siehst du, was als Nächstes ansteht."
          symbol="check"
          action={<SekundaerKnopf href="/woche">Zur Woche</SekundaerKnopf>}
        />
      ) : null}

      <details className="hb-card waste-more">
        <summary>{paused ? `Abwesend: ${ABSENCE_LABEL[pause?.kind ?? "AWAY"] ?? "unterwegs"}` : "Abwesenheit eintragen"}</summary>
        {paused ? (
          <form action={endAbsenceAction} className="absence">
            <input type="hidden" name="personId" value={viewer.personId} />
            <p className="panel__meta">
              Deine gemeinsamen Aufgaben sind freigegeben. Privates bleibt liegen.
            </p>
            <SekundaerKnopf type="submit">
              Wieder da
            </SekundaerKnopf>
          </form>
        ) : (
          <form action={setAbsenceAction} className="absence">
            <input type="hidden" name="personId" value={viewer.personId} />
            <label className="shop__field">
              <span>Grund</span>
              <select name="kind" className="shop__input" defaultValue="SICK">
                <option value="SICK">krank</option>
                <option value="VACATION">Urlaub</option>
                <option value="AWAY">unterwegs</option>
              </select>
            </label>
            <label className="shop__field">
              <span>Von</span>
              <input type="date" name="from" className="shop__input" defaultValue={dayKey} required />
            </label>
            <label className="shop__field">
              <span>Bis</span>
              <input type="date" name="to" className="shop__input" />
            </label>
            <PrimaerKnopf type="submit">
              Eintragen
            </PrimaerKnopf>
          </form>
        )}
      </details>
    </DetailPage>
  );
}
