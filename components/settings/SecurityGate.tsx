"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Fehler, Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import { useSprache } from "@/components/i18n/useSprache";
import { sFuer } from "@/lib/i18n/ui";
import type { Sprache } from "@/lib/i18n/texte";
import "./securityGate.css";

/**
 * Kurzzeitige Freigabe für Admin-Aktionen. Das Wort geht nur an die
 * Server-Route, wird dort geprüft und nie gespeichert oder geloggt.
 * W9 P1: Die Sprache kommt vom Server als Prop, damit das Overlay schon
 * beim ersten Laden richtig aussieht (kein Umspringen nach der Hydration).
 */
export default function SecurityGate({
  compact = false,
  hasPhrase = true,
  sprache: fest,
}: {
  compact?: boolean;
  hasPhrase?: boolean;
  sprache?: Sprache;
}) {
  const router = useRouter();
  const sprache = useSprache(fest);
  const s = sFuer(sprache);
  const [phrase, setPhrase] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const backdropRef = useRef<HTMLDivElement>(null);

  // W8 P4: sichtbarer Startfokus im Overlay (Eingabe oder erster Knopf).
  useEffect(() => {
    if (compact) return;
    const root = backdropRef.current;
    if (!root) return;
    const ziel =
      root.querySelector<HTMLElement>("input:not([disabled]), a[href], button:not([disabled])") ?? root;
    ziel.focus({ preventScroll: true });
  }, [compact]);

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
        setError(data?.error ?? s("Das Sicherheitswort stimmt nicht."));
        setPhrase("");
        return;
      }
      setPhrase("");
      router.refresh();
    } catch {
      setError(s("Die Prüfung hat nicht geklappt. Versuche es erneut."));
    } finally {
      setBusy(false);
    }
  };

  const body = (
    <div className={compact ? "security-gate security-gate--compact" : "security-gate"}>
      <p className="security-gate__eyebrow">{s("Admin-Bereich")}</p>
      <h2 className="security-gate__title" id="security-gate-title">
        {s("Sicherheitswort")}
      </h2>
      {hasPhrase ? (
        <>
          <p className="security-gate__lead">
            {s("Gib das Sicherheitswort ein. Es gilt 15 Minuten für diese Sitzung.")}
          </p>
          <form className="security-gate__form" onSubmit={submit}>
            <label className="security-gate__field">
              <span>{s("Sicherheitswort")}</span>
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
              {busy ? s("Wird geprüft") : s("Freigeben")}
            </PrimaerKnopf>
          </form>
          {error ? <Fehler title={s("Sicherheitswort nicht angenommen.")} text={error} /> : null}
        </>
      ) : (
        <>
          <p className="security-gate__lead">
            {s("Für Admin-Aktionen fehlt noch ein Sicherheitswort. Setze es zuerst unter Einstellungen › Personen › Dein Zugang.")}
          </p>
          <PrimaerKnopf href="/einstellungen">
            <Icon name="settings" size={18} /> {s("Zu den Einstellungen")}
          </PrimaerKnopf>
        </>
      )}
    </div>
  );

  if (compact) return body;

  return (
    <div ref={backdropRef} className="security-gate__backdrop" role="dialog" aria-modal="true" aria-labelledby="security-gate-title" tabIndex={-1}>
      {body}
      {hasPhrase ? (
        <SekundaerKnopf href="/einstellungen" className="security-gate__back">
          {s("Zurück zu den Einstellungen")}
        </SekundaerKnopf>
      ) : null}
    </div>
  );
}
