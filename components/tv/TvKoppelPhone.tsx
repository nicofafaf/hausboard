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
import {
  forgetToken,
  getDeviceId,
  readTabToken,
  rememberBinding,
} from "@/lib/connect/device";
import "./koppel-phone.css";

/**
 * Fernbedienung verbinden: Der Code, der am TV unter /tv/koppeln steht, hat
 * vier Ziffern. Dieses Feld nimmt genau diesen Verbinden-Code an und löst ihn
 * über /api/connect/redeem ein; danach öffnet sich /fernbedienung/steuern.
 * Ein zweiter, fünfstelliger Kopplungscode existiert nicht mehr.
 */
export default function TvKoppelPhone({ initialCode = "" }: { initialCode?: string }) {
  const [code, setCode] = useState(normalizeConnectCode(initialCode));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const autoTried = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // W8 P4: sichtbarer Startfokus auf der Koppel-Seite (Code-Feld).
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const aktiv = document.activeElement;
      if (aktiv && aktiv !== document.body && aktiv !== document.documentElement) return;
      inputRef.current?.focus({ preventScroll: true });
    }, 80);
    return () => window.clearTimeout(timer);
  }, []);

  const valid = code.length === CONNECT_CODE_LENGTH;

  const confirm = useCallback(
    async (raw: string = code) => {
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
      const oldToken = readTabToken();
      try {
        const res = await fetch("/api/connect/redeem", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            code: value,
            deviceId: getDeviceId(),
            replaceToken: oldToken ?? undefined,
          }),
          cache: "no-store",
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          href?: string;
          error?: string;
          reason?: string | null;
          bindingToken?: string;
        } | null;
        if (!res.ok || !data?.ok || !data.href) {
          const key = connectErrorReason(res.status, data?.reason);
          setError(data?.error ?? CONNECT_ERROR_TEXT[key]);
          return;
        }
        if (data.bindingToken) {
          if (oldToken && oldToken !== data.bindingToken) forgetToken(oldToken);
          rememberBinding(data.bindingToken);
        }
        window.location.assign(data.href || "/fernbedienung/steuern");
      } catch {
        setError(CONNECT_ERROR_TEXT.offline);
      } finally {
        setBusy(false);
      }
    },
    [busy, code],
  );

  // Vier Ziffern genügen: sobald der Code vollständig ist, wird verbunden.
  useEffect(() => {
    if (!valid) {
      autoTried.current = false;
      return;
    }
    if (autoTried.current) return;
    autoTried.current = true;
    void confirm();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valid]);

  return (
    <main className="koppel">
      <header className="koppel__head">
        <p className="koppel__brand">
          <span className="koppel__mark" aria-hidden="true" />
          HAUSBOARD
        </p>
        <TvClock className="koppel__clock" />
      </header>

      <section className="koppel__hero">
        <p className="koppel__kicker">Fernbedienung</p>
        <h1 className="koppel__title">Mit dem TV verbinden</h1>
        <span className="koppel__rule" aria-hidden="true" />
        <p className="koppel__who">Gib den 4-stelligen Code vom TV ein.</p>
      </section>

      <section className="koppel__form">
        <label className="koppel__field">
          <span className="koppel__label">Code am TV</span>
          <input
            ref={inputRef}
            className="koppel__input"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            maxLength={CONNECT_CODE_LENGTH}
            value={code}
            autoFocus
            onChange={(event) => {
              setError(null);
              setCode(normalizeConnectCode(event.target.value));
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void confirm();
              }
            }}
            aria-label={`Code am TV, ${code.length} von ${CONNECT_CODE_LENGTH} Ziffern`}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "koppel-error" : undefined}
          />
        </label>

        {error ? (
          <p id="koppel-error" className="koppel__error" role="alert">
            {error}
          </p>
        ) : null}

        {error ? (
          <div className="koppel__aktionen">
            {error === CONNECT_ERROR_TEXT.offline ? (
              <button
                type="button"
                className="koppel__go"
                data-koppel-retry
                disabled={busy}
                onClick={() => void confirm()}
              >
                Nochmal versuchen
              </button>
            ) : null}
            {error === CONNECT_ERROR_TEXT.offline ? (
              <button
                type="button"
                className="koppel__again"
                data-koppel-reenter
                onClick={() => {
                  setError(null);
                  setCode("");
                  inputRef.current?.focus();
                }}
              >
                Code neu eingeben
              </button>
            ) : (
              <button
                type="button"
                className="koppel__go"
                data-koppel-reenter
                onClick={() => {
                  setError(null);
                  setCode("");
                  inputRef.current?.focus();
                }}
              >
                {error === CONNECT_ERROR_TEXT.locked || error === CONNECT_ERROR_TEXT.unauthenticated
                  ? "Neu verbinden"
                  : "Neuen Code eingeben"}
              </button>
            )}
          </div>
        ) : (
          <button
            type="button"
            className="koppel__go"
            disabled={busy}
            onClick={() => void confirm()}
          >
            {busy ? "Verbinde …" : "Verbinden"}
          </button>
        )}

        <Link className="koppel__link" href="/">
          Zur Startseite
        </Link>
      </section>
    </main>
  );
}
