"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import "./securityGate.css";

/**
 * Kurzzeitige Freigabe für Admin-Aktionen. Das Wort geht nur an die
 * Server-Route, wird dort geprüft und nie gespeichert oder geloggt.
 */
export default function SecurityGate({
  compact = false,
  hasPhrase = true,
}: {
  compact?: boolean;
  hasPhrase?: boolean;
}) {
  const router = useRouter();
  const [phrase, setPhrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const response = await fetch("/api/security/unlock", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phrase }),
      });
      const data = (await response.json().catch(() => null)) as { error?: string } | null;
      if (!response.ok) {
        setError(data?.error ?? "Das Sicherheitswort stimmt nicht.");
        setPhrase("");
        return;
      }
      setPhrase("");
      router.refresh();
    } catch {
      setError("Die Prüfung hat nicht geklappt. Bitte noch einmal.");
    } finally {
      setBusy(false);
    }
  };

  const body = (
    <div className={compact ? "security-gate security-gate--compact" : "security-gate"}>
      <p className="security-gate__eyebrow">Admin-Bereich</p>
      <h2 className="security-gate__title" id="security-gate-title">
        Sicherheitswort
      </h2>
      {hasPhrase ? (
        <>
          <p className="security-gate__lead">
            Bitte das Sicherheitswort eingeben. Es gilt 15 Minuten für diese Sitzung.
          </p>
          <form className="security-gate__form" onSubmit={submit}>
            <label className="security-gate__field">
              <span>Sicherheitswort</span>
              <input
                type="password"
                value={phrase}
                onChange={(event) => setPhrase(event.target.value)}
                autoComplete="current-password"
                minLength={12}
                maxLength={64}
                required
                autoFocus={!compact}
              />
            </label>
            <button type="submit" className="btn" disabled={busy || phrase.length < 12}>
              {busy ? "Prüfen …" : "Freigeben"}
            </button>
          </form>
          {error ? (
            <p className="security-gate__error" role="alert">
              {error}
            </p>
          ) : null}
        </>
      ) : (
        <>
          <p className="security-gate__lead">
            Für Admin-Aktionen fehlt noch ein Sicherheitswort. Setze es zuerst unter
            Einstellungen → Personen → Dein Zugang.
          </p>
          <Link className="btn" href="/einstellungen">
            Zu den Einstellungen
          </Link>
        </>
      )}
    </div>
  );

  if (compact) return body;

  return (
    <div className="security-gate__backdrop" role="dialog" aria-modal="true" aria-labelledby="security-gate-title">
      {body}
      <Link className="security-gate__back" href="/einstellungen">
        Zurück zu den Einstellungen
      </Link>
    </div>
  );
}
