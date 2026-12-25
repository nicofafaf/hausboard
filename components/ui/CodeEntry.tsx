"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { enterCodeAction } from "@/lib/authActions";
import { LOGIN_ERRORS } from "@/lib/login/messages";
import "./passkey.css";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const SLOTS = 5;

/**
 * Große Zifferntastatur: am Handy mit dem Daumen, am TV mit der Fernbedienung
 * (Ziffern, Backspace, Enter) bedienbar. Fokus ist sichtbar, Abstände groß.
 * Face ID startet direkt in der Plattform-Abfrage; PIN bleibt immer sichtbar.
 */
export default function CodeEntry({
  message,
  redirectTo,
}: {
  message: string | null;
  /** Nach der Anmeldung hierhin statt in den Start (z. B. zurück zur Kopplung). */
  redirectTo?: string;
}) {
  const [code, setCode] = useState("");
  const [remember, setRemember] = useState(true);
  const [passkeyBusy, setPasskeyBusy] = useState(false);
  const [passkeyMessage, setPasskeyMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(message);
  const [pending, startTransition] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setError(message);
  }, [message]);

  const submit = () => {
    if (pending) return;
    if (code.length < 4) {
      setError(LOGIN_ERRORS.wrong);
      return;
    }
    const form = new FormData();
    form.set("code", code);
    form.set("remember", remember ? "on" : "");
    startTransition(async () => {
      let result;
      try {
        result = await enterCodeAction(null, form);
      } catch {
        result = {
          ok: false as const,
          error: typeof navigator !== "undefined" && navigator.onLine === false
            ? LOGIN_ERRORS.offline
            : LOGIN_ERRORS.generic,
        };
      }
      if (result.ok) {
        window.location.assign(redirectTo ?? result.href);
      } else {
        setError(result.error);
        setCode("");
      }
    });
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^\d$/.test(event.key)) {
        event.preventDefault();
        setError(null);
        setCode((current) => (current.length >= SLOTS ? current : current + event.key));
        return;
      }
      if (event.key === "Backspace") {
        event.preventDefault();
        setCode((current) => current.slice(0, -1));
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        if (code.length >= 4) submit();
        return;
      }
      if (event.key === "Escape") {
        setCode("");
        setError(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const press = (digit: string) =>
    setCode((current) => (current.length >= SLOTS ? current : current + digit));

  const signInWithPasskey = async () => {
    setPasskeyMessage(null);
    if (typeof window === "undefined" || !window.PublicKeyCredential) {
      setPasskeyMessage("Face ID ist hier nicht verfügbar. Nutze den PIN.");
      return;
    }
    setPasskeyBusy(true);
    try {
      const optionsResponse = await fetch("/api/passkeys/options/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{}",
      });
      if (!optionsResponse.ok) throw new Error("options");
      const { options, challengeId } = (await optionsResponse.json()) as {
        options: Parameters<typeof import("@simplewebauthn/browser").startAuthentication>[0]["optionsJSON"];
        challengeId: string;
      };
      const { startAuthentication } = await import("@simplewebauthn/browser");
      const response = await startAuthentication({ optionsJSON: options });
      const verify = await fetch("/api/passkeys/verify/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ challengeId, response, remember }),
      });
      if (!verify.ok) {
        const data = (await verify.json().catch(() => null)) as { error?: string } | null;
        setPasskeyMessage(data?.error ?? "Face ID hat nicht geklappt. Nutze den PIN.");
        return;
      }
      window.location.href = redirectTo ?? "/?neu=1";
    } catch {
      // Abbruch im Systemdialog, fehlender Plattform-Authenticator oder
      // Home-Bildschirm-App: ruhig auf die PIN verweisen, nichts kaputt machen.
      setPasskeyMessage("Face ID wurde abgebrochen. Nutze den PIN.");
    } finally {
      setPasskeyBusy(false);
    }
  };

  return (
    <div className="gate-login">
      <button
        type="button"
        className="gate-login__passkey"
        onClick={signInWithPasskey}
        disabled={passkeyBusy}
      >
        <span className="gate-login__face" aria-hidden>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
            <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
            <path d="M8.5 10.5v1.2M15.5 10.5v1.2M12 10.5v3.2M9.5 16.2c1.5 1.2 3.5 1.2 5 0" />
          </svg>
        </span>
        {passkeyBusy ? "Face ID fragt" : "Mit Face ID anmelden"}
      </button>
      {passkeyMessage ? (
        <p className="gate-login__hint" role="status">
          {passkeyMessage}
        </p>
      ) : null}

      <p className="gate-login__or">oder mit PIN</p>

      <form
        ref={formRef}
        className="code"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <input type="hidden" name="code" value={code} />
        <div className="code__display" aria-live="polite" aria-label={`${code.length} von 5 Ziffern`}>
          {Array.from({ length: SLOTS }, (_, index) => (
            <span
              key={index}
              className={index < code.length ? "code__slot code__slot--filled" : "code__slot"}
            >
              {code[index] ?? ""}
            </span>
          ))}
        </div>

        <p className={error ? "code__message code__message--warn" : "code__message"} role="status">
          {error ?? "Code eingeben"}
        </p>

        <label className="gate-login__remember">
          <input
            type="checkbox"
            name="remember"
            checked={remember}
            onChange={(event) => setRemember(event.target.checked)}
          />
          <span>Dieses Gerät 30 Tage merken</span>
        </label>

        <div className="code__pad">
          {DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              className="code__key"
              onClick={() => press(digit)}
              aria-label={`Ziffer ${digit}`}
            >
              {digit}
            </button>
          ))}
          <button
            type="button"
            className="code__key code__key--quiet"
            onClick={() => setCode((current) => current.slice(0, -1))}
            aria-label="Letzte Ziffer löschen"
          >
            C
          </button>
          <button type="button" className="code__key" onClick={() => press("0")} aria-label="Ziffer 0">
            0
          </button>
          <button
            type="submit"
            className="code__key code__key--go"
            disabled={code.length < 4}
            aria-label="Code bestätigen"
          >
            OK
          </button>
        </div>
      </form>
    </div>
  );
}
