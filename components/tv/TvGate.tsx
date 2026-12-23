"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { BrandLockup, BrandMark } from "@/components/brand";
import TvClock from "@/components/tv/TvClock";
import TvFace from "@/components/tv/TvFace";
import { Icon } from "@/components/ui/hb";
import { enterCodeAction, type LoginResult } from "@/lib/authActions";
import { LOGIN_ERRORS } from "@/lib/login/messages";
import { PAIR_CODE_LENGTH } from "@/lib/tv/remote";
import "./tvstart.css";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const SLOTS = PAIR_CODE_LENGTH;

type GateState = "loading" | "code" | "done" | "offline" | "no-code";

function readable(code: string): string {
  if (code.length === 5) return `${code.slice(0, 2)} ${code.slice(2)}`;
  return code;
}

function focusables(): HTMLElement[] {
  const root = document.querySelector<HTMLElement>(".tvstart");
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])',
    ),
  ).filter((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && cs.display !== "none";
  });
}

/**
 * Der erste Eindruck am TV: groß und ruhig steht der Kopplungscode im Bild.
 * Der Fernseher holt sich dafür leise eine Gerätesitzung und einen frischen
 * Code. Am TV anmelden bleibt als zweiter, leiser Weg möglich.
 */
export default function TvGate() {
  const [gate, setGate] = useState<GateState>("loading");
  const [code, setCode] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [showLogin, setShowLogin] = useState(false);
  const [loginCode, setLoginCode] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const loadingRef = useRef(false);
  const loginRef = useRef<HTMLDivElement | null>(null);

  const loadCode = async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    try {
      const res = await fetch("/api/tv/gate", { method: "POST", cache: "no-store" });
      if (!res.ok) {
        setGate("no-code");
        return;
      }
      const data = (await res.json()) as { code?: string; paired?: boolean };
      if (data.paired) {
        setCode(null);
        setGate("done");
        return;
      }
      if (data.code) {
        setCode(data.code);
        setGate("code");
      } else {
        setGate("no-code");
      }
    } catch {
      setGate("offline");
    } finally {
      loadingRef.current = false;
    }
  };

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (!alive) return;
      setGate((prev) => (prev === "code" || prev === "done" ? prev : "loading"));
      await loadCode();
    };
    void load();
    const id = window.setInterval(async () => {
      if (loadingRef.current) return;
      try {
        const res = await fetch("/api/tv/remote/pair?status=1", { cache: "no-store" });
        if (!res.ok || !alive) return;
        const data = (await res.json()) as { paired?: boolean; pairCodeActive?: boolean };
        if (!alive) return;
        if (data.paired) {
          setCode(null);
          setGate("done");
          return;
        }
        if (data.pairCodeActive === false && !showLogin) void loadCode();
      } catch {
        // Kein Netz: nächster Versuch in 2 s.
      }
    }, 2000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, [attempt]);

  useEffect(() => {
    if (showLogin) loginRef.current?.querySelector<HTMLElement>(".tvstart__key")?.focus();
  }, [showLogin]);

  const submitLogin = () => {
    if (pending) return;
    if (loginCode.length < SLOTS) {
      setLoginError(`Tippe alle ${SLOTS} Ziffern ein.`);
      return;
    }
    const form = new FormData();
    form.set("code", loginCode);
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
        window.location.assign(result.href);
        return;
      }
      setLoginError(result.error);
      setLoginCode("");
    });
  };

  // Fernbedienung: Pfeile wandern durch die Ziele, Ziffern tippen den
  // Anmelde-Code, Zurück führt aus der Anmeldung zurück zur Kopplung.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape" || event.key === "Backspace") {
        event.preventDefault();
        if (showLogin && loginCode.length > 0 && event.key === "Backspace") {
          setLoginError(null);
          setLoginCode((current) => current.slice(0, -1));
          return;
        }
        if (showLogin) {
          setShowLogin(false);
          setLoginCode("");
          setLoginError(null);
        }
        return;
      }
      if (showLogin && gate !== "code") {
        if (/^\d$/.test(event.key)) {
          event.preventDefault();
          setLoginError(null);
          setLoginCode((current) => (current.length >= SLOTS ? current : current + event.key));
          return;
        }
        if (event.key === "Enter" && !(document.activeElement instanceof HTMLButtonElement)) {
          event.preventDefault();
          submitLogin();
          return;
        }
      }
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        const items = focusables();
        if (items.length === 0) return;
        const active = document.activeElement as HTMLElement | null;
        const index = active ? items.indexOf(active) : -1;
        const forward = event.key === "ArrowRight" || event.key === "ArrowDown";
        const next = index < 0 ? 0 : (index + (forward ? 1 : -1) + items.length) % items.length;
        items[next]?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const canShowLoginLink = gate !== "done";

  return (
    <main className="tvstart tv-start" aria-label="HausBoard am TV" data-pair-state={gate}>
      <TvFace topic="koppeln" />
      <header className="tvstart__head">
        <span className="tvstart__brand"><BrandLockup markSize={36} /></span>
        <TvClock />
      </header>

      <section className="tvstart__stage" aria-live="polite">
        {showLogin ? (
          <div className="tvstart__login" ref={loginRef}>
            <p className="tvstart__eyebrow">Am TV anmelden</p>
            <h1 className="tvstart__loginTitle">Dein Code für den Fernseher</h1>
            <p className="tvstart__loginHint">Gib deinen Code ein.</p>
            <div
              className="tvstart__slots"
              role="status"
              aria-live="polite"
              aria-label={`${loginCode.length} von ${SLOTS} Ziffern`}
            >
              {Array.from({ length: SLOTS }, (_, index) => (
                <span
                  key={index}
                  className={index < loginCode.length ? "tvstart__slot is-filled" : "tvstart__slot"}
                >
                  {loginCode[index] ?? ""}
                </span>
              ))}
            </div>
            <p className={loginError ? "tvstart__msg is-warn" : "tvstart__msg"} role="status" aria-live="polite">
              {loginError ?? "\u00A0"}
            </p>
            <div className="tvstart__pad">
              {DIGITS.map((digit) => (
                <button
                  key={digit}
                  type="button"
                  className="tvstart__key"
                  aria-label={`Ziffer ${digit}`}
                  disabled={pending}
                  onClick={() => {
                    setLoginError(null);
                    setLoginCode((current) => (current.length >= SLOTS ? current : current + digit));
                  }}
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                className="tvstart__key tvstart__key--quiet"
                aria-label="Letzte Ziffer löschen"
                disabled={pending}
                onClick={() => {
                  setLoginError(null);
                  setLoginCode((current) => current.slice(0, -1));
                }}
              >
                C
              </button>
              <button
                type="button"
                className="tvstart__key"
                aria-label="Ziffer 0"
                disabled={pending}
                onClick={() => {
                  setLoginError(null);
                  setLoginCode((current) => (current.length >= SLOTS ? current : current + "0"));
                }}
              >
                0
              </button>
              <button
                type="button"
                className="tvstart__key tvstart__key--go"
                disabled={pending || loginCode.length < SLOTS}
                onClick={submitLogin}
              >
                {pending ? "Prüfe …" : "OK"}
              </button>
            </div>
            <button
              type="button"
              className="tvstart__loginlink"
              onClick={() => {
                setShowLogin(false);
                setLoginCode("");
                setLoginError(null);
              }}
            >
              Zurück zur Kopplung
            </button>
          </div>
        ) : (
          <>
            <p className="tvstart__eyebrow"><Icon name="link" size={28} /> TV · Koppeln</p>
            <h1 className="tvstart__title">Handy als Fernbedienung</h1>

            {gate === "loading" ? (
              <div className="tvstart__plate">
                <p className="tvstart__wait">Code wird geladen …</p>
              </div>
            ) : null}

            {gate === "code" && code ? (
              <div className="tvstart__plate">
                <p className="tvstart__code" data-tv-pair-code aria-label={`Kopplungscode ${code}`}>
                  {readable(code)}
                </p>
                <p className="tvstart__hint">
                  Gib den Code am Handy unter „TV steuern“ ein. Er gilt fünf Minuten.
                </p>
              </div>
            ) : null}

            {gate === "done" ? (
              <div className="tvstart__done" role="status" aria-live="polite">
                <span className="tvstart__donecheck" aria-hidden>
                  <Icon name="check" size={56} variant="filled" />
                </span>
                <p className="tvstart__doneTitle">Fertig</p>
                <p className="tvstart__status">
                  <span className="tvstart__dot" aria-hidden /> Ein Handy ist gekoppelt.
                </p>
                <a href="/tv" className="tvstart__btn">Zum Haus</a>
              </div>
            ) : null}

            {gate === "offline" ? (
              <div className="tvstart__plate tvstart__plate--error" role="alert">
                <p className="tvstart__doneTitle">Keine Verbindung.</p>
                <p className="tvstart__hint">
                  Der Fernseher erreicht den Server gerade nicht. Prüfe das Netz und versuche es nochmal.
                </p>
                <button type="button" className="tvstart__btn" onClick={() => setAttempt((n) => n + 1)}>
                  Nochmal
                </button>
              </div>
            ) : null}

            {gate === "no-code" ? (
              <div className="tvstart__plate tvstart__plate--error" role="alert">
                <p className="tvstart__doneTitle">Kein Code verfügbar.</p>
                <p className="tvstart__hint">
                  Der Fernseher konnte gerade keinen Code erzeugen. Versuche es nochmal.
                </p>
                <button type="button" className="tvstart__btn" onClick={() => setAttempt((n) => n + 1)}>
                  Nochmal
                </button>
              </div>
            ) : null}

            {canShowLoginLink ? (
              <button
                type="button"
                className="tvstart__loginlink"
                onClick={() => {
                  setShowLogin(true);
                  setLoginCode("");
                  setLoginError(null);
                }}
              >
                Am TV anmelden
              </button>
            ) : (
              <span className="tvstart__mark" aria-hidden><BrandMark size={44} /></span>
            )}
          </>
        )}
      </section>

      <footer className="tvstart__foot">HausBoard · TV</footer>
    </main>
  );
}
