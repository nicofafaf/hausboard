"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import {
  deletePasskeyAction,
  resetSecurityPhraseAction,
  setSecurityPhraseAction,
  signOutDeviceAction,
  type PhraseState,
  type RecoveryState,
} from "@/lib/security/actions";
import "./passkeySettings.css";

type PasskeyRow = {
  id: string;
  label: string;
  createdAt: string;
  lastUsedAt: string | null;
};

type DeviceRow = {
  id: string;
  deviceName: string | null;
  lastUsedAt: string;
  remembered: boolean;
};

function dateTime(iso: string | null): string {
  if (!iso) return "noch nie";
  return new Date(iso).toLocaleString("de-DE", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Berlin",
  });
}

export default function PasskeySettings({
  personName,
  passkeys,
  devices,
  hasPhrase,
  phraseSetAt,
}: {
  personName: string;
  passkeys: PasskeyRow[];
  devices: DeviceRow[];
  hasPhrase: boolean;
  phraseSetAt: string | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [label, setLabel] = useState("");
  const [phraseState, phraseAction, phrasePending] = useActionState<PhraseState, FormData>(
    setSecurityPhraseAction,
    null,
  );
  const [recoveryState, recoveryAction, recoveryPending] = useActionState<RecoveryState, FormData>(
    resetSecurityPhraseAction,
    null,
  );

  const registerPasskey = async () => {
    setMessage(null);
    if (typeof window === "undefined" || !window.PublicKeyCredential) {
      setMessage("Dieses Gerät bietet Face ID nicht an. Der PIN bleibt.");
      return;
    }
    setBusy(true);
    try {
      const optionsResponse = await fetch("/api/passkeys/options/register", { method: "POST" });
      if (!optionsResponse.ok) throw new Error("options");
      const { options, challengeId } = (await optionsResponse.json()) as {
        options: Parameters<typeof import("@simplewebauthn/browser").startRegistration>[0]["optionsJSON"];
        challengeId: string;
      };
      const { startRegistration } = await import("@simplewebauthn/browser");
      const response = await startRegistration({ optionsJSON: options });
      const verify = await fetch("/api/passkeys/verify/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ challengeId, response, label }),
      });
      if (!verify.ok) {
        const data = (await verify.json().catch(() => null)) as { error?: string } | null;
        setMessage(data?.error ?? "Das Einrichten hat nicht geklappt.");
        return;
      }
      setLabel("");
      setMessage("Face ID ist eingerichtet.");
      router.refresh();
    } catch {
      setMessage("Das Einrichten wurde abgebrochen. Der PIN bleibt gültig.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="zugang">
      <div className="zugang__head">
        <div>
          <h3 className="zugang__title">Dein Zugang</h3>
          <p className="zugang__meta">Face ID, Geräte und Sicherheitswort für {personName}.</p>
        </div>
      </div>

      <section className="zugang__block" aria-labelledby="passkey-title">
        <h4 className="zugang__subtitle" id="passkey-title">
          Face ID
        </h4>
        <p className="zugang__hint">
          Mehrere Geräte möglich. Der Schlüssel bleibt auf dem Gerät, hier liegt nur der
          öffentliche Teil.
        </p>

        {passkeys.length > 0 ? (
          <ul className="zugang__list">
            {passkeys.map((passkey) => (
              <li key={passkey.id} className="zugang__row">
                <span className="zugang__main">
                  <strong>{passkey.label}</strong>
                  <span className="zugang__small">
                    eingerichtet {dateTime(passkey.createdAt)} · zuletzt genutzt{" "}
                    {dateTime(passkey.lastUsedAt)}
                  </span>
                </span>
                <form action={deletePasskeyAction}>
                  <input type="hidden" name="id" value={passkey.id} />
                  <button type="submit" className="btn btn--quiet zugang__smallbtn">
                    Löschen
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="zugang__empty">Noch kein Face ID auf diesem Konto.</p>
        )}

        <div className="zugang__register">
          <label className="zugang__field">
            <span>Name des Geräts (optional)</span>
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder="z. B. iPhone Nico"
              maxLength={40}
            />
          </label>
          <button
            type="button"
            className="btn"
            onClick={registerPasskey}
            disabled={busy}
          >
            {busy ? "Face ID fragt …" : "Face ID einrichten"}
          </button>
        </div>
        {message ? (
          <p className="zugang__message" role="status">
            {message}
          </p>
        ) : null}
      </section>

      <section className="zugang__block" aria-labelledby="devices-title">
        <h4 className="zugang__subtitle" id="devices-title">
          Angemeldete Geräte
        </h4>
        {devices.length === 0 ? (
          <p className="zugang__empty">Keine aktive Sitzung.</p>
        ) : (
          <ul className="zugang__list">
            {devices.map((device) => (
              <li key={device.id} className="zugang__row">
                <span className="zugang__main">
                  <strong>{device.deviceName ?? "Gerät"}</strong>
                  <span className="zugang__small">
                    zuletzt {dateTime(device.lastUsedAt)} ·{" "}
                    {device.remembered ? "90 Tage gemerkt" : "30 Tage"}
                  </span>
                </span>
                <form action={signOutDeviceAction}>
                  <input type="hidden" name="id" value={device.id} />
                  <button type="submit" className="btn btn--quiet zugang__smallbtn">
                    Abmelden
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="zugang__block" aria-labelledby="phrase-title">
        <h4 className="zugang__subtitle" id="phrase-title">
          Sicherheitswort
        </h4>
        <p className="zugang__hint">
          Nur für Admin-Sachen: Zurücksetzen, Rollen, fremde Codes, Sicherung
          wiederherstellen. Nicht beim Anmelden. 12 bis 64 Zeichen, Leerzeichen
          und Umlaute sind erlaubt.
        </p>
        {hasPhrase ? (
          <p className="zugang__small">
            Gesetzt am {dateTime(phraseSetAt)}. Das Wort wird nie angezeigt.
          </p>
        ) : (
          <p className="zugang__message">Noch kein Sicherheitswort gesetzt.</p>
        )}

        <form action={phraseAction} className="zugang__form">
          {hasPhrase ? (
            <label className="zugang__field">
              <span>Bisheriges Sicherheitswort</span>
              <input
                type="password"
                name="currentPhrase"
                autoComplete="current-password"
                required
                maxLength={64}
              />
            </label>
          ) : null}
          <label className="zugang__field">
            <span>{hasPhrase ? "Neues Sicherheitswort" : "Sicherheitswort"}</span>
            <input
              type="password"
              name="phrase"
              autoComplete="new-password"
              minLength={12}
              maxLength={64}
              required
            />
          </label>
          <label className="zugang__field">
            <span>Wiederholen</span>
            <input
              type="password"
              name="repeat"
              autoComplete="new-password"
              minLength={12}
              maxLength={64}
              required
            />
          </label>
          <button type="submit" className="btn" disabled={phrasePending}>
            {phrasePending ? "Speichern …" : hasPhrase ? "Sicherheitswort ändern" : "Sicherheitswort setzen"}
          </button>
        </form>

        {phraseState?.ok ? (
          <div className="zugang__recovery" role="status">
            <p>
              <strong>Notfall-Code – nur jetzt sichtbar.</strong> Einmal notieren. Er setzt
              das Sicherheitswort zurück.
            </p>
            <code>{phraseState.recoveryCode}</code>
          </div>
        ) : null}
        {phraseState && !phraseState.ok ? (
          <p className="zugang__error" role="alert">
            {phraseState.error}
          </p>
        ) : null}

        <details className="zugang__details">
          <summary>Mit Notfall-Code zurücksetzen</summary>
          <form action={recoveryAction} className="zugang__form">
            <label className="zugang__field">
              <span>Notfall-Code</span>
              <input name="recoveryCode" autoComplete="one-time-code" required maxLength={40} />
            </label>
            <label className="zugang__field">
              <span>Neues Sicherheitswort</span>
              <input
                type="password"
                name="phrase"
                autoComplete="new-password"
                minLength={12}
                maxLength={64}
                required
              />
            </label>
            <label className="zugang__field">
              <span>Wiederholen</span>
              <input
                type="password"
                name="repeat"
                autoComplete="new-password"
                minLength={12}
                maxLength={64}
                required
              />
            </label>
            <button type="submit" className="btn btn--quiet" disabled={recoveryPending}>
              {recoveryPending ? "Prüfen …" : "Zurücksetzen"}
            </button>
          </form>
          {recoveryState?.ok ? (
            <div className="zugang__recovery" role="status">
              <p>
                <strong>Neuer Notfall-Code – nur jetzt sichtbar.</strong>
              </p>
              <code>{recoveryState.recoveryCode}</code>
            </div>
          ) : null}
          {recoveryState && !recoveryState.ok ? (
            <p className="zugang__error" role="alert">
              {recoveryState.error}
            </p>
          ) : null}
        </details>
      </section>
    </div>
  );
}
