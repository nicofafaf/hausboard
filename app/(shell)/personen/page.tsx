import Link from "next/link";
import DetailPage from "@/components/shell/DetailPage";
import {
  Erfolg,
  Fehler,
  Icon,
  Karte,
  Leer,
  PersonenChip,
  PrimaerKnopf,
  SekundaerKnopf,
} from "@/components/ui/hb";
import CreateGuestForm from "@/components/people/CreateGuestForm";
import CreatePersonForm from "@/components/people/CreatePersonForm";
import CodeChangeForm from "@/components/settings/CodeChangeForm";
import SecurityGate from "@/components/settings/SecurityGate";
import UrlaubForm from "@/components/haushalt/UrlaubForm";
import WochenzielForm from "@/components/haushalt/WochenzielForm";
import { ladeWochenziele } from "@/lib/haushalt/wochenziel";
import { requireAdminPage } from "@/lib/auth";
import { ROLE_LABEL, ROLES, type Role } from "@/lib/access";
import { listPeople, listSpecialDays } from "@/lib/repo";
import { prisma } from "@/lib/db";
import { todayKey } from "@/lib/date";
import "./personen.css";
import { deleteSpecialDayAction, saveSpecialDayAction } from "@/lib/tage/actions";
import {
  MONTHS,
  SPECIAL_DAY_KINDS,
  ageLabel,
  dateLabel,
  headline,
  kindLabel,
  nextOccurrence,
  type SpecialDayRecord,
} from "@/lib/tage/days";
import { ADMIN_NAV } from "@/lib/shell/nav";
import { isSecurityUnlocked } from "@/lib/security/phrase";
import { securityPhraseStatus } from "@/lib/security/store";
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
  const viewer = await requireAdminPage();
  const params = await searchParams;
  const [phraseStatus, unlocked] = await Promise.all([
    securityPhraseStatus(viewer.personId),
    isSecurityUnlocked(viewer.personId),
  ]);
  const people = (await listPeople()).filter((person) => person.active);
  const dayKey = todayKey();
  const daysByPerson = new Map<string, SpecialDayRecord[]>();
  for (const entry of await listSpecialDays()) {
    if (!entry.personId) continue;
    const list = daysByPerson.get(entry.personId) ?? [];
    list.push(entry);
    daysByPerson.set(entry.personId, list);
  }
  const changes = await prisma.roleChange.findMany({ orderBy: { createdAt: "desc" } });
  const lastChange = new Map<string, Date>();
  for (const change of changes) {
    if (!lastChange.has(change.personId)) lastChange.set(change.personId, change.createdAt);
  }
  // W5 P8: Urlaub/Abwesenheit je Person (bestehende Pausen-Tabelle).
  const haushalt = people.filter((person) => person.role === "ADMIN" || person.role === "FAMILY");
  const pausen = await prisma.personPause.findMany({ orderBy: [{ startsOn: "desc" }] });
  // W5 P6: Wochenziele je Haushaltsperson (Admin setzt sie hier).
  const wochenziele = await ladeWochenziele(haushalt.map((person) => person.id));
  const urlaubEintraege = pausen.map((pause) => ({
    id: pause.id,
    personId: pause.personId,
    name: people.find((person) => person.id === pause.personId)?.name ?? pause.personId,
    kind: pause.kind,
    startsOn: pause.startsOn,
    endsOn: pause.endsOn,
  }));

  return (
    <DetailPage
      title="Personen"
      icon="user"
      nav={ADMIN_NAV}
      activeHref="/personen"
      back={{ href: "/verwalten" }}
      action={<Link href="#person-anlegen">Person anlegen</Link>}
    >
      <div className="peoplepage">
      {!unlocked ? <SecurityGate hasPhrase={phraseStatus.hasPhrase} /> : null}
      <section className="hero">
        <h1 className="hero__title"><Icon name="user" size={28} /> Personen</h1>
      </section>

      {params.ok ? (
        <Erfolg
          title={
            params.ok === "gegangen"
              ? "Gast ist gegangen."
              : params.ok === "tag"
                ? "Tag gespeichert."
                : "Gespeichert."
          }
        />
      ) : null}
      {params.fehler ? (
        <Fehler title="Das hat nicht geklappt." text={params.fehler} />
      ) : null}

      <div id="person-anlegen">
        <CreatePersonForm />
      </div>
      <CreateGuestForm />

      <UrlaubForm
        personen={haushalt.map((person) => ({ id: person.id, name: person.name }))}
        eintraege={urlaubEintraege}
        dayKey={dayKey}
      />

      <WochenzielForm
        personen={haushalt.map((person) => ({ id: person.id, name: person.name }))}
        werte={wochenziele}
      />

      <Karte as="section" aria-label="Personen">
        {people.length === 0 ? (
          <Leer title="Noch keine Personen." text="Lege oben eine Person an." symbol="user" />
        ) : (
        <ul className="people">
          {people.map((person) => {
            const role = person.role as Role;
            const household = role === "ADMIN";
            const expired =
              role === "GUEST" &&
              (!person.expiresAt || person.expiresAt.getTime() <= Date.now());
            return (
              <li key={person.id}>
                <details className="person">
                  <summary className="person__head person__head--chip">
                    <PersonenChip name={person.name} photo={person.photo} inactive={expired} />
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

                    <PrimaerKnopf type="submit">Speichern</PrimaerKnopf>
                  </form>

                  <div className="person__days">
                    <p className="person__days-head">Tage</p>
                    {(daysByPerson.get(person.id) ?? []).length === 0 ? (
                      <p className="person__days-empty">Noch kein Tag. Lege unten einen an.</p>
                    ) : (
                      <ul className="person__day-list">
                        {(daysByPerson.get(person.id) ?? []).map((entry) => {
                          const age = entry.year
                            ? ageLabel(
                                entry,
                                Number(nextOccurrence(entry, dayKey).slice(0, 4)),
                              )
                            : null;
                          return (
                            <li key={entry.id} className="person__day">
                              <span className="person__day-main">
                                <span className="person__day-title">{headline(entry)}</span>
                                <span className="person__day-meta">
                                  {dateLabel(entry)} · {kindLabel(entry.kind)}
                                  {age ? ` · ${age}` : ""}
                                  {entry.year ? ` · ${entry.year}` : ""}
                                </span>
                                {entry.gift ? (
                                  <span className="person__day-gift">
                                    Geschenkidee: {entry.gift}
                                  </span>
                                ) : null}
                              </span>
                              <form action={deleteSpecialDayAction}>
                                <input type="hidden" name="id" value={entry.id} />
                                <button type="submit" className="person__day-remove">
                                  Entfernen
                                </button>
                              </form>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <form action={saveSpecialDayAction} className="person__day-form">
                      <input type="hidden" name="personId" value={person.id} />
                      <label className="person__field">
                        <span>Art</span>
                        <select name="kind" className="shop__input" defaultValue="BIRTHDAY">
                          {SPECIAL_DAY_KINDS.filter((kind) => kind.value !== "HOUSE").map(
                            (kind) => (
                              <option key={kind.value} value={kind.value}>
                                {kind.label}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                      <div className="person__day-date">
                        <label className="person__field">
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
                        <label className="person__field">
                          <span>Monat</span>
                          <select
                            name="month"
                            className="shop__input"
                            defaultValue={Number(dayKey.slice(5, 7))}
                          >
                            {MONTHS.map((label, index) => (
                              <option key={label} value={index + 1}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="person__field">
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
                      <label className="person__field">
                        <span>Titel (nur bei Eigener Tag)</span>
                        <input
                          className="shop__input"
                          type="text"
                          name="title"
                          maxLength={80}
                        />
                      </label>
                      <label className="person__field">
                        <span>Geschenkidee (nur du und Admins)</span>
                        <input
                          className="shop__input"
                          type="text"
                          name="gift"
                          maxLength={200}
                        />
                      </label>
                      <SekundaerKnopf type="submit">Tag speichern</SekundaerKnopf>
                    </form>
                  </div>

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
                        <SekundaerKnopf type="submit">Verlängern</SekundaerKnopf>
                      </form>
                      {!expired ? (
                        <form action={endGuestAction}>
                          <input type="hidden" name="personId" value={person.id} />
                          <SekundaerKnopf type="submit">Gast ist gegangen</SekundaerKnopf>
                        </form>
                      ) : null}
                    </div>
                  ) : null}

                  <details className="person__delete">
                    <summary>Löschen</summary>
                    <form action={deletePersonAction}>
                      <input type="hidden" name="personId" value={person.id} />
                      <SekundaerKnopf type="submit">Wirklich löschen</SekundaerKnopf>
                    </form>
                  </details>
                </details>
              </li>
            );
          })}
        </ul>
        )}
      </Karte>
      </div>
    </DetailPage>
  );
}
