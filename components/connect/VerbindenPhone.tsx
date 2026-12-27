"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import TvClock from "@/components/tv/TvClock";
import {
  CONNECT_CODE_LENGTH,
  CONNECT_ERROR_TEXT,
  connectErrorReason,
  normalizeConnectCode,
} from "@/lib/connect/code";
import { APP_VERSION_LABEL } from "@/lib/version";
import "./connect.css";

/**
 * Der eine Verbinden-Bereich am Handy: ein großes Codefeld, sonst nichts.
 * Vier Ziffern genügen – der Code vom TV bestimmt das Ziel, danach ist das
 * Handy sofort in der passenden Ansicht. QR-Codes öffnen diese Seite mit
 * ?code=… und verbinden ohne Tippen.
 */
export default function VerbindenPhone({
  initialCode,
  auto,
  disconnected,
}: {
  initialCode: string;
  auto: boolean;
  disconnected: boolean;
}) {
  const [code, setCode] = useState(normalizeConnectCode(initialCode));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    disconnected ? "Die Verbindung wurde gelöst." : null,
  );
  const [ready, setReady] = useState(false);
  const autoDone = useRef(false);

  useEffect(() => {
    setReady(true);
  }, []);

  const submit = useCallback(async (raw: string) => {
    if (busy) return;
    const value = normalizeConnectCode(raw);
    if (value.length === 0) {
      setError(CONNECT_ERROR_TEXT.empty);
      return;
    }
    if (value.length < CONNECT_CODE_LENGTH) {
      setError(CONNECT_ERROR_TEXT.incomplete);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/connect/redeem", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code: value }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        href?: string;
        error?: string;
        reason?: string | null;
      } | null;
      if (!res.ok || !data?.ok || !data.href) {
        const key = connectErrorReason(res.status, data?.reason);
        setError(data?.error ?? CONNECT_ERROR_TEXT[key]);
        setBusy(false);
        return;
      }
      window.location.assign(data.href);
    } catch {
      setError(CONNECT_ERROR_TEXT.offline);
      setBusy(false);
    }
  }, [busy]);

  // QR-Code am TV: Code ist schon in der Adresse und verbindet sofort.
  useEffect(() => {
    if (!auto || autoDone.current) return;
    if (normalizeConnectCode(initialCode).length !== CONNECT_CODE_LENGTH) return;
    autoDone.current = true;
    void submit(initialCode);
  }, [auto, initialCode, submit]);

  return (
    <main className="verbinden" data-verbinden-ready={ready ? "true" : "false"}>
      <div className="verbinden__inner">
        <header className="verbinden__head">
          <p className="verbinden__brand">
            <span className="verbinden__mark" aria-hidden="true" />
            HAUSBOARD
          </p>
          <TvClock className="verbinden__clock" />
        </header>

        <section>
          <h1 className="verbinden__title">Verbinden</h1>
          <span className="verbinden__rule" aria-hidden="true" />
        </section>

        <form
          className="verbinden__form"
          action="/verbinden"
          method="get"
          onSubmit={(event) => {
            event.preventDefault();
            void submit(code);
          }}
        >
          <label className="verbinden__label" htmlFor="verbinden-code">
            Code
            <input
              id="verbinden-code"
              name="code"
              className="verbinden__input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="one-time-code"
              maxLength={CONNECT_CODE_LENGTH}
              value={code}
              autoFocus
              placeholder="0000"
              aria-label={`Code am TV, ${code.length} von ${CONNECT_CODE_LENGTH} Ziffern`}
              onChange={(event) => {
                setError(null);
                const next = normalizeConnectCode(event.target.value);
                setCode(next);
                // Vier Ziffern: sofort verbinden, ohne zusätzlichen Tipp.
                if (next.length === CONNECT_CODE_LENGTH) void submit(next);
              }}
            />
          </label>

          {busy ? (
            <p className="verbinden__status" role="status">
              Verbinde …
            </p>
          ) : null}

          {error ? (
            <p className="verbinden__error" role="alert">
              {error}
            </p>
          ) : null}
        </form>

        <p className="verbinden__version" data-app-version>
          {APP_VERSION_LABEL}
        </p>
      </div>
    </main>
  );
}
