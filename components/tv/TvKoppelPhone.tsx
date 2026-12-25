"use client";

import Link from "next/link";
import { useState } from "react";
import { BrandLockup } from "@/components/brand";
import CodeEntry from "@/components/ui/CodeEntry";
import { PAIR_CODE_LENGTH, normalizePairCode } from "@/lib/tv/remote";
import "./koppel-phone.css";

/**
 * Koppeln am Handy: erst der Code vom TV (aus dem QR-Link schon eingetragen),
 * dann Anmeldung mit Face ID oder PIN, zuletzt bestätigen. Danach ist der TV
 * angemeldet und dieses Handy merkt sich die Verbindung.
 */
export default function TvKoppelPhone({
  step,
  initialCode,
  name,
}: {
  step: "login" | "confirm";
  initialCode: string;
  name?: string;
}) {
  const [code, setCode] = useState(normalizePairCode(initialCode));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = code.length === PAIR_CODE_LENGTH;

  const confirm = async () => {
    if (busy) return;
    if (!valid) {
      setError(`Der Code hat ${PAIR_CODE_LENGTH} Ziffern. Tippe alle ein.`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/tv/remote/pair", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ code }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error ?? "Das Koppeln hat nicht geklappt. Versuche es erneut.");
        return;
      }
      window.location.assign("/fernbedienung/steuern");
    } catch {
      setError("Keine Verbindung. Prüfe dein Netz und versuche es erneut.");
    } finally {
      setBusy(false);
    }
  };

  const codeField = (
    <label className="koppel__field">
      <span className="koppel__label">Code am TV</span>
      <input
        className="koppel__input"
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="one-time-code"
        maxLength={PAIR_CODE_LENGTH}
        value={code}
        onChange={(event) => {
          setError(null);
          setCode(normalizePairCode(event.target.value));
        }}
        aria-label={`Code am TV, ${code.length} von ${PAIR_CODE_LENGTH} Ziffern`}
      />
    </label>
  );

  return (
    <main className="koppel">
      <p className="koppel__brand">
        <BrandLockup markSize={24} />
      </p>

      {step === "login" ? (
        <>
          <h1 className="koppel__title">Mit dem TV verbinden</h1>
          {codeField}
          <CodeEntry message={error} redirectTo={valid ? `/koppeln?code=${code}` : "/koppeln"} />
        </>
      ) : (
        <>
          <h1 className="koppel__title">TV verbinden</h1>
          <p className="koppel__who">Angemeldet als {name ?? "du"}.</p>
          {codeField}
          {error ? (
            <p className="koppel__error" role="alert">
              {error}
            </p>
          ) : null}
          <button type="button" className="koppel__go" disabled={busy} onClick={() => void confirm()}>
            {busy ? "Verbinde …" : "Bestätigen"}
          </button>
          <Link className="koppel__link" href="/koppeln">
            Anderer Code
          </Link>
        </>
      )}
    </main>
  );
}
