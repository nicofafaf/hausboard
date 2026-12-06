"use client";

import { useEffect, useRef, useState } from "react";
import { enterCodeAction } from "@/lib/authActions";

const DIGITS = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const SLOTS = 6;

/**
 * Große Zifferntastatur: am Handy mit dem Daumen, am TV mit der Fernbedienung
 * (Ziffern, Backspace, Enter) bedienbar. Fokus ist sichtbar, Abstände groß.
 */
export default function CodeEntry({ message }: { message: string | null }) {
  const [code, setCode] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^\d$/.test(event.key)) {
        event.preventDefault();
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
        formRef.current?.requestSubmit();
        return;
      }
      if (event.key === "Escape") setCode("");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const press = (digit: string) => setCode((current) => (current.length >= SLOTS ? current : current + digit));

  return (
    <form ref={formRef} action={enterCodeAction} className="code">
      <input type="hidden" name="code" value={code} />
      <div className="code__display" aria-live="polite" aria-label={`${code.length} von 4 bis 6 Ziffern`}>
        {Array.from({ length: SLOTS }, (_, index) => (
          <span
            key={index}
            className={index < code.length ? "code__slot code__slot--filled" : "code__slot"}
          >
            {code[index] ?? ""}
          </span>
        ))}
      </div>

      <p className={message ? "code__message code__message--warn" : "code__message"} role="status">
        {message ?? "Code eingeben"}
      </p>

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
          ⌫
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
          ✓
        </button>
      </div>
    </form>
  );
}
