"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Fehler, Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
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
      setError("Die Prüfung hat nicht geklappt. Versuche es erneut.");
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
            Gib das Sicherheitswort ein. Es gilt 15 Minuten für diese Sitzung.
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
            <PrimaerKnopf type="submit" disabled={busy || phrase.length < 12}>
              {busy ? "Wird geprüft" : "Freigeben"}
            </PrimaerKnopf>
          </form>
          {error ? <Fehler title="Sicherheitswort nicht angenommen." text={error} /> : null}
        </>
      ) : (
        <>
          <p className="security-gate__lead">
            Für Admin-Aktionen fehlt noch ein Sicherheitswort. Setze es zuerst unter
            Einstellungen <Icon name="chevron-right" size={16} /> Personen <Icon name="chevron-right" size={16} /> Dein Zugang.
          </p>
          <PrimaerKnopf href="/einstellungen">
            <Icon name="settings" size={18} /> Zu den Einstellungen
          </PrimaerKnopf>
        </>
      )}
    </div>
  );

  if (compact) return body;

  return (
    <div className="security-gate__backdrop" role="dialog" aria-modal="true" aria-labelledby="security-gate-title">
      {body}
      {hasPhrase ? (
        <SekundaerKnopf href="/einstellungen" className="security-gate__back">
          Zurück zu den Einstellungen
        </SekundaerKnopf>
      ) : null}
    </div>
  );
}
