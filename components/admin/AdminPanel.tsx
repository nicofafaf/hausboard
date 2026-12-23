"use client";

import { Fehler, Erfolg, Icon, Karte, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createPersonAction,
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
}

type Notice =
  | { tone: "ok"; text: string; code?: string; hint?: string }
  | { tone: "bad"; text: string };

const ROLE_TEXT: Record<string, string> = {
  ADMIN: "Admin",
  FAMILY: "Familie",
  FRIEND: "Freund",
  GUEST: "Gast",
  TV: "TV",
};

function formatDate(iso: string | null): string {
  if (!iso) return "kein Code";
  return `gesetzt am ${new Date(iso).toLocaleDateString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })}`;
}

export default function AdminPanel({ people }: AdminPanelProps) {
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
          <SekundaerKnopf type="button"  onClick={() => setNotice(null)}>
            Schließen
          </SekundaerKnopf>
        </div>
      ) : null}

      <Karte as="section">
        <h2 className="panel__title"><Icon name="box" size={20} /> Sicherung</h2>
        <p className="panel__meta">
          Aufgaben, Bereiche und Verlauf als JSON. Die tägliche Datei liegt in den
          Einstellungen.
        </p>
        <div className="admin__person-actions">
          <a className="hb-btn hb-btn--primary" href="/api/sicherung/json" download>
            Als JSON herunterladen
          </a>
        </div>
      </Karte>

      <Karte as="section" id="familien-codes">
        <h2 className="panel__title"><Icon name="user" size={20} /> Personen &amp; Familien-Codes</h2>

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
                {person.adult ? (
                  <SekundaerKnopf
                    type="button"
                    disabled={pending}
                    onClick={() => toggleAdult(person.id, person.name, !person.adult)}
                  >
                    Abendzugang entziehen
                  </SekundaerKnopf>
                ) : (
                  <PrimaerKnopf
                    type="button"
                    disabled={pending}
                    onClick={() => toggleAdult(person.id, person.name, !person.adult)}
                  >
                    18+ freigeben
                  </PrimaerKnopf>
                )}
                <details className="admin__code-change">
                  <summary className="hb-btn hb-btn--secondary">Code ändern</summary>
                  <CodeChangeForm
                    personId={person.id}
                    personName={person.name}
                    requireOld={false}
                  />
                </details>
                <SekundaerKnopf
                  type="button"
                  
                  disabled={pending}
                  onClick={() => signOutEverywhere(person.id, person.name)}
                >
                  Überall abmelden
                </SekundaerKnopf>
              </div>
            </li>
          ))}
        </ul>
      </Karte>

      <Karte as="section">
        <h2 className="panel__title"><Icon name="plus" size={20} /> Person anlegen</h2>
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
          <PrimaerKnopf type="button"  disabled={pending || name.trim().length < 2} onClick={addPerson}>
            Anlegen
          </PrimaerKnopf>
        </div>
      </Karte>

    </div>
  );
}
