"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, PrimaerKnopf, SekundaerKnopf } from "@/components/ui/hb";
import {
  deletePasskeyAction,
  resetSecurityPhraseAction,
  setSecurityPhraseAction,
  signOutDeviceAction,
  type PhraseState,
  type RecoveryState,
} from "@/lib/security/actions";
import { useSprache } from "@/components/i18n/useSprache";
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

function dateTime(iso: string | null, en = false): string {
  if (!iso) return en ? "never" : "noch nie";
  return new Date(iso).toLocaleString(en ? "en-GB" : "de-DE", {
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
  const sprache = useSprache();
  const en = sprache === "en";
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
      setMessage(en ? "This device does not offer Face ID. The PIN stays." : "Dieses Gerät bietet Face ID nicht an. Der PIN bleibt.");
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
        setMessage(data?.error ?? (en ? "Setup did not work." : "Das Einrichten hat nicht geklappt."));
        return;
      }
      setLabel("");
      setMessage(en ? "Face ID is set up." : "Face ID ist eingerichtet.");
      router.refresh();
    } catch {
      setMessage(en ? "Setup was cancelled. The PIN stays valid." : "Das Einrichten wurde abgebrochen. Der PIN bleibt gültig.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="zugang">
      <div className="zugang__head">
        <div>
          <h3 className="zugang__title">{en ? "Your access" : "Dein Zugang"}</h3>
          <p className="zugang__meta">
            {en ? `Face ID, devices and security word for ${personName}.` : `Face ID, Geräte und Sicherheitswort für ${personName}.`}
          </p>
        </div>
      </div>

      <section className="zugang__block" aria-labelledby="passkey-title">
        <h4 className="zugang__subtitle" id="passkey-title">
          Face ID
        </h4>
        <p className="zugang__hint">
          {en
            ? "Several devices possible. The key stays on the device, only the public part is here."
            : "Mehrere Geräte möglich. Der Schlüssel bleibt auf dem Gerät, hier liegt nur der öffentliche Teil."}
        </p>

        {passkeys.length > 0 ? (
          <ul className="zugang__list">
            {passkeys.map((passkey) => (
              <li key={passkey.id} className="zugang__row">
                <span className="zugang__main">
                  <strong>{passkey.label}</strong>
                  <span className="zugang__small">
                    {en ? "set up" : "eingerichtet"} {dateTime(passkey.createdAt, en)} · {en ? "last used" : "zuletzt genutzt"}{" "}
                    {dateTime(passkey.lastUsedAt, en)}
                  </span>
                </span>
                <form action={deletePasskeyAction}>
                  <input type="hidden" name="id" value={passkey.id} />
                  <SekundaerKnopf type="submit" className="zugang__smallbtn">
                    {en ? "Delete" : "Löschen"}
                  </SekundaerKnopf>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="zugang__empty">{en ? "No Face ID on this account yet." : "Noch kein Face ID auf diesem Konto."}</p>
        )}

        <div className="zugang__register">
          <label className="zugang__field">
            <span>{en ? "Device name (optional)" : "Name des Geräts (optional)"}</span>
            <input
              value={label}
              onChange={(event) => setLabel(event.target.value)}
              placeholder={en ? "e.g. iPhone Nico" : "z. B. iPhone Nico"}
              maxLength={40}
            />
          </label>
          <PrimaerKnopf type="button" onClick={registerPasskey} disabled={busy}>
            {busy ? (en ? "Face ID asks" : "Face ID fragt") : en ? "Set up Face ID" : "Face ID einrichten"}
          </PrimaerKnopf>
        </div>
        {message ? (
          <p className="zugang__message" role="status">
            {message}
          </p>
        ) : null}
      </section>

      <section className="zugang__block" aria-labelledby="devices-title">
        <h4 className="zugang__subtitle" id="devices-title">
          {en ? "Signed-in devices" : "Angemeldete Geräte"}
        </h4>
        {devices.length === 0 ? (
          <p className="zugang__empty">{en ? "No active session." : "Keine aktive Sitzung."}</p>
        ) : (
          <ul className="zugang__list">
            {devices.map((device) => (
              <li key={device.id} className="zugang__row">
                <span className="zugang__main">
                  <strong>{device.deviceName ?? (en ? "Device" : "Gerät")}</strong>
                  <span className="zugang__small">
                    {en ? "last" : "zuletzt"} {dateTime(device.lastUsedAt, en)} · {en ? "30 days" : "30 Tage"}
                  </span>
                </span>
                <form action={signOutDeviceAction}>
                  <input type="hidden" name="id" value={device.id} />
                  <SekundaerKnopf type="submit" className="zugang__smallbtn">
                    {en ? "Sign out" : "Abmelden"}
                  </SekundaerKnopf>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="zugang__block" aria-labelledby="phrase-title">
        <h4 className="zugang__subtitle" id="phrase-title">
          {en ? "Security word" : "Sicherheitswort"}
        </h4>
        <p className="zugang__hint">
          {en
            ? "Only for admin actions: reset, roles, other codes, restore backup. Not at sign-in. 12 to 64 characters, spaces allowed."
            : "Nur für Admin-Sachen: Zurücksetzen, Rollen, fremde Codes, Sicherung wiederherstellen. Nicht beim Anmelden. 12 bis 64 Zeichen, Leerzeichen und Umlaute sind erlaubt."}
        </p>
        {hasPhrase ? (
          <p className="zugang__small">
            {en ? `Set on ${dateTime(phraseSetAt, en)}. The word is never shown.` : `Gesetzt am ${dateTime(phraseSetAt)}. Das Wort wird nie angezeigt.`}
          </p>
        ) : (
          <p className="zugang__message">{en ? "No security word set yet." : "Noch kein Sicherheitswort gesetzt."}</p>
        )}

        <form action={phraseAction} className="zugang__form">
          {hasPhrase ? (
            <label className="zugang__field">
              <span>{en ? "Current security word" : "Bisheriges Sicherheitswort"}</span>
              <input type="password" name="currentPhrase" autoComplete="current-password" required maxLength={64} />
            </label>
          ) : null}
          <label className="zugang__field">
            <span>
              {en
                ? hasPhrase
                  ? "New security word"
                  : "Security word"
                : hasPhrase
                  ? "Neues Sicherheitswort"
                  : "Sicherheitswort"}
            </span>
            <input type="password" name="phrase" autoComplete="new-password" minLength={12} maxLength={64} required />
          </label>
          <label className="zugang__field">
            <span>{en ? "Repeat" : "Wiederholen"}</span>
            <input type="password" name="repeat" autoComplete="new-password" minLength={12} maxLength={64} required />
          </label>
          <PrimaerKnopf type="submit" disabled={phrasePending}>
            {phrasePending
              ? en
                ? "Saving"
                : "Wird gespeichert"
              : en
                ? hasPhrase
                  ? "Change security word"
                  : "Set security word"
                : hasPhrase
                  ? "Sicherheitswort ändern"
                  : "Sicherheitswort setzen"}
          </PrimaerKnopf>
        </form>

        {phraseState?.ok ? (
          <div className="zugang__recovery" role="status">
            <p>
              <strong>{en ? "Recovery code – only visible now." : "Notfall-Code – nur jetzt sichtbar."}</strong>{" "}
              {en ? "Write it down once. It resets the security word." : "Einmal notieren. Er setzt das Sicherheitswort zurück."}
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
          <summary>{en ? "Reset with recovery code" : "Mit Notfall-Code zurücksetzen"}</summary>
          <form action={recoveryAction} className="zugang__form">
            <label className="zugang__field">
              <span>{en ? "Recovery code" : "Notfall-Code"}</span>
              <input name="recoveryCode" autoComplete="one-time-code" required maxLength={40} />
            </label>
            <label className="zugang__field">
              <span>{en ? "New security word" : "Neues Sicherheitswort"}</span>
              <input type="password" name="phrase" autoComplete="new-password" minLength={12} maxLength={64} required />
            </label>
            <label className="zugang__field">
              <span>{en ? "Repeat" : "Wiederholen"}</span>
              <input type="password" name="repeat" autoComplete="new-password" minLength={12} maxLength={64} required />
            </label>
            <SekundaerKnopf type="submit" disabled={recoveryPending}>
              {recoveryPending ? (en ? "Checking" : "Wird geprüft") : en ? "Reset" : "Zurücksetzen"}
            </SekundaerKnopf>
          </form>
          {recoveryState?.ok ? (
            <div className="zugang__recovery" role="status">
              <p>
                <strong>{en ? "New recovery code – only visible now." : "Neuer Notfall-Code – nur jetzt sichtbar."}</strong>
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
