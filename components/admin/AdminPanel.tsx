"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createGuestCodeAction,
  createPersonAction,
  revokeGuestCodeAction,
  setPersonAdultAction,
  signOutPersonEverywhereAction,
} from "@/lib/authActions";
import CodeChangeForm from "@/components/settings/CodeChangeForm";

interface PersonRow {
  id: string;
  name: string;
  role: string;
  adult: boolean;
  codeSetAt: string | null;
}

interface AdminPanelProps {
  people: PersonRow[];
  guest: { expiresAt: string } | null;
  guestSessions: number;
}

type Notice =
  | { tone: "ok"; text: string; code?: string; hint?: string }
  | { tone: "bad"; text: string };

const ROLE_TEXT: Record<string, string> = {
  ADMIN: "Admin",
  FAMILY: "Familie",
  GUEST: "Gast",
};

function formatDate(iso: string | null): string {
  if (!iso) return "kein Code";
  return `gesetzt am ${new Date(iso).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })}`;
}

export default function AdminPanel({ people, guest, guestSessions }: AdminPanelProps) {
  const [pending, startTransition] = useTransition();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [name, setName] = useState("");
  const router = useRouter();

  const addPerson = () => {
    startTransition(async () => {
      const result = await createPersonAction(name);
      if (result.ok) {
        setName("");
        setNotice({ tone: "ok", text: `Person angelegt: ${result.name}`, code: result.code });
      } else {
        setNotice({ tone: "bad", text: result.error });
      }
      router.refresh();
    });
  };

  const newGuestCode = () => {
    startTransition(async () => {
      const result = await createGuestCodeAction();
      setNotice(
        result.ok
          ? {
              tone: "ok",
              text: "Neuer Gast-Code – gilt sechs Stunden",
              code: result.code,
              hint: result.hint,
            }
          : { tone: "bad", text: result.error },
      );
      router.refresh();
    });
  };

  const revokeGuest = () => {
    startTransition(async () => {
      await revokeGuestCodeAction();
      setNotice({ tone: "ok", text: "Gast-Code widerrufen. Laufende Gast-Sitzungen sind beendet." });
      router.refresh();
    });
  };

  const toggleAdult = (personId: string, personName: string, adult: boolean) => {
    startTransition(async () => {
      const result = await setPersonAdultAction(personId, adult);
      setNotice(
        result.ok
          ? {
              tone: "ok",
              text: adult
                ? `${personName} darf jetzt Abendspiele öffnen.`
                : `${personName} hat keinen Zugang mehr zu Abendspielen.`,
            }
          : { tone: "bad", text: result.error ?? "Das hat nicht geklappt." },
      );
      router.refresh();
    });
  };

  const signOutEverywhere = (personId: string, personName: string) => {
    startTransition(async () => {
      await signOutPersonEverywhereAction(personId);
      setNotice({ tone: "ok", text: `Alle Sitzungen von ${personName} beendet.` });
      router.refresh();
    });
  };

  return (
    <div className="admin">
      {notice ? (
        <div className={notice.tone === "ok" ? "admin__notice" : "admin__notice admin__notice--bad"}>
          <p className="admin__notice-text">{notice.text}</p>
          {notice.tone === "ok" && notice.code ? (
            <>
              <p className="admin__code" aria-label="Neuer Code">
                {notice.code}
              </p>
              <p className="admin__notice-hint">
                Nur jetzt sichtbar – gespeichert ist ausschließlich der Hash.
                {notice.hint ? ` ${notice.hint}.` : ""}
              </p>
            </>
          ) : null}
          <button type="button" className="btn btn--quiet" onClick={() => setNotice(null)}>
            Schließen
          </button>
        </div>
      ) : null}

      <section className="panel">
        <h2 className="panel__title">Sicherung</h2>
        <p className="panel__meta">Aufgaben, Bereiche und Verlauf als JSON.</p>
        <div className="admin__person-actions">
          <a className="btn" href="/api/sicherung" download>
            Sicherung herunterladen
          </a>
        </div>
      </section>

      <section className="panel" id="familien-codes">
        <h2 className="panel__title">Personen &amp; Familien-Codes</h2>
        <p className="panel__meta">
          Jeder Code gehört einer Person. Ein neuer Code gilt sofort.
        </p>

        <ul className="admin__people">
          {people.map((person) => (
            <li key={person.id} className="admin__person">
              <div className="admin__person-main">
                <span className="admin__name">{person.name}</span>
                <span className="admin__role">{ROLE_TEXT[person.role] ?? person.role}</span>
                <span className="admin__status">{formatDate(person.codeSetAt)}</span>
                <span className="admin__status">
                  {person.adult ? "Abendspiele freigegeben" : "kein Abendzugang"}
                </span>
              </div>
              <div className="admin__person-actions">
                <button
                  type="button"
                  className={person.adult ? "btn btn--quiet" : "btn"}
                  disabled={pending}
                  onClick={() => toggleAdult(person.id, person.name, !person.adult)}
                >
                  {person.adult ? "Abendzugang entziehen" : "18+ freigeben"}
                </button>
                <details className="admin__code-change">
                  <summary className="btn btn--quiet">Code ändern</summary>
                  <CodeChangeForm
                    personId={person.id}
                    personName={person.name}
                    requireOld={false}
                  />
                </details>
                <button
                  type="button"
                  className="btn btn--quiet"
                  disabled={pending}
                  onClick={() => signOutEverywhere(person.id, person.name)}
                >
                  Überall abmelden
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2 className="panel__title">Person anlegen</h2>
        <p className="panel__meta">Name eintragen, der Startcode wird einmal angezeigt.</p>
        <div className="admin__form">
          <label className="admin__label" htmlFor="admin-name">
            Vorname
          </label>
          <input
            id="admin-name"
            className="admin__input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="z. B. Emma"
            autoComplete="off"
            maxLength={40}
          />
          <button type="button" className="btn" disabled={pending || name.trim().length < 2} onClick={addPerson}>
            Anlegen
          </button>
        </div>
      </section>

      <section className="panel">
        <h2 className="panel__title">Gast-Code</h2>
        <p className="panel__meta">
          {guest
            ? `Aktiv bis ${new Date(guest.expiresAt).toLocaleString("de-DE", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
                timeZone: "Europe/Berlin",
              })} · ${guestSessions} laufende Gast-Sitzung${guestSessions === 1 ? "" : "en"}`
            : "Kein aktiver Gast-Code."}
        </p>
        <p className="panel__hint">Sechs Ziffern, sechs Stunden, nur Spiele.</p>
        <div className="admin__person-actions">
          <button type="button" className="btn" disabled={pending} onClick={newGuestCode}>
            Gast-Code erzeugen
          </button>
          <button type="button" className="btn btn--quiet" disabled={pending || !guest} onClick={revokeGuest}>
            Sofort widerrufen
          </button>
        </div>
      </section>
    </div>
  );
}
