"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import AvatarPortrait from "@/components/avatar/AvatarPortrait";
import { BrandLockup, BrandMark } from "@/components/brand";
import { enterCodeAction, type LoginResult } from "@/lib/authActions";
import { LOGIN_ERRORS } from "@/lib/login/messages";
import type { LoginPerson } from "@/lib/login/people";
import "./auth.css";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const SLOTS = 5;

/**
 * Anmelden in zwei ruhigen Zügen: erst das eigene Gesicht wählen, dann den
 * Code tippen. Kein Formulargefühl: große Flächen, direkter Übergang in den
 * Start, warme Fehler. Der Server prüft Code und Sitzung.
 */
export default function LoginFlow({
  people,
  message = null,
}: {
  people: LoginPerson[];
  message?: string | null;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(message);
  const [success, setSuccess] = useState<{ name: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const codeRef = useRef<HTMLDivElement | null>(null);
  const selected = people.find((person) => person.id === selectedId) ?? null;

  useEffect(() => {
    if (message) setError(message);
  }, [message]);

  useEffect(() => {
    if (!selectedId) return;
    codeRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (pending || success) return;
      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        setError(null);
        setCode((current) => (current.length >= SLOTS ? current : current + event.key));
      } else if (event.key === "Backspace") {
        event.preventDefault();
        setError(null);
        setCode((current) => current.slice(0, -1));
      } else if (event.key === "Enter") {
        event.preventDefault();
        if (code.length >= 4) submit();
      } else if (event.key === "Escape") {
        setSelectedId(null);
        setCode("");
        setError(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function choose(id: string) {
    if (pending || success) return;
    setSelectedId(id);
    setCode("");
    setError(null);
  }

  function submit() {
    if (!selected) {
      setError(LOGIN_ERRORS.choosePerson);
      return;
    }
    if (code.length < 4) {
      setError(LOGIN_ERRORS.wrong);
      return;
    }
    const form = new FormData();
    form.set("personId", selected.id);
    form.set("code", code);
    form.set("remember", "on");
    startTransition(async () => {
      let result: LoginResult;
      try {
        result = await enterCodeAction(null, form);
      } catch {
        result = {
          ok: false,
          error: typeof navigator !== "undefined" && navigator.onLine === false
            ? LOGIN_ERRORS.offline
            : LOGIN_ERRORS.generic,
        };
      }
      if (result.ok) {
        setSuccess({ name: result.name });
        window.location.assign(result.href);
        return;
      }
      setError(result.error);
      setCode("");
    });
  }

  return (
    <div className="page gate gate--kulisse gate--login">
      <section className="gate__card login" aria-labelledby="login-title">
        <p className="eyebrow gate__brand"><BrandLockup markSize={24} /></p>
        <h1 className="login__title" id="login-title">Wer bist du?</h1>

        {selected ? (
          <div className="login__chosen" data-login-chosen={selected.id}>
            <button
              type="button"
              className="login__chosenface"
              onClick={() => choose(selected.id)}
              aria-label={`${selected.name} ist gewählt. Andere Person wählen.`}
            >
              <AvatarPortrait seed={selected.avatarSeed} className="login__chosenimg" />
              <span>
                <strong>{selected.name}</strong>
                <small>Das bist du. Tippe für eine andere Person.</small>
              </span>
            </button>
          </div>
        ) : (
          <>
            <p className="login__lead">Wähle dein Gesicht. Danach kommt dein Code.</p>
            <div className="login__people" role="group" aria-label="Person wählen">
              {people.map((person) => {
                const on = selectedId === person.id;
                return (
                  <button
                    key={person.id}
                    type="button"
                    className={on ? "login__person is-active" : "login__person"}
                    data-person-id={person.id}
                    aria-pressed={on}
                    onClick={() => choose(person.id)}
                  >
                    {person.photo ? (
                      // Freiwilliges Foto als Daten-URL; sonst die eigene Figur.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={person.photo} alt="" className="login__face login__face--photo" />
                    ) : (
                      <AvatarPortrait seed={person.avatarSeed} className="login__face" />
                    )}
                    <span className="login__name">{person.name}</span>
                  </button>
                );
              })}
              {people.length === 0 ? (
                <p className="login__lead">
                  Hier ist noch kein Zugang eingerichtet. Eine Administratorin oder ein Administrator
                  kann ihn unter Verwalten anlegen.
                </p>
              ) : null}
            </div>
          </>
        )}

        {selected ? (
          <div className="login__code" ref={codeRef} data-login-step="code">
            <h2 className="login__codehead">
              <IconKey /> Dein Code für <span>{selected.name}</span>
            </h2>
            <div
              className="login__slots"
              role="status"
              aria-live="polite"
              aria-label={`${code.length} von 5 Ziffern`}
            >
              {Array.from({ length: SLOTS }, (_, index) => (
                <span
                  key={index}
                  className={index < code.length ? "login__slot is-filled" : "login__slot"}
                >
                  {code[index] ?? ""}
                </span>
              ))}
            </div>
            <p className={error ? "login__message is-warn" : "login__message"} role="status" aria-live="polite">
              {error ?? "Tippe deinen Code ein."}
            </p>
            <div className="login__pad">
              {DIGITS.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  className="login__key"
                  onClick={() => {
                    setError(null);
                    setCode((current) => (current.length >= SLOTS ? current : current + digit));
                  }}
                  aria-label={`Ziffer ${digit}`}
                  disabled={pending}
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                className="login__key login__key--quiet"
                onClick={() => {
                  setError(null);
                  setCode((current) => current.slice(0, -1));
                }}
                aria-label="Letzte Ziffer löschen"
                disabled={pending}
              >
                C
              </button>
              <button
                type="button"
                className="login__key"
                onClick={() => {
                  setError(null);
                  setCode((current) => (current.length >= SLOTS ? current : current + "0"));
                }}
                aria-label="Ziffer 0"
                disabled={pending}
              >
                0
              </button>
              <button
                type="button"
                className="login__key login__key--go"
                onClick={submit}
                disabled={pending || code.length < 4}
              >
                {pending ? "Einen Moment …" : "Öffnen"}
              </button>
            </div>
          </div>
        ) : null}

        {success ? (
          <div className="login__success" role="status" aria-live="polite">
            <BrandMark size={64} />
            <p>Willkommen, {success.name}.</p>
          </div>
        ) : null}
      </section>
    </div>
  );
}

function IconKey() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="8" cy="12" r="4" />
      <path d="M12 12h9M18 12v3M15 12v2" strokeLinecap="round" />
    </svg>
  );
}
