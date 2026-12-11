"use client";

import { useEffect, useState } from "react";

type PushState = "loading" | "unconfigured" | "unsupported" | "ios" | "off" | "on" | "denied" | "error";

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const output = new Uint8Array(rawData.length);
  for (let index = 0; index < rawData.length; index += 1) {
    output[index] = rawData.charCodeAt(index);
  }
  return output;
}

function isIosDevice(): boolean {
  return /iPad|iPhone|iPod/.test(navigator.userAgent);
}

/**
 * Schaltet Web-Push für genau dieses Gerät. Die eigentliche Nachricht kommt
 * vom Server; hier wird nur das Abo angelegt oder entfernt.
 */
export default function PushToggle({ publicKey }: { publicKey: string | null }) {
  const [state, setState] = useState<PushState>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey) {
      setState("unconfigured");
      return;
    }
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      setState("unsupported");
      return;
    }

    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
    if (isIosDevice() && !standalone) {
      setState("ios");
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        await navigator.serviceWorker.register("/sw.js");
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.getSubscription();
        if (cancelled) return;
        if (Notification.permission === "denied") {
          setState("denied");
        } else {
          setState(subscription ? "on" : "off");
        }
      } catch {
        if (!cancelled) setState("error");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [publicKey]);

  const enable = async () => {
    if (!publicKey) return;
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "off");
        setMessage("Ohne Benachrichtigungs-Erlaubnis kann HausBoard nicht erinnern.");
        return;
      }

      await navigator.serviceWorker.register("/sw.js");
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const response = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(subscription.toJSON()),
      });
      if (!response.ok) {
        await subscription.unsubscribe().catch(() => undefined);
        throw new Error("Das Gerät konnte nicht angemeldet werden.");
      }
      setState("on");

      const saved = (await response.json().catch(() => null)) as { id?: string } | null;
      const test = await fetch("/api/push/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: saved?.id }),
      })
        .then((result) => result.json().catch(() => null))
        .catch(() => null);
      setMessage(
        test?.ok
          ? "Testmeldung gesendet."
          : `Testmeldung nicht zugestellt${test?.error ? `: ${test.error}` : "."}`,
      );
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : "Das hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  };

  const disable = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.getSubscription();
      if (subscription) {
        const response = await fetch("/api/push/unsubscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: subscription.endpoint }),
        });
        if (!response.ok) throw new Error("Das Abo konnte nicht entfernt werden.");
        await subscription.unsubscribe();
      }
      setState("off");
      setMessage("Dieses Gerät bekommt keine Erinnerungen mehr.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Das hat nicht geklappt.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel push">
      <p className="eyebrow">Benachrichtigungen</p>
      <h2 className="panel__title">Erinnerungen auf diesem Gerät</h2>
      <p className="panel__meta">Höchstens einmal pro Tag und Anlass. Ohne Aufgabentitel.</p>

      <div className="push__status" aria-live="polite">
        {state === "loading" ? <p className="push__line">Prüfe dieses Gerät …</p> : null}
        {state === "unconfigured" ? (
          <p className="push__line">Push ist auf dem Server noch nicht eingerichtet.</p>
        ) : null}
        {state === "unsupported" ? (
          <p className="push__line">
            Dieser Browser kann keine Push-Nachrichten empfangen. Auf dem Handy funktioniert es
            in der installierten HausBoard-App.
          </p>
        ) : null}
        {state === "ios" ? (
          <p className="push__line">Teilen → Zum Home-Bildschirm. Dann hier einschalten.</p>
        ) : null}
        {state === "denied" ? (
          <p className="push__line">
            Benachrichtigungen sind für diese Seite blockiert. Erlaube sie in den
            Browser-Einstellungen und lade die Seite neu.
          </p>
        ) : null}
        {state === "error" ? (
          <p className="push__line">Das Gerät konnte nicht geprüft werden.</p>
        ) : null}
        {state === "on" ? (
          <p className="push__line push__line--on">Dieses Gerät ist angemeldet.</p>
        ) : null}
        {state === "off" ? (
          <p className="push__line">Dieses Gerät ist noch nicht angemeldet.</p>
        ) : null}
        {message ? <p className="push__hint">{message}</p> : null}
      </div>

      {state === "off" || state === "on" ? (
        <button
          type="button"
          className={`btn ${state === "on" ? "btn--quiet" : ""}`}
          onClick={state === "on" ? disable : enable}
          disabled={busy}
        >
          {busy
            ? "Einen Moment …"
            : state === "on"
              ? "Dieses Gerät abmelden"
              : "Benachrichtigungen einschalten"}
        </button>
      ) : null}

      <p className="panel__hint">Gilt pro Gerät und Person.</p>
    </section>
  );
}
