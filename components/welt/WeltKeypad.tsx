"use client";

import { useEffect, useRef, useState } from "react";
import { weltJoinAction } from "@/lib/weltActions";

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

/** Zifferntastatur für den Raumcode – groß, einhändig, mit Tastaturbedienung. */
export default function WeltKeypad({
  isGuest,
  error,
}: {
  isGuest: boolean;
  error?: string;
}) {
  const [code, setCode] = useState("");
  const [name, setName] = useState("Gast");
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (/^\d$/.test(event.key)) {
        setCode((current) => (current + event.key).slice(0, 4));
      } else if (event.key === "Backspace") {
        setCode((current) => current.slice(0, -1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const press = (digit: string) => setCode((current) => (current + digit).slice(0, 4));

  return (
    <form ref={form} action={weltJoinAction} className="welt-join">
      <input type="hidden" name="code" value={code} />
      <p className="welt-join__label" id="welt-code-label">
        Raumcode
      </p>
      <p className="welt-join__code" aria-live="polite" aria-labelledby="welt-code-label">
        {code.padEnd(4, "·").split("").join(" ")}
      </p>

      {isGuest ? (
        <label className="welt-join__name">
          <span>Name am TV</span>
          <input
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={20}
            autoComplete="off"
          />
        </label>
      ) : null}

      {error === "code" ? (
        <p className="welt-notice" role="alert">
          Diesen Raum gibt es nicht (mehr). Bitte am TV nachsehen.
        </p>
      ) : null}
      {error === "voll" ? (
        <p className="welt-notice" role="alert">
          Die Bühne ist voll oder die Runde läuft schon.
        </p>
      ) : null}
      {error === "gesperrt" ? (
        <p className="welt-notice" role="alert">
          Zu viele Versuche. Bitte kurz warten und den Code am TV nachsehen.
        </p>
      ) : null}

      <div className="welt-keypad" role="group" aria-label="Ziffern">
        {KEYS.map((digit) => (
          <button
            key={digit}
            type="button"
            className="welt-key"
            onClick={() => press(digit)}
            aria-label={`Ziffer ${digit}`}
          >
            {digit}
          </button>
        ))}
        <button
          type="button"
          className="welt-key welt-key--quiet"
          onClick={() => setCode((current) => current.slice(0, -1))}
          aria-label="Letzte Ziffer löschen"
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 6h10a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-6-6z" />
            <path d="M12 10l4 4M16 10l-4 4" />
          </svg>
        </button>
        <button
          type="button"
          className="welt-key"
          onClick={() => press("0")}
          aria-label="Ziffer 0"
        >
          0
        </button>
        <button
          type="submit"
          className="welt-key welt-key--go"
          disabled={code.length !== 4}
          aria-label="Beitreten"
        >
          Los
        </button>
      </div>

      <p className="welt-join__hint">
        Der Code steht groß am TV. Vier Ziffern, keine App, kein Konto.
      </p>
    </form>
  );
}
