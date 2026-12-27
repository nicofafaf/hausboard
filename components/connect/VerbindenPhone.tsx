"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import TvClock from "@/components/tv/TvClock";
import {
  CONNECT_CODE_LENGTH,
  CONNECT_ERROR_TEXT,
  connectErrorReason,
  normalizeConnectCode,
} from "@/lib/connect/code";
import "./connect.css";

interface BindingInfo {
  bound: boolean;
  title?: string;
  href?: string;
}

/**
 * Der eine Verbinden-Bereich am Handy: großes Codefeld, ein Knopf, kein Menü.
 * Der Code bestimmt das Ziel und die Rolle; danach bleibt das Handy für die
 * ganze Runde dran. QR-Codes öffnen diese Seite mit ?code=… und verbinden
 * sofort. Ein Knopf trennt vorzeitig.
 */
export default function VerbindenPhone({
  initialCode,
  auto,
  disconnected,
  viewerName,
}: {
  initialCode: string;
  auto: boolean;
  disconnected: boolean;
  viewerName: string;
}) {
  const [code, setCode] = useState(normalizeConnectCode(initialCode));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(
    disconnected ? "Die Verbindung wurde gelöst." : null,
  );
  const [binding, setBinding] = useState<BindingInfo>({ bound: false });
  const [ready, setReady] = useState(false);
  const autoDone = useRef(false);

  useEffect(() => {
    setReady(true);
  }, []);

  const loadBinding = useCallback(async () => {
    try {
      const res = await fetch("/api/connect/binding", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as BindingInfo;
      setBinding({ bound: data.bound === true, title: data.title, href: data.href });
    } catch {
      // Kein Netz: der Bereich bleibt benutzbar.
    }
  }, []);

  useEffect(() => {
    void loadBinding();
  }, [loadBinding]);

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

  const unbind = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await fetch("/api/connect/unbind", { method: "POST", cache: "no-store" });
    } catch {
      // Trotzdem aufräumen; die Bindung endet spätestens mit der Runde.
    }
    setBusy(false);
    setBinding({ bound: false });
    setError("Die Verbindung wurde gelöst.");
  };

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
          <p className="verbinden__kicker">{viewerName}</p>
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

          <button type="submit" className="verbinden__go" disabled={busy}>
            {busy ? "Verbinde …" : "Verbinden"}
          </button>

          {error ? (
            <p className="verbinden__error" role="alert">
              {error}
            </p>
          ) : null}
        </form>

        {binding.bound && binding.href ? (
          <section className="verbinden__bound" aria-label="Aktuelle Verbindung">
            <p className="verbinden__boundtext">
              Verbunden · <strong>{binding.title ?? "Runde"}</strong>
            </p>
            <div className="verbinden__actions">
              <Link className="verbinden__link" href={binding.href}>
                Öffnen
              </Link>
              <button
                type="button"
                className="verbinden__unbind"
                disabled={busy}
                onClick={() => void unbind()}
              >
                Trennen
              </button>
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
