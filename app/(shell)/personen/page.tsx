import DetailPage from "@/components/shell/DetailPage";
import CreateGuestForm from "@/components/people/CreateGuestForm";
import CreatePersonForm from "@/components/people/CreatePersonForm";
import CodeChangeForm from "@/components/settings/CodeChangeForm";
import { requireAdmin } from "@/lib/auth";
import { ROLE_LABEL, ROLES, type Role } from "@/lib/access";
import { listPeople } from "@/lib/repo";
import { prisma } from "@/lib/db";
import { ADMIN_NAV } from "@/lib/shell/nav";
import {
  deletePersonAction,
  endGuestAction,
  extendGuestAction,
  updatePersonAccessAction,
} from "@/lib/people/actions";

export const dynamic = "force-dynamic";

export const metadata = { title: "Personen · HausBoard" };

function lastSeen(value: Date | null): string {
  if (!value) return "Nie";
  const now = new Date();
  const sameDay =
    value.getFullYear() === now.getFullYear() &&
    value.getMonth() === now.getMonth() &&
    value.getDate() === now.getDate();
  const time = value.toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });
  if (sameDay) return `Heute ${time}`;
  return `${value.toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Europe/Berlin",
  })} ${time}`;
}

function expiry(value: Date | null): string {
  if (!value || value.getTime() <= Date.now()) return "abgelaufen";
  return value.toLocaleString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });
}

export default async function PeoplePage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; fehler?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const people = (await listPeople()).filter((person) => person.active);
  const changes = await prisma.roleChange.findMany({ orderBy: { createdAt: "desc" } });
  const lastChange = new Map<string, Date>();
  for (const change of changes) {
    if (!lastChange.has(change.personId)) lastChange.set(change.personId, change.createdAt);
  }

  return (
    <DetailPage
      title="Personen"
      nav={ADMIN_NAV}
      activeHref="/personen"
      back={{ href: "/verwaltung", label: "Einrichten" }}
    >
      <section className="hero">
        <h1 className="hero__title">Personen</h1>
      </section>

      {params.ok ? (
        <p className="people__notice">
          {params.ok === "gegangen" ? "Gast ist gegangen." : "Gespeichert."}
        </p>
      ) : null}
      {params.fehler ? <p className="people__error">{params.fehler}</p> : null}

      <CreatePersonForm />
      <CreateGuestForm />

      <section className="panel">
        <ul className="people">
          {people.map((person) => {
            const role = person.role as Role;
            const household = role === "ADMIN" || role === "FAMILY";
            const expired =
              role === "GUEST" &&
              (!person.expiresAt || person.expiresAt.getTime() <= Date.now());
            return (
              <li key={person.id}>
                <details className="person">
                  <summary className="person__head">
                    <span className="person__avatar" aria-hidden>
                      {person.photo ? (
                        <img src={person.photo} alt="" />
                      ) : (
                        person.name.slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <span className="person__name">{person.name}</span>
                    <span className="person__role">
                      {ROLE_LABEL[role] ?? role}
                      {expired ? " · abgelaufen" : ""}
                    </span>
                    <span className="person__seen">{lastSeen(person.lastSeenAt)}</span>
                  </summary>

                  <form action={updatePersonAccessAction} className="person__form">
                    <input type="hidden" name="personId" value={person.id} />
                    <label className="person__field">
                      <span>Rolle</span>
                      <select name="role" defaultValue={role} className="shop__input">
                        {ROLES.map((value) => (
                          <option key={value} value={value}>
                            {ROLE_LABEL[value]}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="person__checks">
                      <label className="person__check">
                        <input
                          type="checkbox"
                          name="canConfirm"
                          defaultChecked={household && person.canConfirm}
                        />
                        <span>Bestätigen</span>
                      </label>
                      <label className="person__check">
                        <input
                          type="checkbox"
                          name="earnsPoints"
                          defaultChecked={household && person.earnsPoints}
                        />
                        <span>Punkte</span>
                      </label>
                      <label className="person__check">
                        <input
                          type="checkbox"
                          name="getsReminders"
                          defaultChecked={household && person.getsReminders}
                        />
                        <span>Erinnerungen</span>
                      </label>
                    </div>

                    <button type="submit" className="btn">
                      Speichern
                    </button>
                  </form>

                  <details className="person__code">
                    <summary>Code</summary>
                    <CodeChangeForm
                      personId={person.id}
                      personName={person.name}
                      requireOld={false}
                    />
                  </details>

                  {lastChange.has(person.id) ? (
                    <p className="person__seen">
                      Rolle geändert: {lastSeen(lastChange.get(person.id) ?? null)}
                    </p>
                  ) : null}

                  {role === "GUEST" ? (
                    <div className="person__expiry">
                      <span>
                        {expired ? "Zugang abgelaufen" : `Zugang bis ${expiry(person.expiresAt)}`}
                      </span>
                      <form action={extendGuestAction}>
                        <input type="hidden" name="personId" value={person.id} />
                        <button type="submit" className="btn btn--quiet">
                          Verlängern
                        </button>
                      </form>
                      {!expired ? (
                        <form action={endGuestAction}>
                          <input type="hidden" name="personId" value={person.id} />
                          <button type="submit" className="btn btn--quiet">
                            Gast ist gegangen
                          </button>
                        </form>
                      ) : null}
                    </div>
                  ) : null}

                  <details className="person__delete">
                    <summary>Löschen</summary>
                    <form action={deletePersonAction}>
                      <input type="hidden" name="personId" value={person.id} />
                      <button type="submit" className="btn btn--quiet">
                        Wirklich löschen
                      </button>
                    </form>
                  </details>
                </details>
              </li>
            );
          })}
        </ul>
      </section>
    </DetailPage>
  );
}
